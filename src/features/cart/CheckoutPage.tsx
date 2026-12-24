import clsx from 'clsx';
import { Banknote, CalendarClock, Circle, CircleDot, Clock, Info, MapPinPlus, ReceiptText, Store, Tag, Wallet, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';

import { ordersApi } from '@/api';
import { errorMessage } from '@/api/client';
import { keys, useAddresses, useAvailableCoupons, useCart, useDeliveryQuote, useMyWallet, useScheduleSlots, useScheduledCart } from '@/api/queries';
import { AdminTitle } from '@/components/layout/AppShell';
import { Button, Chip, EmptyView, ErrorView, IconWell, Loading, Sheet, SoftCard, Switch, TextArea, TextField } from '@/components/ui';
import { Roll } from '@/components/ui/Roll';
import { AddressFormSheet } from '@/features/addresses/AddressForm';
import { addressIcon } from '@/features/customer/DeliveryPicker';
import { addressDetails, dateLocale, formatPercent, formatPrice, isAddressComplete } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatScheduledTime } from '@/lib/localized';
import { showMessage } from '@/store/ui';
import { EMPTY_CART, type Address, type AvailableCoupon, type CouponPreview } from '@/types';

/** Choose the delivery address and time, add a note, and place the order (cash on delivery). */
/** Ready tip amounts for the driver (EGP); 0 = no tip. */
const TIP_CHOICES = [0, 10, 20, 50];

