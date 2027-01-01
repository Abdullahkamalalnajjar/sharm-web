import clsx from 'clsx';
import { Bike, Check, HeartHandshake, Hourglass, History, Inbox, LogOut, MapPin, Megaphone, PauseCircle, Store, ToggleLeft, Wallet, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { driversApi } from '@/api';
import { keys, useDriverOffers, useDriverOrders, useDriverProfile, useMyDriverWallet, useRefreshDriver } from '@/api/queries';
import { Button, EmptyView, ErrorView, IconWell, Loading, Price, SoftCard, StatusChip, Switch } from '@/components/ui';
import { Roll } from '@/components/ui/Roll';
import { SlideHighlight } from '@/components/layout/DesktopShell';
import { OrderStatusBadge, ScheduledChip } from '@/features/orders/OrderWidgets';
import { formatOrderDate, formatPrice } from '@/lib/format';
import { orderStatus, vehicleLabel } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import { useAuth } from '@/store/auth';
import type { Driver, DriverOffer, Order } from '@/types';
import { TitleWords } from '@/components/layout/AppShell';

type Tab = 'offers' | 'now' | 'history';

const TABS: { value: Tab; label: string; Icon: LucideIcon }[] = [
  { value: 'offers', label: 'متاحة', Icon: Megaphone },
  { value: 'now', label: 'معايا', Icon: Bike },
  { value: 'history', label: 'السابقة', Icon: History },
];

/**
 * Driver home: orders waiting for a driver (accept), the driver's own orders to pick up
 * and deliver, and their history.
 */
export function DriverHomePage() {
  const [tab, setTab] = useState<Tab>('offers');
  const profile = useDriverProfile();
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const p = profile.data;

  return (
    <div className="intro flex flex-col gap-4 px-4 pt-[max(env(safe-area-inset-top),14px)] pb-8 md:px-6 md:pt-6">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="truncate page-title"><TitleWords text={p ? `أهلاً يا ${p.fullName} 👋` : 'أهلاً 👋'} /></h1>
          <p className="mt-0.5 text-[13px] font-medium text-ink-3">
            تطبيق المندوب{p && vehicleLabel(p.vehicleType) ? ` • ${vehicleLabel(p.vehicleType)}` : ''}
          </p>
        </div>
        <button type="button" title="حسابي" onClick={() => navigate('/driver/wallet')} className="hdr-btn size-11">
          <Wallet className="size-5" />
        </button>
        <button
          type="button"
          title="تسجيل الخروج"
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="hdr-btn size-11 md:hidden"
        >
          <LogOut className="size-5" />
        </button>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-3">
        <section className="hero-wine flex flex-col items-start gap-4 rounded-[30px] p-5 md:p-7 lg:col-span-2">
          <span className="hero-tile inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold">
            <span className="size-1.5 rounded-full bg-highlight" />
            أوردراتي
          </span>
          <h2 className="text-[26px] font-extrabold leading-[1.2] tracking-tight md:text-[34px]">
            {!p ? 'أوردراتي' : p.activeOrders === 0 ? 'مفيش أوردرات معاك دلوقتي' : p.activeOrders === 1 ? 'معاك أوردر واحد دلوقتي' : `معاك ${p.activeOrders} أوردرات دلوقتي`}
          </h2>
          {p && (
            <>
              <div className="flex w-full flex-wrap gap-y-3">
                <HeaderStat value={p.activeOrders} label="معايا دلوقتي" icon={Bike} />
                <HeaderStat value={p.deliveredOrders} label="وصّلتهم" icon={Check} />
              </div>
              <div className="w-full max-w-xl">
                <AvailabilityRow driver={p} />
              </div>
            </>
          )}
        </section>
        <TipsCard />
      </div>

      <div>
        <div className="relative grid grid-cols-3 gap-1 rounded-full border border-line bg-surface p-1 lg:max-w-md">
          <SlideHighlight watch={tab} target="[data-on]" />
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setTab(t.value)}
              data-on={tab === t.value ? '' : undefined}
              className={clsx('relative z-[1] inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors duration-300', tab === t.value ? 'text-white' : 'text-ink-2 hover:text-ink')}
            >
              <t.Icon className="size-4" />
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'offers' ? (
          <OffersList driver={p} onTaken={(id) => navigate(`/driver/orders/${id}`)} />
        ) : (
          <OrdersList history={tab === 'history'} onOpen={(id) => navigate(`/driver/orders/${id}`)} />
        )}
      </div>
    </div>
  );
}

