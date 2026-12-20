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
  up: {x: 0, y: 16, scale: 1},
  left: {x: -24, y: 0, scale: 1},
  right: {x: 24, y: 0, scale: 1},
  scale: {x: 0, y: 0, scale: 0.98},
};

export const AnimatedReveal = forwardRef<HTMLDivElement, AnimatedRevealProps>(
  function AnimatedReveal({delay, margin = '0px 0px 80px 0px', variant = 'up', className, children, ...props}, ref) {
    const offset = OFFSETS[variant];
    const {reduced, durationScale} = useMotion();
    const factor = reduced ? 0.5 : 1;

    return (
      <motion.div
        ref={ref}
        initial={{
          opacity: 0,
          x: offset.x * factor,
          y: offset.y * factor,
          scale: 1 - (1 - offset.scale) * factor,
        }}
        whileInView={{opacity: 1, x: 0, y: 0, scale: 1}}
        viewport={{once: true, margin}}
        transition={{
          duration: 0.5 * durationScale,
          ease: [0.16, 1, 0.3, 1],
          ...(delay != null && {delay: delay * durationScale}),
        }}
        className={cn('motion-pre-hidden', className)}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);
