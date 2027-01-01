import clsx from 'clsx';
import { Flag, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';

import { ordersApi, storesApi } from '@/api';
import { keys, useStore, useStoreRatings } from '@/api/queries';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, EmptyView, ErrorView, Loading, Sheet, SoftCard, TextArea } from '@/components/ui';
import { dateLocale } from '@/lib/format';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { parseUtc } from '@/lib/notifications';
import { runAction } from '@/lib/run-action';
import { useAuth } from '@/store/auth';
import { confirm, useLoginPrompt } from '@/store/ui';
import type { Order, OrderStoreGroup, StoreRating } from '@/types';

const STAR = '#F5A623';
// Arabic source texts; shown with t(...).
const LABELS = ['', 'وحش', 'مش أحسن حاجة', 'كويس', 'حلو جداً', 'ممتاز'];

/** "★ 4.5 (12)"; nothing when the store has no ratings yet. */
export function RatingBadge({ average, count, onDark, className }: { average: number; count: number; onDark?: boolean; className?: string }) {
  if (!count) return null;
  return (
    <span className={clsx('inline-flex items-center gap-0.5 text-xs font-extrabold', onDark ? 'text-white' : 'text-ink', className)}>
      <Star className="size-3.5" fill={STAR} stroke={STAR} />
      {average.toFixed(1)}
      <span className={clsx('font-medium', onDark ? 'text-white/70' : 'text-ink-3')}>({count})</span>
    </span>
  );
}

/** Read-only row of stars. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={t('{n} من 5', { n: value })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} style={{ width: size, height: size }} fill={i <= value ? STAR : 'none'} stroke={STAR} />
      ))}
    </span>
  );
}

/** On a delivered order: rate each of its stores (or change the rating). */
export function RateOrderCard({ order }: { order: Order }) {
  const [rating, setRating] = useState<OrderStoreGroup | null>(null);
  const allRated = order.stores.every((s) => s.myStars != null);

  return (
    <SoftCard className="p-4">
      <div className="flex items-center gap-2">
        <Star className="size-5" fill={STAR} stroke={STAR} />
        <h3 className="font-extrabold text-ink">{allRated ? t('شكراً على تقييمك') : t('قيّم المحلات')}</h3>
      </div>
      {!allRated && <p className="mt-1 text-[13px] text-ink-2">{t('رأيك بيساعد الزباين التانيين يختاروا.')}</p>}
      <div className="mt-2 flex flex-col">
        {order.stores.map((s) => (
          <button
            key={s.storeId}
            type="button"
            onClick={() => setRating(s)}
            className="flex items-center gap-3 rounded-xl px-1 py-2.5 text-start hover:bg-surface-alt"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-ink">{s.storeName}</span>
              <Stars value={s.myStars ?? 0} size={20} />
            </span>
            <span className="font-extrabold text-brand-ink">{s.myStars == null ? t('قيّم') : t('عدّل')}</span>
          </button>
        ))}
      </div>
      <Sheet open={rating !== null} onClose={() => setRating(null)} title={rating ? t('إيه رأيك في {s}؟', { s: rating.storeName }) : ''}>
        {rating && <RateForm key={rating.storeId} order={order} store={rating} onClose={() => setRating(null)} />}
      </Sheet>
    </SoftCard>
  );
}

function RateForm({ order, store, onClose }: { order: Order; store: OrderStoreGroup; onClose: () => void }) {
  const qc = useQueryClient();
  const [stars, setStars] = useState(store.myStars ?? 0);
  const [comment, setComment] = useState(store.myComment ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!stars) return;
    setBusy(true);
    const ok = await runAction(async () => {
      const updated = await ordersApi.rateMine(order.id, [{ storeId: store.storeId, stars, comment: comment.trim() || null }]);
      qc.setQueryData(keys.myOrder(order.id), updated);
    }, t('شكراً! التقييم اتسجّل'));
    setBusy(false);
    if (ok) {
      qc.invalidateQueries({ queryKey: ['stores'] });
      onClose();
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex justify-center gap-1" role="radiogroup" aria-label={t('عدد النجوم')}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={stars === i} aria-label={`${i}`} onClick={() => setStars(i)} className="p-0.5">
            <Star className="size-10" fill={i <= stars ? STAR : 'none'} stroke={STAR} />
          </button>
        ))}
      </div>
      <p className="h-5 text-center font-bold text-ink-2">{LABELS[stars] ? t(LABELS[stars]) : ''}</p>
      <TextArea
        name="comment"
        label={t('تعليق (اختياري)')}
        rows={3}
        maxLength={500}
        placeholder={t('الأكل، التغليف، الكميات...')}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <Button type="submit" block loading={busy} disabled={!stars}>
        {t('إرسال التقييم')}
      </Button>
    </form>
  );
}