/** The "available for new orders" switch, or why the driver gets no orders. */
function AvailabilityRow({ driver: p }: { driver: Driver }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  if (!p.isApproved || !p.isActive) {
    const [Icon, text] = !p.isApproved
      ? [Hourglass, 'حسابك تحت المراجعة من الإدارة.']
      : [PauseCircle, 'حسابك متوقف، مش هتاخد أوردرات جديدة.'];
    return (
      <p className="hero-tile flex items-center gap-2 rounded-[14px] px-3 py-2 text-[13px] text-white">
        <Icon className="size-[18px]" />
        {text}
      </p>
    );
  }

  async function toggle(value: boolean) {
    setBusy(true);
    const ok = await runAction(async () => {
      qc.setQueryData(keys.driverProfile, await driversApi.setAvailable(value));
    });
    setBusy(false);
    if (ok) qc.invalidateQueries({ queryKey: keys.driverOffers });
  }

  return (
    <div className="hero-tile flex items-center gap-3 rounded-[18px] px-3.5 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-white">{p.isAvailable ? 'متاح لأوردرات جديدة' : 'مش متاح'}</span>
        <span className="block text-xs text-white/80">{p.isAvailable ? 'هتوصلك الأوردرات المتاحة' : 'مش هتوصلك أوردرات جديدة'}</span>
      </span>
      <Switch checked={p.isAvailable} disabled={busy} onChange={toggle} label="متاح" />
    </div>
  );
}

function OffersList({ driver: p, onTaken }: { driver: Driver | undefined; onTaken: (orderId: number) => void }) {
  const canTake = Boolean(p && p.isActive && p.isAvailable);
  const offers = useDriverOffers(canTake);

  // Why there are no offers, when it is not just an empty list.
  const blocked: [LucideIcon, string] | null = !p
    ? null
    : !p.isApproved
      ? [Hourglass, 'حسابك تحت المراجعة.\nأول ما الإدارة تفعّله هتبدأ توصلك الأوردرات.']
      : !p.isActive
        ? [PauseCircle, 'حسابك متوقف، كلّم الإدارة.']
        : !p.isAvailable
          ? [ToggleLeft, 'إنت مش متاح.\nشغّل "متاح" فوق عشان توصلك الأوردرات.']
          : null;

  if (!p) return <Loading />;
  if (blocked) return <EmptyView icon={blocked[0]} message={blocked[1]} />;
  if (offers.isLoading) return <Loading />;
  if (offers.isError) return <ErrorView message={(offers.error as Error).message} onRetry={() => offers.refetch()} />;
  if (!offers.data?.length) return <EmptyView icon={Inbox} message={'مفيش أوردرات متاحة دلوقتي.\nهيوصلك إشعار أول ما يبقى في أوردر.'} />;

  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {offers.data.map((o) => (
        <OfferCard key={o.orderId} offer={o} onTaken={onTaken} />
      ))}
    </div>
  );
}

/** An order waiting for a driver: where from, roughly where to, the fee and the cash to collect. */
function OfferCard({ offer: o, onTaken }: { offer: DriverOffer; onTaken: (orderId: number) => void }) {
  const qc = useQueryClient();
  const refreshDriver = useRefreshDriver();
  const [busy, setBusy] = useState(false);
  const meta = orderStatus(o.status);
  const [label, color] = o.isReady ? ['جاهز للاستلام', 'var(--color-success)'] : [meta.label, meta.color];
  const pickup = o.isCustomOrder ? 'طلب خاص — اشتري المطلوب' : (o.storeName ?? '');

  async function accept() {
    setBusy(true);
    const ok = await runAction(() => driversApi.accept(o.orderId), 'الأوردر بقى معاك 🛵');
    setBusy(false);
    // Taken or not (another driver may have been faster), the list changed.
    qc.invalidateQueries({ queryKey: keys.driverOffers });
    if (ok) {
      refreshDriver();
      onTaken(o.orderId);
    }
  }

  return (
    <SoftCard className="p-3.5">
      <div className="flex items-center gap-3">
        <IconWell icon={Megaphone} size={42} color="var(--color-accent)" />
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-ink">أوردر #{o.number}</p>
          <p className="text-xs text-ink-3">{formatOrderDate(o.createdUtc)}</p>
        </div>
        <StatusChip label={label} color={color} />
      </div>
      {o.scheduledForUtc && (
        <div className="mt-2">
          <ScheduledChip value={o.scheduledForUtc} />
        </div>
      )}
      <p className="mt-3 flex items-center gap-2 text-ink-2 truncate">
        <Store className="size-4 shrink-0 text-accent" />
        {o.storeAddress ? `${pickup} — ${o.storeAddress}` : pickup}
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-ink-2 truncate">
        <MapPin className="size-4 shrink-0 text-brand-ink" />
        {o.dropOffArea}
        {o.deliveryDistanceKm != null && ` • ${o.deliveryDistanceKm.toFixed(1)} كم`}
      </p>
      <div className="my-2.5 border-t border-line" />
      <div className="flex items-center">
        <span className="text-ink-2 me-1">توصيل</span>
        <span className="font-bold text-ink">{formatPrice(o.deliveryFee ?? 0)}</span>
        {(o.tip ?? 0) > 0 && <StatusChip label={`+ بقشيش ${formatPrice(o.tip ?? 0)}`} color="var(--color-success)" className="ms-2" />}
        <span className="flex-1" />
        <span className="text-ink-2 me-1">حصّل</span>
        <Price value={o.cashToCollect ?? o.total} className="text-[17px]" />
      </div>
      <div className="mt-3">
        <Button block loading={busy} icon={<Check className="size-5" />} onClick={accept}>
          اقبل الأوردر
        </Button>
      </div>
    </SoftCard>
  );
}

