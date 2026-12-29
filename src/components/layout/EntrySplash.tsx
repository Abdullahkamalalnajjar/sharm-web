import clsx from 'clsx';
import { createPortal } from 'react-dom';

import { t } from '@/lib/i18n';
import { useEntry } from '@/store/entry';

import './entry-splash.css';

/** The MARID logo loading over the whole page after a sign-in, then opening onto the visitor's home. */
export function EntrySplash() {
  const phase = useEntry((s) => s.phase);
  const role = useEntry((s) => s.role);
  if (phase === 'idle') return null;

  return createPortal(
    <div className={clsx('entry-splash', phase === 'leaving' && 'entry-splash-leaving')} role="status" aria-live="polite">
      <div className="entry-splash-logo">
        <span className="entry-splash-glow" aria-hidden="true" />
        <span className="entry-splash-ring" aria-hidden="true" />
        <img src="/logo.png" alt="" width={104} height={104} />
      </div>
      <p className="entry-splash-name">MARID Egypt</p>
      <p className="entry-splash-text">{role === 'admin' ? t('لوحة التحكم') : t('أهلاً بيك')}</p>
      <span className="entry-splash-bar" aria-hidden="true">
        <span />
      </span>
    </div>,
    document.body,
  );
}
