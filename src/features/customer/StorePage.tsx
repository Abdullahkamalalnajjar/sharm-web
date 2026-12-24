import clsx from 'clsx';
import { BookOpen, Clock, LayoutGrid, Plus, Sandwich, Search, SearchX, ShoppingBag, Star, UtensilsCrossed, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { useCart, useMenu, useOffers, useStore } from '@/api/queries';
import { AutoSwipeOffers } from './OfferCards';
import { AppImage, EmptyView, ErrorView, Loading, SectionHeader } from '@/components/ui';
import { ScreenshotGuard } from '@/components/ScreenshotGuard';
import { discountLabel, formatPrice, formatStoreHours } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { categoryOf } from '@/lib/meta';
import type { Menu, MenuCategory, Product, Store } from '@/types';

import { ProductSheet } from './ProductSheet';
import { ArcPicker, DiscountedPrice, SHOWCASE_GRID, ShowcaseAction, ShowcaseCard, isRtl, productPrices } from './Showcase';
import { Cover, StoreAvatar, StoreStatusChip } from './StoreBits';

/** A store's menu: header, search, info chips, featured products, category arc and the product cards. */
export function StorePage() {
  const id = Number(useParams().id);
  const store = useStore(id);
  const menu = useMenu(id);
  const [product, setProduct] = useState<Product | null>(null);
  const [query, setQuery] = useState('');
  // `?product=` (from the search page) opens that product once the menu is loaded.
  const [params, setParams] = useSearchParams();
  const wanted = Number(params.get('product')) || null;
  useEffect(() => {
    if (!wanted || !menu.data) return;
    const found = menu.data.categories.flatMap((c) => c.products).find((p) => p.id === wanted && p.isAvailable);
    if (found) setProduct(found);
    setParams((prev) => {
      prev.delete('product');
      return prev;
    }, { replace: true });
  }, [wanted, menu.data, setParams]);

  const retry = () => {
    store.refetch();
    menu.refetch();
  };

  return (
    <div className="pb-24">
      <div className="px-4 md:px-6">
        {store.isLoading ? (
          <Loading />
        ) : store.isError || !store.data ? (
          <ErrorView message={(store.error as Error)?.message ?? t('حصل خطأ')} onRetry={retry} />
        ) : (
          <>
            <ScreenshotGuard enabled={store.data.categoryIcon === 'pharmacy'} />
            <TopBar store={store.data} />
            <StoreInfo store={store.data} />
            <SearchField value={query} onChange={setQuery} />
            {store.data.bannerUrl && <StoreBanner url={store.data.bannerUrl} />}
            <StoreOffers storeId={store.data.id} />
            {menu.isLoading ? (
              <Loading />
            ) : menu.isError ? (
              <ErrorView message={(menu.error as Error).message} onRetry={retry} />
            ) : menu.data!.categories.length === 0 ? (
              <EmptyView icon={BookOpen} message={t('المنيو لسه فاضي')} />
            ) : (
              <MenuBody menu={menu.data!} store={store.data} query={query.trim().toLowerCase()} onOpen={setProduct} />
            )}
            <ProductSheet product={product} store={store.data} onClose={() => setProduct(null)} />
          </>
        )}
      </div>
      <ViewCartBar />
    </div>
  );
}

function MenuBody({ menu, store, query, onOpen }: { menu: Menu; store: Store; query: string; onOpen: (p: Product) => void }) {
  // Selected main category; null shows all.
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const name = (c: MenuCategory) => localized(c.name, c.nameEn, c.nameRu, c.nameTr, c.nameIt);
  const mains = menu.categories.filter((c) => c.parentId === null);
  const withSubs = (main: MenuCategory) => [main, ...menu.categories.filter((c) => c.parentId === main.id)];
  const grid = (products: Product[]) => (
    <div className={SHOWCASE_GRID}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} store={store} onOpen={() => onOpen(p)} />
      ))}
    </div>
  );

  // Search: one grid of matches across the whole menu.
  if (query) {
    const matches = menu.categories.flatMap((c) =>
      c.products.filter((p) => [p.name, p.nameEn, p.nameRu, p.description].some((t) => t?.toLowerCase().includes(query))),
    );
    return (
      <section>
        <SectionHeader title={t('نتايج البحث')} pill={t('{n} صنف', { n: matches.length })} />
        {matches.length === 0 ? <EmptyView icon={SearchX} message={t('مفيش أصناف بالاسم ده')} /> : grid(matches)}
      </section>
    );
  }

  const featured = featuredProducts(menu);
  const selected = mains.findIndex((c) => c.id === categoryId);
  const shown = categoryId === null ? mains : mains.filter((c) => c.id === categoryId);

  return (
    <>
      {featured.length > 0 && <FeaturedCarousel products={featured} onOpen={onOpen} />}
      {mains.length > 1 && (
        <div className="mt-3.5">
          <ArcPicker
            key={mains.length}
            label={t('أقسام المنيو')}
            items={[
              { key: 'all', label: t('الكل'), icon: LayoutGrid, color: 'var(--color-brand)' },
              ...mains.map((c) => ({
                key: `c${c.id}`,
                label: name(c),
                icon: UtensilsCrossed,
                imageUrl: withSubs(c)
                  .flatMap((x) => x.products)
                  .find((p) => p.imageUrl)?.imageUrl,
              })),
            ]}
            selectedIndex={selected + 1}
            onSelect={(i) => setCategoryId(i === 0 ? null : mains[i - 1].id)}
          />
        </div>
      )}
      {shown.map((main) =>
        // Sub-categories follow their main category as smaller headings.
        withSubs(main).map((category) => (
          <section key={category.id}>
            {category.parentId !== null ? (
              <h3 className="px-3 pt-2 pb-2.5 font-extrabold text-ink-2">{name(category)}</h3>
            ) : (
              <SectionHeader title={name(category)} pill={t('{n} أصناف', { n: withSubs(category).reduce((n, c) => n + c.products.length, 0) })} />
            )}
            {grid(category.products)}
          </section>
        )),
      )}
    </>
  );
}

