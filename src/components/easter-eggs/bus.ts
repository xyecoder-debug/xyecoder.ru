/**
 * One event for every easter egg. Any component can call `runEasterEgg(id)`;
 * the single `EasterEggHost` mounted in the layout listens and renders the
 * reversible overlay.
 */

export const EASTER_EGG_EVENT = 'xyecoder:easter-egg';

export const EASTER_EGG_IDS = ['glitch', 'credits'] as const;
export type EasterEggId = (typeof EASTER_EGG_IDS)[number];

export function isEasterEggId(value: unknown): value is EasterEggId {
  return typeof value === 'string' && (EASTER_EGG_IDS as readonly string[]).includes(value);
}

/** Fire an egg. Safe to call on the server (no-op). */
export function runEasterEgg(id: EasterEggId): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<EasterEggId>(EASTER_EGG_EVENT, {detail: id}));
}
