import {describe, expect, it} from 'vitest';

import {clamp, easeInOutCubic, lerp, mulberry32, wrap} from '@/lib/fx/math';
import {
  attractParticles,
  createParticleField,
  repelParticles,
  stepParticleField,
} from '@/lib/fx/particles';
import {DATA_STREAM_TOKENS, MATRIX_GLYPHS, glyphAt, hexToken} from '@/lib/fx/glyphs';
import {XY_MASK, sampleMask} from '@/lib/fx/xy-mask';
import {bearingForIndex, blipAlpha, polarToCartesian} from '@/lib/fx/radar';

const TAU = Math.PI * 2;

/** Pull `count` values out of a generator. */
function take(rng: () => number, count: number): number[] {
  const values: number[] = [];
  for (let i = 0; i < count; i++) values.push(rng());
  return values;
}

/** True when every entry of a numeric array is finite (no NaN/Infinity). */
function isFiniteArray(values: ArrayLike<number>): boolean {
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) return false;
  }
  return true;
}

/** Filled `[x, y]` cells of a string mask. */
function filledCells(rows: string[]): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') cells.push([x, y]);
    }
  });
  return cells;
}

describe('mulberry32', () => {
  it('produces the same sequence for the same seed', () => {
    expect(take(mulberry32(42), 64)).toEqual(take(mulberry32(42), 64));
  });

  it('produces different sequences for different seeds', () => {
    expect(take(mulberry32(1), 16)).not.toEqual(take(mulberry32(2), 16));
  });

  it('stays within [0, 1) over long runs', () => {
    for (const seed of [-1, 0, 1, 123456789, 0xffffffff]) {
      for (const value of take(mulberry32(seed), 1000)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    }
  });

  it('does not get stuck on a constant', () => {
    const values = take(mulberry32(7), 32);
    expect(new Set(values).size).toBeGreaterThan(1);
  });
});

describe('wrap', () => {
  it('leaves values already inside the range untouched', () => {
    expect(wrap(0, 5)).toBe(0);
    expect(wrap(2.5, 5)).toBe(2.5);
    expect(wrap(4.75, 5)).toBe(4.75);
  });

  it('wraps positive overflow', () => {
    expect(wrap(7, 5)).toBe(2);
    expect(wrap(12.5, 5)).toBe(2.5);
  });

  it('maps exact multiples of the range to 0', () => {
    expect(wrap(5, 5)).toBe(0);
    expect(wrap(15, 5)).toBe(0);
    // Negative multiples come back as -0 (JS remainder), still numerically 0.
    expect(wrap(-15, 5)).toBeCloseTo(0, 10);
    expect(wrap(-15, 5) >= 0).toBe(true);
  });

  it('wraps negative values into the range', () => {
    expect(wrap(-1, 5)).toBe(4);
    expect(wrap(-2.5, 5)).toBe(2.5);
    expect(wrap(-7, 5)).toBe(3);
  });

  it('handles several turns in both directions', () => {
    expect(wrap(42, 10)).toBe(2);
    expect(wrap(-42, 10)).toBe(8);
  });

  it('returns 0 for non-positive lengths', () => {
    expect(wrap(3, 0)).toBe(0);
    expect(wrap(-3, 0)).toBe(0);
    expect(wrap(3, -5)).toBe(0);
  });
});

describe('clamp', () => {
  it('keeps in-range values untouched, including the bounds', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(0, 0, 10)).toBe(0);
    expect(clamp(10, 0, 10)).toBe(10);
  });

  it('pulls out-of-range values to the nearest bound', () => {
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
    expect(clamp(-0.5, -0.25, 0.25)).toBe(-0.25);
  });
});

describe('lerp', () => {
  it('returns the endpoints at t = 0 and t = 1', () => {
    expect(lerp(0, 10, 0)).toBe(0);
    expect(lerp(0, 10, 1)).toBe(10);
  });

  it('returns the midpoint at t = 0.5', () => {
    expect(lerp(2, 4, 0.5)).toBe(3);
    expect(lerp(-10, 10, 0.5)).toBe(0);
  });

  it('extrapolates outside 0..1 instead of clamping', () => {
    expect(lerp(0, 10, 2)).toBe(20);
    expect(lerp(0, 10, -1)).toBe(-10);
  });
});

