import { LoyaltySettingsCard } from '@/features/loyalty/LoyaltyAdmin';
import { t } from '@/lib/i18n';

import { AppFeaturesCard } from './AppFeaturesCard';
import { DeliveryFeesCard } from './DeliveryFeesCard';
import { TitleWords } from '@/components/layout/AppShell';

/** Admin: every app-wide setting in one place (delivery prices, the points rule, the apps' switches). */
export function AdminSettingsPage() {
  return (
    <div className="pb-28 md:pb-8">
      <div className="px-4 pt-[max(env(safe-area-inset-top),10px)] md:pt-6">
        <h1 className="page-title"><TitleWords text={t('الإعدادات')} /></h1>
        <p className="text-[13px] font-medium text-ink-3">{t('سعر التوصيل، نظام النقط، وإعدادات التطبيق')}</p>
      </div>

      {/* Wide screens: two columns of even height (the two short cards beside the long one). */}
      <div className="grid items-start gap-4 px-4 pt-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <DeliveryFeesCard />
          <LoyaltySettingsCard />
        </div>
        <AppFeaturesCard />
      </div>
    </div>
  );
}
