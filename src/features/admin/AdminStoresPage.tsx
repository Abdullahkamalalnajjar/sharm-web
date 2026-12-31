import clsx from 'clsx';
import {
  ArrowDownWideNarrow,
  ChevronDown,
  Clock,
  Flag,
  Inbox,
  LayoutGrid,
  LayoutList,
  Plus,
  PlusSquare,
  Search,
  SearchX,
  Store as StoreIcon,
  Tag,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { useAdminStores } from '@/api/queries';
import { TabHeader } from '@/components/layout/AppShell';
import { SlideHighlight } from '@/components/layout/DesktopShell';
import { Button, EmptyView, ErrorView, Loading } from '@/components/ui';
import { dateLocale } from '@/lib/format';
import { t, tIn } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { STORE_STATUSES, storeStatus } from '@/lib/meta';
import type { Store, StoreStatus } from '@/types';

import { AdminStoreCard, AdminStoreRow } from './AdminStoreCard';

const GROUP_ORDER: StoreStatus[] = ['PendingApproval', 'Active', 'Suspended'];
const EMPTY_STORES: Store[] = [];
const VIEW_STORAGE_KEY = 'sharm-admin-stores-view';

type AvailabilityFilter = 'all' | 'open' | 'outsideHours' | 'closed';
type SortMode = 'default' | 'openFirst' | 'name' | 'rating' | 'commission';
type ViewMode = 'grid' | 'list';

function loadViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

const storeTitle = (s: Store) => localized(s.name, s.nameEn, s.nameRu, s.nameTr, s.nameIt);
const storeCategory = (s: Store) => localized(s.categoryName, s.categoryNameEn, s.categoryNameRu, s.categoryNameTr, s.categoryNameIt);

function matchesAvailability(s: Store, availability: AvailabilityFilter): boolean {
  if (availability === 'all') return true;
  if (availability === 'open') return s.status === 'Active' && s.isOpen;
  if (availability === 'outsideHours') return s.status === 'Active' && s.openSwitch && !s.isOpen;
  return !s.isOpen;
}

/** All stores: search, status, category, availability, sort, and grid/list views. */
export function AdminStoresPage() {
  const stores = useAdminStores();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = (params.get('status') as StoreStatus | null) ?? null;

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [sort, setSort] = useState<SortMode>('default');
  const [view, setView] = useState<ViewMode>(loadViewMode);
  const searchRef = useRef<HTMLInputElement>(null);

  const all = stores.data ?? EMPTY_STORES;
  const locale = dateLocale();

  const { openCount, pendingCount, statusCounts, categories } = useMemo(() => {
    let open = 0;
    const counts: Record<StoreStatus, number> = { PendingApproval: 0, Active: 0, Suspended: 0 };
    const catMap = new Map<number, { id: number; label: string; count: number }>();

    for (const s of all) {
      counts[s.status] = (counts[s.status] ?? 0) + 1;
      if (s.status === 'Active' && s.isOpen) open++;
      const existing = catMap.get(s.categoryId);
      if (existing) existing.count++;
      else catMap.set(s.categoryId, { id: s.categoryId, label: storeCategory(s), count: 1 });
    }

    const cats = Array.from(catMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, locale));
    return { openCount: open, pendingCount: counts.PendingApproval, statusCounts: counts, categories: cats };
  }, [all, locale]);

  const q = query.trim().toLowerCase();

  const list = useMemo(() => {
    const filtered = all.filter((s) => {
      if (filter !== null && s.status !== filter) return false;
      if (categoryId !== null && s.categoryId !== categoryId && !s.categoryIds?.includes(categoryId)) return false;
      if (!matchesAvailability(s, availability)) return false;
      if (!q) return true;
      return [
        s.name,
        s.nameEn,
        s.nameRu,
        s.nameTr,
        s.nameIt,
        s.address,
        s.phone,
        s.ownerEmail,
        s.categoryName,
        s.categoryNameEn,
        s.categoryNameRu,
        s.categoryNameTr,
        s.categoryNameIt,
      ].some((field) => field?.toLowerCase().includes(q));
    });

    if (sort === 'default') return filtered;

    const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
    const sorted = [...filtered];
    if (sort === 'name') {
      sorted.sort((a, b) => collator.compare(storeTitle(a), storeTitle(b)));
    } else if (sort === 'openFirst') {
      sorted.sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || Number(b.openSwitch) - Number(a.openSwitch) || collator.compare(storeTitle(a), storeTitle(b)));
    } else if (sort === 'rating') {
      sorted.sort((a, b) => b.ratingAverage - a.ratingAverage || b.ratingsCount - a.ratingsCount || collator.compare(storeTitle(a), storeTitle(b)));
    } else if (sort === 'commission') {
      sorted.sort((a, b) => (b.commissionPercent ?? 0) - (a.commissionPercent ?? 0) || collator.compare(storeTitle(a), storeTitle(b)));
    }
    return sorted;
  }, [all, availability, categoryId, filter, locale, q, sort]);

  const setFilter = (status: StoreStatus | null) => {
    const next = new URLSearchParams(params);
    if (status) next.set('status', status);
    else next.delete('status');
    setParams(next, { replace: true });
  };

  const changeView = (next: ViewMode) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in private mode.
    }
  };

  const hasFilters = filter !== null || categoryId !== null || availability !== 'all' || sort !== 'default' || !!q;

  const resetFilters = () => {
    setFilter(null);
    setCategoryId(null);
    setAvailability('all');
    setSort('default');
    setQuery('');
    searchRef.current?.focus();
  };

  const count = (status: StoreStatus | null) => (status === null ? all.length : statusCounts[status] ?? 0);

  const shouldGroup = filter === null && sort === 'default';
  const groups: [StoreStatus | 'all', Store[]][] = shouldGroup
    ? GROUP_ORDER.map((s) => [s, list.filter((x) => x.status === s)])
    : [[filter ?? 'all', list]];

  const categoryOptions = useMemo(
    () => [
      { value: '', label: `${t('كل الأقسام')} (${all.length})` },
      ...categories.map((c) => ({ value: String(c.id), label: `${c.label} (${c.count})` })),
    ],
    [all.length, categories],
  );

  const availabilityOptions = [
    { value: 'all', label: t('كل الحالات التشغيلية') },
    { value: 'open', label: t('مفتوح دلوقتي') },
    { value: 'outsideHours', label: t('برا المواعيد') },
    { value: 'closed', label: t('مقفول دلوقتي') },
  ];

  const sortOptions = [
    { value: 'default', label: t('الترتيب الافتراضي') },
    { value: 'openFirst', label: t('المفتوح أولاً') },
    { value: 'name', label: t('حسب الاسم') },
    { value: 'rating', label: t('الأعلى تقييماً') },
    { value: 'commission', label: t('الأعلى عمولة') },
  ];

  return (
    <div className="mx-auto max-w-none pb-10">
      <header className="flex flex-wrap items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),12px)] md:pt-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand/15 text-brand-ink">
          <StoreIcon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink md:text-[32px]">{tIn('admin', 'المحلات')}</h1>
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => setFilter('PendingApproval')}
                className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-extrabold text-warning transition-colors hover:bg-warning/25"
              >
                <span className="size-1.5 rounded-full bg-warning" />
                {pendingCount} {t('مستنية موافقة')}
              </button>
            )}
          </div>
          {stores.data && (
            <p className="text-[13px] font-medium text-ink-3">
              {t('{n} محل • {open} مفتوح دلوقتي', { n: all.length, open: openCount })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="md"
            variant="outline"
            icon={<Flag className="size-4" />}
            title={t('تقييمات مبلّغ عنها')}
            onClick={() => navigate('/admin/ratings/reported')}
          >
            <span className="hidden sm:inline">{t('تقييمات مبلّغ عنها')}</span>
          </Button>
          <Button size="md" icon={<Plus className="size-4" />} title={t('محل جديد')} onClick={() => navigate('/admin/stores/new')}>
            <span className="hidden sm:inline">{t('محل جديد')}</span>
          </Button>
        </div>
      </header>

      <div className="glass sticky top-0 z-20 mt-2 border-b border-line/60 px-4 pt-2.5 pb-3 md:top-[60px] lg:top-2 lg:mx-4 lg:rounded-2xl">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <label className="flex h-10.5 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 transition-colors focus-within:border-brand">
            <Search aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('دور باسم المحل أو العنوان أو الرقم أو القسم')}
              placeholder={t('دور باسم المحل أو العنوان أو الرقم أو القسم')}
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink outline-none placeholder:font-medium placeholder:text-ink-3"
            />
            {query && (
              <button
                type="button"
                aria-label={tIn('admin', 'مسح')}
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                className="grid size-7 place-items-center rounded-lg text-ink-2 hover:bg-surface-alt hover:text-ink"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {categories.length > 1 && (
              <ToolbarSelect
                icon={Tag}
                label={t('تصفية حسب القسم')}
                value={categoryId === null ? '' : String(categoryId)}
                options={categoryOptions}
                onChange={(v) => setCategoryId(v ? Number(v) : null)}
              />
            )}
            <ToolbarSelect
              icon={Clock}
              label={t('حالة التوافر')}
              value={availability}
              options={availabilityOptions}
              onChange={(v) => setAvailability(v as AvailabilityFilter)}
            />
            <ToolbarSelect
              icon={ArrowDownWideNarrow}
              label={t('ترتيب المحلات')}
              value={sort}
              options={sortOptions}
              onChange={(v) => setSort(v as SortMode)}
            />
            <div role="group" aria-label={t('عرض الشبكة')} className="relative ms-auto inline-flex h-10.5 items-center rounded-full border border-line bg-surface p-1 lg:ms-0">
              <SlideHighlight watch={view} target="[aria-pressed='true']" />
              <ViewToggleButton
                active={view === 'grid'}
                icon={LayoutGrid}
                label={t('عرض الشبكة')}
                onClick={() => changeView('grid')}
              />
              <ViewToggleButton
                active={view === 'list'}
                icon={LayoutList}
                label={t('عرض القائمة')}
                onClick={() => changeView('list')}
              />
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div role="group" aria-label={t('الحالة')} className="flex shrink-0 items-center gap-2">
            {(
              [
                [t('الكل'), null],
                ...STORE_STATUSES.map(
                  (s) =>
                    [
                      s.value === 'Active' ? t('مفعّلة') : s.value === 'Suspended' ? t('موقوفة') : t('مستنية موافقة'),
                      s.value,
                    ] as const,
                ),
              ] as [string, StoreStatus | null][]
            ).map(([label, status]) => {
              const selected = filter === status;
              const meta = status ? storeStatus(status) : null;
              const n = count(status);
              const highlightPending = status === 'PendingApproval' && n > 0 && !selected;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilter(status)}
                  className={clsx(
                    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-bold transition-colors',
                    selected
                      ? 'border-brand bg-brand text-white'
                      : highlightPending
                        ? 'border-warning/50 bg-warning/10 text-ink hover:bg-warning/20'
                        : 'border-line bg-surface text-ink hover:bg-surface-alt',
                  )}
                >
                  {meta && <meta.Icon aria-hidden="true" className="size-[15px]" style={{ color: selected ? '#fff' : meta.color }} />}
                  {label}
                  <span
                    className={clsx(
                      'rounded-full px-1.5 py-0.2 text-xs font-bold tabular-nums',
                      selected ? 'bg-white/20 text-white' : highlightPending ? 'bg-warning/20 text-warning' : 'bg-surface-alt text-ink-2',
                    )}
                  >
                    {n}
                  </span>
                </button>
              );
            })}
          </div>

          {hasFilters && stores.data && (
            <div className="ms-auto flex shrink-0 items-center gap-2 ps-2">
              <span role="status" className="text-xs font-bold text-ink-3 tabular-nums">
                {t('{n} من {m}', { n: list.length, m: all.length })}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-brand-ink transition-colors hover:bg-brand/10"
              >
                <X aria-hidden="true" className="size-3.5" />
                {t('مسح الفلاتر')}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 pt-3">
        {stores.isLoading ? (
          <Loading />
        ) : stores.isError ? (
          <ErrorView message={(stores.error as Error).message} onRetry={() => stores.refetch()} />
        ) : list.length === 0 ? (
          <EmptyView
            icon={hasFilters ? SearchX : Inbox}
            message={
              q
                ? t('مفيش نتايج لـ "{q}"', { q: query.trim() })
                : hasFilters
                  ? t('مفيش محلات مطابقة للفلاتر دي')
                  : t('مفيش محلات هنا')
            }
            action={
              hasFilters ? (
                <Button size="md" variant="outline" onClick={resetFilters}>
                  {t('مسح الفلاتر')}
                </Button>
              ) : (
                <Button size="md" icon={<PlusSquare className="size-4" />} onClick={() => navigate('/admin/stores/new')}>
                  {t('أضف أول محل')}
                </Button>
              )
            }
          />
        ) : (
          groups.map(([status, items]) =>
            items.length === 0 ? null : (
              <section key={status} className="mb-4 last:mb-0">
                {shouldGroup && <GroupHeader status={status as StoreStatus} count={items.length} />}
                {view === 'grid' ? (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,310px),1fr))] gap-3.5 pb-2">
                    {items.map((s) => (
                      <AdminStoreCard key={s.id} store={s} />
                    ))}
                  </div>
                ) : (
                  <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                    {items.map((s) => (
                      <AdminStoreRow key={s.id} store={s} />
                    ))}
                  </div>
                )}
              </section>
            ),
          )
        )}
      </div>
    </div>
  );
}

