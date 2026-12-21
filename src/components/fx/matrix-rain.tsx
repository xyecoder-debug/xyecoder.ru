'use client';

import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {glyphAt} from '@/lib/fx/glyphs';
import {mulberry32, wrap} from '@/lib/fx/math';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const SEED = 0x4d2a;
const FONT = '14px "Pixel Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const CELL = 16;
const FADE_RATE = 2.6;
const AUTO_CLOSE_MS = 20000;
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type RainState = {
  width: number;
  height: number;
  dpr: number;
  quality: string;
  columnWidth: number;
  columns: number;
  y: Float32Array;
  speed: Float32Array;
  lastCell: Int32Array;
  glyphSeed: Int32Array;
  rng: () => number;
};

function buildState(width: number, height: number, dpr: number, quality: string): RainState {
  const columnWidth = quality === 'high' ? 16 : quality === 'medium' ? 18 : 20;
  const columns = Math.max(1, Math.ceil(width / columnWidth));
  const rng = mulberry32(SEED);
  const state: RainState = {
    width,
    height,
    dpr,
    quality,
    columnWidth,
    columns,
    y: new Float32Array(columns),
    speed: new Float32Array(columns),
    lastCell: new Int32Array(columns),
    glyphSeed: new Int32Array(columns),
    rng,
  };
  for (let i = 0; i < columns; i++) {
    // Start anywhere from just above the viewport to the bottom edge so the
    // first painted frame is already a dense field instead of an empty screen.
    state.y[i] = -CELL * 8 + rng() * (height + CELL * 8);
    state.speed[i] = 40 + rng() * 140;
    state.lastCell[i] = Math.floor(state.y[i] / CELL);
    state.glyphSeed[i] = Math.floor(rng() * 0xffff);
  }
  return state;
}

function paintStaticField(ctx: CanvasRenderingContext2D, state: RainState, fx: FxFrameContext): void {
  ctx.font = FONT;
  ctx.textBaseline = 'top';
  for (let col = 0; col < state.columns; col++) {
    const x = col * state.columnWidth + 2;
    const head = wrap(col * 97, state.height);
    for (let trail = 0; trail < 10; trail++) {
      const y = wrap(head - trail * CELL, state.height);
      ctx.fillStyle = trail === 0 ? fx.palette.accent : fx.palette.ink;
      ctx.globalAlpha = 0.7 * (1 - trail / 10);
      ctx.fillText(glyphAt(col * 7 + trail * 13), x, y);
    }
  }
}

/**
 * Full-viewport digital rain overlay, portalled to `document.body`.
 * Closes via the visible control, Esc or a 20 s timeout; `onClose` fires once.
 * `label` is the accessible name (the terminal passes a localized one).
 */
export function MatrixRain({onClose, label = 'matrix'}: {onClose: () => void; label?: string}) {
  const [mounted, setMounted] = useState(false);
  const closedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const stateRef = useRef<RainState | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const close = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    const overlay = overlayRef.current;
    restoreFocusRef.current =
      overlay && overlay.contains(document.activeElement) ? previousFocusRef.current : null;
    onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const overlay = overlayRef.current;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== 'Tab' || !overlay) return;
      const focusables = overlay.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (!overlay.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    buttonRef.current?.focus({preventScroll: true});

    // Keep the rest of the document out of the tab order and the a11y tree.
    const inerted: HTMLElement[] = [];
    if (overlay) {
      for (const child of Array.from(document.body.children)) {
        if (child === overlay || !(child instanceof HTMLElement) || child.inert) continue;
        child.inert = true;
        inerted.push(child);
      }
    }

    window.addEventListener('keydown', onKeyDown, true);
    const timer = window.setTimeout(close, AUTO_CLOSE_MS);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.clearTimeout(timer);
      // Only release the scroll lock if nothing else changed it meanwhile.
      if (document.body.style.overflow === 'hidden') document.body.style.overflow = previousOverflow;
      for (const element of inerted) element.inert = false;
      restoreFocusRef.current?.focus({preventScroll: true});
    };
  }, [mounted, close]);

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
      ctx.clearRect(0, 0, width, height);
    }

    if (fx.reduced || fx.dt === 0) {
      ctx.clearRect(0, 0, width, height);
      paintStaticField(ctx, state, fx);
      return;
    }

    // Erase a slice of the previous frame so older glyphs fade into trails.
    // In destination-out mode only the alpha matters, the color is a stencil.
    const fade = 1 - Math.exp(-FADE_RATE * fx.dt);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';

    ctx.font = FONT;
    ctx.textBaseline = 'top';
    for (let col = 0; col < state.columns; col++) {
      state.y[col] += state.speed[col] * fx.dt;
      const cell = Math.floor(state.y[col] / CELL);
      if (cell !== state.lastCell[col]) {
        state.lastCell[col] = cell;
        const x = col * state.columnWidth + 2;

        ctx.fillStyle = fx.palette.ink;
        ctx.globalAlpha = 0.32;
        ctx.fillText(glyphAt(state.glyphSeed[col] + (cell - 1) * 7), x, (cell - 1) * CELL);

        ctx.fillStyle = fx.palette.accent;
        ctx.globalAlpha = 0.85;
        ctx.fillText(glyphAt(state.glyphSeed[col] + cell * 7), x, cell * CELL);
      }
      if (state.y[col] > height + CELL * 4) {
        state.y[col] = -CELL * (2 + state.rng() * 6);
        state.speed[col] = 40 + state.rng() * 140;
        state.lastCell[col] = Math.floor(state.y[col] / CELL);
        state.glyphSeed[col] = Math.floor(state.rng() * 0xffff);
      }
    }
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={close}
      className="fixed inset-0 z-[80] overflow-hidden bg-black/80 backdrop-blur-sm"
    >
      <FxCanvas id="matrix-rain" frame={frame} className="absolute inset-0 h-full w-full" maxDpr={2} ambient={false} />
      <button
        ref={buttonRef}
        type="button"
        onClick={close}
        className="absolute right-4 top-4 z-10 inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 font-mono text-[10px] uppercase tracking-[0.18em] text-white/70 transition-colors hover:border-white/30 hover:text-white"
      >
        esc
        <span aria-hidden="true">×</span>
      </button>
    </div>,
    document.body,
  );
}
