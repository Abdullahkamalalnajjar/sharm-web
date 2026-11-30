import clsx from 'clsx';
import { ArrowRight, Plus, Search, SearchX, Store as StoreIcon, UtensilsCrossed, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';

import { api } from '@/api/client';
import { useDeliveryLocation, useStores } from '@/api/queries';
import { AppImage, EmptyView, ErrorView, Loading } from '@/components/ui';
import { RatingBadge } from '@/features/ratings/Ratings';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import type { NearbyStore } from '@/types';

import { StoreCard } from './StoreBits';
import { SHOWCASE_GRID } from './Showcase';

/** A product found in any store (GET /api/search/products), with its store. */
interface ProductHit {
  productId: number;
  name: string;
  nameEn: string | null;
  nameRu: string | null;
  nameTr: string | null;
  nameIt: string | null;
  price: number;
  finalPrice: number;
  imageUrl: string | null;
  storeId: number;
  storeName: string;
  storeNameEn: string | null;
  storeNameRu: string | null;
  storeNameTr: string | null;
  storeNameIt: string | null;
  storeRating: number;
  storeRatingsCount: number;
  storeIsOpen: boolean;
}

type Tab = 'items' | 'stores';

/** Search every store, like the apps: the matching products ("Items") and stores, best-rated stores first. */
export function SearchPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const [tab, setTab] = useState<Tab>('items');
  const q = (params.get('q') ?? '').trim();

  // Typing updates the address (?q=) after a short pause, so the results follow and the back button works.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (text.trim() !== q) setParams(text.trim() ? { q: text.trim() } : {}, { replace: true });
    }, 350);
    return () => window.clearTimeout(id);
  }, [text, q, setParams]);

  const searching = q.length >= 2;
  const hits = useQuery({
    queryKey: ['search', 'products', q],
    queryFn: () => api.get<ProductHit[]>('/api/search/products', { q }),
    enabled: searching,
    staleTime: 60_000,
  });
  const { location } = useDeliveryLocation();
  const stores = useStores(location, null);

  const lower = q.toLowerCase();
  const hitStores = new Set((hits.data ?? []).map((h) => h.storeId));
  const matchingStores: NearbyStore[] = searching
    ? (stores.data ?? [])
        .filter((s) => hitStores.has(s.id) || [s.name, s.nameEn, s.nameRu, s.nameTr, s.nameIt].some((n) => n?.toLowerCase().includes(lower)))
        .sort((a, b) => b.ratingAverage - a.ratingAverage || b.ratingsCount - a.ratingsCount)
    : [];
  const count = tab === 'items' ? (hits.data?.length ?? 0) : matchingStores.length;

  return (
    <div className="container-site pb-24 pt-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label={t('رجوع')}
          onClick={() => navigate(-1)}
          className="grid size-[52px] shrink-0 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-surface-alt"
        >
          <ArrowRight className="size-5 ltr:-scale-x-100" />
        </button>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setParams(text.trim() ? { q: text.trim() } : {}, { replace: true });
          }}
          className="flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-[26px] border border-line bg-surface ps-4 pe-2 focus-within:border-brand"
        >
          <Search className="size-5 shrink-0 text-ink-2" />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('دوّر على أكلة أو صنف أو مطعم')}
            aria-label={t('بحث')}
            className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-ink-3"
          />
          {text && (
            <button type="button" aria-label={t('امسح البحث')} onClick={() => setText('')} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface-alt hover:text-ink">
              <X className="size-4" />
            </button>
          )}
        </form>
      </div>

      {!searching ? (
        <EmptyView icon={Search} message={t('اكتب اسم الأكلة أو الصنف، زي "بيتزا" أو "برجر"')} />
      ) : (
        <>
          <p className="mt-4 text-sm text-ink-3">
            <span className="font-extrabold text-brand-ink">{count}</span> {t('نتيجة')}
          </p>
          <div className="mt-2 flex border-b border-line" role="tablist">
            {(
              [
                ['items', t('الأصناف'), UtensilsCrossed],
                ['stores', t('المطاعم والمحلات'), StoreIcon],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={clsx(
                  'flex flex-1 items-center justify-center gap-2 border-b-2 py-3 text-[15px] font-extrabold transition-colors md:flex-none md:px-8',
                  tab === key ? 'border-brand text-brand-ink' : 'border-transparent text-ink-3 hover:text-ink',
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          {tab === 'items' ? (
            hits.isLoading ? (
              <Loading />
            ) : hits.isError ? (
              <ErrorView message={(hits.error as Error).message} onRetry={() => hits.refetch()} />
            ) : (hits.data ?? []).length === 0 ? (
              <EmptyView icon={SearchX} message={t('مفيش أصناف بالاسم ده')} />
            ) : (
              <div className="mt-2 grid gap-x-6 md:grid-cols-2">
                {hits.data!.map((h) => (
                  <ProductHitRow key={h.productId} hit={h} />
                ))}
              </div>
            )
          ) : stores.isLoading || hits.isLoading ? (
            <Loading />
          ) : matchingStores.length === 0 ? (
            <EmptyView icon={SearchX} message={t('مفيش محلات بالاسم ده')} />
          ) : (
            <div className={clsx(SHOWCASE_GRID, 'mt-4')}>
              {matchingStores.map((s) => (
                <StoreCard key={s.id} store={s} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** One product: photo, name, store, the store's rating, price, and a "+" that opens it in its store. */
function ProductHitRow({ hit: h }: { hit: ProductHit }) {
  const name = localized(h.name, h.nameEn, h.nameRu, h.nameTr, h.nameIt);
  const store = localized(h.storeName, h.storeNameEn, h.storeNameRu, h.storeNameTr, h.storeNameIt);
  return (
    <Link
      to={`/store/${h.storeId}?product=${h.productId}`}
      className="group flex items-center gap-3.5 border-b border-line py-3.5 hover:bg-surface-alt/40"
    >
      <span className="relative size-[88px] shrink-0 overflow-hidden rounded-2xl bg-surface-alt">
        <AppImage url={h.imageUrl} alt={name} fallback={<UtensilsCrossed className="m-auto mt-7 size-7 text-ink-3" />} className="absolute inset-0" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-extrabold leading-snug text-ink">{name}</span>
        <span className="mt-0.5 block truncate text-[12.5px] text-ink-3">{h.storeIsOpen ? store : `${store} • ${t('مقفول')}`}</span>
        <span className="mt-1 block">
          {h.storeRatingsCount > 0 ? (
            <RatingBadge average={h.storeRating} count={h.storeRatingsCount} />
          ) : (
            <span className="text-xs font-bold text-ink-3">{t('جديد')}</span>
          )}
        </span>
        <span className="mt-1 flex items-baseline gap-1.5">
          <span className="text-[14.5px] font-extrabold text-ink">{formatPrice(h.finalPrice)}</span>
          {h.finalPrice < h.price && <span className="text-xs text-ink-3 line-through">{formatPrice(h.price)}</span>}
        </span>
      </span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-[0_2px_8px_rgb(0_0_0/0.15)] transition-transform group-hover:scale-105">
        <Plus className="size-5" />
      </span>
    </Link>
  );
}
