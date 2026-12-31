import clsx from 'clsx';
import {
  Apple,
  Banknote,
  Circle,
  CircleDot,
  Coffee,
  Croissant,
  LogIn,
  Lock,
  MapPinPlus,
  Package,
  Pill,
  Send,
  ShoppingBasket,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { ordersApi } from '@/api';
import { errorMessage } from '@/api/client';
import { keys, useAddresses } from '@/api/queries';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, EmptyView, ErrorView, IconWell, InlineError, Loading, SoftCard, TextArea } from '@/components/ui';
import { AddressFormSheet } from '@/features/addresses/AddressForm';
import { addressIcon } from '@/features/customer/DeliveryPicker';
import { addressDetails } from '@/lib/format';
import { t } from '@/lib/i18n';
import { isSignedIn, useAuth } from '@/store/auth';
import { showMessage, useLoginPrompt, useToasts } from '@/store/ui';
import type { Address } from '@/types';

import { CUSTOM_ORDER_LOGIN_REASON } from './Showcase';

// Arabic source texts; shown with t(...). The labels (and their translations) end with an emoji from the
// older design: the tile shows `icon` instead, and `plain` drops the emoji.
const SUGGESTIONS: { label: string; prompt: string; icon: LucideIcon }[] = [
  { label: 'صيدلية 💊', prompt: 'من صيدلية: ', icon: Pill },
  { label: 'سوبرماركت 🛒', prompt: 'من سوبرماركت: ', icon: ShoppingBasket },
  { label: 'مخبز وحلواني 🥐', prompt: 'من مخبز: ', icon: Croissant },
  { label: 'خضار وفواكه 🍎', prompt: 'من محل خضار وفواكه: ', icon: Apple },
  { label: 'توصيل أمانة / طرد 📦', prompt: 'استلام طرد أو أمانة من: ', icon: Package },
  { label: 'كافيه أو مشروبات ☕', prompt: 'من كافيه: ', icon: Coffee },
];

const plain = (text: string) => text.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();

const STEPS = [
  { title: 'اكتب طلبك وعنوانك', text: 'اكتب التفاصيل والمكان بالتحديد' },
  { title: 'مراجعة وتحديد السعر', text: 'الإدارة بتحدد سعر المنتجات والتوصيل' },
  { title: 'استلام ودفع كاش', text: 'المندوب هيوصله وتدفع كاش عند الاستلام' },
];

