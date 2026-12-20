'use client';

import {useCallback, useRef} from 'react';
import type {MotionQuality} from '@/lib/motion';
import {mulberry32, wrap} from '@/lib/fx/math';
import {
  createParticleField,
  particleCountFor,
  pickLinkedNeighbor,
  repelParticles,
  stepParticleField,
  type ParticleField,
} from '@/lib/fx/particles';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

export {particleCountFor};

const SEED = 0x4e4554;
const EDGE_MARGIN = 32;
/** Link length in CSS pixels: lively network, still sparse enough to read. */
const LINK_RADIUS = 172;
const LINK_RADIUS_SQ = LINK_RADIUS * LINK_RADIUS;
/** Pointer influence radius for accent links and the glow. */
const POINTER_RADIUS = 180;
const POINTER_RADIUS_SQ = POINTER_RADIUS * POINTER_RADIUS;
/** Repulsion stays inside the influence radius so the glow keeps some company. */
const POINTER_REPEL_RADIUS = 150;
const TAU = Math.PI * 2;

/** Concurrent light pulses traveling along links. */
const PULSE_COUNT = 8;
/** Trail length as a fraction of a link. */
const PULSE_TRAIL = 0.18;
const PULSE_MIN_DURATION = 0.7;
const PULSE_MAX_DURATION = 1.2;

/** Squared-distance band edges as fractions of the link radius, nearest first. */
const BAND_EDGES = [0.34, 0.68, 1] as const;
/** Base alpha per band (nearest band brightest); modulated over time. */
const BAND_ALPHAS = [0.12, 0.08, 0.045] as const;

type PulseField = {
  count: number;
  /** Particle index each pulse left from. */
  from: Int32Array;
  /** Linked particle index each pulse travels toward. */
  to: Int32Array;
  /** Progress along the link in `[0, 1)`. */
  t: Float32Array;
  /** Progress per second (`1 / duration`). */
  speed: Float32Array;
};

type NetworkState = {
  width: number;
  height: number;
  dpr: number;
  quality: MotionQuality;
  count: number;
  field: ParticleField;
  rng: () => number;
  pulses: PulseField;
  pointerX: number;
  pointerY: number;
  pointerStrength: number;
  /** Decaying burst from a press, a terminal command or the fx bus. */
  pulse: number;
};

/** Respawn pulse `k` on a random link, sampling a neighbor in one O(n) scan. */
function spawnPulse(state: NetworkState, k: number): void {
  const {field, pulses, rng, count} = state;
  if (count < 2) {
    pulses.from[k] = 0;
    pulses.to[k] = 0;
    return;
  }
  const from = Math.min(count - 1, (rng() * count) | 0);
  const neighbor = pickLinkedNeighbor(field, from, LINK_RADIUS_SQ, rng);
  pulses.from[k] = from;
  // With no linked neighbor the pulse parks on its origin and retries next lap.
  pulses.to[k] = neighbor < 0 ? from : neighbor;
}

function pulseDuration(rng: () => number): number {
  return PULSE_MIN_DURATION + rng() * (PULSE_MAX_DURATION - PULSE_MIN_DURATION);
}

function stepPulses(state: NetworkState, dt: number): void {
  const {pulses, rng} = state;
  for (let k = 0; k < pulses.count; k++) {
    pulses.t[k] += pulses.speed[k] * dt;
    if (pulses.t[k] < 1) continue;
    spawnPulse(state, k);
    pulses.t[k] = 0;
    pulses.speed[k] = 1 / pulseDuration(rng);
  }
}

function buildState(width: number, height: number, dpr: number, quality: MotionQuality): NetworkState {
  const count = particleCountFor(quality, width, height);
  const rng = mulberry32(SEED);
  const field = createParticleField(count, rng);
  // The shared field starts in unit space; stretch it to the viewport and turn
  // the tiny unit velocities into a slow pixel-per-second drift.
  for (let i = 0; i < count; i++) {
    field.x[i] *= width;
    field.y[i] *= height;
    field.vx[i] *= width;
    field.vy[i] *= height;
  }
  const pulses: PulseField = {
    count: PULSE_COUNT,
    from: new Int32Array(PULSE_COUNT),
    to: new Int32Array(PULSE_COUNT),
    t: new Float32Array(PULSE_COUNT),
    speed: new Float32Array(PULSE_COUNT),
  };
  const state: NetworkState = {
    width,
    height,
    dpr,
    quality,
    count,
    field,
    rng,
    pulses,
    pointerX: -1e4,
    pointerY: -1e4,
    pointerStrength: 0,
    pulse: 0,
  };
  for (let k = 0; k < PULSE_COUNT; k++) {
    spawnPulse(state, k);
    // Stagger the pulses so they never restart in lockstep.
    pulses.t[k] = rng() * 0.85;
    pulses.speed[k] = 1 / pulseDuration(rng);
  }
  return state;
}

