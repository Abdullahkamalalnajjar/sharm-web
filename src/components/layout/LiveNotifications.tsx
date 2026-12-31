import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowRight, Bell, BellRing, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { create } from 'zustand';

import { notificationsApi } from '@/api';
import { apiBaseUrl, freshAccessToken } from '@/api/client';
import { useNotifications, useUnreadNotifications } from '@/api/queries';
import { Spinner } from '@/components/ui';
import { alertSound, chatChime, notificationLook, notificationTarget, parseUtc, timeAgo } from '@/lib/notifications';
import { runAction } from '@/lib/run-action';
import { isChatOpen, type ChatMessage } from '@/features/chat/chat';
import { publishDriverLocation, type DriverLocationEvent } from '@/lib/driverLocationLive';
import { useAuth } from '@/store/auth';
import type { AppNotification, LiveNotification } from '@/types';
import { currentLanguage, t } from '@/lib/i18n';

// ---------- Banner state ----------

interface BannerState {
  current: LiveNotification | null;
  show: (n: LiveNotification, ring?: boolean) => void;
  hide: () => void;
}

let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** How long a banner (and its ringing) stays up unless opened or dismissed, like the app. */
const BANNER_MS = 2 * 60_000;

const useBanner = create<BannerState>((set) => ({
  current: null,
  show(current, ring = true) {
    clearTimeout(hideTimer);
    alertSound.stop();
    set({ current });
    if (ring) alertSound.start();
    // A chat message shows for a short time and doesn't ring.
    hideTimer = setTimeout(() => useBanner.getState().hide(), ring ? BANNER_MS : 8000);
  },
  hide() {
    clearTimeout(hideTimer);
    alertSound.stop();
    set({ current: null });
  },
}));

// ---------- Connection ----------

/**
 * Keeps one SignalR connection open while someone is signed in. Every message refreshes the
 * views it can touch; messages about other people's actions also show a banner, and a browser
 * notification when the tab is in the background (if the user allowed it).
 */
