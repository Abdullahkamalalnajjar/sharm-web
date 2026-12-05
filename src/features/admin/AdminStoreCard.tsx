import clsx from 'clsx';
import {
  Ban,
  BookOpen,
  CalendarClock,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  IdCard,
  Lock,
  LockOpen,
  MapPin,
  Pencil,
  Percent,
  Phone,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { storesApi } from '@/api';
import { useRefreshAdmin } from '@/api/queries';
import { AppImage, Button, Sheet, SoftCard, StatusChip, Switch } from '@/components/ui';
import { StoreAvatar } from '@/features/customer/StoreBits';
import { mapHref, telHref } from '@/features/orders/OrderWidgets';
import { RatingBadge } from '@/features/ratings/Ratings';
import { formatPrice, formatStoreHours } from '@/lib/format';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { categoryOf, storeStatus } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import { useAuth } from '@/store/auth';
import { confirm } from '@/store/ui';
import type { Store } from '@/types';

import { StoreHoursDialog } from '@/features/owner/StoreHoursDialog';

import { StoreOwnerDialog } from './StoreOwnerDialog';
import { StoreSettingsDialog } from './StoreSettingsDialog';
import { StoreTaxDialog } from './StoreTaxDialog';

const storeName = (store: Store) => localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt);

/** Open right now (`isOpen` = switch on and within the hours) as a chip. */
function OpenChip({ store }: { store: Store }) {
  return <StatusChip label={store.isOpen ? t('مفتوح') : t('مقفول')} color={store.isOpen ? 'var(--color-success)' : 'var(--color-ink-3)'} />;
}

/** The open switch's state: the switch can be on while the store is closed for its hours. */
const switchLabel = (store: Store) => (store.isOpen ? t('مفتوح للطلبات') : store.openSwitch ? t('برا المواعيد') : t('مقفول'));

/** Status as a colored dot + label; for active stores it shows open/closed instead. */
function StatusDot({ store }: { store: Store }) {
  if (store.status === 'Active') return <OpenChip store={store} />;
  const meta = storeStatus(store.status);
  return <StatusChip label={meta.label} color={meta.color} />;
}

function useStoreCardActions(store: Store) {
  const refresh = useRefreshAdmin();
  const navigate = useNavigate();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const ownedByMe = useAuth((a) => a.session?.userId === store.ownerId);
  const meta = categoryOf(store);
  const name = storeName(store);
  const hours = formatStoreHours(store.opensAt, store.closesAt, store.secondOpensAt, store.secondClosesAt);

  const run = async (action: () => Promise<unknown>, success: string) => {
    if (await runAction(action, success)) refresh();
  };

  async function reject() {
    if (!(await confirm(t('ترفض طلب "{name}"؟', { name }), t('رفض')))) return;
    await run(() => storesApi.suspend(store.id), t('الطلب اترفض'));
  }

  return { detailsOpen, setDetailsOpen, ownedByMe, meta, name, hours, navigate, run, reject };
}