/** Ink links in three distance bands: one batched stroke per band. */
function paintLinks(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxFrameContext['palette'],
  time: number,
): void {
  const {count, x, y} = state.field;
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = palette.ink;
  for (let band = 0; band < BAND_EDGES.length; band++) {
    const inner = band === 0 ? 0 : LINK_RADIUS_SQ * BAND_EDGES[band - 1];
    const outer = LINK_RADIUS_SQ * BAND_EDGES[band];
    // Slow breathing per band keeps the network alive without flicker.
    const breathe = 0.72 + 0.28 * Math.sin(time * 0.6 + band * 2.3);
    ctx.globalAlpha = BAND_ALPHAS[band] * breathe;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const xi = x[i];
      const yi = y[i];
      for (let j = i + 1; j < count; j++) {
        const dx = xi - x[j];
        const dy = yi - y[j];
        const distanceSq = dx * dx + dy * dy;
        if (distanceSq >= outer || distanceSq < inner) continue;
        ctx.moveTo(xi, yi);
        ctx.lineTo(x[j], y[j]);
      }
    }
    ctx.stroke();
  }
}

/** Accent links between particles near the pointer: one batched stroke. */
function paintPointerLinks(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxFrameContext['palette'],
  strength: number,
): void {
  const {count, x, y} = state.field;
  const px = state.pointerX;
  const py = state.pointerY;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 0.8;
  ctx.globalAlpha = 0.12 * strength;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const dxi = x[i] - px;
    const dyi = y[i] - py;
    if (dxi * dxi + dyi * dyi >= POINTER_RADIUS_SQ) continue;
    for (let j = i + 1; j < count; j++) {
      const dxj = x[j] - px;
      const dyj = y[j] - py;
      if (dxj * dxj + dyj * dyj >= POINTER_RADIUS_SQ) continue;
      const dx = x[i] - x[j];
      const dy = y[i] - y[j];
      if (dx * dx + dy * dy >= LINK_RADIUS_SQ) continue;
      ctx.moveTo(x[i], y[i]);
      ctx.lineTo(x[j], y[j]);
    }
  }
  ctx.stroke();
}

/** Traveling pulses: two fading trail bands plus bright pixel heads. */
function paintPulses(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxFrameContext['palette'],
): void {
  const {x, y} = state.field;
  const pulses = state.pulses;

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1;
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = pass === 0 ? 0.08 : 0.2;
    ctx.beginPath();
    for (let k = 0; k < pulses.count; k++) {
      const head = pulses.t[k];
      const start = Math.max(0, head - PULSE_TRAIL * (pass === 0 ? 1 : 0.5));
      const end = head - PULSE_TRAIL * (pass === 0 ? 0.5 : 0);
      if (end <= start) continue;
      const a = pulses.from[k];
      const b = pulses.to[k];
      const ax = x[a];
      const ay = y[a];
      const bx = x[b] - ax;
      const by = y[b] - ay;
      ctx.moveTo(ax + bx * start, ay + by * start);
      ctx.lineTo(ax + bx * end, ay + by * end);
    }
    ctx.stroke();
  }

  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.85;
  for (let k = 0; k < pulses.count; k++) {
    const a = pulses.from[k];
    const b = pulses.to[k];
    const t = pulses.t[k];
    const px = Math.round(x[a] + (x[b] - x[a]) * t);
    const py = Math.round(y[a] + (y[b] - y[a]) * t);
    ctx.fillRect(px - 1, py - 1, 2, 2);
  }
}

/** Sharp square pixel nodes: ink majority, accent minority, seeded 1-3 px. */
function paintParticles(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxFrameContext['palette'],
): void {
  const {count, x, y, seed} = state.field;

  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = 0.42;
  for (let i = 0; i < count; i++) {
    if (i % 7 === 0) continue;
    const roll = seed[i];
    const size = roll < 0.6 ? 1 : roll < 0.92 ? 2 : 3;
    const half = size >> 1;
    ctx.fillRect(Math.round(x[i]) - half, Math.round(y[i]) - half, size, size);
  }

  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = Math.min(1, 0.5 + state.pulse * 0.35);
  for (let i = 0; i < count; i += 7) {
    const size = seed[i] < 0.5 ? 2 : 3;
    const half = size >> 1;
    ctx.fillRect(Math.round(x[i]) - half, Math.round(y[i]) - half, size, size);
  }
}

/** Soft pixel glow at the pointer: nested integer-aligned squares, no blur. */
function paintPointerGlow(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxFrameContext['palette'],
  strength: number,
): void {
  const px = Math.round(state.pointerX);
  const py = Math.round(state.pointerY);
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.05 * strength;
  ctx.fillRect(px - 6, py - 6, 12, 12);
  ctx.globalAlpha = 0.08 * strength;
  ctx.fillRect(px - 4, py - 4, 8, 8);
  ctx.globalAlpha = 0.13 * strength;
  ctx.fillRect(px - 2, py - 2, 4, 4);
  ctx.globalAlpha = 0.24 * strength;
  ctx.fillRect(px - 1, py - 1, 2, 2);
}

