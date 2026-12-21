/**
 * Slot-number helpers. A formatted stat value is split into single characters:
 * digits get their own rolling column, everything else (spaces, separators,
 * suffixes) stays static so the real text is never reflowed.
 */

export type SlotChar = {char: string; digit: number | null};

/** Four cycles of 0-9: enough strip for a full ten-step roll from any settle. */
export const SLOT_STRIP = Array.from({length: 40}, (_, index) => index % 10);

/** Index in SLOT_STRIP where a digit settles (two cycles in). */
export function slotSettleIndex(digit: number): number {
  return 20 + (digit % 10);
}

export function parseSlotValue(value: string): SlotChar[] {
  return Array.from(value).map((char) => (/\d/.test(char) ? {char, digit: Number(char)} : {char, digit: null}));
}
