import { calmMotion } from './liquid';

// The opening (components/layout/Boot.tsx): the logo on a wine screen, which then opens onto the page.
// It plays once per browser tab, so a reload or a second page does not make the visitor wait again.

const KEY = 'sharm-booted';

/** How long the page's own opening (cards landing, the header's buttons) waits, so it plays as the screen clears. */
export const BOOT_BASE_MS = 1000;

function decide(): boolean {
  try {
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, '1');
  } catch {
    // No storage (private mode, a blocked cookie jar): no way to play it only once, so it is left out.
    return false;
  }
  return !calmMotion();
}

/** Whether the opening plays for this page load. Decided once, when the app starts. */
export const bootPlays = decide();

// index.css adds --base to every opening delay.
if (bootPlays) document.documentElement.style.setProperty('--base', `${BOOT_BASE_MS}ms`);

/** True while the page's opening is still held back for the boot screen. */
export const bootHolds = () => document.documentElement.style.getPropertyValue('--base') !== '';

/** Called when the boot screen is gone: pages opened from now on start their opening at once. */
export function bootDone() {
  // A little later, so an opening that is still playing is not cut short.
  window.setTimeout(() => document.documentElement.style.removeProperty('--base'), 1600);
}
