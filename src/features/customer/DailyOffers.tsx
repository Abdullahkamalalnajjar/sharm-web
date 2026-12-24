import clsx from 'clsx';
import { ChevronLeft, Flame, Plus, Sandwich } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { useDailyOfferProducts, useOffers } from '@/api/queries';
import { AppImage, EmptyView, ErrorView, Loading } from '@/components/ui';
import { PageHeader } from '@/components/layout/AppShell';
import { discountLabel } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import type { OfferProduct } from '@/types';

import { DiscountedPrice, ShowcaseAction, ShowcaseCard, productPrices } from './Showcase';

const EVERY_MS = 5000;

/**
 * "العروض اليومية" on the home: a bar with the title and "شوف الكل", the admin's offers' photos in turn (each
 * opening its offer), and under them the daily offers' products: the offers' products plus every discounted
 * product in any store. Hidden when there is nothing to show.
 */
export function DailyOffersRow() {
  const offers = useOffers().data ?? [];
  const products = useDailyOfferProducts();
  const list = products.data ?? [];
  if (offers.length === 0 && list.length === 0 && !products.isLoading) return null;

  return (
    <section className="container-site mt-8">
      <div className="overflow-hidden rounded-3xl bg-surface shadow-card">
        <div className="flex items-center gap-2 bg-brand-dark px-4 py-2.5 text-white">
          <Flame className="size-5 text-accent" />
          <h2 className="flex-1 truncate text-lg font-extrabold">{t('العروض اليومية')}</h2>
          <Link
            to="/daily-offers"
            className="flex items-center gap-1 rounded-full border border-white/60 bg-white/15 px-3.5 py-1 text-sm font-bold hover:bg-white/25"
          >
            {t('شوف الكل')}
            <ChevronLeft className="size-4 ltr:rotate-180" />
          </Link>
        </div>
        {offers.length > 0 && <OffersBanner offers={offers} />}
        <div className="no-scrollbar flex gap-3 overflow-x-auto p-3.5">
          {products.isLoading
            ? Array.from({ length: 5 }, (_, i) => <div key={i} className="h-56 w-40 shrink-0 animate-pulse rounded-2xl bg-surface-alt" />)
            : list.map((p) => (
                <div key={p.product.id} className="w-40 shrink-0 sm:w-44">
                  <DailyProductCard item={p} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}

/** The offers' photos as a wide banner, moving on every few seconds (paused while hovered), with dots. */
function OffersBanner({ offers }: { offers: { id: number; imageUrl: string | null; title: string }[] }) {
  const [page, setPage] = useState(0);
  const hovered = useRef(false);
  const n = offers.length;

  useEffect(() => {
    if (n < 2) return;
    const id = window.setInterval(() => !hovered.current && setPage((p) => (p + 1) % n), EVERY_MS);
    return () => window.clearInterval(id);
  }, [n]);

  return (
    <div
      className="relative aspect-[2.3] max-h-[320px] w-full overflow-hidden bg-brand-dark md:aspect-[3.6]"
      onMouseEnter={() => (hovered.current = true)}
      onMouseLeave={() => (hovered.current = false)}
    >
      {offers.map((o, i) => (
        <Link
          key={o.id}
          to={`/offers/${o.id}`}
          aria-hidden={i !== page}
          tabIndex={i === page ? 0 : -1}
          className={clsx('absolute inset-0 transition-opacity duration-700', i === page ? 'opacity-100' : 'pointer-events-none opacity-0')}
        >
          <AppImage url={o.imageUrl} alt={o.title} fallback={null} className="size-full" />
        </Link>
      ))}
      {n > 1 && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
          {offers.map((o, i) => (
            <button
              key={o.id}
              type="button"
              aria-label={String(i + 1)}
              onClick={() => setPage(i)}
              className={clsx('h-1.5 rounded-full transition-all', i === page ? 'w-5 bg-white' : 'w-1.5 bg-white/55')}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function name(item: OfferProduct) {
  const p = item.product;
  return localized(p.name, p.nameEn, p.nameRu, p.nameTr, p.nameIt);
}

function storeName(item: OfferProduct) {
  return localized(item.storeName, item.storeNameEn, item.storeNameRu, item.storeNameTr, item.storeNameIt);
}

/** A product card of the home strip; opens the product in its store's menu. */
export function DailyProductCard({ item }: { item: OfferProduct }) {
  const { product } = item;
  const hasOptions = product.optionGroups.length > 0;
  const { price, full } = productPrices(product);
  const canOrder = product.isAvailable && item.storeIsOpen;
  return (
    <ShowcaseCard
      to={product.isAvailable ? `/store/${item.storeId}?product=${product.id}` : undefined}
      dimmed={!canOrder}
      image={
        <div className="relative grid size-full place-items-center bg-brand/10">
          <Sandwich className="size-10 text-brand-ink opacity-70" />
          <AppImage url={product.imageUrl} alt={name(item)} fallback={null} className="absolute inset-0" />
        </div>
      }
      badge={!product.isAvailable ? t('خلصان') : !item.storeIsOpen ? t('مقفول') : product.discountPercent > 0 ? discountLabel(product.discountPercent) : null}
      badgeClassName={!canOrder ? 'bg-danger text-white' : product.discountPercent > 0 ? 'bg-brand text-white' : undefined}
      title={name(item)}
      subtitle={storeName(item)}
      footer={<DiscountedPrice value={price} full={full} prefix={hasOptions ? tIn('price', 'من') : undefined} className="text-[15px]" />}
      action={product.isAvailable ? <ShowcaseAction icon={Plus} /> : undefined}
    />
  );
}

/** "/daily-offers": every daily offer product as a list, highest price first, each with its discount. */
export function DailyOffersPage() {
  const products = useDailyOfferProducts();
  return (
    <div className="container-site max-w-3xl py-4">
      <PageHeader title={t('العروض اليومية')} />
      {products.isLoading ? (
        <Loading />
      ) : products.isError ? (
        <ErrorView message={(products.error as Error).message} onRetry={() => products.refetch()} />
      ) : (products.data ?? []).length === 0 ? (
        <EmptyView icon={Flame} message={t('مفيش عروض دلوقتي')} />
      ) : (
        <ul className="divide-y divide-line rounded-3xl bg-surface px-4 shadow-card">
          {(products.data ?? []).map((p) => (
            <DailyOfferRow key={p.product.id} item={p} />
          ))}
        </ul>
      )}
    </div>
  );
}

function DailyOfferRow({ item }: { item: OfferProduct }) {
  const { product } = item;
  const { price, full } = productPrices(product);
  const hasOptions = product.optionGroups.length > 0;
  const canOrder = product.isAvailable && item.storeIsOpen;
  const body = (
    <>
      <div className="relative size-[84px] shrink-0 overflow-hidden rounded-2xl bg-brand/10">
        <AppImage url={product.imageUrl} alt={name(item)} fallback={null} className="size-full" />
        {!canOrder && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 p-1 text-center text-xs font-bold text-white">
            {product.isAvailable ? t('مقفول دلوقتي') : t('خلصان')}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 pe-10">
        <p className="line-clamp-2 font-extrabold text-ink">{name(item)}</p>
        <p className="truncate text-xs text-ink-3">{storeName(item)}</p>
        <DiscountedPrice value={price} full={full} prefix={hasOptions ? tIn('price', 'من') : undefined} className="mt-1.5 text-[15px]" />
      </div>
      {product.isAvailable && (
        <span className="absolute bottom-3 end-0 grid size-9 place-items-center rounded-full border border-line bg-surface text-brand-ink shadow-sm">
          <Plus className="size-5" />
        </span>
      )}
      {product.discountPercent > 0 && (
        <span className="absolute -end-4 top-0 size-14 overflow-hidden">
          <span className="absolute end-[-22px] top-[10px] w-[84px] rotate-45 bg-brand py-0.5 text-center text-[10.5px] font-extrabold text-white rtl:-rotate-45">
            {discountLabel(product.discountPercent)}
          </span>
        </span>
      )}
    </>
  );
  return (
    <li className="relative">
      {product.isAvailable ? (
        <Link to={`/store/${item.storeId}?product=${product.id}`} className="flex items-start gap-3 py-3.5 hover:opacity-90">
          {body}
        </Link>
      ) : (
        <div className="flex items-start gap-3 py-3.5">{body}</div>
      )}
    </li>
  );
}

