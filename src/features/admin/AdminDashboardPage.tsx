import clsx from 'clsx';
import {
  ArrowDownRight,
  BarChart3,
  ArrowUpRight,
  Banknote,
  Bike,
  ChevronLeft,
  CircleCheck,
  Hourglass,
  Landmark,
  LayoutGrid,
  Package,
  PlusSquare,
  ReceiptText,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Truck,
  UserRoundSearch,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { useAdminDashboard, useAdminOrders, useReport, useTodayReport, useWalletsOverview } from '@/api/queries';
import { Button, ErrorView, IconWell, Loading, SoftCard, StatusChip } from '@/components/ui';
import { Roll, Spark, useEntered } from '@/components/ui/Roll';
import { ADMIN_GROUPS, useAdminBadges } from '@/components/layout/AdminSidebar';
import { LoyaltySettingsCard } from '@/features/loyalty/LoyaltyAdmin';
import { compactNumber, dayLabel, formatFullDate, formatPrice, formatTime, parseUtc, timeAgo } from '@/lib/format';
import { categoryLook, orderStatus, storeStatus } from '@/lib/meta';
import { t, tIn } from '@/lib/i18n';
import type { AdminDashboard, OrderStatus, OrderSummary, ReportPoint, ReportTotals, StoreStatus } from '@/types';

import { AdminStoreCard } from './AdminStoreCard';
import { ChartCard } from './AdminReportsPage';
import { AppFeaturesCard } from './AppFeaturesCard';
import { DeliveryFeesCard } from './DeliveryFeesCard';

/** What an order is waiting for: the orders page filters by it (`?need=`). */
type OrderNeed = 'driver' | 'store';

/** The admin's home: the open orders, what waits for the admin, today's numbers, the month and the money, the latest orders, then the platform itself. */
export function AdminDashboardPage() {
  const dashboard = useAdminDashboard();
  const navigate = useNavigate();
  const d = dashboard.data;

  const openStores = (status?: StoreStatus) => navigate(status ? `/admin/stores?status=${status}` : '/admin/stores');
  const openOrders = (status: OrderStatus | 'all' = 'Pending', need?: OrderNeed) => navigate(`/admin/orders?status=${status}${need ? `&need=${need}` : ''}`);
  const openReports = () => navigate('/admin/reports');

  return (
    <div className="intro flex flex-col gap-4 px-4 pt-[max(env(safe-area-inset-top),14px)] pb-8 md:px-6 md:pt-6">
      {/* The title and the two main actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink md:text-[32px]">{t('لوحة التحكم')}</h1>
          <p className="mt-0.5 text-[13px] font-medium text-ink-3">{formatFullDate(new Date())}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Button size="md" variant="outline" className="bg-surface whitespace-nowrap" icon={<BarChart3 className="size-4 shrink-0" />} onClick={openReports}>
            {t('كل الإحصائيات')}
          </Button>
          <Button
            size="md"
            className="bg-[#2a0e12]! shadow-none! whitespace-nowrap hover:bg-[#43161d]! dark:bg-white! dark:text-[#2a0e12]! dark:hover:bg-white/90!"
            icon={<PlusSquare className="size-4 shrink-0" />}
            onClick={() => navigate('/admin/stores/new')}
          >
            {t('محل جديد')}
          </Button>
        </div>
      </div>

      {dashboard.isLoading ? (
        <Loading />
      ) : dashboard.isError || !d ? (
        <ErrorView message={(dashboard.error as Error)?.message ?? t('حصل خطأ')} onRetry={() => dashboard.refetch()} />
      ) : (
        <>
          <Hero dashboard={d} onOrders={openOrders} onDrivers={() => navigate('/admin/drivers')} />
          <Attention dashboard={d} onOrders={openOrders} onStores={() => openStores('PendingApproval')} onFinance={() => navigate('/admin/finance')} />

          <section className="flex flex-col gap-3">
            <SectionHead title={t('النهارده')} action={t('كل الإحصائيات')} onAction={openReports} />
            <TodayKpis onOpen={openReports} />
          </section>

          {/* The month beside the money, the latest orders beside the stores: each pair is as tall as its taller card (wide screens; stacked elsewhere). */}
          <div className="grid items-stretch gap-4 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <MonthChart />
            </div>
            <FinanceCard onOpen={() => navigate('/admin/finance')} />
          </div>
          <div className="grid items-stretch gap-4 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <RecentOrders onOpen={(id) => navigate(`/admin/orders/${id}`)} onAll={() => openOrders('all')} />
            </div>
            <StoresCard dashboard={d} onAll={() => openStores()} onSelect={openStores} />
          </div>

          <PlatformCard dashboard={d} onStores={() => openStores()} onDrivers={() => navigate('/admin/drivers')} />

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <SoftCard className="p-4 md:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="min-w-0 flex-1 font-extrabold text-ink">{t('المحلات حسب القسم')}</h3>
                <Button variant="ghost" size="sm" className="whitespace-nowrap" icon={<SlidersHorizontal className="size-4" />} onClick={() => navigate('/admin/categories')}>
                  {t('إدارة الأقسام')}
                </Button>
              </div>
              <StoreCategoryBreakdown dashboard={d} />
            </SoftCard>
            <section className="flex min-w-0 flex-col gap-3">
              <SectionHead title={t('الإعدادات')} />
              <DeliveryFeesCard />
              <LoyaltySettingsCard />
              <AppFeaturesCard />
            </section>
          </div>

          {d.pendingApprovals.length > 0 && (
            <section className="flex flex-col gap-3">
              <SectionHead title={t('مستنية موافقتك')} action={t('عرض الكل')} onAction={() => openStores('PendingApproval')} />
              <div className="grid gap-3 md:grid-cols-2">
                {d.pendingApprovals.map((s) => (
                  <AdminStoreCard key={s.id} store={s} />
                ))}
              </div>
            </section>
          )}

          <Shortcuts />
        </>
      )}
    </div>
  );
}

