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

/**
 * The brand half of the sign-in page (wide screens): the genie rising in the middle, and around him what he
 * brings: the stores' categories (restaurants, the market, the pharmacy...) as floating tiles with the admin's
 * own pictures. The name and the line sit over the scene.
 */
export function LoginHero() {
  // The home's categories, the main ones with a picture first; nothing here needs an account.
  const categories = useStoreCategories().data ?? [];
  const pictured = categories.filter((c) => c.imageUrl).slice(0, SPOTS.length);
  const tiles =
    pictured.length >= 3
      ? pictured.map((c) => ({ key: String(c.id), label: localized(c.name, c.nameEn, c.nameRu, c.nameTr, c.nameIt), imageUrl: c.imageUrl, icon: c.icon }))
      : FALLBACK_ICONS.map((icon) => ({ key: icon, label: categoryLook(icon).hint, imageUrl: null, icon }));

  return (
    <aside className="relative isolate hidden min-h-dvh flex-col overflow-hidden bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white lg:flex">
      {/* The room's lights: a pale one over the name, a gold one behind the genie. */}
      <span aria-hidden="true" className="pointer-events-none absolute -start-24 -top-28 -z-10 size-[26rem] rounded-full bg-white/15 blur-3xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -end-20 -z-10 size-[30rem] rounded-full bg-accent/30 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center px-10 pt-[clamp(1.75rem,6vh,3.5rem)] text-center">
        <img src="/logo.png" alt="" width={84} height={84} className="size-[84px] rounded-[26px] shadow-[0_18px_44px_rgb(0_0_0/0.35)] ring-1 ring-white/25" />
        <h1 className="mt-4 text-[clamp(2.25rem,3.4vw,3.25rem)] font-black leading-tight">MARID Egypt</h1>
        <p className="mt-1 max-w-md text-[clamp(1rem,1.25vw,1.25rem)] font-semibold text-white/85">{t('أكل، سوبر ماركت، وصيدليات لحد باب البيت')}</p>
      </div>

      {/* The scene: fills what the name leaves of the half. Its sides are the screen's, not the text's, so it reads the same in Arabic. */}
      <div dir="ltr" className="relative min-h-0 flex-1">
        <span aria-hidden="true" className="pointer-events-none absolute bottom-[6%] left-1/2 aspect-square h-[78%] -translate-x-1/2 rounded-full bg-accent/30 blur-3xl" />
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
        {/* The genie's tail fades into the floor. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-t from-brand-dark to-transparent" />
      </div>
    </aside>
  );
}
