/**
 * Small, deterministic math helpers shared by every FX effect.
 * Everything here is pure: same input, same output, no globals, no randomness
 * beyond the seeded generator.
 */

/** Clamp `value` into the inclusive `[min, max]` range. */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation between `a` and `b` by `t` (not clamped). */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smooth 0..1 easing with zero velocity at both ends.
 * Input is clamped, so out-of-range values behave like 0 or 1.
 */
export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Deterministic 32-bit PRNG (mulberry32).
 * Returns a generator producing floats in `[0, 1)`; the same seed always
 * yields the same sequence. Used whenever an effect needs reproducible
 * randomness (layout, glyphs, initial particle state).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Wrap `value` into `[0, length)`, handling negative input.
 * Returns 0 for non-positive lengths.
 */
export function wrap(value: number, length: number): number {
  if (!(length > 0)) return 0;
  const result = value % length;
  // Normalize negative zero so callers never see -0.
  if (result === 0) return 0;
  return result < 0 ? result + length : result;
}
