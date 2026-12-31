// The liquid edge: a round drop with a wavy rim that grows from a point until it covers a box.
// The theme switch pours the new colors out of the button with it, and the screen after a sign-in
// opens through it as a hole.

/** How many points the rim is drawn through, and how many steps one pour is cut into. */
const RIM_POINTS = 12;
const STEPS = 32;
/** How far a wave may push the rim in or out, as a share of the drop's size. */
const WAVE = 0.22;

/** Slow, fast, slow. */
const smooth = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A closed curve through the points. Every drop has the same commands, so a browser can blend one into the next. */
function closedCurve(points: Array<[number, number]>): string {
  const count = points.length;
  const n = (v: number) => v.toFixed(1);
  let path = `M ${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < count; i++) {
    const before = points[(i - 1 + count) % count];
    const from = points[i];
    const to = points[(i + 1) % count];
    const after = points[(i + 2) % count];
    // A Catmull-Rom segment as a cubic Bézier: each handle follows the line between the point's neighbors.
    const c1x = from[0] + (to[0] - before[0]) / 6;
    const c1y = from[1] + (to[1] - before[1]) / 6;
    const c2x = to[0] - (after[0] - from[0]) / 6;
    const c2y = to[1] - (after[1] - from[1]) / 6;
    path += ` C ${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(to[0])} ${n(to[1])}`;
  }
  return `${path} Z`;
}

/**
 * The drop that starts at (x, y) inside a `width` by `height` box. The returned function gives its outline
 * at `progress` (0: a dot, 1: past every corner of the box).
 */
export function liquidDrop(x: number, y: number, width: number, height: number): (progress: number) => string {
  const farthest = Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y),
  );
  // Even where a wave pulls the rim in, the last outline has to clear the farthest corner.
  const full = farthest / (1 - WAVE) + 48;
  const turn = Math.random() * Math.PI * 2;
  const offsets = Array.from({ length: RIM_POINTS }, () => Math.random() * Math.PI * 2);

  return (progress) => {
    const p = Math.min(1, Math.max(0, progress));
    const size = Math.max(0.5, full * smooth(p));
    const drift = p * Math.PI * 2;
    const points: Array<[number, number]> = [];
    for (let i = 0; i < RIM_POINTS; i++) {
      const angle = (i / RIM_POINTS) * Math.PI * 2 + turn + p * 0.8;
      const wave =
        0.5 * Math.sin(2 * angle + offsets[i] + drift) +
        0.32 * Math.sin(3 * angle - drift * 1.3 + offsets[(i + 4) % RIM_POINTS]) +
        0.18 * Math.sin(5 * angle + drift * 0.6);
      const reach = size * (1 + WAVE * wave);
      points.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]);
    }
    return closedCurve(points);
  };
}

/** True when the visitor asked for less motion, or the browser cannot animate an element. */
export function calmMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || typeof Element.prototype.animate !== 'function';
}

/** Keyframes that reveal a box from (x, y): what is inside the growing drop shows. */
export function pourInFrames(x: number, y: number, width: number, height: number): Keyframe[] {
  const drop = liquidDrop(x, y, width, height);
  return Array.from({ length: STEPS + 1 }, (_, step) => ({ clipPath: `path("${drop(step / STEPS)}")` }));
}

/** Keyframes that open a box from (x, y): the growing drop is a hole in it. */
export function pourOutFrames(x: number, y: number, width: number, height: number): Keyframe[] {
  const drop = liquidDrop(x, y, width, height);
  const sheet = `M 0 0 H ${width} V ${height} H 0 Z`;
  return Array.from({ length: STEPS + 1 }, (_, step) => ({ clipPath: `path(evenodd, "${sheet} ${drop(step / STEPS)}")` }));
}
