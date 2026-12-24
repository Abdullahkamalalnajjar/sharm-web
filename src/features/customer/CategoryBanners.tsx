import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';

import { useCategoryBanners } from '@/api/queries';
import { AppImage } from '@/components/ui';
import { localized } from '@/lib/localized';

import { DailyProductCard } from './DailyOffers';

const EVERY_MS = 5000;

/**
 * The top of a store category (picked on the home's arc): the admin's banners (up to 3) in turn, each picture
 * with its title, and under it the products of the banner showing, changing with it. Paused while hovered.
 * Hidden while loading, on error, or when the category has none.
 */
export function CategoryBanners({ categoryId }: { categoryId: number | null }) {
  const banners = useCategoryBanners(categoryId).data ?? [];
  const [page, setPage] = useState(0);
  const hovered = useRef(false);
  const n = banners.length;

  // A new category starts at its first banner.
  useEffect(() => setPage(0), [categoryId]);

  useEffect(() => {
    if (n < 2) return;
    const id = window.setInterval(() => !hovered.current && setPage((p) => (p + 1) % n), EVERY_MS);
    return () => window.clearInterval(id);
  }, [n]);

  if (n === 0) return null;
  const current = banners[page % n];

  return (
    <section className="container-site mt-6">
      <div
        className="overflow-hidden rounded-3xl bg-surface shadow-card"
        onMouseEnter={() => (hovered.current = true)}
        onMouseLeave={() => (hovered.current = false)}
      >
        <div className="relative aspect-[2.1] max-h-[340px] w-full overflow-hidden bg-brand-dark md:aspect-[3.4]">
          {banners.map((b, i) => {
            const title = localized(b.title, b.titleEn);
            return (
              <div
                key={b.id}
                aria-hidden={i !== page % n}
                className={clsx('absolute inset-0 transition-opacity duration-700', i === page % n ? 'opacity-100' : 'pointer-events-none opacity-0')}
              >
                <AppImage url={b.imageUrl} alt={title} fallback={null} className="size-full" />
                {title && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1A0509]/80 via-transparent to-transparent" />
                    <h2 className="absolute inset-x-4 bottom-3 line-clamp-2 text-lg font-extrabold text-white md:text-2xl">{title}</h2>
                  </>
                )}
              </div>
            );
          })}
          {n > 1 && (
            <div className="absolute end-3 top-3 flex gap-1.5">
              {banners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={String(i + 1)}
                  onClick={() => setPage(i)}
                  className={clsx('h-1.5 rounded-full transition-all', i === page % n ? 'w-5 bg-white' : 'w-1.5 bg-white/55')}
                />
              ))}
            </div>
          )}
        </div>
        <div key={current.id} className="no-scrollbar flex gap-3 overflow-x-auto p-3.5">
          {current.products.map((p) => (
            <div key={p.product.id} className="w-40 shrink-0 sm:w-44">
              <DailyProductCard item={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
