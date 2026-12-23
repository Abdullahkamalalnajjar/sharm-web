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
    <aside className="card sidebar-glass no-scrollbar sticky top-3 my-3 ms-3 hidden h-[calc(100dvh-24px)] w-[68px] shrink-0 overflow-y-auto rounded-full px-2.5 py-3 lg:block">
      <NavLink to="/admin" className="mb-3 grid place-items-center" aria-label={SITE.name} title={SITE.name}>
        <BrandMark size={44} red className="rounded-full!" />
      </NavLink>
      <nav aria-label={t('لوحة التحكم')} className="flex flex-col items-center">
        {ADMIN_GROUPS.map((group, index) => (
          <div key={group.title} className={clsx('flex flex-col items-center gap-1', index > 0 && 'mt-2 border-t border-line pt-2')}>
            {group.links.map((link) => {
              const count = link.badge ? badges[link.badge] : 0;
              const label = tIn('nav', link.label);
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  title={label}
                  aria-label={label}
                  className={({ isActive }) =>
                    clsx(
                      'relative grid size-11 place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/40',
                      isActive
                        ? 'bg-white text-[#2a0e12] shadow-[0_4px_14px_rgb(58_10_16/0.14)] dark:bg-white/20 dark:text-white dark:shadow-none'
                        : 'text-ink-2 hover:bg-surface-alt hover:text-ink',
                    )
                  }
                >
                  <link.icon className="size-5" />
                  {count > 0 && (
                    <span className="absolute -end-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-extrabold text-white">
                      {count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
