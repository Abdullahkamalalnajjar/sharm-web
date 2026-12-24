import { ReceiptText, Store } from 'lucide-react';
import { useNavigate } from 'react-router';

import { useMyOrders } from '@/api/queries';
import { TabHeader } from '@/components/layout/AppShell';
import { Button, EmptyView, ErrorView, Loading, SectionHeader } from '@/components/ui';
import { LoginRequired } from '@/features/auth/LoginRequired';
import { t } from '@/lib/i18n';
import { orderStatus } from '@/lib/meta';
import { useAuth } from '@/store/auth';

import { OrderSummaryCard } from './OrderWidgets';

/** The customer's orders: running ones first, then past ones. */
export function MyOrdersPage() {
  const session = useAuth((s) => s.session);
  const orders = useMyOrders();
  const navigate = useNavigate();

  if (!session) return <LoginRequired title={t('طلباتي')} icon={ReceiptText} message={t('سجّل دخول عشان تطلب وتتابع طلباتك.')} />;

  const list = orders.data ?? [];
  const active = list.filter((o) => orderStatus(o.status).isActive);
  const past = list.filter((o) => !orderStatus(o.status).isActive);

  return (
    <div className="px-4 pb-8">
      <div className="-mx-4">
        <TabHeader title={t('طلباتي')} />
      </div>
      {orders.isLoading ? (
        <Loading />
      ) : orders.isError ? (
        <ErrorView message={(orders.error as Error).message} onRetry={() => orders.refetch()} />
      ) : list.length === 0 ? (
        <EmptyView
          icon={ReceiptText}
          message={t('لسه ماطلبتش حاجة.\nأول طلب هيظهر هنا.')}
          action={
            <Button size="md" icon={<Store className="size-4" />} onClick={() => navigate('/')}>
              {t('اطلب دلوقتي')}
            </Button>
          }
        />
      ) : (
        <>
          {active.length > 0 && (
            <>
              <SectionHeader title={t('شغالة دلوقتي')} pill={`${active.length}`} className="pt-2" />
              <div className="grid gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
                {active.map((o) => (
                  <OrderSummaryCard key={o.id} order={o} onClick={() => navigate(`/orders/${o.id}`)} />
                ))}
              </div>
            </>
          )}
          {past.length > 0 && (
            <>
              <SectionHeader title={t('طلبات سابقة')} />
              <div className="grid gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
                {past.map((o) => (
                  <OrderSummaryCard key={o.id} order={o} onClick={() => navigate(`/orders/${o.id}`)} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
