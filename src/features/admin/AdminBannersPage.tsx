import clsx from 'clsx';
import { ExternalLink, Gift, ImageIcon, Megaphone, MousePointerClick, Pencil, Plus, Store as StoreIcon, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api, errorMessage } from '@/api/client';
import { useAdminOffers, useAdminStores } from '@/api/queries';
import { AppImage, Button, Chip, EmptyView, ErrorView, InlineError, Loading, Sheet, SoftCard, StatusChip, Switch, TextField } from '@/components/ui';
import { ImagePickerField, noImageEdit, type ImageEdit } from '@/features/owner/ImagePicker';
import { formatOrderDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { runAction } from '@/lib/run-action';
import { confirm, showMessage } from '@/store/ui';
import { TitleWords } from '@/components/layout/AppShell';

/** A paid ad banner on the customer home, as the admin manages it (GET /api/admin/banners). */
interface AdminBanner {
  id: number;
  title: string;
  imageUrl: string;
  offerId: number | null;
  offerTitle: string | null;
  storeId: number | null;
  storeName: string | null;
  linkUrl: string | null;
  startsAtUtc: string | null;
  endsAtUtc: string | null;
  displayOrder: number;
  isActive: boolean;
  isLive: boolean;
  clicks: number;
  createdUtc: string;
  /** Why an on, in-date banner still doesn't show; null when nothing hides it. */
  hiddenReason?: 'OfferHidden' | 'StoreNotActive' | null;
}

const bannersKey = ['admin', 'banners'] as const;

const utc = (s: string) => new Date(s.endsWith('Z') || s.includes('+') ? s : `${s}Z`).getTime();

function bannerState(b: AdminBanner): { label: string; color: string } {
  const now = Date.now();
  if (!b.isActive) return { label: t('موقوف'), color: 'var(--color-ink-3)' };
  if (b.startsAtUtc && utc(b.startsAtUtc) > now) return { label: t('لسه مبدأش'), color: 'var(--color-warning)' };
  if (b.endsAtUtc && utc(b.endsAtUtc) <= now) return { label: t('خلص'), color: 'var(--color-danger)' };
  if (b.hiddenReason === 'OfferHidden') return { label: t('مخفي: العرض متوقف'), color: 'var(--color-warning)' };
  if (b.hiddenReason === 'StoreNotActive') return { label: t('مخفي: المحل موقوف'), color: 'var(--color-warning)' };
  return { label: t('ظاهر'), color: 'var(--color-success)' };
}

/** The paid ads banners at the top of the customer home: add, edit, order, turn on / off, and taps. */
export function AdminBannersPage() {
  const qc = useQueryClient();
  const banners = useQuery({ queryKey: bannersKey, queryFn: () => api.get<AdminBanner[]>('/api/admin/banners') });
  const [editing, setEditing] = useState<AdminBanner | null | undefined>(undefined); // undefined = closed, null = new

  const refresh = () => qc.invalidateQueries({ queryKey: bannersKey });
  const all = banners.data ?? [];
  const nextOrder = all.reduce((m, b) => Math.max(m, b.displayOrder + 1), 0);

  async function toggle(b: AdminBanner) {
    const ok = await runAction(
      () => api.put(`/api/admin/banners/${b.id}/active`, { isActive: !b.isActive }),
      b.isActive ? t('البانر اتوقف') : t('البانر اشتغل'),
    );
    if (ok) refresh();
  }

  return (
    <div className="pb-28 md:pb-8">
      <div className="flex flex-wrap items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),10px)] md:pt-6">
        <div className="min-w-0 flex-1">
          <h1 className="page-title"><TitleWords text={t('بانرات الإعلانات')} /></h1>
          <p className="text-[13px] font-medium text-ink-3">{t('بتظهر في أول الرئيسية عند الزبون بالترتيب ده (الرقم الأصغر الأول).')}</p>
        </div>
        <Button size="md" icon={<Plus className="size-4" />} title={t('بانر جديد')} onClick={() => setEditing(null)}>
          <span className="hidden sm:inline">{t('بانر جديد')}</span>
        </Button>
      </div>

      <div className="px-4 pt-4">
        {banners.isLoading ? (
          <Loading />
        ) : banners.isError ? (
          <ErrorView message={(banners.error as Error).message} onRetry={() => banners.refetch()} />
        ) : all.length === 0 ? (
          <EmptyView icon={Megaphone} message={t('مفيش بانرات لسه.\nضيف أول إعلان يظهر في أول الرئيسية.')} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {all.map((b) => {
              const state = bannerState(b);
              return (
                <SoftCard key={b.id} className={clsx('flex flex-col overflow-hidden !p-0', !b.isActive && 'opacity-75')}>
                  <button type="button" onClick={() => setEditing(b)} className="relative block aspect-[2.1] w-full bg-surface-alt">
                    <AppImage url={b.imageUrl} alt={b.title} fallback={<ImageIcon className="m-auto size-8 text-ink-3" />} className="absolute inset-0" />
                    <span className="absolute start-2 top-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-extrabold text-white tabular-nums">#{b.displayOrder}</span>
                  </button>
                  <div className="flex flex-1 flex-col gap-1 p-3.5">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-extrabold text-ink">{b.title}</span>
                      <StatusChip label={state.label} color={state.color} />
                    </div>
                    <span className="inline-flex items-center gap-1.5 truncate text-[13px] text-ink-2">
                      {b.offerId ? <Gift className="size-3.5 shrink-0" /> : b.storeId ? <StoreIcon className="size-3.5 shrink-0" /> : b.linkUrl ? <ExternalLink className="size-3.5 shrink-0" /> : null}
                      <span className="truncate" dir={b.linkUrl && !b.storeId && !b.offerId ? 'ltr' : undefined}>
                        {b.offerTitle ?? b.storeName ?? b.linkUrl ?? t('من غير رابط')}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 text-xs font-semibold text-ink-3">
                      <span className="inline-flex items-center gap-1">
                        <MousePointerClick className="size-3.5" />
                        {t('{n} ضغطة', { n: b.clicks })}
                      </span>
                      {b.endsAtUtc && <span>{`${t('لحد')} ${formatOrderDate(b.endsAtUtc)}`}</span>}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 border-t border-line bg-surface-alt/60 px-3 py-2">
                    <Switch checked={b.isActive} onChange={() => toggle(b)} label={b.isActive ? t('إيقاف') : t('تشغيل')} />
                    <span className="text-[13px] text-ink-2">{b.isActive ? t('مفعّل') : t('موقوف')}</span>
                    <span className="flex-1" />
                    <button type="button" onClick={() => setEditing(b)} className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold text-ink-2 hover:bg-surface hover:text-ink">
                      <Pencil className="size-4" />
                      {t('تعديل')}
                    </button>
                  </div>
                </SoftCard>
              );
            })}
          </div>
        )}
      </div>

      <BannerFormSheet
        key={editing === undefined ? 'closed' : (editing?.id ?? 'new')}
        open={editing !== undefined}
        banner={editing ?? null}
        nextOrder={nextOrder}
        onClose={() => setEditing(undefined)}
        onSaved={refresh}
      />
    </div>
  );
}

/** An ISO UTC time as the value of a datetime-local input (the admin's own time zone). */
function toLocalInput(value: string | null): string {
  if (!value) return '';
  const d = new Date(utc(value));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fromLocalInput = (value: string): string | null => (value ? new Date(value).toISOString() : null);

type Target = 'offer' | 'store' | 'link' | 'none';

function BannerFormSheet({
  open,
  banner,
  nextOrder,
  onClose,
  onSaved,
}: {
  open: boolean;
  banner: AdminBanner | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = banner === null;
  const stores = useAdminStores();
  const offers = useAdminOffers();
  const [title, setTitle] = useState(banner?.title ?? '');
  const [image, setImage] = useState<ImageEdit>(noImageEdit);
  const [target, setTarget] = useState<Target>(!banner || banner.offerId ? 'offer' : banner.storeId ? 'store' : banner.linkUrl ? 'link' : 'none');
  const [offerId, setOfferId] = useState<number | null>(banner?.offerId ?? null);
  const [storeId, setStoreId] = useState<number | null>(banner?.storeId ?? null);
  const [link, setLink] = useState(banner?.linkUrl ?? '');
  const [order, setOrder] = useState(String(banner?.displayOrder ?? nextOrder));
  const [startsAt, setStartsAt] = useState(toLocalInput(banner?.startsAtUtc ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(banner?.endsAtUtc ?? null));
  const [isActive, setIsActive] = useState(banner?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError(t('اكتب اسم للإعلان'));
    if (image.kind !== 'picked' && !banner) return setError(t('اختار صورة البانر'));
    if (target === 'offer' && !offerId) return setError(t('اختار العرض'));
    if (target === 'store' && !storeId) return setError(t('اختار المحل'));
    if (target === 'link' && !/^https?:\/\//i.test(link.trim())) return setError(t('اكتب رابط كامل يبدأ بـ https://'));
    setBusy(true);
    setError(null);
    try {
      const imageUrl =
        image.kind === 'picked' ? (await api.upload<{ imageUrl: string }>('/api/admin/banners/image', image.file)).imageUrl : banner!.imageUrl;
      const input = {
        title: title.trim(),
        imageUrl,
        offerId: target === 'offer' ? offerId : null,
        storeId: target === 'store' ? storeId : null,
        linkUrl: target === 'link' ? link.trim() : null,
        startsAtUtc: fromLocalInput(startsAt),
        endsAtUtc: fromLocalInput(endsAt),
        displayOrder: Number(order) || 0,
        isActive,
      };
      if (isNew) await api.post('/api/admin/banners', input);
      else await api.put(`/api/admin/banners/${banner.id}`, input);
      showMessage(isNew ? t('البانر اتضاف') : t('البانر اتحفظ'));
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!banner || !(await confirm(t('تمسح البانر ده؟'), t('مسح')))) return;
    if (await runAction(() => api.delete(`/api/admin/banners/${banner.id}`), t('البانر اتمسح'))) {
      onSaved();
      onClose();
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={isNew ? t('بانر جديد') : t('تعديل البانر')} wide>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <ImagePickerField
          label={t('صورة البانر')}
          currentUrl={banner?.imageUrl}
          edit={image}
          onChange={setImage}
          placeholderIcon={ImageIcon}
          aspect="aspect-[2.1]"
          removable={false}
        />
        <p className="-mt-1 text-xs text-ink-3">{t('صورة عريضة، مقاس 1260×600 تقريباً')}</p>
        <TextField name="title" label={t('اسم الإعلان')} placeholder={t('مثلاً: إعلان بيتزا هت - ديسمبر')} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />

        <p className="text-sm font-bold text-ink-2">{t('لما الزبون يدوس عليه')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip selected={target === 'offer'} onClick={() => setTarget('offer')}>{t('عرض')}</Chip>
          <Chip selected={target === 'store'} onClick={() => setTarget('store')}>{t('محل')}</Chip>
          <Chip selected={target === 'link'} onClick={() => setTarget('link')}>{t('رابط')}</Chip>
          <Chip selected={target === 'none'} onClick={() => setTarget('none')}>{t('ولا حاجة')}</Chip>
        </div>
        {target === 'offer' && (
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-ink-2">{t('العرض اللي في الصورة')}</span>
            <select className="field" value={offerId ?? ''} onChange={(e) => setOfferId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">{t('اختار العرض')}</option>
              {(offers.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.storeName ? `${o.title} • ${o.storeName}` : o.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {target === 'store' && (
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-ink-2">{t('المحل')}</span>
            <select className="field" value={storeId ?? ''} onChange={(e) => setStoreId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">{t('اختار المحل')}</option>
              {(stores.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {target === 'link' && <TextField name="link" label={t('رابط')} placeholder="https://" ltr value={link} onChange={(e) => setLink(e.target.value)} />}

        <TextField name="order" type="number" inputMode="numeric" ltr label={t('الترتيب')} hint={t('الرقم الأصغر يظهر الأول')} value={order} onChange={(e) => setOrder(e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="starts" type="datetime-local" ltr label={t('يبدأ من - اختياري')} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          <TextField name="ends" type="datetime-local" ltr label={t('ينتهي في - اختياري')} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-surface-alt px-3 py-2.5">
          <span className="flex-1 font-bold text-ink">{t('البانر ظاهر')}</span>
          <Switch checked={isActive} onChange={setIsActive} label={t('البانر ظاهر')} />
        </div>

        {error && <InlineError message={error} />}
        <div className="mt-1 flex gap-2">
          {!isNew && (
            <Button type="button" variant="outline" icon={<Trash2 className="size-4" />} onClick={remove} className="text-danger">
              {t('مسح')}
            </Button>
          )}
          <Button type="submit" loading={busy} block>
            {isNew ? t('إضافة البانر') : t('حفظ')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