export function useLiveNotifications() {
  const session = useAuth((s) => s.session);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const userId = session?.userId ?? null;
  const role = session?.role ?? null;
  const roleRef = useRef(role);
  roleRef.current = role;
  // useNavigate() changes on every route change under <BrowserRouter>; read it through a ref so
  // moving between pages doesn't tear down and reopen the hub connection.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    if (!userId) return;

    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;

    const hub: HubConnection = new HubConnectionBuilder()
      .withUrl(`${apiBaseUrl}/hubs/notifications`, { accessTokenFactory: async () => (await freshAccessToken()) ?? '' })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
      .configureLogging(LogLevel.Warning)
      .build();

    const refresh = (n: LiveNotification) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      if (n.type === 'loyalty') qc.invalidateQueries({ queryKey: ['points'] });
      if (n.type === 'wallet') {
        qc.invalidateQueries({ queryKey: ['wallets'] });
        return;
      }
      if (n.type === 'driver') {
        // A driver signed up (admin) or got approved (driver).
        qc.invalidateQueries({ queryKey: ['admin', 'drivers'] });
        qc.invalidateQueries({ queryKey: ['driver'] });
        return;
      }
      if (n.type !== 'order') return;
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['driver'] });
      qc.invalidateQueries({ queryKey: ['store-orders'] });
      // Delivered orders, withdrawals and hand-ins change the wallets; offers and approvals change the driver app.
      qc.invalidateQueries({ queryKey: ['wallets'] });
    };

    hub.on('notification', (raw: LiveNotification) => {
      // The server sends every language: show the site's own.
      const lang = currentLanguage();
      const n = { ...raw, title: raw.titles?.[lang] || raw.title, body: raw.bodies?.[lang] || raw.body };
      refresh(n);
      if (n.actorUserId === userId) return;

      useBanner.getState().show(n);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        const system = new Notification(n.title, { body: n.body, tag: `${n.type}-${n.data.orderId ?? ''}-${n.event}`, icon: '/favicon.svg' });
        system.onclick = () => {
          window.focus();
          const to = roleRef.current ? notificationTarget(roleRef.current, n) : null;
          if (to) navigateRef.current(to);
          system.close();
        };
      }
    });

    // A chat message or a read receipt: refresh the open chat and the unread badges.
    hub.on('chat', (raw: { event?: string; message?: ChatMessage }) => {
      qc.invalidateQueries({ queryKey: ['chat'] });
      const m = raw?.message;
      if (raw?.event !== 'message' || !m || m.senderUserId === userId) return;
      // Admins get every support message live, also other admins' replies: only the customer's count.
      if (roleRef.current === 'admin' && m.sender !== 'Customer') return;
      // Already reading this chat.
      if (isChatOpen(m)) return;

      const who =
        m.senderName ||
        (m.sender === 'Admin' ? t('الدعم') : m.sender === 'Driver' ? t('المندوب') : t('الزبون'));
      const n: LiveNotification = {
        type: 'chat',
        event: 'chat',
        title: m.orderId ? t('{name} • أوردر #{n}', { name: who, n: 1000 + m.orderId }) : who,
        body: m.text,
        data: { kind: m.kind, customerId: m.customerId, orderId: m.orderId ? String(m.orderId) : '' },
        actorUserId: m.senderUserId,
      };
      useBanner.getState().show(n, false);
      chatChime();
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        const system = new Notification(n.title, { body: n.body, tag: `chat-${m.kind}-${m.orderId ?? m.customerId}`, icon: '/favicon.svg' });
        system.onclick = () => {
          window.focus();
          const to = roleRef.current ? notificationTarget(roleRef.current, n) : null;
          if (to) navigateRef.current(to);
          system.close();
        };
      }
    });

    // Admins: drivers' positions while delivering (the tracking map moves the driver live).
    hub.on('driverLocation', (e: DriverLocationEvent) => publishDriverLocation(e));

    // Automatic reconnect gave up (e.g. long offline): keep trying slowly.
    const connect = async () => {
      if (stopped) return;
      try {
        await hub.start();
        attempt = 0;
      } catch {
        const seconds = [5, 10, 30, 60][Math.min(attempt++, 3)];
        retry = setTimeout(connect, seconds * 1000);
      }
    };
    hub.onclose(() => {
      if (!stopped) retry = setTimeout(connect, 5000);
    });

    // Back to the tab: reconnect if needed and catch up on the bell.
    const onVisible = () => {
      if (document.hidden) return;
      qc.invalidateQueries({ queryKey: ['notifications', 'unread'] });
      if (hub.state === HubConnectionState.Disconnected) {
        clearTimeout(retry);
        attempt = 0;
        connect();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    // Browsers only allow sound after an interaction: prime the alert on the first one.
    const unlockEvents = ['pointerdown', 'keydown', 'touchend'] as const;
    const unlock = (e: Event) => {
      // A press on the banner itself opens or dismisses it, so don't start a blocked ring there.
      if (e.target instanceof Element && e.target.closest('[data-live-banner]')) return;
      alertSound.unlock();
      if (alertSound.unlocked) unlockEvents.forEach((e) => window.removeEventListener(e, unlock, true));
    };
    unlockEvents.forEach((e) => window.addEventListener(e, unlock, true));

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisible);
      unlockEvents.forEach((e) => window.removeEventListener(e, unlock, true));
      // Signed out (or switched account): drop the banner and stop ringing.
      useBanner.getState().hide();
      hub.stop();
    };
  }, [userId, qc]);
}

// ---------- UI ----------

/** The live message at the top of the screen; tap to open its order. */
export function LiveBanner() {
  const current = useBanner((s) => s.current);
  const hide = useBanner((s) => s.hide);
  const role = useAuth((s) => s.session?.role);
  const navigate = useNavigate();
  // Never keep ringing once the banner is gone from the page.
  useEffect(() => () => alertSound.stop(), []);
  if (!current) return null;

  const { Icon, color } = notificationLook(current.event);
  const target = role ? notificationTarget(role, current) : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+68px)] z-[70] flex justify-center px-3">
      <div
        role="alert"
        data-live-banner
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[22px] border bg-surface-alt p-3 shadow-[var(--shadow-card-hover)] animate-toast"
        style={{ borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }}
      >
        <button
          type="button"
          onClick={() => {
            hide();
            if (target) navigate(target);
          }}
          className="flex min-w-0 flex-1 items-center gap-3 text-start"
        >
          <span className="grid size-[42px] shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)` }}>
            <Icon className="size-[22px]" style={{ color }} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-extrabold text-ink">{current.title}</span>
            <span className="line-clamp-2 text-[13px] text-ink-2">{current.body}</span>
          </span>
        </button>
        <button type="button" aria-label={t('إخفاء')} onClick={hide} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface-high">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Header bell with the unread count. With `menu` (the wide screen's bar) it opens the latest notices in a panel
 * under it; without, it leads to the inbox page.
 */
