import clsx from 'clsx';
import {
  Plus,
  Banknote,
  Bike,
  Clock,
  Mail,
  Map,
  MapPin,
  MinusCircle,
  Phone,
  Sparkles,
  Store,
  StickyNote,
  UserRound,
  UserRoundX,
  XCircle,
  ArrowLeftRight,
  Sandwich,
  ReceiptText,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { useMenu } from '@/api/queries';
import { AppImage, Button, IconWell, Price, Sheet, SoftCard, StatusChip } from '@/components/ui';
import { addressDetails, formatOrderDate, formatPrice, formatTime } from '@/lib/format';
import { currentLanguage, t } from '@/lib/i18n';
import { formatScheduledTime, localized } from '@/lib/localized';
import { ORDER_STATUSES, isAwaitingPickup, orderStatus } from '@/lib/meta';
import type { Order, OrderCustomer, OrderDriver, OrderItem, OrderStoreGroup, OrderSummary } from '@/types';

import { QuantityStepper } from './OrderItemPicker';

export const telHref = (phone: string) => `tel:${phone.replace(/\s/g, '')}`;
export const mapHref = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** The admin can pick or change the driver until the order is delivered. */
export const canAssignDriver = (o: Order) => isAwaitingPickup(o.status) || o.status === 'OutForDelivery';

/** Confirmed but no driver took it yet (offered to the drivers; the admin can also pick one). */
export const needsDriver = (o: { status: Order['status'] }, hasDriver: boolean) => isAwaitingPickup(o.status) && !hasDriver;

/** "⏰ مجدول بكرة ٨:٣٠ م": an order the customer scheduled for later. */
export function ScheduledChip({ value }: { value: string }) {
  return <StatusChip label={t('⏰ مجدول {time}', { time: formatScheduledTime(value) })} color="var(--color-accent)" />;
}

export function OrderStatusBadge({ status }: { status: Order['status'] }) {
  const meta = orderStatus(status);
  return <StatusChip label={t(meta.label)} color={meta.color} />;
}

/** Card in order lists (customer and admin). `timeOnly` is for a list that already shows the day over its cards. */
export function OrderSummaryCard({ order, onClick, showCustomer, timeOnly }: { order: OrderSummary; onClick: () => void; showCustomer?: boolean; timeOnly?: boolean }) {
  const meta = orderStatus(order.status);
  const needsFee = order.status === 'Pending' && order.deliveryFee == null;
  const missingDriver = needsDriver(order, order.driverName != null);
  return (
    <SoftCard as="button" onClick={onClick} className="flex flex-col p-3.5">
      <div className="flex items-center gap-3">
        <IconWell icon={order.isCustomOrder ? Sparkles : meta.Icon} size={42} color={order.isCustomOrder ? 'var(--color-custom)' : meta.color} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="font-extrabold text-ink">{t('أوردر #{n}', { n: order.number })}</p>
            {order.isCustomOrder && <StatusChip label={t('طلب خاص')} color="var(--color-custom)" />}
          </div>
          <p className="text-xs text-ink-3">{timeOnly ? formatTime(order.createdUtc) : formatOrderDate(order.createdUtc)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-ink-2 truncate">
        {order.isCustomOrder ? (
          <>
            <Sparkles className="size-4 shrink-0 text-custom" />
            <span className="text-custom font-semibold">{t('طلب خاص (من خارج المنيو)')}</span>
          </>
        ) : (
          <>
            <Store className="size-4 shrink-0 text-ink-3" />
            {order.storeNames.join(' • ')}
          </>
        )}
      </p>
      {showCustomer && order.customerEmail && (
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-2 flex-wrap">
          <UserRound className="size-4 text-ink-3" />
          <span dir="ltr">{order.customerEmail}</span>
          <MapPin className="ms-2 size-4 text-ink-3" />
          {order.addressLabel}
        </p>
      )}
      {showCustomer && order.driverName && (
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-2">
          <Bike className="size-4 text-ink-3" />
          {order.driverName}
        </p>
      )}
      {/* On the card's bottom edge, however tall its row makes it. */}
      <div className="mt-auto pt-2.5">
        <div className="border-t border-line" />
      </div>
      <div className="flex items-center gap-2 flex-wrap pt-2.5">
        <span className="text-ink-2">{order.isCustomOrder ? t('طلب خاص') : t('{n} منتج', { n: order.itemsCount })}</span>
        {needsFee && <StatusChip label={t('محتاج سعر توصيل')} color="var(--color-warning)" />}
        {showCustomer && order.status === 'Pending' && order.storeDecision === 'Pending' && <StatusChip label={t('مستني المحل')} color="var(--color-warning)" />}
        {order.scheduledForUtc && meta.isActive && <ScheduledChip value={order.scheduledForUtc} />}
        {showCustomer && missingDriver && <StatusChip label={t('محتاج مندوب')} color="var(--color-warning)" />}
        <span className="flex-1" />
        <Price value={order.total} className="text-base" />
      </div>
    </SoftCard>
  );
}

/** The steps an order goes through, each with the time it was reached. A cancelled order has none of them as its status. */
export function orderSteps(order: Order): { status: Order['status']; title: string; time: string | null | undefined }[] {
  return [
    { status: 'Pending', title: t('الطلب قيد الانتظار'), time: order.createdUtc },
    { status: 'Confirmed', title: t('اتأكد'), time: order.confirmedUtc },
    // Custom orders have no store preparing them.
    ...(order.isCustomOrder
      ? []
      : [
          { status: 'Processing' as const, title: t('بيتجهز'), time: order.processingUtc },
          { status: 'ReadyForPickup' as const, title: t('جاهز للتسليم'), time: order.readyUtc },
        ]),
    { status: 'OutForDelivery', title: t('خرج للتوصيل'), time: order.outForDeliveryUtc },
    { status: 'Delivered', title: t('اتوصّل'), time: order.deliveredUtc },
  ];
}

/** Status steps with times; a cancelled order shows why instead. */
export function OrderTimeline({ order }: { order: Order }) {
  if (order.status === 'Cancelled') {
    return (
      <SoftCard className="flex items-start gap-2.5 p-4 bg-danger/10">
        <XCircle className="size-6 shrink-0 text-danger" />
        <div>
          <p className="font-extrabold text-ink">{order.cancelledBy === 'Customer' ? t('إنت لغيت الطلب') : t('الطلب اتلغى من الإدارة')}</p>
          {order.cancellationReason && <p className="text-ink-2">{order.cancellationReason}</p>}
          {order.cancelledUtc && <p className="text-xs text-ink-3">{formatOrderDate(order.cancelledUtc)}</p>}
        </div>
      </SoftCard>
    );
  }

  const steps = orderSteps(order);
  const current = steps.findIndex((s) => s.status === order.status);

  return (
    <SoftCard className="p-4">
      {order.scheduledForUtc && (
        <p className="mb-3 flex items-center gap-2.5 font-extrabold text-ink">
          <Clock className="size-5 text-accent" />
          {t('التوصيل {time}', { time: formatScheduledTime(order.scheduledForUtc) })}
        </p>
      )}
      {steps.map((step, i) => {
        const meta = ORDER_STATUSES.find((s) => s.value === step.status)!;
        const done = i <= current;
        const active = i === current;
        const isLast = i === steps.length - 1;
        return (
          <div key={step.status} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={clsx('grid size-[34px] place-items-center rounded-full', done ? 'bg-brand text-white' : 'bg-surface-alt text-ink-3', active && 'shadow-brand')}
              >
                <meta.Icon className="size-[18px]" />
              </span>
              {!isLast && <span className={clsx('my-0.5 w-0.5 flex-1 min-h-4', done ? 'bg-brand' : 'bg-surface-high')} />}
            </div>
            <div className={clsx('pt-1.5', !isLast && 'pb-4')}>
              <p className={clsx(active ? 'font-extrabold' : 'font-semibold', done ? 'text-ink' : 'text-ink-3')}>{step.title}</p>
              {step.time && <p className="text-xs text-ink-3">{formatOrderDate(step.time)}</p>}
            </div>
          </div>
        );
      })}
    </SoftCard>
  );
}

/** The item's options in the visitor's language (the others fall back to English, then Arabic). */
export function optionsTextOf(item: OrderItem): string | null {
  const language = currentLanguage();
  if (language === 'ar') return item.optionsText;
  const own = { en: null, ru: item.optionsTextRu, tr: item.optionsTextTr, it: item.optionsTextIt }[language];
  return own || item.optionsTextEn || item.optionsText;
}

/** Items grouped by store, or request details when this is a custom order. */
/** The order's items by store; with the edit callbacks (admin, before pickup) lines get − / + and remove, plus "add a product". */
export function OrderItemsCard({
  order,
  onRemoveItem,
  onQuantityChange,
  onAddItem,
}: {
  order: Order;
  onRemoveItem?: (item: OrderItem) => void;
  onQuantityChange?: (item: OrderItem, quantity: number) => void;
  onAddItem?: () => void;
}) {
  if (order.isCustomOrder || !order.stores || order.stores.length === 0) {
    return (
      <SoftCard className="overflow-hidden p-4">
        <div className="flex items-center gap-2 pb-2.5 border-b border-line">
          <Sparkles className="size-5 text-custom" />
          <span className="flex-1 font-extrabold text-ink">{t('تفاصيل الطلب الخاص')}</span>
          <StatusChip label={t('طلب خاص')} color="var(--color-custom)" />
        </div>
        <div className="pt-3">
          <p className="text-xs font-bold text-ink-3 mb-1.5">{t('الطلب المطلوب من الزبون:')}</p>
          <div className="rounded-xl bg-surface-alt p-3.5 text-sm text-ink font-medium whitespace-pre-wrap leading-relaxed">
            {order.note || t('مفيش تفاصيل إضافية مكتوبة.')}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-ink-2 pt-2 border-t border-line">
          <span>{t('سعر المنتجات:')}</span>
          {order.subtotal > 0 ? (
            <span className="font-extrabold text-ink">{formatPrice(order.subtotal)}</span>
          ) : (
            <span className="text-warning font-bold">{t('هيتحدد بعد الشراء والتأكيد')}</span>
          )}
        </div>
      </SoftCard>
    );
  }

  return (
    <SoftCard className="overflow-hidden">
      {order.stores.map((g, gi) => (
        <div key={g.storeId} className={clsx(gi > 0 && 'border-t border-line')}>
          <div className="flex items-center gap-2 px-3.5 pt-3.5 pb-1.5">
            <Store className="size-[18px] text-accent" />
            <span className="min-w-0 flex-1 break-words font-extrabold text-ink">{g.storeName}</span>
            <span className="shrink-0 whitespace-nowrap font-bold text-ink-2">{formatPrice(g.subtotal)}</span>
          </div>
          {g.items.map((item) => (
            <div key={item.id} className="flex items-start gap-2.5 px-3.5 py-1.5">
              <ProductThumb storeId={g.storeId} productId={item.productId} imageUrl={item.imageUrl} />
              {!onQuantityChange && <span className="shrink-0 rounded-lg bg-surface-alt px-2 py-0.5 font-extrabold text-ink">{item.quantity}×</span>}
              <div className="min-w-0 flex-1">
                <p className="break-words text-ink">{localized(item.productName, item.productNameEn, item.productNameRu, item.productNameTr, item.productNameIt)}</p>
                {item.optionsText && <p className="break-words text-xs text-ink-2">{optionsTextOf(item)}</p>}
                {item.note && <p className="break-words text-xs text-ink-3">📝 {item.note}</p>}
                {/* Under the name, so the name keeps its width on a narrow card. */}
                {onQuantityChange && (
                  <div className="mt-1.5">
                    <QuantityStepper quantity={item.quantity} onChange={(q) => onQuantityChange(item, q)} />
                  </div>
                )}
              </div>
              <span className="shrink-0 whitespace-nowrap text-ink">{formatPrice(item.lineTotal)}</span>
              {onRemoveItem && (
                <button type="button" title={t('شيل المنتج')} onClick={() => onRemoveItem(item)} className="-my-1 grid size-8 shrink-0 place-items-center rounded-full text-danger hover:bg-danger/10">
                  <MinusCircle className="size-5" />
                </button>
              )}
            </div>
          ))}
          <div className="h-2" />
        </div>
      ))}
      {onAddItem && (
        <button type="button" onClick={onAddItem} className="flex w-full items-center justify-center gap-1.5 border-t border-line py-3 font-bold text-brand-ink hover:bg-surface-alt">
          <Plus className="size-4" /> {t('إضافة منتج للأوردر')}
        </button>
      )}
    </SoftCard>
  );
}

/**
 * An order line's product photo: the one sent with the order, else (older servers) looked up in the store's menu.
 * A product with neither shows the placeholder.
 */
export function ProductThumb({ storeId, productId, imageUrl: given }: { storeId: number; productId: number; imageUrl?: string | null }) {
  // The menu is loaded only when the order did not bring the photo.
  const menu = useMenu(given ? 0 : storeId);
  const imageUrl = given ?? menu.data?.categories.flatMap((c) => c.products).find((p) => p.id === productId)?.imageUrl;
  return (
    <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-surface-alt">
      <AppImage url={imageUrl} alt="" fallback={<Sandwich className="size-5 text-ink-3" />} />
    </span>
  );
}

export function OrderTotalsCard({ order }: { order: Order }) {
  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex items-center py-1">
      <span className="text-ink-2">{label}</span>
      <span className="flex-1" />
      {value}
    </div>
  );
  const productsValue =
    order.isCustomOrder && order.subtotal === 0 && order.status === 'Pending' ? (
      <span className="text-[13px] text-warning">{t('هيتحدد بعد الشراء')}</span>
    ) : (
      <span className="text-ink">{formatPrice(order.subtotal + (order.productsDiscount ?? 0))}</span>
    );

  return (
    <SoftCard className="p-4">
      <Row label={t('المنتجات')} value={productsValue} />
      {(order.productsDiscount ?? 0) > 0 && (
        <Row label={t('خصم على المنتجات')} value={<span className="text-success">−{formatPrice(order.productsDiscount ?? 0)}</span>} />
      )}
      <Row
        label={order.deliveryDistanceKm != null ? t('التوصيل ({km} كم)', { km: order.deliveryDistanceKm.toFixed(1) }) : t('التوصيل')}
        value={order.deliveryFee == null ? <span className="text-[13px] text-warning">{t('هيتحدد من الإدارة')}</span> : <span className="text-ink">{formatPrice(order.deliveryFee)}</span>}
      />
      {(order.deliveryDiscount ?? 0) > 0 && (
        <Row label={t('توصيل مجاني ({code})', { code: order.couponCode ?? '' })} value={<span className="text-success">−{formatPrice(order.deliveryDiscount ?? 0)}</span>} />
      )}
      {(order.discount ?? 0) > 0 && (
        <Row label={t('خصم الكوبون ({code})', { code: order.couponCode ?? '' })} value={<span className="text-success">−{formatPrice(order.discount ?? 0)}</span>} />
      )}
      {order.taxPercent > 0 && (
        <Row label={t('الضريبة ({p}%)', { p: order.taxPercent })} value={<span className="text-ink">{formatPrice(order.taxAmount)}</span>} />
      )}
      {(order.tip ?? 0) > 0 && <Row label={t('بقشيش للمندوب 💚')} value={<span className="text-ink">{formatPrice(order.tip ?? 0)}</span>} />}
      <div className="my-2 border-t border-line" />
      <Row label={order.deliveryFee == null ? t('الإجمالي (من غير التوصيل)') : t('الإجمالي')} value={<Price value={order.total} className="text-lg" />} />
      {(order.walletPaid ?? 0) > 0 && (
        <>
          <Row label={t('اتدفع من المحفظة')} value={<span className="text-success">− {formatPrice(order.walletPaid ?? 0)}</span>} />
          <Row label={t('هتدفع كاش')} value={<Price value={order.cashToCollect ?? order.total} className="text-base" />} />
        </>
      )}
      <Row
        label={t('الدفع')}
        value={
          <span className="inline-flex items-center gap-1.5 text-ink">
            <Banknote className="size-4 text-ink-2" />
            {t('كاش عند الاستلام')}
          </span>
        }
      />
    </SoftCard>
  );
}

/** `showActions` adds call and map buttons (admin and driver). */
export function OrderAddressCard({ order, customer, showActions }: { order: Order; customer?: OrderCustomer | null; showActions?: boolean }) {
  const a = order.address;
  const details = addressDetails(a);
  const phone = a.contactPhone ?? customer?.phoneNumber ?? null;
  const hasMap = a.latitude != null && a.longitude != null;
  return (
    <SoftCard className="p-4">
      <div className="flex items-start gap-3">
        <IconWell icon={MapPin} size={40} />
        <div className="min-w-0 flex-1">
          <p className="break-words font-extrabold text-ink">{t(a.label)}</p>
          <p className="break-words text-ink-2">{a.addressLine}</p>
          {details && <p className="text-xs text-ink-2">{details}</p>}
          {a.landmark && <p className="text-xs text-ink-3">{a.landmark}</p>}
        </div>
      </div>
      {(customer?.email || phone) && (
        <>
          <div className="my-3 border-t border-line" />
          {customer?.email && (
            <p className="flex items-center gap-2 py-0.5 text-ink">
              <Mail className="size-[18px] shrink-0 text-ink-3" />
              <span dir="ltr" className="min-w-0 break-all">
                {customer.email}
              </span>
            </p>
          )}
          {phone && (
            <p className="flex items-center gap-2 py-0.5 text-ink">
              <Phone className="size-[18px] shrink-0 text-ink-3" />
              <a href={telHref(phone)} dir="ltr" className="hover:underline">
                {phone}
              </a>
            </p>
          )}
        </>
      )}
      {showActions && (phone || hasMap) && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {phone && (
            <a href={telHref(phone)} className="min-w-[150px] flex-1">
              <Button block size="md" className="whitespace-nowrap" icon={<Phone className="size-[18px] shrink-0" />}>
                {t('اتصل بالزبون')}
              </Button>
            </a>
          )}
          {hasMap && (
            <a href={mapHref(a.latitude!, a.longitude!)} target="_blank" rel="noreferrer" className="min-w-[150px] flex-1">
              <Button block size="md" variant="outline" className="whitespace-nowrap" icon={<Map className="size-[18px] shrink-0" />}>
                {t('افتح الخريطة')}
              </Button>
            </a>
          )}
        </div>
      )}
      {order.note && (
        <>
          <div className="my-3 border-t border-line" />
          <p className="flex items-start gap-2 break-words text-ink-2">
            <StickyNote className="mt-0.5 size-[18px] shrink-0 text-ink-3" />
            <span className="min-w-0">{order.note}</span>
          </p>
        </>
      )}
    </SoftCard>
  );
}

