'use client';

/**
 * Shared canvas engine for every ambient FX effect: one rAF loop per canvas,
 * a single module-level pointer tracker, quality-aware frame caps and a small
 * bus (`fxBus`) that carries global on/off and pulse events.
 */

import type {MotionQuality, MotionSettings} from '@/lib/motion';
import {readFxPalette, type FxPalette} from './palette';

/** Handle returned by `createFx`. */
export type FxController = {
  /** Stop the loop and drop every observer, listener and shared subscription. */
  destroy(): void;
  /** Fire the effect's pulse callback once (used by `fxBus` and pointer presses). */
  pulse(): void;
};

/** Per-frame data handed to an effect. The object is reused between frames. */
export type FxFrameContext = {
  ctx: CanvasRenderingContext2D;
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  dpr: number;
  /** Seconds accumulated while the loop was running. */
  time: number;
  /** Seconds since the previous frame, clamped for stability. `0` means a single static frame: repaint deterministically and ignore the pointer. */
  dt: number;
  pointer: {x: number; y: number; inside: boolean; proximity: number};
  palette: FxPalette;
  quality: MotionQuality;
  detail: number;
  reduced: boolean;
};

/** Options accepted by `createFx`. */
export type FxOptions = {
  motion: MotionSettings;
  /** Paint one frame. Must not allocate; reuse the context object. */
  frame: (context: FxFrameContext) => void;
  /** Hard cap on device pixel ratio in addition to `motion.dprCap`. */
  maxDpr?: number;
  /** Hard cap on frames per second in addition to the quality cap. */
  maxFps?: number;
  /** Called when a pulse is requested (bus pulse, controller pulse or a press near the canvas). */
  onPulse?: () => void;
  /**
   * Whether this effect belongs to the ambient layer (default `true`).
   * Ambient effects stop when `fxBus` is disabled; non-ambient overlays such as
   * the matrix rain keep running.
   */
  ambient?: boolean;
};

/** Visual state exposed on `data-fx-state`. */
export type FxState = 'running' | 'paused' | 'static' | 'off';

const QUALITY_FPS: Record<MotionQuality, number> = {high: 60, medium: 45, low: 30};

/** Distance in CSS pixels over which an outside pointer still counts as near. */
const POINTER_PROXIMITY = 120;

/* ------------------------------------------------------------------------- */
/* Shared pointer tracker: one set of window listeners for all instances.     */
/* ------------------------------------------------------------------------- */

const pointer = {x: 0, y: 0, active: false};
const pressListeners = new Set<(x: number, y: number) => void>();
let pointerUsers = 0;

function onPointerMove(event: PointerEvent): void {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
}

function onPointerDown(event: PointerEvent): void {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  for (const listener of pressListeners) listener(event.clientX, event.clientY);
}

function onPointerUp(event: PointerEvent): void {
  // Touch contacts and pens end at lift-off; a mouse pointer stays where it is.
  if (event.pointerType === 'touch' || event.pointerType === 'pen') pointer.active = false;
}

function onPointerOut(event: PointerEvent): void {
  // Leaving the window clears the pointer; moves between elements keep it alive.
  if (event.relatedTarget === null) pointer.active = false;
}

function onWindowBlur(): void {
  pointer.active = false;
}

function acquirePointer(): void {
  if (typeof window === 'undefined') return;
  pointerUsers += 1;
  if (pointerUsers > 1) return;
  window.addEventListener('pointermove', onPointerMove, {passive: true});
  window.addEventListener('pointerdown', onPointerDown, {passive: true});
  window.addEventListener('pointerup', onPointerUp, {passive: true});
  window.addEventListener('pointercancel', onPointerUp, {passive: true});
  document.addEventListener('pointerout', onPointerOut, {passive: true});
  window.addEventListener('blur', onWindowBlur);
}

function releasePointer(): void {
  if (typeof window === 'undefined') return;
  pointerUsers = Math.max(0, pointerUsers - 1);
  if (pointerUsers > 0) return;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerdown', onPointerDown);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
  document.removeEventListener('pointerout', onPointerOut);
  window.removeEventListener('blur', onWindowBlur);
}

/* ------------------------------------------------------------------------- */
/* fxBus: global enable flag and pulse channel.                                */
/* ------------------------------------------------------------------------- */

const busListeners = new Set<() => void>();
let busPulseVersion = 0;

