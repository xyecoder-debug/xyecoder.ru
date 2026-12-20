'use client';

import {useCallback, useRef} from 'react';
import {mulberry32, wrap} from '@/lib/fx/math';
import type {FxPalette} from './palette';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const SEED = 0x4e4554;
const LINK_RADIUS = 130;
const EDGE_MARGIN = 24;
const TAU = Math.PI * 2;

type NetworkState = {
  width: number;
  height: number;
  dpr: number;
  quality: string;
  count: number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
};

function nodeCount(quality: string): number {
  return quality === 'high' ? 90 : quality === 'medium' ? 60 : 36;
}

function buildState(width: number, height: number, dpr: number, quality: string): NetworkState {
  const count = nodeCount(quality);
  const rng = mulberry32(SEED);
  const state: NetworkState = {
    width,
    height,
    dpr,
    quality,
    count,
    x: new Float32Array(count),
    y: new Float32Array(count),
    vx: new Float32Array(count),
    vy: new Float32Array(count),
  };
  for (let i = 0; i < count; i++) {
    const angle = rng() * TAU;
    const speed = 6 + rng() * 8;
    state.x[i] = rng() * width;
    state.y[i] = rng() * height;
    state.vx[i] = Math.cos(angle) * speed;
    state.vy[i] = Math.sin(angle) * speed;
  }
  return state;
}

function paintNetwork(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxPalette,
  pointerX: number,
  pointerY: number,
  proximity: number,
): void {
  const {count, x, y} = state;
  const radiusSq = LINK_RADIUS * LINK_RADIUS;

  // Links are batched into three alpha bands so each band is one stroke call.
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = palette.ink;
  for (let band = 0; band < 3; band++) {
    ctx.globalAlpha = 0.04 + band * 0.05;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = x[i] - x[j];
        const dy = y[i] - y[j];
        const distanceSq = dx * dx + dy * dy;
        if (distanceSq >= radiusSq) continue;
        const strength = 1 - Math.sqrt(distanceSq) / LINK_RADIUS;
        const bucket = Math.min(2, Math.floor(strength * 3));
        if (bucket !== band) continue;
        ctx.moveTo(x[i], y[i]);
        ctx.lineTo(x[j], y[j]);
      }
    }
    ctx.stroke();
  }

  if (proximity > 0) {
    ctx.globalAlpha = 0.12 * proximity;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const dx = x[i] - pointerX;
      const dy = y[i] - pointerY;
      if (dx * dx + dy * dy >= radiusSq) continue;
      ctx.moveTo(pointerX, pointerY);
      ctx.lineTo(x[i], y[i]);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.5 * proximity;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(pointerX, pointerY, 2.4, 0, TAU);
    ctx.fill();
  }

  // Nodes: one path for the ink majority, one for the accent minority.
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    if (i % 7 === 0) continue;
    ctx.moveTo(x[i] + 1.1, y[i]);
    ctx.arc(x[i], y[i], 1.1, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  for (let i = 0; i < count; i += 7) {
    ctx.moveTo(x[i] + 1.4, y[i]);
    ctx.arc(x[i], y[i], 1.4, 0, TAU);
  }
  ctx.fill();
}

/** Slow drifting node network that runs behind the whole site. */
export function DotNetwork({className}: {className?: string}) {
  const stateRef = useRef<NetworkState | null>(null);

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

    if (fx.dt > 0) {
      for (let i = 0; i < state.count; i++) {
        state.x[i] = wrap(state.x[i] + state.vx[i] * fx.dt + EDGE_MARGIN, width + EDGE_MARGIN * 2) - EDGE_MARGIN;
        state.y[i] = wrap(state.y[i] + state.vy[i] * fx.dt + EDGE_MARGIN, height + EDGE_MARGIN * 2) - EDGE_MARGIN;
      }
    }

    ctx.clearRect(0, 0, width, height);
    paintNetwork(ctx, state, fx.palette, fx.pointer.x, fx.pointer.y, fx.pointer.proximity);
  }, []);

  return (
    <div className={`pointer-events-none fixed inset-0 z-0 ${className ?? ''}`}>
      <FxCanvas id="global-network" frame={frame} maxDpr={1.5} />
    </div>
  );
}
