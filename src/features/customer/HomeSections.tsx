import clsx from 'clsx';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  MapPin,
  Navigation,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { useQuery } from '@tanstack/react-query';

import { api } from '@/api/client';
import { useDeliveryLocation } from '@/api/queries';
import { formatPrice, storeStatusLabel } from '@/lib/format';
import type { HomeOffer } from '@/lib/home-content';
import { t } from '@/lib/i18n';
import { AppImage, Button, Chip, Sheet, Switch } from '@/components/ui';
import { localized } from '@/lib/localized';
import { SHARM_AREAS, categoryLook, categoryOf } from '@/lib/meta';
import { useBrowse } from '@/store/ui';
import { flattenCategories, mainCategoryOf } from '@/lib/categories';
import type { NearbyStore, StoreCategory } from '@/types';

import { isRtl, useOpenCustomOrder } from './Showcase';
import { Cover, StoreCard, StoreDiscountBadge } from './StoreBits';

// ---------- Building blocks ----------

export function SectionTitle({ icon: Icon, children, className }: { icon: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <h2 className={clsx('section-title', className)}>
      <span className="section-title-icon">
        <Icon className="size-4" />
      </span>
      {children}
    </h2>
  );
}

/** A section's heading: its icon and title, an optional muted count beside it, and a "see all" link at the end. */
export function SectionHead({
  title,
  icon,
  count,
  action,
  onAction,
  to,
}: {
  title: string;
  icon: LucideIcon;
  count?: string;
  action?: string;
  onAction?: () => void;
  to?: string;
}) {
  const arrow = <ArrowLeft className="size-3.5 ltr:-scale-x-100" />;
  const link = action ? (
    to ? (
      <Link to={to} className="section-link">
        {action}
        {arrow}
      </Link>
    ) : (
      <button type="button" onClick={onAction} className="section-link">
        {action}
        {arrow}
      </button>
    )
  ) : null;
  return (
    <div className="mb-3.5 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-baseline gap-2">
        <SectionTitle icon={icon} className="min-w-0">
          <span className="truncate">{title}</span>
        </SectionTitle>
        {count && <span className="shrink-0 text-[13px] font-semibold text-ink-3">{count}</span>}
      </div>
      {link}
    </div>
  );
}

/** "التوصيل لـ" over the delivery place (opens the delivery picker), the two-tone title, then search + filter. */
export function HomeHeader({ categories }: { categories: StoreCategory[] }) {
  const { location } = useDeliveryLocation();
  const { categoryId, openOnly, setPickerOpen } = useBrowse();
  const navigate = useNavigate();
  const [filterOpen, setFilterOpen] = useState(false);
  const place = !location ? '...' : location.address ? `${t(location.title)} • ${location.address.addressLine}` : t(location.title);
  const filtered = openOnly || categoryId !== null;

  return (
    <section className="container-site pt-3">
      {/* The wine card, like the dashboards': where we deliver, the headline, the search. */}
      <div className="hero-wine rounded-[30px] p-5 md:p-7">
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        aria-label={t('تغيير مكان التوصيل')}
        className="hero-tile flex max-w-full items-center gap-1.5 rounded-full py-1.5 ps-3 pe-2 text-start transition-colors hover:bg-white/20"
      >
        <MapPin className="size-4 shrink-0" />
        <span className="shrink-0 text-xs font-semibold text-white/75">{t('التوصيل لـ')}</span>
        <span className="truncate text-sm font-extrabold">{place}</span>
        <ChevronDown className="size-4 shrink-0 text-white/80" />
      </button>

      <h2 className="mt-4 text-[30px] leading-[1.2] tracking-tight md:text-[40px]">
        <span className="font-medium text-white/75">{t('اطلب')} </span>
        <span className="font-black">{t('اللي نفسك فيه')}</span>
      </h2>

      <div className="mt-5 flex max-w-3xl items-center gap-2.5">
        {/* Opens the search page: products and stores from every store, like the apps. */}
        <button
          type="button"
          role="search"
          onClick={() => navigate('/search')}
          className="flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-[26px] bg-white ps-4 pe-2 text-start shadow-[0_6px_18px_rgb(40_8_16/0.25)] transition-transform hover:scale-[1.01]"
        >
          <Search className="size-5 shrink-0 text-[#6b5257]" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#6b5257]">{t('دوّر على أكلة أو صنف أو مطعم')}</span>
        </button>
        <button
          type="button"
          title={t('فلترة')}
          aria-label={t('فلترة')}
          onClick={() => setFilterOpen(true)}
          className="hero-tile relative grid size-[52px] shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/25 active:scale-95"
        >
          <SlidersHorizontal className="size-6" />
          {filtered && <span className="absolute top-0.5 end-0.5 size-2.5 rounded-full bg-accent ring-2 ring-bg" />}
        </button>
      </div>
      </div>

      <FilterSheet open={filterOpen} onClose={() => setFilterOpen(false)} categories={categories} />
    </section>
  );
}

