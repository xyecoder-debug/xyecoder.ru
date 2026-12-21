/**
 * The Konami matcher. Kept pure and framework-free so the key handling in the
 * host stays a thin listener and the sequence itself is unit tested.
 */

export const KONAMI_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
] as const;

export const KONAMI_LENGTH = KONAMI_SEQUENCE.length;

/** Single characters compare case-insensitively; named keys stay as they are. */
export function normalizeKonamiKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key;
}

/**
 * Advance the matcher by one key. A mismatch resets the sequence, except when
 * the key is the first step (ArrowUp), which then counts as a fresh start.
 */
export function advanceKonami(index: number, key: string): number {
  const normalized = normalizeKonamiKey(key);
  if (normalized === KONAMI_SEQUENCE[index]) return index + 1;
  return normalized === KONAMI_SEQUENCE[0] ? 1 : 0;
}
