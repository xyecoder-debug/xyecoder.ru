import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {
  DEFAULT_MOTION_MODE,
  MOTION_EVENT,
  MOTION_INIT_SCRIPT,
  MOTION_QUERY,
  MOTION_STORAGE_KEY,
  getMotionSnapshot,
  getServerMotionSnapshot,
  motionScrollBehavior,
  parseMotionMode,
  parseMotionQuality,
  parseMotionSnapshot,
  qualityFromScore,
  readMotionCapabilities,
  resolveMotionLevel,
  resolveMotionSettings,
  scoreCapabilities,
  serializeMotionSnapshot,
  toMotionDataset,
} from '@/lib/motion';
import type {
  MotionCapabilities,
  MotionLevel,
  MotionMode,
  MotionQuality,
  MotionSettings,
} from '@/lib/motion';

const MODES: MotionMode[] = ['full', 'minimal', 'system'];
const OS_VALUES = [true, false] as const;
const QUALITIES: MotionQuality[] = ['high', 'medium', 'low'];

/**
 * Three capability profiles used by the Section 9 matrices.
 * desktop-high scores 0, laptop-medium scores 2, phone-low scores 6.
 */
const CAPABILITY_PROFILES: Record<string, MotionCapabilities> = {
  'desktop-high': {hardwareConcurrency: 8, deviceMemory: 8, coarsePointer: false},
  'laptop-medium': {hardwareConcurrency: 4, deviceMemory: 4, coarsePointer: false},
  'phone-low': {hardwareConcurrency: 2, deviceMemory: 2, coarsePointer: true, saveData: true},
};