/** Up to five available products for the carousel, those with a photo first. */
function featuredProducts(menu: Menu): Product[] {
  const available = menu.categories.flatMap((c) => c.products.filter((p) => p.isAvailable));
  const withImage = available.filter((p) => p.imageUrl);
  return (withImage.length > 0 ? withImage : available).slice(0, 5);
}

/** The store's cover across the page (the category tint when it has none), the logo over its edge, then the name. */
function TopBar({ store }: { store: Store }) {
  const navigate = useNavigate();
  const meta = categoryOf(store);
  const name = localized(store.name, store.nameEn, store.nameRu, store.nameTr, store.nameIt);
  const hours = formatStoreHours(store.opensAt, store.closesAt, store.secondOpensAt, store.secondClosesAt);
  return (
    <div className="pt-3 md:pt-5">
      {/* The hero: the cover under a dark veil, with the logo, the name and the store's facts written on it. */}
      <div className="hero-wine relative flex min-h-[230px] flex-col justify-end overflow-hidden rounded-[30px] bg-black! bg-none! p-4 md:min-h-[300px] md:p-7">
        <div className="absolute inset-0">
          <Cover category={store} logoUrl={store.coverUrl} iconSize={44} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/30" />
        <button
          type="button"
          aria-label={t('رجوع')}
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          className="absolute top-3 start-3 grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/60 md:top-5 md:start-5"
        >
          <svg viewBox="0 0 24 24" className="size-6 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="relative flex items-center gap-3 md:gap-4">
          <span className="shrink-0 overflow-hidden rounded-[22px] bg-white/15 p-1 ring-1 ring-white/30 backdrop-blur-sm">
            <span className="block overflow-hidden rounded-[18px]">
              <StoreAvatar category={store} logoUrl={store.logoUrl} size={72} />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[26px] font-extrabold leading-tight tracking-tight md:text-[36px]">{name}</h1>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] font-medium text-white/80">
              <meta.Icon className="size-3.5 shrink-0" />
              {meta.label}
            </p>
          </div>
        </div>
        <div className="relative mt-3.5 flex flex-wrap items-center gap-2">
          <StoreStatusChip store={store} onDark className="py-1" />
          {hours && <InfoPill icon={Clock}>{hours}</InfoPill>}
          {store.minOrderAmount > 0 && <InfoPill icon={ShoppingBag}>{t('أقل طلب {p}', { p: formatPrice(store.minOrderAmount) })}</InfoPill>}
          <InfoPill icon={Star} iconClassName="text-warning fill-warning" to={`/store/${store.id}/ratings`}>
            {store.ratingsCount > 0 ? `${store.ratingAverage.toFixed(1)} (${store.ratingsCount})` : t('لسه مفيش تقييمات')}
          </InfoPill>
        </div>
      </div>
    </div>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <form
      role="search"
      onSubmit={(e) => e.preventDefault()}
      className="mt-4 flex h-[52px] items-center gap-2 rounded-[28px] border border-line bg-surface ps-4 pe-2 focus-within:border-brand lg:max-w-2xl"
    >
      <Search className="size-5 shrink-0 text-ink-2" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('دوّر على وجبتك المفضلة')}
        aria-label={t('بحث في المنيو')}
        className="min-w-0 flex-1 bg-transparent font-semibold text-ink outline-none placeholder:font-normal placeholder:text-ink-3"
      />
      {value && (
        <button type="button" aria-label={t('امسح البحث')} onClick={() => onChange('')} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface-alt hover:text-ink">
          <X className="size-4" />
        </button>
      )}
    </form>
  );
}

