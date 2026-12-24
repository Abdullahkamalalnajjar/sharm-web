import clsx from 'clsx';
import {
  BarChart3,
  Bike,
  Flag,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  GalleryHorizontalEnd,
  LayoutTemplate,
  Megaphone,
  ReceiptText,
  Store,
  Ticket,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router';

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

/** The admin's navigation on wide screens, beside the page. */
export function AdminSidebar() {
  const badges = useAdminBadges();
  return (
    // A rail of icons that keeps its place in the page; on hover (or keyboard focus) it widens over the page to show the names.
    <aside className="sticky top-3 z-40 my-3 ms-3 hidden h-[calc(100dvh-24px)] w-[68px] shrink-0 lg:block">
      <div className="card sidebar-glass no-scrollbar group absolute inset-y-0 start-0 w-[68px] overflow-x-hidden overflow-y-auto rounded-[34px] px-3 py-3 transition-[width] duration-200 ease-out hover:w-64 focus-within:w-64">
        <NavLink to="/admin" className="mb-3 flex h-11 items-center gap-3" aria-label={SITE.name}>
          <BrandMark size={44} red className="rounded-full!" />
          <span className="truncate text-[15px] font-extrabold text-ink opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
            {SITE.name}
          </span>
        </NavLink>
        <nav aria-label={t('لوحة التحكم')} className="flex flex-col">
          {ADMIN_GROUPS.map((group, index) => (
            <div key={group.title} className={clsx('flex flex-col gap-1', index > 0 && 'mt-2 border-t border-line pt-2')}>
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
                        'relative flex h-11 items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/40',
                        isActive
                          ? 'bg-white text-[#2a0e12] shadow-[0_4px_14px_rgb(58_10_16/0.14)] dark:bg-white/20 dark:text-white dark:shadow-none'
                          : 'text-ink-2 hover:bg-surface-alt hover:text-ink',
                      )
                    }
                  >
                    <span className="grid size-11 shrink-0 place-items-center">
                      <link.icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-bold opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                      {label}
                    </span>
                    {count > 0 && (
                      <>
                        {/* Closed: a dot on the icon. Open: the count at the row's end. */}
                        <span className="absolute start-7 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-extrabold text-white group-hover:hidden group-focus-within:hidden">
                          {count}
                        </span>
                        <span className="me-2.5 hidden h-6 min-w-6 shrink-0 place-items-center rounded-full bg-surface-high px-1.5 text-[12px] font-extrabold tabular-nums group-hover:grid group-focus-within:grid">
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
      </div>
    </aside>
  );
}