/** Everything customers said about a store, newest first. */
export function StoreRatingsPage() {
  const id = Number(useParams().id);
  const store = useStore(id);
  const ratings = useStoreRatings(id);
  const first = ratings.data?.pages[0];
  const items = ratings.data?.pages.flatMap((p) => p.items) ?? [];
  const session = useAuth((s) => s.session);
  const openLogin = useLoginPrompt((s) => s.open);
  const qc = useQueryClient();

  /** Reporting needs an account; the comment disappears at once. */
  async function report(r: StoreRating) {
    if (!session) return openLogin(t('عشان تبلّغ عن تعليق.'));
    if (!(await confirm(t('تبلّغ عن التعليق ده؟ هيختفي لحد ما الإدارة تراجعه.'), t('إبلاغ')))) return;
    if (await runAction(() => storesApi.reportRating(id, r.id), t('شكراً، الإدارة هتراجعه'))) {
      qc.invalidateQueries({ queryKey: keys.storeRatings(id) });
    }
  }

  return (
    <div className="page-col pb-8">
      <PageHeader title={store.data ? t('تقييمات {s}', { s: localized(store.data.name, store.data.nameEn, store.data.nameRu, store.data.nameTr, store.data.nameIt) }) : t('التقييمات')} />
      <div className="page-split px-4">
        {ratings.isLoading ? (
          <Loading />
        ) : ratings.isError || !first ? (
          <ErrorView message={(ratings.error as Error)?.message ?? t('حصل خطأ')} onRetry={() => ratings.refetch()} />
        ) : (
          <>
            <SoftCard className="flex items-center gap-4 p-4 lg:sticky lg:top-4 lg:p-6">
              <span className="text-[40px] font-black text-ink lg:text-[56px] lg:leading-none">{first.count ? first.average.toFixed(1) : '—'}</span>
              <span>
                <Stars value={Math.round(first.average)} size={22} />
                <span className="block text-ink-2">{first.count ? t('{n} تقييم', { n: first.count }) : t('لسه محدش قيّم')}</span>
              </span>
            </SoftCard>
            <div className="page-main">
            {items.length === 0 ? (
              <EmptyView icon={Star} message={t('لسه مفيش تقييمات للمحل ده')} />
            ) : (
              <div className="grid gap-3 xl:grid-cols-2">
              {items.map((r) => (
                <SoftCard key={r.id} className="p-4">
                  <p className="mb-1 font-extrabold text-ink">{r.customerName ?? t('عميل')}</p>
                  <div className="flex items-center">
                    <Stars value={r.stars} />
                    <span className="flex-1" />
                    <span className="text-xs text-ink-3">
                      {parseUtc(r.createdUtc).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                  {r.comment && (
                    <>
                      <p className="mt-2 leading-relaxed text-ink">{r.comment}</p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => report(r)}
                          className="-mb-1 mt-1 inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-ink-3 hover:bg-surface-alt hover:text-ink-2"
                        >
                          <Flag className="size-3.5" />
                          {t('إبلاغ')}
                        </button>
                      </div>
                    </>
                  )}
                </SoftCard>
              ))}
              </div>
            )}
            {ratings.hasNextPage && (
              <Button variant="ghost" loading={ratings.isFetchingNextPage} onClick={() => ratings.fetchNextPage()}>
                {t('اعرض أقدم')}
              </Button>
            )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
