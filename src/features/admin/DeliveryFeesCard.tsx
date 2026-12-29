import { Bike, Pencil } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api/client';
import { Button, InlineError, Sheet, SoftCard, TextField } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { runAction } from '@/lib/run-action';

/**
 * The delivery prices, by road distance in whole kilometres (any started km counts): `baseFee` covers the first
 * `baseKm`, each km after them costs `perKmFee`, and from `flatFromKm` the fee is `flatFee` (also the most a
 * delivery costs).
 */
export interface DeliveryFees {
  baseFee: number;
  baseKm: number;
  perKmFee: number;
  flatFromKm: number;
  flatFee: number;
}

const KEY = ['admin', 'delivery-fees'] as const;

/** Admin dashboard: what a delivery costs. A change applies to new orders only. */
export function DeliveryFeesCard() {
  const fees = useQuery({ queryKey: KEY, queryFn: () => api.get<DeliveryFees>('/api/admin/delivery-fees') });
  const [editing, setEditing] = useState(false);
  const f = fees.data;

  return (
    <SoftCard className="p-4">
      <div className="flex items-center">
        <span className="font-extrabold text-ink">{t('سعر التوصيل')}</span>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />} disabled={!f} onClick={() => setEditing(true)}>
          {t('تعديل')}
        </Button>
      </div>
      {fees.isError ? (
        <button type="button" className="mt-2 text-sm text-brand-ink" onClick={() => fees.refetch()}>
          {t('تعذّر التحميل، حاول تاني')}
        </button>
      ) : (
        <div className="mt-2 flex items-start gap-2">
          <Bike className="mt-0.5 size-5 shrink-0 text-ink-2" />
          {!f ? (
            <span className="font-semibold text-ink">—</span>
          ) : (
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {t('{base} لحد {km} كم، وبعدها {per} لكل كم', {
                  base: formatPrice(f.baseFee),
                  km: f.baseKm,
                  per: formatPrice(f.perKmFee),
                })}
              </p>
              <p className="text-xs text-ink-3">{t('{flat} ثابت من {km} كم', { flat: formatPrice(f.flatFee), km: f.flatFromKm })}</p>
            </div>
          )}
        </div>
      )}
      <Sheet open={editing} onClose={() => setEditing(false)} title={t('سعر التوصيل')}>
        {editing && f && <FeesForm current={f} onClose={() => setEditing(false)} />}
      </Sheet>
    </SoftCard>
  );
}

function FeesForm({ current, onClose }: { current: DeliveryFees; onClose: () => void }) {
  const qc = useQueryClient();
  const [baseFee, setBaseFee] = useState(String(current.baseFee));
  const [baseKm, setBaseKm] = useState(String(current.baseKm));
  const [perKmFee, setPerKmFee] = useState(String(current.perKmFee));
  const [flatFromKm, setFlatFromKm] = useState(String(current.flatFromKm));
  const [flatFee, setFlatFee] = useState(String(current.flatFee));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const texts = [baseFee, baseKm, perKmFee, flatFromKm, flatFee];
    const next: DeliveryFees = {
      baseFee: Number(baseFee),
      baseKm: Number(baseKm),
      perKmFee: Number(perKmFee),
      flatFromKm: Number(flatFromKm),
      flatFee: Number(flatFee),
    };
    const prices = [next.baseFee, next.perKmFee, next.flatFee];
    // The same limits as the server (UpdateDeliveryFeeSettingsCommandValidator).
    if (texts.some((v) => v.trim() === '') || prices.some((v) => Number.isNaN(v) || v < 0 || v > 10000)) {
      return setError(t('اكتب أسعار صحيحة'));
    }
    if (!Number.isInteger(next.baseKm) || !Number.isInteger(next.flatFromKm) || next.baseKm < 0 || next.flatFromKm > 1000) {
      return setError(t('الكيلومترات لازم تبقى أرقام صحيحة'));
    }
    if (next.flatFromKm <= next.baseKm) return setError(t('السعر الثابت لازم يبدأ بعد كيلومترات السعر الأساسي'));
    if (next.flatFee < next.baseFee) return setError(t('السعر الثابت مينفعش يبقى أقل من السعر الأساسي'));
    setError(null);
    setBusy(true);
    const ok = await runAction(async () => {
      qc.setQueryData(KEY, await api.put<DeliveryFees>('/api/admin/delivery-fees', next));
    }, t('سعر التوصيل اتحفظ'));
    setBusy(false);
    if (ok) onClose();
  }

  const egp = <span className="text-sm">{t('ج.م')}</span>;
  const km = <span className="text-sm">{t('كم')}</span>;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-xs text-ink-3">
        {t('المسافة بطول الطريق من المحل للزبون، وأي جزء من كيلو بيتحسب كيلو. التغيير بيمشي على الأوردرات الجديدة بس.')}
      </p>
      <TextField
        name="baseFee"
        type="number"
        inputMode="decimal"
        ltr
        label={t('السعر الأساسي')}
        value={baseFee}
        onChange={(e) => setBaseFee(e.target.value)}
        end={egp}
      />
      <TextField
        name="baseKm"
        type="number"
        inputMode="numeric"
        ltr
        label={t('السعر الأساسي بيغطي أول')}
        value={baseKm}
        onChange={(e) => setBaseKm(e.target.value)}
        end={km}
      />
      <TextField
        name="perKmFee"
        type="number"
        inputMode="decimal"
        ltr
        label={t('سعر كل كيلو بعد كده')}
        value={perKmFee}
        onChange={(e) => setPerKmFee(e.target.value)}
        end={egp}
      />
      <TextField
        name="flatFromKm"
        type="number"
        inputMode="numeric"
        ltr
        label={t('السعر الثابت يبدأ من')}
        value={flatFromKm}
        onChange={(e) => setFlatFromKm(e.target.value)}
        end={km}
      />
      <TextField
        name="flatFee"
        type="number"
        inputMode="decimal"
        ltr
        label={t('السعر الثابت للمسافات البعيدة (وأقصى سعر توصيل)')}
        value={flatFee}
        onChange={(e) => setFlatFee(e.target.value)}
        end={egp}
      />
      {error && <InlineError message={error} />}
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="md" onClick={onClose}>
          {t('إلغاء')}
        </Button>
        <Button type="submit" size="md" loading={busy}>
          {t('حفظ')}
        </Button>
      </div>
    </form>
  );
}