/** The driver on the order: name, phone and a call button. `onChange` / `onRemove` (admin) swap or take back the driver. */
export function OrderDriverCard({
  driver,
  title,
  onChange,
  onRemove,
  disabled,
}: {
  driver: OrderDriver;
  title?: string;
  onChange?: () => void;
  onRemove?: () => void;
  disabled?: boolean;
}) {
  return (
    <SoftCard className="p-4">
      <div className="flex items-center gap-3">
        <IconWell icon={Bike} size={46} color="var(--color-series-1)" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-3">{title ?? t('المندوب')}</p>
          <p className="break-words font-extrabold text-ink">{driver.fullName}</p>
          <p className="text-[13px] text-ink-2" dir="ltr">
            {driver.phoneNumber}
          </p>
        </div>
        <a href={telHref(driver.phoneNumber)} title={t('اتصل بالمندوب')} className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white shadow-brand hover:bg-brand-light">
          <Phone className="size-5" />
        </a>
      </div>
      {(onChange || onRemove) && (
        <>
          <div className="my-3 border-t border-line" />
          <div className="flex flex-wrap items-center gap-y-1">
            {onChange && (
              <Button variant="ghost" size="sm" disabled={disabled} className="whitespace-nowrap" icon={<ArrowLeftRight className="size-4" />} onClick={onChange}>
                {t('غيّر المندوب')}
              </Button>
            )}
            <span className="flex-1" />
            {onRemove && (
              <Button variant="ghost" size="sm" disabled={disabled} className="whitespace-nowrap text-danger hover:bg-danger/10" icon={<UserRoundX className="size-4" />} onClick={onRemove}>
                {t('شيل المندوب')}
              </Button>
            )}
          </div>
        </>
      )}
    </SoftCard>
  );
}