/** Description, then open state, hours, minimum order and rating as one row of chips. */
/** This store's running offers (the same as the home's daily offers, only this store's); hidden when none. */
function StoreOffers({ storeId }: { storeId: number }) {
  const offers = (useOffers().data ?? []).filter((o) => o.storeId === storeId);
  if (offers.length === 0) return null;
  return (
    <section className="mx-4 mt-5">
      <div className="mb-2.5 flex items-center gap-2">
        <h2 className="text-lg font-extrabold text-ink">{t('عروض المحل')}</h2>
        <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{offers.length}</span>
      </div>
      <AutoSwipeOffers offers={offers} />
    </section>
  );
}

/** The store's promotional banner (an ad or an offer), with a small "ad" tag. */
function StoreBanner({ url }: { url: string }) {
  return (
    <div className="mx-4 mt-3.5 relative overflow-hidden rounded-[20px] shadow-[0_6px_14px_rgba(0,0,0,0.08)] aspect-[12/5]">
      <AppImage url={url} fallback={<div className="size-full bg-surface-alt" />} className="size-full object-cover" />
      <span className="absolute top-2 end-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] font-extrabold text-white">{t('إعلان')}</span>
    </div>
  );
}

function StoreInfo({ store }: { store: Store }) {
  if (!store.description) return null;
  return (
    <p className="mt-3.5 line-clamp-2 max-w-3xl text-[13px] text-ink-2">
      {localized(store.description, store.descriptionEn, store.descriptionRu, store.descriptionTr, store.descriptionIt)}
    </p>
  );
}

function InfoPill({ icon: Icon, iconClassName = 'text-ink-3', to, children }: { icon: LucideIcon; iconClassName?: string; to?: string; children: ReactNode }) {
  const className = 'inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink-2 backdrop-blur-sm';
  const body = (
    <>
      <Icon className={clsx('size-3.5 shrink-0', iconClassName)} />
      {children}
    </>
  );
  return to ? (
    <Link to={to} className={clsx(className, 'hover:border-surface-high hover:text-ink')}>
      {body}
    </Link>
  ) : (
    <span className={className}>{body}</span>
  );
}

