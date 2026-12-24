import clsx from 'clsx';
import { AlertCircle, ArrowLeft, ChevronLeft, Info, Loader2, Minus, Plus, Sandwich, ShoppingBag, Store, Trash2, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { useCart, useCartMutations } from '@/api/queries';
import { TabHeader } from '@/components/layout/AppShell';
import { AppImage, Button, EmptyView, ErrorView, Loading, Price, SoftCard, StatusChip } from '@/components/ui';
import { Roll } from '@/components/ui/Roll';
import { LoginRequired } from '@/features/auth/LoginRequired';
import { StoreAvatar } from '@/features/customer/StoreBits';
import { formatPrice } from '@/lib/format';
import { currentLanguage, t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { CART_ISSUE_MESSAGE } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import { useAuth } from '@/store/auth';
import { confirm } from '@/store/ui';
import type { Cart, CartLine, CartStoreGroup } from '@/types';

export function CartPage() {
  const session = useAuth((s) => s.session);
  const cart = useCart();
  const { clear } = useCartMutations();
  const navigate = useNavigate();

  if (!session) {
    return <LoginRequired title={t('السلة')} icon={ShoppingBag} message={t('سجّل دخول عشان تضيف منتجات للسلة وتطلب.')} />;
  }

  const value = cart.data;

  return (
    <div className="pb-10">
      <TabHeader
        title={t('السلة')}
        actions={
          value && value.stores.length > 0 ? (
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-danger hover:bg-danger/10"
              onClick={async () => {
                if (await confirm(t('تفضّي السلة كلها؟'), t('فضّي'))) await runAction(() => clear.mutateAsync());
              }}
            >
              <Trash2 className="size-4" />
              {t('فضّي السلة')}
            </button>
          ) : null
        }
      />
      {value && value.stores.length > 0 && (
        <p className="-mt-1 mb-4 px-4 text-sm text-ink-3">{t('{n} منتج في سلتك', { n: value.itemsCount })}</p>
      )}
      {cart.isLoading ? (
        <Loading />
      ) : cart.isError ? (
        <ErrorView message={(cart.error as Error).message} onRetry={() => cart.refetch()} />
      ) : !value || value.stores.length === 0 ? (
        <EmptyView
          icon={ShoppingBag}
          message={t('السلة فاضية.\nضيف حاجات من أي محل وهتلاقيها هنا.')}
          action={
            <Button size="md" icon={<Store className="size-4" />} onClick={() => navigate('/')}>
              {t('تصفح المحلات')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 px-4 lg:grid-cols-[1fr_380px] lg:items-start">
          <div className="flex flex-col gap-3.5 [&>p]:col-span-full 2xl:grid 2xl:grid-cols-2 2xl:items-start">
            {value.stores.length > 1 && (
              <p className="flex items-center gap-1.5 text-[13px] text-ink-2">
                <Info className="size-4 text-ink-3" />
                {t('طلبك من {n} محلات، وهيوصلك في أوردر واحد.', { n: value.stores.length })}
              </p>
            )}
            {value.stores.map((g) => (
              <StoreGroupCard key={g.storeId} group={g} />
            ))}
          </div>
          <CheckoutBar cart={value} />
        </div>
      )}
    </div>
  );
}

function StoreGroupCard({ group }: { group: CartStoreGroup }) {
  return (
    <SoftCard className="overflow-hidden">
      {/* Who it's from, with a way back to its menu. */}
      <div className="flex items-center gap-3 border-b border-line bg-surface-alt/50 px-4 py-3">
        <StoreAvatar category={{ categoryName: '', categoryIcon: group.categoryIcon }} logoUrl={group.logoUrl} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[16px] font-extrabold text-ink">{group.storeName}</h3>
          <StatusChip label={group.isOpen ? t('مفتوح') : t('مقفول')} color={group.isOpen ? 'var(--color-success)' : 'var(--color-ink-3)'} />
        </div>
        <Link
          to={`/store/${group.storeId}`}
          className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-bold text-brand-ink hover:border-brand"
        >
          <Plus className="size-4" />
          {t('ضيف حاجات تانية')}
        </Link>
      </div>
      <div className="divide-y divide-line px-4">
        {group.lines.map((line) => (
          <LineTile key={line.id} line={line} />
        ))}
      </div>
      <div className="border-t border-line px-4 py-3">
        <div className="flex items-center text-ink-2">
          <span className="text-sm">{t('إجمالي المحل')}</span>
          <span className="flex-1" />
          <span className="font-extrabold text-ink">{formatPrice(group.subtotal)}</span>
        </div>
        {!group.meetsMinimum && group.subtotal > 0 && (
          <div className="mt-2">
            <p className="flex items-start gap-1.5 text-xs text-ink-2">
              <AlertCircle className="size-4 shrink-0 text-warning" />
              {t('ضيف {amount} كمان من المحل ده عشان توصل لأقل طلب ({min})', {
                amount: formatPrice(group.minOrderAmount - group.subtotal),
                min: formatPrice(group.minOrderAmount),
              })}
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-warning/20">
              <div className="h-full bg-warning" style={{ width: `${Math.min(100, (group.subtotal / group.minOrderAmount) * 100)}%` }} />
            </div>
          </div>
        )}
      </div>
    </SoftCard>
  );
}

function LineTile({ line }: { line: CartLine }) {
  const { setQuantity, remove } = useCartMutations();
  const busy = setQuantity.isPending || remove.isPending;
  const orderable = line.issue === 'None';
  const issueText = CART_ISSUE_MESSAGE[line.issue];
  const issue = issueText ? t(issueText) : null;
  const language = currentLanguage();
  const optionNames =
    (language === 'ar'
      ? null
      : ({ en: null, ru: line.optionNamesRu, tr: line.optionNamesTr, it: line.optionNamesIt }[language] ?? line.optionNamesEn)) ?? line.optionNames;

  const dec = () =>
    runAction(() =>
      line.quantity > 1 ? setQuantity.mutateAsync({ itemId: line.id, quantity: line.quantity - 1, note: line.note }) : remove.mutateAsync(line.id),
    );
  const inc = () => runAction(() => setQuantity.mutateAsync({ itemId: line.id, quantity: line.quantity + 1, note: line.note }));

  return (
    <div className={clsx('flex items-center gap-4 py-4', !orderable && 'opacity-55')}>
      <div className="relative grid size-[84px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface-alt text-ink-3">
        <Sandwich className="size-6" />
        <AppImage url={line.imageUrl} fallback={null} className="absolute inset-0" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-extrabold text-ink">{localized(line.productName, line.productNameEn, line.productNameRu, line.productNameTr, line.productNameIt)}</p>
        {optionNames.length > 0 && <p className="text-xs text-ink-2">{optionNames.join(' • ')}</p>}
        {line.note && <p className="text-xs text-ink-3">📝 {line.note}</p>}
        {issue && (
          <div className="mt-1">
            <StatusChip label={issue} color="var(--color-danger)" />
          </div>
        )}
        <p className="mt-1.5 flex items-baseline gap-1.5">
          <Price value={line.lineTotal} className="text-[15px]" />
          {line.quantity > 1 && <span className="text-[11px] text-ink-3">{t('({price} للواحدة)', { price: formatPrice(line.unitPrice) })}</span>}
        </p>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex h-10 items-center rounded-full border border-line bg-surface shadow-[0_2px_8px_rgb(0_0_0/0.06)]">
          <button type="button" aria-label={t('أقل')} disabled={busy} onClick={dec} className="grid h-9 w-[34px] place-items-center text-ink disabled:text-ink-3">
            {line.quantity > 1 ? <Minus className="size-[18px]" /> : <Trash2 className="size-[18px]" />}
          </button>
          <span className="w-[26px] text-center font-extrabold text-ink">
            {busy ? <Loader2 className="mx-auto size-3.5 animate-spin" /> : line.quantity}
          </span>
          <button type="button" aria-label={t('أكتر')} disabled={busy || !orderable} onClick={inc} className="grid h-9 w-[34px] place-items-center text-ink disabled:text-ink-3">
            <Plus className="size-[18px]" />
          </button>
        </div>
        <button type="button" disabled={busy} onClick={() => runAction(() => remove.mutateAsync(line.id))} className="px-2 py-0.5 text-xs font-bold text-ink-3 hover:text-danger">
          {t('شيل')}
        </button>
      </div>
    </div>
  );
}

/** The store is closed now but takes scheduled orders: the cart can be ordered for later. */
export function isSchedulableOnly(cart: Cart): boolean {
  const store = cart.stores[0];
  return (
    cart.stores.length === 1 &&
    store.allowsScheduledOrders &&
    store.lines.some((l) => l.issue === 'StoreClosed') &&
    store.lines.every((l) => l.issue === 'None' || l.issue === 'StoreClosed')
  );
}

function CheckoutBar({ cart }: { cart: Cart }) {
  const schedulableOnly = isSchedulableOnly(cart);
  const hasUnavailable = cart.stores.some((s) => s.lines.some((l) => l.issue !== 'None'));
  const blocker = schedulableOnly
    ? t('المحل مقفول دلوقتي، بس تقدر تطلب لميعاد النهارده أو بكرة')
    : hasUnavailable
      ? t('شيل المنتجات اللي مش متاحة عشان تكمّل')
      : !cart.canCheckout
        ? t('فيه محل لسه ماوصلش لأقل طلب')
        : null;
  const canGo = cart.canCheckout || schedulableOnly;

  return (
    <SoftCard className="hero-wine overflow-hidden rounded-[30px] lg:sticky lg:top-4">
      {/* The wine card: the one loud thing on the page, like the dashboards' hero. */}
      <h2 className="border-b border-line px-5 py-4 text-[17px] font-extrabold text-ink">{t('ملخص الطلب')}</h2>
      <div className="flex flex-col gap-2.5 px-5 py-4 text-[14px]">
        <div className="flex items-center text-ink-2">
          <span>{t('المجموع ({n} منتج)', { n: cart.itemsCount })}</span>
          <span className="flex-1" />
          <span className="font-bold text-ink">{formatPrice(cart.subtotal)}</span>
        </div>
        {!!cart.taxAmount && (
          <div className="flex items-center text-ink-2">
            <span>{t('ضريبة المحل')}</span>
            <span className="flex-1" />
            <span className="font-bold text-ink">{formatPrice(cart.taxAmount)}</span>
          </div>
        )}
        <div className="flex items-center text-ink-2">
          <Truck className="me-1.5 size-4 text-ink-3" />
          <span>{t('التوصيل')}</span>
          <span className="flex-1" />
          <span className="text-[13px] text-ink-3">{t('حسب المسافة')}</span>
        </div>
        <div className="mt-1 flex items-center border-t border-dashed border-line pt-3">
          <span className="font-extrabold text-ink">{t('الإجمالي')}</span>
          <span className="flex-1" />
          <span className="text-[26px] font-extrabold leading-none text-ink tabular-nums">
            <Roll value={formatPrice(cart.subtotal + (cart.taxAmount ?? 0))} />
          </span>
        </div>
        <p className="text-[11.5px] leading-relaxed text-ink-3">{t('سعر التوصيل هتشوفه قبل ما تأكد الطلب.')}</p>
        {blocker && (
          <p className="flex items-start gap-1.5 rounded-xl bg-warning/10 px-3 py-2 text-xs font-semibold text-warning">
            <AlertCircle className="size-4 shrink-0" />
            {blocker}
          </p>
        )}
        <Link to={schedulableOnly ? '/checkout?schedule=1' : '/checkout'} className={clsx('mt-1', !canGo && 'pointer-events-none')}>
          <Button block size="lg" disabled={!canGo} className="justify-between bg-white! text-[#2a0e12]! shadow-none! hover:bg-white/90!">
            <span>{schedulableOnly ? t('اطلب لميعاد') : t('كمّل الطلب')}</span>
            <ArrowLeft className="size-5 ltr:-scale-x-100" />
          </Button>
        </Link>
      </div>
      <Link to="/" className="flex items-center justify-center gap-1 border-t border-line py-3 text-[13px] font-bold text-brand-ink hover:bg-surface-alt/60">
        {t('كمّل تسوّق')}
        <ChevronLeft className="size-4 ltr:-scale-x-100" />
      </Link>
    </SoftCard>
  );
}
