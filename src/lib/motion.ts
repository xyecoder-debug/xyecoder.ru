export type MotionMode = 'full' | 'minimal' | 'system';
export type MotionLevel = 'full' | 'minimal';
export type MotionQuality = 'high' | 'medium' | 'low';

export type MotionCapabilities = {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  coarsePointer: boolean;
  saveData?: boolean;
};

export type MotionSettings = {
  mode: MotionMode;
  level: MotionLevel;
  quality: MotionQuality;
  reduced: boolean;
  durationScale: number;
  ambientScale: number;
  detailScale: number;
  dprCap: number;
};

export const MOTION_STORAGE_KEY = 'xyecoder-motion';
export const MOTION_EVENT = 'xyecoder:motion';
export const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
export const DEFAULT_MOTION_MODE: MotionMode = 'full';

const SERVER_MOTION_SNAPSHOT = 'full|0|high';

const QUALITY_DETAIL: Record<MotionQuality, number> = {high: 1, medium: 0.7, low: 0.45};
const QUALITY_DPR: Record<MotionQuality, number> = {high: 2, medium: 1.5, low: 1};

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: {saveData?: boolean};
};

export function parseMotionMode(value: string | null | undefined): MotionMode {
  return value === 'minimal' || value === 'system' || value === 'full' ? value : DEFAULT_MOTION_MODE;
}

export function parseMotionQuality(value: string | null | undefined): MotionQuality {
  return value === 'medium' || value === 'low' || value === 'high' ? value : 'high';
}

export function scoreCapabilities(input: MotionCapabilities): number {
  let score = 0;
  const cores = input.hardwareConcurrency ?? 0;
  if (cores > 0 && cores <= 2) score += 2;
  else if (cores > 0 && cores <= 4) score += 1;
  const memory = input.deviceMemory ?? 0;
  if (memory > 0 && memory <= 2) score += 2;
  else if (memory > 0 && memory <= 4) score += 1;
  if (input.coarsePointer) score += 1;
  if (input.saveData) score += 1;
  return score;
}

export function qualityFromScore(score: number): MotionQuality {
  return score >= 3 ? 'low' : score >= 1 ? 'medium' : 'high';
}

export function resolveMotionLevel(mode: MotionMode, systemPrefersReduced: boolean): MotionLevel {
  if (mode === 'system') return systemPrefersReduced ? 'minimal' : 'full';
  return mode;
}

function makeMotionSettings(mode: MotionMode, level: MotionLevel, quality: MotionQuality): MotionSettings {
  const reduced = level === 'minimal';
  return {
    mode,
    level,
    quality,
    reduced,
    durationScale: reduced ? 0.5 : 1,
    ambientScale: reduced ? 2 : 1,
    detailScale: Math.max(0.3, QUALITY_DETAIL[quality] * (reduced ? 0.6 : 1)),
    dprCap: QUALITY_DPR[quality],
  };
}

export function resolveMotionSettings(
  mode: MotionMode,
  systemPrefersReduced: boolean,
  capabilities: MotionCapabilities,
): MotionSettings {
  const level = resolveMotionLevel(mode, systemPrefersReduced);
  const quality = qualityFromScore(scoreCapabilities(capabilities));
  return makeMotionSettings(mode, level, quality);
}

export function serializeMotionSnapshot(
  mode: MotionMode,
  systemPrefersReduced: boolean,
  quality: MotionQuality,
): string {
  return `${mode}|${systemPrefersReduced ? 1 : 0}|${quality}`;
}

// Snapshot format: `${mode}|${systemPrefersReduced ? 1 : 0}|${quality}`.
// Malformed input resolves to the documented default 'full|0|high'.
export function parseMotionSnapshot(snapshot: string): MotionSettings {
  const parts = snapshot.split('|');
  if (parts.length !== 3) return makeMotionSettings('full', 'full', 'high');
  const [rawMode, rawReduced, rawQuality] = parts;
  const mode: MotionMode | null =
    rawMode === 'minimal' || rawMode === 'system' || rawMode === 'full' ? rawMode : null;
  const quality: MotionQuality | null =
    rawQuality === 'medium' || rawQuality === 'low' || rawQuality === 'high' ? rawQuality : null;
  const systemPrefersReduced = rawReduced === '1' ? true : rawReduced === '0' ? false : null;
  if (!mode || !quality || systemPrefersReduced === null) return makeMotionSettings('full', 'full', 'high');
  return makeMotionSettings(mode, resolveMotionLevel(mode, systemPrefersReduced), quality);
}

export function toMotionDataset(settings: MotionSettings): {
  motion: MotionMode;
  motionLevel: MotionLevel;
  motionQuality: MotionQuality;
} {
  return {motion: settings.mode, motionLevel: settings.level, motionQuality: settings.quality};
}

export function applyMotionToDocument(settings: MotionSettings): void {
  if (typeof document === 'undefined') return;
  const {motion, motionLevel, motionQuality} = toMotionDataset(settings);
  const dataset = document.documentElement.dataset;
  dataset.motion = motion;
  dataset.motionLevel = motionLevel;
  dataset.motionQuality = motionQuality;
}