/** Compact store card. Tap opens the details sheet; the footer holds the actions for the store's status. */
export function AdminStoreCard({ store }: { store: Store }) {
  const { detailsOpen, setDetailsOpen, ownedByMe, meta, name, hours, navigate, run, reject } = useStoreCardActions(store);

  return (
    <>
      <SoftCard
        as="article"
        className="flex h-full flex-col overflow-hidden transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-surface-high hover:shadow-card-hover"
      >
        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          className="group flex w-full flex-1 flex-col text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
        >
          {/* Cover photo (the logo when there is none, else the category's color and icon). */}
          <div
            className="relative h-32 w-full overflow-hidden"
            style={{ background: `color-mix(in srgb, ${meta.color} 16%, var(--color-surface-alt))` }}
          >
            <div className="absolute inset-0 grid place-items-center" style={{ color: meta.color }}>
              <meta.Icon aria-hidden="true" className="size-10 opacity-55" />
            </div>
            <AppImage
              url={store.coverUrl ?? store.logoUrl}
              fallback={null}
              className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.03]"
            />
            {/* Top and bottom scrims keep corner badges legible over bright photos. */}
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/55"
            />
            <span className="absolute top-2.5 start-2.5 rounded-full bg-surface/95 shadow-sm ring-1 ring-black/10 backdrop-blur-md">
              <StatusDot store={store} />
            </span>
            {store.ratingsCount > 0 && (
              <span className="absolute top-2.5 end-2.5 rounded-full bg-black/65 px-2.5 py-0.5 shadow-sm ring-1 ring-white/15 backdrop-blur-md">
                <RatingBadge average={store.ratingAverage} count={store.ratingsCount} onDark />
              </span>
            )}
          </div>

          <div className="flex flex-1 flex-col px-3.5 pt-2.5 pb-3">
            {/* Only the avatar overlaps the cover edge so the title stays cleanly on the card surface. */}
            <div className="flex items-start gap-3">
              <span className="relative z-10 -mt-9 shrink-0 rounded-[19px] bg-surface p-[3px] shadow-card ring-1 ring-line">
                <StoreAvatar category={store} logoUrl={store.logoUrl} size={56} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 truncate text-[15.5px] font-extrabold leading-snug text-ink transition-colors group-hover:text-brand-ink">
                    {name}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                  />
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[12.5px] text-ink-2">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
                  <span className="truncate">{store.address}</span>
                </span>
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold text-ink"
                style={{ background: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}
              >
                <meta.Icon aria-hidden="true" className="size-3.5 shrink-0" style={{ color: meta.color }} />
                {meta.label}
              </span>
              {(store.commissionPercent ?? 0) > 0 && (
                <TagBadge icon={Percent} text={t('عمولة {n}%', { n: store.commissionPercent ?? 0 })} />
              )}
              {(store.taxPercent ?? 0) > 0 && (
                <TagBadge icon={ReceiptText} text={`${t('الضريبة')} ${store.taxPercent}%`} />
              )}
              {store.allowsScheduledOrders && <TagBadge icon={CalendarClock} text={t('المجدولة')} />}
              {ownedByMe && (
                <TagBadge icon={UserRound} text={t('من غير مالك')} tone="warning" />
              )}
            </div>

            <div className="mt-2.5 flex flex-col gap-1 border-t border-line/70 pt-2 text-xs text-ink-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1 font-semibold text-ink">
                  <Phone aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
                  <bdi dir="ltr" className="tabular-nums">
                    {store.phone}
                  </bdi>
                </span>
                {store.minOrderAmount > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <ShoppingBag aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
                    <span className="tabular-nums">{t('أقل طلب {p}', { p: formatPrice(store.minOrderAmount) })}</span>
                  </span>
                )}
              </div>
              {hours && (
                <div className="flex min-w-0 items-center gap-1 text-ink-2">
                  <Clock aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
                  <span className="truncate" title={hours}>
                    {hours}
                  </span>
                </div>
              )}
            </div>
          </div>
        </button>

        <StoreFooterActions store={store} run={run} reject={reject} navigate={navigate} />
      </SoftCard>
      <StoreDetailsSheet store={store} open={detailsOpen} onClose={() => setDetailsOpen(false)} />
    </>
  );
}