export function NotificationBell({ className, menu = false }: { className?: string; menu?: boolean }) {
  const unread = useUnreadNotifications().data ?? 0;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Open: a press anywhere else or Escape closes it.
  useEffect(() => {
    if (!open) return;
    const onPress = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const Icon = unread > 0 ? BellRing : Bell;
  const label = unread > 0 ? t('الإشعارات، {n} جديد', { n: unread }) : t('الإشعارات');
  const face = (
    <>
      <Icon className="size-5" />
      {unread > 0 && (
        <span className="absolute -top-1.5 -end-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-surface bg-brand px-1 text-[10px] font-black text-white animate-dot">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </>
  );

  if (!menu) {
    return (
      <NavLink to="/notifications" aria-label={label} title={t('الإشعارات')} className={clsx('hdr-btn relative', className)}>
        {face}
      </NavLink>
    );
  }
  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={open ? undefined : t('الإشعارات')}
        onClick={() => setOpen((o) => !o)}
        className={clsx('hdr-btn relative', className)}
      >
        {face}
      </button>
      {open && <BellMenu unread={unread} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** How many notices the bell's panel shows; the inbox page has the rest. */
const MENU_ITEMS = 6;

/** The bell's panel: the latest notices, "read all", and the way to the inbox. Loads the list when it opens. */
function BellMenu({ unread, onClose }: { unread: number; onClose: () => void }) {
  const role = useAuth((s) => s.session?.role);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const query = useNotifications();
  const items = (query.data?.pages[0]?.items ?? []).slice(0, MENU_ITEMS);
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });

  function openItem(n: AppNotification) {
    if (!n.isRead) notificationsApi.markRead(n.id).then(refresh, () => {});
    onClose();
    const to = role ? notificationTarget(role, n) : null;
    if (to) navigate(to);
  }

  return (
    <div role="dialog" aria-label={t('الإشعارات')} className="notif-pop">
      <div className="flex items-center justify-between gap-3 px-2.5 pb-2.5 pt-2">
        <strong className="text-[15px] font-extrabold text-ink">{t('الإشعارات')}</strong>
        {unread > 0 && (
          <button
            type="button"
            className="text-[13px] font-semibold text-accent hover:underline"
            onClick={async () => {
              if (await runAction(notificationsApi.markAllRead)) refresh();
            }}
          >
            {t('قريت الكل')}
          </button>
        )}
      </div>

      {query.isLoading ? (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      ) : query.isError ? (
        <p className="px-3 py-8 text-center text-[13px] text-ink-2">{(query.error as Error).message}</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-9 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-surface-alt text-ink-3">
            <Bell className="size-5" />
          </span>
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{t('مفيش إشعارات لسه.\nأي تحديث على الأوردرات هيظهر هنا.')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {items.map((n, i) => (
            <BellMenuRow key={n.id} item={n} place={i} onOpen={() => openItem(n)} />
          ))}
        </div>
      )}

      <NavLink to="/notifications" onClick={onClose} className="notif-foot">
        {t('شوف الكل')}
        <ArrowRight className="size-4 rtl:-scale-x-100" />
      </NavLink>
    </div>
  );
}

function BellMenuRow({ item, place, onOpen }: { item: AppNotification; place: number; onOpen: () => void }) {
  const { Icon, color } = notificationLook(item.event);
  const unread = !item.isRead;
  return (
    <button type="button" onClick={onOpen} className="notif-row" style={{ '--i': place } as CSSProperties}>
      <span className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}>
        <Icon className="size-[18px]" style={{ color }} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={clsx('truncate text-[13.5px]', unread ? 'font-extrabold text-ink' : 'font-semibold text-ink-2')}>{item.title}</span>
        <span className="truncate text-[12px] text-ink-3">{item.body}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 self-stretch">
        <span className={clsx('size-[7px] rounded-full', unread ? 'bg-brand' : 'bg-transparent')} aria-label={unread ? t('جديد') : undefined} />
        <span className="mt-auto whitespace-nowrap text-[11.5px] text-ink-3">{timeAgo(parseUtc(item.createdUtc))}</span>
      </span>
    </button>
  );
}
