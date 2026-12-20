/**
 * Struct-of-arrays particle helpers on typed arrays. Every function mutates the
 * field in place and allocates nothing, so they are safe to call from a frame
 * loop. Coordinates are unitless: the caller decides the space (usually pixels).
 */

import type {MotionQuality} from '../motion';
import {clamp} from './math';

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
  for (let i = 0; i < n; i++) {
    field.x[i] = rng();
    field.y[i] = rng();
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
 * linearly with distance and is scaled by `strength` and `dt`.
 */
export function repelParticles(
  field: ParticleField,
  px: number,
  py: number,
  radius: number,
  strength: number,
  dt: number,
): void {
  const radiusSq = radius * radius;
  for (let i = 0; i < field.count; i++) {
    const dx = field.x[i] - px;
    const dy = field.y[i] - py;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq >= radiusSq || distanceSq === 0) continue;
    const distance = Math.sqrt(distanceSq);
    const force = (1 - distance / radius) * strength * dt;
    field.vx[i] += (dx / distance) * force;
    field.vy[i] += (dy / distance) * force;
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
