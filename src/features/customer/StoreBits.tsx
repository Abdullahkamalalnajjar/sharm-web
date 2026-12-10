import clsx from 'clsx';
import { MapPin, Navigation, Plus, Tag } from 'lucide-react';
import { Link } from 'react-router';

import { AppImage, Price, StatusChip } from '@/components/ui';
import { storeStatusLabel } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { SHARM_AREAS, categoryOf } from '@/lib/meta';
import { RatingBadge } from '@/features/ratings/Ratings';
import type { CategoryRef, NearbyStore, Store } from '@/types';


/** Store cover filling its (relative) parent: the photo when there is one, else a soft tint of the category color with its icon in a tile. */
export function Cover({
  category,
  logoUrl,
  className,
  iconSize = 40,
  name,
}: {
  category: CategoryRef;
  logoUrl: string | null;
  className?: string;
  iconSize?: number;
  /** With a name, a photo-less store shows its first letter (with the category icon) instead of the icon alone. */
  name?: string;
}) {
  const initial = name?.trim().charAt(0).toUpperCase();
  const meta = categoryOf(category);
  return (
    <div className={clsx('absolute inset-0 overflow-hidden bg-surface-alt', className)}>
      <div
        className="absolute inset-0 grid place-items-center"
        style={{
          background: `radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, ${meta.color} 20%, transparent), transparent 70%), var(--color-surface-alt)`,
        }}
      >
        {initial ? (
          <span
            className="relative grid place-items-center rounded-full font-black leading-none"
            style={{
              width: iconSize * 2,
              height: iconSize * 2,
              fontSize: iconSize * 0.95,
              color: meta.color,
              background: `color-mix(in srgb, ${meta.color} 14%, transparent)`,
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${meta.color} 30%, transparent)`,
            }}
          >
            {initial}
            <span
              className="absolute -bottom-1 -end-1 grid place-items-center rounded-full bg-surface"
              style={{ width: iconSize * 0.8, height: iconSize * 0.8, boxShadow: `0 0 0 1px color-mix(in srgb, ${meta.color} 30%, transparent)` }}
            >
              <meta.Icon style={{ width: iconSize * 0.45, height: iconSize * 0.45, color: meta.color }} />
            </span>
          </span>
        ) : (
          <span
            className="grid place-items-center rounded-2xl"
            style={{ width: iconSize * 1.7, height: iconSize * 1.7, background: `color-mix(in srgb, ${meta.color} 14%, transparent)` }}
          >
            <meta.Icon style={{ width: iconSize, height: iconSize, color: meta.color, opacity: 0.9 }} strokeWidth={1.75} />
          </span>
        )}
      </div>
      <AppImage url={logoUrl} fallback={null} className="absolute inset-0" />
    </div>
  );
}

/** Store avatar tinted with the category's fixed color. */
export function StoreAvatar({ category, logoUrl, size = 56 }: { category: CategoryRef; logoUrl: string | null; size?: number }) {
  const meta = categoryOf(category);
  return (
    <div
      className="relative shrink-0 overflow-hidden grid place-items-center"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: `color-mix(in srgb, ${meta.color} 18%, transparent)`,
        color: meta.color,
      }}
    >
      <meta.Icon style={{ width: size * 0.48, height: size * 0.48 }} />
      <AppImage url={logoUrl} fallback={null} className="absolute inset-0" />
    </div>
  );
}

export function TypeTag({ category }: { category: CategoryRef }) {
  const meta = categoryOf(category);
  return (
    <span className="pill bg-surface-alt text-ink text-[11.5px]">
      <meta.Icon className="size-3.5" style={{ color: meta.color }} />
      {meta.label}
    </span>
  );
}

export function RedCircle({ size = 42, icon: Icon = ArrowOut }: { size?: number; icon?: React.ComponentType<React.SVGProps<SVGSVGElement>> }) {
  return (
    <span className="grid place-items-center rounded-full bg-brand text-white shadow-brand shrink-0" style={{ width: size, height: size }}>
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}

/** Portrait card in the "open now" carousel: name and minimum order over the cover. A closed store is dimmed and marked closed. */
export function OpenStoreCard({ store }: { store: NearbyStore }) {
  return (
    <Link
      to={`/store/${store.id}`}
      className="relative block w-[166px] h-[210px] shrink-0 overflow-hidden rounded-card border border-line bg-surface hover:border-surface-high snap-start"
    >
      <Cover category={store} logoUrl={store.coverUrl ?? store.logoUrl} className={clsx(!store.isOpen && 'opacity-45')} />
      <div className="absolute inset-0 scrim" />
      <div className="absolute inset-0 p-3 flex flex-col">
        <h3 className="font-extrabold text-white text-[15px] truncate">{localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt)}</h3>
        <StoreDiscountBadge store={store} className="mt-1 !text-[11px]" />
        {store.minOrderAmount > 0 ? (
          <Price value={store.minOrderAmount} prefix={tIn('price', 'من')} className="text-[12.5px] !text-highlight" />
        ) : (
          <span className="text-xs text-white/85">{localized(store.categoryName, store.categoryNameEn, store.categoryNameRu, store.categoryNameTr, store.categoryNameIt)}</span>
        )}
        <span className="flex-1" />
        <div className="flex items-center gap-1 text-white text-xs font-semibold">
          <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
            <RatingBadge average={store.ratingAverage} count={store.ratingsCount} onDark className="me-1.5 shrink-0" />
            {(store.distanceKm !== null || store.address?.trim()) && (
              <>
                <Navigation className="size-3.5 shrink-0 text-brand-light" />
                <span className="truncate">
                  {[store.distanceKm !== null ? t('{n} كم', { n: store.distanceKm.toFixed(1) }) : null, store.address?.trim() || null].filter(Boolean).join(' • ')}
                </span>
              </>
            )}
          </span>
          {store.isOpen ? <RedCircle size={34} icon={ArrowOut} /> : <StoreStatusChip store={store} onDark />}
        </div>
      </div>
    </Link>
  );
}

/** "15% off the whole menu" or "Up to 15% off", when the store's menu has discounts. */
export function StoreDiscountBadge({ store, className }: { store: NearbyStore; className?: string }) {
  const percent = store.maxDiscountPercent ?? 0;
  if (percent <= 0) return null;
  const p = Number.isInteger(percent) ? String(percent) : percent.toFixed(1);
  return (
    <span
      className={clsx(
        'inline-flex w-fit items-center gap-1 rounded-full bg-[#FFF1E3] px-2.5 py-1 text-[12px] font-extrabold text-[#C2560E] shadow-[0_2px_6px_rgb(0_0_0/0.15)]',
        className,
      )}
    >
      <Tag className="size-3.5 text-[#E8741C]" />
      {store.discountOnWholeMenu ? t('خصم {p}% على كل المنيو', { p }) : t('خصم لحد {p}%', { p })}
    </span>
  );
}

/** "مفتوح" in green; closed states ("مقفول", "بيفتح 10:00 ص", ...) muted. */
export function StoreStatusChip({ store, onDark, className }: { store: NearbyStore | Store; onDark?: boolean; className?: string }) {
  return (
    <StatusChip
      label={storeStatusLabel(store)}
      color={store.isOpen ? 'var(--color-success)' : 'var(--color-ink-3)'}
      className={clsx('shrink-0 whitespace-nowrap', onDark && '!text-white bg-black/55', className)}
    />
  );
}

function ArrowOut(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100" {...props}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

/** Grid card of the store list: a wide cover with the open state, then the name, rating, category, distance and minimum order. */
export function StoreCard({ store }: { store: NearbyStore }) {
  const name = localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt);
  const category = localized(store.categoryName, store.categoryNameEn, store.categoryNameRu, store.categoryNameTr, store.categoryNameIt);
  return (
    <Link
      to={`/store/${store.id}`}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-[18px] border border-line bg-surface shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-brand"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <Cover
          category={store}
          logoUrl={store.coverUrl ?? store.logoUrl}
          name={name}
          iconSize={30}
          className={clsx('transition-transform duration-300 group-hover:scale-[1.04]', !store.isOpen && 'opacity-55 grayscale-[50%]')}
        />
        <span
          className={clsx(
            'absolute top-2 start-2 z-[1] inline-flex max-w-[85%] items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[11px] font-bold backdrop-blur-sm',
            store.isOpen ? 'bg-black/55 text-white' : 'bg-black/70 text-white/85',
          )}
        >
          <span className={clsx('size-1.5 shrink-0 rounded-full', store.isOpen ? 'bg-success' : 'bg-white/50')} />
          {storeStatusLabel(store)}
        </span>
        <StoreDiscountBadge store={store} className="absolute bottom-2 start-2 z-[1] !px-2 !py-0.5 !text-[11px]" />
      </div>
      <div className="flex flex-1 flex-col gap-0.5 px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate text-[15px] font-extrabold text-ink">{name}</h3>
          {store.ratingsCount > 0 && <RatingBadge average={store.ratingAverage} count={store.ratingsCount} className="shrink-0" />}
        </div>
        <p className="truncate text-[12.5px] text-ink-3">
          {/* Its area (the address) shows for guests too, before or without a location. */}
          {[category, store.address?.trim() || null, store.distanceKm !== null ? t('{n} كم', { n: store.distanceKm.toFixed(1) }) : null].filter(Boolean).join(' • ')}
        </p>
        {store.minOrderAmount > 0 && <Price value={store.minOrderAmount} prefix={tIn('price', 'من')} className="mt-1 text-[12.5px]" />}
      </div>
    </Link>
  );
}

export const areaIcon = MapPin;
export const areas = SHARM_AREAS;
export const plusIcon = Plus;

/** Open now, or closed but taking orders for later. */
export const canTakeOrders = (store: Store) => store.canAcceptOrders || (store.status === 'Active' && store.allowsScheduledOrders);
