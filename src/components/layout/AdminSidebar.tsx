import clsx from 'clsx';
import {
  BarChart3,
  Bike,
  ChevronLeft,
  Flag,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  GalleryHorizontalEnd,
  LayoutTemplate,
  Megaphone,
  Menu,
  ReceiptText,
  Store,
  Ticket,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router';

import { useAdminDashboard, useWalletsOverview } from '@/api/queries';
import { useChatUnread } from '@/features/chat/chat';
import { t, tIn } from '@/lib/i18n';
import { SITE } from '@/lib/site';

import { BrandMark } from './SiteChrome';

export interface AdminLink {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: 'orders' | 'stores' | 'withdrawals' | 'support';
}

/** Every admin page, grouped. The sidebar (desktop) and the dashboard's shortcuts (phone) both use it. */
export const ADMIN_GROUPS: { title: string; links: AdminLink[] }[] = [
  {
    title: 'نظرة عامة',
    links: [
      { to: '/admin', label: 'الرئيسية', icon: LayoutDashboard, end: true },
      { to: '/admin/reports', label: 'الإحصائيات', icon: BarChart3 },
    ],
  },
  {
    title: 'التشغيل',
    links: [
      { to: '/admin/orders', label: 'الأوردرات', icon: ReceiptText, badge: 'orders' },
      { to: '/admin/support', label: 'رسايل الدعم', icon: MessageCircle, badge: 'support' },
      { to: '/admin/drivers', label: 'المندوبين', icon: Bike },
    ],
  },
  {
    title: 'المحلات',
    links: [
      { to: '/admin/stores', label: 'المحلات', icon: Store, badge: 'stores' },
      { to: '/admin/categories', label: 'الأقسام', icon: LayoutGrid },
      { to: '/admin/ratings/reported', label: 'تقييمات مبلّغ عنها', icon: Flag },
    ],
  },
  {
    title: 'التسويق',
    links: [
      { to: '/admin/offers', label: 'العروض', icon: Gift },
      { to: '/admin/banners', label: 'بانرات الإعلانات', icon: GalleryHorizontalEnd },
      { to: '/admin/category-banners', label: 'بانرات الأقسام', icon: LayoutTemplate },
      { to: '/admin/coupons', label: 'الكوبونات', icon: Ticket },
      { to: '/admin/announcements', label: 'إرسال إشعار', icon: Megaphone },
    ],
  },
  {
    title: 'الفلوس والناس',
    links: [
      { to: '/admin/finance', label: 'المالية', icon: Wallet, badge: 'withdrawals' },
      { to: '/admin/users', label: 'المستخدمين', icon: Users },
    ],
  },
];

/** What waits for the admin: new orders, stores to approve, withdrawals to pay. */
export function useAdminBadges(): Record<NonNullable<AdminLink['badge']>, number> {
  const d = useAdminDashboard().data;
  const w = useWalletsOverview().data;
  const chat = useChatUnread('admin').data;
  return {
    orders: d?.pendingOrders ?? 0,
    stores: d?.pendingStores ?? 0,
    withdrawals: w?.pendingWithdrawalsCount ?? 0,
    support: chat?.support ?? 0,
  };
}

/** The links, group after group. `open` shows the names and counts all the time; without it they show when the rail is hovered or focused. */
function AdminNav({ open }: { open?: boolean }) {
  const badges = useAdminBadges();
  return (
    <nav aria-label={t('لوحة التحكم')} className="flex flex-col">
      {ADMIN_GROUPS.map((group, index) => (
        <div key={group.title} className={clsx('flex flex-col gap-1', index > 0 && !open && 'mt-2 border-t border-line pt-2')}>
          {open && (
            <p className={clsx('truncate px-3 pb-0.5 text-[11px] font-bold tracking-wider text-ink-3 ltr:uppercase', index > 0 ? 'pt-2' : 'pt-1')}>
              {tIn('nav', group.title)}
            </p>
          )}
          {group.links.map((link) => {
            const count = link.badge ? badges[link.badge] : 0;
            const label = tIn('nav', link.label);
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                aria-label={label}
                className={({ isActive }) =>
                  clsx(
                    'relative flex items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/50',
                    open ? 'h-10' : 'h-11',
                    isActive ? 'bg-white text-[#2a0e12] shadow-[0_4px_14px_rgb(40_8_16/0.25)]' : 'text-ink-2 hover:bg-surface-alt hover:text-ink',
                  )
                }
              >
                <span className={clsx('grid w-11 shrink-0 place-items-center', open ? 'h-10' : 'h-11')}>
                  <link.icon className="size-5" />
                </span>
                <span
                  className={clsx(
                    'min-w-0 flex-1 truncate text-[15px] font-bold',
                    !open && 'opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100',
                  )}
                >
                  {label}
                </span>
                {count > 0 && (
                  <>
                    {/* Closed: a dot on the icon. Open: the count at the row's end. */}
                    {!open && (
                      <span className="absolute start-7 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-extrabold text-white group-hover:hidden group-focus-within:hidden">
                        {count}
                      </span>
                    )}
                    <span
                      className={clsx(
                        'me-2.5 h-6 min-w-6 shrink-0 place-items-center rounded-full bg-danger px-1.5 text-[12px] font-extrabold text-white tabular-nums',
                        open ? 'grid' : 'hidden group-hover:grid group-focus-within:grid',
                      )}
                    >
                      {count}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

const PIN_KEY = 'sharm-admin-sidebar';

/** The admin's navigation on wide screens: a dock beside the page that folds to a rail of icons. */
export function AdminSidebar() {
  const [pinned, setPinned] = useState(() => localStorage.getItem(PIN_KEY) !== 'rail');
  const toggle = () => {
    localStorage.setItem(PIN_KEY, pinned ? 'rail' : 'open');
    setPinned(!pinned);
  };
  return (
    // The aside keeps the dock's place in the page. Folded, the dock still widens over the page on hover or keyboard focus.
    <aside
      className={clsx(
        'sticky top-3 z-40 my-3 ms-3 hidden h-[calc(100dvh-24px)] shrink-0 transition-[width] duration-200 ease-out lg:block',
        pinned ? 'w-64' : 'w-[68px]',
      )}
    >
      <div
        className={clsx(
          'group absolute inset-y-0 start-0 transition-[width] duration-200 ease-out',
          pinned ? 'w-64' : 'w-[68px] hover:w-64 focus-within:w-64',
        )}
      >
        <div className="sidebar-glass no-scrollbar absolute inset-0 overflow-x-hidden overflow-y-auto rounded-[34px] px-3 py-3">
          <NavLink to="/admin" className="mb-3 flex h-11 items-center gap-3" aria-label={SITE.name}>
            <BrandMark size={44} red className="rounded-full!" />
            <span
              className={clsx(
                'truncate text-[15px] font-extrabold text-ink',
                !pinned && 'opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100',
              )}
            >
              {SITE.name}
            </span>
          </NavLink>
          <AdminNav open={pinned} />
        </div>
        <button
          type="button"
          onClick={(e) => {
            // Let go of the focus, or the folded dock would stay wide.
            e.currentTarget.blur();
            toggle();
          }}
          className="absolute -end-3 top-7 z-10 grid size-7 place-items-center rounded-full bg-white text-[#2a0e12] shadow-[0_4px_12px_rgb(40_8_16/0.3)] transition-transform hover:scale-110"
          aria-label={t('القائمة')}
          aria-expanded={pinned}
        >
          <ChevronLeft className={clsx('size-4', pinned ? 'rtl:rotate-180' : 'ltr:rotate-180')} />
        </button>
      </div>
    </aside>
  );
}

/** The admin's navigation on phones and tablets: a menu button that slides the same sidebar in over the page. */
export function AdminMenuButton() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // Going to a page closes the menu.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="hdr-btn lg:hidden" aria-label={t('القائمة')} aria-expanded={open}>
        <Menu className="size-5" />
      </button>
      {/* In the body, not the header: the header's blur would trap a fixed panel inside it. */}
      {createPortal(
        <div className={clsx('fixed inset-0 z-50 lg:hidden', !open && 'pointer-events-none')} inert={!open}>
          <div
            className={clsx('absolute inset-0 bg-black/50 transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')}
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('القائمة')}
            className={clsx(
              'sidebar-glass no-scrollbar absolute inset-y-2 start-2 w-[min(18rem,calc(100vw-4rem))] overflow-y-auto rounded-[30px] px-3 py-3 transition-transform duration-200 ease-out',
              open ? 'translate-x-0' : 'ltr:-translate-x-[110%] rtl:translate-x-[110%]',
            )}
          >
            <div className="mb-3 flex h-11 items-center gap-3">
              <BrandMark size={44} red className="rounded-full!" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold text-ink">{SITE.name}</span>
              <button type="button" onClick={() => setOpen(false)} className="hdr-btn" aria-label={t('إغلاق')}>
                <X className="size-5" />
              </button>
            </div>
            <AdminNav open />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
