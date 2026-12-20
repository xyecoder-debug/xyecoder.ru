'use client';

import {forwardRef} from 'react';
import {motion, type HTMLMotionProps} from 'framer-motion';
import {useMotion} from '@/hooks/use-motion';
import {cn} from '@/lib/utils';

type RevealVariant = 'up' | 'left' | 'right' | 'scale';

type AnimatedRevealProps = {
  delay?: number;
  margin?: string;
  variant?: RevealVariant;
} & HTMLMotionProps<'div'>;

const OFFSETS: Record<RevealVariant, {x: number; y: number; scale: number}> = {
  up: {x: 0, y: 12, scale: 1},
  left: {x: -20, y: 0, scale: 1},
  right: {x: 20, y: 0, scale: 1},
  scale: {x: 0, y: 0, scale: 0.985},
};

export const AnimatedReveal = forwardRef<HTMLDivElement, AnimatedRevealProps>(
  function AnimatedReveal({delay, margin = '0px 0px 160px 0px', variant = 'up', className, children, ...props}, ref) {
    const offset = OFFSETS[variant];
    const {reduced, durationScale} = useMotion();
    const factor = reduced ? 0.5 : 1;

    return (
      <motion.div
        ref={ref}
        // Framer's own initial styles replace the old always-on CSS pre-hide.
        // In minimal motion we skip them entirely so content is visible at once.
        initial={
          reduced
            ? false
            : {
                opacity: 0,
                x: offset.x * factor,
                y: offset.y * factor,
                scale: 1 - (1 - offset.scale) * factor,
              }
        }
        whileInView={{opacity: 1, x: 0, y: 0, scale: 1}}
        viewport={{once: true, margin}}
        transition={{
          duration: 0.35 * durationScale,
          ease: [0.16, 1, 0.3, 1],
          ...(delay != null && {delay: delay * durationScale}),
        }}
        className={cn('reveal-item', className)}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);