/** Compact list row for high-density scanning of all stores. */
export function AdminStoreRow({ store }: { store: Store }) {
  const { detailsOpen, setDetailsOpen, ownedByMe, meta, name, hours, navigate, run, reject } = useStoreCardActions(store);

  return (
    <>
      <article className="flex flex-col gap-3 bg-surface px-3.5 py-3 transition-colors hover:bg-surface-alt/45 lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1.25fr)_minmax(0,0.9fr)_auto] lg:items-center lg:gap-4">
        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          className="group flex min-w-0 items-center gap-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-xl"
        >
          <StoreAvatar category={store} logoUrl={store.logoUrl} size={46} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-[14.5px] font-extrabold text-ink transition-colors group-hover:text-brand-ink">
                {name}
              </span>
              {store.ratingsCount > 0 && <RatingBadge average={store.ratingAverage} count={store.ratingsCount} className="shrink-0" />}
              {ownedByMe && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning">
                  {t('من غير مالك')}
                </span>
              )}
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-xs text-ink-2">
              <MapPin aria-hidden="true" className="size-3 shrink-0 text-ink-3" />
              <span className="truncate">{store.address}</span>
            </span>
          </span>
        </button>

        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold text-ink"
            style={{ background: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}
          >
            <meta.Icon aria-hidden="true" className="size-3.5 shrink-0" style={{ color: meta.color }} />
            {meta.label}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-ink">
            <Phone aria-hidden="true" className="size-3 text-ink-3" />
            <bdi dir="ltr" className="tabular-nums">
              {store.phone}
            </bdi>
          </span>
          {hours && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-ink-3" title={hours}>
              <Clock aria-hidden="true" className="size-3 shrink-0" />
              <span className="truncate">{hours}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <StatusDot store={store} />
          {(store.commissionPercent ?? 0) > 0 && (
            <TagBadge icon={Percent} text={t('عمولة {n}%', { n: store.commissionPercent ?? 0 })} />
          )}
          {store.minOrderAmount > 0 && (
            <TagBadge icon={ShoppingBag} text={formatPrice(store.minOrderAmount)} />
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-line/60 pt-2 lg:border-t-0 lg:pt-0">
          {store.status === 'PendingApproval' ? (
            <>
              <Button size="sm" icon={<Check className="size-4" />} onClick={() => run(() => storesApi.approve(store.id), t('المحل اتفعّل'))}>
                {t('موافقة')}
              </Button>
              <Button size="sm" variant="outline" className="border-danger/50 text-danger hover:bg-danger/10" onClick={reject}>
                {t('رفض')}
              </Button>
            </>
          ) : store.status === 'Active' ? (
            <>
              <Switch
                checked={store.openSwitch}
                label={t('مفتوح للطلبات')}
                onChange={(open) => run(() => storesApi.setOpen(store.id, open), open ? t('المحل اتفتح') : t('المحل اتقفل'))}
              />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink-2 lg:hidden">{switchLabel(store)}</span>
            </>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              icon={<RotateCcw className="size-4" />}
              onClick={() => run(() => storesApi.approve(store.id), t('المحل اتفعّل تاني'))}
            >
              {t('إعادة التفعيل')}
            </Button>
          )}
          <QuickIconButton icon={Pencil} label={t('تعديل البيانات')} onClick={() => navigate(`/admin/stores/${store.id}/edit`)} />
          <QuickIconButton icon={Wallet} label={t('المحفظة')} onClick={() => navigate(`/admin/stores/${store.id}/wallet`)} />
          <Button size="sm" variant="outline" icon={<BookOpen className="size-3.5" />} onClick={() => navigate(`/admin/stores/${store.id}/menu`)}>
            {t('المنيو')}
          </Button>
        </div>
      </article>
      <StoreDetailsSheet store={store} open={detailsOpen} onClose={() => setDetailsOpen(false)} />
    </>
  );
}

function TagBadge({ icon: Icon, text, tone }: { icon: LucideIcon; text: string; tone?: 'warning' }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
        tone === 'warning' ? 'bg-warning/15 text-warning' : 'bg-surface-alt text-ink-2',
      )}
    >
      <Icon aria-hidden="true" className="size-3 shrink-0" />
      {text}
    </span>
  );
}

function QuickIconButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-9 shrink-0 place-items-center rounded-full border border-surface-high bg-surface text-ink-2 transition-colors hover:bg-surface-alt hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}

