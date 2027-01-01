import { BellRing, BookOpen, IdCard, CalendarDays, ChevronLeft, CircleCheck, Clock, Gift, Pencil, Percent, Receipt, Store, Wallet, type LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { storesApi } from '@/api';
import { keys, useMyStores, useStoreOrders } from '@/api/queries';
import { EmptyView, ErrorView, IconWell, Loading, SectionHeader, SoftCard, StatusChip, Switch } from '@/components/ui';
import { Roll, useEntered } from '@/components/ui/Roll';
import { StoreAvatar } from '@/features/customer/StoreBits';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { formatPrice, formatStoreHours } from '@/lib/format';
import { storeStatus } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import type { Store as StoreModel } from '@/types';

import { useStoreSalesSummary } from './owner-queries';
import { StoreHoursDialog } from './StoreHoursDialog';
import { TitleWords } from '@/components/layout/AppShell';

/** The store owner's dashboard: orders waiting now, today's money, and the stores with their open switch. */
export function OwnerStoresPage() {
  const stores = useMyStores();
  const newCount = useStoreOrders('New').data?.length ?? 0;

  return (
    <div className="intro flex flex-col gap-4 px-4 pt-[max(env(safe-area-inset-top),14px)] pb-28 md:px-6 md:pt-6 md:pb-8">
      <div>
        {/* The site has no profile name, so a plain greeting. */}
        <h1 className="page-title"><TitleWords text={'أهلاً 👋'} /></h1>
        <p className="mt-0.5 text-[13px] font-medium text-ink-3">لوحة المحل</p>
      </div>
      <div className="grid items-stretch gap-4 lg:grid-cols-3">
        <Hero stores={stores.data ?? []} />
        <TodayCard />
      </div>
      {newCount > 0 && <NewOrdersAlert count={newCount} />}
      <TotalsRow />
      <section>
        <SectionHeader title="محلاتي" pill={stores.data?.length ? String(stores.data.length) : undefined} />
        {stores.isLoading ? (
          <Loading />
        ) : stores.isError ? (
          <ErrorView message={(stores.error as Error).message} onRetry={() => stores.refetch()} />
        ) : stores.data!.length === 0 ? (
          <EmptyView icon={Store} message={'لسه مفيش محل على حسابك.\nالإدارة هي اللي بتضيف المحلات، كلّمهم.'} />
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2 2xl:grid-cols-3">
            {stores.data!.map((s) => (
              <OwnerStoreCard key={s.id} store={s} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** The wine card: the orders waiting now in big numbers, and a ring of how many stores are open. */
function Hero({ stores }: { stores: StoreModel[] }) {
  const navigate = useNavigate();
  const entered = useEntered();
  const newCount = useStoreOrders('New').data?.length ?? 0;
  const activeCount = useStoreOrders('Active').data?.length ?? 0;
  const openCount = stores.filter((s) => s.isOpen).length;
  const share = stores.length > 0 ? openCount / stores.length : 0;
  // The ring: a circle of radius 52, drawn from the top.
  const around = 2 * Math.PI * 52;

  return (
    <section className="hero-wine flex flex-col gap-5 rounded-[30px] p-5 sm:flex-row sm:items-center md:p-7 lg:col-span-2">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-4">
        <span className="hero-tile inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold">
          <span className="size-1.5 rounded-full bg-highlight" />
          الطلبات دلوقتي
        </span>
        <h2 className="text-[26px] font-extrabold leading-[1.2] tracking-tight md:text-[34px]">
          {newCount === 0 ? 'مفيش طلبات جديدة دلوقتي' : newCount === 1 ? 'عندك طلب جديد' : `عندك ${newCount} طلبات جديدة`}
        </h2>
        <div className="flex w-full flex-wrap gap-y-3">
          <HeaderStat value={newCount} label="طلبات جديدة" icon={BellRing} onClick={() => navigate('/owner/orders')} />
          <HeaderStat value={activeCount} label="بتتجهز" icon={Clock} onClick={() => navigate('/owner/orders')} />
        </div>
        <button
          type="button"
          onClick={() => navigate('/owner/orders')}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#2a0e12] transition-colors hover:bg-white/90"
        >
          <Receipt className="size-4" />
          كل الطلبات
        </button>
      </div>

      {stores.length > 0 && (
        <div className="relative mx-auto grid size-[168px] shrink-0 place-items-center rounded-full sm:mx-4">
          <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="9" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="#fff"
              strokeWidth="9"
              strokeLinecap="round"
              className="ring-draw"
              strokeDasharray={`${entered ? around * share : 0} ${around}`}
            />
          </svg>
          <span className="text-center">
            <span dir="ltr" className="block">
              <Roll value={`${openCount}/${stores.length}`} className="block text-[34px] font-extrabold leading-none tabular-nums" />
            </span>
            <span className="mt-1 block text-[11px] font-semibold text-white/75">محل مفتوح</span>
          </span>
        </div>
      )}
    </section>
  );
}

function HeaderStat({ value, label, icon: Icon, onClick }: { value: number; label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-[104px] flex-col items-start gap-1.5 border-s-2 border-white/30 py-1 pe-6 ps-4 text-start transition-colors hover:border-white"
    >
      <Roll value={String(value)} className="text-[28px] font-extrabold leading-none tabular-nums" />
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white/75">
        <Icon className="size-3.5" />
        {label}
      </span>
    </button>
  );
}

/** New orders waiting for an answer: hard to miss, one click to the orders. */
function NewOrdersAlert({ count }: { count: number }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate('/owner/orders')}
      className="flex w-full items-center gap-3 rounded-card border p-3.5 text-start"
      style={{
        background: 'color-mix(in srgb, var(--color-warning) 16%, transparent)',
        borderColor: 'color-mix(in srgb, var(--color-warning) 60%, transparent)',
      }}
    >
      <IconWell icon={BellRing} size={44} color="var(--color-warning)" />
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-ink">{count === 1 ? 'عندك طلب جديد' : `عندك ${count} طلبات جديدة`}</span>
        <span className="block text-[13px] text-ink-2">مستني تقبله أو ترفضه</span>
      </span>
      <ChevronLeft className="size-5 text-ink-2" />
    </button>
  );
}

/** 12500 → "12.5k", so four tiles fit across. */
const short = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : v.toFixed(v % 1 === 0 ? 0 : 1));

/** Today's money in big numbers, beside the wine card. */
function TodayCard() {
  const summary = useStoreSalesSummary().data;
  if (!summary) return null;

  return (
    <SoftCard className="flex flex-col rounded-[30px] p-5">
      <div className="flex items-center gap-2.5">
        <IconWell icon={CalendarDays} size={40} />
        <span className="flex-1 font-extrabold text-ink">صافي النهارده</span>
        <StatusChip label={`${summary.todayOrders} طلب`} color="var(--color-brand)" />
      </div>
      <p className="mt-5 truncate text-[34px] font-extrabold leading-none text-ink tabular-nums">
        <Roll value={formatPrice(summary.todayNet)} />
      </p>
      <p className="mt-2 text-[13px] font-medium text-ink-2">مبيعات النهارده {formatPrice(summary.todaySales)}</p>
    </SoftCard>
  );
}

/** The totals since the start, as four tiles. */
function TotalsRow() {
  const summary = useStoreSalesSummary().data;
  if (!summary) return null;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatTile icon={CircleCheck} color="var(--color-success)" label="اتسلّمت" value={String(summary.deliveredOrders)} />
      <StatTile icon={Receipt} color="var(--color-series-3)" label="المبيعات" value={short(summary.sales)} />
      <StatTile icon={Percent} color="var(--color-warning)" label="العمولة" value={short(summary.commission)} />
      <StatTile icon={Wallet} color="var(--color-brand)" label="الصافي" value={short(summary.net)} wine />
    </div>
  );
}

function StatTile({ icon: Icon, color, label, value, wine }: { icon: LucideIcon; color: string; label: string; value: string; wine?: boolean }) {
  return (
    <SoftCard className={clsx('rounded-[28px] p-4 md:p-5', wine && 'hero-wine')}>
      <span
        className={clsx('grid size-10 place-items-center rounded-full', wine && 'hero-tile')}
        style={wine ? undefined : { background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
      >
        <Icon className="size-[18px]" />
      </span>
      <p className={clsx('mt-5 truncate text-[30px] font-extrabold leading-none tabular-nums', !wine && 'text-ink')}>
        {/* Left to right as one piece, or "78k" reads "k78" in Arabic. */}
        <span dir="ltr" className="inline-block">
          <Roll value={value} />
        </span>
      </p>
      <p className={clsx('mt-2 truncate text-[13px] font-bold', wine ? 'text-white/80' : 'text-ink-2')}>{label}</p>
    </SoftCard>
  );
}

/** One store: status, a big open/closed switch colored by the real state, and its tools as large buttons. */
export function OwnerStoreCard({ store }: { store: StoreModel }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [hoursOpen, setHoursOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const isActive = store.status === 'Active';

  const [label, hint, color] = ((): [string, string, string] => {
    if (!isActive) {
      const status = storeStatus(store.status);
      return [
        status.label,
        store.status === 'PendingApproval' ? 'مستني موافقة الأدمن قبل ما تقدر تفتحه' : 'المحل موقوف من الإدارة',
        status.color,
      ];
    }
    if (store.isOpen) return ['مفتوح للطلبات', 'الزباين شايفينه ويقدروا يطلبوا', 'var(--color-success)'];
    if (store.openSwitch)
      return ['مقفول دلوقتي', `برا المواعيد • ${formatStoreHours(store.opensAt, store.closesAt, store.secondOpensAt, store.secondClosesAt) ?? ''}`, 'var(--color-warning)'];
    return ['مقفول', 'شغّل الزرار عشان تستقبل طلبات', 'var(--color-ink-3)'];
  })();

  async function toggleOpen(open: boolean) {
    setBusy(true);
    const ok = await runAction(() => storesApi.setOpen(store.id, open), open ? 'المحل اتفتح' : 'المحل اتقفل');
    setBusy(false);
    if (ok) qc.invalidateQueries({ queryKey: keys.myStores });
  }

  const go = (path: string) => navigate(`/owner/stores/${store.id}/${path}`);

  return (
    <SoftCard className="p-3.5">
      <div className="flex items-center gap-3">
        <StoreAvatar category={store} logoUrl={store.logoUrl} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-extrabold text-ink">{localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt)}</p>
          <p className="text-[13px] text-ink-2">{store.categoryName}</p>
        </div>
      </div>
      <div
        className="mt-3 flex items-center gap-3 rounded-[18px] border px-3.5 py-3"
        style={{
          background: `color-mix(in srgb, ${color} 12%, transparent)`,
          borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
        }}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold" style={{ color }}>
            {label}
          </span>
          <span className="block text-xs text-ink-2">{hint}</span>
        </span>
        <Switch checked={store.openSwitch} disabled={!isActive || busy} onChange={toggleOpen} label="مفتوح للطلبات" />
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        <ActionTile icon={BookOpen} label="المنيو" onClick={() => go('menu')} />
        <ActionTile icon={Gift} label="العروض" onClick={() => go('offers')} />
        <ActionTile icon={Wallet} label="المحفظة" onClick={() => go('wallet')} />
        <ActionTile icon={IdCard} label="الموظفين" onClick={() => go('employees')} />
        <ActionTile icon={Clock} label="المواعيد" onClick={() => setHoursOpen(true)} />
        <ActionTile icon={Pencil} label="تعديل" onClick={() => go('edit')} />
      </div>
      <StoreHoursDialog store={store} open={hoursOpen} onClose={() => setHoursOpen(false)} />
    </SoftCard>
  );
}

function ActionTile({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-alt px-0.5 py-3 transition-colors hover:bg-surface-high">
      <Icon className="size-[22px] text-brand-ink" />
      <span className="max-w-full truncate text-[11.5px] font-bold text-ink">{t(label)}</span>
    </button>
  );
}
