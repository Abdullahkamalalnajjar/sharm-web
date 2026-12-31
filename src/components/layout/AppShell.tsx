import clsx from 'clsx';
import { useEffect, useState, type CSSProperties } from 'react';
import {
  BarChart3,
  Bike,
  ChevronDown,
  ChevronLeft,
  Gift,
  Ticket,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Store,
  UserRound,
  Wallet,
  GalleryHorizontalEnd,
  Megaphone,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';

import { useCart, useDeliveryLocation, useMyProfile } from '@/api/queries';
import { BOOT_BASE_MS, bootHolds } from '@/lib/boot';
import { displayName } from '@/lib/display-name';
import { DeliveryPicker } from '@/features/customer/DeliveryPicker';
import { SITE } from '@/lib/site';
import { useAuth } from '@/store/auth';
import { useBrowse } from '@/store/ui';
import type { AppRole } from '@/types';

import { AdminMenuButton, AdminSidebar, StaffMenuButton, StaffSidebar } from './AdminSidebar';
import { LiveBanner, NotificationBell, useLiveNotifications } from './LiveNotifications';
import { ConfirmDialog, LoginPromptSheet, Toaster } from './Overlays';
import { AppBanner, BrandMark, SiteFooter } from './SiteChrome';
import { LanguageButton } from './LanguagePicker';
import { ThemeButton } from './ThemePicker';
import { t, tIn } from '@/lib/i18n';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badgeKey?: 'cart';
  /** Shown in the desktop header only (the phone bar stays at four tabs). */
  desktopOnly?: boolean;
  /** The raised red button in the middle of the phone bar. */
  raised?: boolean;
  /** Shown in the phone bar only (the desktop header has its own). */
  phoneOnly?: boolean;
}

/** Signed out, the customer's "حسابي" tab is the way in. */
const GUEST_ACCOUNT_TAB: NavItem = { to: '/login', label: 'دخول', icon: LogIn, phoneOnly: true };

const NAV: Record<AppRole, NavItem[]> = {
  customer: [
    { to: '/', label: 'الرئيسية', icon: Home, end: true },
    { to: '/custom-order', label: 'طلب خاص', icon: Sparkles, desktopOnly: true },
    { to: '/orders', label: 'طلباتي', icon: ReceiptText },
    { to: '/cart', label: 'السلة', icon: ShoppingBag, badgeKey: 'cart', raised: true },
    { to: '/account', label: 'حسابي', icon: UserRound },
  ],
  storeOwner: [
    { to: '/owner', label: 'محلاتي', icon: Store, end: true },
    { to: '/owner/orders', label: 'الطلبات', icon: ReceiptText },
    { to: '/account', label: 'حسابي', icon: UserRound },
  ],
  admin: [
    { to: '/admin', label: 'الرئيسية', icon: LayoutDashboard, end: true },
    { to: '/admin/orders', label: 'الأوردرات', icon: ReceiptText },
    { to: '/admin/stores', label: 'المحلات', icon: Store },
    { to: '/admin/drivers', label: 'المندوبين', icon: Bike },
    { to: '/admin/offers', label: 'العروض', icon: Gift, desktopOnly: true },
    { to: '/admin/banners', label: 'بانرات الإعلانات', icon: GalleryHorizontalEnd, desktopOnly: true },
    { to: '/admin/coupons', label: 'الكوبونات', icon: Ticket, desktopOnly: true },
    { to: '/admin/users', label: 'المستخدمين', icon: Users, desktopOnly: true },
    { to: '/admin/announcements', label: 'إرسال إشعار', icon: Megaphone, desktopOnly: true },
    { to: '/admin/finance', label: 'المالية', icon: Wallet, desktopOnly: true },
    { to: '/admin/reports', label: 'الإحصائيات', icon: BarChart3, desktopOnly: true },
  ],
  cashier: [
    { to: '/cashier', label: 'الطلبات', icon: ReceiptText, end: true },
    { to: '/account', label: 'حسابي', icon: UserRound },
  ],
  driver: [
    { to: '/driver', label: 'أوردراتي', icon: Bike, end: true },
    { to: '/driver/wallet', label: 'فلوسي', icon: Wallet },
    { to: '/account', label: 'حسابي', icon: UserRound },
  ],
};

