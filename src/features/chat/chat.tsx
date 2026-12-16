import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowRight, Check, CheckCheck, ImageOff, ImagePlus, MessageCircle, SendHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { api, errorMessage } from '@/api/client';
import { AppImage, ErrorView, Loading, Sheet } from '@/components/ui';
import { currentLanguage, t } from '@/lib/i18n';

// ---------- Types ----------

export type ChatSender = 'Customer' | 'Admin' | 'Driver';

export interface ChatMessage {
  id: number;
  kind: 'Support' | 'Order';
  customerId: string;
  orderId: number | null;
  senderUserId: string;
  sender: ChatSender;
  text: string;
  sentUtc: string;
  readUtc: string | null;
  senderName: string | null;
  senderPhotoUrl: string | null;
  /** A photo comes with it (read through the viewer's own image endpoint); text is then an optional caption. */
  hasImage?: boolean;
}

export interface SupportThread {
  customerId: string;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  lastText: string;
  lastSender: ChatSender;
  lastSentUtc: string;
  unread: number;
  customerPhotoUrl: string | null;
}

interface OrderChat {
  orderId: number;
  canSend: boolean;
  status: 'Open' | 'NoDriver' | 'Closed';
  customerName: string | null;
  driverName: string | null;
  driverPhotoUrl: string | null;
  messages: ChatMessage[];
}

export interface ChatUnread {
  support: number;
  orders: Record<string, number>;
  total: number;
}

/**
 * One conversation, seen by one side:
 * - support: the customer with the admins (or the admin with one customer)
 * - order: the customer with the order's driver (the admin reads only)
 */
export type ChatThread =
  | { type: 'support' }
  | { type: 'adminSupport'; customerId: string; name: string }
  | { type: 'order'; orderId: number; as: 'customer' | 'driver' | 'admin' };

// ---------- Which chat is on screen ----------

let openChat: string | null = null;

function threadKey(thread: ChatThread): string {
  if (thread.type === 'support') return 'support';
  if (thread.type === 'adminSupport') return `support:${thread.customerId}`;
  return `order:${thread.orderId}`;
}

/** True when the message's chat is open right now (no banner needed). */
export function isChatOpen(m: ChatMessage): boolean {
  if (!openChat) return false;
  if (m.kind === 'Order') return openChat === `order:${m.orderId}`;
  return openChat === 'support' || openChat === `support:${m.customerId}`;
}

// ---------- API ----------

const send = (text: string) => ({ text });

function base(thread: ChatThread): string {
  switch (thread.type) {
    case 'support':
      return '/api/chat/support';
    case 'adminSupport':
      return `/api/admin/chat/support/${encodeURIComponent(thread.customerId)}`;
    case 'order':
      return thread.as === 'driver'
        ? `/api/driver/chat/orders/${thread.orderId}`
        : thread.as === 'admin'
          ? `/api/admin/chat/orders/${thread.orderId}`
          : `/api/chat/orders/${thread.orderId}`;
  }
}

/** A message's photo, from the viewer's own endpoint (private: needs the token). */
function imageUrl(thread: ChatThread, messageId: number): string {
  const side = thread.type === 'adminSupport' || (thread.type === 'order' && thread.as === 'admin')
    ? '/api/admin/chat'
    : thread.type === 'order' && thread.as === 'driver'
      ? '/api/driver/chat'
      : '/api/chat';
  return `${side}/messages/${messageId}/image`;
}

/** Shrinks a picked photo to at most 1600 px as a JPEG (phone photos are often over the 5 MB limit). */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.85),
    );
  } catch {
    return file; // The server checks the type and size.
  }
}

