/**
 * Struct-of-arrays particle helpers on typed arrays. Every function mutates the
 * field in place and allocates nothing, so they are safe to call from a frame
 * loop. Coordinates are unitless: the caller decides the space (usually pixels).
 */

import type {MotionQuality} from '../motion';
import {clamp, wrap} from './math';

const TAU = Math.PI * 2;

/** `1/φ²` and `1/φ³`: the R2 low-discrepancy pair in `[0, 1)`. */
const R2_X = 0.7548776662466927;
const R2_Y = 0.5698402910421505;

export type ParticleField = {
  count: number;
  /** Positions. */
  x: Float32Array;
  y: Float32Array;
  /** Velocities. */
  vx: Float32Array;
  vy: Float32Array;
  /** Stable per-particle random values in `[0, 1)` for variation. */
  seed: Float32Array;
};

/**
 * Allocate a field of `count` particles with positions in `[0, 1)` and small
 * random velocities. `rng` is a seeded generator (see `mulberry32`), so the
 * field is reproducible.
 *
 * Positions come from a seeded rotation of the R2 low-discrepancy sequence
 * instead of independent uniform draws: the field is evenly spread over the
 * whole area at every count, so it never starts visibly clustered (the caller
 * stretches `[0, 1)` to the viewport). Velocities and seeds stay random.
 */
export function createParticleField(count: number, rng: () => number): ParticleField {
  const n = Math.max(0, Math.floor(count));
  const field: ParticleField = {
    count: n,
    x: new Float32Array(n),
    y: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    seed: new Float32Array(n),
  };
  const offsetX = rng();
  const offsetY = rng();
  for (let i = 0; i < n; i++) {
    field.x[i] = (offsetX + i * R2_X) % 1;
    field.y[i] = (offsetY + i * R2_Y) % 1;
    field.vx[i] = (rng() - 0.5) * 0.01;
    field.vy[i] = (rng() - 0.5) * 0.01;
    field.seed[i] = rng();
  }
  return field;
}

/**
 * Integrate positions by velocity over `dt` seconds and decay velocities by
 * `exp(-damping * dt)` (damping 0 keeps them constant).
 */
export function stepParticleField(field: ParticleField, dt: number, damping = 0): void {
  const decay = damping > 0 ? Math.exp(-damping * dt) : 1;
  for (let i = 0; i < field.count; i++) {
    field.x[i] += field.vx[i] * dt;
    field.y[i] += field.vy[i] * dt;
    field.vx[i] *= decay;
    field.vy[i] *= decay;
  }
}

/** Options for {@link driftParticleField}. */
export type DriftOptions = {
  /** Velocity damping per second; 0 keeps velocities unchanged. Default 0.6. */
  damping?: number;
  /** Peak speed of the bounded wander orbit in px/s. Default 5. */
  wander?: number;
  /** Angular speed of the wander orbit in rad/s. Default 0.25. */
  wanderSpeed?: number;
  /** Speed cap in px/s applied to the stored velocity every frame. Default 40. */
  maxSpeed?: number;
  /** Edge margin: positions wrap over `[-margin, size + margin)`. Default 0. */
  margin?: number;
  /** Burst strength (0..1) applied this frame as a zero-mean per-particle kick. Default 0. */
  burst?: number;
};

/**
 * One frame of the ambient particle motion, shared by the background canvas and
 * the unit tests. Mutates `field` in place and allocates nothing.
 *
 * The motion is bounded and unbiased by construction:
 * - stored velocity is damped and renormalized to `maxSpeed`, so impulses from
 *   the pointer or a pulse can never accumulate into a runaway drift;
 * - the wander is a closed circular orbit per particle (seeded phase), added
 *   directly to the position: it displaces particles but never accumulates;
 * - an optional `burst` kicks each particle along its own seeded direction,
 *   rotated over time, so the kick is zero-mean across the ensemble and over
 *   time (a radial kick is a source and herds particles onto the edges);
 * - positions wrap toroidally over the (optionally margined) viewport, keeping
 *   the field continuous and uniformly distributed across the whole canvas.
 */
