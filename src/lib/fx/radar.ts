/**
 * Pure radar math for the projects scanner: polar conversion, blip lifetime
 * alpha and deterministic bearing placement.
 */

import {clamp} from './math';

/** The full turn in radians. */
const TAU = Math.PI * 2;

/** Golden angle in radians, used to rotate bearings between cycles. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Convert a polar offset to cartesian coordinates around `(cx, cy)`.
 * Pass a reusable `out` object to avoid allocating in a frame loop.
 */
export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  out?: {x: number; y: number},
): {x: number; y: number} {
  const point = out ?? {x: 0, y: 0};
  point.x = cx + Math.cos(angle) * radius;
  point.y = cy + Math.sin(angle) * radius;
  return point;
}

/**
 * Alpha of a radar blip over its lifetime: 1 at age 0, fading monotonically to
 * 0 once `age >= life`. Non-positive lifetimes are treated as already expired.
 */
export function blipAlpha(age: number, life: number): number {
  if (!(life > 0)) return 0;
  const t = clamp(age / life, 0, 1);
  return (1 - t) * (1 - t);
}

/**
 * Deterministic bearing in `[0, 2π)` for blip `i` out of `n`.
 * A cycle of `n` blips is spread evenly; each following cycle is rotated by
 * the golden angle so repeated scans never stack on the same spokes.
 */
export function bearingForIndex(i: number, n: number): number {
  const count = Math.max(1, Math.floor(n));
  const index = Math.max(0, Math.floor(i));
  const cycle = Math.floor(index / count);
  const slot = index % count;
  const offset = (cycle * GOLDEN_ANGLE) % TAU;
  return (offset + (slot / count) * TAU) % TAU;
}
