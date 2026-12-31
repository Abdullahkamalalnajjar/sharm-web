import clsx from 'clsx';
import {
  Banknote,
  Bike,
  Check,
  CheckCheck,
  ChevronLeft,
  Clock,
  ListChecks,
  MapPin,
  Pencil,
  ReceiptText,
  ShoppingBag,
  Store as StoreIcon,
  TicketX,
  UserRound,
  UserRoundPlus,
  UserRoundSearch,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';

import { ordersApi } from '@/api';
import { DriverTrackingCard } from './DriverTracking';
import { keys, useAdminOrder } from '@/api/queries';
import { AdminTitle } from '@/components/layout/AppShell';
import { Button, ErrorView, IconWell, Loading, Sheet, SoftCard, StatusChip } from '@/components/ui';
import { CustomerPointsCard } from '@/features/loyalty/LoyaltyAdmin';
import { RefundsCard } from '@/features/orders/RefundsCard';
import { CustomerWalletCard } from '@/features/wallet/CustomerWalletAdmin';
import { NumberDialog, ReasonDialog } from '@/features/owner/Dialogs';
import {
  OrderAddressCard,
  PrescriptionCard,
  OrderDriverCard,
  OrderItemsCard,
  OrderTimeline,
  OrderTotalsCard,
  ScheduledChip,
  canAssignDriver,
  needsDriver,
  orderSteps,
} from '@/features/orders/OrderWidgets';
import { formatOrderDate, formatPrice, formatTime, parseUtc } from '@/lib/format';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { ORDER_STATUSES, isAwaitingPickup, orderStatus } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import { confirm } from '@/store/ui';
import type { Order, OrderItem, OrderStatus } from '@/types';

import { ChargesDialog } from './ChargesDialog';
import { DriverPicker } from './DriverPicker';
import { ChatButton } from '@/features/chat/chat';
import { OrderItemPicker } from '@/features/orders/OrderItemPicker';

/** Admin view of one order with the next step for its status:
 *  Pending → the store accepts (or the admin confirms for it); before pickup → drivers take it from their
 *  offers or the admin picks one; then picked up and delivered (usually by the driver from their app). */
export function AdminOrderPage() {
  const id = Number(useParams().id);
  const order = useAdminOrder(id);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [feeDialog, setFeeDialog] = useState<'confirm' | 'edit' | null>(null);
  const [subtotalOpen, setSubtotalOpen] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);

  async function run(call: () => Promise<Order>, success: string) {
    setBusy(true);
    const ok = await runAction(async () => {
      const updated = await call();
      qc.setQueryData(keys.adminOrder(id), updated);
    }, success);
    setBusy(false);
    if (ok) qc.invalidateQueries({ queryKey: ['admin'], refetchType: 'inactive' });
  }

  async function removeItem(o: Order, item: OrderItem) {
    if (!(await confirm(t('تشيل "{name}" من الأوردر؟', { name: item.productName }), t('شيل')))) return;
    await run(() => ordersApi.removeItem(o.id, item.id), t('المنتج اتشال'));
  }

  async function setStatus(status: OrderStatus) {
    if (status === 'Delivered' && !(await confirm(t('تعلّم الأوردر إنه اتوصّل؟ دي آخر خطوة ومش هتقدر تغيّرها بعد كده.'), t('اتوصّل')))) return;
    setStatusOpen(false);
    await run(() => ordersApi.setStatus(id, status), t('حالة الأوردر اتغيّرت لـ "{s}"', { s: orderStatus(status).label }));
  }

  async function removeDriver(o: Order) {
    if (!(await confirm(t('تشيل {name} من الأوردر؟', { name: o.driver!.fullName }), t('شيل')))) return;
    await run(() => ordersApi.assignDriver(o.id, null), t('المندوب اتشال'));
  }

  async function removeCoupon(o: Order) {
    const ask = t('تشيل كوبون {code} من الأوردر؟ الزبون هيدفع السعر كامل من غير الخصم.', { code: o.couponCode ?? '' });
    if (!(await confirm(ask, t('شيل')))) return;
    await run(() => ordersApi.removeCoupon(o.id), t('الكوبون اتشال'));
  }

  const o = order.data;
  const active = o ? orderStatus(o.status).isActive : false;
  const canEditItems = o ? !o.isCustomOrder && (o.status === 'Pending' || isAwaitingPickup(o.status)) : false;
  const awaitingPickup = o ? isAwaitingPickup(o.status) : false;
  // The coupon can come off as long as the price can still change: until the order leaves for delivery.
  const canRemoveCoupon = o ? !!o.couponCode && (o.status === 'Pending' || awaitingPickup) : false;

  // The one thing to do next, shown on the hero (wide screens) and in the bottom bar (phones).
  // The store's acceptance confirms the order; the admin can confirm for a store that does not answer.
  const next: NextStep | null =
    !o || !active
      ? null
      : o.status === 'Pending'
        ? { label: o.storeDecision === 'Pending' ? t('أكّد بدل المحل') : t('تأكيد الأوردر'), icon: Check, run: () => setFeeDialog('confirm') }
        : awaitingPickup && !o.driver
          ? { label: t('اختار مندوب'), icon: UserRoundPlus, run: () => setPickerOpen(true) }
          : awaitingPickup
            ? { label: t('المندوب استلم الأوردر'), icon: Bike, run: () => run(() => ordersApi.startDelivery(o.id), t('الأوردر خرج للتوصيل')) }
            : { label: t('اتوصّل للزبون'), icon: CheckCheck, success: true, run: () => run(() => ordersApi.markDelivered(o.id), t('الأوردر اتوصّل')) };

  const storeNames = o?.stores.map((g) => localized(g.storeName, g.storeNameEn, g.storeNameRu, g.storeNameTr, g.storeNameIt)).join(' • ');

  return (
    <div className="pb-28 lg:pb-8">
      <AdminTitle
        back
        title={o ? t('أوردر #{n}', { n: o.number }) : t('الأوردر')}
        subtitle={o ? (o.isCustomOrder ? t('طلب خاص (من خارج المنيو)') : storeNames || undefined) : undefined}
        actions={
          // The admin can cancel at any step before delivery (a delivered order is refunded instead).
          o ? (
            <>
              {active && o.status !== 'Pending' && (
                <button type="button" title={t('تغيير حالة الأوردر')} disabled={busy} onClick={() => setStatusOpen(true)} className="hdr-btn h-11 min-w-11 gap-2 px-3 text-[13px] font-bold disabled:opacity-50 sm:px-4">
                  <ListChecks className="size-5" />
                  <span className="hidden sm:inline">{t('تغيير حالة الأوردر')}</span>
                </button>
              )}
              {o.status !== 'Cancelled' && o.status !== 'Delivered' && (
                <button
                  type="button"
                  title={t('إلغاء الأوردر')}
                  disabled={busy}
                  onClick={() => setReasonOpen(true)}
                  className="hdr-btn h-11 min-w-11 gap-2 border-danger/40! px-3 text-[13px] font-bold hover:bg-danger/10! disabled:opacity-50 sm:px-4"
                >
                  <XCircle className="size-5 text-danger" />
                  <span className="hidden sm:inline">{t('إلغاء الأوردر')}</span>
                </button>
              )}
            </>
          ) : null
        }
      />

      {order.isLoading ? (
        <Loading />
      ) : order.isError || !o ? (
        <div className="px-4">
          <ErrorView message={(order.error as Error)?.message ?? t('حصل خطأ')} onRetry={() => order.refetch()} />
        </div>
      ) : (
        <>
          <div className="px-4">
            <OrderHero order={o} next={next} busy={busy} />
          </div>

          <div className="grid gap-5 px-4 pt-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:items-start">
            {/* What was ordered and what it costs. */}
            <div className="flex min-w-0 flex-col gap-5">
              {o.storeDecision && o.storeDecision !== 'NotRequired' && o.status !== 'Delivered' && (
                <StoreDecisionCard
                  order={o}
                  onAcceptForStore={
                    o.status === 'Pending' && o.storeDecision === 'Pending' && !busy
                      ? () => run(() => ordersApi.acceptForStore(o.id), t('وافقت بدل المحل'))
                      : undefined
                  }
                />
              )}
              <Block icon={ShoppingBag} title={t('المنتجات')} note={o.isCustomOrder ? undefined : t('{n} منتج', { n: o.itemsCount })}>
                <OrderItemsCard
                  order={o}
                  onRemoveItem={canEditItems && !busy ? (item) => removeItem(o, item) : undefined}
                  onQuantityChange={
                    canEditItems && !busy ? (item, q) => run(() => ordersApi.setItemQuantity(o.id, item.id, q), t('الكمية اتعدّلت')) : undefined
                  }
                  onAddItem={canEditItems && !busy && o.stores.length > 0 ? () => setItemPickerOpen(true) : undefined}
                />
                {o.stores.length > 0 && (
                  <OrderItemPicker
                    storeId={o.stores[0].storeId}
                    open={itemPickerOpen}
                    onClose={() => setItemPickerOpen(false)}
                    onPick={(item) => {
                      setItemPickerOpen(false);
                      run(() => ordersApi.addItem(o.id, item.productId, item.optionIds, item.quantity, item.note), t('المنتج اتضاف للأوردر'));
                    }}
                  />
                )}
                {o.hasPrescription && <PrescriptionCard load={() => ordersApi.adminPrescription(o.id)} />}
              </Block>
              <Block icon={ReceiptText} title={t('الإجمالي')}>
                <OrderTotalsCard order={o} />
                {((o.isCustomOrder && active) || awaitingPickup || canRemoveCoupon) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {o.isCustomOrder && active && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-custom/40 text-custom hover:bg-custom/10"
                        icon={<Pencil className="size-4" />}
                        disabled={busy}
                        onClick={() => setSubtotalOpen(true)}
                      >
                        {t('تعديل سعر المنتجات')}
                      </Button>
                    )}
                    {awaitingPickup && (
                      <Button variant="outline" size="sm" icon={<Pencil className="size-4" />} disabled={busy} onClick={() => setFeeDialog('edit')}>
                        {t('تعديل سعر التوصيل')}
                      </Button>
                    )}
                    {canRemoveCoupon && (
                      <Button variant="outline" size="sm" className="!text-danger" icon={<TicketX className="size-4" />} disabled={busy} onClick={() => removeCoupon(o)}>
                        {t('شيل الكوبون')}
                      </Button>
                    )}
                  </div>
                )}
                {o.status === 'Delivered' && <RefundsCard side="admin" orderId={o.id} />}
              </Block>
            </div>

            {/* Who it is for and who carries it. */}
            <div className="flex min-w-0 flex-col gap-5">
              <Block icon={MapPin} title={t('الزبون والعنوان')}>
                <OrderAddressCard order={o} customer={o.customer} showActions />
                {o.customer?.userId && <CustomerPointsCard customerId={o.customer.userId} />}
                {o.customer?.userId && <CustomerWalletCard customerId={o.customer.userId} />}
              </Block>
              {(canAssignDriver(o) || o.driver) && (
                <Block icon={Bike} title={t('المندوب')}>
                  {canAssignDriver(o) ? (
                    o.driver ? (
                      <OrderDriverCard
                        driver={o.driver}
                        disabled={busy}
                        onChange={() => setPickerOpen(true)}
                        onRemove={awaitingPickup ? () => removeDriver(o) : undefined}
                      />
                    ) : (
                      <SoftCard as="button" onClick={() => !busy && setPickerOpen(true)} className="flex items-center gap-3 bg-warning/10 p-4">
                        <IconWell icon={UserRoundSearch} size={44} color="var(--color-warning)" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold text-ink">{t('لسه مفيش مندوب')}</span>
                          <span className="block text-xs text-ink-2">{t('معروض على المناديب المتاحين، أو اختار واحد بنفسك')}</span>
                        </span>
                        <ChevronLeft className="size-5 text-warning ltr:-scale-x-100" />
                      </SoftCard>
                    )
                  ) : (
                    o.driver && <OrderDriverCard driver={o.driver} />
                  )}
                  {o.driver && !['Delivered', 'Cancelled'].includes(o.status) && <DriverTrackingCard orderId={o.id} />}
                  {o.driver && <ChatButton thread={{ type: 'order', orderId: o.id, as: 'admin' }} label={t('شات الزبون والمندوب')} />}
                </Block>
              )}
              {/* Wide screens read the steps and their times on the hero; a cancelled order shows why here. */}
              <div className={clsx(o.status !== 'Cancelled' && 'md:hidden')}>
                <OrderTimeline order={o} />
              </div>
            </div>
          </div>
        </>
      )}

      {o && next && (
        <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden">
          <div className="mx-auto max-w-3xl">
            <Button block variant={next.success ? 'success' : 'primary'} loading={busy} icon={<next.icon className="size-5" />} onClick={next.run}>
              {next.label}
            </Button>
          </div>
        </div>
      )}

      <ChargesDialog
        open={feeDialog !== null}
        title={feeDialog === 'edit' ? t('تعديل سعر التوصيل والضريبة') : t('سعر التوصيل للأوردر #{n}', { n: o?.number ?? '' })}
        order={o}
        onClose={() => setFeeDialog(null)}
        onSubmit={({ deliveryFee, taxPercent }) =>
          feeDialog === 'edit'
            ? run(() => ordersApi.setDeliveryFee(id, deliveryFee, taxPercent), t('سعر التوصيل اتعدّل'))
            : run(() => ordersApi.confirm(id, deliveryFee, taxPercent), t('الأوردر اتأكد'))
        }
      />
      <NumberDialog
        open={subtotalOpen}
        title={t('سعر منتجات الطلب الخاص #{n}', { n: o?.number ?? '' })}
        label={t('سعر المنتجات (ج.م)')}
        initial={o?.subtotal}
        onClose={() => setSubtotalOpen(false)}
        onSubmit={(subtotal) => run(() => ordersApi.setCustomSubtotal(id, subtotal), t('سعر المنتجات اتعدّل'))}
      />
      <Sheet open={statusOpen} onClose={() => setStatusOpen(false)} title={t('تغيير حالة الأوردر')}>
        <p className="mb-3 text-sm text-ink-2">{t('اختار الحالة اللي الأوردر فيها فعلاً. تقدر ترجع لورا أو تقدّم لقدام. الأوردر المتأكد مينفعش يتلغي.')}</p>
        <div className="flex flex-col gap-2">
          {ORDER_STATUSES.filter((s) => !(['Pending', 'Cancelled'] as OrderStatus[]).includes(s.value)).map((s) => {
            const current = o?.status === s.value;
            return (
              <button
                key={s.value}
                type="button"
                disabled={busy || current}
                onClick={() => setStatus(s.value)}
                className="flex items-center gap-3 rounded-2xl border border-line p-3 text-start hover:bg-surface-alt disabled:cursor-default disabled:hover:bg-transparent"
                style={current ? { borderColor: s.color } : undefined}
              >
                <s.Icon className="size-5 shrink-0" style={{ color: s.color }} />
                <span className="flex-1 font-bold text-ink">{s.label}</span>
                {current && <Check className="size-5" style={{ color: s.color }} />}
              </button>
            );
          })}
        </div>
      </Sheet>
      <ReasonDialog open={reasonOpen} onClose={() => setReasonOpen(false)} onSubmit={(reason) => run(() => ordersApi.cancel(id, reason || null), t('الأوردر اتلغى'))} />
      <DriverPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        currentDriverId={o?.driver?.id}
        onPick={(d) => run(() => ordersApi.assignDriver(id, d.id), t('الأوردر اتسلّم لـ {name}', { name: d.fullName }))}
      />
    </div>
  );
}