function StoreFooterActions({
  store,
  run,
  reject,
  navigate,
}: {
  store: Store;
  run: (action: () => Promise<unknown>, success: string) => Promise<void>;
  reject: () => Promise<void>;
  navigate: ReturnType<typeof useNavigate>;
}) {
  return (
    <div className="flex items-center gap-1.5 border-t border-line bg-surface-alt/55 px-3 py-2.5">
      {store.status === 'PendingApproval' ? (
        <>
          <Button size="sm" className="flex-[3]" icon={<Check className="size-4" />} onClick={() => run(() => storesApi.approve(store.id), t('المحل اتفعّل'))}>
            {t('موافقة')}
          </Button>
          <Button size="sm" variant="outline" className="flex-[2] border-danger/50 text-danger hover:bg-danger/10" onClick={reject}>
            {t('رفض')}
          </Button>
        </>
      ) : store.status === 'Active' ? (
        <>
          <Switch
            checked={store.openSwitch}
            label={t('مفتوح للطلبات')}
            onChange={(open) => run(() => storesApi.setOpen(store.id, open), open ? t('المحل اتفتح') : t('المحل اتقفل'))}
          />
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink-2" title={switchLabel(store)}>
            {switchLabel(store)}
          </span>
          <QuickIconButton icon={Pencil} label={t('تعديل البيانات')} onClick={() => navigate(`/admin/stores/${store.id}/edit`)} />
          <QuickIconButton icon={Wallet} label={t('المحفظة')} onClick={() => navigate(`/admin/stores/${store.id}/wallet`)} />
          <Button size="sm" variant="outline" icon={<BookOpen className="size-3.5" />} onClick={() => navigate(`/admin/stores/${store.id}/menu`)}>
            {t('المنيو')}
          </Button>
        </>
      ) : (
        <>
          <Button
            size="sm"
            variant="secondary"
            className="flex-1"
            icon={<RotateCcw className="size-4" />}
            onClick={() => run(() => storesApi.approve(store.id), t('المحل اتفعّل تاني'))}
          >
            {t('إعادة التفعيل')}
          </Button>
          <QuickIconButton icon={Pencil} label={t('تعديل البيانات')} onClick={() => navigate(`/admin/stores/${store.id}/edit`)} />
          <Button size="sm" variant="outline" icon={<BookOpen className="size-3.5" />} onClick={() => navigate(`/admin/stores/${store.id}/menu`)}>
            {t('المنيو')}
          </Button>
        </>
      )}
    </div>
  );
}