function paintNetwork(ctx: CanvasRenderingContext2D, state: NetworkState, fx: FxFrameContext): void {
  const pointerStrength = fx.reduced ? 0 : state.pointerStrength;

  paintLinks(ctx, state, fx.palette, fx.time);
  if (pointerStrength > 0.01) paintPointerLinks(ctx, state, fx.palette, pointerStrength);
  // Traveling pulses are motion: fully suppressed under reduced motion.
  if (!fx.reduced) paintPulses(ctx, state, fx.palette);
  paintParticles(ctx, state, fx.palette);
  if (pointerStrength > 0.01) paintPointerGlow(ctx, state, fx.palette, pointerStrength);
}

/**
 * The one ambient canvas of the site: a sharp pixel particle network with
 * banded links, traveling light pulses and a smooth pointer/touch reaction. It
 * is fixed to the viewport, so the field is continuous at every scroll depth -
 * there is nothing to restart.
 */
export function GlobalBackground({className}: {className?: string}) {
  const stateRef = useRef<NetworkState | null>(null);
  const pulseRef = useRef(0);

  const onPulse = useCallback(() => {
    pulseRef.current = 1;
  }, []);

  const frame = useCallback((fx: FxFrameContext) => {
    const {ctx, width, height} = fx;
    if (width < 2 || height < 2) return;

    let state = stateRef.current;
    if (
      !state ||
      state.width !== width ||
      state.height !== height ||
      state.dpr !== fx.dpr ||
      state.quality !== fx.quality
    ) {
      state = buildState(width, height, fx.dpr, fx.quality);
      stateRef.current = state;
    }

    const field = state.field;

    if (fx.dt > 0) {
      const dt = fx.dt;
      const inside = fx.pointer.inside;

      // Re-entering after the glow faded: start at the pointer instead of
      // sliding the glow across the whole viewport.
      if (inside && state.pointerStrength < 0.02) {
        state.pointerX = fx.pointer.x;
        state.pointerY = fx.pointer.y;
      }
      const follow = 1 - Math.exp(-9 * dt);
      if (inside) {
        state.pointerX += (fx.pointer.x - state.pointerX) * follow;
        state.pointerY += (fx.pointer.y - state.pointerY) * follow;
      }
      const targetStrength = inside ? 1 : 0;
      state.pointerStrength += (targetStrength - state.pointerStrength) * (1 - Math.exp(-7 * dt));
      if (state.pointerStrength < 0.001) state.pointerStrength = 0;

      if (state.pointerStrength > 0.01) {
        repelParticles(
          field,
          state.pointerX,
          state.pointerY,
          POINTER_REPEL_RADIUS,
          60 * state.pointerStrength,
          dt,
        );
      }

      if (pulseRef.current > 0) {
        state.pulse = Math.max(state.pulse, pulseRef.current);
        pulseRef.current = 0;
      }
      if (state.pulse > 0.005) {
        const cx = width / 2;
        const cy = height / 2;
        for (let i = 0; i < state.count; i++) {
          const dx = field.x[i] - cx;
          const dy = field.y[i] - cy;
          const distance = Math.max(1, Math.hypot(dx, dy));
          const force = state.pulse * 120 * dt;
          field.vx[i] += (dx / distance) * force;
          field.vy[i] += (dy / distance) * force;
        }
        state.pulse *= Math.exp(-2.4 * dt);
      }

      stepParticleField(field, dt, 0.5);
      // A gentle seeded wander keeps the field alive after damping.
      for (let i = 0; i < state.count; i++) {
        const phase = field.seed[i] * TAU + fx.time * 0.25;
        field.vx[i] += Math.cos(phase) * 2.2 * dt;
        field.vy[i] += Math.sin(phase) * 2.2 * dt;
        field.x[i] = wrap(field.x[i] + EDGE_MARGIN, width + EDGE_MARGIN * 2) - EDGE_MARGIN;
        field.y[i] = wrap(field.y[i] + EDGE_MARGIN, height + EDGE_MARGIN * 2) - EDGE_MARGIN;
      }

      if (!fx.reduced) stepPulses(state, dt);
    }

    ctx.clearRect(0, 0, width, height);
    paintNetwork(ctx, state, fx);
  }, []);

  return (
    <div className={`pointer-events-none fixed inset-0 z-0 ${className ?? ''}`} data-global-background>
      <FxCanvas id="global-network" frame={frame} maxDpr={0.75} maxFps={45} onPulse={onPulse} />
    </div>
  );
}
