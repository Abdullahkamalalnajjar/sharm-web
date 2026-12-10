import { Check, Copy, Tag } from 'lucide-react';
import { useState } from 'react';

import { useAvailableCoupons } from '@/api/queries';
import { dateLocale, formatPercent, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { showMessage } from '@/store/ui';
import type { AvailableCoupon } from '@/types';

/** What the coupon asks for, as one line: "up to 20 EGP • orders of 200 EGP+ • until 5 Dec". */
export function couponTerms(c: AvailableCoupon): string {
  const terms = [
    c.storeName ? t('من {store} بس', { store: c.storeName }) : null,
    c.kind === 'Percent' && c.maxDiscount ? t('لحد {price}', { price: formatPrice(c.maxDiscount) }) : null,
    c.kind === 'FreeDelivery' && c.maxDiscount ? t('توصيل لحد {price}', { price: formatPrice(c.maxDiscount) }) : null,
    c.minOrder ? t('لطلب {price} أو أكتر', { price: formatPrice(c.minOrder) }) : null,
    c.endsAtUtc ? t('لحد {date}', { date: new Date(c.endsAtUtc).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }) }) : null,
  ].filter(Boolean);
  return terms.length > 0 ? terms.join(' • ') : c.kind === 'FreeDelivery' ? t('توصيل مجاني لأي طلب') : t('خصم على أي طلب');
}

/** "أكواد الخصم": the live coupons as tickets on the home; the customer copies a code and types it at checkout. */
export function HomeCoupons() {
  const coupons = useAvailableCoupons().data ?? [];
  if (coupons.length === 0) return null;
  return (
    <section className="container-site mt-8">
      <h2 className="section-title mb-3">
        <span className="section-title-icon">
          <Tag className="size-4" />
        </span>
        {t('أكواد الخصم')}
      </h2>
      <div className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {coupons.map((c) => (
          <CouponTicket key={c.code} coupon={c} />
        ))}
      </div>
    </section>
  );
}

function CouponTicket({ coupon }: { coupon: AvailableCoupon }) {
  const [copied, setCopied] = useState(false);
  const free = coupon.kind === 'FreeDelivery';
  const amount = free ? t('مجاني') : coupon.kind === 'Percent' ? formatPercent(coupon.value) : formatPrice(coupon.value);

  async function copy() {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      showMessage(t('اتنسخ الكود {code}', { code: coupon.code }));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showMessage(coupon.code);
    }
  }

  return (
    <div className="flex w-[300px] shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-surface shadow-card sm:w-[340px]">
      <div className="flex w-24 shrink-0 flex-col items-center justify-center border-e-2 border-dashed border-line bg-gradient-to-b from-brand-light to-brand text-white">
        <span dir="ltr" className="text-2xl font-extrabold">{amount}</span>
        <span className="text-sm opacity-90">{free ? t('توصيل') : t('خصم')}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5 p-3.5">
        <p className="line-clamp-2 text-sm font-semibold text-ink">{couponTerms(coupon)}</p>
        <span dir="ltr" className="rounded-lg border border-dashed border-brand/40 bg-brand/8 px-3 py-1 font-mono text-base font-extrabold tracking-wider text-brand-ink">
          {coupon.code}
        </span>
        <button type="button" onClick={copy} className="flex items-center gap-1.5 text-sm font-bold text-ink-2 hover:text-brand-ink">
          {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
          {copied ? t('اتنسخ') : t('انسخ الكود')}
        </button>
      </div>
    </div>
  );
}