describe('easeInOutCubic', () => {
  it('pins the endpoints and the midpoint', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });

  it('clamps out-of-range input', () => {
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(2)).toBe(1);
  });

  it('matches known quartile values', () => {
    expect(easeInOutCubic(0.25)).toBeCloseTo(0.0625, 10);
    expect(easeInOutCubic(0.75)).toBeCloseTo(0.9375, 10);
  });

  it('is monotonically increasing', () => {
    let previous = easeInOutCubic(0);
    for (let i = 1; i <= 100; i++) {
      const value = easeInOutCubic(i / 100);
      expect(value).toBeGreaterThan(previous);
      previous = value;
    }
  });

  it('is symmetric around the midpoint', () => {
    for (const t of [0.1, 0.3, 0.45]) {
      expect(easeInOutCubic(t) + easeInOutCubic(1 - t)).toBeCloseTo(1, 10);
    }
  });
});

describe('XY_MASK', () => {
  it('has at least one row and no empty rows', () => {
    expect(XY_MASK.length).toBeGreaterThan(0);
    for (const row of XY_MASK) expect(row.length).toBeGreaterThan(0);
  });

  it('is rectangular', () => {
    const width = XY_MASK[0].length;
    for (const row of XY_MASK) expect(row).toHaveLength(width);
  });

  it('contains only 0 and 1 characters', () => {
    for (const row of XY_MASK) expect(row).toMatch(/^[01]+$/);
  });

  it('has at least one filled cell', () => {
    expect(filledCells(XY_MASK).length).toBeGreaterThan(0);
  });
});

describe('sampleMask', () => {
  const width = Math.max(...XY_MASK.map((row) => row.length));
  const height = XY_MASK.length;

  it('returns exactly the requested number of points', () => {
    for (const count of [1, 2, 7, 64, 400]) {
      expect(sampleMask(XY_MASK, count)).toHaveLength(count);
    }
  });

  it('keeps every point inside the unit square', () => {
    for (const [x, y] of sampleMask(XY_MASK, 500)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1);
    }
  });

  it('is deterministic for the same mask and count', () => {
    expect(sampleMask(XY_MASK, 120)).toEqual(sampleMask(XY_MASK, 120));
  });

  it('maps every sampled point back to a filled mask cell', () => {
    for (const [x, y] of sampleMask(XY_MASK, 300)) {
      const col = Math.floor(x * width);
      const row = Math.floor(y * height);
      expect(XY_MASK[row]?.[col]).toBe('1');
    }
  });

  it('cycles through all cells when count exceeds the filled cells', () => {
    const cells = filledCells(XY_MASK).length;
    const count = cells * 3 + 5;
    const points = sampleMask(XY_MASK, count);
    expect(points).toHaveLength(count);
    const used = new Set(
      points.map(([x, y]) => `${Math.floor(x * width)},${Math.floor(y * height)}`),
    );
    expect(used.size).toBe(cells);
  });

  it('returns an empty array when there is nothing to sample', () => {
    expect(sampleMask([], 5)).toEqual([]);
    expect(sampleMask([''], 5)).toEqual([]);
    expect(sampleMask(['000', '000'], 5)).toEqual([]);
    expect(sampleMask(XY_MASK, 0)).toEqual([]);
    expect(sampleMask(XY_MASK, -3)).toEqual([]);
  });

  it('samples a tiny hand-made mask in a stable order', () => {
    const points = sampleMask(['10', '01'], 2);
    expect(points).toHaveLength(2);
    expect(Math.floor(points[0][0] * 2)).toBe(0);
    expect(Math.floor(points[0][1] * 2)).toBe(0);
    expect(Math.floor(points[1][0] * 2)).toBe(1);
    expect(Math.floor(points[1][1] * 2)).toBe(1);
  });
});

