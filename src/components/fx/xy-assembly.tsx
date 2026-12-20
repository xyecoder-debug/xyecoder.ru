'use client';

import {useCallback, useRef} from 'react';
import {easeInOutCubic, mulberry32} from '@/lib/fx/math';
import {
  attractParticles,
  createParticleField,
  repelParticles,
  stepParticleField,
  type ParticleField,
} from '@/lib/fx/particles';
import {sampleMask, XY_MASK} from '@/lib/fx/xy-mask';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const SEED = 0x5859;
const ASSEMBLE = 1.6;
const HOLD = 1.3;
const DISPERSE = 1.2;
const GAP = 0.2;
const CYCLE = ASSEMBLE + HOLD + DISPERSE + GAP;
const MAX_PULSES = 3;
const PULSE_LIFE = 0.75;

type AssemblyState = {
  width: number;
  height: number;
  dpr: number;
  detailKey: number;
  cell: number;
  field: ParticleField;
  targetX: Float32Array;
  targetY: Float32Array;
  scatterX: Float32Array;
  scatterY: Float32Array;
  mixX: Float32Array;
  mixY: Float32Array;
  delay: Float32Array;
  progress: Float32Array;
  pulseX: Float32Array;
  pulseY: Float32Array;
  pulseAge: Float32Array;
  pulseCursor: number;
  pending: boolean;
  time: number;
};

function buildState(width: number, height: number, dpr: number, detail: number): AssemblyState {
  const count = Math.max(48, Math.round(150 * detail));
  const rng = mulberry32(SEED);
  const field = createParticleField(count, rng);
  for (let i = 0; i < count; i++) {
    field.x[i] *= width;
    field.y[i] *= height;
    field.vx[i] = 0;
    field.vy[i] = 0;
  }

  const points = sampleMask(XY_MASK, count);
  const targetX = new Float32Array(count);
  const targetY = new Float32Array(count);
  const scatterX = new Float32Array(count);
  const scatterY = new Float32Array(count);
  const delay = new Float32Array(count);

  let columns = 0;
  for (const row of XY_MASK) columns = Math.max(columns, row.length);
  const rows = XY_MASK.length;
  const cell = Math.min((width * 0.82) / columns, (height * 0.82) / rows);
  const originX = (width - columns * cell) / 2;
  const originY = (height - rows * cell) / 2;

  for (let i = 0; i < count; i++) {
    targetX[i] = originX + points[i][0] * columns * cell;
    targetY[i] = originY + points[i][1] * rows * cell;
    scatterX[i] = rng() * width;
    scatterY[i] = rng() * height;
    delay[i] = rng();
  }

  return {
    width,
    height,
    dpr,
    detailKey: Math.round(detail * 100),
    cell,
    field,
    targetX,
    targetY,
    scatterX,
    scatterY,
    mixX: new Float32Array(count),
    mixY: new Float32Array(count),
    delay,
    progress: new Float32Array(count),
    pulseX: new Float32Array(MAX_PULSES),
    pulseY: new Float32Array(MAX_PULSES),
    pulseAge: new Float32Array(MAX_PULSES).fill(-1),
    pulseCursor: 0,
    pending: false,
    time: 0,
  };
}

function spawnPulse(state: AssemblyState, x: number, y: number): void {
  const index = state.pulseCursor % MAX_PULSES;
  state.pulseCursor += 1;
  state.pulseX[index] = x;
  state.pulseY[index] = y;
  state.pulseAge[index] = 0;
}

function drawStatic(fx: FxFrameContext, state: AssemblyState): void {
  const {ctx, palette} = fx;
  const size = Math.max(1.5, state.cell * 0.4);
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < state.field.count; i++) {
    ctx.fillRect(state.targetX[i] - size, state.targetY[i] - size, size * 3, size * 3);
  }
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = 0.72;
  for (let i = 0; i < state.field.count; i++) {
    ctx.fillRect(state.targetX[i] - size / 2, state.targetY[i] - size / 2, size, size);
  }
}