/** A chat photo: loaded with the token, click to see it full size. */
function ChatPhoto({ url }: { url: string }) {
  const [zoom, setZoom] = useState(false);
  const q = useQuery({
    queryKey: ['chat', 'photo', url],
    queryFn: async () => URL.createObjectURL(await api.blob(url)),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
  if (q.isError) {
    return (
      <button type="button" onClick={() => q.refetch()} className="grid h-32 w-52 place-items-center rounded-xl bg-black/5 text-ink-3">
        <span className="flex flex-col items-center gap-1 text-xs">
          <ImageOff className="size-6" />
          {t('اضغط تاني للتحميل')}
        </span>
      </button>
    );
  }
  if (!q.data) return <div className="h-40 w-56 animate-pulse rounded-xl bg-black/8" />;
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} className="block overflow-hidden rounded-xl">
        <img src={q.data} alt="" className="max-h-72 w-auto max-w-[15rem] object-cover" />
      </button>
      {zoom && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4" onClick={() => setZoom(false)}>
          <button type="button" aria-label={t('قفل')} className="absolute end-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white">
            <X className="size-5" />
          </button>
          <img src={q.data} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </>
  );
}

interface Loaded {
  messages: ChatMessage[];
  canSend: boolean;
  status: OrderChat['status'] | null;
  title: string | null;
}

async function load(thread: ChatThread): Promise<Loaded> {
  if (thread.type === 'order') {
    const c = await api.get<OrderChat>(base(thread));
    const title = thread.as === 'driver' ? c.customerName : thread.as === 'customer' ? c.driverName : null;
    return { messages: c.messages, canSend: thread.as !== 'admin' && c.canSend, status: c.status, title };
  }
  const messages = await api.get<ChatMessage[]>(base(thread));
  return { messages, canSend: true, status: null, title: null };
}

/** Admin and driver unread come from their own endpoints. */
function unreadUrl(side: 'customer' | 'driver' | 'admin') {
  return side === 'admin' ? '/api/admin/chat/unread' : side === 'driver' ? '/api/driver/chat/unread' : '/api/chat/unread';
}

export const chatKeys = {
  all: ['chat'] as const,
  thread: (thread: ChatThread) => ['chat', 'thread', base(thread)] as const,
  unread: (side: string) => ['chat', 'unread', side] as const,
  threads: ['chat', 'support-threads'] as const,
};

export const useChatUnread = (side: 'customer' | 'driver' | 'admin', enabled = true) =>
  useQuery({
    queryKey: chatKeys.unread(side),
    queryFn: () => api.get<ChatUnread>(unreadUrl(side)),
    enabled,
    refetchInterval: 60_000,
  });

export const useSupportThreads = () =>
  useQuery({ queryKey: chatKeys.threads, queryFn: () => api.get<SupportThread[]>('/api/admin/chat/support'), refetchInterval: 30_000 });

// ---------- UI ----------

function mySide(thread: ChatThread): ChatSender {
  if (thread.type === 'support') return 'Customer';
  if (thread.type === 'adminSupport') return 'Admin';
  return thread.as === 'driver' ? 'Driver' : thread.as === 'admin' ? 'Admin' : 'Customer';
}

function senderLabel(s: ChatSender): string {
  return s === 'Admin' ? t('الدعم') : s === 'Driver' ? t('المندوب') : t('الزبون');
}

const parse = (iso: string) => new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
const locale = () => (currentLanguage() === 'ar' ? 'ar-EG' : currentLanguage());

function clock(iso: string): string {
  return parse(iso).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
}

function dayLabel(iso: string): string {
  const d = parse(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return t('النهارده');
  if (same(d, yesterday)) return t('امبارح');
  return d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
}

function defaultTitle(thread: ChatThread): string {
  if (thread.type === 'support') return t('الدعم');
  if (thread.type === 'adminSupport') return thread.name;
  if (thread.as === 'driver') return t('شات مع الزبون');
  if (thread.as === 'admin') return t('شات الزبون والمندوب');
  return t('شات مع المندوب');
}

/** The sender's photo, or the first letter of the name. */
export function Avatar({ name, url, size = 'size-8' }: { name: string; url: string | null; size?: string }) {
  return (
    <span className={clsx('grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand/14 text-[13px] font-black text-brand-ink', size)}>
      <AppImage url={url} fallback={name.charAt(0).toUpperCase()} />
    </span>
  );
}

/** Same sender (same person for staff) within a few minutes: shown as one group. */
const sameRun = (a: ChatMessage | undefined, b: ChatMessage) =>
  !!a && a.sender === b.sender && a.senderUserId === b.senderUserId && Math.abs(parse(b.sentUtc).getTime() - parse(a.sentUtc).getTime()) < 5 * 60_000;

/** Everything one open conversation needs: its messages, the box, sending text and photos. */
function useConversation(thread: ChatThread, active: boolean) {
  const qc = useQueryClient();
  const key = chatKeys.thread(thread);
  const me = mySide(thread);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Live messages arrive over SignalR ("chat"); the interval is a fallback.
  const q = useQuery({ queryKey: key, queryFn: () => load(thread), enabled: active, refetchInterval: active ? 15_000 : false });

  const openKey = threadKey(thread);
  useEffect(() => {
    if (!active) return;
    openChat = openKey;
    return () => {
      if (openChat === openKey) openChat = null;
    };
  }, [active, openKey]);

  const messages = q.data?.messages ?? [];
  const lastId = messages.length ? messages[messages.length - 1].id : 0;

  // Opened (or a new message came in): mark read and scroll down.
  useEffect(() => {
    if (!active || !q.data) return;
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
    const unread = q.data.messages.some((m) => m.sender !== me && !m.readUtc);
    if (unread && !(thread.type === 'order' && thread.as === 'admin')) {
      api
        .post(`${base(thread)}/read`)
        .then(() => {
          qc.invalidateQueries({ queryKey: ['chat', 'unread'] });
          qc.invalidateQueries({ queryKey: chatKeys.threads });
        })
        .catch(() => {});
    }
  }, [active, lastId, openKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /** A message we sent: clear the box and show it right away. */
  const added = (m: ChatMessage) => {
    setText('');
    setError(null);
    qc.setQueryData<Loaded>(key, (old) => (old && !old.messages.some((x) => x.id === m.id) ? { ...old, messages: [...old.messages, m] } : old));
    qc.invalidateQueries({ queryKey: chatKeys.threads });
  };

  const sendMessage = useMutation({
    mutationFn: (value: string) => api.post<ChatMessage>(base(thread), send(value)),
    onSuccess: added,
    onError: (e) => setError(errorMessage(e)),
  });

  const sendPhoto = useMutation({
    mutationFn: async (file: File) => {
      const fields: Record<string, string | Blob> = { file: new File([await shrinkPhoto(file)], 'photo.jpg', { type: 'image/jpeg' }) };
      if (text.trim()) fields.text = text.trim();
      return api.postForm<ChatMessage>(`${base(thread)}/image`, fields);
    },
    onSuccess: added,
    onError: (e) => setError(errorMessage(e)),
  });

  const submit = () => {
    const value = text.trim();
    if (!value || sendMessage.isPending) return;
    sendMessage.mutate(value);
  };

  const status = q.data?.status;
  const note =
    status === 'NoDriver'
      ? t('الشات هيتفتح لما مندوب يقبل الأوردر')
      : status === 'Closed'
        ? t('الشات اتقفل بعد ما الأوردر خلص')
        : thread.type === 'order' && thread.as === 'admin'
          ? t('قراءة بس')
          : null;

  return { thread, q, me, messages, text, setText, error, listRef, fileRef, sendMessage, sendPhoto, submit, note };
}

type Conversation = ReturnType<typeof useConversation>;

/** The messages: day separators, runs grouped (one name at the top, one avatar at the bottom). */
function MessageList({ c, className }: { c: Conversation; className?: string }) {
  const { q, messages, me, thread } = c;
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorView message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  return (
    <div ref={c.listRef} className={clsx('flex flex-col overflow-y-auto px-3 py-3', className)}>
      {messages.length === 0 && (
        <div className="m-auto flex flex-col items-center gap-3 py-10 text-ink-3">
          <span className="grid size-16 place-items-center rounded-full bg-brand/10 text-brand-ink">
            <MessageCircle className="size-8" />
          </span>
          <p className="font-bold">{t('مفيش رسايل لسه')}</p>
        </div>
      )}
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const next = messages[i + 1];
        const newDay = !prev || parse(prev.sentUtc).toDateString() !== parse(m.sentUtc).toDateString();
        const nextDay = !next || parse(next.sentUtc).toDateString() !== parse(m.sentUtc).toDateString();
        const first = newDay || !sameRun(prev, m);
        const last = nextDay || !sameRun(m, next);
        const mine = m.sender === me;
        // The customer sees the support team as one, not each admin.
        const asTeam = m.sender === 'Admin' && me !== 'Admin';
        const name = asTeam ? t('الدعم الفني') : m.senderName || senderLabel(m.sender);
        const title = !asTeam && m.sender !== 'Customer' && m.senderName ? `${name} • ${senderLabel(m.sender)}` : name;
        return (
          <div key={m.id}>
            {newDay && (
              <div className="my-3 flex justify-center">
                <span className="rounded-full bg-surface-alt px-3 py-1 text-[11.5px] font-bold text-ink-2">{dayLabel(m.sentUtc)}</span>
              </div>
            )}
            <div className={clsx('flex items-end gap-2', first ? 'mt-2.5' : 'mt-0.5', mine ? 'justify-end' : 'justify-start')}>
              {!mine && (
                <span className="w-8 shrink-0">
                  {last && (asTeam ? <img src="/driver-genie.png" alt="" className="size-8 rounded-full" /> : <Avatar name={name} url={m.senderPhotoUrl} />)}
                </span>
              )}
              <div className={clsx('flex min-w-0 max-w-[78%] flex-col', mine ? 'items-end' : 'items-start')}>
                {first && !mine && <span className="mb-1 px-1.5 text-[11.5px] font-extrabold text-ink-3">{title}</span>}
                <div
                  className={clsx(
                    'whitespace-pre-wrap break-words text-[14.5px] leading-relaxed shadow-sm',
                    m.hasImage ? 'p-1' : 'px-3.5 pb-1.5 pt-2',
                    mine ? 'bg-brand text-white' : 'border border-line bg-surface text-ink',
                    'rounded-2xl',
                    mine ? (first ? 'rounded-ee-md' : 'rounded-se-md rounded-ee-md') : first ? 'rounded-es-md' : 'rounded-ss-md rounded-es-md',
                  )}
                >
                  {m.hasImage && <ChatPhoto url={imageUrl(thread, m.id)} />}
                  {m.text && <div className={m.hasImage ? 'px-2.5 pt-1.5' : undefined}>{m.text}</div>}
                  <div className={clsx('mt-0.5 flex items-center justify-end gap-1 text-[10.5px]', m.hasImage && 'px-2 pb-0.5', mine ? 'text-white/70' : 'text-ink-3')}>
                    {clock(m.sentUtc)}
                    {mine && (m.readUtc ? <CheckCheck className="size-3.5 text-accent" /> : <Check className="size-3.5" />)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The box: photo button, text, send. Or why it is closed. */
function Composer({ c }: { c: Conversation }) {
  if (!c.q.data) return null;
  if (!c.q.data.canSend) return c.note ? <p className="py-1 text-center text-[13px] text-ink-3">{c.note}</p> : null;
  return (
    <div>
      {c.error && <p className="mb-2 text-[13px] text-danger">{c.error}</p>}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          c.submit();
        }}
      >
        <input
          ref={c.fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) c.sendPhoto.mutate(file);
          }}
        />
        <button
          type="button"
          aria-label={t('ابعت صورة')}
          title={t('ابعت صورة')}
          disabled={c.sendPhoto.isPending}
          onClick={() => c.fileRef.current?.click()}
          className="grid size-11 shrink-0 place-items-center rounded-full text-brand-ink hover:bg-brand/10 disabled:opacity-50"
        >
          {c.sendPhoto.isPending ? (
            <span className="size-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          ) : (
            <ImagePlus className="size-5" />
          )}
        </button>
        <textarea
          value={c.text}
          maxLength={1000}
          rows={1}
          onChange={(e) => c.setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              c.submit();
            }
          }}
          placeholder={t('اكتب رسالة...')}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl border border-transparent bg-surface-alt px-4 py-2.5 text-ink outline-none focus:border-brand/50"
        />
        <button
          type="submit"
          aria-label={t('إرسال')}
          disabled={!c.text.trim() || c.sendMessage.isPending}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white shadow-sm transition-opacity disabled:opacity-40"
        >
          <SendHorizontal className="size-5 rtl:-scale-x-100" />
        </button>
      </form>
    </div>
  );
}

/** A chat in a sheet: messages (newest at the bottom), and a box to write when sending is allowed. */
export function ChatSheet({ thread, open, onClose }: { thread: ChatThread; open: boolean; onClose: () => void }) {
  const c = useConversation(thread, open);
  return (
    <Sheet open={open} onClose={onClose} title={c.q.data?.title || defaultTitle(thread)} footer={<Composer c={c} />}>
      <MessageList c={c} className="max-h-[60dvh] min-h-[40dvh]" />
    </Sheet>
  );
}

/**
 * A chat filling its container (e.g. the admin's inbox): a header with the other person, the messages, and the box.
 * [onBack] shows a back button (phones, where the list and the chat take turns).
 */
export function ChatPanel({
  thread,
  title,
  subtitle,
  photoUrl,
  onBack,
}: {
  thread: ChatThread;
  title: string;
  subtitle?: string | null;
  photoUrl?: string | null;
  onBack?: () => void;
}) {
  const c = useConversation(thread, true);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label={t('رجوع')} className="grid size-9 place-items-center rounded-full text-ink hover:bg-surface-alt md:hidden">
            <ArrowRight className="size-5 ltr:rotate-180" />
          </button>
        )}
        <Avatar name={title} url={photoUrl ?? null} size="size-10" />
        <div className="min-w-0">
          <p className="truncate font-extrabold text-ink">{title}</p>
          {subtitle && <p className="truncate text-xs text-ink-3" dir="ltr">{subtitle}</p>}
        </div>
      </div>
      <MessageList c={c} className="min-h-0 flex-1 bg-bg/60" />
      <div className="border-t border-line p-3">
        <Composer c={c} />
      </div>
    </div>
  );
}

/** A button that opens a chat, with the unread count. */
export function ChatButton({
  thread,
  label,
  unread = 0,
  className,
  initialOpen = false,
}: {
  thread: ChatThread;
  label: string;
  unread?: number;
  className?: string;
  /** Opened from a notification. */
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  useEffect(() => {
    if (initialOpen) setOpen(true);
  }, [initialOpen]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={clsx(
          'flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-brand/40 bg-brand/8 font-extrabold text-brand-ink hover:bg-brand/14',
          className,
        )}
      >
        <MessageCircle className="size-5" />
        {label}
        {unread > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-black text-white">{unread}</span>
        )}
      </button>
      <ChatSheet thread={thread} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