export function CheckoutPage() {
  const addresses = useAddresses();
  // The store is closed now: the order must be for a later time.
  const scheduleOnly = useSearchParams()[0].get('schedule') === '1';
  /** The chosen delivery time (UTC ISO, as the API listed it); null = as soon as possible. */
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [slotsOpen, setSlotsOpen] = useState(false);
  const scheduling = scheduleOnly || scheduledFor !== null;
  const regularCart = useCart().data ?? EMPTY_CART;
  // A closed store's lines only count when ordering for later.
  const scheduledCart = useScheduledCart(scheduling).data;
  const cart = scheduling ? (scheduledCart ?? EMPTY_CART) : regularCart;
  const store = cart.stores[0] ?? regularCart.stores[0];
  const needsTime = scheduleOnly && scheduledFor === null;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [addressId, setAddressId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [placing, setPlacing] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  // An address opened in the form to fill in what it misses (street, building, apartment).
  const [completing, setCompleting] = useState<Address | null>(null);

  const list = addresses.data ?? [];
  const selected = list.find((a) => a.id === addressId) ?? list.find((a) => a.isDefault) ?? list[0];
  const quote = useDeliveryQuote(selected?.id);
  const taxAmount = cart.taxAmount ?? 0;
  const [tip, setTip] = useState(0);
  const [customTip, setCustomTip] = useState(false);
  // The coupon takes off the products only, never more than they come to.
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  // An optional prescription photo for a pharmacy order, sent right after the order is placed.
  const [prescription, setPrescription] = useState<File | null>(null);
  const availableCoupons = useAvailableCoupons().data ?? [];
  const discount = coupon ? Math.min(coupon.discount, cart.subtotal) : 0;
  // A free-delivery coupon waives the fee (up to its cap); the server checks it again.
  const fee = quote.data?.deliveryFee ?? 0;
  const deliveryDiscount = coupon?.kind === 'FreeDelivery' ? Math.min(fee, coupon.maxDiscount ?? fee) : 0;
  const total = cart.subtotal - discount + taxAmount + fee - deliveryDiscount + tip;
  const walletBalance = useMyWallet().data?.balance ?? 0;
  const [useWallet, setUseWallet] = useState(true);
  const fromWallet = useWallet ? Math.min(walletBalance, total) : 0;
  const toPay = total - fromWallet;

  async function applyCoupon(picked?: string) {
    const code = (picked ?? couponCode).trim();
    if (!code || checkingCoupon) return;
    setCheckingCoupon(true);
    try {
      setCoupon(await ordersApi.previewCoupon(code));
      setCouponCode('');
    } catch (e) {
      showMessage(errorMessage(e), true);
    } finally {
      setCheckingCoupon(false);
    }
  }

  async function place() {
    if (!selected) return;
    setPlacing(true);
    try {
      const order = await ordersApi.place(selected.id, note.trim() || null, scheduledFor, useWallet && walletBalance > 0, tip, coupon?.code);
      // The prescription goes up with the new order; the order stands even if this upload fails.
      if (prescription) {
        try {
          await ordersApi.attachPrescription(order.id, prescription);
        } catch {
          showMessage(t('الطلب اتعمل، بس الروشتة مترفعتش. ابعتها للمحل.'), true);
        }
      }
      qc.invalidateQueries({ queryKey: keys.cart });
      qc.invalidateQueries({ queryKey: keys.myWallet });
      qc.invalidateQueries({ queryKey: keys.myOrders });
      navigate(`/orders/${order.id}`, { replace: true, state: { justPlaced: true } });
    } catch (e) {
      showMessage(errorMessage(e), true);
      qc.invalidateQueries({ queryKey: keys.cart });
      setPlacing(false);
    }
  }

  const placeButton = (
    // An incomplete address can't be ordered to: the button opens it to complete it instead.
    <Button
      block
      size="lg"
      loading={placing}
      disabled={!selected || !cart.canCheckout || needsTime}
      onClick={selected && !isAddressComplete(selected) ? () => setCompleting(selected) : place}
    >
      {selected && !isAddressComplete(selected)
        ? t('كمّل بيانات العنوان')
        : needsTime
          ? t('اختار ميعاد التوصيل')
          : t('تأكيد الطلب • {price}', { price: formatPrice(toPay) })}
    </Button>
  );

  const summary = (
    <SoftCard className="hero-wine overflow-hidden rounded-[30px]">
      <h2 className="border-b border-line px-5 py-4 text-[17px] font-extrabold text-ink">{t('ملخص الطلب')}</h2>
      <div className="px-5 py-4">
        {cart.stores.map((s) => (
          <div key={s.storeId} className="flex items-center gap-2 py-1">
            <Store className="size-[18px] text-accent" />
            <span className="min-w-0 flex-1 truncate text-ink">
              {t('{store} ({n} منتج)', { store: s.storeName, n: s.lines.reduce((n, l) => n + l.quantity, 0) })}
            </span>
            <span className="text-ink-2">{formatPrice(s.subtotal)}</span>
          </div>
        ))}
        <div className="my-2.5 border-t border-line" />
        <Row label={t('المنتجات')} value={formatPrice(cart.subtotal + (cart.productsDiscount ?? 0))} />
        {(cart.productsDiscount ?? 0) > 0 && (
          <Row label={t('خصم على المنتجات')} value={<span className="text-success">−{formatPrice(cart.productsDiscount ?? 0)}</span>} />
        )}
        {discount > 0 && <Row label={t('خصم الكوبون ({code})', { code: coupon?.code ?? '' })} value={<span className="text-success">−{formatPrice(discount)}</span>} />}
        {deliveryDiscount > 0 && (
          <Row label={t('توصيل مجاني ({code})', { code: coupon?.code ?? '' })} value={<span className="text-success">−{formatPrice(deliveryDiscount)}</span>} />
        )}
        {taxAmount > 0 && (
          <Row label={t('ضريبة المحل ({p})', { p: formatPercent(cart.taxPercent ?? cart.stores[0]?.taxPercent ?? 0) })} value={formatPrice(taxAmount)} />
        )}
        <Row
          label={quote.data ? t('التوصيل ({km} كم)', { km: quote.data.distanceKm.toFixed(1) }) : t('التوصيل')}
          value={
            !selected ? (
              <span className="text-[13px] text-warning">{t('اختار العنوان')}</span>
            ) : quote.data ? (
              formatPrice(quote.data.deliveryFee)
            ) : quote.isError ? (
              <span className="text-[13px] text-danger">{t('مش قادر أحسبه')}</span>
            ) : (
              <span className="text-[13px] text-ink-3">{t('بيتحسب…')}</span>
            )
          }
        />
        {tip > 0 && <Row label={t('بقشيش للمندوب 💚')} value={formatPrice(tip)} />}
        {walletBalance > 0 && (
          <>
            <div className="my-2 flex items-center gap-3 rounded-xl bg-surface-alt px-3 py-2.5">
              <Wallet className="size-5 shrink-0 text-success" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-ink">{t('ادفع من المحفظة')}</span>
                <span className="block text-xs text-ink-3">{t('رصيدك {amount}', { amount: formatPrice(walletBalance) })}</span>
              </span>
              <Switch checked={useWallet} onChange={setUseWallet} label={t('ادفع من المحفظة')} />
            </div>
            {fromWallet > 0 && <Row label={t('من المحفظة')} value={<span className="text-success">− {formatPrice(fromWallet)}</span>} />}
          </>
        )}
        <div className="mt-2 flex items-center border-t border-dashed border-line pt-3">
          <span className="font-extrabold text-ink">{t('المطلوب')}</span>
          <span className="flex-1" />
          <span className="text-[26px] font-extrabold leading-none text-ink tabular-nums">
            <Roll value={formatPrice(toPay)} />
          </span>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-2">
          <Banknote className="size-4" />
          {t('الدفع')}: {t('كاش عند الاستلام')}
        </p>
        {/* On the wine card the button is white, like the heroes'. */}
        <div className="mt-4 hidden lg:block [&>button]:bg-white! [&>button]:text-[#2a0e12]! [&>button]:shadow-none! [&>button:hover]:bg-white/90!">{placeButton}</div>
      </div>
    </SoftCard>
  );

  return (
    <div className="pb-28 lg:pb-10">
      <AdminTitle back title={t('تأكيد الطلب')} />
      <div className="grid gap-5 px-4 lg:grid-cols-[1fr_400px] lg:items-start">
        <div className="flex flex-col gap-4">
          <Step n={1} title={t('التوصيل لـ')} action={list.length > 0 ? { label: t('إضافة عنوان'), onClick: () => setFormOpen(true) } : undefined}>
            {addresses.isLoading ? (
              <Loading className="py-6" />
            ) : addresses.isError ? (
              <ErrorView message={(addresses.error as Error).message} onRetry={() => addresses.refetch()} />
            ) : list.length === 0 ? (
              <button type="button" onClick={() => setFormOpen(true)} className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-line p-4 text-start hover:border-brand">
                <IconWell icon={MapPinPlus} filled />
                <span className="font-bold text-ink">{t('ضيف عنوان التوصيل الأول')}</span>
              </button>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2">
                {list.map((a) => (
                  <AddressOption key={a.id} address={a} selected={a.id === selected?.id} onSelect={() => setAddressId(a.id)} />
                ))}
              </div>
            )}
            {selected && !isAddressComplete(selected) && (
              <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl border border-danger/40 bg-danger/8 p-3">
                <Info className="size-5 shrink-0 text-danger" />
                <p className="flex-1 text-sm font-semibold text-danger">{t('العنوان ده ناقص. اكتب الشارع والعمارة والشقة عشان تقدر تأكد الطلب.')}</p>
                <Button size="sm" variant="outline" onClick={() => setCompleting(selected)}>
                  {t('كمّله')}
                </Button>
              </div>
            )}
          </Step>

          {store?.allowsScheduledOrders && (
            <Step n={2} title={t('ميعاد التوصيل')}>
              <div className="grid gap-2 sm:grid-cols-2">
                {!scheduleOnly && <TimeOption selected={scheduledFor === null} onClick={() => setScheduledFor(null)} title={t('في أسرع وقت')} />}
                <TimeOption
                  selected={scheduledFor !== null}
                  onClick={() => setSlotsOpen(true)}
                  title={scheduledFor ? formatScheduledTime(scheduledFor) : t('حدد ميعاد')}
                  subtitle={scheduledFor ? t('دوس عشان تغيّر') : t('النهارده أو بكرة')}
                />
              </div>
            </Step>
          )}

          <Step n={store?.allowsScheduledOrders ? 3 : 2} title={t('بقشيش للمندوب')} hint={t('اختياري، وبيروح كله للمندوب.')}>
            <div className="flex flex-wrap gap-2">
              {TIP_CHOICES.map((amount) => (
                <Chip
                  key={amount}
                  selected={!customTip && tip === amount}
                  onClick={() => {
                    setCustomTip(false);
                    setTip(amount);
                  }}
                >
                  {amount === 0 ? t('من غير') : formatPrice(amount)}
                </Chip>
              ))}
              <Chip selected={customTip} onClick={() => setCustomTip(true)}>
                {t('مبلغ تاني')}
              </Chip>
            </div>
            {customTip && (
              <TextField
                className="mt-3 max-w-xs"
                name="tip"
                type="number"
                inputMode="decimal"
                ltr
                min={0}
                max={1000}
                label={t('المبلغ (ج.م)')}
                value={tip || ''}
                onChange={(e) => setTip(Math.min(1000, Math.max(0, Number(e.target.value) || 0)))}
              />
            )}
          </Step>

          <Step n={store?.allowsScheduledOrders ? 4 : 3} title={t('كود الخصم')}>
            {coupon ? (
              <div className="flex items-center gap-2.5 rounded-2xl bg-success/10 px-3.5 py-3">
                <Tag className="size-5 text-success" />
                <span className="flex-1 font-extrabold text-ink">
                  {coupon.code} <span className="text-success">{coupon.kind === 'FreeDelivery' ? t('توصيل مجاني') : `−${formatPrice(discount)}`}</span>
                </span>
                <button type="button" title={t('شيل الكوبون')} onClick={() => setCoupon(null)} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-alt">
                  <X className="size-5" />
                </button>
              </div>
            ) : (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  applyCoupon();
                }}
              >
                <TextField
                  className="flex-1"
                  name="coupon"
                  ltr
                  maxLength={30}
                  autoCapitalize="characters"
                  placeholder={t('اكتب كود الخصم')}
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  disabled={checkingCoupon}
                />
                <Button type="submit" size="md" disabled={checkingCoupon || !couponCode.trim()}>
                  {t('تطبيق')}
                </Button>
              </form>
            )}
            {!coupon && availableCoupons.length > 0 && (
              <div className="mt-3">
                <p className="mb-2 text-xs font-bold text-ink-3">{t('كوبونات متاحة ليك')}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableCoupons.map((c) => (
                    <AvailableCouponCard key={c.code} coupon={c} disabled={checkingCoupon} onPick={() => applyCoupon(c.code)} />
                  ))}
                </div>
              </div>
            )}
          </Step>

          {store?.categoryIcon === 'pharmacy' && (
            <Step n={store?.allowsScheduledOrders ? 5 : 4} title={t('الروشتة (اختياري)')} hint={t('لو طلبك فيه أدوية بروشتة، صوّرها عشان الصيدلية تجهّز الطلب صح')}>
              <PrescriptionPicker file={prescription} onChange={setPrescription} />
            </Step>
          )}

          <Step n={(store?.allowsScheduledOrders ? 5 : 4) + (store?.categoryIcon === 'pharmacy' ? 1 : 0)} title={t('ملاحظة للطلب')}>
            <TextArea name="note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('مثلاً: رن الجرس مرتين، أو اتصل قبل ما توصل')} />
            <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-3">
              <Info className="size-4 shrink-0" />
              {t('سعر التوصيل حسب المسافة من المحل لعنوانك. بعد ما تأكد، الإدارة هتراجع الطلب وتقدر تتابع الحالة من "طلباتي".')}
            </p>
          </Step>
        </div>

        <div className="lg:sticky lg:top-4">{summary}</div>
      </div>

      {/* Phones and tablets: the button stays at the bottom. */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden">
        <div className="mx-auto max-w-2xl">{placeButton}</div>
      </div>

      <AddressFormSheet open={formOpen} onClose={() => setFormOpen(false)} onSaved={(a) => setAddressId(a.id)} />
      <AddressFormSheet open={completing !== null} address={completing ?? undefined} onClose={() => setCompleting(null)} onSaved={(a) => setAddressId(a.id)} />
      <SlotsSheet
        storeId={store?.storeId}
        open={slotsOpen}
        selected={scheduledFor}
        onClose={() => setSlotsOpen(false)}
        onPick={(slot) => {
          setScheduledFor(slot);
          setSlotsOpen(false);
        }}
      />
    </div>
  );
}