/** The order's next step for the admin: one button, the same on the hero and in the phone's bottom bar. */
interface NextStep {
  label: string;
  icon: LucideIcon;
  /** The last step (delivered) is green. */
  success?: boolean;
  run: () => void;
}

/** A titled group of cards. */
function Block({ icon: Icon, title, note, children }: { icon: LucideIcon; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <h2 className="flex items-center gap-2 px-1.5 text-[13px] font-bold text-ink-2">
        <Icon className="size-4 text-ink-3" />
        <span className="flex-1">{title}</span>
        {note && <span className="font-semibold text-ink-3">{note}</span>}
      </h2>
      {children}
    </section>
  );
}

/** The wine card on top: where the order stands, who it is for, what it costs and the next step. */
function OrderHero({ order: o, next, busy }: { order: Order; next: NextStep | null; busy: boolean }) {
  const meta = orderStatus(o.status);
  const cancelled = o.status === 'Cancelled';
  const steps = orderSteps(o);
  const current = steps.findIndex((s) => s.status === o.status);
  const waitingStore = o.status === 'Pending' && o.storeDecision === 'Pending';
  const missingDriver = needsDriver(o, o.driver != null);
  const hint = cancelled
    ? o.cancellationReason
    : waitingStore
      ? t('مستني موافقة المحل')
      : missingDriver
        ? t('معروض على المناديب المتاحين، أو اختار واحد بنفسك')
        : null;

  // The day is on the hero already (the order's date): a step reached that day shows its time alone.
  const stepTime = (time: string) => (parseUtc(time).toDateString() === parseUtc(o.createdUtc).toDateString() ? formatTime(time) : formatOrderDate(time));

  // A phone sign-in has a made-up email: show its number instead.
  const email = o.customer?.email;
  const customer = (email?.endsWith('@phone.sharm.app') ? email.split('@')[0] : email) ?? o.customer?.phoneNumber ?? o.address.contactPhone;
  const facts: { icon: LucideIcon; label: string; value: string; ltr?: boolean }[] = [
    ...(customer ? [{ icon: UserRound, label: t('الزبون'), value: customer, ltr: true }] : []),
    { icon: MapPin, label: t('العنوان'), value: t(o.address.label) },
    { icon: Bike, label: t('المندوب'), value: o.driver?.fullName ?? (missingDriver ? t('لسه مفيش مندوب') : '—') },
  ];

  return (
    <section className="hero-wine rounded-[30px] p-5 md:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="hero-tile inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold">
              <Clock className="size-3.5" />
              {formatOrderDate(o.createdUtc)}
            </span>
            {o.isCustomOrder && <StatusChip label={t('طلب خاص')} color="var(--color-custom)" />}
            {o.scheduledForUtc && meta.isActive && <ScheduledChip value={o.scheduledForUtc} />}
            {o.status === 'Pending' && o.deliveryFee == null && <StatusChip label={t('محتاج سعر توصيل')} color="var(--color-warning)" />}
          </div>

          <div className="flex items-center gap-3.5">
            <span className="hero-tile grid size-14 shrink-0 place-items-center rounded-[18px] md:size-16">
              <meta.Icon className="size-7 md:size-8" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[26px] font-extrabold leading-[1.2] tracking-tight md:text-[34px]">{meta.label}</h2>
              {hint && <p className="mt-1 text-[13px] font-medium text-white/75">{hint}</p>}
            </div>
          </div>

          <div className="flex w-full flex-wrap gap-y-3">
            {facts.map((f) => (
              <div key={f.label} className="flex min-w-[104px] max-w-full flex-col gap-1 border-s-2 border-white/30 py-0.5 pe-6 ps-3.5">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white/75">
                  <f.icon className="size-3.5" />
                  {f.label}
                </span>
                <span className="max-w-[200px] truncate text-[15px] font-extrabold sm:max-w-[240px]" dir={f.ltr ? 'ltr' : undefined}>
                  {f.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 lg:w-[280px]">
          <div className="hero-tile rounded-[22px] px-4 py-3.5">
            <p className="text-xs font-semibold text-white/75">{o.deliveryFee == null ? t('الإجمالي (من غير التوصيل)') : t('الإجمالي')}</p>
            <p className="mt-0.5 text-[30px] font-extrabold leading-tight tabular-nums">{formatPrice(o.total)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-white/75">
              <Banknote className="size-3.5" />
              {t('كاش عند الاستلام')}
            </p>
          </div>
          {/* Phones have this button in the bottom bar. */}
          {next && (
            <div className="hidden lg:block">
              <Button block loading={busy} className="bg-white! text-[#2a0e12]! shadow-none! hover:bg-white/90!" icon={<next.icon className="size-5" />} onClick={next.run}>
                {next.label}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* The steps: a bar each, with the name and time under it on wide screens. */}
      {!cancelled && (
        <ol className="mt-6 flex gap-1.5">
          {steps.map((step, i) => {
            const StepIcon = orderStatus(step.status).Icon;
            const done = i <= current;
            return (
              <li key={step.status} className="min-w-0 flex-1">
                <span className={clsx('block h-1.5 rounded-full', done ? 'bg-white' : 'bg-white/20')} />
                <span
                  className={clsx(
                    'mt-2.5 hidden items-center gap-1.5 text-[12px] md:flex',
                    i === current ? 'font-extrabold text-white' : done ? 'font-semibold text-white/80' : 'font-medium text-white/50',
                  )}
                >
                  <StepIcon className="size-3.5 shrink-0" />
                  <span className="truncate">{step.title}</span>
                </span>
                {done && step.time && <span className="mt-0.5 hidden truncate text-[11px] text-white/60 md:block">{stepTime(step.time)}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Where the store stands on the order; the admin can accept for a store that does not answer. */
function StoreDecisionCard({ order, onAcceptForStore }: { order: Order; onAcceptForStore?: () => void }) {
  const [text, color] =
    order.storeDecision === 'Pending'
      ? [t('مستني موافقة المحل'), 'var(--color-warning)']
      : order.storeDecision === 'Rejected'
        ? [t('المحل رفض الأوردر'), 'var(--color-danger)']
        : order.readyUtc
          ? [t('المحل جهّز الأوردر 📦'), 'var(--color-success)']
          : order.status === 'Processing'
            ? [t('المحل بيجهّز الأوردر'), 'var(--color-success)']
            : order.status === 'Confirmed'
              ? [t('المحل وافق، لسه مبدأش يجهّز'), 'var(--color-success)']
              : [t('المحل وافق'), 'var(--color-success)'];

  return (
    <div className="card flex items-center gap-3 p-4" style={{ background: `color-mix(in srgb, ${color} 10%, var(--color-surface))` }}>
      <IconWell icon={StoreIcon} size={44} color={color} />
      <span className="min-w-0 flex-1 break-words font-extrabold text-ink">{text}</span>
      {onAcceptForStore && (
        <Button variant="ghost" size="sm" onClick={onAcceptForStore}>
          {t('وافق بداله')}
        </Button>
      )}
    </div>
  );
}
