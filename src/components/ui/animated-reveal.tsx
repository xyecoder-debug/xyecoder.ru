'use client';

import {forwardRef} from 'react';
import {motion, type HTMLMotionProps} from 'framer-motion';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS, MOTION_EASE, motionDuration, motionStagger} from '@/lib/motion';
import {cn} from '@/lib/utils';

type RevealVariant = 'up' | 'left' | 'right' | 'scale' | 'fade';

type AnimatedRevealProps = {
  delay?: number;
  /** Position inside a staggered group: adds a capped per-item delay. */
  index?: number;
  margin?: string;
  variant?: RevealVariant;
} & HTMLMotionProps<'div'>;

const OFFSETS: Record<RevealVariant, {x: number; y: number; scale: number}> = {
  up: {x: 0, y: 14, scale: 1},
  left: {x: -22, y: 0, scale: 1},
  right: {x: 22, y: 0, scale: 1},
  scale: {x: 0, y: 0, scale: 0.98},
  fade: {x: 0, y: 0, scale: 1},
};

export const AnimatedReveal = forwardRef<HTMLDivElement, AnimatedRevealProps>(
  function AnimatedReveal(
    {delay, index = 0, margin = '0px 0px 160px 0px', variant = 'up', className, children, ...props},
    ref,
  ) {
    const offset = OFFSETS[variant];
    const {reduced, durationScale} = useMotion();
    // Minimal motion keeps a short opacity fade (shortened, never removed)
    // but drops the travel and the scroll dependency, so nothing can stay
    // hidden behind a viewport that never intersects.
    const hidden = reduced
      ? {opacity: 0}
      : {opacity: 0, x: offset.x, y: offset.y, scale: offset.scale};
    const shown = {opacity: 1, x: 0, y: 0, scale: 1};
    // Group cascade: the explicit delay plus the item's capped stagger slot,
    // both scaled by the motion level.
    const totalDelay = Math.min((delay ?? 0) + motionStagger(index), 0.28);

    return (
      <motion.div
        ref={ref}
        initial={hidden}
        animate={reduced ? shown : undefined}
        whileInView={reduced ? undefined : shown}
        viewport={{once: true, margin}}
        transition={{
          duration: motionDuration(
            reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.base,
            durationScale,
          ),
          ease: MOTION_EASE,
          delay: reduced ? 0 : totalDelay * durationScale,
        }}
        className={cn('reveal-item', className)}
        {...props}
      >
        {children}
      </motion.div>
    );
  },
);
