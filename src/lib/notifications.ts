import { Bike, Bell, CircleCheck, CheckCircle2, Gift, Megaphone, MessageCircle, ReceiptText, Tag, XCircle, type LucideIcon } from 'lucide-react';

import type { AppRole } from '@/types';
import { t } from '@/lib/i18n';
import { dateLocale } from '@/lib/format';

/** Icon and color per event, shared by the banner and the inbox. */
export function notificationLook(event: string): { Icon: LucideIcon; color: string } {
  switch (event) {
    case 'chat':
      return { Icon: MessageCircle, color: 'var(--color-brand)' };
    case 'Placed':
      return { Icon: Bell, color: 'var(--color-accent)' };
    case 'Confirmed':
      return { Icon: CircleCheck, color: 'var(--color-success)' };
    case 'DriverAssigned':
    case 'PickedUp':
      return { Icon: Bike, color: 'var(--color-series-1)' };
    case 'Delivered':
    case 'StoreAccepted':
    case 'Ready':
      return { Icon: CheckCircle2, color: 'var(--color-success)' };
    case 'StoreRejected':
      return { Icon: XCircle, color: 'var(--color-danger)' };
    case 'Cancelled':
    case 'DriverRemoved':
      return { Icon: XCircle, color: 'var(--color-danger)' };
    case 'earned':
      return { Icon: Gift, color: 'var(--color-accent)' };
    // The admin's announcements, and the automatic "new offer" one.
    case 'announcement':
      return { Icon: Megaphone, color: 'var(--color-brand)' };
    case 'offer':
      return { Icon: Tag, color: 'var(--color-accent)' };
    case 'Preparing':
    case 'DriverTook':
    case 'DriversDue':
      return { Icon: Bike, color: 'var(--color-series-1)' };
    case 'DriverDeclined':
    case 'WithdrawalRejected':
      return { Icon: XCircle, color: 'var(--color-danger)' };
    case 'WithdrawalPaid':
    case 'CashHandedIn':
    case 'Approved':
      return { Icon: CheckCircle2, color: 'var(--color-success)' };
    case 'WithdrawalRequested':
    case 'SignedUp':
      return { Icon: Bell, color: 'var(--color-accent)' };
    default:
      return { Icon: ReceiptText, color: 'var(--color-series-1)' };
  }
}

/** The page a notification opens for this role, or null (e.g. a driver whose order was taken away). */
export function notificationTarget(
  role: AppRole,
  n: { type: string; event: string; title?: string; data: Record<string, string> },
): string | null {
  // The admin's announcements and new offers: a store's menu or an offer when they link one, else nothing more.
  if (n.type === 'announcement') {
    const id = Number(n.data.id);
    if (role !== 'customer' || !Number.isFinite(id)) return null;
    if (n.data.link === 'store') return `/store/${id}`;
    if (n.data.link === 'offer') return `/offers/${id}`;
    return null;
  }
  if (n.type === 'loyalty') return role === 'customer' ? '/points' : null;
  // A chat message opens that chat.
  if (n.type === 'chat') {
    if (n.data.kind === 'Support') {
      if (role === 'admin') return `/admin/support?customer=${encodeURIComponent(n.data.customerId)}`;
      return role === 'customer' ? '/account?chat=support' : null;
    }
    const id = Number(n.data.orderId);
    if (!Number.isFinite(id)) return null;
    if (role === 'customer') return `/orders/${id}?chat=1`;
    if (role === 'driver') return `/driver/orders/${id}?chat=1`;
    return role === 'admin' ? `/admin/orders/${id}` : null;
  }
  if (n.type === 'wallet') {
    if (role === 'admin') return n.data.driverId ? `/admin/drivers/${n.data.driverId}/wallet` : '/admin/finance';
    if (role === 'storeOwner' && n.data.storeId) return `/owner/stores/${n.data.storeId}/wallet`;
    if (role === 'driver') return '/driver/wallet';
    return null;
  }
  if (n.type === 'driver') return role === 'admin' ? '/admin/drivers' : role === 'driver' ? '/driver' : null;
  const orderId = n.type === 'order' ? Number(n.data.orderId) : NaN;
  if (!Number.isFinite(orderId)) return null;
  switch (role) {
    case 'admin':
      return `/admin/orders/${orderId}`;
    case 'driver':
      // Offers ("أوردر متاح") open the home page; an order taken away or given back has nothing to open.
      if (n.event === 'DriverRemoved' || n.event === 'DriverDeclined') return null;
      return n.title?.includes('متاح') ? '/driver' : `/driver/orders/${orderId}`;
    case 'customer':
      return `/orders/${orderId}`;
    case 'storeOwner':
      return `/owner/orders/${orderId}`;
    case 'cashier':
      return `/cashier/orders/${orderId}`;
    default:
      return null;
  }
}

/** A short two-note chime for chat messages (no looping ring like orders). */
export function chatChime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    setTimeout(() => void ctx.close(), 800);
  } catch {
    // Sound blocked or not supported.
  }
}

/** Server timestamps are UTC without a "Z". */
export const parseUtc = (text: string) => new Date(/Z|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`);

/** "دلوقتي"، "من 5 دقيقة"، "من 3 ساعات"، "امبارح"، or the date. */
export function timeAgo(date: Date): string {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return t('دلوقتي');
  if (minutes < 60) return t('من {n} دقيقة', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? t('من ساعة') : t('من {n} ساعات', { n: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return t('امبارح');
  if (days < 7) return t('من {n} أيام', { n: days });
  return date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });
}

// ---------- Alert sound ----------

/**
 * The app's alert (public/sounds/sharm_alert.wav), looped while a live banner is up.
 * Browsers block audio until the visitor has interacted with the page, so `start` swallows
 * the play() rejection, and `unlock` (call it from the first click/key press) primes the
 * element and starts ringing if a banner is already waiting.
 */
export const alertSound = (() => {
  let audio: HTMLAudioElement | null = null;
  let ringing = false;
  let unlocked = false;

  const element = () => {
    if (!audio) {
      audio = new Audio(`${import.meta.env.BASE_URL}sounds/sharm_alert.wav`);
      audio.loop = true;
      audio.preload = 'auto';
    }
    return audio;
  };

  const play = (a: HTMLAudioElement) =>
    a.play().then(
      () => {
        unlocked = true;
      },
      () => {
        // Autoplay blocked: `unlock` retries on the next interaction.
      },
    );

  return {
    start() {
      ringing = true;
      const a = element();
      a.muted = false;
      if (a.paused) {
        a.currentTime = 0;
        void play(a);
      }
    },
    stop() {
      ringing = false;
      if (!audio) return;
      audio.pause();
      audio.currentTime = 0;
    },
    get unlocked() {
      return unlocked;
    },
    /** Call from a user gesture. */
    unlock() {
      const a = element();
      if (ringing) {
        a.muted = false;
        if (a.paused) void play(a);
        return;
      }
      if (unlocked) return;
      a.muted = true;
      void play(a).then(() => {
        if (ringing) {
          a.muted = false;
          return;
        }
        a.pause();
        a.currentTime = 0;
        a.muted = false;
      });
    },
  };
})();
