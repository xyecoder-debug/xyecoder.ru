'use client';

import {useCallback, useRef} from 'react';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const GRID_STEP = 28;
const MAJOR_EVERY = 4;

type ScopeState = {
  width: number;
  height: number;
  dpr: number;
  quality: string;
  time: number;
};

function buildState(width: number, height: number, dpr: number, quality: string): ScopeState {
  return {width, height, dpr, quality, time: 0};
}

/** Technical oscilloscope: grid plus three drifting composite signal waves. */
export function Oscilloscope({className}: {className?: string}) {
  const stateRef = useRef<ScopeState | null>(null);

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
    if (fx.dt > 0) state.time += fx.dt;
    const time = state.time;

    ctx.strokeStyle = fx.palette.grid;
    ctx.lineWidth = 1;

    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    for (let x = 0; x <= width; x += GRID_STEP) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += GRID_STEP) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    for (let x = 0; x <= width; x += GRID_STEP * MAJOR_EVERY) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += GRID_STEP * MAJOR_EVERY) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    const sampleStep = fx.quality === 'high' ? 3 : fx.quality === 'medium' ? 4 : 5;
    for (let wave = 0; wave < 3; wave++) {
      const center = height * (0.44 + wave * 0.07);
      const amplitude = height * (0.085 - wave * 0.018);
      const base = 4.5 + wave * 1.7;
      const speed = 0.55 + wave * 0.21;
      const phase = wave * 1.7;
      const envelope = 0.72 + 0.28 * Math.sin(time * 0.35 + wave * 2);
      ctx.strokeStyle = wave === 0 ? fx.palette.accent : fx.palette.ink;
      ctx.globalAlpha = wave === 0 ? 0.08 : 0.06 - wave * 0.01;
      ctx.lineWidth = wave === 0 ? 1.2 : 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += sampleStep) {
        const u = x / width;
        const y =
          center +
          Math.sin(u * base + time * speed + phase) * amplitude * envelope +
          Math.sin(u * base * 2.6 - time * speed * 1.7 + phase * 1.4) * amplitude * 0.38 +
          Math.sin(u * base * 0.45 + time * 0.23 + phase * 0.6) * amplitude * 0.22;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = fx.palette.accent;
    ctx.globalAlpha = 0.1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
  }, []);

  return (
    <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className ?? ''}`}>
      <FxCanvas id="stats-scope" frame={frame} maxDpr={1.5} />
    </div>
  );
}