/** The order's store: its name, phone and address, with call and map buttons. */
export function OrderStoreCard({ store }: { store: OrderStoreGroup }) {
  return (
    <SoftCard className="p-4">
      <div className="flex items-center gap-3">
        <IconWell icon={Store} size={46} color="var(--color-accent)" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-3">{t('المحل')}</p>
          <p className="font-extrabold text-ink">{localized(store.storeName, store.storeNameEn, store.storeNameRu, store.storeNameTr, store.storeNameIt)}</p>
          {store.storePhone && (
            <p className="text-[13px] text-ink-2" dir="ltr">
              {store.storePhone}
            </p>
          )}
          {store.storeAddress && <p className="text-xs text-ink-3">{store.storeAddress}</p>}
        </div>
        {store.storeLatitude != null && store.storeLongitude != null && (
          <a
            href={mapHref(store.storeLatitude, store.storeLongitude)}
            target="_blank"
            rel="noreferrer"
            title={t('الخريطة')}
            className="grid size-11 place-items-center rounded-full border border-line text-ink-2 hover:bg-surface-alt"
          >
            <Map className="size-5" />
          </a>
        )}
        {store.storePhone && (
          <a href={telHref(store.storePhone)} title={t('اتصل بالمحل')} className="grid size-11 place-items-center rounded-full bg-brand text-white shadow-brand hover:bg-brand-light">
            <Phone className="size-5" />
          </a>
        )}
      </div>
    </SoftCard>
  );
}