/** The link at the end of a heading ("all orders ›"). */
function MoreLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[13px] font-bold text-brand-ink hover:underline">
      {label}
      <ChevronLeft className="size-4 ltr:rotate-180" />
    </button>
  );
}

/** A heading over a group of cards. */
function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center gap-2 px-1.5">
      <h2 className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-ink">{title}</h2>
      {action && onAction && <MoreLink label={action} onClick={onAction} />}
    </div>
  );
}

/** A heading inside a card. */
function CardTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <h3 className="min-w-0 flex-1 truncate font-extrabold text-ink">{title}</h3>
      {action && onAction && <MoreLink label={action} onClick={onAction} />}
    </div>
  );
}

/** The wine card: how many orders are open, and a tile for each stage of them. A tile opens those orders. */
function Hero({
  dashboard: d,
  onOrders,
  onDrivers,
}: {
  dashboard: AdminDashboard;
  onOrders: (s: OrderStatus | 'all', need?: OrderNeed) => void;
  onDrivers: () => void;
}) {
  const open = d.pendingOrders + d.ordersInProgress;
  const tiles: { status: OrderStatus | 'all'; need?: OrderNeed; label: string; count: number; icon: LucideIcon }[] = [
    { status: 'Pending', label: t('جديدة'), count: d.pendingOrders, icon: orderStatus('Pending').Icon },
    { status: 'Confirmed', label: t('شغالة'), count: d.ordersInProgress, icon: orderStatus('Confirmed').Icon },
    { status: 'all', need: 'driver', label: t('محتاجة مندوب'), count: d.unassignedOrders, icon: UserRoundSearch },
  ];
  return (
    <section className="hero-wine flex flex-col gap-6 rounded-[30px] p-5 md:p-7 xl:flex-row xl:items-center">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-4">
        <span className="hero-tile inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold">
          <span className="size-1.5 rounded-full bg-highlight" />
          {t('الأوردرات المفتوحة')}
        </span>
        <div>
          <h2 className="text-[26px] font-extrabold leading-[1.2] tracking-tight md:text-[34px]">{t('عندك {n} أوردر مفتوح دلوقتي', { n: open })}</h2>
          <button type="button" onClick={() => onOrders('Delivered')} className="mt-1.5 text-start text-[13px] font-medium text-white/75 hover:text-white">
            {t('اتوصل {n} أوردر لحد دلوقتي', { n: d.deliveredOrders.toLocaleString('en-US') })}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="md" className="bg-white! text-[#2a0e12]! shadow-none! whitespace-nowrap hover:bg-white/90!" icon={<ReceiptText className="size-4 shrink-0" />} onClick={() => onOrders('all')}>
            {t('كل الأوردرات')}
          </Button>
          <Button size="md" className="hero-tile text-white! shadow-none! whitespace-nowrap hover:bg-white/20!" icon={<Bike className="size-4 shrink-0" />} onClick={onDrivers}>
            {tIn('nav', 'المندوبين')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 xl:w-[480px] xl:shrink-0">
        {tiles.map((x) => (
          <button
            key={x.label}
            type="button"
            onClick={() => onOrders(x.status, x.need)}
            className="hero-tile flex min-w-0 flex-col items-start justify-between gap-3 rounded-[22px] px-3.5 py-3.5 text-start transition-colors hover:bg-white/20 md:px-4 md:py-4"
          >
            <span className="hero-tile grid size-9 place-items-center rounded-full">
              <x.icon className="size-4" />
            </span>
            <span className="min-w-0">
              <Roll value={String(x.count)} className="block text-[30px] font-extrabold leading-none tabular-nums md:text-[36px]" />
              <span className="mt-1.5 block text-[12px] font-semibold leading-tight text-white/75">{x.label}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Everything waiting for the admin, a card each; one calm line when nothing is. */
function Attention({
  dashboard: d,
  onOrders,
  onStores,
  onFinance,
}: {
  dashboard: AdminDashboard;
  onOrders: (s: OrderStatus | 'all', need?: OrderNeed) => void;
  onStores: () => void;
  onFinance: () => void;
}) {
  const withdrawals = useAdminBadges().withdrawals;
  const items: { icon: LucideIcon; count: number; text: string; color: string; onClick: () => void }[] = [
    { icon: Hourglass, count: d.pendingOrders, text: t('أوردر جديد مستني مراجعة'), color: 'var(--color-warning)', onClick: () => onOrders('Pending') },
    { icon: UserRoundSearch, count: d.unassignedOrders, text: t('أوردر محتاج مندوب'), color: 'var(--color-series-1)', onClick: () => onOrders('all', 'driver') },
    { icon: Store, count: d.pendingStores, text: t('محل مستني موافقتك'), color: 'var(--color-series-3)', onClick: onStores },
    { icon: Banknote, count: withdrawals, text: t('طلب سحب فلوس'), color: 'var(--color-success)', onClick: onFinance },
  ].filter((i) => i.count > 0);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2 px-1.5">
        <h2 className="min-w-0 truncate text-[17px] font-extrabold text-ink">{t('محتاج منك')}</h2>
        {items.length > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs font-extrabold text-white tabular-nums">
            {items.reduce((sum, i) => sum + i.count, 0)}
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <SoftCard className="flex items-center gap-3 p-4">
          <IconWell icon={CircleCheck} size={40} color="var(--color-success)" />
          <span className="min-w-0 flex-1 text-sm font-bold text-ink-2">{t('مفيش حاجة مستنياك دلوقتي')}</span>
        </SoftCard>
      ) : (
        // The cards share the row evenly, however many there are: four go two by two until the pane has room for all in a line.
        <div className={clsx('grid gap-3', items.length === 4 ? 'sm:grid-cols-2 min-[87.5rem]:grid-cols-4' : items.length === 3 ? 'sm:grid-cols-3' : items.length === 2 && 'sm:grid-cols-2')}>
          {items.map((i) => (
            <SoftCard key={i.text} as="button" onClick={i.onClick} className="group flex items-center gap-3 rounded-[24px] p-3.5">
              <IconWell icon={i.icon} size={46} color={i.color} />
              <span className="min-w-0 flex-1">
                <Roll value={String(i.count)} className="block text-[24px] font-extrabold leading-none text-ink tabular-nums" />
                <span className="mt-1 block text-[13px] font-bold leading-tight text-ink-2">{i.text}</span>
              </span>
              <ChevronLeft className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink ltr:rotate-180" />
            </SoftCard>
          ))}
        </div>
      )}
    </section>
  );
}

/** Change against yesterday, as "+12%"; nothing when there is no yesterday to compare with. */
function change(now: number, before: number): { text: string; up: boolean } | null {
  if (before === 0) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return { text: `${pct > 0 ? '+' : ''}${pct}%`, up: pct >= 0 };
}

/** Today's four numbers, each against yesterday. */
function TodayKpis({ onOpen }: { onOpen: () => void }) {
  const report = useTodayReport().data;
  const now = report?.totals;
  const before = report?.previous;
  const kpi = (pick: (r: ReportTotals) => number) => ({ value: now ? pick(now) : null, delta: now && before ? change(pick(now), pick(before)) : null });
  // The little line on each tile: the last two weeks, from the month's report (the same one the chart below loads).
  const [monthKey] = useState(() => ({ period: 'month' as const, date: new Date() }));
  const today = new Date();
  const days = (useReport(monthKey).data?.points ?? []).filter((p) => new Date(p.start) <= today).slice(-14);
  const trend = (pick: (p: ReportPoint) => number) => days.map(pick);
  const tiles: { icon: LucideIcon; label: string; color: string; money: boolean; data: ReturnType<typeof kpi>; trend: number[] }[] = [
    { icon: Banknote, label: t('مبيعات النهارده'), color: 'var(--color-brand-ink)', money: true, data: kpi((r) => r.sales), trend: trend((p) => p.sales) },
    { icon: ShoppingBag, label: t('أوردرات النهارده'), color: 'var(--color-series-3)', money: false, data: kpi((r) => r.ordersPlaced), trend: trend((p) => p.ordersPlaced) },
    { icon: Truck, label: t('ربح التوصيل'), color: 'var(--color-success)', money: true, data: kpi((r) => r.deliveryFees), trend: trend((p) => p.deliveryFees) },
    { icon: ReceiptText, label: t('متوسط الأوردر'), color: 'var(--color-accent)', money: true, data: kpi((r) => r.averageOrder), trend: trend((p) => (p.ordersPlaced > 0 ? p.sales / p.ordersPlaced : 0)) },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {tiles.map((k) => (
        <SoftCard key={k.label} as="button" onClick={onOpen} className="flex flex-col rounded-[28px] p-4 md:p-5">
          <div className="flex items-center gap-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${k.color} 14%, transparent)`, color: k.color }}>
              <k.icon className="size-[18px]" />
            </span>
            <span className="flex-1" />
            {k.data.delta && (
              <span className={clsx('inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-extrabold', k.data.delta.up ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger')}>
                {k.data.delta.up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                <span dir="ltr">{k.data.delta.text}</span>
              </span>
            )}
          </div>
          <p className="mt-5 truncate text-[18px] font-extrabold leading-none text-ink tabular-nums min-[22.5rem]:text-[24px] sm:text-[30px]">
            {k.data.value === null ? '—' : <Roll value={k.money ? formatPrice(Math.round(k.data.value)) : compactNumber(k.data.value)} />}
          </p>
          <div className="mt-2 flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-ink-2">{k.label}</p>
              <p className="truncate text-[11px] font-medium text-ink-3">{k.data.delta ? t('عن امبارح') : t('مفيش مقارنة بامبارح')}</p>
            </div>
            <Spark values={k.trend} className="text-brand-ink max-sm:hidden xl:max-[87.49rem]:hidden" />
          </div>
        </SoftCard>
      ))}
    </div>
  );
}

/** This month's bars (money or orders), from the statistics page. */
function MonthChart() {
  const [key] = useState(() => ({ period: 'month' as const, date: new Date() }));
  const report = useReport(key);
  if (report.isLoading) return <SoftCard className="h-full min-h-[290px] animate-pulse">{null}</SoftCard>;
  if (!report.data) return null;
  return <ChartCard report={report.data} reportKey={key} />;
}

/** When an order came in: how long ago for one of today, the day and time for an older one. */
const orderWhen = (o: OrderSummary) => (parseUtc(o.createdUtc).toDateString() === new Date().toDateString() ? timeAgo(o.createdUtc) : `${dayLabel(o.createdUtc)} • ${formatTime(o.createdUtc)}`);

/** The newest orders: status, number and store, when, how much. */
function RecentOrders({ onOpen, onAll }: { onOpen: (id: number) => void; onAll: () => void }) {
  const orders = useAdminOrders(null);
  const rows = (orders.data ?? []).slice(0, 6);
  return (
    <SoftCard className="flex h-full flex-col overflow-hidden">
      <div className="px-4 pt-4 pb-3 md:px-5">
        <CardTitle title={t('آخر الأوردرات')} action={t('كل الأوردرات')} onAction={onAll} />
      </div>
      {orders.isLoading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-ink-3">{t('لسه مفيش أوردرات')}</p>
      ) : (
        <div className="border-t border-line">
          {rows.map((o) => {
            const meta = orderStatus(o.status);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => onOpen(o.id)}
                className="group flex w-full items-center gap-3 border-b border-line px-4 py-3 text-start text-sm last:border-b-0 hover:bg-surface-alt/50 md:px-5"
              >
                <IconWell icon={o.isCustomOrder ? Sparkles : meta.Icon} size={40} color={o.isCustomOrder ? 'var(--color-custom)' : meta.color} />
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold text-ink tabular-nums">
                    <bdi dir="ltr">#{o.number}</bdi>
                  </span>
                  <span className={clsx('block truncate text-xs', o.isCustomOrder ? 'font-bold text-custom' : 'text-ink-2')}>
                    {o.isCustomOrder ? t('طلب خاص') : <bdi>{o.storeNames.join(' • ')}</bdi>}
                  </span>
                </span>
                <span className="w-32 shrink-0 truncate text-xs text-ink-3 max-md:hidden">{orderWhen(o)}</span>
                <span className="flex shrink-0 flex-col items-end gap-1 md:flex-row-reverse md:items-center md:gap-4">
                  <span className="md:w-[130px]">
                    <StatusChip label={meta.label} color={meta.color} />
                  </span>
                  <span className="font-extrabold whitespace-nowrap text-ink tabular-nums md:w-24">{formatPrice(o.total)}</span>
                </span>
                <ChevronLeft className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink max-md:hidden ltr:rotate-180" />
              </button>
            );
          })}
        </div>
      )}
    </SoftCard>
  );
}

/** Money at a glance: the app's commission on top, what is owed and what the drivers hold under it. Opens the finance page. */
function FinanceCard({ onOpen }: { onOpen: () => void }) {
  const o = useWalletsOverview().data;
  const pending = o?.pendingWithdrawalsCount ?? 0;
  const rows: { icon: LucideIcon; label: string; value: number | undefined; color: string }[] = [
    { icon: Store, label: t('للمحلات'), value: o?.owedToStores, color: 'var(--color-series-3)' },
    { icon: Bike, label: t('كاش مع المناديب'), value: o?.cashWithDrivers, color: 'var(--color-series-1)' },
  ];
  return (
    <SoftCard as="button" onClick={onOpen} className="group flex h-full flex-col p-4 md:p-5">
      <div className="flex items-center gap-3">
        <IconWell icon={Landmark} size={40} color="var(--color-success)" />
        <span className="min-w-0 flex-1 truncate font-extrabold text-ink">{t('المالية')}</span>
        <ChevronLeft className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink ltr:rotate-180" />
      </div>
      <p className="mt-5 text-xs font-bold text-ink-3">{t('العمولة')}</p>
      <p className="mt-1 truncate text-[30px] font-extrabold leading-none text-ink tabular-nums">{o ? <Roll value={formatPrice(Math.round(o.commissionEarned))} /> : '—'}</p>
      <div className="mt-5 flex flex-1 flex-col justify-end gap-2">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-2.5 rounded-2xl bg-surface-alt px-3 py-2.5">
            <r.icon className="size-[18px] shrink-0" style={{ color: r.color }} />
            <span className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-ink-2">{r.label}</span>
            <span className="shrink-0 font-extrabold whitespace-nowrap text-ink tabular-nums">{r.value === undefined ? '—' : formatPrice(r.value)}</span>
          </div>
        ))}
        {pending > 0 && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-warning/10 px-3 py-2.5">
            <Banknote className="size-[18px] shrink-0 text-warning" />
            <span className="min-w-0 flex-1 text-[13px] font-bold leading-tight text-ink">{t('{n} طلب سحب', { n: pending })}</span>
            <span className="shrink-0 font-extrabold whitespace-nowrap text-ink tabular-nums">{formatPrice(o?.pendingWithdrawalsAmount ?? 0)}</span>
          </div>
        )}
      </div>
    </SoftCard>
  );
}