function OrdersList({ history, onOpen }: { history: boolean; onOpen: (orderId: number) => void }) {
  const orders = useDriverOrders(history);
  if (orders.isLoading) return <Loading />;
  if (orders.isError) return <ErrorView message={(orders.error as Error).message} onRetry={() => orders.refetch()} />;
  if (orders.data!.length === 0) {
    return (
      <EmptyView
        icon={history ? History : Inbox}
        message={history ? 'لسه موصّلتش أوردرات.' : 'مفيش أوردرات معاك دلوقتي.\nاقبل أوردر من "متاحة" أو استنى الإدارة تديك واحد.'}
      />
    );
  }
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {orders.data!.map((o) => (
        <DeliveryCard key={o.id} order={o} onClick={() => onOpen(o.id)} />
      ))}
    </div>
  );
}

function HeaderStat({ value, label, icon: Icon }: { value: number; label: string; icon: LucideIcon }) {
  return (
    <div className="flex min-w-[104px] flex-col items-start gap-1.5 border-s-2 border-white/30 py-1 pe-6 ps-4">
      <Roll value={String(value)} className="text-[28px] font-extrabold leading-none tabular-nums" />
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white/75">
        <Icon className="size-3.5" />
        {label}
      </span>
    </div>
  );
}

/** One order in the driver's list: where to pick up, where to go, how much to collect. */
function DeliveryCard({ order: o, onClick }: { order: Order; onClick: () => void }) {
  const meta = orderStatus(o.status);
  const custom: [string, string] | null =
    o.status === 'Confirmed' || o.status === 'Processing'
      ? ['روح استلم', 'var(--color-warning)']
      : o.status === 'ReadyForPickup'
        ? ['جاهز، روح استلم', 'var(--color-success)']
        : o.status === 'OutForDelivery'
          ? ['في الطريق للزبون', 'var(--color-series-1)']
          : null;
  const color = custom?.[1] ?? meta.color;

  return (
    <SoftCard as="button" onClick={onClick} className="p-3.5">
      <div className="flex items-center gap-3">
        <IconWell icon={meta.Icon} size={42} color={color} />
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-ink">أوردر #{o.number}</p>
          <p className="text-xs text-ink-3">{formatOrderDate(o.createdUtc)}</p>
        </div>
        {custom ? <StatusChip label={custom[0]} color={custom[1]} /> : <OrderStatusBadge status={o.status} />}
      </div>
      {o.scheduledForUtc && meta.isActive && (
        <div className="mt-2">
          <ScheduledChip value={o.scheduledForUtc} />
        </div>
      )}
      <p className="mt-3 flex items-center gap-2 text-ink-2 truncate">
        <Store className="size-4 shrink-0 text-accent" />
        {o.isCustomOrder ? 'طلب خاص — اشتري المطلوب' : o.stores.map((s) => s.storeName).join(' • ')}
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-ink-2 truncate">
        <MapPin className="size-4 shrink-0 text-brand-ink" />
        {o.address.label} — {o.address.addressLine}
      </p>
      <div className="my-2.5 border-t border-line" />
      <div className="flex items-center">
        <span className="text-ink-2">{o.itemsCount} منتج</span>
        <span className="flex-1" />
        <span className="text-ink-2 me-1">حصّل</span>
        <Price value={o.cashToCollect ?? o.total} className="text-[17px]" />
      </div>
    </SoftCard>
  );
}

/** "بقشيش الزباين": customers' tips, all the driver's — in all and today. */
function TipsCard() {
  const w = useMyDriverWallet().data;
  if (!w) return null;
  return (
    <SoftCard className="flex flex-col rounded-[30px] p-5">
      <div className="flex items-center gap-2.5">
        <IconWell icon={HeartHandshake} size={40} color="var(--color-success)" />
        <span className="min-w-0 flex-1 font-extrabold text-ink">بقشيش الزباين</span>
      </div>
      <p className="mt-5 truncate text-[34px] font-extrabold leading-none text-success tabular-nums">
        <Roll value={formatPrice(w.totalTips ?? 0)} />
      </p>
      <p className="mt-2 text-[13px] font-medium text-ink-2">النهارده {formatPrice(w.todayTips ?? 0)}</p>
      <p className="mt-1 text-xs text-ink-3">
        {(w.tippedOrders ?? 0) === 0 ? 'لسه مفيش بقشيش. كله ليك من غير خصم' : `من ${w.tippedOrders} أوردر • كله ليك من غير خصم`}
      </p>
    </SoftCard>
  );
}
