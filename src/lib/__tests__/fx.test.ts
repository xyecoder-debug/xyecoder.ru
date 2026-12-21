import {describe, expect, it} from 'vitest';

import {clamp, easeInOutCubic, lerp, mulberry32, wrap} from '@/lib/fx/math';
import {
  attractParticles,
  createParticleField,
  driftParticleField,
  particleCountFor,
  pickLinkedNeighbor,
  repelParticles,
  stepParticleField,
  type ParticleField,
} from '@/lib/fx/particles';
import {MATRIX_GLYPHS, glyphAt} from '@/lib/fx/glyphs';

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






describe('glyph pools', () => {
  it('MATRIX_GLYPHS is a non-empty pool of unique strings', () => {
    expect(MATRIX_GLYPHS.length).toBeGreaterThan(0);
    for (const glyph of MATRIX_GLYPHS) {
      expect(typeof glyph).toBe('string');
      expect(glyph.length).toBeGreaterThan(0);
    }
    expect(new Set(MATRIX_GLYPHS).size).toBe(MATRIX_GLYPHS.length);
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

  it('spreads positions evenly over the unit square instead of clustering', () => {
    const field = createParticleField(100, mulberry32(7));
    const quadrants = [0, 0, 0, 0];
    for (let i = 0; i < field.count; i++) {
      quadrants[(field.y[i] >= 0.5 ? 2 : 0) + (field.x[i] >= 0.5 ? 1 : 0)] += 1;
    }
    for (const share of quadrants.map((n) => n / field.count)) {
      expect(share).toBeGreaterThanOrEqual(0.15);
      expect(share).toBeLessThanOrEqual(0.35);
    }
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

describe('pickLinkedNeighbor', () => {
  it('only returns a distinct particle inside the radius', () => {
    const field = createParticleField(40, mulberry32(9));
    const rng = mulberry32(3);
    const radiusSq = 0.25 * 0.25;
    let linked = 0;
    for (let i = 0; i < field.count; i++) {
      const neighbor = pickLinkedNeighbor(field, i, radiusSq, rng);
      if (neighbor < 0) continue;
      linked += 1;
      expect(neighbor).not.toBe(i);
      const dx = field.x[i] - field.x[neighbor];
      const dy = field.y[i] - field.y[neighbor];
      expect(dx * dx + dy * dy).toBeLessThan(radiusSq);
    }
    expect(linked).toBeGreaterThan(0);
  });

  it('returns -1 when no neighbor is inside the radius', () => {
    const field = createParticleField(6, mulberry32(4));
    expect(pickLinkedNeighbor(field, 0, 0, mulberry32(1))).toBe(-1);
  });

  it('is deterministic for the same seed', () => {
    const field = createParticleField(60, mulberry32(21));
    const first = pickLinkedNeighbor(field, 5, 0.2, mulberry32(7));
    const second = pickLinkedNeighbor(field, 5, 0.2, mulberry32(7));
    expect(first).toBe(second);
  });
});

describe('particleCountFor', () => {
  it('puts a 1440x900 high-quality viewport in the 95..120 budget', () => {
    const desktop = particleCountFor('high', 1440, 900);
    expect(desktop).toBeGreaterThanOrEqual(95);
    expect(desktop).toBeLessThanOrEqual(120);
  });

  it('scales with area and never exceeds the clamps', () => {
    const small = particleCountFor('high', 390, 844);
    const desktop = particleCountFor('high', 1440, 900);
    const huge = particleCountFor('high', 3840, 2160);
    expect(desktop).toBeGreaterThan(small);
    expect(huge).toBeGreaterThan(desktop);
    for (const value of [small, desktop, huge]) {
      expect(value).toBeGreaterThanOrEqual(24);
      expect(value).toBeLessThanOrEqual(132);
      expect(Number.isInteger(value)).toBe(true);
    }
    expect(huge).toBe(132);
    expect(particleCountFor('high', 1, 1)).toBe(24);
  });

  it('orders the quality levels high >= medium >= low', () => {
    for (const [width, height] of [
      [390, 844],
      [1440, 900],
      [1920, 1080],
    ]) {
      const high = particleCountFor('high', width, height);
      const medium = particleCountFor('medium', width, height);
      const low = particleCountFor('low', width, height);
      expect(high).toBeGreaterThanOrEqual(medium);
      expect(medium).toBeGreaterThanOrEqual(low);
      expect(low).toBeGreaterThanOrEqual(24);
    }
  });
});

/** Quadrant occupancy and edge-band share of a field, sampled in the viewport. */
function measureField(field: ParticleField, width: number, height: number, edge: number) {
  const quadrants = [0, 0, 0, 0];
  let edgeCount = 0;
  for (let i = 0; i < field.count; i++) {
    const qx = field.x[i] >= width / 2 ? 1 : 0;
    const qy = field.y[i] >= height / 2 ? 2 : 0;
    quadrants[qy + qx] += 1;
    if (
      field.x[i] < edge ||
      field.x[i] > width - edge ||
      field.y[i] < edge ||
      field.y[i] > height - edge
    ) {
      edgeCount += 1;
    }
  }
  return {
    quadrants: quadrants.map((n) => n / field.count),
    edgeShare: edgeCount / field.count,
  };
}

/**
 * Deterministic 5-minute run of the real background motion: 100 particles on a
 * 1440x900 viewport at 45 fps, seeded exactly like the canvas, with a pulse
 * burst every 6 seconds. Returns the metrics sampled at 1 and 5 minutes.
 */
function simulateDrift() {
  const width = 1440;
  const height = 900;
  const dt = 1 / 45;
  const field = createParticleField(particleCountFor('high', width, height), mulberry32(0x4e4554));
  for (let i = 0; i < field.count; i++) {
    field.x[i] *= width;
    field.y[i] *= height;
    field.vx[i] *= width;
    field.vy[i] *= height;
  }
  const snapshots: Record<number, ReturnType<typeof measureField>> = {};
  const frames = 5 * 60 * 45;
  let time = 0;
  let pulse = 0;
  let nextPulse = 6;
  for (let frame = 0; frame < frames; frame++) {
    if (time >= nextPulse) {
      pulse = 1;
      nextPulse += 6;
    }
    driftParticleField(field, time, dt, width, height, {
      damping: 0.5,
      wander: 5,
      wanderSpeed: 0.25,
      maxSpeed: 40,
      burst: pulse,
    });
    if (pulse > 0.005) pulse *= Math.exp(-2.4 * dt);
    time += dt;
    for (const minute of [1, 5]) {
      if (frame + 1 === minute * 60 * 45) {
        snapshots[minute] = measureField(field, width, height, 40);
      }
    }
  }
  return snapshots;
}

describe('driftParticleField', () => {
  it('keeps the field uniformly distributed over five simulated minutes', () => {
    const snapshots = simulateDrift();
    const one = snapshots[1];
    const five = snapshots[5];
    const expectedEdge = 1 - ((1440 - 80) * (900 - 80)) / (1440 * 900);

    for (const snapshot of [one, five]) {
      for (const share of snapshot.quadrants) {
        expect(share).toBeGreaterThanOrEqual(0.15);
        expect(share).toBeLessThanOrEqual(0.35);
      }
      expect(Math.abs(snapshot.edgeShare - expectedEdge)).toBeLessThanOrEqual(0.08);
    }

    // No upward trend between 1 and 5 minutes: nothing keeps spreading to the edges.
    const deviation = (shares: number[]) => Math.max(...shares.map((share) => Math.abs(share - 0.25)));
    expect(five.edgeShare).toBeLessThanOrEqual(one.edgeShare + 0.03);
    expect(deviation(five.quadrants)).toBeLessThanOrEqual(deviation(one.quadrants) + 0.03);
  });

  it('renormalizes impulse velocity instead of letting it accumulate', () => {
    const field = createParticleField(1, mulberry32(1));
    field.vx[0] = 1000;
    field.vy[0] = -500;
    driftParticleField(field, 0, 1 / 60, 1440, 900, {maxSpeed: 40, wander: 0});
    expect(Math.hypot(field.vx[0], field.vy[0])).toBeLessThanOrEqual(40 + 1e-3);
  });

  it('applies the burst kick with a zero ensemble mean', () => {
    const field = createParticleField(4, mulberry32(1));
    // Quarter-turn seeds: cos/sin cancel exactly across the four particles.
    for (let i = 0; i < 4; i++) {
      field.seed[i] = i / 4;
      field.vx[i] = 0;
      field.vy[i] = 0;
    }
    driftParticleField(field, 0, 0.1, 1440, 900, {damping: 0, maxSpeed: 1e6, wander: 0, burst: 1});
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < 4; i++) {
      sumX += field.vx[i];
      sumY += field.vy[i];
    }
    expect(sumX).toBeCloseTo(0, 5);
    expect(sumY).toBeCloseTo(0, 5);
    // Each particle still received a kick.
    expect(Math.hypot(field.vx[0], field.vy[0])).toBeGreaterThan(0);
  });

  it('leaves the field untouched for dt = 0 (reduced-motion static frame)', () => {
    const field = createParticleField(10, mulberry32(6));
    const x = Array.from(field.x);
    const y = Array.from(field.y);
    const vx = Array.from(field.vx);
    driftParticleField(field, 12, 0, 1440, 900);
    expect(Array.from(field.x)).toEqual(x);
    expect(Array.from(field.y)).toEqual(y);
    expect(Array.from(field.vx)).toEqual(vx);
  });

  it('keeps every particle inside the wrapped viewport, margin included', () => {
    const field = createParticleField(50, mulberry32(3));
    for (let i = 0; i < field.count; i++) {
      field.x[i] *= 1440;
      field.y[i] *= 900;
      field.vx[i] = 500;
      field.vy[i] = -500;
    }
    for (let frame = 0; frame < 45 * 30; frame++) {
      driftParticleField(field, frame / 45, 1 / 45, 1440, 900, {margin: 32, maxSpeed: 40});
    }
    for (let i = 0; i < field.count; i++) {
      expect(field.x[i]).toBeGreaterThanOrEqual(-32);
      expect(field.x[i]).toBeLessThan(1440 + 32);
      expect(field.y[i]).toBeGreaterThanOrEqual(-32);
      expect(field.y[i]).toBeLessThan(900 + 32);
    }
  });
});