describe('bearingForIndex', () => {
  it('is deterministic for the same index and count', () => {
    for (let i = 0; i < 10; i++) {
      expect(bearingForIndex(i, 6)).toBe(bearingForIndex(i, 6));
    }
  });

  it('stays within [0, 2π)', () => {
    for (const n of [1, 2, 3, 5, 6, 9, 12]) {
      for (let i = 0; i < 50; i++) {
        const bearing = bearingForIndex(i, n);
        expect(bearing).toBeGreaterThanOrEqual(0);
        expect(bearing).toBeLessThan(TAU);
      }
    }
  });

  it('spreads the first cycle over distinct bearings', () => {
    const bearings = new Set(Array.from({length: 8}, (_, i) => bearingForIndex(i, 8)));
    expect(bearings.size).toBe(8);
  });

  it('normalizes negative indices and non-positive counts', () => {
    expect(bearingForIndex(-4, 6)).toBe(bearingForIndex(0, 6));
    expect(bearingForIndex(3, 0)).toBe(bearingForIndex(3, 1));
    expect(bearingForIndex(3, -2)).toBe(bearingForIndex(3, 1));
  });
});

describe('blipAlpha', () => {
  it('starts at full alpha', () => {
    expect(blipAlpha(0, 2)).toBe(1);
  });

  it('fades monotonically to zero over the lifetime', () => {
    const life = 2.5;
    let previous = blipAlpha(0, life);
    for (let i = 1; i <= 50; i++) {
      const alpha = blipAlpha((i / 50) * life, life);
      expect(alpha).toBeLessThanOrEqual(previous);
      expect(alpha).toBeGreaterThanOrEqual(0);
      previous = alpha;
    }
    expect(previous).toBe(0);
  });

  it('matches the quadratic fade at known ages', () => {
    expect(blipAlpha(1, 2)).toBeCloseTo(0.25, 10);
    expect(blipAlpha(1.5, 2)).toBeCloseTo(0.0625, 10);
  });

  it('never goes negative after expiry', () => {
    for (const age of [2, 3, 10, 100]) {
      expect(blipAlpha(age, 2)).toBe(0);
    }
  });

  it('treats non-positive lifetimes as already expired', () => {
    expect(blipAlpha(0, 0)).toBe(0);
    expect(blipAlpha(1, -2)).toBe(0);
  });
});

describe('polarToCartesian', () => {
  const polarCases: Array<[number, number, number]> = [
    [0, 10, 0],
    [Math.PI / 2, 0, 10],
    [Math.PI, -10, 0],
    [(3 * Math.PI) / 2, 0, -10],
    [TAU, 10, 0],
  ];

  it.each(polarCases)('angle %s offsets the center by (%s, %s)', (angle, dx, dy) => {
    const {x, y} = polarToCartesian(50, 20, 10, angle);
    expect(x).toBeCloseTo(50 + dx, 10);
    expect(y).toBeCloseTo(20 + dy, 10);
  });

  it('returns the center for a zero radius', () => {
    expect(polarToCartesian(3, 4, 0, 1.234)).toEqual({x: 3, y: 4});
  });
});

describe('glyph pools', () => {
  it('MATRIX_GLYPHS is a non-empty pool of unique strings', () => {
    expect(MATRIX_GLYPHS.length).toBeGreaterThan(0);
    for (const glyph of MATRIX_GLYPHS) {
      expect(typeof glyph).toBe('string');
      expect(glyph.length).toBeGreaterThan(0);
    }
    expect(new Set(MATRIX_GLYPHS).size).toBe(MATRIX_GLYPHS.length);
  });

  it('DATA_STREAM_TOKENS is a non-empty pool of unique strings', () => {
    expect(DATA_STREAM_TOKENS.length).toBeGreaterThan(0);
    for (const token of DATA_STREAM_TOKENS) {
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
    }
    expect(new Set(DATA_STREAM_TOKENS).size).toBe(DATA_STREAM_TOKENS.length);
  });

  it('hexToken returns four lowercase hex characters, deterministically', () => {
    for (const seed of [0, 1, 7, 42, 123456]) {
      expect(hexToken(seed)).toMatch(/^[0-9a-f]{4}$/);
      expect(hexToken(seed)).toBe(hexToken(seed));
    }
  });

  it('hexToken varies across seeds', () => {
    const tokens = new Set(Array.from({length: 32}, (_, seed) => hexToken(seed)));
    expect(tokens.size).toBeGreaterThan(1);
  });

  it('glyphAt returns a member of MATRIX_GLYPHS, deterministically', () => {
    for (const seed of [0, 1, 7, 42, 999]) {
      expect(glyphAt(seed)).toBe(glyphAt(seed));
      expect(MATRIX_GLYPHS).toContain(glyphAt(seed));
    }
  });

  it('glyphAt covers more than one glyph across seeds', () => {
    const glyphs = new Set(Array.from({length: 64}, (_, seed) => glyphAt(seed)));
    expect(glyphs.size).toBeGreaterThan(1);
  });
});