/** Store details plus every admin action, as a bottom sheet. */
function StoreDetailsSheet({ store, open, onClose }: { store: Store; open: boolean; onClose: () => void }) {
  const refresh = useRefreshAdmin();
  const navigate = useNavigate();
  const meta = categoryOf(store);
  const status = storeStatus(store.status);
  const name = storeName(store);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [taxOpen, setTaxOpen] = useState(false);
  const ownedByMe = useAuth((a) => a.session?.userId === store.ownerId);

  const run = async (action: () => Promise<unknown>, success: string) => {
    onClose();
    if (await runAction(action, success)) refresh();
  };

  async function suspend() {
    if (!(await confirm(t('توقف "{name}"؟ هيتقفل ويختفي من الزباين.', { name }), t('إيقاف')))) return;
    await run(() => storesApi.suspend(store.id), t('المحل اتوقف'));
  }

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <>
      <StoreSettingsDialog store={store} open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <StoreHoursDialog store={store} open={hoursOpen} onClose={() => setHoursOpen(false)} />
      <StoreOwnerDialog store={store} currentEmail={ownedByMe ? null : (store.ownerEmail ?? null)} open={ownerOpen} onClose={() => setOwnerOpen(false)} />
      <StoreTaxDialog store={store} open={taxOpen} onClose={() => setTaxOpen(false)} />
      <Sheet open={open} onClose={onClose} wide>
        {/* Cover with the logo over its edge. */}
        <div
          className="-mx-5 -mt-4 relative h-32 overflow-hidden sm:h-36"
          style={{ background: `color-mix(in srgb, ${meta.color} 18%, var(--color-surface-alt))` }}
        >
          <div className="absolute inset-0 grid place-items-center" style={{ color: meta.color }}>
            <meta.Icon aria-hidden="true" className="size-12 opacity-50" />
          </div>
          <AppImage url={store.coverUrl ?? store.logoUrl} fallback={null} className="absolute inset-0" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
        </div>
        <div className="flex items-start gap-3.5 pt-2.5">
          <span className="relative z-10 -mt-10 shrink-0 rounded-[20px] bg-surface p-[3px] shadow-card ring-1 ring-line">
            <StoreAvatar category={store} logoUrl={store.logoUrl} size={68} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[20px] font-extrabold leading-tight text-ink">{name}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <StatusChip label={status.label} color={status.color} />
              {store.status === 'Active' && <OpenChip store={store} />}
              {store.status === 'Active' && store.openSwitch && !store.isOpen && <StatusChip label={t('برا المواعيد')} color="var(--color-warning)" />}
              {store.ratingsCount > 0 && <RatingBadge average={store.ratingAverage} count={store.ratingsCount} className="ms-1" />}
            </div>
          </div>
        </div>
        {store.description && <p className="mt-3 text-sm leading-relaxed text-ink-2">{store.description}</p>}

        {/* What the admin does most: approve, or open / close. */}
        {store.status === 'PendingApproval' && (
          <Button block className="mt-4" icon={<Check className="size-5" />} onClick={() => run(() => storesApi.approve(store.id), t('المحل اتفعّل'))}>
            {t('موافقة وتفعيل')}
          </Button>
        )}
        {store.status === 'Active' && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface-alt/50 px-3.5 py-3">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl"
              style={{
                background: `color-mix(in srgb, ${store.isOpen ? 'var(--color-success)' : 'var(--color-ink-3)'} 16%, transparent)`,
                color: store.isOpen ? 'var(--color-success)' : 'var(--color-ink-3)',
              }}
            >
              {store.openSwitch ? <LockOpen className="size-5" /> : <Lock className="size-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-ink">{switchLabel(store)}</span>
              <span className="block text-xs text-ink-2">
                {store.openSwitch && !store.isOpen
                  ? t('الزرار شغال بس المحل برا المواعيد')
                  : store.openSwitch
                    ? t('الزباين بيطلبوا منه دلوقتي')
                    : t('مش بياخد طلبات لحد ما يتفتح')}
              </span>
            </span>
            <Switch
              checked={store.openSwitch}
              label={t('مفتوح للطلبات')}
              onChange={(on) => run(() => storesApi.setOpen(store.id, on), on ? t('المحل اتفتح') : t('المحل اتقفل'))}
            />
          </div>
        )}

        {/* Shortcuts to the store's pages. */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          <QuickTile icon={BookOpen} label={t('المنيو')} onClick={() => go(`/admin/stores/${store.id}/menu`)} />
          <QuickTile icon={Wallet} label={t('المحفظة')} onClick={() => go(`/admin/stores/${store.id}/wallet`)} />
          <QuickTile icon={IdCard} label={t('الكاشير')} onClick={() => go(`/admin/stores/${store.id}/employees`)} />
          <QuickTile icon={Pencil} label={t('تعديل')} onClick={() => go(`/admin/stores/${store.id}/edit`)} />
        </div>

        <SectionTitle>{t('بيانات المحل')}</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <InfoTile icon={meta.Icon} label={t('القسم')} value={meta.label} />
          <InfoTile icon={Phone} label={t('التليفون')} value={store.phone} ltr href={telHref(store.phone)} />
          <InfoTile
            icon={Star}
            label={t('التقييم')}
            value={store.ratingsCount > 0 ? `${store.ratingAverage.toFixed(1)} (${store.ratingsCount})` : t('من غير تقييم')}
          />
          <InfoTile icon={ShoppingBag} label={t('أقل طلب')} value={store.minOrderAmount > 0 ? formatPrice(store.minOrderAmount) : t('مفيش حد أدنى')} />
          <InfoTile icon={Percent} label={t('العمولة')} value={`${store.commissionPercent ?? 0}%`} />
          <InfoTile icon={ReceiptText} label={t('الضريبة')} value={store.taxPercent ? `${store.taxPercent}%` : t('من غير ضريبة')} />
          <InfoTile icon={CalendarClock} label={t('المجدولة')} value={store.allowsScheduledOrders ? t('بياخد طلبات مجدولة') : t('مقفولة')} />
          <InfoTile
            icon={Clock}
            label={t('المواعيد')}
            value={formatStoreHours(store.opensAt, store.closesAt, store.secondOpensAt, store.secondClosesAt) ?? t('مفيش (الزرار بس)')}
            className="col-span-2"
          />
          <InfoTile
            icon={MapPin}
            label={t('العنوان')}
            value={store.address}
            href={mapHref(store.latitude, store.longitude)}
            linkLabel={t('افتح الخريطة')}
            className="col-span-2 sm:col-span-3"
          />
        </div>

        <SectionTitle>{t('الإعدادات')}</SectionTitle>
        <div className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line">
          <ActionRow
            icon={SlidersHorizontal}
            title={t('إعدادات المحل')}
            subtitle={t('العمولة والطلبات المجدولة')}
            onClick={() => {
              onClose();
              setSettingsOpen(true);
            }}
          />
          <ActionRow
            icon={ReceiptText}
            title={t('ضريبة المحل')}
            subtitle={store.taxPercent ? t('{p}% على المنتجات، الزبون بيدفعها', { p: store.taxPercent }) : t('من غير ضريبة')}
            onClick={() => {
              onClose();
              setTaxOpen(true);
            }}
          />
          <ActionRow
            icon={Clock}
            title={t('مواعيد الفتح والقفل')}
            subtitle={formatStoreHours(store.opensAt, store.closesAt, store.secondOpensAt, store.secondClosesAt) ?? t('مفيش مواعيد، الزرار بس اللي بيتحكم')}
            onClick={() => {
              onClose();
              setHoursOpen(true);
            }}
          />
          <ActionRow
            icon={UserRound}
            color={ownedByMe ? 'var(--color-warning)' : undefined}
            title={t('صاحب المحل')}
            subtitle={ownedByMe ? t('باسمك لسه. اربطه بإيميل وباسورد لصاحبه') : (store.ownerEmail ?? t('غيّر صاحب المحل'))}
            onClick={() => {
              onClose();
              setOwnerOpen(true);
            }}
          />
        </div>

        <div className="mt-5">
          {store.status === 'Suspended' ? (
            <Button block variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => run(() => storesApi.approve(store.id), t('المحل اتفعّل تاني'))}>
              {t('إعادة التفعيل')}
            </Button>
          ) : (
            <Button block variant="outline" className="border-danger/50 text-danger hover:bg-danger/10" icon={<Ban className="size-4" />} onClick={suspend}>
              {store.status === 'PendingApproval' ? t('رفض الطلب') : t('إيقاف المحل')}
            </Button>
          )}
        </div>
      </Sheet>
    </>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <p className="mb-2 mt-5 px-1 text-[12px] font-extrabold tracking-wide text-ink-3">{children}</p>;
}

