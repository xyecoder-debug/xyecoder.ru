import {describe, expect, it} from 'vitest';
import {
  ACHIEVEMENT_IDS,
  COLLECTABLE_ACHIEVEMENT_IDS,
  isAchievementId,
  isCollectorEligible,
  type AchievementId,
} from '@/components/easter-eggs/achievements';

describe('achievement ids', () => {
  it('are unique', () => {
    expect(new Set(ACHIEVEMENT_IDS).size).toBe(ACHIEVEMENT_IDS.length);
  });

  it('rejects anything outside the list', () => {
    expect(isAchievementId('konami')).toBe(true);
    expect(isAchievementId('collector')).toBe(true);
    expect(isAchievementId('nope')).toBe(false);
    expect(isAchievementId(null)).toBe(false);
    expect(isAchievementId(42)).toBe(false);
  });
});

describe('isCollectorEligible', () => {
  it('never asks for the collector badge itself', () => {
    expect(COLLECTABLE_ACHIEVEMENT_IDS).not.toContain('collector');
    expect(COLLECTABLE_ACHIEVEMENT_IDS).toHaveLength(ACHIEVEMENT_IDS.length - 1);
  });

  it('needs every other badge', () => {
    const all = [...COLLECTABLE_ACHIEVEMENT_IDS];
    expect(isCollectorEligible(all)).toBe(true);
    expect(isCollectorEligible([...all, 'collector'])).toBe(true);
    expect(isCollectorEligible(all.slice(1))).toBe(false);
    expect(isCollectorEligible([])).toBe(false);
  });

  it('ignores duplicates from malformed storage', () => {
    const doubled = [...COLLECTABLE_ACHIEVEMENT_IDS, ...COLLECTABLE_ACHIEVEMENT_IDS] as AchievementId[];
    expect(isCollectorEligible(doubled)).toBe(true);
  });
});