const PROFILE_FOR_QUALITY: Record<MotionQuality, string> = {
  high: 'desktop-high',
  medium: 'laptop-medium',
  low: 'phone-low',
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// SPEC Section 9.1
describe('parseMotionMode', () => {
  it('falls back to full for null, undefined, empty and junk values', () => {
    expect(parseMotionMode(null)).toBe('full');
    expect(parseMotionMode(undefined)).toBe('full');
    expect(parseMotionMode('')).toBe('full');
    expect(parseMotionMode('junk')).toBe('full');
  });

  it('round-trips every valid mode', () => {
    for (const mode of MODES) {
      expect(parseMotionMode(mode)).toBe(mode);
    }
  });
});

// SPEC Section 9.1
describe('parseMotionQuality', () => {
  it('falls back to high for null, undefined, empty and junk values', () => {
    expect(parseMotionQuality(null)).toBe('high');
    expect(parseMotionQuality(undefined)).toBe('high');
    expect(parseMotionQuality('')).toBe('high');
    expect(parseMotionQuality('junk')).toBe('high');
  });

  it('round-trips every valid quality', () => {
    for (const quality of QUALITIES) {
      expect(parseMotionQuality(quality)).toBe(quality);
    }
  });
});

// SPEC Sections 2.3 and 2.6 (literal contract)
describe('motion constants', () => {
  it('exposes the documented literal values', () => {
    expect(MOTION_STORAGE_KEY).toBe('xyecoder-motion');
    expect(MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');
    expect(MOTION_EVENT).toBe('xyecoder:motion');
    expect(DEFAULT_MOTION_MODE).toBe('full');
  });
});

// SPEC Section 9.2 (R1, R6)
const LEVEL_CASES: Array<[MotionMode, boolean, MotionLevel]> = [
  ['full', true, 'full'],
  ['full', false, 'full'],
  ['minimal', true, 'minimal'],
  ['minimal', false, 'minimal'],
  ['system', true, 'minimal'],
  ['system', false, 'full'],
];

describe('resolveMotionLevel', () => {
  it.each(LEVEL_CASES)(
    'mode=%s osReduced=%s resolves to %s',
    (mode, systemReduced, expected) => {
      expect(resolveMotionLevel(mode, systemReduced)).toBe(expected);
    },
  );
});

// SPEC Section 2.6
describe('motionScrollBehavior', () => {
  it.each([
    ['full', 'smooth'],
    ['minimal', 'auto'],
  ] as Array<[MotionLevel, ScrollBehavior]>)('level=%s -> %s', (level, expected) => {
    expect(motionScrollBehavior(level)).toBe(expected);
  });
});

// SPEC Section 9.3
describe('scoreCapabilities / qualityFromScore', () => {
  it('scores a desktop as high quality', () => {
    const score = scoreCapabilities({
      hardwareConcurrency: 8,
      deviceMemory: 8,
      coarsePointer: false,
    });
    expect(score).toBe(0);
    expect(qualityFromScore(score)).toBe('high');
  });

  it('scores a 4-core touch device as medium quality', () => {
    const score = scoreCapabilities({
      hardwareConcurrency: 4,
      deviceMemory: 8,
      coarsePointer: true,
    });
    expect(score).toBe(2);
    expect(qualityFromScore(score)).toBe('medium');
  });

  it('scores a 2-core, 2 GB, coarse, save-data phone as low quality', () => {
    const score = scoreCapabilities({
      hardwareConcurrency: 2,
      deviceMemory: 2,
      coarsePointer: true,
      saveData: true,
    });
    expect(score).toBe(6);
    expect(qualityFromScore(score)).toBe('low');
  });

  it('scores a low-end phone without save-data as low quality', () => {
    const score = scoreCapabilities({
      hardwareConcurrency: 2,
      deviceMemory: 2,
      coarsePointer: true,
    });
    expect(score).toBe(5);
    expect(qualityFromScore(score)).toBe('low');
  });

  it('treats missing capability values as high quality', () => {
    expect(scoreCapabilities({coarsePointer: false})).toBe(0);
    expect(
      scoreCapabilities({
        coarsePointer: false,
        hardwareConcurrency: undefined,
        deviceMemory: undefined,
        saveData: undefined,
      }),
    ).toBe(0);
    expect(qualityFromScore(0)).toBe('high');
  });

  it('maps scores to quality at the documented thresholds', () => {
    expect(qualityFromScore(0)).toBe('high');
    expect(qualityFromScore(1)).toBe('medium');
    expect(qualityFromScore(2)).toBe('medium');
    expect(qualityFromScore(3)).toBe('low');
    expect(qualityFromScore(5)).toBe('low');
  });
});

// SPEC Section 7 (real capability gathering with stubbed browser globals)
describe('readMotionCapabilities', () => {
  it('maps window.matchMedia and window.navigator to capabilities', () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query === '(pointer: coarse)',
    }));
    vi.stubGlobal('window', {
      matchMedia,
      navigator: {
        hardwareConcurrency: 4,
        deviceMemory: 2,
        connection: {saveData: true},
      },
    });

    expect(readMotionCapabilities()).toEqual({
      hardwareConcurrency: 4,
      deviceMemory: 2,
      coarsePointer: true,
      saveData: true,
    });
    expect(matchMedia).toHaveBeenCalledWith('(pointer: coarse)');
  });

  it('reports coarsePointer false and never throws when matchMedia is missing', () => {
    vi.stubGlobal('window', {
      navigator: {
        hardwareConcurrency: 8,
        deviceMemory: 8,
        connection: {saveData: false},
      },
    });

    expect(() => readMotionCapabilities()).not.toThrow();
    const capabilities = readMotionCapabilities();
    expect(capabilities.hardwareConcurrency).toBe(8);
    expect(capabilities.deviceMemory).toBe(8);
    expect(capabilities.coarsePointer).toBe(false);
    expect(capabilities.saveData).toBe(false);
  });
});

// SPEC Section 9.4 (R5, R7)
type MotionScales = {
  detailScale: number;
  dprCap: number;
  durationScale: number;
  ambientScale: number;
};

const SECTION_2_5_TABLE: Record<string, MotionScales> = {
  'full/high': {detailScale: 1, dprCap: 2, durationScale: 1, ambientScale: 1},
  'full/medium': {detailScale: 0.7, dprCap: 1.5, durationScale: 1, ambientScale: 1},
  'full/low': {detailScale: 0.45, dprCap: 1, durationScale: 1, ambientScale: 1},
  'minimal/high': {detailScale: 0.6, dprCap: 2, durationScale: 0.5, ambientScale: 2},
  'minimal/medium': {detailScale: 0.42, dprCap: 1.5, durationScale: 0.5, ambientScale: 2},
  'minimal/low': {detailScale: 0.3, dprCap: 1, durationScale: 0.5, ambientScale: 2},
};

