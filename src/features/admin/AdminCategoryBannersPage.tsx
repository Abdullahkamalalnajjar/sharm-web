import clsx from 'clsx';
import { EyeOff, ImageIcon, LayoutGrid, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api, errorMessage } from '@/api/client';
import { useAdminStoreCategories } from '@/api/queries';
import { AppImage, Button, Chip, EmptyView, ErrorView, InlineError, Loading, Sheet, SoftCard, StatusChip, Switch, TextField } from '@/components/ui';
import { ImagePickerField, noImageEdit, type ImageEdit } from '@/features/owner/ImagePicker';
import { PlatformProductsPicker, SelectedProducts } from '@/features/owner/OfferEditor';
import { t } from '@/lib/i18n';
import { runAction } from '@/lib/run-action';
import { confirm, showMessage } from '@/store/ui';
import type { OfferProductSummary, StoreCategory } from '@/types';
import { TitleWords } from '@/components/layout/AppShell';

/** A banner on a store category's page, as the admin manages it (GET /api/admin/category-banners). */
interface CategoryBanner {
  id: number;
  storeCategoryId: number;
  categoryName: string;
  title: string;
  titleEn: string | null;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
  products: OfferProductSummary[];
  createdUtc: string;
  /** Its products customers don't see (store not active, or their menu section hidden). */
  hiddenProductIds?: number[];
}

/** On, but every product is hidden from customers: the banner doesn't show at all. */
const allHidden = (b: CategoryBanner) => b.products.length > 0 && (b.hiddenProductIds?.length ?? 0) >= b.products.length;

function bannerState(b: CategoryBanner): { label: string; color: string } {
  if (!b.isActive) return { label: t('موقوف'), color: 'var(--color-ink-3)' };
  if (allHidden(b)) return { label: t('مخفي: المنتجات مش ظاهرة'), color: 'var(--color-warning)' };
  return { label: t('ظاهر'), color: 'var(--color-success)' };
}

// The backend's limits.
const MAX_PER_CATEGORY = 3;
const MAX_PRODUCTS = 30;

const bannersKey = ['admin', 'category-banners'] as const;

/** Every category, main ones first, each followed by its sub-categories ("مطاعم ← بيتزا"). */
function flatCategories(list: StoreCategory[]): { id: number; label: string }[] {
  const out: { id: number; label: string }[] = [];
  for (const c of list.filter((c) => !c.parentId)) {
    out.push({ id: c.id, label: c.name });
    for (const s of c.subCategories ?? list.filter((x) => x.parentId === c.id)) out.push({ id: s.id, label: `${c.name} ← ${s.name}` });
  }
  return out;
}

/**
 * Banners at the top of each store category's page (مطاعم، ماركت، مخبوزات...): a picture with products picked
 * from the stores under it. Up to 3 per category. Not offers: the products keep their prices.
 */
