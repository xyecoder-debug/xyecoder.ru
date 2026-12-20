/**
 * Glyph pools for the digital-rain effect. Picks are derived from seeds so a
 * given layout is reproducible.
 */

/**
 * Half-width katakana, digits and terminal punctuation used by the matrix rain.
 * The pixel mono font has no katakana, so those glyphs render from the
 * documented ui-monospace fallback (see public/fonts/README).
 */
export const MATRIX_GLYPHS: string[] = (
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン' +
  '0123456789ABCDEF$#@%&*+=<>'
).split('');

/**
 * First mulberry32 value for a seed, inlined so seeded picks allocate nothing
 * (the generator version creates a closure per call).
 */
function firstUnit(seed: number): number {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** One glyph from `MATRIX_GLYPHS` derived from `seed`; allocation-free. */
export function glyphAt(seed: number): string {
  return MATRIX_GLYPHS[Math.floor(firstUnit(seed) * MATRIX_GLYPHS.length)];
}
