'use client';

import {useCallback, useRef} from 'react';
import {blipAlpha, bearingForIndex, polarToCartesian} from '@/lib/fx/radar';
import {wrap} from '@/lib/fx/math';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const TAU = Math.PI * 2;
const SWEEP_SPEED = Math.PI / 10; // 18 degrees per second
const BLIP_LIFE = 2.5;
const MAX_BLIPS = 8;
const TRAIL = 22;
const TRAIL_BANDS = 3;

type RadarState = {
  width: number;
  height: number;
  dpr: number;
  quality: string;
  sweep: number;
  boost: number;
  lastActive: number;
  blipBearing: Float32Array;
  blipRadius: Float32Array;
  blipAge: Float32Array;
  blipCursor: number;
  /** Reused output for polarToCartesian so the frame loop allocates nothing. */
  polar: {x: number; y: number};
};

function buildState(width: number, height: number, dpr: number, quality: string): RadarState {
  return {
    width,
    height,
    dpr,
    quality,
    sweep: 0.6,
    boost: 0,
    lastActive: -1,
    blipBearing: new Float32Array(MAX_BLIPS),
    blipRadius: new Float32Array(MAX_BLIPS),
    blipAge: new Float32Array(MAX_BLIPS).fill(-1),
    blipCursor: 0,
    polar: {x: 0, y: 0},
  };
}

function spawnBlip(state: RadarState, index: number): void {
  const slot = state.blipCursor % MAX_BLIPS;
  state.blipCursor += 1;
  state.blipBearing[slot] = bearingForIndex(index, MAX_BLIPS);
  state.blipRadius[slot] = 0.32 + ((index * 37) % 50) / 100;
  state.blipAge[slot] = 0;
}

function paintRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxRadius: number,
  rings: number,
  gridColor: string,
  dim: number,
): void {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.6 * dim;
  ctx.beginPath();
  for (let i = 1; i <= rings; i++) {
    const radius = (maxRadius * i) / rings;
    ctx.moveTo(cx + radius, cy);
    ctx.arc(cx, cy, radius, 0, TAU);
  }
  ctx.stroke();

  ctx.globalAlpha = 0.35 * dim;
  ctx.beginPath();
  ctx.moveTo(cx - maxRadius, cy);
  ctx.lineTo(cx + maxRadius, cy);
  ctx.moveTo(cx, cy - maxRadius);
  ctx.lineTo(cx, cy + maxRadius);
  ctx.stroke();
}

/** Projects radar: rings, rotating sweep and fading blips per active project. */
export function RadarScanner({active, className}: {active: number; className?: string}) {
  const stateRef = useRef<RadarState | null>(null);

  const frame = useCallback(
    (fx: FxFrameContext) => {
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
        state.lastActive = active;
        spawnBlip(state, active);
        stateRef.current = state;
      }

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.min(width, height) * 0.46;
      const rings = fx.quality === 'high' ? 4 : fx.quality === 'medium' ? 3 : 2;
      const dim = width < 640 ? 0.7 : 1;
      paintRings(ctx, cx, cy, maxRadius, rings, fx.palette.grid, dim);

      if (state.lastActive !== active) {
        state.lastActive = active;
        state.boost = 2.2;
        spawnBlip(state, active);
      }

      const dt = fx.dt;
      if (dt > 0) {
        state.sweep = (state.sweep + dt * SWEEP_SPEED * (1 + state.boost)) % TAU;
        state.boost *= Math.exp(-dt * 1.5);
      }

      ctx.strokeStyle = fx.palette.accent;
      ctx.lineWidth = 1;
      const bandSize = Math.ceil((TRAIL + 1) / TRAIL_BANDS);
      for (let band = 0; band < TRAIL_BANDS; band++) {
        const from = band * bandSize;
        if (from > TRAIL) break;
        const to = Math.min(TRAIL, from + bandSize - 1);
        const fade = 1 - from / (TRAIL + 1);
        ctx.globalAlpha = fade * fade * 0.42 * dim;
        ctx.beginPath();
        for (let i = from; i <= to; i++) {
          const end = polarToCartesian(cx, cy, maxRadius, state.sweep - i * 0.045, state.polar);
          ctx.moveTo(cx, cy);
          ctx.lineTo(end.x, end.y);
        }
        ctx.stroke();
      }
      const edge = polarToCartesian(cx, cy, maxRadius, state.sweep, state.polar);
      ctx.globalAlpha = 0.55 * dim;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(edge.x, edge.y);
      ctx.stroke();

      ctx.fillStyle = fx.palette.accent;
      for (let b = 0; b < MAX_BLIPS; b++) {
        if (state.blipAge[b] < 0) continue;
        if (dt > 0) {
          state.blipAge[b] += dt;
          if (state.blipAge[b] >= BLIP_LIFE) {
            state.blipAge[b] = -1;
            continue;
          }
        }
        const age = state.blipAge[b];
        const alpha = blipAlpha(age, BLIP_LIFE);
        if (alpha <= 0) continue;
        const bearing = state.blipBearing[b];
        const point = polarToCartesian(cx, cy, state.blipRadius[b] * maxRadius, bearing, state.polar);
        const delta = Math.abs(wrap(state.sweep - bearing + Math.PI, TAU) - Math.PI);
        const hit = delta < 0.18 ? 1.8 : 1;

        ctx.globalAlpha = Math.min(1, alpha * hit) * 0.85 * dim;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2.6, 0, TAU);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.22 * hit * dim;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 7.5, 0, TAU);
        ctx.fill();
      }
    },
    [active],
  );

  return (
    <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className ?? ''}`}>
      <FxCanvas id="projects-radar" frame={frame} maxDpr={1.5} />
    </div>
  );
}
