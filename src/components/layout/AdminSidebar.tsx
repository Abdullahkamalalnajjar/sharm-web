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
  Settings,
  Store,
  Ticket,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router';

import { useAdminDashboard, useWalletsOverview } from '@/api/queries';
import { useChatUnread } from '@/features/chat/chat';
import { t, tIn } from '@/lib/i18n';
import { SITE } from '@/lib/site';

import { BrandMark } from './SiteChrome';

type AdminBadge = 'orders' | 'stores' | 'withdrawals' | 'support';

export interface AdminLink {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** What to count beside the link: the admin's waiting work, or the customer's cart. */
  badge?: AdminBadge | 'cart';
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
  {
    title: 'النظام',
    links: [{ to: '/admin/settings', label: 'الإعدادات', icon: Settings }],
  },
];

/** What waits for the admin: new orders, stores to approve, withdrawals to pay. */
export function useAdminBadges(): Record<AdminBadge, number> {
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
type DockGroup = { title: string; links: AdminLink[] };
type DockBadges = Partial<Record<NonNullable<AdminLink['badge']>, number>>;

/** What a dock shows: the admin's grouped pages, or a staff role's few tabs as one untitled group. */
interface DockProps {
  groups: DockGroup[];
  badges: DockBadges;
  /** Where the brand mark leads. */
  home: string;
}

function DockNav({ open, groups, badges }: { open?: boolean; groups: DockGroup[]; badges: DockBadges }) {
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // Where the white highlight stands: over the open page's link. `go` says which of its edges leads the slide,
  // and `lag` how much later the other edge arrives.
  const [highlight, setHighlight] = useState<{ top: number; bottom: number; go: 'on' | 'back'; lag: number } | null>(null);

  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return undefined;
    const place = () => {
      const link = el.querySelector<HTMLElement>('a[aria-current="page"]');
      const box = el.getBoundingClientRect();
      if (!link || box.height === 0) {
        setHighlight(null);
        return;
      }
      const at = link.getBoundingClientRect();
      const top = at.top - box.top;
      const bottom = box.bottom - at.bottom;
      setHighlight((was) => {
        if (was && was.top === top && was.bottom === bottom) return was;
        // Next door, the back edge trails well behind (the stretch). Far away it keeps up, or the pill would
        // stretch over half the sidebar on its way.
        const far = was ? Math.abs(top - was.top) : 0;
        return { top, bottom, go: was && top < was.top ? 'back' : 'on', lag: Math.round(280 * Math.min(1, 90 / Math.max(far, 1))) };
      });
    };
    place();
    // The links move when the dock is pinned open or folded (the group titles come and go).
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [pathname, open]);

  return (
    <nav ref={nav} aria-label={t('لوحة التحكم')} className="relative flex flex-col">
      {highlight && (
        <span
          aria-hidden="true"
          className="nav-ind"
          data-go={highlight.go}
          style={{ top: highlight.top, bottom: highlight.bottom, '--lag': `${highlight.lag}ms` } as CSSProperties}
        />
      )}
      {groups.map((group, index) => (
        <div
          key={group.title}
          className={clsx('rail-in flex flex-col gap-1', index > 0 && !open && 'mt-2 border-t border-line pt-2')}
          style={{ '--g': index } as CSSProperties}
        >
          {open && group.title && (
            <p className={clsx('truncate px-3 pb-0.5 text-[11px] font-bold tracking-wider text-ink-3 ltr:uppercase', index > 0 ? 'pt-2' : 'pt-1')}>
              {tIn('nav', group.title)}
            </p>
          )}
          {group.links.map((link) => {
            const count = (link.badge && badges[link.badge]) || 0;
            const label = tIn('nav', link.label);
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                aria-label={label}
                className={({ isActive }) =>
                  clsx(
                    'group/link relative flex items-center rounded-full outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-white/50',
                    open ? 'h-10' : 'h-11',
                    // The open page's white pill is the sliding highlight behind the links (`.nav-ind`).
                    isActive ? 'text-[#2a0e12]' : 'text-ink-2 hover:bg-surface-alt hover:text-ink',
                  )
                }
              >
                <span
                  className={clsx(
                    'grid w-11 shrink-0 place-items-center transition-[scale] duration-300 ease-spring group-hover/link:scale-[1.12] group-active/link:scale-[0.88]',
                    open ? 'h-10' : 'h-11',
                  )}
                >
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

/** The admin's navigation on wide screens. */
export function AdminSidebar() {
  return <Dock groups={ADMIN_GROUPS} badges={useAdminBadges()} home="/admin" />;
}

/** The same dock for everyone else (customer, store owner, cashier, driver), holding their few tabs. */
export function StaffSidebar({ links, badges = {} }: { links: AdminLink[]; badges?: DockBadges }) {
  return <Dock groups={[{ title: '', links }]} badges={badges} home={links[0].to} />;
}

/** The admin's navigation on phones and tablets. */
export function AdminMenuButton() {
  return <DockMenu groups={ADMIN_GROUPS} badges={useAdminBadges()} home="/admin" />;
}

export function StaffMenuButton({ links, badges = {} }: { links: AdminLink[]; badges?: DockBadges }) {
  return <DockMenu groups={[{ title: '', links }]} badges={badges} home={links[0].to} />;
}

/** A dock beside the page that folds to a rail of icons. */
function Dock({ groups, badges, home }: DockProps) {
  const [pinned, setPinned] = useState(() => localStorage.getItem(PIN_KEY) !== 'rail');
  // Just folded by the button: the pointer is still on the dock, so hovering must not open it again until it leaves.
  const [held, setHeld] = useState(false);
  const toggle = () => {
    localStorage.setItem(PIN_KEY, pinned ? 'rail' : 'open');
    setHeld(pinned);
    setPinned(!pinned);
  };
  // The names show when the dock is pinned open, or (folded) while it is hovered.
  const peek = !pinned && !held;
  return (
    // The aside keeps the dock's place in the page. Folded, the dock still widens over the page on hover or keyboard focus.
    <aside
      className={clsx(
        'sticky top-3 z-40 my-3 ms-3 hidden h-[calc(100dvh-24px)] shrink-0 transition-[width] duration-200 ease-out lg:block',
        pinned ? 'w-64' : 'w-[68px]',
      )}
    >
      <div
        onMouseLeave={() => setHeld(false)}
        className={clsx(
          'absolute inset-y-0 start-0 transition-[width] duration-200 ease-out',
          peek && 'group',
          pinned ? 'w-64' : peek ? 'w-[68px] hover:w-64 focus-within:w-64' : 'w-[68px]',
        )}
      >
        <div className="sidebar-glass no-scrollbar absolute inset-0 overflow-x-hidden overflow-y-auto rounded-[34px] px-3 py-3">
          <NavLink to={home} end className="mb-3 flex h-11 items-center gap-3" aria-label={SITE.name}>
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
          <DockNav open={pinned} groups={groups} badges={badges} />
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

/** A menu button that slides the same dock in over the page (phones and tablets). */
function DockMenu({ groups, badges }: DockProps) {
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
            <DockNav open groups={groups} badges={badges} />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