/** Header button showing where we deliver; opens the delivery-location sheet. */
function AreaButton() {
  const { location } = useDeliveryLocation();
  const setPickerOpen = useBrowse((s) => s.setPickerOpen);
  return (
    <button
      type="button"
      onClick={() => setPickerOpen(true)}
      aria-label={t('تغيير مكان التوصيل')}
      className="inline-flex min-w-0 items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[1.05rem] font-extrabold text-ink hover:bg-surface-alt lg:mx-0 mx-auto"
    >
      <MapPin className="size-5 shrink-0 text-brand-ink" />
      <span className="truncate max-w-[42vw] sm:max-w-[260px]">{location?.title ?? '...'}</span>
      <ChevronDown className="size-4 shrink-0 opacity-90" />
    </button>
  );
}

export function AppShell() {
  const session = useAuth((s) => s.session);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const location = useLocation();
  const role: AppRole = session?.role ?? 'customer';
  const items = session ? NAV[role] : NAV.customer.map((i) => (i.to === '/account' ? GUEST_ACCOUNT_TAB : i));
  const cart = useCart();
  const cartCount = cart.data?.itemsCount ?? 0;
  const pickerOpen = useBrowse((s) => s.pickerOpen);
  const setPickerOpen = useBrowse((s) => s.setPickerOpen);
  const isCustomer = role === 'customer';
  // On wide screens the admin's pages are in a sidebar, not the top bar.
  const isAdmin = !!session && role === 'admin';
  // The dock's links: the role's tabs, the cart with its count.
  const dockLinks = items.map((i) => ({ to: i.to, label: i.label, icon: i.icon, end: i.end, badge: i.badgeKey }));
  const dockBadges = { cart: cartCount };
  const isHome = location.pathname === '/';
  useLiveNotifications();

  // Nested pages (store, order, checkout) keep the bar but never own an active tab.
  // The admin has no bar: every admin page is in the menu (the header's button on phones, the sidebar on wide screens).
  const showBar =
    !isAdmin && (items.some((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to))) || isHome);

  // On wide screens the admin's bar is just the actions, in the page's corner: the sidebar carries the brand.
  const header = (
    <header
      className={clsx('glass sticky top-0 z-30 border-b border-line text-ink', 'lg:static lg:border-0 lg:bg-none lg:backdrop-filter-none')}
    >
        <div className={clsx('container-site flex min-h-[60px] items-center gap-2', 'lg:max-w-none')}>
          {/* A customer's phone has the bottom bar, and a header full enough without the menu button. */}
          {isAdmin ? (
            <AdminMenuButton />
          ) : (
            <div className={clsx(isCustomer && 'max-md:hidden')}>
              <StaffMenuButton links={dockLinks} badges={dockBadges} />
            </div>
          )}
          <NavLink to={isCustomer ? '/' : items[0].to} className={clsx('flex shrink-0 items-center gap-2 font-extrabold text-ink lg:hidden')} aria-label={SITE.name}>
            <BrandMark />
            <span className="hidden text-[1.1rem] lg:inline">{SITE.name}</span>
          </NavLink>

          {isCustomer && !isHome && <AreaButton />}

          <nav className="hidden" aria-label={t('الرئيسية')}>
            {items.filter((i) => !i.phoneOnly).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-1.5 text-[0.9rem] font-bold transition-colors',
                    isActive ? 'bg-brand/12 text-brand-ink' : 'text-ink-2 hover:bg-surface-alt hover:text-ink',
                  )
                }
              >
                <item.icon className="size-[18px]" />
                {tIn('nav', item.label)}
                {item.badgeKey === 'cart' && cartCount > 0 && (
                  <span className="grid min-w-5 h-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-extrabold text-white">
                    {cartCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className={clsx('flex items-center gap-1.5', isCustomer ? 'lg:ms-auto' : 'ms-auto')}>
            {isCustomer && (
              <NavLink
                to="/cart"
                aria-label={t('السلة')}
                className="hdr-btn relative lg:hidden"
              >
                <ShoppingBag className="size-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 grid min-w-5 h-5 place-items-center rounded-full border-2 border-surface bg-brand px-1 text-[11px] font-extrabold text-white">
                    {cartCount}
                  </span>
                )}
              </NavLink>
            )}
            <ThemeButton />
            {(isCustomer || role === 'admin') && <LanguageButton />}
            {session ? (
              <>
                <NotificationBell />
                <HeaderName email={session.email} />
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  aria-label={t('خروج')}
                  title={t('خروج')}
                  className="hdr-btn gap-1.5 px-2.5 text-sm font-bold"
                >
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">{t('خروج')}</span>
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/login"
                  className="hdr-btn px-3 text-sm font-bold"
                >
                  {t('دخول')}
                </NavLink>
                <NavLink
                  to="/signup"
                  className="hidden h-[38px] items-center rounded-[10px] bg-brand px-3.5 text-sm font-extrabold text-white shadow-brand hover:bg-brand-light sm:inline-flex"
                >
                  {t('حساب جديد')}
                </NavLink>
              </>
            )}
          </div>
        </div>
      </header>
  );

  return (
    <div className="min-h-dvh flex flex-col">
      {isCustomer && <AppBanner />}

      <div className="flex flex-1">
        {isAdmin ? <AdminSidebar /> : <StaffSidebar links={dockLinks} badges={dockBadges} />}
        <div className="docked-pane lg:panel flex min-w-0 flex-1 flex-col lg:m-3 lg:overflow-clip lg:rounded-[34px] lg:px-2 lg:pb-2">
          {header}
          <main className={clsx('min-w-0 flex-1', showBar && 'pb-28 md:pb-10')}>
            <AdminIntro key={location.pathname}>
              <Outlet />
            </AdminIntro>
          </main>
          {isCustomer && <SiteFooter />}
        </div>
      </div>


      {/* Phone bottom bar: floating card, the active tab's icon sits in a tinted pill. */}
      {showBar && (
        <nav
          className="md:hidden fixed inset-x-2 bottom-[calc(10px+env(safe-area-inset-bottom))] z-30 flex h-[68px] items-center justify-around rounded-[22px] border border-line glass px-1 shadow-[0_6px_24px_rgb(0_0_0/0.35)]"
          aria-label={t('الرئيسية')}
        >
          {items
            .filter((i) => !i.desktopOnly)
            .map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="flex h-full min-w-0 flex-1">
                {({ isActive }) => (
                  <span
                    className={clsx(
                      'flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.72rem] font-bold transition-colors',
                      isActive ? 'text-brand-ink' : 'text-ink-2',
                    )}
                  >
                    {item.raised ? (
                      <span className="relative -mt-3.5 grid size-[50px] h-[46px] place-items-center rounded-[14px] bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white shadow-brand animate-bn-pulse">
                        <item.icon className="size-6" />
                        {item.badgeKey === 'cart' && cartCount > 0 && (
                          <span className="absolute -top-[11px] left-1/2 -translate-x-1/2 rounded-[7px] border-2 border-surface bg-danger px-1.5 text-[0.6rem] font-extrabold leading-[1.5] text-white">
                            {cartCount}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span
                        className={clsx(
                          'grid w-12 place-items-center rounded-xl transition-all',
                          isActive ? 'h-12 bg-brand/15' : 'h-8',
                        )}
                      >
                        <item.icon className="size-[22px]" />
                      </span>
                    )}
                    {(!isActive || item.raised) && <span className="max-w-full truncate">{tIn('nav', item.label)}</span>}
                  </span>
                )}
              </NavLink>
            ))}
        </nav>
      )}

      {isCustomer && <DeliveryPicker open={pickerOpen} onClose={() => setPickerOpen(false)} />}
      <LiveBanner />
      <Toaster />
      <ConfirmDialog />
      <LoginPromptSheet />
    </div>
  );
}

