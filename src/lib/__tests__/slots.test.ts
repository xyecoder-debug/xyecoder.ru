import {describe, it, expect} from 'vitest';
import {SLOT_STRIP, parseSlotValue, slotSettleIndex} from '@/lib/slots';

describe('parseSlotValue', () => {
  it('marks digits and keeps separators static', () => {
    expect(parseSlotValue('1 234')).toEqual([
      {char: '1', digit: 1},
      {char: ' ', digit: null},
      {char: '2', digit: 2},
      {char: '3', digit: 3},
      {char: '4', digit: 4},
    ]);
  });

  it('handles empty values and suffixes', () => {
    expect(parseSlotValue('')).toEqual([]);
    expect(parseSlotValue('12K').map((entry) => entry.digit)).toEqual([1, 2, null]);
    expect(parseSlotValue('3.5').map((entry) => entry.char)).toEqual(['3', '.', '5']);
  });
});

describe('slot strip', () => {
  it('settles on the requested digit after a full cycle', () => {
    for (let digit = 0; digit < 10; digit += 1) {
      expect(SLOT_STRIP[slotSettleIndex(digit)]).toBe(digit);
      expect(SLOT_STRIP[slotSettleIndex(digit) + 10]).toBe(digit);
    }
  });
});