const SETTINGS_CASES: Array<[MotionMode, boolean, MotionCapabilities]> = MODES.flatMap(
  (mode) =>
    OS_VALUES.flatMap((systemReduced) =>
      Object.values(CAPABILITY_PROFILES).map(
        (capabilities) => [mode, systemReduced, capabilities] as [MotionMode, boolean, MotionCapabilities],
      ),
    ),
);

describe('resolveMotionSettings', () => {
  it.each(SETTINGS_CASES)(
    'mode=%s osReduced=%s capabilities=%j matches Section 2.5',
    (mode, systemReduced, capabilities) => {
      const settings = resolveMotionSettings(mode, systemReduced, capabilities);
      const level = resolveMotionLevel(mode, systemReduced);
      const quality = qualityFromScore(scoreCapabilities(capabilities));
      const expected = SECTION_2_5_TABLE[`${level}/${quality}`];

      expect(expected).toBeDefined();
      expect(settings.mode).toBe(mode);
      expect(settings.level).toBe(level);
      expect(settings.quality).toBe(quality);
      expect(settings.reduced).toBe(level === 'minimal');

      expect(settings.detailScale).toBeCloseTo(expected.detailScale, 10);
      expect(settings.dprCap).toBe(expected.dprCap);
      expect(settings.durationScale).toBe(expected.durationScale);
      expect(settings.ambientScale).toBe(expected.ambientScale);

      // Invariants from R7 / Section 9.4.
      expect(settings.detailScale).toBeGreaterThanOrEqual(0.3);
      expect(settings.detailScale).toBeLessThanOrEqual(1);
      expect(settings.durationScale).toBeGreaterThan(0);
      expect(settings.ambientScale).toBeGreaterThan(0);
      expect(settings.dprCap).toBeGreaterThan(0);
    },
  );
});

// SPEC Section 9.5
const DEFAULT_SETTINGS: MotionSettings = {
  mode: 'full',
  level: 'full',
  quality: 'high',
  reduced: false,
  durationScale: 1,
  ambientScale: 1,
  detailScale: 1,
  dprCap: 2,
};

describe('serializeMotionSnapshot / parseMotionSnapshot', () => {
  it('serializes as mode|0/1|quality', () => {
    expect(serializeMotionSnapshot('full', false, 'high')).toBe('full|0|high');
    expect(serializeMotionSnapshot('minimal', true, 'low')).toBe('minimal|1|low');
    expect(serializeMotionSnapshot('system', false, 'medium')).toBe('system|0|medium');
  });

  it('parses the documented default snapshot', () => {
    expect(parseMotionSnapshot('full|0|high')).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips every mode x OS preference x quality', () => {
    for (const mode of MODES) {
      for (const systemReduced of OS_VALUES) {
        for (const quality of QUALITIES) {
          const snapshot = serializeMotionSnapshot(mode, systemReduced, quality);
          const capabilities = CAPABILITY_PROFILES[PROFILE_FOR_QUALITY[quality]];
          expect(parseMotionSnapshot(snapshot)).toEqual(
            resolveMotionSettings(mode, systemReduced, capabilities),
          );
        }
      }
    }
  });

  it('falls back to the documented default for malformed input', () => {
    for (const malformed of ['', 'junk', 'full', 'full|0', 'wat|0|high']) {
      expect(parseMotionSnapshot(malformed)).toEqual(DEFAULT_SETTINGS);
    }
  });
});

// SPEC Section 9.6
describe('getServerMotionSnapshot', () => {
  it('returns the constant full|0|high snapshot on every call', () => {
    const first = getServerMotionSnapshot();
    expect(first).toBe('full|0|high');
    expect(getServerMotionSnapshot()).toBe(first);
    expect(getServerMotionSnapshot()).toBe(first);
    expect(parseMotionSnapshot(first)).toEqual(DEFAULT_SETTINGS);
  });
});

