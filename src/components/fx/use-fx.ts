'use client';

import {useEffect, useLayoutEffect, useRef, useState, type RefObject} from 'react';
import type {MotionSettings} from '@/lib/motion';
import {createFx, type FxFrameContext, type FxState} from './engine';

type FxHookOptions = {
  motion: MotionSettings;
  frame: (context: FxFrameContext) => void;
  maxDpr?: number;
  maxFps?: number;
  onPulse?: () => void;
  ambient?: boolean;
};

function parseFxState(value: string | undefined): FxState | null {
  return value === 'running' || value === 'paused' || value === 'static' || value === 'off' ? value : null;
}

/**
 * Bind an FX engine to a canvas ref.
 * The engine owns the `data-fx-state` attribute; the hook mirrors it into React
 * state (default `paused`) so the wrapper can render hydration-safe defaults.
 * `motion` comes from `useMotion()` in the calling component.
 */
export function useFxCanvas({
  motion,
  frame,
  maxDpr,
  maxFps,
  onPulse,
  ambient,
}: FxHookOptions): {
  ref: RefObject<HTMLCanvasElement | null>;
  state: FxState;
} {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<FxState>('paused');
  const frameRef = useRef(frame);
  const pulseRef = useRef(onPulse);

  useLayoutEffect(() => {
    frameRef.current = frame;
    pulseRef.current = onPulse;
  });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const observer = new MutationObserver(() => {
      const next = parseFxState(canvas.dataset.fxState);
      if (next) setState((previous) => (previous === next ? previous : next));
    });
    observer.observe(canvas, {attributes: true, attributeFilter: ['data-fx-state']});

    const controller = createFx(canvas, {
      motion,
      frame: (context) => frameRef.current(context),
      maxDpr,
      maxFps,
      onPulse: () => pulseRef.current?.(),
      ambient,
    });

    return () => {
      controller.destroy();
      observer.disconnect();
    };
  }, [motion, maxDpr, maxFps, ambient]);

  return {ref, state};
}