/** A shortcut button: icon over a short label. */
function QuickTile({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-1 py-3 text-[12px] font-bold text-ink-2 transition-colors hover:border-brand/40 hover:bg-surface-alt hover:text-ink"
    >
      <span className="grid size-9 place-items-center rounded-xl text-brand-ink" style={{ background: 'color-mix(in srgb, var(--color-brand) 14%, transparent)' }}>
        <Icon className="size-[18px]" />
      </span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

/** One fact about the store: a small label over its value, optionally a link (call, map). */
function InfoTile({
  icon: Icon,
  label,
  value,
  ltr,
  href,
  linkLabel,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  ltr?: boolean;
  href?: string;
  /** Shown as a separate link beside the value (the value itself stays plain text). */
  linkLabel?: string;
  className?: string;
}) {
  return (
    <div className={clsx('min-w-0 rounded-2xl bg-surface-alt/60 px-3 py-2.5', className)}>
      <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-3">
        <Icon className="size-3.5" />
        {label}
      </span>
      <span className="mt-0.5 flex items-center gap-2">
        {href && !linkLabel ? (
          <a href={href} dir={ltr ? 'ltr' : undefined} className="truncate text-[14px] font-bold text-brand-ink hover:underline">
            {value}
          </a>
        ) : (
          <span dir={ltr ? 'ltr' : undefined} className="min-w-0 flex-1 truncate text-[14px] font-bold text-ink">
            {value}
          </span>
        )}
        {href && linkLabel && (
          <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-brand-ink hover:underline">
            <ExternalLink className="size-3.5" />
            {linkLabel}
          </a>
        )}
      </span>
    </div>
  );
}

/** A settings row inside the grouped card, with a chevron. */
function ActionRow({ icon: Icon, color, title, subtitle, onClick }: { icon: LucideIcon; color?: string; title: string; subtitle?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 bg-surface px-3.5 py-3 text-start transition-colors hover:bg-surface-alt">
      <Icon className="size-5 shrink-0" style={{ color: color ?? 'var(--color-ink-2)' }} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-bold" style={{ color: color ?? 'var(--color-ink)' }}>
          {title}
        </span>
        {subtitle && <span className="block truncate text-xs text-ink-2">{subtitle}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-3 rtl:-scale-x-100" />
    </button>
  );
}
