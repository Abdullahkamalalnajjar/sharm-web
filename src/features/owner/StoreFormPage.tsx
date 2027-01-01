import { Eye, EyeOff, Image, Lock, MapPin, Percent, Store } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';

import { storesApi } from '@/api';
import { errorMessage } from '@/api/client';
import { useMyStores, useStore, useStoreCategories } from '@/api/queries';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, Chip, ErrorView, InlineError, Loading, TextArea, TextField } from '@/components/ui';
import { t, tIn } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { flattenCategories } from '@/lib/categories';
import { SHARM_AREAS, categoryLook } from '@/lib/meta';
import { showMessage } from '@/store/ui';
import type { Store as StoreModel, StoreInput } from '@/types';

import { ImagePickerField, noImageEdit, type ImageEdit } from './ImagePicker';
import { MapPicker } from '../addresses/MapPicker';
import { TranslationFields, translationInput, translationValues } from './TranslationFields';
/**
 * Edit a store (owner or admin). Only the admin creates stores (`/admin/stores/new`): it can register one for
 * an owner (by email) and it is approved right away.
 */
export function StoreFormPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const params = useParams();
  const id = params.id ? Number(params.id) : null;
  const existing = useStore(id ?? 0);
  // A store customers cannot see (suspended, or not approved yet) is not served by the public lookup:
  // its owner still edits it, from their own list of stores.
  const mine = useMyStores();
  const store = existing.data ?? (isAdmin ? undefined : mine.data?.find((s) => s.id === id));
  if (id !== null && !store) {
    if (existing.isLoading || (!isAdmin && mine.isLoading)) return <Loading />;
    // A store that could not be loaded says so, instead of loading for ever.
    if (existing.isError) return <ErrorView message={(existing.error as Error).message} onRetry={() => existing.refetch()} />;
    return <Loading />;
  }
  return <StoreForm key={id ?? 'new'} store={id === null ? null : store!} isAdmin={isAdmin} />;
}

