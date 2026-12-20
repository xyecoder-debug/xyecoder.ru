'use client';

import {useCallback, useRef} from 'react';
import {mulberry32} from '@/lib/fx/math';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const SEED = 0x6772;
const MAX_RINGS = 4;
const RING_LIFE = 1.6;
const BAND_WIDTH = 54;
const AMBIENT_INTERVAL = 6;
const MOVE_THRESHOLD = 18;
const SPAWN_COOLDOWN = 0.08;

type WaveState = {
  width: number;
  height: number;
  dpr: number;
  quality: string;
  spacing: number;
  cols: number;
  rows: number;
  influence: Float32Array;
  offsetX: Float32Array;
  offsetY: Float32Array;
  ringX: Float32Array;
  ringY: Float32Array;
  ringAge: Float32Array;
  ringStrength: Float32Array;
  ringCursor: number;
  lastSpawn: number;
  lastPointerX: number;
  lastPointerY: number;
  hasPointer: boolean;
  pending: boolean;
  time: number;
  rng: () => number;
};

function buildState(width: number, height: number, dpr: number, quality: string): WaveState {
  const spacing = quality === 'high' ? 24 : quality === 'medium' ? 27 : 30;
  const cols = Math.ceil(width / spacing) + 1;
  const rows = Math.ceil(height / spacing) + 1;
  const cells = cols * rows;
  return {
    width,
    height,
    dpr,
    quality,
    spacing,
    cols,
    rows,
    influence: new Float32Array(cells),
    offsetX: new Float32Array(cells),
    offsetY: new Float32Array(cells),
    ringX: new Float32Array(MAX_RINGS),
    ringY: new Float32Array(MAX_RINGS),
    ringAge: new Float32Array(MAX_RINGS).fill(-1),
    ringStrength: new Float32Array(MAX_RINGS),
    ringCursor: 0,
    lastSpawn: -AMBIENT_INTERVAL,
    lastPointerX: 0,
    lastPointerY: 0,
    hasPointer: false,
    pending: false,
    time: 0,
    rng: mulberry32(SEED),
  };
}

function spawnRing(state: WaveState, x: number, y: number, strength: number): void {
  const index = state.ringCursor % MAX_RINGS;
  state.ringCursor += 1;
  state.ringX[index] = x;
  state.ringY[index] = y;
  state.ringAge[index] = 0;
  state.ringStrength[index] = strength;
  state.lastSpawn = state.time;
}

function paintBase(ctx: CanvasRenderingContext2D, state: WaveState, gridColor: string, time: number): void {
  const {spacing, cols, rows, influence} = state;
  ctx.fillStyle = gridColor;
  for (let row = 0; row < rows; row++) {
    const y = row * spacing + spacing / 2;
    for (let col = 0; col < cols; col++) {
      if (influence[row * cols + col] > 0.02) continue;
      // Slow breathing keeps the idle lattice alive.
      ctx.globalAlpha = 0.78 + 0.22 * Math.sin(time * 0.7 + row * 0.35 + col * 0.18);
      ctx.fillRect(col * spacing + spacing / 2, y, 1.4, 1.4);
    }
  }
}

/** Dot lattice that ripples from the pointer, confined to its section. */
export function DotGridWaves({className}: {className?: string}) {
  const stateRef = useRef<WaveState | null>(null);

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

    ctx.clearRect(0, 0, width, height);
    if (fx.reduced || fx.dt === 0) {
      state.pending = false;
      state.influence.fill(0);
      paintBase(ctx, state, fx.palette.grid, 0);
      return;
    }

    const dt = fx.dt;
    state.time += dt;

    if (fx.pointer.inside) {
      const dx = fx.pointer.x - state.lastPointerX;
      const dy = fx.pointer.y - state.lastPointerY;
      const moved = !state.hasPointer || dx * dx + dy * dy > MOVE_THRESHOLD * MOVE_THRESHOLD;
      if (moved && state.time - state.lastSpawn > SPAWN_COOLDOWN) {
        spawnRing(state, fx.pointer.x, fx.pointer.y, 1);
        state.lastPointerX = fx.pointer.x;
        state.lastPointerY = fx.pointer.y;
        state.hasPointer = true;
      }
    }

    if (state.pending) {
      state.pending = false;
      spawnRing(
        state,
        state.hasPointer ? state.lastPointerX : width / 2,
        state.hasPointer ? state.lastPointerY : height / 2,
        1.2,
      );
    }

    let anyActive = false;
    for (let r = 0; r < MAX_RINGS; r++) {
      if (state.ringAge[r] < 0) continue;
      state.ringAge[r] += dt;
      if (state.ringAge[r] >= RING_LIFE) state.ringAge[r] = -1;
      else anyActive = true;
    }

    if (!anyActive && state.time - state.lastSpawn > AMBIENT_INTERVAL) {
      spawnRing(state, state.rng() * width, state.rng() * height, 0.55);
    }

    state.influence.fill(0);
    state.offsetX.fill(0);
    state.offsetY.fill(0);

    const maxRadius = Math.hypot(width, height) * 0.6;
    const {spacing, cols, rows} = state;
    for (let r = 0; r < MAX_RINGS; r++) {
      const age = state.ringAge[r];
      if (age < 0) continue;
      const radius = (age / RING_LIFE) * maxRadius;
      const fade = 1 - age / RING_LIFE;
      const rx = state.ringX[r];
      const ry = state.ringY[r];
      for (let row = 0; row < rows; row++) {
        const py = row * spacing + spacing / 2;
        for (let col = 0; col < cols; col++) {
          const px = col * spacing + spacing / 2;
          const dx = px - rx;
          const dy = py - ry;
          const distance = Math.sqrt(dx * dx + dy * dy) || 1;
          const band = Math.abs(distance - radius);
          if (band >= BAND_WIDTH) continue;
          const amplitude = fade * state.ringStrength[r] * (1 - band / BAND_WIDTH);
          const index = row * cols + col;
          state.influence[index] += amplitude;
          const push = (amplitude * 14) / distance;
          state.offsetX[index] += dx * push;
          state.offsetY[index] += dy * push;
        }
      }
    }

    paintBase(ctx, state, fx.palette.grid, state.time);

    ctx.fillStyle = fx.palette.accent;
    for (let row = 0; row < rows; row++) {
      const py = row * spacing + spacing / 2;
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        const influence = state.influence[index];
        if (influence <= 0.02) continue;
        ctx.globalAlpha = Math.min(0.72, 0.18 + influence * 0.6);
        ctx.fillRect(
          col * spacing + spacing / 2 + state.offsetX[index],
          py + state.offsetY[index],
          2,
          2,
        );
      }
    }
  }, []);

  const onPulse = useCallback(() => {
    if (stateRef.current) stateRef.current.pending = true;
  }, []);

  return (
    <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className ?? ''}`}>
      <FxCanvas id="about-grid" frame={frame} onPulse={onPulse} maxDpr={1.5} />
    </div>
  );
}
