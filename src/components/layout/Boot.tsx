import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { bootDone, bootPlays } from '@/lib/boot';
import { pourOutFrames } from '@/lib/liquid';

import './boot.css';

/** The logo comes together, flies to its place in the page, and the page pours out from there. */
const HOLD_MS = 520;
const FLY_MS = 560;
const POUR_MS = 1050;
/** The dark sheet behind opens a moment after the wine one, which leaves a band between the two edges. */
const BAND_MS = 90;
const LOGO_PX = 120;

/**
 * The opening, once per browser tab: a wine screen with the MARID logo, which flies to the brand mark of the
 * page under it (the sidebar's, or the header's on a phone) and the screen opens as a liquid hole from that spot.
 * A page with no brand mark (the sign-in page) opens from the middle.
 */
export function Boot() {
  const [on, setOn] = useState(bootPlays);
  const front = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!on) return undefined;
    const running: Animation[] = [];
    const start = window.setTimeout(() => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      // The first brand mark that is really on screen: the phone's menu keeps one off to the side.
      const mark = [...document.querySelectorAll<HTMLElement>('[data-brand-mark]')].find((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.right > 0 && box.left < width && box.bottom > 0 && box.top < height;
      });
      const box = mark?.getBoundingClientRect();
      const x = box ? box.left + box.width / 2 : width / 2;
      const y = box ? box.top + box.height / 2 : height / 2;

      if (logo.current && mark && box) {
        const scale = box.width / LOGO_PX;
        // The logo takes the mark's corners as it lands (a round mark in the sidebar, a rounded one in the header).
        const corner = Math.min(LOGO_PX / 2, (parseFloat(getComputedStyle(mark).borderRadius) || 10) / scale);
        running.push(
          logo.current.animate(
            [
              { translate: '0px 0px', scale: '1', borderRadius: '32px' },
              { translate: `${x - width / 2}px ${y - height / 2}px`, scale: String(scale), borderRadius: `${corner}px` },
            ],
            { duration: FLY_MS, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', fill: 'forwards' },
          ),
        );
      }
      if (logo.current) {
        running.push(logo.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: FLY_MS, fill: 'forwards' }));
      }

      // One drop for both sheets, so their edges run side by side.
      const frames = pourOutFrames(x, y, width, height);
      const opens = FLY_MS - 140;
      if (front.current) running.push(front.current.animate(frames, { duration: POUR_MS, delay: opens, easing: 'linear', fill: 'forwards' }));
      const last = back.current?.animate(frames, { duration: POUR_MS, delay: opens + BAND_MS, easing: 'linear', fill: 'forwards' });
      if (!last) return;
      running.push(last);
      last.finished.then(
        () => {
          setOn(false);
          bootDone();
        },
        () => {
          // Cancelled: the screen was taken away mid-way.
        },
      );
    }, HOLD_MS);

    return () => {
      window.clearTimeout(start);
      running.forEach((animation) => animation.cancel());
    };
  }, [on]);

  if (!on) return null;

  return createPortal(
    <div className="boot" aria-hidden="true">
      <div ref={back} className="boot-sheet boot-back" />
      <div ref={front} className="boot-sheet boot-front" />
      <img ref={logo} className="boot-logo" src="/logo.png" alt="" width={LOGO_PX} height={LOGO_PX} />
    </div>,
    document.body,
  );
}