/** Brand-gradient cards of a few products, one per slide, with dots under them. */
function FeaturedCarousel({ products, onOpen }: { products: Product[]; onOpen: (p: Product) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setPage(Math.min(products.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [products.length]);

  const goTo = (i: number) => {
    const el = ref.current;
    // Right-to-left: later slides are at negative scroll positions (positive in English / Russian).
    el?.scrollTo({ left: (isRtl() ? -i : i) * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <section className="mt-[18px]">
      <div ref={ref} className="slider-track">
        {products.map((p) => (
          <div key={p.id} className="flex-[0_0_100%] snap-center">
            <FeaturedCard product={p} onOpen={() => onOpen(p)} />
          </div>
        ))}
      </div>
      {products.length > 1 && (
        <div className="mt-2.5 flex justify-center gap-1.5">
          {products.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-label={`${i + 1}`}
              onClick={() => goTo(i)}
              className={clsx('h-[7px] rounded-full transition-all duration-300', i === page ? 'w-[18px] bg-brand' : 'w-[7px] bg-surface-high')}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function FeaturedCard({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const { price, full } = productPrices(product);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="hero-wine flex h-[200px] w-full overflow-hidden rounded-[30px] text-start md:h-[230px]"
    >
      <span className="flex min-w-0 flex-1 flex-col justify-center ps-[18px] pe-2 py-4 md:ps-8">
        <span className="text-xs font-bold text-white/75">{t('مميز عندنا')}</span>
        <span className="mt-1 truncate text-[19px] font-black leading-tight md:text-2xl">{localized(product.name, product.nameEn, product.nameRu, product.nameTr, product.nameIt)}</span>
        <DiscountedPrice
          value={price}
          full={full}
          prefix={product.optionGroups.length > 0 ? tIn('price', 'من') : undefined}
          className="mt-1 text-lg"
          priceClassName="!text-highlight"
          strikeClassName="text-white/70"
        />
        <span className="mt-2.5 self-start rounded-full bg-white px-[18px] py-2 text-[13px] font-extrabold text-brand-dark shadow-sm">{t('اطلب دلوقتي')}</span>
      </span>
      <span className="relative grid w-[150px] shrink-0 place-items-center md:w-[300px]">
        <UtensilsCrossed className="size-16 text-white/35" />
        <AppImage url={product.imageUrl} alt={product.name} fallback={null} className="absolute inset-0" />
      </span>
    </button>
  );
}

function ProductCard({ product, store, onOpen }: { product: Product; store: Store; onOpen: () => void }) {
  const hasOptions = product.optionGroups.length > 0;
  const meta = categoryOf(store);
  const { price, full } = productPrices(product);
  // Sold out > discount > options count.
  const badge = !product.isAvailable
    ? t('خلصان')
    : product.discountPercent > 0
      ? discountLabel(product.discountPercent)
      : hasOptions
        ? t('{n} اختيارات', { n: product.optionGroups.length })
        : null;
  return (
    <ShowcaseCard
      onClick={product.isAvailable ? onOpen : undefined}
      dimmed={!product.isAvailable}
      image={
        <div className="relative grid size-full place-items-center" style={{ background: `color-mix(in srgb, ${meta.color} 10%, transparent)` }}>
          <Sandwich className="size-11" style={{ color: meta.color, opacity: 0.7 }} />
          <AppImage url={product.imageUrl} alt={product.name} fallback={null} className="absolute inset-0" />
        </div>
      }
      badge={badge}
      badgeClassName={!product.isAvailable ? 'bg-danger text-white' : product.discountPercent > 0 ? 'bg-brand text-white' : undefined}
      title={localized(product.name, product.nameEn, product.nameRu, product.nameTr, product.nameIt)}
      subtitle={product.description ? localized(product.description, product.descriptionEn, product.descriptionRu, product.descriptionTr, product.descriptionIt) : null}
      footer={<DiscountedPrice value={price} full={full} prefix={hasOptions ? tIn('price', 'من') : undefined} className="text-[15px]" />}
      action={product.isAvailable ? <ShowcaseAction icon={Plus} /> : undefined}
    />
  );
}

/** Bottom bar on store screens: item count + total, tap to open the cart. Hidden when empty. */
function ViewCartBar() {
  const cart = useCart();
  const value = cart.data;
  if (!value || value.stores.length === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(env(safe-area-inset-bottom),12px)]">
      <Link to="/cart" className="hero-wine mx-auto flex max-w-3xl items-center gap-3 rounded-full px-5 py-3.5 backdrop-blur-xl transition-transform hover:scale-[1.01]">
        <span className="rounded-xl bg-white/20 px-2.5 py-1 font-extrabold">{value.itemsCount}</span>
        <span className="flex-1 font-extrabold">{t('عرض السلة')}</span>
        <span className="font-extrabold">{formatPrice(value.subtotal)}</span>
      </Link>
    </div>
  );
}