function StoreForm({ store, isAdmin }: { store: StoreModel | null; isAdmin: boolean }) {
  const isEdit = store !== null;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const categories = useStoreCategories();
  // Every category the store is in; the first one is the main one (its icon and name on the cards).
  const [categoryIds, setCategoryIds] = useState<number[]>(store ? (store.categoryIds?.length ? store.categoryIds : [store.categoryId]) : []);
  const categoryId = categoryIds[0] ?? null;
  const toggleCategory = (id: number) =>
    setCategoryIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= 10 ? ids : [...ids, id]));
  const [name, setName] = useState(store?.name ?? '');
  const [description, setDescription] = useState(store?.description ?? '');
  const [phone, setPhone] = useState(store?.phone ?? '');
  const [address, setAddress] = useState(store?.address ?? '');
  const [minOrder, setMinOrder] = useState(store ? String(store.minOrderAmount) : '0');
  const [lat, setLat] = useState(String(store?.latitude ?? SHARM_AREAS[0].latitude));
  const [lng, setLng] = useState(String(store?.longitude ?? SHARM_AREAS[0].longitude));
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [commission, setCommission] = useState('0');
  const [translations, setTranslations] = useState(() => translationValues(store ?? undefined));
  const [logo, setLogo] = useState<ImageEdit>(noImageEdit);
  const [cover, setCover] = useState<ImageEdit>(noImageEdit);
  const [banner, setBanner] = useState<ImageEdit>(noImageEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setError(null), [name, phone, address]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const minOrderValue = Number(minOrder);
    const latValue = Number(lat);
    const lngValue = Number(lng);
    if (categoryId === null) return setError(t('اختار القسم'));
    if (!name.trim()) return setError(t('اسم المحل مطلوب'));
    if (!phone.trim()) return setError(t('رقم التليفون مطلوب'));
    if (!address.trim()) return setError(t('العنوان مطلوب'));
    if (Number.isNaN(minOrderValue) || minOrderValue < 0) return setError(t('أقل قيمة للطلب لازم تكون 0 أو أكتر'));
    if (Number.isNaN(latValue) || latValue < -90 || latValue > 90) return setError(t('Latitude غير صحيح'));
    if (Number.isNaN(lngValue) || lngValue < -180 || lngValue > 180) return setError(t('Longitude غير صحيح'));
    if (isAdmin && !isEdit && ownerEmail.trim() && !ownerEmail.includes('@')) return setError(t('إيميل صاحب المحل غير صحيح'));
    if (isAdmin && !isEdit && ownerPassword) {
      if (!ownerEmail.trim()) return setError(t('اكتب إيميل صاحب المحل الأول'));
      if (ownerPassword.length < 6) return setError(t('الباسورد ٦ حروف على الأقل'));
    }
    const commissionValue = Number(commission);
    if (isAdmin && !isEdit && (commission.trim() === '' || Number.isNaN(commissionValue) || commissionValue < 0 || commissionValue > 100))
      return setError(t('العمولة لازم تكون من 0 لـ 100'));

    const input: StoreInput = {
      name: name.trim(),
      description: description.trim() || null,
      categoryId,
      categoryIds,
      phone: phone.trim(),
      address: address.trim(),
      latitude: latValue,
      longitude: lngValue,
      minOrderAmount: minOrderValue,
      ...(isAdmin && !isEdit && ownerEmail.trim() ? { ownerEmail: ownerEmail.trim() } : {}),
      ...(isAdmin && !isEdit && ownerEmail.trim() && ownerPassword ? { ownerPassword } : {}),
      ...(isAdmin && !isEdit ? { commissionPercent: commissionValue } : {}),
      ...translationInput(translations),
    };

    setSaving(true);
    try {
      const saved = isEdit ? await storesApi.update(store.id, input) : await storesApi.create(input);
      if (logo.kind === 'picked') await storesApi.uploadLogo(saved.id, logo.file);
      else if (logo.kind === 'removed' && store?.logoUrl) await storesApi.removeLogo(saved.id);
      if (cover.kind === 'picked') await storesApi.uploadCover(saved.id, cover.file);
      else if (cover.kind === 'removed' && store?.coverUrl) await storesApi.removeCover(saved.id);
      if (banner.kind === 'picked') await storesApi.uploadBanner(saved.id, banner.file);
      else if (banner.kind === 'removed' && store?.bannerUrl) await storesApi.removeBanner(saved.id);
      qc.invalidateQueries({ queryKey: ['stores'] });
      qc.invalidateQueries({ queryKey: ['admin'] });
      showMessage(isEdit ? t('اتحفظت التعديلات') : t('المحل اتسجل واتفعّل'));
      navigate(-1);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="page-col pb-10">
      <PageHeader title={isEdit ? t('تعديل المحل') : t('محل جديد')} />
      <form onSubmit={submit} className="page-split px-4">
        <div className="flex min-w-0 flex-col gap-3 lg:card lg:p-5">
        <ImagePickerField label={t('لوجو المحل')} currentUrl={store?.logoUrl} edit={logo} onChange={setLogo} placeholderIcon={Store} aspect="aspect-[2.2]" />
        <ImagePickerField
          label={t('صورة الغلاف (بتظهر فوق في صفحة المحل)')}
          currentUrl={store?.coverUrl}
          edit={cover}
          onChange={setCover}
          placeholderIcon={Image}
          aspect="aspect-[2.4]"
        />
        <ImagePickerField
          label={t('بانر إعلاني (بيظهر جوه صفحة المحل للعروض والإعلانات)')}
          currentUrl={store?.bannerUrl}
          edit={banner}
          onChange={setBanner}
          placeholderIcon={Image}
          aspect="aspect-[2.4]"
        />
        </div>

        <div className="page-main">
        <div className="flex min-w-0 flex-col gap-3 lg:card lg:p-5">
        <p className="mt-1 text-sm font-extrabold text-ink lg:mt-0">{t('الأقسام')}</p>
        <p className="-mt-2 text-xs text-ink-3">{t('اختار قسم أو أكتر. أول قسم تختاره هو الأساسي.')}</p>
        {categories.isLoading ? (
          <Loading className="py-2" />
        ) : categories.isError ? (
          <Button variant="outline" size="md" onClick={() => categories.refetch()}>
            {t('مقدرناش نجيب الأقسام، حاول تاني')}
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {[
              // Main categories and their sub-categories ("مطاعم › بيتزا"): a store can be in either.
              ...flattenCategories(categories.data ?? []).map((c) => {
                const parent = c.parentId ? (categories.data ?? []).find((m) => m.id === c.parentId) : undefined;
                const name = localized(c.name, c.nameEn, c.nameRu, c.nameTr, c.nameIt);
                return { id: c.id, name: parent ? `${localized(parent.name, parent.nameEn, parent.nameRu, parent.nameTr, parent.nameIt)} › ${name}` : name, icon: c.icon };
              }),
              // The store's current category stays selectable even if the admin hid it.
              ...(store && !flattenCategories(categories.data ?? []).some((c) => c.id === store.categoryId) && categoryIds.includes(store.categoryId)
                ? [{ id: store.categoryId, name: localized(store.categoryName, store.categoryNameEn, store.categoryNameRu, store.categoryNameTr, store.categoryNameIt), icon: store.categoryIcon }]
                : []),
            ].map((c) => {
              const look = categoryLook(c.icon);
              const selected = categoryIds.includes(c.id);
              return (
                <Chip
                  key={c.id}
                  selected={selected}
                  onClick={() => toggleCategory(c.id)}
                  icon={<look.Icon className="size-4" style={{ color: selected ? '#fff' : look.color }} />}
                >
                  {c.name}
                  {categoryIds.length > 1 && categoryId === c.id && <span className="ms-1.5 rounded-full bg-white/25 px-1.5 text-[10px]">{t('أساسي')}</span>}
                </Chip>
              );
            })}
          </div>
        )}

        {isAdmin && !isEdit && (
          <TextField
            name="ownerEmail"
            type="email"
            ltr
            label={t('إيميل صاحب المحل (اختياري)')}
            hint={t('لو سيبته فاضي المحل هيبقى باسمك. المحلات اللي بتضيفها بتتفعّل على طول.')}
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
          />
        )}
        {isAdmin && !isEdit && (
          <TextField
            name="ownerPassword"
            type={showOwnerPassword ? 'text' : 'password'}
            ltr
            autoComplete="new-password"
            label={t('باسورد صاحب المحل')}
            hint={t('اكتبه عشان تعمل حساب جديد لصاحب المحل بالإيميل ده. سيبه فاضي لو صاحب المحل عنده حساب.')}
            start={<Lock className="size-4" />}
            end={
              <button
                type="button"
                aria-label={showOwnerPassword ? tIn('admin', 'إخفاء') : t('إظهار')}
                onClick={() => setShowOwnerPassword(!showOwnerPassword)}
                className="text-ink-3 hover:text-ink"
              >
                {showOwnerPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            }
            value={ownerPassword}
            onChange={(e) => setOwnerPassword(e.target.value)}
          />
        )}
        {isAdmin && !isEdit && (
          <TextField
            name="commission"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            ltr
            label={t('العمولة %')}
            hint={t('نسبة التطبيق من سعر المنتجات، بتتخصم من حساب المحل. تقدر تغيّرها بعدين من إعدادات المحل.')}
            start={<Percent className="size-4" />}
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
          />
        )}

        <TextField name="name" label={t('اسم المحل')} value={name} onChange={(e) => setName(e.target.value)} />
        <TextArea name="description" label={t('وصف (اختياري)')} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        <TranslationFields value={translations} onChange={setTranslations} />
        <div className="grid gap-3 lg:grid-cols-2">
        <TextField name="phone" type="tel" ltr label={t('رقم التليفون')} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <TextField name="minOrder" type="number" inputMode="decimal" min={0} label={t('أقل قيمة للطلب (ج.م)')} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
        </div>
        <TextField name="address" label={t('العنوان')} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:card lg:p-5">
        <p className="mt-2 text-sm font-extrabold text-ink lg:mt-0">{t('موقع المحل')}</p>
        <div className="flex flex-wrap gap-2">
          {SHARM_AREAS.map((a) => (
            <Chip
              key={a.name}
              icon={<MapPin className="size-4 text-ink-2" />}
              onClick={() => {
                setLat(String(a.latitude));
                setLng(String(a.longitude));
              }}
            >
              {t(a.name)}
            </Chip>
          ))}
        </div>
        <p className="text-xs text-ink-3">{t('دوس على الخريطة أو اسحب الدبوس عشان تحدد موقع المحل بالظبط')}</p>
        <MapPicker
          lat={Number(lat) || SHARM_AREAS[0].latitude}
          lng={Number(lng) || SHARM_AREAS[0].longitude}
          onChange={(la, ln) => {
            setLat(String(la));
            setLng(String(ln));
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField name="lat" ltr inputMode="decimal" label="Latitude" value={lat} onChange={(e) => setLat(e.target.value)} />
          <TextField name="lng" ltr inputMode="decimal" label="Longitude" value={lng} onChange={(e) => setLng(e.target.value)} />
        </div>

        </div>

        {error && <InlineError message={error} />}
        <Button type="submit" block loading={saving} className="mt-3 lg:mt-0">
          {isEdit ? t('حفظ') : t('تسجيل المحل')}
        </Button>
        </div>
      </form>
    </div>
  );
}
