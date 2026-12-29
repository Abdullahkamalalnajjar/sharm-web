import clsx from 'clsx';
import { Bike, ChevronLeft, Hourglass, ReceiptText, Search, SearchX, Sparkles, Store, UserRoundSearch, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { useAdminOrders } from '@/api/queries';
import { AdminTitle } from '@/components/layout/AppShell';
import { EmptyView, ErrorView, IconWell, Loading, SoftCard, StatusChip } from '@/components/ui';
import { Roll } from '@/components/ui/Roll';
import { OrderStatusBadge, OrderSummaryCard, ScheduledChip, needsDriver } from '@/features/orders/OrderWidgets';
import { formatDay, formatPrice, formatTime, parseUtc } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { orderStatus } from '@/lib/meta';
import type { OrderStatus, OrderSummary } from '@/types';

const FILTERS: [string, OrderStatus | 'all'][] = [
  ['جديدة', 'Pending'],
  ['مقبولة', 'Confirmed'],
  ['بتتجهز', 'Processing'],
  ['جاهزة للتسليم', 'ReadyForPickup'],
  ['في الطريق', 'OutForDelivery'],
  ['اتوصلت', 'Delivered'],
  ['ملغية', 'Cancelled'],
  ['الكل', 'all'],
];

/** What an order is waiting for, beyond its status: the hero's tiles filter by it (`?need=`). */
type Need = 'driver' | 'store';

const COLUMNS = 'grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_110px_160px_128px]';

const waitingForStore = (o: OrderSummary) => o.status === 'Pending' && o.storeDecision === 'Pending';
const missingDriver = (o: OrderSummary) => needsDriver(o, o.driverName != null);

/** "النهارده" / "امبارح" / the day, for the heading over a day's orders. */
function dayLabel(date: Date): string {
  const now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000);
  return days === 0 ? t('النهارده') : days === 1 ? t('امبارح') : formatDay(date);
}

/** "من ١٢ دقيقة": how long an open order has been waiting. */
function ago(utc: string): string {
  const minutes = Math.floor((Date.now() - parseUtc(utc).getTime()) / 60_000);
  if (minutes < 1) return t('دلوقتي');
  if (minutes < 60) return t('من {n} دقيقة', { n: minutes });
  return t('من {n} ساعة', { n: Math.floor(minutes / 60) });
}