/** "الزبون رفع روشتة": opens the private prescription photo, loaded by [load] only when asked. */
export function PrescriptionCard({ load, mine }: { load: () => Promise<Blob>; mine?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open || url) return;
    let cancelled = false;
    load()
      .then((blob) => !cancelled && setUrl(URL.createObjectURL(blob)))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [open, url, load]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  return (
    <>
      <SoftCard className="flex flex-wrap items-center gap-2.5 p-4">
        <ReceiptText className="size-5 shrink-0 text-accent" />
        <span className="min-w-[140px] flex-1 font-bold text-ink">{mine ? t('الروشتة اللي رفعتها') : t('الزبون رفع روشتة مع الطلب')}</span>
        <Button size="sm" variant="outline" className="whitespace-nowrap" onClick={() => setOpen(true)}>
          {t('شوف الروشتة')}
        </Button>
      </SoftCard>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('الروشتة')}>
        {error ? (
          <p className="py-6 text-center text-danger">{t('مقدرناش نفتح الروشتة')}</p>
        ) : url ? (
          <a href={url} target="_blank" rel="noreferrer">
            <img src={url} alt={t('الروشتة')} className="w-full rounded-card" />
          </a>
        ) : (
          <p className="py-10 text-center text-ink-3">{t('بيحمّل…')}</p>
        )}
      </Sheet>
    </>
  );
}