/** A numbered part of the checkout. */
function Step({ n, title, hint, action, children }: { n: number; title: string; hint?: string; action?: { label: string; onClick: () => void }; children: React.ReactNode }) {
  return (
    <SoftCard className="rounded-[28px] p-4 md:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-[13px] font-extrabold text-white tabular-nums">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-extrabold text-ink">{title}</span>
          {hint && <span className="block text-xs text-ink-3">{hint}</span>}
        </span>
        {action && (
          <button type="button" onClick={action.onClick} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-bold text-brand-ink hover:bg-brand/8">
            <MapPinPlus className="size-4" />
            {action.label}
          </button>
        )}
      </div>
      {children}
    </SoftCard>
  );
}

function TimeOption({ selected, onClick, title, subtitle }: { selected: boolean; onClick: () => void; title: string; subtitle?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx('flex w-full items-center gap-3 rounded-2xl border p-3.5 text-start transition-colors', selected ? 'border-brand bg-brand/5' : 'border-line hover:bg-surface-alt')}
    >
      {selected ? <CircleDot className="size-6 text-brand-ink" /> : <Circle className="size-6 text-ink-3" />}
      <span className="flex-1">
        <span className="block font-bold text-ink">{title}</span>
        {subtitle && <span className="block text-xs text-ink-2">{subtitle}</span>}
      </span>
      {subtitle !== undefined && <Clock className="size-5 text-brand-ink" />}
    </button>
  );
}