export function readStoredMotionMode(): MotionMode {
  if (typeof window === 'undefined') return DEFAULT_MOTION_MODE;
  try {
    return parseMotionMode(window.localStorage.getItem(MOTION_STORAGE_KEY));
  } catch {
    // localStorage can be unavailable (private mode, blocked cookies): fall back to the document attribute.
    const attribute = typeof document === 'undefined' ? null : document.documentElement.dataset.motion;
    return attribute ? parseMotionMode(attribute) : DEFAULT_MOTION_MODE;
  }
}

export function readMotionCapabilities(): MotionCapabilities {
  if (typeof window === 'undefined') return {coarsePointer: false};
  const nav = window.navigator as NavigatorWithHints;
  const coarsePointer =
    typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false;
  return {
    hardwareConcurrency: nav.hardwareConcurrency ?? undefined,
    deviceMemory: nav.deviceMemory ?? undefined,
    coarsePointer,
    saveData: Boolean(nav.connection?.saveData),
  };
}

let cachedCapabilities: MotionCapabilities | null = null;

function getCachedCapabilities(): MotionCapabilities {
  if (!cachedCapabilities) cachedCapabilities = readMotionCapabilities();
  return cachedCapabilities;
}

function systemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(MOTION_QUERY).matches;
}

export function getMotionSnapshot(): string {
  const quality = qualityFromScore(scoreCapabilities(getCachedCapabilities()));
  return serializeMotionSnapshot(readStoredMotionMode(), systemPrefersReducedMotion(), quality);
}

export function getServerMotionSnapshot(): string {
  return SERVER_MOTION_SNAPSHOT;
}

export function subscribeMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(MOTION_QUERY) : null;
  const onStorage = (event: StorageEvent) => {
    if (event.key === MOTION_STORAGE_KEY || event.key === null) onChange();
  };
  media?.addEventListener('change', onChange);
  window.addEventListener(MOTION_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    media?.removeEventListener('change', onChange);
    window.removeEventListener(MOTION_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function setMotionMode(mode: MotionMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOTION_STORAGE_KEY, mode);
  } catch {
    // Storage can be unavailable: the attributes still reflect the choice for this page.
  }
  applyMotionToDocument(resolveMotionSettings(mode, systemPrefersReducedMotion(), readMotionCapabilities()));
  window.dispatchEvent(new CustomEvent<MotionMode>(MOTION_EVENT, {detail: mode}));
}

// minimal scrolls instantly ('auto'), full keeps the native smooth behavior.
export function motionScrollBehavior(level: MotionLevel): ScrollBehavior {
  return level === 'minimal' ? 'auto' : 'smooth';
}

// ---- Shared motion vocabulary -------------------------------------------
// Seconds, then scaled by MotionSettings.durationScale. Kept short (well
// under half a second) so nothing ever feels like it blocks the content.
export const MOTION_DURATIONS = {
  micro: 0.16,
  fast: 0.24,
  base: 0.35,
  slow: 0.45,
} as const;

// Expo-out: quick start, long settle. Shared by CSS and JS transitions.
export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

// Gap between neighbours in a staggered group, capped so the last item of a
// long list still starts within a blink.
export const MOTION_STAGGER = 0.055;
export const MOTION_STAGGER_MAX = 0.28;

export function motionStagger(index: number, step = MOTION_STAGGER, max = MOTION_STAGGER_MAX): number {
  if (index <= 0) return 0;
  return Math.min(index * step, max);
}

export function motionDuration(base: number, durationScale = 1): number {
  return base * durationScale;
}

// One reveal transition: duration + capped stagger, both scaled by the level.
export function revealTransition(
  index = 0,
  durationScale = 1,
  base: number = MOTION_DURATIONS.base,
): {duration: number; delay: number; ease: [number, number, number, number]} {
  return {
    duration: motionDuration(base, durationScale),
    delay: motionDuration(motionStagger(index), durationScale),
    ease: MOTION_EASE,
  };
}

// Runs before first paint. Must stay in sync with the functions above:
// data-motion keeps the raw choice, data-motion-level is resolved. The inner
// try only covers storage so a blocked localStorage cannot skip the attributes.
export const MOTION_INIT_SCRIPT = `(function(){var d=document.documentElement;var m='full';try{m=localStorage.getItem('xyecoder-motion')}catch(e){m=d.dataset.motion}if(m!=='full'&&m!=='minimal'&&m!=='system')m='full';var rm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');var s=rm&&rm.matches?1:0;var l=m==='system'?(s?'minimal':'full'):m;var score=0;var n=navigator;var c=n.hardwareConcurrency||0;if(c>0){if(c<=2)score+=2;else if(c<=4)score+=1;}var mem=n.deviceMemory||0;if(mem>0){if(mem<=2)score+=2;else if(mem<=4)score+=1;}if(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches)score+=1;var conn=n.connection;if(conn&&conn.saveData)score+=1;d.dataset.motion=m;d.dataset.motionLevel=l;d.dataset.motionQuality=score>=3?'low':score>=1?'medium':'high';})();`;
