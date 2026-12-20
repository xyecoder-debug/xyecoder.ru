'use client';

import {useCallback, useRef, type CSSProperties} from 'react';
import {DATA_STREAM_TOKENS, hexToken} from '@/lib/fx/glyphs';
import {mulberry32, wrap} from '@/lib/fx/math';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const SEED = 0x5f7ea3;
const FONT = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const ROW_GAP = 16;

const MASK_STYLE: CSSProperties = {
  opacity: 0.15,
  maskImage: 'linear-gradient(to bottom, transparent, black 18%, black 82%, transparent)',
  WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 18%, black 82%, transparent)',
};

type StreamState = {
  width: number;
  height: number;
  dpr: number;
  quality: string;
  rowCount: number;
  rowY: Float32Array;
  rowX: Float32Array;
  rowSpeed: Float32Array;
  rowAlpha: Float32Array;
  rowText: string[];
};

function buildRow(rng: () => number): string {
  const parts = 8 + Math.floor(rng() * 6);
  let text = '';
  for (let i = 0; i < parts; i++) {
    if (rng() < 0.45) text += hexToken(Math.floor(rng() * 1e6));
    else text += DATA_STREAM_TOKENS[Math.floor(rng() * DATA_STREAM_TOKENS.length)];
    text += '  ';
  }
  return text;
}

function buildState(width: number, height: number, dpr: number, quality: string): StreamState {
  const rowCount = Math.ceil(height / ROW_GAP) + 1;
  const rng = mulberry32(SEED);
  const state: StreamState = {
    width,
    height,
    dpr,
    quality,
    rowCount,
    rowY: new Float32Array(rowCount),
    rowX: new Float32Array(rowCount),
    rowSpeed: new Float32Array(rowCount),
    rowAlpha: new Float32Array(rowCount),
    rowText: [],
  };
  for (let i = 0; i < rowCount; i++) {
    state.rowY[i] = i * ROW_GAP;
    state.rowX[i] = rng() * 36 - 24;
    state.rowSpeed[i] = 6 + rng() * 14;
    state.rowAlpha[i] = 0.25 + rng() * 0.5;
    state.rowText.push(buildRow(rng));
  }
  return state;
}

/** Slow moving code and hex lines behind the terminal output. */
export function DataStream({className}: {className?: string}) {
  const stateRef = useRef<StreamState | null>(null);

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
    ctx.font = FONT;
    for (let i = 0; i < state.rowCount; i++) {
      if (fx.dt > 0) {
        state.rowY[i] = wrap(state.rowY[i] - state.rowSpeed[i] * fx.dt + ROW_GAP, height + ROW_GAP * 2) - ROW_GAP;
      }
      ctx.fillStyle = i % 5 === 0 ? fx.palette.accent : fx.palette.ink;
      ctx.globalAlpha = state.rowAlpha[i];
      ctx.fillText(state.rowText[i], state.rowX[i], state.rowY[i]);
    }
  }, []);

  return (
    <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className ?? ''}`}>
      <FxCanvas id="terminal-stream" frame={frame} style={MASK_STYLE} maxDpr={1.5} />
    </div>
  );
}