/** The stores: how many are open right now as a ring, then each status as a meter. */
function StoresCard({ dashboard: d, onAll, onSelect }: { dashboard: AdminDashboard; onAll: () => void; onSelect: (s: StoreStatus) => void }) {
  const share = d.activeStores > 0 ? Math.min(1, d.openStores / d.activeStores) : 0;
  // The ring: a circle of radius 52, drawn from the top.
  const around = 2 * Math.PI * 52;
  const entered = useEntered();
  return (
    <SoftCard className="flex h-full flex-col p-4 md:p-5">
      <CardTitle title={tIn('nav', 'المحلات')} action={t('عرض الكل')} onAction={onAll} />
      <div className="flex flex-1 items-center gap-4 py-4">
        <span className="relative grid size-[112px] shrink-0 place-items-center">
          <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-surface-high)" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="var(--color-success)"
              strokeWidth="10"
              strokeLinecap="round"
              className="ring-draw"
              strokeDasharray={`${entered ? around * share : 0} ${around}`}
            />
          </svg>
          <span dir="ltr">
            <Roll value={`${Math.round(share * 100)}%`} className="text-[24px] font-extrabold leading-none text-ink tabular-nums" />
          </span>
        </span>
        <span className="min-w-0">
          <span className="block text-[19px] font-extrabold leading-tight text-ink">{t('{n} مفتوح دلوقتي', { n: d.openStores })}</span>
          <span className="mt-1 block text-[13px] font-medium text-ink-3">{t('من {n}', { n: d.activeStores })}</span>
        </span>
      </div>
      <StoreStatusMeters dashboard={d} onSelect={onSelect} />
    </SoftCard>
  );
}