export function AdminCategoryBannersPage() {
  const qc = useQueryClient();
  const banners = useQuery({ queryKey: bannersKey, queryFn: () => api.get<CategoryBanner[]>('/api/admin/category-banners') });
  const categories = useAdminStoreCategories();
  const options = useMemo(() => flatCategories(categories.data ?? []), [categories.data]);
  const [filter, setFilter] = useState<number | null>(null);
  const [editing, setEditing] = useState<CategoryBanner | null | undefined>(undefined); // undefined = closed, null = new

  const refresh = () => qc.invalidateQueries({ queryKey: bannersKey });
  const all = banners.data ?? [];
  const countIn = (id: number) => all.filter((b) => b.storeCategoryId === id).length;
  const shown = filter === null ? all : all.filter((b) => b.storeCategoryId === filter);
  // Grouped by category, in the categories' order.
  const groups = options
    .map((c) => ({ ...c, banners: shown.filter((b) => b.storeCategoryId === c.id) }))
    .filter((g) => g.banners.length > 0);
  const full = filter !== null && countIn(filter) >= MAX_PER_CATEGORY;

  async function remove(b: CategoryBanner) {
    if (!(await confirm(t('تمسح البانر "{title}"؟', { title: b.title }), t('مسح')))) return;
    if (await runAction(() => api.delete(`/api/admin/category-banners/${b.id}`), t('البانر اتمسح'))) refresh();
  }

  async function toggle(b: CategoryBanner) {
    const ok = await runAction(
      () => api.put(`/api/admin/category-banners/${b.id}/active`, { isActive: !b.isActive }),
      b.isActive ? t('البانر اتوقف') : t('البانر اشتغل'),
    );
    if (ok) refresh();
  }

  return (
    <div className="pb-28 md:pb-8">
      <div className="flex flex-wrap items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),10px)] md:pt-6">
        <div className="min-w-0 flex-1">
          <h1 className="page-title"><TitleWords text={t('بانرات الأقسام')} /></h1>
          <p className="text-[13px] font-medium text-ink-3">
            {t('صورة وتحتها منتجات من المحلات، بتظهر في أول صفحة القسم عند الزبون. لحد {n} بانرات في كل قسم.', { n: MAX_PER_CATEGORY })}
          </p>
        </div>
        <Button size="md" icon={<Plus className="size-4" />} title={t('بانر جديد')} disabled={full} onClick={() => setEditing(null)}>
          <span className="hidden sm:inline">{t('بانر جديد')}</span>
        </Button>
      </div>

      {options.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pt-4 pb-1">
          <Chip selected={filter === null} onClick={() => setFilter(null)}>
            {t('الكل')}
          </Chip>
          {options.map((c) => {
            const n = countIn(c.id);
            return (
              <Chip key={c.id} selected={filter === c.id} onClick={() => setFilter(c.id)}>
                <span className="whitespace-nowrap">
                  {c.label}
                  <span className="ms-1 font-semibold text-ink-3 tabular-nums">
                    {n}/{MAX_PER_CATEGORY}
                  </span>
                </span>
              </Chip>
            );
          })}
        </div>
      )}

      <div className="px-4 pt-4">
        {banners.isLoading || categories.isLoading ? (
          <Loading />
        ) : banners.isError ? (
          <ErrorView message={(banners.error as Error).message} onRetry={() => banners.refetch()} />
        ) : groups.length === 0 ? (
          <EmptyView icon={LayoutGrid} message={t('مفيش بانرات في القسم ده لسه.\nضيف صورة وتحتها المنتجات اللي عايزها تظهر.')} />
        ) : (
          <div className="flex flex-col gap-6">
            {groups.map((g) => (
              <section key={g.id}>
                <h2 className="mb-2.5 flex items-center gap-2 text-base font-extrabold text-ink">
                  {g.label}
                  <span className="text-sm font-semibold text-ink-3 tabular-nums">
                    {g.banners.length}/{MAX_PER_CATEGORY}
                  </span>
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {g.banners.map((b) => (
                    <SoftCard key={b.id} className={clsx('flex flex-col overflow-hidden !p-0', !b.isActive && 'opacity-75')}>
                      <button type="button" onClick={() => setEditing(b)} className="relative block aspect-[2.1] w-full bg-surface-alt">
                        <AppImage url={b.imageUrl} alt={b.title} fallback={<ImageIcon className="m-auto size-8 text-ink-3" />} className="absolute inset-0" />
                        <span className="absolute start-2 top-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-extrabold text-white tabular-nums">#{b.displayOrder}</span>
                      </button>
                      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate font-extrabold text-ink">{b.title}</span>
                          <StatusChip {...bannerState(b)} />
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
                          <Package className="size-3.5 shrink-0" />
                          {t('{n} منتج', { n: b.products.length })}
                        </span>
                        {(b.hiddenProductIds?.length ?? 0) > 0 && <HiddenProductsNote banner={b} />}
                        {b.products.length > 0 && (
                          <div className="flex -space-x-2 rtl:space-x-reverse">
                            {b.products.slice(0, 6).map((p) => (
                              <span key={p.id} className="size-8 overflow-hidden rounded-lg border-2 border-surface bg-surface-alt" title={`${p.name} • ${p.storeName}`}>
                                <AppImage url={p.imageUrl} alt={p.name} fallback={<Package className="m-auto size-4 text-ink-3" />} className="size-full" />
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 border-t border-line bg-surface-alt/60 px-3 py-2">
                        <Switch checked={b.isActive} onChange={() => toggle(b)} label={b.isActive ? t('إيقاف') : t('تشغيل')} />
                        <span className="text-[13px] text-ink-2">{b.isActive ? t('مفعّل') : t('موقوف')}</span>
                        <span className="flex-1" />
                        <button
                          type="button"
                          onClick={() => setEditing(b)}
                          className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold text-ink-2 hover:bg-surface hover:text-ink"
                        >
                          <Pencil className="size-4" />
                          {t('تعديل')}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(b)}
                          aria-label={t('مسح')}
                          title={t('مسح')}
                          className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold text-danger hover:bg-danger/10"
                        >
                          <Trash2 className="size-4" />
                          {t('مسح')}
                        </button>
                      </div>
                    </SoftCard>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <CategoryBannerSheet
        key={editing === undefined ? 'closed' : (editing?.id ?? 'new')}
        open={editing !== undefined}
        banner={editing ?? null}
        categories={options}
        initialCategory={filter}
        countIn={countIn}
        onClose={() => setEditing(undefined)}
        onSaved={refresh}
      />
    </div>
  );
}

function CategoryBannerSheet({
  open,
  banner,
  categories,
  initialCategory,
  countIn,
  onClose,
  onSaved,
}: {
  open: boolean;
  banner: CategoryBanner | null;
  categories: { id: number; label: string }[];
  initialCategory: number | null;
  countIn: (categoryId: number) => number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = banner === null;
  const [categoryId, setCategoryId] = useState<number | null>(banner?.storeCategoryId ?? initialCategory);
  const [title, setTitle] = useState(banner?.title ?? '');
  const [titleEn, setTitleEn] = useState(banner?.titleEn ?? '');
  const [image, setImage] = useState<ImageEdit>(noImageEdit);
  const [products, setProducts] = useState<Map<number, OfferProductSummary>>(() => new Map((banner?.products ?? []).map((p) => [p.id, p])));
  const [order, setOrder] = useState(String(banner?.displayOrder ?? (categoryId ? countIn(categoryId) : 0)));
  const [isActive, setIsActive] = useState(banner?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleProduct(p: OfferProductSummary) {
    setProducts((current) => {
      const next = new Map(current);
      if (next.has(p.id)) next.delete(p.id);
      else next.set(p.id, p);
      return next;
    });
  }

  // Moving to (or adding in) a category that already has its 3 banners.
  const full = categoryId !== null && categoryId !== banner?.storeCategoryId && countIn(categoryId) >= MAX_PER_CATEGORY;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!categoryId) return setError(t('اختار القسم'));
    if (full) return setError(t('القسم ده فيه {n} بانرات خلاص', { n: MAX_PER_CATEGORY }));
    if (!title.trim()) return setError(t('اكتب عنوان للبانر'));
    if (image.kind !== 'picked' && !banner) return setError(t('اختار صورة البانر'));
    if (products.size === 0) return setError(t('اختار منتج واحد على الأقل'));
    if (products.size > MAX_PRODUCTS) return setError(t('أقصى عدد {n} منتج', { n: MAX_PRODUCTS }));
    setBusy(true);
    setError(null);
    try {
      const imageUrl =
        image.kind === 'picked' ? (await api.upload<{ imageUrl: string }>('/api/admin/banners/image', image.file)).imageUrl : banner!.imageUrl;
      const input = {
        storeCategoryId: categoryId,
        title: title.trim(),
        titleEn: titleEn.trim() || null,
        imageUrl,
        productIds: [...products.keys()],
        displayOrder: Number(order) || 0,
        isActive,
      };
      if (isNew) await api.post('/api/admin/category-banners', input);
      else await api.put(`/api/admin/category-banners/${banner.id}`, input);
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
    if (await runAction(() => api.delete(`/api/admin/category-banners/${banner.id}`), t('البانر اتمسح'))) {
      onSaved();
      onClose();
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={isNew ? t('بانر قسم جديد') : t('تعديل البانر')} wide>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-ink-2">{t('القسم')}</span>
          <select className="field" value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('اختار القسم')}</option>
            {categories.map((c) => {
              const n = countIn(c.id);
              const isFull = c.id !== banner?.storeCategoryId && n >= MAX_PER_CATEGORY;
              return (
                <option key={c.id} value={c.id} disabled={isFull}>
                  {`${c.label} (${n}/${MAX_PER_CATEGORY})`}
                </option>
              );
            })}
          </select>
        </label>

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
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="title" label={t('عنوان البانر')} placeholder={t('مثلاً: أشهر البيتزا')} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          <TextField name="titleEn" label={t('عنوان البانر بالإنجليزي - اختياري')} placeholder="Top pizzas" ltr maxLength={100} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
        </div>

        <div>
          <p className="mb-1.5 text-sm font-bold text-ink-2">
            {t('المنتجات اللي تحت الصورة')} <span className="font-bold text-ink-3">({products.size})</span>
          </p>
          {banner && (banner.hiddenProductIds?.length ?? 0) > 0 && (
            <div className="mb-2">
              <HiddenProductsNote banner={banner} detailed />
            </div>
          )}
          <SelectedProducts products={[...products.values()]} showStore onRemove={toggleProduct} />
          <PlatformProductsPicker selected={products} onToggle={toggleProduct} />
        </div>

        <TextField name="order" type="number" inputMode="numeric" ltr label={t('الترتيب')} hint={t('الرقم الأصغر يظهر الأول')} value={order} onChange={(e) => setOrder(e.target.value)} />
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

/**
 * Which of the banner's products customers don't see, and why it matters: they show in the store's menu only
 * when the store is active and their menu section is shown. `detailed` names them (the edit form).
 */
function HiddenProductsNote({ banner: b, detailed = false }: { banner: CategoryBanner; detailed?: boolean }) {
  const hidden = b.hiddenProductIds ?? [];
  const names = b.products.filter((p) => hidden.includes(p.id));
  const every = allHidden(b);
  return (
    <div className="flex items-start gap-2 rounded-xl bg-warning/12 px-3 py-2 text-[13px] font-semibold text-ink-2">
      <EyeOff className="mt-0.5 size-4 shrink-0 text-warning" />
      <div className="min-w-0">
        <p className="text-ink">
          {every ? t('البانر مش ظاهر للزبون: كل منتجاته مخفية') : t('{n} منتج مش ظاهر للزبون', { n: hidden.length })}
        </p>
        <p className="text-xs text-ink-3">{t('المحل موقوف أو قسم المنتج مخفي في منيو المحل. ظهّر القسم أو اختار منتجات تانية.')}</p>
        {detailed && names.length > 0 && (
          <p className="mt-1 text-xs text-ink-2">{names.map((p) => `${p.name} • ${p.storeName}`).join('، ')}</p>
        )}
      </div>
    </div>
  );
}