/** Every order in the app: what is open on top, a tab per status, then the orders by day (a table on wide screens, cards elsewhere). Defaults to new orders. */
export function AdminOrdersPage() {
  const [params, setParams] = useSearchParams();
  const raw = (params.get('status') ?? 'Pending') as OrderStatus | 'all';
  const need = params.get('need') as Need | null;
  // All orders once: each tab shows its count and switching tabs needs no new request.
  const orders = useAdminOrders(null);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  // Set from a customer's account sheet: only that customer's orders.
  const customer = params.get('customer');

  const all = orders.data ?? [];
  const q = query.trim().toLowerCase();
  const matches = (o: OrderSummary) =>
    !q ||
    o.number.toLowerCase().includes(q) ||
    o.storeNames.some((s) => s.toLowerCase().includes(q)) ||
    (o.customerEmail ?? '').toLowerCase().includes(q) ||
    o.addressLabel.toLowerCase().includes(q) ||
    (o.driverName ?? '').toLowerCase().includes(q);
  const mine = customer ? all.filter((o) => o.customerEmail?.toLowerCase() === customer.toLowerCase()) : all;
  const count = (value: OrderStatus | 'all') => (value === 'all' ? mine.length : mine.filter((o) => o.status === value).length);
  const needed = (o: OrderSummary) => (need === 'driver' ? missingDriver(o) : need === 'store' ? waitingForStore(o) : true);
  const list = mine.filter((o) => (raw === 'all' || o.status === raw) && needed(o) && matches(o));
  const open = (o: OrderSummary) => navigate(`/admin/orders/${o.id}`);

  /** A tab or a hero tile: the status to show, and what the orders must be waiting for (nothing = every order in that status). */
  const show = (status: OrderStatus | 'all', waitingFor?: Need) => {
    params.set('status', status);
    if (waitingFor) params.set('need', waitingFor);
    else params.delete('need');
    setParams(params, { replace: true });
  };
  const clear = (name: 'customer' | 'need') => {
    params.delete(name);
    setParams(params, { replace: true });
  };

  // Consecutive orders of one day share a heading (the list comes newest first).
  const days: { key: string; label: string; orders: OrderSummary[] }[] = [];
  for (const o of list) {
    const date = parseUtc(o.createdUtc);
    const key = date.toDateString();
    const last = days[days.length - 1];
    if (last?.key === key) last.orders.push(o);
    else days.push({ key, label: dayLabel(date), orders: [o] });
  }

  return (
    <div className="pb-8">
      <AdminTitle
        title={tIn('nav', 'الأوردرات')}
        subtitle={orders.data ? t('{n} أوردر', { n: all.length }) : undefined}
        actions={
          <label className="flex h-11 w-full items-center gap-2 rounded-full border border-line bg-surface px-4 focus-within:border-brand sm:w-[340px]">
            <Search className="size-5 shrink-0 text-ink-2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('رقم الأوردر، المحل، الزبون، المندوب')}
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:font-medium placeholder:text-ink-3"
            />
            {query && (
              <button type="button" aria-label={tIn('admin', 'مسح')} onClick={() => setQuery('')} className="shrink-0 text-ink-2 hover:text-ink">
                <X className="size-5" />
              </button>
            )}
          </label>
        }
      />

      {orders.data && (
        <div className="px-4">
          <OpenOrdersHero orders={mine} status={raw} need={need} onShow={show} />
        </div>
      )}

      <div className="glass sticky top-[60px] z-20 mt-3 px-4 py-2.5 lg:top-2 lg:mx-4 lg:rounded-full lg:border lg:border-line lg:px-1.5 lg:py-1.5">
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 no-scrollbar lg:mx-0 lg:px-0">
          {FILTERS.map(([label, value]) => {
            const selected = raw === value;
            const meta = value === 'all' ? null : orderStatus(value);
            return (
              <button
                key={value}
                type="button"
                onClick={() => show(value)}
                aria-pressed={selected}
                className={clsx(
                  'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold whitespace-nowrap transition-colors',
                  selected ? 'border-brand bg-brand text-white shadow-brand' : 'border-line bg-surface text-ink hover:bg-surface-alt lg:border-transparent lg:bg-transparent',
                )}
              >
                {meta && <meta.Icon className="size-4" style={{ color: selected ? '#fff' : meta.color }} />}
                {t(label)}
                {orders.data && (
                  <span className={clsx('rounded-full px-1.5 text-xs font-bold tabular-nums', selected ? 'bg-white/20 text-white' : 'bg-surface-alt text-ink-2')}>{count(value)}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {(customer || need) && (
        <div className="flex flex-wrap gap-2 px-4 pt-3">
          {customer && <FilterTag label={t('أوردرات {n}', { n: customer.endsWith('@phone.sharm.app') ? customer.split('@')[0] : customer })} onClear={() => clear('customer')} />}
          {need && <FilterTag label={need === 'driver' ? t('محتاج مندوب') : t('مستني المحل')} onClear={() => clear('need')} />}
        </div>
      )}

      <div className="px-4 pt-3">
        {orders.isLoading ? (
          <Loading />
        ) : orders.isError ? (
          <ErrorView message={(orders.error as Error).message} onRetry={() => orders.refetch()} />
        ) : list.length === 0 ? (
          <EmptyView
            icon={q ? SearchX : ReceiptText}
            message={q ? t('مفيش نتايج لـ "{q}"', { q: query.trim() }) : raw === 'Pending' && !need ? t('مفيش أوردرات جديدة دلوقتي 👌') : t('مفيش أوردرات هنا')}
          />
        ) : (
          <>
            {/* Wide screens: one row per order, a band per day. */}
            <SoftCard className="hidden overflow-hidden xl:block">
              <div className={clsx('grid gap-3 border-b border-line px-5 py-3 text-xs font-bold text-ink-3', COLUMNS)}>
                <span>{t('الأوردر')}</span>
                <span>{t('الزبون والعنوان')}</span>
                <span>{t('المندوب')}</span>
                <span>{t('الإجمالي')}</span>
                <span>{t('الحالة')}</span>
                <span>{t('الوقت')}</span>
              </div>
              {days.map((day) => (
                <div key={day.key}>
                  <DayHeading label={day.label} count={day.orders.length} className="border-b border-line bg-surface-alt/60 px-5 py-2" />
                  {day.orders.map((o) => (
                    <OrderRow key={o.id} order={o} onClick={() => open(o)} />
                  ))}
                </div>
              ))}
            </SoftCard>

            {/* Phones and tablets: cards under their day. */}
            <div className="flex flex-col gap-4 xl:hidden">
              {days.map((day) => (
                <section key={day.key} className="flex min-w-0 flex-col gap-2.5">
                  <DayHeading label={day.label} count={day.orders.length} className="px-1.5" />
                  {/* Explicit columns: a long store name is cut with "…" instead of widening its card past the screen. */}
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {day.orders.map((o) => (
                      <OrderSummaryCard key={o.id} order={o} showCustomer timeOnly onClick={() => open(o)} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** The wine card on top: how many orders are open, and a tile for each thing they wait for. A tile shows those orders. */
function OpenOrdersHero({
  orders,
  status,
  need,
  onShow,
}: {
  orders: OrderSummary[];
  status: OrderStatus | 'all';
  need: Need | null;
  onShow: (status: OrderStatus | 'all', need?: Need) => void;
}) {
  const open = orders.filter((o) => orderStatus(o.status).isActive).length;
  const tiles: { icon: LucideIcon; label: string; count: number; status: OrderStatus | 'all'; need?: Need }[] = [
    { icon: Hourglass, label: t('جديدة'), count: orders.filter((o) => o.status === 'Pending').length, status: 'Pending' },
    { icon: Store, label: t('مستني المحل'), count: orders.filter(waitingForStore).length, status: 'Pending', need: 'store' },
    { icon: UserRoundSearch, label: t('محتاجة مندوب'), count: orders.filter(missingDriver).length, status: 'all', need: 'driver' },
    { icon: Bike, label: t('في الطريق'), count: orders.filter((o) => o.status === 'OutForDelivery').length, status: 'OutForDelivery' },
  ];
  return (
    <section className="hero-wine flex flex-col gap-5 rounded-[30px] p-5 md:p-7 xl:flex-row xl:items-center">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        <span className="hero-tile inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold">
          <span className="size-1.5 rounded-full bg-highlight" />
          {t('الأوردرات المفتوحة')}
        </span>
        <h2 className="text-[24px] font-extrabold leading-[1.2] tracking-tight md:text-[30px]">{t('عندك {n} أوردر مفتوح دلوقتي', { n: open })}</h2>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:w-[520px] xl:shrink-0 2xl:w-[620px]">
        {tiles.map((x) => {
          const selected = status === x.status && (need ?? undefined) === x.need;
          return (
            <button
              key={x.label}
              type="button"
              aria-pressed={selected}
              onClick={() => onShow(x.status, x.need)}
              className={clsx(
                'flex min-w-0 flex-col items-start gap-2 rounded-[20px] px-3.5 py-3 text-start transition-colors',
                selected ? 'bg-white text-[#2a0e12]' : 'hero-tile hover:bg-white/20',
              )}
            >
              <span className={clsx('flex w-full items-center gap-1.5 text-[12px] font-semibold', selected ? 'text-[#2a0e12]/70' : 'text-white/75')}>
                <x.icon className="size-3.5 shrink-0" />
                <span className="truncate">{x.label}</span>
              </span>
              <Roll value={String(x.count)} className="text-[28px] font-extrabold leading-none tabular-nums" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** A filter that is not a tab (one customer's orders, what the orders wait for), with its "clear". */
function FilterTag({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex h-9 max-w-full items-center gap-2 rounded-full border border-brand bg-brand/10 ps-3.5 pe-1.5 text-[13px] font-bold text-brand-ink">
      <span className="truncate">{label}</span>
      <button type="button" aria-label={tIn('admin', 'مسح')} onClick={onClear} className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-brand/20">
        <X className="size-4" />
      </button>
    </span>
  );
}

function DayHeading({ label, count, className }: { label: string; count: number; className?: string }) {
  return (
    <h2 className={clsx('flex items-center gap-2 text-[13px] font-bold text-ink-2', className)}>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="shrink-0 font-semibold text-ink-3 tabular-nums">{t('{n} أوردر', { n: count })}</span>
    </h2>
  );
}

function OrderRow({ order: o, onClick }: { order: OrderSummary; onClick: () => void }) {
  const meta = orderStatus(o.status);
  const needsFee = o.status === 'Pending' && o.deliveryFee == null;
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx('group grid w-full items-center gap-3 border-b border-line px-5 py-3 text-start text-sm last:border-b-0 hover:bg-surface-alt/50', COLUMNS)}
    >
      <span className="flex min-w-0 items-center gap-3">
        <IconWell icon={o.isCustomOrder ? Sparkles : meta.Icon} size={40} color={o.isCustomOrder ? 'var(--color-custom)' : meta.color} />
        <span className="min-w-0">
          <span className="block font-extrabold text-ink tabular-nums">
            <bdi dir="ltr">#{o.number}</bdi>
          </span>
          {o.isCustomOrder ? (
            <span className="block truncate text-xs font-bold text-custom">{t('طلب خاص')}</span>
          ) : (
            // The store's name is its own run of text: a Latin name in an Arabic row must not reorder the count beside it.
            <span className="flex min-w-0 items-center gap-1 text-xs text-ink-2">
              <bdi className="truncate">{o.storeNames.join(' • ')}</bdi>
              <span className="shrink-0 text-ink-3">· {t('{n} منتج', { n: o.itemsCount })}</span>
            </span>
          )}
          {o.scheduledForUtc && meta.isActive && (
            <span className="mt-1 block">
              <ScheduledChip value={o.scheduledForUtc} />
            </span>
          )}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-ink">
          <bdi dir="ltr">{o.customerEmail ?? '—'}</bdi>
        </span>
        <span className="block truncate text-xs text-ink-3">{o.addressLabel}</span>
      </span>
      <span className="min-w-0">
        {o.driverName ? (
          <span className="flex min-w-0 items-center gap-1.5 text-ink">
            <Bike className="size-4 shrink-0 text-ink-3" />
            <span className="truncate">{o.driverName}</span>
          </span>
        ) : missingDriver(o) ? (
          <StatusChip label={t('محتاج مندوب')} color="var(--color-warning)" />
        ) : (
          <span className="text-ink-3">—</span>
        )}
      </span>
      <span className="font-extrabold text-ink tabular-nums">{formatPrice(o.total)}</span>
      <span className="flex min-w-0 flex-col items-start gap-1">
        <OrderStatusBadge status={o.status} />
        {waitingForStore(o) && <StatusChip label={t('مستني المحل')} color="var(--color-warning)" />}
        {needsFee && <StatusChip label={t('محتاج سعر توصيل')} color="var(--color-warning)" />}
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-ink tabular-nums">{formatTime(o.createdUtc)}</span>
          {/* An open order shows how long it has been waiting. */}
          {meta.isActive && <span className="block truncate text-xs text-ink-3">{ago(o.createdUtc)}</span>}
        </span>
        <ChevronLeft className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink ltr:rotate-180" />
      </span>
    </button>
  );
}
