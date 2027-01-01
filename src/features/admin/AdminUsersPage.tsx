import clsx from 'clsx';
import {
  ArrowDownWideNarrow,
  Ban,
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  IdCard,
  KeyRound,
  LockOpen,
  Mail,
  MapPin,
  Phone,
  ReceiptText,
  Search,
  SearchX,
  ShieldCheck,
  Store,
  UserRoundPlus,
  UserRoundX,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { api } from '@/api/client';
import { CreateAccountSheet, ROLES, type AccountRole } from '@/features/admin/CreateAccountSheet';
import { Button, EmptyView, ErrorView, InlineError, Loading, Sheet, StatusChip, TextField } from '@/components/ui';
import { Roll } from '@/components/ui/Roll';
import { telHref } from '@/features/orders/OrderWidgets';
import { dateLocale, parseUtc } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { runAction } from '@/lib/run-action';
import { confirm, showMessage } from '@/store/ui';
import { TitleWords } from '@/components/layout/AppShell';

/** An account as the admin lists it (GET /api/admin/users). */
interface AdminUser {
  userId: string;
  email: string;
  fullName: string | null;
  phoneNumber: string | null;
  city: string | null;
  role: string;
  createdUtc: string | null;
  stores: { id: number; name: string }[];
  driverId: number | null;
  driverActive: boolean | null;
  ordersCount: number;
  /** Blocked by the admin: can't sign in or use the app. */
  isBlocked?: boolean;
}

const roleOf = (r: string) => ROLES.find((x) => x.value === r) ?? ROLES[0];

/** Accounts made with a phone number carry a made-up email. */
const hasRealEmail = (u: AdminUser) => !!u.email && !u.email.endsWith('@phone.sharm.app');
const titleOf = (u: AdminUser) => u.fullName?.trim() || (hasRealEmail(u) ? u.email : u.phoneNumber ?? u.email);
function createdOf(u: AdminUser): Date | null {
  const date = u.createdUtc ? parseUtc(u.createdUtc) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

const dateFormatter = () => new Intl.DateTimeFormat(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
const userKey = (u: AdminUser) => `${u.userId}:${u.role}`;

/** What the account does, beside its role: its stores, the driver's state, a customer's orders. */
function detailOf(u: AdminUser): string | null {
  if (u.stores.length > 0) return u.stores.map((s) => s.name).join('، ');
  if (u.driverActive !== null) return u.driverActive ? t('مفعّل') : t('متوقف');
  if (u.role === 'Member') return t('{n} أوردر', { n: u.ordersCount });
  return null;
}

const usersKey = ['admin', 'users'] as const;
const PAGE = 60;
const EMPTY_USERS: AdminUser[] = [];
const ACCESS_OPTIONS = [
  { value: 'all', label: 'كل الحالات' },
  { value: 'allowed', label: 'الدخول متاح' },
  { value: 'blocked', label: 'محظور' },
] as const;
const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث أولاً' },
  { value: 'oldest', label: 'الأقدم أولاً' },
  { value: 'name', label: 'حسب الاسم' },
] as const;

export function AdminUsersPage() {
  const users = useQuery({ queryKey: usersKey, queryFn: () => api.get<AdminUser[]>('/api/admin/users') });
  const [role, setRole] = useState<AccountRole | null>(null);
  const [query, setQuery] = useState('');
  const [access, setAccess] = useState<(typeof ACCESS_OPTIONS)[number]['value']>('all');
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]['value']>('newest');
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<AdminUser | null>(null);
  const [creating, setCreating] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);

  const all = users.data ?? EMPTY_USERS;
  const locale = dateLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const dates = useMemo(dateFormatter, [locale]);
  const { roles, blocked } = useMemo(() => {
    const roles = new Map<string, number>();
    let blocked = 0;
    for (const user of all) {
      roles.set(user.role, (roles.get(user.role) ?? 0) + 1);
      if (user.isBlocked) blocked++;
    }
    return { roles, blocked };
  }, [all]);

  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    const matches = all.filter((u) => {
      if (role && u.role !== role) return false;
      if (access !== 'all' && Boolean(u.isBlocked) !== (access === 'blocked')) return false;
      return !q || [u.fullName, u.email, u.phoneNumber, u.city, ...u.stores.map((s) => s.name)]
        .some((field) => field?.toLowerCase().includes(q));
    });

    // The API already returns newest first.
    if (sort === 'oldest') {
      return matches
        .map((user) => ({ user, timestamp: createdOf(user)?.getTime() ?? Infinity }))
        .sort((a, b) => a.timestamp - b.timestamp)
        .map(({ user }) => user);
    }
    if (sort === 'name') {
      const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
      matches.sort((a, b) => collator.compare(titleOf(a), titleOf(b)));
    }
    return matches;
  }, [access, all, locale, q, role, sort]);

  const shown = list.slice(0, limit);
  const filtered = !!q || role !== null || access !== 'all';
  const selectedUser = open && (all.find((user) => user.userId === open.userId && user.role === open.role) ?? open);

  function changeQuery(value: string) {
    setQuery(value);
    setLimit(PAGE);
  }

  function pickRole(value: AccountRole | null) {
    setRole(value);
    setLimit(PAGE);
  }

  function resetFilters() {
    setRole(null);
    setAccess('all');
    changeQuery('');
    searchInput.current?.focus();
  }

  return (
    <div className="px-3 pt-4 pb-8 sm:px-4 md:pt-6">
      <header className="overflow-hidden rounded-card border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-linear-to-br from-brand/10 to-surface px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand/15 text-brand-ink sm:size-12">
              <Users aria-hidden="true" className="size-5 sm:size-6" />
            </span>
            <h1 className="page-title"><TitleWords text={t('المستخدمين')} /></h1>
          </div>
          <Button type="button" size="md" className="shrink-0 rounded-xl" onClick={() => setCreating(true)}>
            <UserRoundPlus aria-hidden="true" className="size-4" />
            {t('حساب جديد')}
          </Button>
        </div>
        {users.data && (
          <dl className="grid grid-cols-3 divide-x divide-line border-t border-line">
            <AccountStat icon={Users} label={t('كل الحسابات')} count={number.format(all.length)} color="text-brand-ink" />
            <AccountStat icon={ShieldCheck} label={t('الدخول متاح')} count={number.format(all.length - blocked)} color="text-success" />
            <AccountStat icon={UserRoundX} label={t('محظور')} count={number.format(blocked)} color="text-danger" />
          </dl>
        )}
      </header>

      <section aria-labelledby="account-directory" className="@container mt-4 overflow-hidden rounded-card border border-line bg-surface sm:mt-5">
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 id="account-directory" className="text-lg font-extrabold text-ink">{t('دليل الحسابات')}</h2>
              {users.data && (
                <span role="status" className="rounded-full bg-surface-alt px-2.5 py-0.5 text-xs font-bold text-ink-2">
                  {list.length === 1 ? t('حساب واحد') : t('{n} حساب', { n: number.format(list.length) })}
                </span>
              )}
            </div>
            {filtered && list.length > 0 && (
              <Button type="button" size="sm" variant="ghost" onClick={resetFilters}>
                {t('مسح الفلاتر')}
              </Button>
            )}
          </div>

          {users.data && all.length > 0 && (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2 @min-[720px]:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="col-span-2 flex h-11 min-w-0 items-center gap-2 rounded-xl border border-line bg-bg/55 ps-3 pe-1 focus-within:border-brand-ink @min-[720px]:col-span-1">
                  <Search aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
                  <input
                    ref={searchInput}
                    value={query}
                    onChange={(e) => changeQuery(e.target.value)}
                    aria-label={t('دوّر بالاسم أو الموبايل أو الإيميل أو المحل')}
                    placeholder={t('دوّر بالاسم أو الموبايل أو الإيميل أو المحل')}
                    className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-2"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label={tIn('admin', 'مسح')}
                      onClick={() => {
                        changeQuery('');
                        searchInput.current?.focus();
                      }}
                      className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-surface-alt hover:text-ink"
                    >
                      <X aria-hidden="true" className="size-4" />
                    </button>
                  )}
                </div>
                <DirectorySelect
                  icon={ShieldCheck}
                  label={t('حالة تسجيل الدخول')}
                  options={ACCESS_OPTIONS}
                  value={access}
                  onChange={(value) => {
                    setAccess(value);
                    setLimit(PAGE);
                  }}
                />
                <DirectorySelect
                  icon={ArrowDownWideNarrow}
                  label={t('ترتيب الحسابات')}
                  options={SORT_OPTIONS}
                  value={sort}
                  onChange={(value) => {
                    setSort(value);
                    setLimit(PAGE);
                  }}
                />
              </div>

              <div role="group" aria-label={t('النوع')} className="mt-3 flex flex-wrap gap-1.5">
                <RoleFilter label={t('كل الحسابات')} selected={role === null} onClick={() => pickRole(null)} />
                {ROLES.map((r) => (
                  <RoleFilter
                    key={r.value}
                    icon={r.icon}
                    label={t(r.label)}
                    count={number.format(roles.get(r.value) ?? 0)}
                    selected={role === r.value}
                    onClick={() => pickRole(role === r.value ? null : r.value)}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {users.isLoading ? (
          <Loading />
        ) : users.isError && !users.data ? (
          <ErrorView message={users.error.message} onRetry={() => users.refetch()} />
        ) : list.length === 0 ? (
          <EmptyView
            icon={filtered ? SearchX : Users}
            message={q ? t('مفيش نتايج لـ "{q}"', { q: query.trim() }) : t('مفيش نتايج')}
            action={filtered && <Button type="button" size="md" variant="outline" onClick={resetFilters}>{t('مسح الفلاتر')}</Button>}
          />
        ) : (
          <>
            <table className="hidden w-full table-fixed text-start text-sm @min-[820px]:table">
              <thead className="border-b border-line bg-surface-alt/60 text-xs text-ink-2">
                <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:text-start [&>th:first-child]:ps-5">
                  <th scope="col" className="w-[27%]">{t('المستخدم')}</th>
                  <th scope="col" className="w-[17%]">{t('رقم الموبايل')}</th>
                  <th scope="col" className="w-[15%]">{t('النوع')}</th>
                  <th scope="col" className="w-[14%]">{t('الحالة')}</th>
                  <th scope="col" className="w-[13%]">{t('التفاصيل')}</th>
                  <th scope="col" className="w-[14%]">{t('تاريخ التسجيل')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((user) => (
                  <UserRow key={userKey(user)} user={user} dates={dates} onOpen={() => setOpen(user)} />
                ))}
              </tbody>
            </table>
            <div className="grid gap-2.5 p-3 @min-[570px]:grid-cols-2 @min-[820px]:hidden sm:p-4">
              {shown.map((user) => (
                <UserCard key={userKey(user)} user={user} dates={dates} onOpen={() => setOpen(user)} />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-alt/30 px-4 py-3 sm:px-5">
              <span aria-live="polite" className="text-xs font-semibold text-ink-2">
                {t('{n} من {m}', { n: number.format(shown.length), m: number.format(list.length) })}
              </span>
              {list.length > shown.length && (
                <Button type="button" variant="outline" size="sm" onClick={() => setLimit((n) => n + PAGE)}>
                  {t('اعرض أكتر')}
                  <ChevronDown aria-hidden="true" className="size-4" />
                </Button>
              )}
            </div>
          </>
        )}
      </section>
      {selectedUser && <UserSheet user={selectedUser} onClose={() => setOpen(null)} />}
      <CreateAccountSheet open={creating} onClose={() => setCreating(false)} initialRole={role} />
    </div>
  );
}

function AccountStat({ icon: Icon, label, count, color }: { icon: LucideIcon; label: string; count: string; color: string }) {
  return (
    <div className="min-w-0 px-3 py-3 sm:px-6 sm:py-4">
      <dt className="flex items-center gap-1.5 text-xs font-bold text-ink-2 sm:text-sm">
        <Icon aria-hidden="true" className={clsx('hidden size-4 shrink-0 sm:block', color)} />
        {label}
      </dt>
      <dd className="mt-1 text-xl font-extrabold leading-none tabular-nums text-ink sm:text-2xl">
        <Roll value={count} />
      </dd>
    </div>
  );
}

function DirectorySelect<Value extends string>({ icon: Icon, label, options, value, onChange }: {
  icon: LucideIcon;
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <label className="relative flex min-w-0 items-center rounded-xl border border-line bg-bg/55 text-ink-2 focus-within:border-brand-ink">
      <Icon aria-hidden="true" className="pointer-events-none absolute start-2.5 size-4 sm:start-3" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as Value)}
        className="h-11 w-full min-w-0 appearance-none truncate rounded-xl bg-transparent ps-8 pe-6 text-xs font-bold text-ink outline-none sm:ps-9 sm:pe-8 sm:text-sm"
      >
        {options.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2 size-3.5 sm:end-3" />
    </label>
  );
}

function RoleFilter({ icon: Icon, label, count, selected, onClick }: {
  icon?: LucideIcon;
  label: string;
  count?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={clsx(
        'flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors',
        selected ? 'border-brand/40 bg-brand/12 text-brand-ink' : 'border-line text-ink-2 hover:bg-surface-alt hover:text-ink',
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      {label}
      {count !== undefined && <span className="rounded-md bg-surface-alt px-1.5 py-0.5 text-[11px] leading-none tabular-nums text-ink-2">{count}</span>}
    </button>
  );
}

/** The account's initial in a circle of its role's color. */
function UserAvatar({ user, size = 40 }: { user: AdminUser; size?: number }) {
  const r = roleOf(user.role);
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full font-extrabold"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `color-mix(in srgb, ${r.color} 16%, transparent)`, color: r.color }}
    >
      {titleOf(user).trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

function RoleChip({ role }: { role: string }) {
  const r = roleOf(role);
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-ink" style={{ background: `color-mix(in srgb, ${r.color} 16%, transparent)` }}>
      <r.icon aria-hidden="true" className="size-3.5 shrink-0" style={{ color: r.color }} />
      {t(r.label)}
    </span>
  );
}

type UserListItemProps = { user: AdminUser; dates: Intl.DateTimeFormat; onOpen: () => void };

function UserIdentity({ user }: { user: AdminUser }) {
  const title = titleOf(user);
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <UserAvatar user={user} />
      <span className="min-w-0">
        <bdi className="block truncate font-extrabold text-ink" title={title}>{title}</bdi>
        {hasRealEmail(user) && user.email !== title && (
          <bdi className="block truncate text-xs text-ink-2" dir="ltr" title={user.email}>{user.email}</bdi>
        )}
      </span>
    </span>
  );
}

function AccessChip({ blocked }: { blocked?: boolean }) {
  if (blocked) return <BlockedChip />;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-success" />
      {t('الدخول متاح')}
    </span>
  );
}

function UserRow({ user, dates, onOpen }: UserListItemProps) {
  const created = createdOf(user);
  const detail = detailOf(user);
  return (
    <tr className="group relative hover:bg-surface-alt/50 focus-within:bg-surface-alt/50 [&>td]:px-3 [&>td]:py-3 [&>td:first-child]:ps-5">
      <td>
        <button
          type="button"
          onClick={onOpen}
          className="w-full text-start after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-ink"
        >
          <UserIdentity user={user} />
        </button>
      </td>
      <td className="text-ink-2">
        <bdi dir="ltr" className="block truncate tabular-nums">{user.phoneNumber ?? '—'}</bdi>
      </td>
      <td><RoleChip role={user.role} /></td>
      <td><AccessChip blocked={user.isBlocked} /></td>
      <td className="truncate text-ink-2" title={detail ?? undefined}>{detail ?? '—'}</td>
      <td className="text-ink-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-xs">{created ? dates.format(created) : '—'}</span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-3 group-hover:text-brand-ink rtl:-scale-x-100" />
        </div>
      </td>
    </tr>
  );
}

function UserCard({ user, dates, onOpen }: UserListItemProps) {
  const created = createdOf(user);
  const detail = detailOf(user);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-line bg-bg/35 p-3 text-start text-sm transition-colors hover:bg-surface-alt/50 focus-visible:outline-2 focus-visible:outline-brand-ink"
    >
      <span className="flex w-full items-center justify-between gap-2">
        <UserIdentity user={user} />
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-3 rtl:-scale-x-100" />
      </span>
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <RoleChip role={user.role} />
        <AccessChip blocked={user.isBlocked} />
      </span>
      {(user.phoneNumber || created || detail) && (
        <span className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-ink-2">
          {user.phoneNumber && (
            <span className="inline-flex items-center gap-1.5">
              <Phone aria-hidden="true" className="size-3 shrink-0" />
              <bdi dir="ltr" className="tabular-nums">{user.phoneNumber}</bdi>
            </span>
          )}
          {created && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar aria-hidden="true" className="size-3 shrink-0" />
              {dates.format(created)}
            </span>
          )}
          {detail && <span className="w-full truncate">{detail}</span>}
        </span>
      )}
    </button>
  );
}

function UserSheet({ user: u, onClose }: { user: AdminUser; onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'view' | 'name' | 'password'>('view');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === 'name' && !value.trim()) return setError(t('الاسم مطلوب'));
    if (mode === 'password' && value.length < 6) return setError(t('٦ حروف على الأقل'));
    setError(null);
    setBusy(true);
    const ok =
      mode === 'name'
        ? await runAction(() => api.put(`/api/admin/users/${u.userId}/name`, { fullName: value.trim() }), t('الاسم اتغيّر'))
        : await runAction(() => api.put(`/api/admin/users/${u.userId}/password`, { newPassword: value }), t('الباسورد اتغيّر'));
    setBusy(false);
    if (ok) {
      qc.invalidateQueries({ queryKey: usersKey });
      onClose();
    }
  }

  const created = createdOf(u);

  /** Blocking signs the account out at once and stops it signing in again; unblocking lets it back in. */
  async function setBlocked(blocked: boolean) {
    const sure = await confirm(
      blocked ? t('تحظر "{n}"؟ هيخرج من الأبلكيشن ومش هيقدر يدخل تاني لحد ما تفك الحظر.', { n: titleOf(u) }) : t('تفك الحظر عن "{n}"؟', { n: titleOf(u) }),
      blocked ? t('احظر') : t('فك الحظر'),
    );
    if (!sure) return;
    const ok = await runAction(() => api.put(`/api/admin/users/${u.userId}/blocked`, { blocked }), blocked ? t('الحساب اتحظر') : t('الحظر اتفك'));
    if (ok) {
      qc.invalidateQueries({ queryKey: usersKey });
      onClose();
    }
  }

  if (mode !== 'view') {
    return (
      <Sheet open onClose={onClose} title={mode === 'name' ? t('غيّر الاسم') : t('غيّر الباسورد')}>
        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === 'name' ? (
            <TextField autoFocus label={t('اسم الحساب')} value={value} onChange={(e) => setValue(e.target.value)} />
          ) : (
            <TextField autoFocus label={t('باسورد جديد')} type="password" ltr value={value} onChange={(e) => setValue(e.target.value)} />
          )}
          {error && <InlineError message={error} />}
          <Button type="submit" block loading={busy}>
            {t('حفظ')}
          </Button>
          <Button type="button" variant="ghost" block onClick={() => setMode('view')}>
            {t('إلغاء')}
          </Button>
        </form>
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={onClose} wide>
      <div className="flex items-center gap-3.5">
        <UserAvatar user={u} size={60} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[20px] font-extrabold leading-tight text-ink">{titleOf(u)}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <RoleChip role={u.role} />
            {u.isBlocked && <BlockedChip />}
            {u.driverActive !== null && <StatusChip label={u.driverActive ? t('مفعّل') : t('متوقف')} color={u.driverActive ? 'var(--color-success)' : 'var(--color-ink-3)'} />}
          </div>
        </div>
      </div>

      <SectionTitle>{t('بيانات الحساب')}</SectionTitle>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {hasRealEmail(u) && (
          <InfoTile
            icon={Mail}
            label={t('الإيميل (للدخول)')}
            value={u.email}
            ltr
            className="col-span-2"
            action={
              <button
                type="button"
                aria-label={t('نسخ')}
                title={t('نسخ')}
                onClick={() => navigator.clipboard.writeText(u.email).then(() => showMessage(t('اتنسخ')))}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-surface hover:text-ink"
              >
                <Copy className="size-4" />
              </button>
            }
          />
        )}
        {u.phoneNumber && <InfoTile icon={Phone} label={t('رقم الموبايل')} value={u.phoneNumber} ltr href={telHref(u.phoneNumber)} />}
        {u.city && <InfoTile icon={MapPin} label={t('المدينة')} value={u.city} />}
        {u.role === 'Member' && (
          <InfoTile
            icon={ReceiptText}
            label={t('عدد الأوردرات')}
            value={String(u.ordersCount)}
            onClick={u.ordersCount > 0 ? () => navigate(`/admin/orders?status=all&customer=${encodeURIComponent(u.email)}`) : undefined}
          />
        )}
        {created && <InfoTile icon={Calendar} label={t('تاريخ التسجيل')} value={dateFormatter().format(created)} />}
        {u.stores.length > 0 && (
          <InfoTile
            icon={Store}
            label={u.role === 'StoreEmployee' ? t('كاشير في') : t('المحلات')}
            value={u.stores.map((s) => s.name).join('، ')}
            className="col-span-2 sm:col-span-3"
          />
        )}
      </div>

      {u.role !== 'Manager' && (
        <>
          <SectionTitle>{t('الإعدادات')}</SectionTitle>
          <div className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line">
            <ActionRow
              icon={IdCard}
              title={t('غيّر الاسم')}
              subtitle={u.fullName?.trim() || undefined}
              onClick={() => {
                setValue(u.fullName ?? '');
                setMode('name');
              }}
            />
            {hasRealEmail(u) && (
              <ActionRow
                icon={KeyRound}
                title={t('غيّر الباسورد')}
                onClick={() => {
                  setValue('');
                  setMode('password');
                }}
              />
            )}
            {u.isBlocked ? (
              <ActionRow icon={LockOpen} title={t('فك الحظر')} onClick={() => setBlocked(false)} />
            ) : (
              <ActionRow icon={Ban} title={t('احظر الحساب')} danger onClick={() => setBlocked(true)} />
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <p className="mb-2 mt-5 px-1 text-[12px] font-extrabold tracking-wide text-ink-3">{children}</p>;
}

/** One fact about the account: a small label over its value, optionally a link or a button beside it. */
function InfoTile({
  icon: Icon,
  label,
  value,
  ltr,
  href,
  action,
  onClick,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  ltr?: boolean;
  href?: string;
  action?: ReactNode;
  /** Makes the whole tile a button, with a chevron. */
  onClick?: () => void;
  className?: string;
}) {
  const Root = onClick ? 'button' : 'div';
  return (
    <Root
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={clsx(
        'flex min-w-0 items-center gap-2 rounded-2xl bg-surface-alt/60 px-3 py-2.5 text-start',
        onClick && 'transition-colors hover:bg-surface-alt',
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-3">
          <Icon className="size-3.5" />
          {label}
        </span>
        {href ? (
          <a href={href} dir={ltr ? 'ltr' : undefined} className="mt-0.5 block truncate text-[14px] font-bold text-brand-ink hover:underline" style={{ textAlign: 'start' }}>
            {value}
          </a>
        ) : (
          <span dir={ltr ? 'ltr' : undefined} className="mt-0.5 block truncate text-[14px] font-bold text-ink" style={{ textAlign: ltr ? 'start' : undefined }}>
            {value}
          </span>
        )}
      </span>
      {action}
      {onClick && <ChevronRight className="size-4 shrink-0 text-ink-3 rtl:-scale-x-100" />}
    </Root>
  );
}

/** A settings row inside the grouped card, with a chevron. */
function ActionRow({ icon: Icon, title, subtitle, onClick, danger }: { icon: LucideIcon; title: string; subtitle?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 bg-surface px-3.5 py-3 text-start transition-colors hover:bg-surface-alt">
      <Icon className={clsx('size-5 shrink-0', danger ? 'text-danger' : 'text-ink-2')} />
      <span className="min-w-0 flex-1">
        <span className={clsx('block text-[14px] font-bold', danger ? 'text-danger' : 'text-ink')}>{title}</span>
        {subtitle && <span className="block truncate text-xs text-ink-2">{subtitle}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-3 rtl:-scale-x-100" />
    </button>
  );
}

function BlockedChip() {
  return <StatusChip label={t('محظور')} color="var(--color-danger)" />;
}