describe('createParticleField', () => {
  it('allocates finite typed arrays of the requested length', () => {
    const field = createParticleField(24, mulberry32(11));
    expect(field.count).toBe(24);
    for (const values of [field.x, field.y, field.vx, field.vy, field.seed]) {
      expect(values).toHaveLength(24);
      expect(isFiniteArray(values)).toBe(true);
    }
  });

  it('places positions and seeds in [0, 1) with small velocities', () => {
    const field = createParticleField(64, mulberry32(5));
    for (let i = 0; i < field.count; i++) {
      expect(field.x[i]).toBeGreaterThanOrEqual(0);
      expect(field.x[i]).toBeLessThan(1);
      expect(field.y[i]).toBeGreaterThanOrEqual(0);
      expect(field.y[i]).toBeLessThan(1);
      expect(field.seed[i]).toBeGreaterThanOrEqual(0);
      expect(field.seed[i]).toBeLessThan(1);
      expect(Math.abs(field.vx[i])).toBeLessThanOrEqual(0.005);
      expect(Math.abs(field.vy[i])).toBeLessThanOrEqual(0.005);
    }
  });

  it('is reproducible for the same seed and differs for another seed', () => {
    const first = createParticleField(12, mulberry32(99));
    const second = createParticleField(12, mulberry32(99));
    const other = createParticleField(12, mulberry32(100));
    expect(Array.from(first.x)).toEqual(Array.from(second.x));
    expect(Array.from(first.seed)).toEqual(Array.from(second.seed));
    expect(Array.from(first.x)).not.toEqual(Array.from(other.x));
  });

  it('floors fractional counts and clamps negative counts to zero', () => {
    expect(createParticleField(3.9, mulberry32(1)).count).toBe(3);
    const empty = createParticleField(-4, mulberry32(1));
    expect(empty.count).toBe(0);
    expect(empty.x).toHaveLength(0);
  });
});

describe('stepParticleField', () => {
  it('integrates velocity into position and keeps every value finite', () => {
    const field = createParticleField(20, mulberry32(3));
    const x0 = Array.from(field.x);
    const y0 = Array.from(field.y);
    const vx0 = Array.from(field.vx);
    const vy0 = Array.from(field.vy);
    const dt = 0.5;

    stepParticleField(field, dt);

    for (let i = 0; i < field.count; i++) {
      expect(field.x[i]).toBeCloseTo(x0[i] + vx0[i] * dt, 5);
      expect(field.y[i]).toBeCloseTo(y0[i] + vy0[i] * dt, 5);
      expect(field.vx[i]).toBeCloseTo(vx0[i], 6);
      expect(field.vy[i]).toBeCloseTo(vy0[i], 6);
    }
    expect(isFiniteArray(field.x)).toBe(true);
    expect(isFiniteArray(field.y)).toBe(true);
    expect(isFiniteArray(field.vx)).toBe(true);
    expect(isFiniteArray(field.vy)).toBe(true);
  });

  it('decays velocities when damping is positive', () => {
    const field = createParticleField(8, mulberry32(4));
    const speedBefore = Math.hypot(field.vx[0], field.vy[0]);
    stepParticleField(field, 1, 2);
    const speedAfter = Math.hypot(field.vx[0], field.vy[0]);
    expect(speedAfter).toBeLessThan(speedBefore);
    expect(speedAfter).toBeCloseTo(speedBefore * Math.exp(-2), 6);
  });

  it('leaves the field untouched for dt = 0', () => {
    const field = createParticleField(10, mulberry32(6));
    const x = Array.from(field.x);
    const vx = Array.from(field.vx);
    stepParticleField(field, 0, 3);
    expect(Array.from(field.x)).toEqual(x);
    expect(Array.from(field.vx)).toEqual(vx);
  });
});

