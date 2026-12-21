/**
 * One event for every easter egg. Any component can call `runEasterEgg(id)`;
 * the single `EasterEggHost` mounted in the layout listens and renders the
 * reversible overlay (or the fortune toast).
 */

import {unlockAchievement} from './achievements';

export const EASTER_EGG_EVENT = 'xyecoder:easter-egg';

/** Fired when the Konami sequence lands: the pixel cat goes super for a beat. */
export const SUPERCAT_EVENT = 'xyecoder:supercat';

export const EASTER_EGG_IDS = ['glitch', 'reboot', 'rain', 'party', 'fortune', 'credits'] as const;
export type EasterEggId = (typeof EASTER_EGG_IDS)[number];

export function isEasterEggId(value: unknown): value is EasterEggId {
  return typeof value === 'string' && (EASTER_EGG_IDS as readonly string[]).includes(value);
}

/** Fire an egg and unlock its badge. Safe to call on the server (no-op). */
export function runEasterEgg(id: EasterEggId): void {
  if (typeof window === 'undefined') return;
  unlockAchievement(id);
  window.dispatchEvent(new CustomEvent<EasterEggId>(EASTER_EGG_EVENT, {detail: id}));
}
