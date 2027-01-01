import { Flame, Plus, Sandwich } from 'lucide-react';
import { Link } from 'react-router';

import { useDailyOfferProducts, useOffers } from '@/api/queries';
import { AppImage, EmptyView, ErrorView, Loading } from '@/components/ui';
import { PageHeader } from '@/components/layout/AppShell';
import { discountLabel, resolveImageUrl } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import type { OfferProduct } from '@/types';

import { SectionHead } from './HomeSections';
import { DiscountedPrice, ShowcaseAction, ShowcaseCard, productPrices } from './Showcase';

/**
 * "العروض اليومية" on the home: the admin's offers' pictures in a row (each opening its offer), and under them
 * the daily offers' products: the offers' products plus every discounted product in any store. Hidden when
 * there is nothing to show.
 */
export function DailyOffersRow() {
  const offers = useOffers().data ?? [];
  const products = useDailyOfferProducts();
  const list = products.data ?? [];
  if (offers.length === 0 && list.length === 0 && !products.isLoading) return null;

  return (
    <section className="container-site mt-10">
      <SectionHead title={t('العروض اليومية')} icon={Flame} action={t('شوف الكل')} to="/daily-offers" />
      <div className="flex flex-col gap-3">
        {offers.length > 0 && (
          <div className="card-row">
            {offers.map((o) => (
              <OfferTile key={o.id} id={o.id} title={localized(o.title, o.titleEn, o.titleRu, o.titleTr, o.titleIt)} imageUrl={o.imageUrl} />
            ))}
          </div>
        )}
        {(products.isLoading || list.length > 0) && (
          <div className="card-row">
            {products.isLoading
              ? Array.from({ length: 5 }, (_, i) => <div key={i} className="h-56 w-40 animate-pulse rounded-[26px] bg-surface-alt" />)
              : list.map((p) => (
                  <div key={p.product.id} className="w-40 sm:w-44">
                    <DailyProductCard item={p} />
                  </div>
                ))}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * An offer's picture as a tile. The pictures come in every shape (tall, square), so the whole picture is shown,
 * over a blurred copy of itself that fills what the tile has left around it; nothing is cut off.
 */
function OfferTile({ id, title, imageUrl }: { id: number; title: string; imageUrl: string | null }) {
  const src = resolveImageUrl(imageUrl);
  return (
    <Link
      to={`/offers/${id}`}
      aria-label={title}
      className="group relative block aspect-[4/5] w-[200px] overflow-hidden rounded-[22px] border border-line bg-surface-alt shadow-card transition-shadow hover:shadow-card-hover sm:w-[236px]"
    >
      {src ? (
        <>
          <img src={src} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-2xl" />
          <img src={src} alt={title} loading="lazy" className="absolute inset-0 size-full object-contain transition-transform duration-300 group-hover:scale-[1.03]" />
        </>
      ) : (
        <span className="absolute inset-0 grid place-items-center p-4 text-center text-sm font-extrabold text-ink">{title}</span>
      )}
    </Link>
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
    <div className="container-site max-w-3xl py-4 lg:max-w-none">
      <PageHeader title={t('العروض اليومية')} />
      {products.isLoading ? (
        <Loading />
      ) : products.isError ? (
        <ErrorView message={(products.error as Error).message} onRetry={() => products.refetch()} />
      ) : (products.data ?? []).length === 0 ? (
        <EmptyView icon={Flame} message={t('مفيش عروض دلوقتي')} />
      ) : (
        <ul className="divide-y divide-line rounded-3xl bg-surface px-4 shadow-card lg:grid lg:grid-cols-2 lg:gap-3 lg:divide-y-0 lg:bg-transparent lg:px-0 lg:shadow-none 2xl:grid-cols-3">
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
        <span className="absolute bottom-3 end-0 grid size-9 lg:end-4 place-items-center rounded-full border border-line bg-surface text-brand-ink shadow-sm">
          <Plus className="size-5" />
        </span>
      )}
      {product.discountPercent > 0 && (
        <span className="absolute -end-4 top-0 size-14 overflow-hidden lg:end-0">
          <span className="absolute end-[-22px] top-[10px] w-[84px] rotate-45 bg-brand py-0.5 text-center text-[10.5px] font-extrabold text-white rtl:-rotate-45">
            {discountLabel(product.discountPercent)}
          </span>
        </span>
      )}
    </>
  );
  return (
    <li className="relative lg:overflow-hidden lg:rounded-3xl lg:bg-surface lg:px-4">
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

