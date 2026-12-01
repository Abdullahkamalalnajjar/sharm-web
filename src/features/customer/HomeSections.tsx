import clsx from 'clsx';
import {
  ArrowLeft,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Gift,
  MapPin,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { useQuery } from '@tanstack/react-query';

import { api } from '@/api/client';
import { useDeliveryLocation, useOffers } from '@/api/queries';
import { AutoSwipeOffers } from './OfferCards';
import { formatPrice, storeStatusLabel } from '@/lib/format';
import type { HomeOffer } from '@/lib/home-content';
import { t } from '@/lib/i18n';
import { AppImage, Button, Chip, CountPill, Sheet, Switch } from '@/components/ui';
import { localized } from '@/lib/localized';
import { SHARM_AREAS, categoryLook, categoryOf } from '@/lib/meta';
import { useBrowse } from '@/store/ui';
import { flattenCategories, mainCategoryOf } from '@/lib/categories';
import type { NearbyStore, StoreCategory } from '@/types';

import { isRtl, useOpenCustomOrder } from './Showcase';
import { Cover, OpenStoreCard, StoreDiscountBadge } from './StoreBits';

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

export function SectionHead({ title, icon, action, onAction, to }: { title: string; icon: LucideIcon; action?: string; onAction?: () => void; to?: string }) {
  const link = action ? (
    to ? (
      <Link to={to} className="section-link">
        {action}
        <ArrowLeft className="size-3.5 rtl:-scale-x-100" />
      </Link>
    ) : (
      <button type="button" onClick={onAction} className="section-link">
        {action}
        <ArrowLeft className="size-3.5 rtl:-scale-x-100" />
      </button>
    )
  ) : null;
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <SectionTitle icon={icon} className="min-w-0">
        {title}
      </SectionTitle>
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
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        aria-label={t('تغيير مكان التوصيل')}
        className="flex max-w-full flex-col items-start rounded-xl px-0.5 py-1 text-start hover:bg-surface/60"
      >
        <span className="text-[12.5px] text-ink-3">{t('التوصيل لـ')}</span>
        <span className="mt-0.5 flex min-w-0 max-w-full items-center gap-1">
          <MapPin className="size-[18px] shrink-0 text-brand-ink" />
          <span className="truncate text-base font-extrabold text-ink">{place}</span>
          <ChevronDown className="size-5 shrink-0 text-ink-2" />
        </span>
      </button>

      <h2 className="mt-4 text-[30px] leading-[1.2] md:text-[36px]">
        <span className="font-medium text-ink-3">{t('اطلب')} </span>
        <span className="font-black text-ink">{t('اللي نفسك فيه')}</span>
      </h2>

      <div className="mt-4 flex items-center gap-2.5">
        {/* Opens the search page: products and stores from every store, like the apps. */}
        <button
          type="button"
          role="search"
          onClick={() => navigate('/search')}
          className="flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-[26px] border border-line bg-surface ps-4 pe-2 text-start hover:border-brand"
        >
          <Search className="size-5 shrink-0 text-ink-2" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-3">{t('دوّر على أكلة أو صنف أو مطعم')}</span>
        </button>
        <button
          type="button"
          title={t('فلترة')}
          aria-label={t('فلترة')}
          onClick={() => setFilterOpen(true)}
          className="relative grid size-[52px] shrink-0 place-items-center rounded-full bg-brand text-white shadow-brand transition-colors hover:bg-brand-light active:scale-95"
        >
          <SlidersHorizontal className="size-6" />
          {filtered && <span className="absolute top-0.5 end-0.5 size-2.5 rounded-full bg-accent ring-2 ring-bg" />}
        </button>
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
    <section className="container-site mt-5" aria-label={t('الأقسام')}>
      {/* Like the apps: every category as a photo tile in one row (scrolls on narrow screens). */}
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:justify-center md:px-0">
        <CategoryTile label={t('الكل')} selected={selectedMain === null} onClick={() => setCategoryId(null)} icon={UtensilsCrossed} color="var(--color-brand)" />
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
    <button type="button" onClick={onClick} aria-pressed={selected} className="group flex w-[92px] shrink-0 flex-col items-center gap-1.5 md:w-[104px]">
      <span
        className={clsx(
          'relative grid size-[84px] place-items-center overflow-hidden rounded-[22px] border-[3px] bg-brand-dark shadow-[0_4px_12px_rgb(0_0_0/0.18)] transition-transform group-hover:-translate-y-0.5 md:size-[96px]',
          selected ? 'border-accent ring-2 ring-accent/40' : 'border-brand',
        )}
      >
        {imageUrl ? (
          <AppImage url={imageUrl} alt={label} fallback={<Icon className="size-9" style={{ color }} />} className="absolute inset-0" />
        ) : (
          <Icon className="size-9 text-white" />
        )}
      </span>
      <span className={clsx('max-w-full truncate text-[13px]', selected ? 'font-extrabold text-brand-ink' : 'font-semibold text-ink')}>{label}</span>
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

/**
 * The stores' paid ads at the top of the home, in the admin's order: wide pictures that move on by
 * themselves (paused under the mouse), opening the banner's offer, store or link. Hidden when there are none.
 */
export function AdBanners() {
  const banners = useQuery({ queryKey: ['banners'], queryFn: () => api.get<HomeBanner[]>('/api/banners'), staleTime: 60_000 }).data ?? [];
  const slider = useSlider(banners.length);
  const navigate = useNavigate();
  const [paused, setPaused] = useState(false);

  // Moves on every 5 seconds, back to the first after the last.
  useEffect(() => {
    if (banners.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      const el = slider.ref.current;
      if (!el) return;
      if (slider.index >= banners.length - 1) el.scrollTo({ left: 0, behavior: 'smooth' });
      else slider.next();
    }, 5000);
    return () => window.clearInterval(id);
  }, [banners.length, paused, slider]);

  if (banners.length === 0) return null;

  const open = (b: HomeBanner) => {
    void api.post(`/api/banners/${b.id}/click`).catch(() => undefined);
    if (b.offerId) navigate(`/offers/${b.offerId}`);
    else if (b.storeId) navigate(`/store/${b.storeId}`);
    else if (b.linkUrl) window.open(b.linkUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="container-site mt-4" aria-label={t('إعلانات')} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="group relative -mx-3 sm:mx-0">
        <div ref={slider.ref} className="slider-track gap-3 px-[5%] sm:px-0 scroll-px-[5%] sm:scroll-px-0">
          {banners.map((b) => {
            const tappable = !!(b.offerId || b.storeId || b.linkUrl);
            return (
              <button
                key={b.id}
                type="button"
                disabled={!tappable}
                onClick={() => open(b)}
                aria-label={b.title}
                className="relative aspect-[2.1/1] flex-[0_0_90%] snap-start overflow-hidden rounded-[18px] bg-surface-alt shadow-[0_4px_12px_rgb(0_0_0/0.15)] disabled:cursor-default md:flex-[0_0_calc(50%-0.375rem)]"
              >
                <AppImage url={b.imageUrl} alt={b.title} fallback={null} className="absolute inset-0" />
              </button>
            );
          })}
        </div>
        {banners.length > 1 && <SliderArrows onPrev={slider.prev} onNext={slider.next} />}
      </div>
      {banners.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
          {banners.map((b, i) => (
            <span key={b.id} className={clsx('h-1.5 rounded-full transition-all', i === slider.index ? 'w-[18px] bg-brand' : 'w-1.5 bg-line')} />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- Offers carousel ----------

export function OffersCarousel({ offers, categories }: { offers: HomeOffer[]; categories: StoreCategory[] }) {
  const slider = useSlider(offers.length);
  const setCategoryId = useBrowse((s) => s.setCategoryId);
  const openCustomOrder = useOpenCustomOrder();
  // An offer points at a category by its icon; if that category is gone it shows everything.
  const categoryFor = (icon: string | null) => (icon === null ? null : (categories.find((c) => c.icon === icon)?.id ?? null));
  return (
    <section className="container-site mt-1">
      <SectionHead title={t('أحدث العروض')} icon={Flame} />
      <div className="group relative -mx-3 sm:mx-0">
        <div ref={slider.ref} className="slider-track gap-3 px-[9%] sm:px-0 scroll-px-[9%] sm:scroll-px-0">
          {offers.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => (o.kind === 'custom-order' ? openCustomOrder() : setCategoryId(categoryFor(o.categoryIcon)))}
              aria-label={t(o.title)}
              className="relative aspect-[1.9/1] flex-[0_0_82%] snap-start overflow-hidden rounded-[18px] border-[1.5px] border-brand/70 text-start shadow-[0_4px_12px_rgb(0_0_0/0.15)] md:aspect-[2.25/1] md:flex-[0_0_calc(50%-0.375rem)]"
              style={{ background: o.gradient }}
            >
              {o.image ? (
                <img src={o.image} alt={t(o.title)} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  <span className="absolute -end-10 -bottom-12 size-48 rounded-full bg-white/10" />
                  <span
                    className={clsx('absolute end-3 bottom-2 text-[68px] leading-none drop-shadow-lg md:text-[110px]', o.kind === 'custom-order' && '-rotate-12')}
                    aria-hidden="true"
                  >
                    {o.emoji}
                  </span>
                  <span className="absolute inset-0 flex flex-col justify-center gap-1 p-4 pe-24 text-white md:p-6 md:pe-40">
                    <span className="self-start rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-bold">{t(o.subtitle)}</span>
                    <span className="text-[17px] font-black leading-tight sm:text-[20px] md:text-[28px]">{t(o.title)}</span>
                    {o.line ? (
                      <span className="text-[12px] font-semibold leading-snug sm:text-[13px] md:text-[16px]">
                        {t(o.line)}
                        {o.highlight && <span className="text-[14px] font-black text-highlight sm:text-[15px] md:text-[20px]">{t(o.highlight)}</span>}
                      </span>
                    ) : (
                      o.highlight && <span className="text-[17px] font-extrabold text-highlight md:text-[24px]">{t(o.highlight)}</span>
                    )}
                    {o.button && (
                      <span className="mt-1 self-start rounded-full bg-white px-4 py-1 text-[12.5px] font-extrabold text-brand-dark shadow-sm md:text-sm">
                        {t(o.button)}
                      </span>
                    )}
                  </span>
                </>
              )}
              {o.endsAt && (
                <span className="absolute bottom-0 start-0 z-[1] rounded-te-xl bg-highlight px-3 py-0.5 text-[0.85rem] font-extrabold text-[#2b1d00]">
                  {t('ينتهي {date}', { date: o.endsAt })}
                </span>
              )}
            </button>
          ))}
        </div>
        {offers.length > 1 && <SliderArrows onPrev={slider.prev} onNext={slider.next} />}
      </div>
    </section>
  );
}

// ---------- Daily offers ----------

/** "العروض اليومية": the offers' cards, moving on by themselves like in the apps; hidden when there are none. */
export function DailyOffersRow() {
  const offers = useOffers().data ?? [];
  if (offers.length === 0) return null;
  return (
    <section className="container-site mt-8">
      <SectionHead title={t('العروض اليومية')} icon={Gift} />
      <AutoSwipeOffers offers={offers} />
    </section>
  );
}

// ---------- Open now ----------

/** "مفتوح دلوقتي": open stores first, then the closed ones marked closed instead of disappearing. */
export function OpenNowCarousel({ stores, onAll }: { stores: NearbyStore[]; onAll: () => void }) {
  const open = stores.filter((s) => s.isOpen);
  const list = [...open, ...stores.filter((s) => !s.isOpen)];
  if (list.length === 0) return null;
  return (
    <section className="container-site mt-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <SectionTitle icon={Clock} className="min-w-0">
            {t('مفتوح دلوقتي')}
          </SectionTitle>
          <CountPill>{t('{n} محل', { n: open.length })}</CountPill>
        </div>
        <button type="button" onClick={onAll} className="section-link">
          {t('شوف الكل')}
          <ArrowLeft className="size-3.5 rtl:-scale-x-100" />
        </button>
      </div>
      <div className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 scroll-px-3 sm:mx-0 sm:px-0">
        {list.map((s) => (
          <OpenStoreCard key={s.id} store={s} />
        ))}
      </div>
    </section>
  );
}

// ---------- Purple panel: nearest stores ----------

export function PlaceTile({ store }: { store: NearbyStore }) {
  const meta = categoryOf(store);
  return (
    <Link
      to={`/store/${store.id}`}
      className="tile-scrim group/tile relative block aspect-[16/10] overflow-hidden rounded-[15px] bg-black/20 text-white shadow-[0_3px_10px_rgb(0_0_0/0.15)]"
    >
      <div className={clsx('absolute inset-0 transition-transform duration-300 group-hover/tile:scale-[1.04]', !store.isOpen && 'opacity-50 grayscale-[0.4]')}>
        <Cover category={store} logoUrl={store.coverUrl ?? store.logoUrl} />
      </div>
      <span className="absolute top-2 end-2 z-[1] grid size-[46px] place-items-center overflow-hidden rounded-xl border-2 border-white bg-white" style={{ color: meta.color }}>
        <meta.Icon className="size-6" />
      </span>
      <span
        className={clsx(
          'absolute top-2 start-2 z-[1] rounded-[5px] px-1.5 py-px text-[0.8rem] font-extrabold',
          store.isOpen ? 'bg-highlight text-[#3a2600]' : 'bg-black/70 text-white',
        )}
      >
        {store.isOpen
          ? store.minOrderAmount > 0
            ? t('أقل طلب {p}', { p: formatPrice(store.minOrderAmount) })
            : t('مفتوح')
          : storeStatusLabel(store)}
      </span>
      <StoreDiscountBadge store={store} className="absolute bottom-9 start-3 z-[1]" />
      <span className="absolute inset-x-3 bottom-2 z-[1] truncate text-[1.1rem] font-black [text-shadow:0_1px_4px_rgb(0_0_0/0.5)]">{localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt)}</span>
    </Link>
  );
}

export function NearestPanel({ stores, onAll }: { stores: NearbyStore[]; onAll: () => void }) {
  if (stores.length === 0) return null;
  return (
    <section className="container-site mt-8">
      <div className="rounded-[24px] bg-gradient-to-b from-[#6A3FB5] to-[#5B34A3] p-[0.9rem] pb-4 text-white shadow-[0_3px_12px_rgb(0_0_0/0.25)]">
        <div className="mb-3 flex items-center gap-2">
          <BookmarkCheck className="size-6 shrink-0 text-highlight" />
          <h2 className="min-w-0 flex-1 text-[1.25rem] font-black">{t('الأقرب ليك')}</h2>
          <button
            type="button"
            onClick={onAll}
            aria-label={t('عرض الكل')}
            className="grid size-[42px] shrink-0 place-items-center rounded-full bg-highlight text-[#3a2600] shadow-[0_2px_8px_rgb(0_0_0/0.15)] hover:brightness-105"
          >
            <ArrowLeft className="size-5 rtl:-scale-x-100" />
          </button>
        </div>
        <div className="h-scroll pb-1">
          {stores.map((s) => (
            <PlaceTile key={s.id} store={s} />
          ))}
        </div>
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
    <section className="container-site mt-8">
      <SectionTitle icon={MapPin} className="mb-3.5">
        {t('مناطق تانية')}
      </SectionTitle>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] sm:gap-3.5">
        {SHARM_AREAS.map((area, i) => {
          const selected = selection?.kind === 'area' ? selection.name === area.name : currentTitle === area.name;
          return (
            <button
              key={area.name}
              type="button"
              onClick={() => {
                setSelection({ kind: 'area', name: area.name });
                scrollTop();
              }}
              className={clsx(
                'city-scrim lift group/city relative block aspect-[4/3] overflow-hidden rounded-[18px] text-start text-white shadow-[0_4px_14px_rgb(0_0_0/0.35)] md:aspect-[16/9]',
                selected && 'ring-[3px] ring-brand ring-offset-[3px] ring-offset-bg',
              )}
              style={{ background: `linear-gradient(135deg, var(--color-brand) 0%, ${AREA_TINTS[i % AREA_TINTS.length]} 100%)` }}
            >
              <span className="absolute inset-0 grid place-items-center opacity-55">
                <MapPin className="size-12" />
              </span>
              {selected && (
                <span className="absolute top-2.5 start-2.5 z-[1] grid size-[30px] place-items-center rounded-full bg-white text-brand shadow-md">
                  <Check className="size-4" strokeWidth={3} />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 z-[1] flex items-center justify-between gap-2 px-3 py-2.5 text-[0.95rem] font-bold [text-shadow:0_1px_3px_rgb(0_0_0/0.45)] sm:text-[1.05rem]">
                <span className="truncate">{t(area.name)}</span>
                {selected ? (
                  <small className="shrink-0 rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold [text-shadow:none]">{t('مختارة')}</small>
                ) : (
                  <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-white/22 backdrop-blur-sm transition-colors group-hover/city:bg-brand sm:size-[30px]">
                    <ArrowLeft className="size-4 rtl:-scale-x-100" />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// Darker shades of the brand, so each area card differs a little and follows the theme.
const AREA_TINTS = [70, 55, 85, 45, 95].map((p) => `color-mix(in srgb, var(--color-brand-dark) ${p}%, black)`);
