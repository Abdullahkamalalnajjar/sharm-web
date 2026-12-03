import clsx from 'clsx';
import { BadgeCheck, Bike, Eye, EyeOff, IdCard, Lock, Mail, MapPin, Phone, ShieldCheck, Store, UserRound, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { driversApi, storeEmployeesApi, storesApi } from '@/api';
import { api } from '@/api/client';
import { useAdminStores, useRefreshAdmin } from '@/api/queries';
import { Button, Chip, InlineError, Sheet, TextField } from '@/components/ui';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { VEHICLE_TYPES } from '@/lib/meta';
import { runAction } from '@/lib/run-action';
import type { VehicleType } from '@/types';

export type AccountRole = 'Member' | 'StoreOwner' | 'StoreEmployee' | 'Driver' | 'Staff' | 'Manager';

/** Every account type, with how the admin pages show it. */
export const ROLES: { value: AccountRole; label: string; icon: LucideIcon; color: string }[] = [
  { value: 'Member', label: 'زبون', icon: UserRound, color: 'var(--color-series-1)' },
  { value: 'StoreOwner', label: 'صاحب محل', icon: Store, color: 'var(--color-accent)' },
  { value: 'StoreEmployee', label: 'كاشير', icon: IdCard, color: 'var(--color-series-3)' },
  { value: 'Driver', label: 'مندوب', icon: Bike, color: 'var(--color-success)' },
  { value: 'Staff', label: 'موظف إدارة', icon: BadgeCheck, color: 'var(--color-warning)' },
  { value: 'Manager', label: 'أدمن', icon: ShieldCheck, color: 'var(--color-warning)' },
];

/** The admin-app sections a staff account can be given. */
const SECTIONS: { value: string; label: string }[] = [
  { value: 'Orders', label: 'الأوردرات' },
  { value: 'Stores', label: 'المحلات' },
  { value: 'Drivers', label: 'المندوبين' },
  { value: 'Finance', label: 'المالية' },
];

/** What each account type needs, under the role picker. */
const HINTS: Record<AccountRole, string> = {
  Member: 'حساب زبون عادي، يقدر يطلب من الأبلكيشن والموقع على طول.',
  StoreOwner: 'المحل اللي تختاره هيتنقل للحساب ده، وصاحبه يدير المنيو والأوردرات.',
  StoreEmployee: 'كاشير: يشوف أوردرات المحل بتاعه بس، من غير فلوس ولا إعدادات.',
  Driver: 'المندوب يقدر يدخل تطبيق المندوب على طول.',
  Staff: 'يفتح لوحة التحكم بالأقسام اللي تختارها بس.',
  Manager: 'أدمن كامل: يقدر يعمل كل حاجة في لوحة التحكم، زيك بالظبط.',
};

/** The admin makes any account: pick the type, fill what it needs, and it goes to that type's endpoint. */
export function CreateAccountSheet({ open, onClose, initialRole }: { open: boolean; onClose: () => void; initialRole?: AccountRole | null }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('حساب جديد')} wide>
      {open && <CreateAccountForm initialRole={initialRole ?? 'Member'} onClose={onClose} />}
    </Sheet>
  );
}