/** Hero monogram: pixel particles assemble into XY, hold, then disperse. */
export function XyAssembly({className}: {className?: string}) {
  const stateRef = useRef<AssemblyState | null>(null);

  const frame = useCallback((fx: FxFrameContext) => {
    const detailKey = Math.round(fx.detail * 100);
    let state = stateRef.current;
    if (
      !state ||
      state.width !== fx.width ||
      state.height !== fx.height ||
      state.dpr !== fx.dpr ||
      state.detailKey !== detailKey
    ) {
      state = buildState(fx.width, fx.height, fx.dpr, fx.detail);
      stateRef.current = state;
    }

    const {ctx, width, height} = fx;
    if (width < 2 || height < 2) return;
    ctx.clearRect(0, 0, width, height);

    if (fx.reduced || fx.dt === 0) {
      state.pending = false;
      drawStatic(fx, state);
      return;
    }

    if (state.pending) {
      state.pending = false;
      spawnPulse(
        state,
        fx.pointer.inside ? fx.pointer.x : width / 2,
        fx.pointer.inside ? fx.pointer.y : height / 2,
      );
    }

    const dt = fx.dt;
    state.time += dt;
    const cycleTime = state.time % CYCLE;
    const disperseStart = ASSEMBLE + HOLD;

    let phase = 0;
    if (cycleTime >= disperseStart + DISPERSE) phase = 3;
    else if (cycleTime >= disperseStart) phase = 2;
    else if (cycleTime >= ASSEMBLE) phase = 1;

    const field = state.field;
    const count = field.count;

    for (let i = 0; i < count; i++) {
      let progress: number;
      if (phase === 0) {
        progress = easeInOutCubic((cycleTime - state.delay[i] * 0.35) / (ASSEMBLE - 0.35));
      } else if (phase === 1) {
        progress = 1;
      } else if (phase === 2) {
        const local = (cycleTime - disperseStart - state.delay[i] * 0.2) / (DISPERSE - 0.2);
        progress = 1 - easeInOutCubic(local);
      } else {
        progress = 0;
      }
      state.progress[i] = progress;
      state.mixX[i] = state.scatterX[i] + (state.targetX[i] - state.scatterX[i]) * progress;
      state.mixY[i] = state.scatterY[i] + (state.targetY[i] - state.scatterY[i]) * progress;
      if (phase === 1) {
        // Keep the held monogram alive with a tiny per-particle shimmer.
        state.mixX[i] += Math.sin(state.time * 2.2 + field.seed[i] * 6.283) * 1.1;
        state.mixY[i] += Math.cos(state.time * 1.7 + field.seed[i] * 6.283) * 0.9;
      }
    }

    const stiffness = phase === 0 ? 40 : phase === 1 ? 58 : phase === 2 ? 18 : 12;
    attractParticles(field, state.mixX, state.mixY, stiffness, dt);

    if (phase === 2) {
      const cx = width / 2;
      const cy = height / 2;
      for (let i = 0; i < count; i++) {
        const dx = field.x[i] - cx;
        const dy = field.y[i] - cy;
        field.vx[i] += -dy * 0.6 * dt;
        field.vy[i] += dx * 0.6 * dt;
      }
    }

    if (fx.pointer.proximity > 0) {
      repelParticles(field, fx.pointer.x, fx.pointer.y, 90, 2200, dt);
    }

    stepParticleField(field, dt, 6);

    for (let p = 0; p < MAX_PULSES; p++) {
      if (state.pulseAge[p] < 0) continue;
      state.pulseAge[p] += dt;
      if (state.pulseAge[p] >= PULSE_LIFE) {
        state.pulseAge[p] = -1;
        continue;
      }
      const radius = (state.pulseAge[p] / PULSE_LIFE) * Math.max(width, height) * 0.45;
      const fade = 1 - state.pulseAge[p] / PULSE_LIFE;
      const px = state.pulseX[p];
      const py = state.pulseY[p];
      for (let i = 0; i < count; i++) {
        const dx = field.x[i] - px;
        const dy = field.y[i] - py;
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        const band = Math.abs(distance - radius);
        if (band >= 44) continue;
        const force = (1 - band / 44) * fade * 900 * dt;
        field.vx[i] += (dx / distance) * force;
        field.vy[i] += (dy / distance) * force;
      }
    }

    const size = Math.max(1.5, state.cell * 0.4);
    // Persistent outline: the monogram stays readable through disperse and gap.
    ctx.fillStyle = fx.palette.accent;
    ctx.globalAlpha = 0.19 + 0.04 * Math.sin(state.time * 1.8);
    for (let i = 0; i < count; i++) {
      ctx.fillRect(state.targetX[i] - size / 2, state.targetY[i] - size / 2, size, size);
    }
    for (let i = 0; i < count; i++) {
      const alpha = 0.2 + 0.8 * state.progress[i];
      const x = field.x[i];
      const y = field.y[i];
      ctx.globalAlpha = 0.05 * alpha;
      ctx.fillRect(x - size, y - size, size * 3, size * 3);
      ctx.globalAlpha = 0.1 * alpha;
      ctx.fillRect(x - size * 0.6, y - size * 0.6, size * 2.2, size * 2.2);
    }
    ctx.fillStyle = fx.palette.ink;
    for (let i = 0; i < count; i++) {
      if (field.seed[i] > 0.82) continue;
      ctx.globalAlpha = 0.72 * (0.2 + 0.8 * state.progress[i]);
      ctx.fillRect(field.x[i] - size / 2, field.y[i] - size / 2, size, size);
    }
    ctx.fillStyle = fx.palette.accent;
    for (let i = 0; i < count; i++) {
      if (field.seed[i] <= 0.82) continue;
      ctx.globalAlpha = 0.9 * (0.2 + 0.8 * state.progress[i]);
      ctx.fillRect(field.x[i] - size / 2, field.y[i] - size / 2, size, size);
    }
  }, []);

  const onPulse = useCallback(() => {
    if (stateRef.current) stateRef.current.pending = true;
  }, []);

  return (
    <div className={`pointer-events-none relative h-full w-full ${className ?? ''}`}>
      <FxCanvas id="hero-xy" frame={frame} onPulse={onPulse} maxDpr={2} />
    </div>
  );
}