/** The platform's size: people, stores, products, a tile each. */
function PlatformCard({ dashboard: d, onStores, onDrivers }: { dashboard: AdminDashboard; onStores: () => void; onDrivers: () => void }) {
  const tiles: { icon: LucideIcon; label: string; value: number; caption?: string; color: string; onClick?: () => void }[] = [
    { icon: Store, label: tIn('nav', 'المحلات'), value: d.totalStores, caption: t('{n} مفتوح دلوقتي', { n: d.openStores }), color: 'var(--color-series-3)', onClick: onStores },
    { icon: Users, label: t('الزباين'), value: d.customers, color: 'var(--color-brand-ink)' },
    { icon: Bike, label: t('المندوبين المفعّلين'), value: d.activeDrivers, color: 'var(--color-series-1)', onClick: onDrivers },
    { icon: Store, label: t('أصحاب المحلات'), value: d.storeOwners, color: 'var(--color-accent)' },
    { icon: Package, label: t('المنتجات'), value: d.totalProducts, caption: d.unavailableProducts > 0 ? t('{n} خلصان', { n: d.unavailableProducts }) : undefined, color: 'var(--color-series-2)' },
    { icon: LayoutGrid, label: t('الأقسام'), value: d.totalCategories, color: 'var(--color-custom)' },
  ];
  return (
    <SoftCard className="p-4 md:p-5">
      <h3 className="font-extrabold text-ink">{t('المنصة')}</h3>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((x) => (
          <button
            key={x.label}
            type="button"
            disabled={!x.onClick}
            onClick={x.onClick}
            className="flex min-w-0 flex-col items-start gap-2.5 rounded-2xl bg-surface-alt p-3 text-start transition-colors enabled:hover:bg-surface-high"
          >
            <x.icon className="size-[18px]" style={{ color: x.color }} />
            <span className="min-w-0 max-w-full">
              <span className="block text-[22px] font-extrabold leading-none text-ink tabular-nums">{compactNumber(x.value)}</span>
              <span className="mt-1.5 block truncate text-[12px] font-bold text-ink-2">{x.label}</span>
              {/* Every tile keeps the caption's line, so the row of tiles is one height. */}
              <span className="block truncate text-[11px] text-ink-3">{x.caption ?? '\u00a0'}</span>
            </span>
          </button>
        ))}
      </div>
    </SoftCard>
  );
}

