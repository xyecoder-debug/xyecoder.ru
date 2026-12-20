/**
 * Glyph and token pools for the digital-rain and terminal-stream effects.
 * All picks are derived from seeds so a given layout is reproducible.
 */

/** Half-width katakana, digits and terminal punctuation used by the matrix rain. */
export const MATRIX_GLYPHS: string[] = (
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン' +
  '0123456789ABCDEF$#@%&*+=<>'
).split('');

/** Short, neutral code-ish tokens for the terminal data stream (no fake data). */
export const DATA_STREAM_TOKENS: string[] = [
  '[net]',
  '[io]',
  '[ok]',
  '[sync]',
  '[gfx]',
  '[dbg]',
  '[buf]',
  'GET /',
  'POST /',
  'rAF',
  'ctx',
  'dt',
  'stream',
  'buffer',
  'frame',
  'pointer',
  'render',
  'canvas',
  'flush',
  'queue',
  '->',
  '::',
];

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

/**
 * Four lowercase hex characters derived from `seed`
 * (e.g. `hexToken(7)` always returns the same pair).
 */
export function hexToken(seed: number): string {
  const value = Math.floor(firstUnit(seed) * 0x10000);
  return (value | 0x10000).toString(16).slice(1);
}

/** One glyph from `MATRIX_GLYPHS` derived from `seed`; allocation-free. */
export function glyphAt(seed: number): string {
  return MATRIX_GLYPHS[Math.floor(firstUnit(seed) * MATRIX_GLYPHS.length)];
}