function FilterSheet({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: StoreCategory[] }) {
  const { categoryId, openOnly, setCategoryId, setOpenOnly } = useBrowse();
  return (
    <Sheet open={open} onClose={onClose} title={t('فلترة')}>
      <p className="mb-2 font-bold text-ink-2">{t('القسم')}</p>
      <div className="flex flex-wrap gap-2">
        <Chip selected={categoryId === null} onClick={() => setCategoryId(null)}>
          {t('الكل')}
        </Chip>
        {flattenCategories(categories).map((c) => {
          const look = categoryLook(c.icon);
          const on = categoryId === c.id;
          const parent = c.parentId ? categories.find((m) => m.id === c.parentId) : undefined;
          const name = localized(c.name, c.nameEn, c.nameRu, c.nameTr, c.nameIt);
          return (
            <Chip key={c.id} selected={on} onClick={() => setCategoryId(c.id)} icon={<look.Icon className="size-4" style={{ color: on ? '#fff' : look.color }} />}>
              {parent ? `${localized(parent.name, parent.nameEn, parent.nameRu, parent.nameTr, parent.nameIt)} › ${name}` : name}
            </Chip>
          );
        })}
      </div>
      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 py-2">
        <span className="font-bold text-ink">{t('المفتوح دلوقتي بس')}</span>
        <Switch checked={openOnly} onChange={setOpenOnly} label={t('المفتوح دلوقتي بس')} />
      </label>
      <Button block className="mt-3" onClick={onClose}>
        {t('تمام')}
      </Button>
    </Sheet>
  );
}

/** Store categories on the arc: "الكل" then the admin's categories; the centered one filters the list. */
export function CategoryArc({ categories }: { categories: StoreCategory[] }) {
  const categoryId = useBrowse((s) => s.categoryId);
  const setCategoryId = useBrowse((s) => s.setCategoryId);
  const selectedMain = mainCategoryOf(categories, categoryId)?.id ?? null;
  return (
    <section className="container-site mt-6" aria-label={t('الأقسام')}>
      {/* Like the apps: every category as a photo tile in one row (scrolls on narrow screens). */}
      <div className="no-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3 pb-2 pt-1 md:mx-0 md:flex-wrap md:justify-center md:gap-3.5 md:px-0">
        <CategoryTile label={t('الكل')} selected={selectedMain === null} onClick={() => setCategoryId(null)} icon={UtensilsCrossed} color="var(--color-brand-ink)" />
        {categories.map((c) => {
          const look = categoryLook(c.icon);
          return (
            <CategoryTile
              key={c.id}
              label={localized(c.name, c.nameEn, c.nameRu, c.nameTr, c.nameIt)}
              imageUrl={c.imageUrl}
              icon={look.Icon}
              color={look.color}
              selected={selectedMain === c.id}
              onClick={() => setCategoryId(selectedMain === c.id ? null : c.id)}
            />
          );
        })}
      </div>
    </section>
  );
}

function CategoryTile({
  label,
  imageUrl,
  icon: Icon,
  color,
  selected,
  onClick,
}: {
  label: string;
  imageUrl?: string | null;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className="group flex w-[84px] shrink-0 flex-col items-center gap-2 md:w-[96px]">
      <span
        className={clsx(
          'relative grid size-[76px] place-items-center overflow-hidden rounded-[24px] border bg-surface shadow-card transition-all group-hover:-translate-y-0.5 group-hover:shadow-card-hover md:size-[88px]',
          selected ? 'border-accent ring-2 ring-accent' : 'border-line',
        )}
      >
        {imageUrl ? (
          <AppImage url={imageUrl} alt={label} fallback={<Icon className="size-8" style={{ color }} />} className="absolute inset-0" />
        ) : (
          <Icon className="size-8" style={{ color }} />
        )}
      </span>
      <span className={clsx('max-w-full truncate text-[12.5px]', selected ? 'font-extrabold text-ink' : 'font-semibold text-ink-2')}>{label}</span>
    </button>
  );
}

/**
 * The chosen main category's sub-categories (مطاعم ← بيتزا، شرقي، غربي) as chips under the arc: "الكل" for the
 * whole main category, or one of them. Nothing when the main category has none.
 */