export const fxBus = {
  enabled: true,
  /** Turn ambient FX on or off; writes `html[data-fx-enabled]` and notifies controllers. */
  setEnabled(value: boolean): void {
    if (fxBus.enabled === value) return;
    fxBus.enabled = value;
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.fxEnabled = value ? 'on' : 'off';
    }
    for (const listener of busListeners) listener();
  },
  /** Request one burst from every subscribed effect. */
  pulse(): void {
    busPulseVersion += 1;
    for (const listener of busListeners) listener();
  },
  /** Subscribe to enable changes and pulses. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void {
    busListeners.add(listener);
    return () => {
      busListeners.delete(listener);
    };
  },
};

function syncFxEnabledAttribute(): void {
  if (typeof document === 'undefined') return;
  const dataset = document.documentElement.dataset;
  const initial = dataset.fxEnabled;
  if (initial === 'off') fxBus.enabled = false;
  else if (initial === 'on') fxBus.enabled = true;
  else dataset.fxEnabled = fxBus.enabled ? 'on' : 'off';
}

/**
 * Create an FX controller for `canvas`.
 * The loop runs only while the canvas is visible (IntersectionObserver, 100px
 * margin) and the tab is visible; reduced motion draws exactly one static
 * frame instead. Returns a no-op controller when 2D context is unavailable.
 */