/** Phones have no sidebar: every admin page as a tile. */
function Shortcuts() {
  const navigate = useNavigate();
  const links = ADMIN_GROUPS.flatMap((g) => g.links).filter((l) => l.to !== '/admin');
  return (
    <section className="lg:hidden">
      <h3 className="mb-2 font-extrabold text-ink">{t('كل الصفحات')}</h3>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {links.map((l) => (
          <button
            key={l.to}
            type="button"
            onClick={() => navigate(l.to)}
            className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface px-1 py-3 text-center hover:bg-surface-alt"
          >
            <l.icon className="size-[22px] text-brand-ink" />
            <span className="max-w-full truncate text-[12px] font-bold text-ink">{tIn('nav', l.label)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** One stacked bar plus a legend that doubles as the data table (label · count · share). */
function StoreCategoryBreakdown({ dashboard }: { dashboard: AdminDashboard }) {
  const [focused, setFocused] = useState<number | null>(null);
  const rows = dashboard.storesByCategory.map((c) => ({ ...c, look: categoryLook(c.icon) }));
  const total = rows.reduce((n, c) => n + c.count, 0);
  if (total === 0) return <p className="py-3 text-ink-3">{t('لسه مفيش محلات')}</p>;
  const opacity = (id: number) => (focused === null || focused === id ? 1 : 0.3);
  const toggle = (id: number) => setFocused((f) => (f === id ? null : id));

  return (
    <div className="mt-3">
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded">
        {rows
          .filter((c) => c.count > 0)
          .map((c) => (
            <button
              key={c.categoryId}
              type="button"
              title={`${c.name}: ${c.count}`}
              onClick={() => toggle(c.categoryId)}
              style={{ flex: c.count, background: c.look.color, opacity: opacity(c.categoryId) }}
              className="transition-opacity"
            />
          ))}
      </div>
      <div className="mt-3 flex flex-col">
        {rows.map((c) => (
          <button
            key={c.categoryId}
            type="button"
            disabled={c.count === 0}
            onClick={() => toggle(c.categoryId)}
            className="flex items-center gap-2.5 rounded-lg px-0.5 py-1.5 transition-opacity"
            style={{ opacity: opacity(c.categoryId) }}
          >
            <span className="size-2.5 rounded-[3px]" style={{ background: c.look.color }} />
            <c.look.Icon className="size-[18px] text-ink-2" />
            <span className="flex-1 text-start text-ink">{c.name}</span>
            <span className="font-bold text-ink tabular-nums">{c.count}</span>
            <span className="w-12 text-end text-ink-3 tabular-nums">{Math.round((c.count * 100) / total)}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Store status as meters: status color fill on a lighter track of the same color. */
function StoreStatusMeters({ dashboard, onSelect }: { dashboard: AdminDashboard; onSelect: (s: StoreStatus) => void }) {
  const order: StoreStatus[] = ['Active', 'PendingApproval', 'Suspended'];
  const count = (s: StoreStatus) => (s === 'Active' ? dashboard.activeStores : s === 'PendingApproval' ? dashboard.pendingStores : dashboard.suspendedStores);
  const total = dashboard.totalStores;
  return (
    <div className="flex flex-col">
      {order.map((s) => {
        const meta = storeStatus(s);
        return (
          <button key={s} type="button" onClick={() => onSelect(s)} className="rounded-lg px-0.5 py-2 text-start hover:bg-surface-alt/50">
            <div className="flex items-center gap-2">
              <meta.Icon className="size-[18px]" style={{ color: meta.color }} />
              <span className="min-w-0 flex-1 truncate text-ink">{meta.label}</span>
              <span className="font-bold text-ink tabular-nums">{count(s)}</span>
              <ChevronLeft className="size-[18px] text-ink-3 ltr:rotate-180" />
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded" style={{ background: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}>
              <div className="h-full rounded" style={{ width: `${total === 0 ? 0 : (count(s) / total) * 100}%`, background: meta.color }} />
            </div>
          </button>
        );
      })}
    </div>
  );
}
