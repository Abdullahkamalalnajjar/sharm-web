import clsx from 'clsx';
import { Moon, Sun } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';

import { t } from '@/lib/i18n';
import { calmMotion, pourInFrames } from '@/lib/liquid';
import { resolvePalette, useTheme } from '@/lib/theme';

import './theme-toggle.css';

const REVEAL_MS = 1100;

/**
 * Runs `change` (which switches the palette) with the new colors pouring out of (x, y) like a liquid.
 * Browsers without view transitions, and visitors who asked for less motion, get the change at once.
 */
function revealFrom(x: number, y: number, change: () => void) {
  if (!document.startViewTransition || calmMotion()) {
    change();
    return;
  }

  const root = document.documentElement;
  root.classList.add('theme-switching');
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready
    .then(() => {
      // The drop already speeds up and slows down by itself, so the steps are played evenly.
      root.animate(pourInFrames(x, y, window.innerWidth, window.innerHeight), {
        duration: REVEAL_MS,
        easing: 'linear',
        pseudoElement: '::view-transition-new(root)',
      });
    })
    .catch(() => {
      // The transition was skipped (e.g. the tab is hidden): the theme changed anyway.
    });
  void transition.finished.finally(() => root.classList.remove('theme-switching'));
}

/** Header button (on the brand bar): one press switches between the dark and the light theme. */
export function ThemeButton() {
  const { theme, setTheme } = useTheme();
  const palette = resolvePalette(theme);
  // The icon turns over only after a press, not when the page loads.
  const [pressed, setPressed] = useState(false);
  const Icon = palette === 'dark' ? Moon : Sun;
  const label = `${t('المظهر')}: ${t(palette === 'dark' ? 'غامق' : 'فاتح')}`;

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    revealFrom(box.left + box.width / 2, box.top + box.height / 2, () => {
      setTheme(palette === 'dark' ? 'light' : 'dark');
      setPressed(true);
    });
  }

  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="hdr-btn">
      <Icon key={palette} className={clsx('size-5', pressed && 'theme-flip')} />
    </button>
  );
}