/** Page header for nested screens: back arrow, centered title, optional actions. */
export function PageHeader({ title, actions, subtitle }: { title: string; actions?: React.ReactNode; subtitle?: string }) {
  const navigate = useNavigate();
  return (
    <div className="glass sticky top-[60px] z-20 px-4 pt-2.5 pb-2 md:static md:bg-none md:backdrop-filter-none md:pt-4">
      <div className="relative flex items-center justify-center min-h-11">
        <button
          type="button"
          aria-label={t('رجوع')}
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          className="absolute start-0 grid size-10 place-items-center rounded-full hover:bg-surface text-ink"
        >
          <svg viewBox="0 0 24 24" className="size-6 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="text-center px-12">
          <h1 className="text-lg font-extrabold text-ink truncate">{title}</h1>
          {subtitle && <p className="text-xs text-ink-3 font-medium">{subtitle}</p>}
        </div>
        {actions && <div className="absolute end-0 flex items-center gap-1">{actions}</div>}
      </div>
    </div>
  );
}

/** Simple centered title for top-level tabs (no back arrow). */
/** The signed-in person's name in the header (their own name, else the email; never a phone sign-in's made-up email). */
function HeaderName({ email }: { email: string }) {
  const profile = useMyProfile();
  const name = displayName(profile.data?.fullName, email);
  if (!name) return null;
  return <span className="hidden max-w-48 truncate text-sm text-ink-2 lg:inline">{name}</span>;
}