describe('attractParticles', () => {
  it('pulls a particle toward its target', () => {
    const field = createParticleField(1, mulberry32(1));
    field.x[0] = 0;
    field.y[0] = 0;
    field.vx[0] = 0;
    field.vy[0] = 0;
    const targetX = new Float32Array([10]);
    const targetY = new Float32Array([10]);
    const distanceBefore = Math.hypot(targetX[0] - field.x[0], targetY[0] - field.y[0]);

    attractParticles(field, targetX, targetY, 4, 0.1);

    expect(field.vx[0]).toBeCloseTo(4, 10);
    expect(field.vy[0]).toBeCloseTo(4, 10);
    stepParticleField(field, 1 / 60);
    const distanceAfter = Math.hypot(targetX[0] - field.x[0], targetY[0] - field.y[0]);
    expect(distanceAfter).toBeLessThan(distanceBefore);
  });

  it('stays finite for far-away targets', () => {
    const field = createParticleField(4, mulberry32(2));
    const targetX = new Float32Array(4).fill(1e6);
    const targetY = new Float32Array(4).fill(-1e6);
    attractParticles(field, targetX, targetY, 8, 0.5);
    stepParticleField(field, 1 / 60, 0.1);
    expect(isFiniteArray(field.vx)).toBe(true);
    expect(isFiniteArray(field.vy)).toBe(true);
    expect(isFiniteArray(field.x)).toBe(true);
    expect(isFiniteArray(field.y)).toBe(true);
  });

  it('does nothing at zero distance', () => {
    const field = createParticleField(2, mulberry32(8));
    const targetX = Float32Array.from(field.x);
    const targetY = Float32Array.from(field.y);
    const vx = Array.from(field.vx);
    const vy = Array.from(field.vy);

    attractParticles(field, targetX, targetY, 5, 0.2);

    for (let i = 0; i < field.count; i++) {
      expect(field.vx[i]).toBe(vx[i]);
      expect(field.vy[i]).toBe(vy[i]);
    }
  });
});

describe('repelParticles', () => {
  it('pushes a particle away from the source', () => {
    const field = createParticleField(1, mulberry32(1));
    field.x[0] = 5;
    field.y[0] = 0;
    field.vx[0] = 0;
    field.vy[0] = 0;

    repelParticles(field, 0, 0, 10, 1, 0.1);

    // Linear falloff: (1 - 5/10) * strength * dt.
    expect(field.vx[0]).toBeCloseTo(0.05, 6);
    stepParticleField(field, 1 / 60);
    expect(field.x[0]).toBeGreaterThan(5);
    expect(Math.hypot(field.x[0], field.y[0])).toBeGreaterThan(5);
  });

  it('ignores particles outside the radius', () => {
    const field = createParticleField(1, mulberry32(1));
    field.x[0] = 20;
    field.y[0] = 0;
    field.vx[0] = 0;
    field.vy[0] = 0;

    repelParticles(field, 0, 0, 10, 1, 0.1);

    expect(field.vx[0]).toBe(0);
    expect(field.vy[0]).toBe(0);
  });

  it('never produces NaN at zero distance or zero radius', () => {
    const field = createParticleField(2, mulberry32(1));
    field.x[0] = 0;
    field.y[0] = 0;
    field.x[1] = 3;
    field.y[1] = 4;

    repelParticles(field, 0, 0, 10, 1, 0.1);
    repelParticles(field, 3, 4, 0, 1, 0.1);

    expect(isFiniteArray(field.vx)).toBe(true);
    expect(isFiniteArray(field.vy)).toBe(true);
  });
});