function CreateAccountForm({ initialRole, onClose }: { initialRole: AccountRole; onClose: () => void }) {
  const refresh = useRefreshAdmin();
  const [role, setRole] = useState<AccountRole>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [city, setCity] = useState('');
  const [storeId, setStoreId] = useState<number | null>(null);
  const [vehicle, setVehicle] = useState<VehicleType | null>(null);
  const [idImage, setIdImage] = useState<File | null>(null);
  const [idPreview, setIdPreview] = useState<string | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsStore = role === 'StoreOwner' || role === 'StoreEmployee';
  const stores = useAdminStores();

  useEffect(() => {
    if (!idImage) return setIdPreview(null);
    const url = URL.createObjectURL(idImage);
    setIdPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [idImage]);

  const toggleSection = (s: string) => setSections((list) => (list.includes(s) ? list.filter((x) => x !== s) : [...list, s]));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const fullName = name.trim();
    const mail = email.trim();
    const tel = phone.trim();
    if (role !== 'StoreOwner' && !fullName) return setError(t('الاسم مطلوب'));
    if (!mail.includes('@')) return setError(t('اكتب إيميل صحيح'));
    if (password.length < 6) return setError(t('الباسورد ٦ حروف على الأقل'));
    if (role === 'Driver' && !tel) return setError(t('رقم الموبايل مطلوب'));
    if (role === 'Driver' && !idImage) return setError(t('ضيف صورة البطاقة'));
    if (needsStore && storeId == null) return setError(t('اختار محل'));
    if (role === 'Staff' && sections.length === 0) return setError(t('اختار قسم واحد على الأقل'));
    setError(null);

    const phoneOrNull = tel || null;
    const create = (): Promise<unknown> => {
      switch (role) {
        case 'Driver':
          return driversApi.create({ fullName, phoneNumber: tel, email: mail, password, vehicleType: vehicle, nationalIdImage: idImage! });
        case 'Staff':
          return api.post('/api/admin/staff', { email: mail, password, fullName, phoneNumber: phoneOrNull, sections });
        case 'StoreOwner':
          return storesApi.assignOwner(storeId!, mail, password);
        case 'StoreEmployee':
          return storeEmployeesApi.create(storeId!, { email: mail, password, fullName, phoneNumber: phoneOrNull });
        default:
          return api.post('/api/admin/users', { email: mail, password, role, fullName, phoneNumber: phoneOrNull, city: city.trim() || null });
      }
    };

    setBusy(true);
    const ok = await runAction(create, t('الحساب اتعمل، يقدر يدخل بالإيميل والباسورد دلوقتي'));
    setBusy(false);
    if (ok) {
      refresh();
      onClose();
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <p className="mb-1.5 text-[13px] font-bold text-ink-2">{t('نوع الحساب')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ROLES.map((r) => {
            const selected = role === r.value;
            return (
              <button
                key={r.value}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setRole(r.value);
                  setError(null);
                }}
                className={clsx(
                  'flex items-center gap-2.5 rounded-2xl border p-2.5 text-start text-[13.5px] font-bold transition-colors',
                  selected ? 'border-brand bg-brand/10 text-ink ring-1 ring-brand' : 'border-line bg-surface text-ink-2 hover:bg-surface-alt',
                )}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${r.color} 15%, transparent)`, color: r.color }}>
                  <r.icon className="size-4" />
                </span>
                {t(r.label)}
              </button>
            );
          })}
        </div>
        <p className={clsx('mt-2 rounded-xl px-3 py-2 text-xs font-semibold', role === 'Manager' ? 'bg-warning/12 text-warning' : 'bg-surface-alt text-ink-2')}>
          {t(HINTS[role])}
        </p>
      </div>

      {needsStore && (
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-ink-2">{t('المحل')}</span>
          <select className="field" value={storeId ?? ''} onChange={(e) => setStoreId(e.target.value ? Number(e.target.value) : null)} disabled={stores.isLoading}>
            <option value="">{stores.isLoading ? t('بيحمّل المحلات...') : t('اختار محل')}</option>
            {(stores.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {localized(s.name, s.nameEn, s.nameRu, s.nameTr, s.nameIt)}
              </option>
            ))}
          </select>
        </label>
      )}

      {role !== 'StoreOwner' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="fullName" label={t('الاسم')} maxLength={100} start={<UserRound className="size-5" />} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField
            name="phone"
            type="tel"
            ltr
            label={role === 'Driver' ? t('رقم الموبايل') : t('رقم الموبايل (اختياري)')}
            maxLength={20}
            start={<Phone className="size-5" />}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name="email" type="email" ltr label={t('الإيميل (للدخول)')} autoComplete="off" start={<Mail className="size-5" />} value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField
          name="password"
          type={show ? 'text' : 'password'}
          ltr
          label={t('الباسورد')}
          autoComplete="new-password"
          start={<Lock className="size-5" />}
          end={
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={t('إظهار الباسورد')} className="hover:text-ink">
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {role === 'Member' && (
        <TextField name="city" label={t('المدينة (اختياري)')} maxLength={100} start={<MapPin className="size-5" />} value={city} onChange={(e) => setCity(e.target.value)} />
      )}

      {role === 'Driver' && (
        <>
          <div className="flex flex-wrap gap-2">
            {VEHICLE_TYPES.map((v) => (
              <Chip key={v.value} selected={vehicle === v.value} onClick={() => setVehicle(vehicle === v.value ? null : v.value)} icon={<v.Icon className="size-4" />}>
                {v.label}
              </Chip>
            ))}
          </div>
          <NationalIdPicker preview={idPreview} onPick={setIdImage} />
        </>
      )}

      {role === 'Staff' && (
        <div>
          <p className="mb-1.5 text-[13px] font-bold text-ink-2">{t('الأقسام اللي يشوفها')}</p>
          <div className="flex flex-wrap gap-2">
            {SECTIONS.map((s) => (
              <Chip key={s.value} selected={sections.includes(s.value)} onClick={() => toggleSection(s.value)}>
                {t(s.label)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {error && <InlineError message={error} />}
      <Button type="submit" block loading={busy} className="mt-1">
        {t('إنشاء الحساب')}
      </Button>
    </form>
  );
}

/** The driver's ID card photo (required to create a driver). */
export function NationalIdPicker({ preview, onPick }: { preview: string | null; onPick: (file: File | null) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-bold text-ink-2">{t('صورة البطاقة الشخصية')}</p>
      <label className="grid aspect-[2.4] cursor-pointer place-items-center overflow-hidden rounded-card border border-dashed border-line bg-bg text-ink-2 hover:bg-surface-alt">
        {preview ? (
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-sm font-semibold">
            <IdCard className="size-8 text-ink-3" />
            {t('دوس عشان تضيف صورة البطاقة')}
            <span className="text-xs text-ink-3">{t('JPG أو PNG • لحد 5 ميجا')}</span>
          </span>
        )}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
      </label>
    </div>
  );
}