export function driftParticleField(
  field: ParticleField,
  time: number,
  dt: number,
  width: number,
  height: number,
  options: DriftOptions = {},
): void {
  const {count} = field;
  if (count === 0 || !(dt > 0) || !(width > 0) || !(height > 0)) return;
  const damping = options.damping ?? 0.6;
  const wander = options.wander ?? 5;
  const wanderSpeed = options.wanderSpeed ?? 0.25;
  const maxSpeed = options.maxSpeed ?? 40;
  const margin = options.margin ?? 0;
  const burst = options.burst ?? 0;
  const decay = damping > 0 ? Math.exp(-damping * dt) : 1;
  const maxSpeedSq = maxSpeed > 0 ? maxSpeed * maxSpeed : 0;
  const spanX = width + margin * 2;
  const spanY = height + margin * 2;
  const burstForce = burst * 60 * dt;
  for (let i = 0; i < count; i++) {
    const seed = field.seed[i];
    if (burstForce !== 0) {
      // Seeded direction rotated over time: zero mean across seeds and over time,
      // so a burst can never push the ensemble (or one particle) in one direction.
      const angle = seed * TAU + time * 0.9;
      field.vx[i] += Math.cos(angle) * burstForce;
      field.vy[i] += Math.sin(angle) * burstForce;
    }
    let vx = field.vx[i] * decay;
    let vy = field.vy[i] * decay;
    const speedSq = vx * vx + vy * vy;
    if (maxSpeedSq > 0 && speedSq > maxSpeedSq) {
      const scale = maxSpeed / Math.sqrt(speedSq);
      vx *= scale;
      vy *= scale;
    }
    // Seeded phase: each particle traces its own small closed circle.
    const phase = seed * TAU + time * wanderSpeed;
    field.x[i] = wrap(field.x[i] + vx * dt + Math.cos(phase) * wander * dt + margin, spanX) - margin;
    field.y[i] = wrap(field.y[i] + vy * dt + Math.sin(phase) * wander * dt + margin, spanY) - margin;
    field.vx[i] = vx;
    field.vy[i] = vy;
  }
}

/**
 * Spring every particle toward its own target `(targetX[i], targetY[i])`.
 * `stiffness` is the spring constant; call before `stepParticleField` so the
 * added velocity is integrated in the same frame.
 */
export function attractParticles(
  field: ParticleField,
  targetX: Float32Array,
  targetY: Float32Array,
  stiffness: number,
  dt: number,
): void {
  for (let i = 0; i < field.count; i++) {
    field.vx[i] += (targetX[i] - field.x[i]) * stiffness * dt;
    field.vy[i] += (targetY[i] - field.y[i]) * stiffness * dt;
  }
}

/**
 * Push particles away from `(px, py)` inside `radius`: the impulse falls off
 * linearly with distance and is scaled by `strength` and `dt`. An optional
 * `swirl` (0..1) bends the push sideways into a small vortex around the
 * pointer, so the field reacts instead of just parting.
 */
export function repelParticles(
  field: ParticleField,
  px: number,
  py: number,
  radius: number,
  strength: number,
  dt: number,
  swirl = 0,
): void {
  const radiusSq = radius * radius;
  for (let i = 0; i < field.count; i++) {
    const dx = field.x[i] - px;
    const dy = field.y[i] - py;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq >= radiusSq || distanceSq === 0) continue;
    const distance = Math.sqrt(distanceSq);
    const force = (1 - distance / radius) * strength * dt;
    const nx = dx / distance;
    const ny = dy / distance;
    field.vx[i] += nx * force - ny * force * swirl;
    field.vy[i] += ny * force + nx * force * swirl;
  }
}

/**
 * Pick one random linked neighbor of particle `from` within `radiusSq` by
 * reservoir sampling: a single O(n) scan that allocates nothing. Returns `-1`
 * when the particle has no linked neighbor.
 */
export function pickLinkedNeighbor(
  field: ParticleField,
  from: number,
  radiusSq: number,
  rng: () => number,
): number {
  const {x, y, count} = field;
  if (from < 0 || from >= count) return -1;
  const originX = x[from];
  const originY = y[from];
  let chosen = -1;
  let candidates = 0;
  for (let j = 0; j < count; j++) {
    if (j === from) continue;
    const dx = originX - x[j];
    const dy = originY - y[j];
    if (dx * dx + dy * dy >= radiusSq) continue;
    candidates += 1;
    if (rng() * candidates < 1) chosen = j;
  }
  return chosen;
}

/**
 * Particle budget for a full-viewport field: scales with the viewport area and
 * the motion quality, clamped so tiny and huge screens both stay cheap and
 * readable. Pure, so the budget is covered by unit tests.
 */
export function particleCountFor(quality: MotionQuality, width: number, height: number): number {
  const area = Math.max(1, width * height);
  const scale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  return Math.round(clamp((area / 13000) * scale, 24, 132));
}