function GroupHeader({ status, count }: { status: StoreStatus; count: number }) {
  const meta = storeStatus(status);
  return (
    <div className="flex items-center gap-2 px-0.5 pt-2 pb-2.5">
      <span
        className="grid size-6 place-items-center rounded-lg"
        style={{ background: `color-mix(in srgb, ${meta.color} 16%, transparent)`, color: meta.color }}
      >
        <meta.Icon aria-hidden="true" className="size-3.5" />
      </span>
      <h2 className="text-sm font-extrabold text-ink">{meta.label}</h2>
      <span className="rounded-full bg-surface-alt px-2 py-0.5 text-xs font-bold text-ink-2 tabular-nums">{count}</span>
    </div>
  );
}

function ToolbarSelect({
  icon: Icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative flex h-10.5 min-w-0 max-w-full items-center rounded-xl border border-line bg-surface ps-3 pe-8 text-[13px] font-bold text-ink transition-colors focus-within:border-brand hover:bg-surface-alt">
      <Icon aria-hidden="true" className="me-2 size-4 shrink-0 text-ink-3" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 max-w-[170px] cursor-pointer appearance-none truncate bg-transparent text-ink outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-surface text-ink">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2.5 size-4 text-ink-3" />
    </label>
  );
}

function ViewToggleButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={clsx(
        'relative z-[1] grid size-8.5 place-items-center rounded-full transition-colors duration-300',
        active ? 'text-white' : 'text-ink-2 hover:text-ink',
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}

export { TabHeader };
