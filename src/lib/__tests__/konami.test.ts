import {describe, expect, it} from 'vitest';
import {KONAMI_LENGTH, KONAMI_SEQUENCE, advanceKonami, normalizeKonamiKey} from '@/lib/konami';

describe('normalizeKonamiKey', () => {
  it('lowercases single characters and keeps named keys intact', () => {
    expect(normalizeKonamiKey('B')).toBe('b');
    expect(normalizeKonamiKey('A')).toBe('a');
    expect(normalizeKonamiKey('ArrowUp')).toBe('ArrowUp');
    expect(normalizeKonamiKey('Enter')).toBe('Enter');
  });
});

describe('advanceKonami', () => {
  it('walks the full sequence to the end', () => {
    let index = 0;
    for (const key of KONAMI_SEQUENCE) index = advanceKonami(index, key);
    expect(index).toBe(KONAMI_LENGTH);
  });

  it('accepts uppercase B and A like the arcade original', () => {
    let index = 0;
    for (const key of KONAMI_SEQUENCE.slice(0, -2)) index = advanceKonami(index, key);
    index = advanceKonami(index, 'B');
    index = advanceKonami(index, 'A');
    expect(index).toBe(KONAMI_LENGTH);
  });

  it('resets on a wrong key but restarts on ArrowUp', () => {
    expect(advanceKonami(3, 'x')).toBe(0);
    expect(advanceKonami(3, 'ArrowUp')).toBe(1);
    expect(advanceKonami(0, 'ArrowDown')).toBe(0);
    expect(advanceKonami(0, 'ArrowUp')).toBe(1);
  });
});