// SPEC Section 2.7 (hardened against unavailable or throwing browser APIs)
describe('getMotionSnapshot resilience', () => {
  it('does not throw when localStorage.getItem throws', () => {
    const throwingStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
    };
    vi.stubGlobal('localStorage', throwingStorage);
    vi.stubGlobal('window', {
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
      navigator: {
        hardwareConcurrency: 8,
        deviceMemory: 8,
        connection: {saveData: false},
      },
      localStorage: throwingStorage,
      document: {documentElement: {dataset: {}}},
    });

    let snapshot = '';
    expect(() => {
      snapshot = getMotionSnapshot();
    }).not.toThrow();
    expect(snapshot).toMatch(/^(full|minimal|system)\|[01]\|(high|medium|low)$/);
    expect(parseMotionSnapshot(snapshot).mode).toBe('full');
  });

  it('does not throw when window.matchMedia is missing', () => {
    vi.stubGlobal('window', {
      navigator: {
        hardwareConcurrency: 8,
        deviceMemory: 8,
        connection: {saveData: false},
      },
      localStorage: {getItem: () => null},
    });

    let snapshot = '';
    expect(() => {
      snapshot = getMotionSnapshot();
    }).not.toThrow();
    expect(snapshot).toMatch(/^(full|minimal|system)\|[01]\|(high|medium|low)$/);
    expect(snapshot.split('|')[1]).toBe('0');
  });
});

// SPEC Section 9.7 (R1, R2, R3)
type MotionDataset = Record<string, string>;

function runMotionInitScript(
  stored: string | null,
  systemReduced: boolean,
  capabilities: MotionCapabilities,
): MotionDataset {
  const documentElement = {dataset: {} as MotionDataset};
  const fakeDocument = {documentElement};
  const fakeWindow = {
    matchMedia(query: string) {
      const matches =
        query === MOTION_QUERY
          ? systemReduced
          : query === '(pointer: coarse)'
            ? capabilities.coarsePointer
            : false;
      return {matches};
    },
  };
  const fakeLocalStorage = {
    getItem(key: string) {
      return key === MOTION_STORAGE_KEY ? stored : null;
    },
  };
  const fakeNavigator = {
    hardwareConcurrency: capabilities.hardwareConcurrency,
    deviceMemory: capabilities.deviceMemory,
    connection: {saveData: capabilities.saveData ?? false},
  };

  const run = new Function(
    'window',
    'document',
    'localStorage',
    'navigator',
    MOTION_INIT_SCRIPT,
  );

  run(fakeWindow, fakeDocument, fakeLocalStorage, fakeNavigator);

  return documentElement.dataset;
}

const STORED_VALUES: Array<string | null> = [null, 'full', 'minimal', 'system', 'junk'];
const PARITY_CASES: Array<[string | null, boolean, MotionCapabilities]> = STORED_VALUES.flatMap(
  (stored) =>
    OS_VALUES.flatMap((systemReduced) =>
      Object.values(CAPABILITY_PROFILES).map(
        (capabilities) =>
          [stored, systemReduced, capabilities] as [string | null, boolean, MotionCapabilities],
      ),
    ),
);

describe('MOTION_INIT_SCRIPT parity', () => {
  it.each(PARITY_CASES)(
    'stored=%s osReduced=%s capabilities=%j matches resolveMotionSettings',
    (stored, systemReduced, capabilities) => {
      const dataset = runMotionInitScript(stored, systemReduced, capabilities);
      const expected = toMotionDataset(
        resolveMotionSettings(parseMotionMode(stored), systemReduced, capabilities),
      );
      // A no-op script yields an empty dataset and must fail here.
      expect(expected).toEqual({
        motion: expect.any(String),
        motionLevel: expect.any(String),
        motionQuality: expect.any(String),
      });
      expect(dataset).toEqual(expected);
    },
  );
});

// SPEC Section 9.8 (R4)
describe('globals.css motion guard', () => {
  it('contains no prefers-reduced-motion media query', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    expect(css).not.toContain('prefers-reduced-motion');
    expect(css).not.toContain('@media (prefers-reduced-motion');
  });
});