export function createFx(canvas: HTMLCanvasElement, options: FxOptions): FxController {
  const context = canvas.getContext('2d');
  if (!context) {
    return {
      destroy() {},
      pulse() {
        options.onPulse?.();
      },
    };
  }
  const ctx: CanvasRenderingContext2D = context;

  const motion = options.motion;
  const ambient = options.ambient ?? true;
  const frameContext: FxFrameContext = {
    ctx,
    width: 1,
    height: 1,
    dpr: 1,
    time: 0,
    dt: 0,
    pointer: {x: 0, y: 0, inside: false, proximity: 0},
    palette: readFxPalette(),
    quality: motion.quality,
    detail: motion.detailScale,
    reduced: motion.reduced,
  };

  let rectLeft = 0;
  let rectTop = 0;
  let rectWidth = 1;
  let rectHeight = 1;
  let rectDirty = true;
  let dpr = 1;
  let clock = 0;
  let lastTick = 0;
  let lastDraw = 0;
  let throttle = 0;
  let rafId = 0;
  let onscreen = false;
  let documentVisible = !document.hidden;
  let state: FxState | null = null;
  let destroyed = false;
  let lastBusEnabled = fxBus.enabled;
  let lastPulse = busPulseVersion;
  let resolutionQuery: MediaQueryList | null = null;

  const fpsCap = Math.max(1, Math.min(QUALITY_FPS[motion.quality], options.maxFps ?? Infinity));
  const minFrame = 1000 / fpsCap;

  function readRect(): void {
    const rect = canvas.getBoundingClientRect();
    rectLeft = rect.left;
    rectTop = rect.top;
    rectWidth = Math.max(1, rect.width);
    rectHeight = Math.max(1, rect.height);
    rectDirty = false;
  }

  function resize(): void {
    if (destroyed) return;
    readRect();
    const nextDpr = Math.min(window.devicePixelRatio || 1, motion.dprCap, options.maxDpr ?? Infinity);
    const cssChanged = frameContext.width !== rectWidth || frameContext.height !== rectHeight;
    frameContext.width = rectWidth;
    frameContext.height = rectHeight;
    const backingWidth = Math.max(1, Math.round(rectWidth * nextDpr));
    const backingHeight = Math.max(1, Math.round(rectHeight * nextDpr));
    const backingChanged =
      backingWidth !== canvas.width || backingHeight !== canvas.height || nextDpr !== dpr;
    if (!backingChanged) {
      // Sub-pixel size changes still need a fresh static frame.
      if (cssChanged && state === 'static') drawStatic();
      return;
    }
    dpr = nextDpr;
    canvas.width = backingWidth;
    canvas.height = backingHeight;
    frameContext.dpr = dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state === 'static') drawStatic();
  }

  function updatePointer(): void {
    if (rectDirty) readRect();
    const local = frameContext.pointer;
    if (!pointer.active) {
      local.x = -1e4;
      local.y = -1e4;
      local.inside = false;
      local.proximity = 0;
      return;
    }
    const x = pointer.x - rectLeft;
    const y = pointer.y - rectTop;
    local.x = x;
    local.y = y;
    local.inside = x >= 0 && y >= 0 && x <= rectWidth && y <= rectHeight;
    const dx = Math.max(rectLeft - pointer.x, 0, pointer.x - (rectLeft + rectWidth));
    const dy = Math.max(rectTop - pointer.y, 0, pointer.y - (rectTop + rectHeight));
    const distance = Math.sqrt(dx * dx + dy * dy);
    local.proximity = distance >= POINTER_PROXIMITY ? 0 : 1 - distance / POINTER_PROXIMITY;
  }

  function drawStatic(): void {
    if (destroyed) return;
    updatePointer();
    frameContext.dt = 0;
    frameContext.time = 0;
    options.frame(frameContext);
  }

  function tick(now: number): void {
    rafId = requestAnimationFrame(tick);
    if (lastTick === 0) {
      lastTick = now;
      lastDraw = now;
      return;
    }
    throttle += now - lastTick;
    lastTick = now;
    // Carry the remainder so the average rate matches the cap exactly, while
    // `dt` stays the real time since the previous painted frame.
    if (throttle < minFrame - 1) return;
    throttle = Math.min(throttle - minFrame, minFrame);
    const dt = Math.min((now - lastDraw) / 1000, 0.064);
    lastDraw = now;
    clock += dt;
    frameContext.dt = dt;
    frameContext.time = clock;
    updatePointer();
    options.frame(frameContext);
  }

  function startLoop(): void {
    if (rafId !== 0 || destroyed) return;
    lastTick = 0;
    lastDraw = 0;
    throttle = 0;
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop(): void {
    if (rafId === 0) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function resolveState(): FxState {
    // Ambient effects obey the global switch; overlay effects (matrix) do not.
    if (ambient && !fxBus.enabled) return 'off';
    if (!onscreen || !documentVisible) return 'paused';
    if (motion.reduced) return 'static';
    return 'running';
  }

  function syncState(): void {
    if (destroyed) return;
    const next = resolveState();
    if (next === state) return;
    state = next;
    canvas.dataset.fxState = next;
    if (next === 'running') {
      startLoop();
    } else {
      stopLoop();
      if (next === 'static') drawStatic();
    }
  }

  function onPress(clientX: number, clientY: number): void {
    if (!fxBus.enabled) return;
    const rect = canvas.getBoundingClientRect();
    const margin = 24;
    if (
      clientX < rect.left - margin ||
      clientX > rect.left + rect.width + margin ||
      clientY < rect.top - margin ||
      clientY > rect.top + rect.height + margin
    ) {
      return;
    }
    options.onPulse?.();
  }

  function onScroll(): void {
    rectDirty = true;
  }

  function onWindowResize(): void {
    // Re-reads both the rect and the device pixel ratio (zoom / monitor moves).
    resize();
  }

  function onResolutionChange(): void {
    resize();
    watchResolution();
  }

  function watchResolution(): void {
    if (typeof window.matchMedia !== 'function') return;
    resolutionQuery?.removeEventListener('change', onResolutionChange);
    resolutionQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolutionQuery.addEventListener('change', onResolutionChange);
  }

  function onVisibilityChange(): void {
    documentVisible = !document.hidden;
    syncState();
  }

  syncFxEnabledAttribute();
  resize();
  acquirePointer();
  pressListeners.add(onPress);

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvas);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      onscreen = entries[0]?.isIntersecting ?? false;
      syncState();
    },
    {threshold: 0, rootMargin: '100px'},
  );
  intersectionObserver.observe(canvas);

  const paletteObserver = new MutationObserver(() => {
    Object.assign(frameContext.palette, readFxPalette());
    if (state === 'static') drawStatic();
  });
  paletteObserver.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('scroll', onScroll, {passive: true});
  window.addEventListener('resize', onWindowResize, {passive: true});
  watchResolution();

  const unsubscribe = fxBus.subscribe(() => {
    if (fxBus.enabled !== lastBusEnabled) {
      lastBusEnabled = fxBus.enabled;
      syncState();
    }
    if (busPulseVersion !== lastPulse) {
      lastPulse = busPulseVersion;
      if (fxBus.enabled || !ambient) options.onPulse?.();
    }
  });

  canvas.dataset.fxQuality = motion.quality;
  syncState();

  return {
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      paletteObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onWindowResize);
      resolutionQuery?.removeEventListener('change', onResolutionChange);
      pressListeners.delete(onPress);
      unsubscribe();
      releasePointer();
    },
    pulse(): void {
      if (!destroyed) options.onPulse?.();
    },
  };
}
