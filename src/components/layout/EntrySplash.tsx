import clsx from 'clsx';
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { t } from '@/lib/i18n';
import { calmMotion, pourOutFrames } from '@/lib/liquid';
import { LEAVE_MS, useEntry } from '@/store/entry';

import './entry-splash.css';

/** The MARID logo loading over the whole page after a sign-in, then opening onto the visitor's home. */
export function EntrySplash() {
  const phase = useEntry((s) => s.phase);
  const role = useEntry((s) => s.role);
  const screen = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLDivElement>(null);
  // The screen opens as a liquid hole that grows out of the logo. With less motion asked for, it fades (the CSS).
  const pours = phase === 'leaving' && !calmMotion();

  useLayoutEffect(() => {
    const el = screen.current;
    if (!pours || !el) return undefined;
    const box = logo.current?.getBoundingClientRect();
    const x = box ? box.left + box.width / 2 : el.offsetWidth / 2;
    const y = box ? box.top + box.height / 2 : el.offsetHeight / 2;
    const pour = el.animate(pourOutFrames(x, y, el.offsetWidth, el.offsetHeight), { duration: LEAVE_MS, easing: 'linear', fill: 'forwards' });
    return () => pour.cancel();
  }, [pours]);

  if (phase === 'idle') return null;

  return createPortal(
    <div
      ref={screen}
      className={clsx('entry-splash', phase === 'leaving' && 'entry-splash-leaving', pours && 'entry-splash-pour')}
      role="status"
      aria-live="polite"
    >
      <div ref={logo} className="entry-splash-logo">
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
