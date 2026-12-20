'use client';

import type {CSSProperties} from 'react';
import {useMotion} from '@/hooks/use-motion';
import type {FxFrameContext} from './engine';
import {useFxCanvas} from './use-fx';

export type FxCanvasProps = {
  /** Effect id, exposed as `data-fx`. */
  id: string;
  /** Per-frame painter. Must be allocation-free and read only from the context. */
  frame: (context: FxFrameContext) => void;
  className?: string;
  /** Hard cap on device pixel ratio in addition to the motion quality cap. */
  maxDpr?: number;
  /** Hard cap on frames per second in addition to the quality cap. */
  maxFps?: number;
  /** Allow pointer events on the canvas itself (off by default: effects are atmosphere). */
  interactive?: boolean;
  /** Called when the effect is pulsed (bus, controller or a press near the canvas). */
  onPulse?: () => void;
  /** Whether this canvas belongs to the ambient layer (default true). */
  ambient?: boolean;
  style?: CSSProperties;
};

/**
 * Reusable canvas wrapper for FX effects.
 * Renders hydration-safe defaults (`data-fx-state="paused"`,
 * `data-fx-quality="high"`) on the server; the engine updates the attributes
 * from effects only.
 */
export function FxCanvas({
  id,
  frame,
  className,
  maxDpr,
  maxFps,
  interactive = false,
  onPulse,
  ambient,
  style,
}: FxCanvasProps) {
  const motion = useMotion();
  const {ref, state} = useFxCanvas({motion, frame, maxDpr, maxFps, onPulse, ambient});

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-fx={id}
      data-fx-state={state}
      data-fx-quality={motion.quality}
      style={style}
      className={`block h-full w-full ${interactive ? 'pointer-events-auto' : 'pointer-events-none'}${
        className ? ` ${className}` : ''
      }`}
    />
  );
}