export function SubCategoryChips({ categories }: { categories: StoreCategory[] }) {
  const categoryId = useBrowse((s) => s.categoryId);
  const setCategoryId = useBrowse((s) => s.setCategoryId);
  const main = mainCategoryOf(categories, categoryId);
  const subs = main?.subCategories ?? [];
  if (!main || subs.length === 0) return null;
  const mainLook = categoryLook(main.icon);
  return (
    <section className="container-site mt-3">
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        <Chip selected={categoryId === main.id} onClick={() => setCategoryId(main.id)} icon={<mainLook.Icon className="size-4" style={{ color: categoryId === main.id ? '#fff' : mainLook.color }} />}>
          {t('الكل')}
        </Chip>
        {subs.map((s) => {
          const look = categoryLook(s.icon);
          const on = categoryId === s.id;
          return (
            <Chip key={s.id} selected={on} onClick={() => setCategoryId(on ? main.id : s.id)} icon={<look.Icon className="size-4" style={{ color: on ? '#fff' : look.color }} />}>
              {localized(s.name, s.nameEn, s.nameRu, s.nameTr, s.nameIt)}
            </Chip>
          );
        })}
      </div>
    </section>
  );
}

/** Arrow buttons shown on hover (pointer devices) at both ends of a slider. */
function SliderArrows({ onPrev, onNext }: { onPrev: () => void; onNext: () => void }) {
  const base =
    'absolute top-1/2 z-[2] hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1d1b1b] shadow-[0_4px_14px_rgb(0_0_0/0.2)] opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:grid';
  return (
    <>
      <button type="button" aria-label={t('السابق')} onClick={onPrev} className={clsx(base, 'start-3.5')}>
        <ChevronLeft className="size-5 rtl:-scale-x-100" />
      </button>
      <button type="button" aria-label={t('التالي')} onClick={onNext} className={clsx(base, 'end-3.5')}>
        <ChevronRight className="size-5 rtl:-scale-x-100" />
      </button>
    </>
  );
}

/** Tracks which slide is in view in an RTL snap scroller. */
function useSlider(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      const first = el.firstElementChild as HTMLElement | null;
      if (!first) return;
      const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0');
      setIndex(Math.min(count - 1, Math.max(0, Math.round(Math.abs(el.scrollLeft) / step))));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [count]);

  const by = (dir: 1 | -1) => {
    const el = ref.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0');
    // RTL: the next slide is to the left, so scrollLeft decreases; LTR the other way.
    el.scrollBy({ left: (isRtl() ? -dir : dir) * step, behavior: 'smooth' });
  };

  return { ref, index, next: () => by(1), prev: () => by(-1) };
}

// ---------- Picture slider ----------

/** One wide picture of a slider; without `onOpen` it is not a button. */
export interface Slide {
  id: number;
  title: string;
  imageUrl: string | null;
  onOpen?: () => void;
}

/**
 * Wide pictures side by side: one at a time on phones, two from tablets. They move on by themselves every
 * 5 seconds (paused under the mouse) and start again after the last. A single picture stays a readable size
 * instead of stretching over the page.
 */
