import { PartyPopper, X, RefreshCcw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useParams, useSearchParams } from 'react-router';

import { ordersApi } from '@/api';
import { keys, useMyOrder } from '@/api/queries';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, ErrorView, Loading, SoftCard, StatusChip } from '@/components/ui';
import { dayLabel, formatTime } from '@/lib/format';
import { t, useLanguage } from '@/lib/i18n';
import { orderStatus } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import { RateOrderCard } from '@/features/ratings/Ratings';
import { ChatButton, useChatUnread } from '@/features/chat/chat';
import { confirm } from '@/store/ui';
import type { Order } from '@/types';

import { OrderAddressCard, OrderDriverCard, PrescriptionCard, OrderItemsCard, OrderStoreCard, OrderStatusBadge, OrderTimeline, OrderTotalsCard, canAssignDriver } from './OrderWidgets';

/** Customer view of one order: status, items, totals, address; cancel while pending. */
export function MyOrderPage() {
  const id = Number(useParams().id);
  const order = useMyOrder(id);
  const openChatFromLink = useSearchParams()[0].get('chat') === '1';
  const chatUnread = useChatUnread('customer').data?.orders?.[String(id)] ?? 0;
  const qc = useQueryClient();
  const justPlaced = Boolean((useLocation().state as { justPlaced?: boolean } | null)?.justPlaced);

  async function cancel() {
    const o = order.data!;
    if (!(await confirm(t('تلغي الأوردر #{n}؟', { n: o.number }), t('إلغاء الأوردر')))) return;
    if (await runAction(() => ordersApi.cancelMine(o.id), t('الأوردر اتلغى'))) {
      qc.invalidateQueries({ queryKey: keys.myOrder(id) });
      qc.invalidateQueries({ queryKey: keys.myOrders });
    }
  }

  const o = order.data;

  return (
    <div className="pb-8">
      <PageHeader title={o ? t('أوردر #{n}', { n: o.number }) : t('الأوردر')} />
      {order.isLoading ? (
        <Loading />
      ) : order.isError || !o ? (
        <div className="container-site">
          <ErrorView message={(order.error as Error)?.message ?? t('حصل خطأ')} onRetry={() => order.refetch()} />
        </div>
      ) : (
        // Wide screens: how the order is going and what is in it on one side; the money, the store and the address beside it.
        <div className="container-site grid gap-3 pt-1 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-5">
          <div className="flex min-w-0 flex-col gap-3">
            {justPlaced && (
              <SoftCard className="flex items-center gap-3 bg-success/10 p-4">
                <PartyPopper className="size-7 shrink-0 text-success" />
                <p className="font-bold leading-relaxed text-ink">
                  {o.isCustomOrder ? t('طلبك الخاص وصل! 🎉') : t('طلبك وصل! 🎉')}
                  <br />
                  {o.isCustomOrder ? t('الإدارة هتراجع طلبك الخاص وتحدد تكلفة المنتجات والتوصيل.') : t('الإدارة هتراجعه وتأكده.')}
                </p>
              </SoftCard>
            )}
            <StatusHero order={o} />
            {o.canRate && <RateOrderCard order={o} />}
            <OrderTimeline order={o} />
            {o.driver && canAssignDriver(o) && <OrderDriverCard driver={o.driver} title={t('المندوب اللي هيوصّلك')} />}
            {o.driver && o.status !== 'Cancelled' && (
              <ChatButton thread={{ type: 'order', orderId: id, as: 'customer' }} label={t('شات مع المندوب')} unread={chatUnread} initialOpen={openChatFromLink} />
            )}
            <OrderItemsCard order={o} />
            {o.hasPrescription && <PrescriptionCard mine load={() => ordersApi.myPrescription(o.id)} />}
          </div>

          <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4">
            <OrderTotalsCard order={o} />
            {!o.isCustomOrder && o.stores.map((s) => <OrderStoreCard key={s.storeId} store={s} />)}
            <OrderAddressCard order={o} />
            {o.canCustomerCancel && (
              <div className="mt-1 flex flex-col items-center gap-1.5">
                <Button variant="outline" block className="border-danger/50 text-danger hover:bg-danger/10" icon={<X className="size-5" />} onClick={cancel}>
                  {t('إلغاء الأوردر')}
                </Button>
                <p className="text-xs text-ink-3">{t('تقدر تلغي الأوردر لحد ما المحل يقبله.')}</p>
              </div>
            )}
            {/* When an order can be cancelled and how money comes back. */}
            <a
              href={`https://maridegypt.com/refund${useLanguage.getState().language === 'ar' ? '#ar' : '#en'}`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center justify-center gap-1.5 py-2 text-sm font-bold text-brand-ink hover:underline"
            >
              <RefreshCcw className="size-4" />
              {o.status === 'Delivered' ? t('مشكلة في الطلب؟ سياسة الاسترداد') : t('سياسة الاسترداد والإلغاء')}
            </a>
          </aside>
        </div>
      )}
    </div>
  );
}

/** Where the order stands, in its status's color: the icon, the line for the customer, when it was placed. */
function StatusHero({ order }: { order: Order }) {
  const meta = orderStatus(order.status);
  return (
    <SoftCard className="relative isolate flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden p-4 md:p-5">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -end-10 -top-16 -z-10 size-48 rounded-full blur-3xl"
        style={{ background: `color-mix(in srgb, ${meta.color} 30%, transparent)` }}
      />
      <span
        className="grid size-14 shrink-0 place-items-center rounded-2xl"
        style={{ background: `color-mix(in srgb, ${meta.color} 18%, transparent)`, color: meta.color }}
      >
        <meta.Icon className="size-7" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="text-lg font-extrabold leading-snug text-ink md:text-[22px]">{t(meta.customerMessage)}</h2>
        <p className="mt-0.5 text-[13px] font-medium text-ink-3">
          {dayLabel(order.createdUtc)} • {formatTime(order.createdUtc)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {order.isCustomOrder && <StatusChip label={t('طلب خاص')} color="var(--color-custom)" />}
        <OrderStatusBadge status={order.status} />
      </div>
    </SoftCard>
  );
}
