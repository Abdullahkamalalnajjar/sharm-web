import clsx from 'clsx';
import { MessageCircle, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { errorMessage } from '@/api/client';
import { EmptyView, ErrorView, Loading } from '@/components/ui';
import { currentLanguage, t } from '@/lib/i18n';

import { Avatar, ChatPanel, useSupportThreads, type SupportThread } from './chat';

/** Today: the time; otherwise the date. */
function when(iso: string): string {
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  const lang = currentLanguage() === 'ar' ? 'ar-EG' : currentLanguage();
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString(lang, { day: 'numeric', month: 'short' });
}

const nameOf = (th: SupportThread) => th.customerName || th.customerPhone || th.customerEmail || t('زبون');

/**
 * The admin's support inbox: conversations on one side (newest first, searchable), the open one beside it.
 * On phones the list and the conversation take turns.
 */
export function AdminSupportPage() {
  const threads = useSupportThreads();
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  // Opened from a notification: ?customer=<id>.
  const [params, setParams] = useSearchParams();
  const linked = params.get('customer');
  useEffect(() => {
    if (!linked) return;
    setOpenId(linked);
    setParams({}, { replace: true });
  }, [linked]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = threads.data ?? [];
    return q
      ? all.filter((th) => [th.customerName, th.customerPhone, th.customerEmail, th.lastText].some((v) => v?.toLowerCase().includes(q)))
      : all;
  }, [threads.data, search]);
  const open = threads.data?.find((th) => th.customerId === openId) ?? null;
  const unreadTotal = threads.data?.reduce((n, th) => n + th.unread, 0) ?? 0;

  return (
    <div className="h-[calc(100dvh-60px)] p-0 md:p-4 lg:h-[calc(100dvh-110px)]">
      <div className="flex h-full overflow-hidden border-line bg-surface md:rounded-3xl md:border md:shadow-sm">
        {/* Conversations */}
        <aside className={clsx('flex w-full flex-col border-line md:w-80 md:border-e lg:w-96', open && 'hidden md:flex')}>
          <div className="border-b border-line p-4">
            <div className="mb-3 flex items-center gap-2">
              <h1 className="flex-1 text-lg font-extrabold text-ink">{t('رسايل الدعم')}</h1>
              {unreadTotal > 0 && (
                <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-black text-white">{t('{n} جديد', { n: unreadTotal })}</span>
              )}
            </div>
            <label className="flex h-10 items-center gap-2 rounded-2xl bg-surface-alt px-3 text-ink-3 focus-within:ring-2 focus-within:ring-brand/30">
              <Search className="size-4 shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('دوّر باسم أو رقم')}
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {threads.isLoading ? (
              <Loading />
            ) : threads.isError ? (
              <ErrorView message={errorMessage(threads.error)} onRetry={() => threads.refetch()} />
            ) : !list.length ? (
              <EmptyView icon={MessageCircle} message={t('مفيش رسايل لسه')} />
            ) : (
              list.map((th) => {
                const name = nameOf(th);
                const active = th.customerId === openId;
                return (
                  <button
                    key={th.customerId}
                    type="button"
                    onClick={() => setOpenId(th.customerId)}
                    className={clsx(
                      'flex w-full items-center gap-3 border-b border-line/60 px-4 py-3 text-start transition-colors',
                      active ? 'bg-brand/10' : 'hover:bg-surface-alt',
                    )}
                  >
                    <Avatar name={name} url={th.customerPhotoUrl} size="size-11" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={clsx('min-w-0 flex-1 truncate text-ink', th.unread ? 'font-black' : 'font-bold')}>{name}</span>
                        <span className={clsx('shrink-0 text-[11px]', th.unread ? 'font-bold text-brand-ink' : 'text-ink-3')}>{when(th.lastSentUtc)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={clsx('min-w-0 flex-1 truncate text-[13px]', th.unread ? 'font-semibold text-ink' : 'text-ink-3')}>
                          {th.lastSender === 'Admin' && `${t('إنت')}: `}
                          {th.lastText}
                        </span>
                        {th.unread > 0 && (
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-black text-white">{th.unread}</span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* The open conversation */}
        <section className={clsx('min-w-0 flex-1', !open && 'hidden md:block')}>
          {open ? (
            <ChatPanel
              key={open.customerId}
              thread={{ type: 'adminSupport', customerId: open.customerId, name: nameOf(open) }}
              title={nameOf(open)}
              subtitle={[open.customerPhone, open.customerEmail].filter((v) => v && v !== nameOf(open)).join(' • ') || null}
              photoUrl={open.customerPhotoUrl}
              onBack={() => setOpenId(null)}
            />
          ) : (
            <div className="grid h-full place-items-center p-8 text-center text-ink-3">
              <div className="flex flex-col items-center gap-3">
                <span className="grid size-20 place-items-center rounded-full bg-brand/10 text-brand-ink">
                  <MessageCircle className="size-10" />
                </span>
                <p className="font-bold text-ink-2">{t('اختار محادثة عشان تفتحها')}</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
