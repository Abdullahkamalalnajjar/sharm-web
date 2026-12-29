import type { CSSProperties } from 'react';

import { useStoreCategories } from '@/api/queries';
import { AppImage } from '@/components/ui';
import { t } from '@/lib/i18n';
import { localized } from '@/lib/localized';
import { categoryLook } from '@/lib/meta';

/** Where a tile floats around the genie: which edge it hangs from, how far in and down, its size and its tilt. */
const SPOTS: { side: 'left' | 'right'; x: string; y: string; scale: number; tilt: number; delay: number }[] = [
  { side: 'left', x: '4%', y: '3%', scale: 1, tilt: -8, delay: 0 },
  { side: 'right', x: '7%', y: '9%', scale: 0.88, tilt: 7, delay: 0.7 },
  { side: 'left', x: '2%', y: '37%', scale: 0.84, tilt: 6, delay: 1.3 },
  { side: 'right', x: '2%', y: '41%', scale: 1, tilt: -6, delay: 1.9 },
  { side: 'left', x: '9%', y: '68%', scale: 0.92, tilt: -5, delay: 2.4 },
  { side: 'right', x: '10%', y: '71%', scale: 0.8, tilt: 5, delay: 3 },
];

/** Shown until the categories load, and for good if they cannot be read: the same kinds of store, as icons. */
const FALLBACK_ICONS = ['restaurant', 'supermarket', 'pharmacy', 'bakery', 'cafe', 'sweets'];

/** The sky's stars: where each one is (percent of the page), how big, and when it starts to twinkle. */
const STARS: { x: number; y: number; size: number; delay: number }[] = [
  { x: 6, y: 14, size: 14, delay: 0 },
  { x: 17, y: 71, size: 10, delay: 1.1 },
  { x: 24, y: 9, size: 9, delay: 2.3 },
  { x: 33, y: 88, size: 15, delay: 0.6 },
  { x: 41, y: 22, size: 11, delay: 3.1 },
  { x: 47, y: 62, size: 8, delay: 1.7 },
  { x: 55, y: 6, size: 13, delay: 2.8 },
  { x: 63, y: 93, size: 9, delay: 0.3 },
  { x: 72, y: 16, size: 8, delay: 3.6 },
  { x: 81, y: 4, size: 12, delay: 1.4 },
  { x: 93, y: 12, size: 10, delay: 2 },
  { x: 96, y: 58, size: 13, delay: 0.9 },
  { x: 88, y: 95, size: 9, delay: 3.3 },
  { x: 3, y: 46, size: 9, delay: 2.6 },
];

/**
 * The sign-in page's backdrop, behind everything and from edge to edge: the room's lights and a sky of small
 * stars. The page itself is wine (LoginPage), so the form and the genie stand in one place, with no line between them.
 */
export function LoginBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <span className="absolute -start-32 -top-40 size-[34rem] rounded-full bg-white/14 blur-3xl" />
      <span className="absolute -bottom-40 start-1/4 size-[36rem] rounded-full bg-accent/20 blur-3xl" />
      <span className="absolute -end-24 top-1/4 size-[30rem] rounded-full bg-brand-light/40 blur-3xl" />
      {STARS.map((s) => (
        <svg
          key={`${s.x}-${s.y}`}
          viewBox="0 0 24 24"
          className="twinkle absolute fill-highlight"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        >
          <path d="M12 0C12.8 7.5 16.5 11.2 24 12 16.5 12.8 12.8 16.5 12 24 11.2 16.5 7.5 12.8 0 12 7.5 11.2 11.2 7.5 12 0Z" />
        </svg>
      ))}
      {/* Phones have no room for the scene: the genie stays as a faint figure at the foot of the page. */}
      <img
        src="/genie.webp"
        alt=""
        className="absolute bottom-0 left-1/2 h-[44dvh] w-auto max-w-none -translate-x-1/2 opacity-[0.16] [mask-image:linear-gradient(to_bottom,black_55%,transparent)] lg:hidden"
      />
    </div>
  );
}

