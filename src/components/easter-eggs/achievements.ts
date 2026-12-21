/**
 * Secret badges. The only persistent state is a JSON array of ids under
 * `xyecoder-achievements`; nothing here ever changes the look of the site.
 */

export const ACHIEVEMENTS_KEY = 'xyecoder-achievements';
export const ACHIEVEMENT_EVENT = 'xyecoder:achievement';

export const ACHIEVEMENT_IDS = [
  'glitch',
  'reboot',
  'rain',
  'party',
  'fortune',
  'credits',
  'logo',
  'sleep',
  'paw',
  'gaze',
  'spark',
  'slots',
  'console',
  'konami',
  'theme',
  'pet',
  'collector',
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

/**
 * Everything the collector badge asks for. `collector` itself is excluded:
 * it is the reward for the others, so it can never be its own requirement.
 */
export const COLLECTABLE_ACHIEVEMENT_IDS: AchievementId[] = ACHIEVEMENT_IDS.filter(
  (id) => id !== 'collector',
);

export function isAchievementId(value: unknown): value is AchievementId {
  return typeof value === 'string' && (ACHIEVEMENT_IDS as readonly string[]).includes(value);
}

/** True once every badge except `collector` is unlocked. */
export function isCollectorEligible(unlocked: readonly AchievementId[]): boolean {
  return COLLECTABLE_ACHIEVEMENT_IDS.every((id) => unlocked.includes(id));
}

/** Read the stored badges; malformed or blocked storage resolves to an empty list. */
export function readAchievements(): AchievementId[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(ACHIEVEMENTS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isAchievementId) : [];
  } catch {
    return [];
  }
}

/**
 * Persist one badge and announce it on `xyecoder:achievement`.
 * Returns false when the badge was already unlocked.
 */
export function unlockAchievement(id: AchievementId): boolean {
  if (typeof window === 'undefined') return false;
  const current = readAchievements();
  if (current.includes(id)) return false;
  try {
    window.localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify([...current, id]));
  } catch {
    // Storage can be unavailable (private mode, blocked cookies): the toast still shows once.
  }
  window.dispatchEvent(new CustomEvent<AchievementId>(ACHIEVEMENT_EVENT, {detail: id}));
  return true;
}