/** The store's bookable delivery times, grouped by day. */
function SlotsSheet({
  storeId,
  open,
  selected,
  onClose,
  onPick,
}: {
  storeId: number | undefined;
  open: boolean;
  selected: string | null;
  onClose: () => void;
  onPick: (slot: string) => void;
}) {
  const slots = useScheduleSlots(open ? storeId : undefined);
  const days = new Map<string, string[]>();
  for (const s of slots.data ?? []) {
    const day = formatScheduledTime(s).split(' ')[0];
    days.set(day, [...(days.get(day) ?? []), s]);
  }
  const timeOf = (s: string) =>
    new Date(/Z|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`).toLocaleTimeString(dateLocale(), { hour: 'numeric', minute: '2-digit' });

  return (
    <Sheet open={open} onClose={onClose} title={t('ميعاد التوصيل')}>
      {slots.isLoading ? (
        <Loading className="py-6" />
      ) : slots.isError ? (
        <ErrorView message={(slots.error as Error).message} onRetry={() => slots.refetch()} />
      ) : days.size === 0 ? (
        <EmptyView icon={CalendarClock} message={t('مفيش مواعيد متاحة دلوقتي')} />
      ) : (
        <div className="flex flex-col gap-4">
          {[...days.entries()].map(([day, list]) => (
            <div key={day}>
              <p className="mb-2 font-extrabold text-ink-2">{day}</p>
              <div className="flex flex-wrap gap-2">
                {list.map((s) => (
                  <Chip key={s} selected={s === selected} onClick={() => onPick(s)}>
                    {timeOf(s)}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}


function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center py-1 text-ink">
      <span className="text-ink-2">{label}</span>
      <span className="flex-1" />
      {value}
    </div>
  );
}

function AddressOption({ address, selected, onSelect }: { address: Address; selected: boolean; onSelect: () => void }) {
  const Icon = addressIcon(address.label);
  const details = addressDetails(address);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={clsx('flex w-full items-center gap-3 rounded-2xl border p-3.5 text-start transition-colors', selected ? 'border-brand bg-brand/5 ring-1 ring-brand' : 'border-line hover:border-surface-high')}
    >
      <IconWell icon={Icon} size={42} filled={selected} />
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-ink">{address.label}</span>
        <span className="line-clamp-2 text-[13px] text-ink-2">{[address.addressLine, details].filter(Boolean).join(' • ')}</span>
      </span>
      {selected ? <CircleDot className="size-6 text-brand-ink" /> : <Circle className="size-6 text-ink-3" />}
    </button>
  );
}

/** A live coupon at checkout; tapping it checks it against the cart like a typed code. */
function AvailableCouponCard({ coupon, disabled, onPick }: { coupon: AvailableCoupon; disabled: boolean; onPick: () => void }) {
  const amount = coupon.kind === 'Percent' ? formatPercent(coupon.value) : formatPrice(coupon.value);
  const terms = [
    coupon.kind === 'Percent' && coupon.maxDiscount ? t('لحد {price}', { price: formatPrice(coupon.maxDiscount) }) : null,
    coupon.kind === 'FreeDelivery' && coupon.maxDiscount ? t('توصيل لحد {price}', { price: formatPrice(coupon.maxDiscount) }) : null,
    coupon.minOrder ? t('لطلب {price} أو أكتر', { price: formatPrice(coupon.minOrder) }) : null,
    coupon.endsAtUtc
      ? t('لحد {date}', { date: new Date(coupon.endsAtUtc).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }) })
      : null,
  ].filter(Boolean);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      className="flex items-center gap-3 rounded-2xl border border-dashed border-brand/40 bg-brand/5 px-3.5 py-3 text-start transition hover:bg-brand/10 disabled:opacity-60"
    >
      <Tag className="size-5 shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-ink">
          {coupon.kind === 'FreeDelivery' ? t('توصيل مجاني') : t('خصم {amount}', { amount })} <span dir="ltr" className="ms-1 font-mono text-sm text-brand">{coupon.code}</span>
        </span>
        {terms.length > 0 && <span className="block truncate text-xs text-ink-3">{terms.join(' • ')}</span>}
      </span>
      <span className="text-sm font-bold text-brand">{t('استخدمه')}</span>
    </button>
  );
}

/** A pharmacy order's optional prescription photo: pick it (or take it on a phone), preview it, change or remove it. */
function PrescriptionPicker({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-brand/40 bg-brand/5 p-3 transition hover:bg-brand/10">
      {preview ? (
        <img src={preview} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
          <ReceiptText className="size-6" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-ink">{file ? t('الروشتة متضافة') : t('ارفع صورة الروشتة')}</span>
        <span className="block truncate text-xs text-ink-3">{file ? file.name : t('صورة واضحة للروشتة، JPG أو PNG')}</span>
      </span>
      {file && (
        <button
          type="button"
          title={t('شيل الروشتة')}
          onClick={(e) => {
            e.preventDefault();
            onChange(null);
          }}
          className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-alt"
        >
          <X className="size-5" />
        </button>
      )}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onChange(picked);
          e.target.value = '';
        }}
      />
    </label>
  );
}
