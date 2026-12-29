import clsx from 'clsx';
import { Moon, Sun } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';

import { resolvePalette, useTheme } from '@/lib/theme';
import { t } from '@/lib/i18n';

import './theme-toggle.css';

const REVEAL_MS = 550;

/**
 * Runs `change` (which switches the palette) with the new colors spreading in a circle from (x, y).
 * Browsers without view transitions, and visitors who asked for less motion, get the change at once.
 */
function revealFrom(x: number, y: number, change: () => void) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduced) {
    change();
    return;
  }

  const root = document.documentElement;
  root.classList.add('theme-switching');
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready
    .then(() => {
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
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