export function CustomOrderPage() {
  const addresses = useAddresses();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const openLogin = useLoginPrompt((s) => s.open);
  const toast = useToasts((s) => s.show);

  const [addressId, setAddressId] = useState<number | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const signedIn = useAuth((s) => s.session !== null);

  const list = addresses.data ?? [];
  const selected = list.find((a) => a.id === addressId) ?? list.find((a) => a.isDefault) ?? list[0];

  function applySuggestion(prefix: string) {
    if (!details.trim()) {
      setDetails(prefix);
    } else if (!details.includes(prefix)) {
      setDetails((prev) => `${prev.trim()}\n${prefix}`);
    }
  }

  async function submit() {
    if (!isSignedIn()) {
      openLogin(t('سجّل دخول عشان ترسل طلبك الخاص وتتابعه.'));
      return;
    }
    if (!selected) {
      setError(t('من فضلك اختار عنوان التوصيل أو ضيف عنوان جديد'));
      return;
    }
    if (!details.trim() || details.trim().length < 5) {
      setError(t('اكتب تفاصيل طلبك بالتفصيل (اسم المحل والمنتجات المطلوبة)'));
      return;
    }

    setError(null);
    setPlacing(true);
    try {
      const orderId = await ordersApi.placeCustom(selected.id, details.trim());
      qc.invalidateQueries({ queryKey: keys.myOrders });
      toast(t('تم إرسال طلبك الخاص بنجاح! 🎉'));
      navigate(`/orders/${orderId}`, { replace: true, state: { justPlaced: true } });
    } catch (e) {
      const msg = errorMessage(e);
      setError(msg);
      showMessage(msg, true);
      setPlacing(false);
    }
  }

  // Opened directly by a guest: ask to sign in instead of a form that can't be sent.
  if (!signedIn)
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title={t('طلب خاص')} subtitle={t('اطلب أي حاجة من أي مكان في شرم')} />
        <EmptyView
          icon={Lock}
          message={t('سجّل دخول الأول\n{reason}', { reason: t(CUSTOM_ORDER_LOGIN_REASON) })}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="md" icon={<LogIn className="size-4" />} onClick={() => navigate('/login', { state: { from: '/custom-order' } })}>
                {t('تسجيل الدخول')}
              </Button>
              <Button size="md" variant="outline" onClick={() => navigate('/signup')}>
                {t('حساب جديد')}
              </Button>
            </div>
          }
        />
      </div>
    );

  return (
    <div className="pb-6">
      <PageHeader title={t('طلب خاص')} subtitle={t('اطلب أي حاجة من أي مكان في شرم')} />

      {/* Wide screens: the request on one side; where it goes, how it is paid and the send button beside it. */}
      <div className="container-site grid gap-5 pt-2 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-5">
          {/* What the service is, and its three steps */}
          <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-light via-brand to-brand-dark p-5 text-white shadow-brand md:p-7">
            <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-20 -z-10 size-64 rounded-full bg-white/12 blur-2xl" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -start-10 -z-10 size-64 rounded-full bg-accent/25 blur-3xl" />
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 md:size-14">
                <Sparkles className="size-6 text-highlight md:size-7" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-highlight">{t('خدمة التوصيل السريع')}</span>
                <h2 className="mt-2 text-xl font-black leading-snug md:text-[26px]">{t('محتاج حاجة مش في القايمة؟')}</h2>
                <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-white/85 md:text-[15px]">
                  {t('صيدلية، سوبرماركت، مطعم، أو أي غرض محتاجه في شرم الشيخ... اكتبلنا تفاصيله وهنبعتلك مندوب يجيبه لحد عندك.')}
                </p>
              </div>
            </div>
            <ol className="mt-5 grid gap-2.5 sm:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex items-start gap-2.5 rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[13px] font-black text-brand">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-extrabold leading-snug">{t(step.title)}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-white/75">{t(step.text)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* The request: a quick start, then the text */}
          <SoftCard className="p-4 md:p-6">
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-extrabold text-ink md:text-xl">{t('تفاصيل طلبك')}</h2>
              <span className="pill bg-brand/15 text-brand-ink">{t('مطلوب')}</span>
            </div>

            <p className="mb-2 mt-4 text-xs font-extrabold text-ink-3">{t('أفكار سريعة للطلب:')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => applySuggestion(t(s.prompt))}
                  className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface-alt/60 p-2.5 text-start transition-colors hover:border-brand hover:bg-brand/8"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand-ink">
                    <s.icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 truncate text-[13px] font-bold text-ink">{plain(t(s.label))}</span>
                </button>
              ))}
            </div>

            <label htmlFor="custom-request-details" className="mb-2 mt-5 block text-xs font-bold text-ink-2">
              {t('اكتب المحل أو المكان والمنتجات اللي محتاجها بالكميات:')}
            </label>
            <TextArea
              id="custom-request-details"
              name="requestDetails"
              rows={6}
              maxLength={1000}
              autoFocus
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t('مثال: من صيدلية العزبي في خليج نعمة: علبة بنادول أزرق وشريط فيتامين سي فوار... أو: محتاج طلب من سوبرماركت كذا كذا')}
              className="text-sm"
            />
            <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink-3">
              <span>{t('كل ما تكتب تفاصيل أوضح، المندوب هيوصلك أسرع')}</span>
              <span dir="ltr" className="shrink-0">
                {details.length} / 1000
              </span>
            </div>
          </SoftCard>
        </div>

        {/* Where it goes, how it is paid, and send. Stays in view beside the request on wide screens. */}
        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 text-[17px] font-extrabold text-ink md:text-xl">{t('عنوان التوصيل')}</h2>
            <button type="button" onClick={() => setFormOpen(true)} className="text-[13px] font-bold text-brand-ink hover:underline">
              {t('إضافة عنوان جديد')}
            </button>
          </div>
          {addresses.isLoading ? (
            <Loading className="py-4" />
          ) : addresses.isError ? (
            <ErrorView message={(addresses.error as Error).message} onRetry={() => addresses.refetch()} />
          ) : list.length === 0 ? (
            <SoftCard as="button" onClick={() => setFormOpen(true)} className="flex w-full items-center gap-3 p-4 text-start">
              <IconWell icon={MapPinPlus} filled />
              <div className="flex-1">
                <span className="block font-bold text-ink">{t('ضيف عنوان التوصيل الأول')}</span>
                <span className="block text-xs text-ink-3">{t('عشان المندوب يعرف هيوصلك فين')}</span>
              </div>
            </SoftCard>
          ) : (
            <div className="flex flex-col gap-2">
              {list.map((a) => (
                <AddressOption key={a.id} address={a} selected={a.id === selected?.id} onSelect={() => setAddressId(a.id)} />
              ))}
            </div>
          )}

          <SoftCard className="mt-1 flex items-center gap-3 p-3.5">
            <IconWell icon={Banknote} color="var(--color-success)" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">{t('الدفع كاش عند الاستلام')}</p>
              <p className="text-xs text-ink-3">{t('بتدفع قيمة المنتجات والتوصيل للمندوب لما يوصل')}</p>
            </div>
            <span className="pill bg-success/15 text-xs font-bold text-success">{t('كاش')}</span>
          </SoftCard>

          {error && <InlineError message={error} />}

          {/* In the page, not floating: on phones a fixed bar would sit on the bottom tabs. */}
          <Button
            block
            size="lg"
            loading={placing}
            disabled={!selected && list.length > 0}
            icon={<Send className="size-4 rtl:-scale-x-100" />}
            onClick={submit}
            className="mt-1"
          >
            {t('إرسال الطلب الخاص')}
          </Button>
        </aside>
      </div>

      <AddressFormSheet open={formOpen} onClose={() => setFormOpen(false)} onSaved={(a) => setAddressId(a.id)} />
    </div>
  );
}

function AddressOption({ address, selected, onSelect }: { address: Address; selected: boolean; onSelect: () => void }) {
  const Icon = addressIcon(address.label);
  const details = addressDetails(address);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={clsx(
        'card flex w-full items-center gap-3 p-3.5 text-start transition-all',
        selected ? 'border-brand ring-2 ring-brand/15 shadow-sm' : 'hover:border-surface-high',
      )}
    >
      <IconWell icon={Icon} size={42} filled={selected} />
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-ink">{t(address.label)}</span>
        <span className="line-clamp-2 text-[13px] text-ink-2">{[address.addressLine, details].filter(Boolean).join(' • ')}</span>
      </span>
      {selected ? <CircleDot className="size-6 text-brand-ink shrink-0" /> : <Circle className="size-6 text-ink-3 shrink-0" />}
    </button>
  );
}
