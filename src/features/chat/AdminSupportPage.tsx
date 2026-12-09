import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { errorMessage } from '@/api/client';
import { PageHeader } from '@/components/layout/AppShell';
import { AppImage, EmptyView, ErrorView, Loading, SoftCard } from '@/components/ui';
import { currentLanguage, t } from '@/lib/i18n';

import { ChatSheet, useSupportThreads, type SupportThread } from './chat';

function when(iso: string): string {
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  return d.toLocaleString(currentLanguage() === 'ar' ? 'ar-EG' : currentLanguage(), { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });
}

/** The admin's support inbox: one conversation per customer, newest first. */
export function AdminSupportPage() {
  const threads = useSupportThreads();
  const [open, setOpen] = useState<SupportThread | null>(null);
  // Opened from a notification: ?customer=<id>.
  const [params, setParams] = useSearchParams();
  const linked = params.get('customer');
  useEffect(() => {
    if (!linked || !threads.data) return;
    const th = threads.data.find((x) => x.customerId === linked);
    if (th) setOpen(th);
    setParams({}, { replace: true });
  }, [linked, threads.data]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-3xl pb-16">
      <PageHeader title={t('رسايل الدعم')} />
      <div className="px-4">
        {threads.isLoading ? (
          <Loading />
        ) : threads.isError ? (
          <ErrorView message={errorMessage(threads.error)} onRetry={() => threads.refetch()} />
        ) : !threads.data?.length ? (
          <EmptyView icon={MessageCircle} message={t('مفيش رسايل لسه')} />
        ) : (
          <div className="flex flex-col gap-2">
            {threads.data.map((th) => {
              const name = th.customerName || th.customerPhone || th.customerEmail || t('زبون');
              return (
                <button key={th.customerId} type="button" onClick={() => setOpen(th)} className="text-start">
                  <SoftCard className="flex items-center gap-3 p-3.5 hover:bg-surface-alt">
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-brand/12 text-lg font-black text-brand-ink">
                      <AppImage url={th.customerPhotoUrl} fallback={name.charAt(0).toUpperCase()} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate font-extrabold text-ink">{name}</span>
                        <span className="shrink-0 text-[11px] text-ink-3">{when(th.lastSentUtc)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2">
                          {th.lastSender === 'Admin' && `${t('إنت')}: `}
                          {th.lastText}
                        </span>
                        {th.unread > 0 && (
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-black text-white">{th.unread}</span>
                        )}
                      </span>
                    </span>
                  </SoftCard>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {open && (
        <ChatSheet
          thread={{ type: 'adminSupport', customerId: open.customerId, name: open.customerName || open.customerPhone || open.customerEmail || t('زبون') }}
          open
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