export function PictureSlider({ slides, label }: { slides: Slide[]; label: string }) {
  const slider = useSlider(slides.length);
  const [paused, setPaused] = useState(false);
  const many = slides.length > 1;

  useEffect(() => {
    if (!many || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      const el = slider.ref.current;
      if (!el) return;
      // At the end (two pictures show at once on wide screens, so the last index is never reached there): back to the first.
      if (Math.abs(el.scrollLeft) + el.clientWidth >= el.scrollWidth - 4) el.scrollTo({ left: 0, behavior: 'smooth' });
      else slider.next();
    }, 5000);
    return () => window.clearInterval(id);
  }, [many, paused, slider]);

  if (slides.length === 0) return null;
  return (
    <div role="group" aria-label={label} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className={clsx(!many && 'md:max-w-[640px]')}>
      <div className="group relative -mx-3 sm:mx-0">
        <div ref={slider.ref} className="slider-track gap-3 px-[5%] scroll-px-[5%] sm:px-0 sm:scroll-px-0">
          {slides.map((b) => (
            <button
              key={b.id}
              type="button"
              disabled={!b.onOpen}
              onClick={b.onOpen}
              aria-label={b.title}
              className={clsx(
                'relative aspect-[2.1/1] snap-start overflow-hidden rounded-[22px] border border-line bg-surface-alt shadow-card disabled:cursor-default',
                many ? 'flex-[0_0_90%] md:flex-[0_0_calc(50%-0.375rem)]' : 'flex-[0_0_90%] sm:flex-[0_0_100%]',
              )}
            >
              <AppImage url={b.imageUrl} alt={b.title} fallback={null} className="absolute inset-0" />
            </button>
          ))}
        </div>
        {many && <SliderArrows onPrev={slider.prev} onNext={slider.next} />}
      </div>
      {many && (
        <div className="mt-2.5 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
          {slides.map((b, i) => (
            <span key={b.id} className={clsx('h-1.5 rounded-full transition-all', i === slider.index ? 'w-[18px] bg-brand-ink' : 'w-1.5 bg-surface-high')} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Ad banners ----------

/** A paid banner the admin placed at the top of the home (GET /api/banners). */
interface HomeBanner {
  id: number;
  title: string;
  imageUrl: string;
  offerId: number | null;
  storeId: number | null;
  linkUrl: string | null;
}

/** The stores' paid ads at the top of the home, in the admin's order, opening the banner's offer, store or link. Hidden when there are none. */
export function AdBanners() {
  const banners = useQuery({ queryKey: ['banners'], queryFn: () => api.get<HomeBanner[]>('/api/banners'), staleTime: 60_000 }).data ?? [];
  const navigate = useNavigate();
  if (banners.length === 0) return null;

  const open = (b: HomeBanner) => {
    void api.post(`/api/banners/${b.id}/click`).catch(() => undefined);
    if (b.offerId) navigate(`/offers/${b.offerId}`);
    else if (b.storeId) navigate(`/store/${b.storeId}`);
    else if (b.linkUrl) window.open(b.linkUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="container-site mt-4">
      <PictureSlider
        label={t('إعلانات')}
        slides={banners.map((b) => ({ id: b.id, title: b.title, imageUrl: b.imageUrl, onOpen: b.offerId || b.storeId || b.linkUrl ? () => open(b) : undefined }))}
      />
    </section>
  );
}

// ---------- Promo cards ----------

/** "أحدث العروض": what the app offers besides the stores, a compact card each (its icon, a line over the title, a line under it). */
export function OffersCarousel({ offers, categories }: { offers: HomeOffer[]; categories: StoreCategory[] }) {
  const setCategoryId = useBrowse((s) => s.setCategoryId);
  const openCustomOrder = useOpenCustomOrder();
  // An offer points at a category by its icon; if that category is gone it shows everything.
  const categoryFor = (icon: string | null) => (icon === null ? null : (categories.find((c) => c.icon === icon)?.id ?? null));
  return (
    <section className="container-site mt-10">
      <SectionHead title={t('أحدث العروض')} icon={Flame} />
      {/* Three across where there is room; two rows before that, the first card over both columns. */}
      <div className="grid gap-3 sm:grid-cols-2 sm:[&>*:first-child]:col-span-2 xl:grid-cols-3 xl:[&>*:first-child]:col-span-1">
        {offers.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => (o.kind === 'custom-order' ? openCustomOrder() : setCategoryId(categoryFor(o.categoryIcon)))}
            className="card lift group flex min-w-0 items-center gap-3.5 rounded-[24px] p-4 text-start md:p-5"
          >
            <span
              className="relative grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-2xl md:size-14"
              style={{ background: `color-mix(in srgb, ${o.color} 16%, transparent)`, color: o.color }}
            >
              {o.image ? <img src={o.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <o.icon className="size-6 md:size-7" strokeWidth={1.9} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11.5px] font-bold leading-snug text-ink-3">{t(o.subtitle)}</span>
              <span className="mt-0.5 block text-[15.5px] font-extrabold leading-snug text-ink md:text-[17px]">{t(o.title)}</span>
              {(o.line || o.highlight) && (
                <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">
                  {o.line && t(o.line)}
                  {o.highlight && (
                    <span className="font-extrabold" style={{ color: o.color }}>
                      {t(o.highlight)}
                    </span>
                  )}
                </span>
              )}
              {o.endsAt && <span className="mt-1.5 inline-block rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning">{t('ينتهي {date}', { date: o.endsAt })}</span>}
            </span>
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-ink-2 transition-colors group-hover:border-transparent group-hover:bg-brand group-hover:text-white">
              <ArrowLeft className="size-4 ltr:-scale-x-100" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ---------- Open now ----------

/** "مفتوح دلوقتي": the open stores in a row, then the closed ones marked closed instead of disappearing. */
export function OpenNowCarousel({ stores, onAll }: { stores: NearbyStore[]; onAll: () => void }) {
  const open = stores.filter((s) => s.isOpen);
  const list = [...open, ...stores.filter((s) => !s.isOpen)];
  if (list.length === 0) return null;
  return (
    <section className="container-site mt-10">
      <SectionHead title={t('مفتوح دلوقتي')} icon={Clock} count={t('{n} محل', { n: open.length })} action={t('شوف الكل')} onAction={onAll} />
      <div className="card-row">
        {list.map((s) => (
          <div key={s.id} className="w-[210px] sm:w-[232px]">
            <StoreCard store={s} />
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Nearest stores ----------

export function PlaceTile({ store }: { store: NearbyStore }) {
  const meta = categoryOf(store);
  return (
    <Link
      to={`/store/${store.id}`}
      className="tile-scrim group/tile relative block aspect-[16/10] overflow-hidden rounded-[22px] border border-line bg-black/20 text-white shadow-card"
    >
      <div className={clsx('absolute inset-0 transition-transform duration-300 group-hover/tile:scale-[1.04]', !store.isOpen && 'opacity-50 grayscale-[0.4]')}>
        <Cover category={store} logoUrl={store.coverUrl ?? store.logoUrl} />
      </div>
      <span
        className={clsx(
          'absolute top-2.5 start-2.5 z-[1] inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold backdrop-blur-sm',
          store.isOpen ? 'bg-black/55 text-white' : 'bg-black/70 text-white/85',
        )}
      >
        <span className={clsx('size-1.5 shrink-0 rounded-full', store.isOpen ? 'bg-success' : 'bg-white/50')} />
        {store.isOpen ? (store.minOrderAmount > 0 ? t('أقل طلب {p}', { p: formatPrice(store.minOrderAmount) }) : t('مفتوح')) : storeStatusLabel(store)}
      </span>
      <StoreDiscountBadge store={store} className="absolute top-2.5 end-2.5 z-[1] !px-2 !py-0.5 !text-[11px]" />
      <span className="absolute inset-x-3.5 bottom-2.5 z-[1]">
        <span className="block truncate text-[16px] font-extrabold [text-shadow:0_1px_4px_rgb(0_0_0/0.5)]">
          {localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt)}
        </span>
        <span className="flex items-center gap-1 text-[12px] font-semibold text-white/85">
          <meta.Icon className="size-3.5 shrink-0" />
          <span className="truncate">{meta.label}</span>
          {store.distanceKm !== null && (
            <>
              <Navigation className="ms-1.5 size-3 shrink-0" />
              <span className="shrink-0">{t('{n} كم', { n: store.distanceKm.toFixed(1) })}</span>
            </>
          )}
        </span>
      </span>
    </Link>
  );
}

export function NearestPanel({ stores, onAll }: { stores: NearbyStore[]; onAll: () => void }) {
  if (stores.length === 0) return null;
  return (
    <section className="container-site mt-10">
      <SectionHead title={t('الأقرب ليك')} icon={Navigation} action={t('عرض الكل')} onAction={onAll} />
      <div className="card-row">
        {stores.map((s) => (
          <div key={s.id} className="w-[240px] sm:w-[272px]">
            <PlaceTile store={s} />
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Areas ----------

export function AreaGrid({ currentTitle }: { currentTitle: string | undefined }) {
  const selection = useBrowse((s) => s.selection);
  const setSelection = useBrowse((s) => s.setSelection);
  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  return (
    <section className="container-site mt-10">
      <SectionTitle icon={MapPin} className="mb-3.5">
        {t('مناطق تانية')}
      </SectionTitle>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {SHARM_AREAS.map((area) => {
          const selected = selection?.kind === 'area' ? selection.name === area.name : currentTitle === area.name;
          return (
            <button
              key={area.name}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setSelection({ kind: 'area', name: area.name });
                scrollTop();
              }}
              className={clsx(
                'group/city flex items-center gap-3 rounded-2xl border bg-surface p-3 text-start transition-colors',
                selected ? 'border-brand ring-1 ring-brand' : 'border-line hover:bg-surface-alt',
              )}
            >
              <span
                className={clsx(
                  'grid size-10 shrink-0 place-items-center rounded-xl transition-colors',
                  selected ? 'bg-brand text-white' : 'bg-brand/12 text-brand-ink group-hover/city:bg-brand group-hover/city:text-white',
                )}
              >
                {selected ? <Check className="size-5" strokeWidth={2.6} /> : <MapPin className="size-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-extrabold text-ink">{t(area.name)}</span>
                <span className="block truncate text-xs text-ink-3">{selected ? t('مختارة') : t('شرم الشيخ')}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