/**
 * The sign-in page's scene (wide screens), on the page's own backdrop: the genie rising, and around him what
 * he brings: the stores' categories (restaurants, the market, the pharmacy...) as floating tiles with the admin's
 * own pictures. The name and the line sit over the scene.
 */
export function LoginScene() {
  // The home's categories, the main ones with a picture first; nothing here needs an account.
  const categories = useStoreCategories().data ?? [];
  const pictured = categories.filter((c) => c.imageUrl).slice(0, SPOTS.length);
  const tiles =
    pictured.length >= 3
      ? pictured.map((c) => ({ key: String(c.id), label: localized(c.name, c.nameEn, c.nameRu, c.nameTr, c.nameIt), imageUrl: c.imageUrl, icon: c.icon }))
      : FALLBACK_ICONS.map((icon) => ({ key: icon, label: categoryLook(icon).hint, imageUrl: null, icon }));

  return (
    <aside className="relative hidden min-h-dvh flex-col text-white lg:flex">
      <div className="relative z-10 flex flex-col items-center px-10 pt-[clamp(1.75rem,6vh,3.5rem)] text-center">
        <img src="/logo.png" alt="" width={84} height={84} className="size-[84px] rounded-[26px] shadow-[0_18px_44px_rgb(0_0_0/0.35)] ring-1 ring-white/25" />
        <h1 className="mt-4 text-[clamp(2.25rem,3.4vw,3.25rem)] font-black leading-tight">MARID Egypt</h1>
        <p className="mt-1 max-w-md text-[clamp(1rem,1.25vw,1.25rem)] font-semibold text-white/85">{t('أكل، سوبر ماركت، وصيدليات لحد باب البيت')}</p>
      </div>

      {/* The scene: fills what the name leaves of the half. Its sides are the screen's, not the text's, so it reads the same in Arabic. */}
      <div dir="ltr" className="relative min-h-0 flex-1">
        {/* A gold light behind him. */}
        <span aria-hidden="true" className="pointer-events-none absolute bottom-[8%] left-1/2 aspect-square h-[74%] -translate-x-1/2 rounded-full bg-accent/30 blur-3xl" />
        {/* His tail fades out in the picture itself (a mask here would cut his shadow off at the picture's box). */}
        <img
          src="/genie.webp"
          alt=""
          width={780}
          height={880}
          className="hero-float absolute bottom-0 left-1/2 h-[94%] w-auto max-w-none object-contain drop-shadow-[0_24px_50px_rgb(0_0_0/0.45)]"
          style={{ '--float-x': '-50%', '--float-tilt': '0deg', '--float-rise': '-10px', animationDuration: '8s' } as CSSProperties}
        />
        {tiles.map((tile, i) => {
          const spot = SPOTS[i];
          const look = categoryLook(tile.icon);
          return (
            <span
              key={tile.key}
              title={tile.label}
              className="hero-float absolute grid aspect-square place-items-center overflow-hidden rounded-[26%] bg-white/12 shadow-[0_18px_40px_rgb(0_0_0/0.38)] ring-1 ring-white/30 backdrop-blur-sm"
              style={
                {
                  [spot.side]: spot.x,
                  top: spot.y,
                  width: `calc(clamp(64px, 6.4vw, 112px) * ${spot.scale})`,
                  '--float-x': '0px',
                  '--float-tilt': `${spot.tilt}deg`,
                  '--float-rise': '-12px',
                  animationDelay: `${spot.delay}s`,
                } as CSSProperties
              }
            >
              <look.Icon className="size-[46%] text-white" strokeWidth={1.8} />
              {tile.imageUrl && <AppImage url={tile.imageUrl} alt={tile.label} fallback={null} className="absolute inset-0" />}
            </span>
          );
        })}
      </div>
    </aside>
  );
}
