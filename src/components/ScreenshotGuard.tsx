import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import { t } from '@/lib/i18n';

/**
 * Pharmacy pages, like in the apps: makes screenshots harder. A browser can't block the system's screenshot keys,
 * so this covers the page while the window is not in front (snipping tools, screen recorders taking focus) or when
 * a screenshot shortcut is pressed, empties the clipboard after Print Screen, and stops printing, saving pictures
 * and copying text.
 */
export function ScreenshotGuard({ enabled }: { enabled: boolean }) {
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    document.body.classList.add('no-capture');
    let timer: number | undefined;
    const cover = (ms?: number) => {
      setCovered(true);
      window.clearTimeout(timer);
      if (ms) timer = window.setTimeout(() => setCovered(false), ms);
    };
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      // macOS takes Cmd+Shift+3/4/5 before the page sees the digit: cover as soon as Cmd and Shift are both down.
      if (e.type === 'keydown' && ((key === 'shift' && e.metaKey) || (key === 'meta' && e.shiftKey))) {
        cover(4000);
        return;
      }
      const shortcut =
        key === 'printscreen' ||
        (e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(key)) || // macOS, Windows + Shift + S
        ((e.ctrlKey || e.metaKey) && key === 'p');
      if (!shortcut) return;
      if (key === 'p') e.preventDefault();
      cover(2500);
      if (key === 'printscreen') navigator.clipboard?.writeText('').catch(() => {});
    };
    const onBlur = () => cover();
    // Cmd / Shift let go: the screenshot shortcut was not used (keep the cover a moment for Cmd+Shift+4's selection).
    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.key === 'Meta' || e.key === 'Shift') && !e.metaKey && !e.shiftKey) cover(1500);
    };
    const onFocus = () => setCovered(false);
    const onVisibility = () => (document.hidden ? cover() : setCovered(false));
    const stop = (e: Event) => e.preventDefault();

    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('contextmenu', stop);
    document.addEventListener('copy', stop);
    document.addEventListener('dragstart', stop);
    return () => {
      window.clearTimeout(timer);
      document.body.classList.remove('no-capture');
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('contextmenu', stop);
      document.removeEventListener('copy', stop);
      document.removeEventListener('dragstart', stop);
      setCovered(false);
    };
  }, [enabled]);

  if (!enabled || !covered) return null;
  return (
    <div className="fixed inset-0 z-[1000] grid place-items-center bg-bg/80 backdrop-blur-2xl" onClick={() => setCovered(false)}>
      <div className="flex flex-col items-center gap-3 px-6 text-center">
        <ShieldCheck className="size-14 text-brand" />
        <p className="text-lg font-extrabold text-ink">{t('صفحات الصيدلية محمية')}</p>
        <p className="max-w-xs text-sm text-ink-2">{t('مش مسموح بتصوير الشاشة في صفحات الصيدلية.')}</p>
      </div>
    </div>
  );
}