/** A page title's words, each coming up after the one before it (index.css: `.title-word`). */
export function TitleWords({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((word, i) => (
        // The space stays outside the word's box, so the title still wraps between words.
        <span key={i}>
          {i > 0 && ' '}
          <span className="title-word" style={{ '--i': i } as CSSProperties}>
            {word}
          </span>
        </span>
      ))}
    </>
  );
}

/** An admin page's heading: the big title, a line under it, the page's actions at the end. Same as the dashboard's. */
export function AdminTitle({ title, subtitle, actions, back }: { title: string; subtitle?: string; actions?: React.ReactNode; /** A round "back" button before the title, for a page reached from another. */ back?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),10px)] pb-3 md:pt-6">
      {back && (
        <button type="button" aria-label={t('رجوع')} onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} className="hdr-btn size-11">
          <ChevronLeft className="size-5 ltr:rotate-180" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink md:text-[36px] md:ltr:tracking-[-1.2px]">
          <TitleWords text={title} />
        </h1>
        {subtitle && <p className="mt-0.5 text-[13px] font-medium text-ink-3">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

/**
 * Plays the opening (blocks rising out of a blur, then each card's content coming up) once when a page is opened,
 * then gets out of the way. The time covers cards that land a little late, after their data has loaded.
 */
function AdminIntro({ children }: { children: React.ReactNode }) {
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    // The first page also waits for the opening screen to clear (lib/boot.ts).
    const timer = setTimeout(() => setPlaying(false), 2200 + (bootHolds() ? BOOT_BASE_MS : 0));
    return () => clearTimeout(timer);
  }, []);
  return <div className={clsx('w-full', playing && 'intro-page')}>{children}</div>;
}

export function TabHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3 px-4 pt-3.5 pb-3 md:pt-6">
      <h1 className="min-w-0 flex-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink md:text-[36px] md:ltr:tracking-[-1.2px]">
        <TitleWords text={title} />
      </h1>
      {actions}
    </div>
  );
}
