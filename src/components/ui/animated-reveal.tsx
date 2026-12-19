'use client';

import {forwardRef} from 'react';
import {motion, type HTMLMotionProps} from 'framer-motion';
import {useHydratedReducedMotion} from '@/hooks/use-hydrated-reduced-motion';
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
  scale: {x: 0, y: 0, scale: 0.97},
};

export const AnimatedReveal = forwardRef<HTMLDivElement, AnimatedRevealProps>(
  function AnimatedReveal({delay, margin = '0px 0px 80px 0px', variant = 'up', className, children, ...props}, ref) {
    const offset = OFFSETS[variant];
    const reducedMotion = useHydratedReducedMotion();

    if (reducedMotion) {
      return (
        <motion.div ref={ref} className={className} {...props}>
          {children}
        </motion.div>
      );
    }

    return (
      <motion.div
        ref={ref}
        initial={{opacity: 0, ...offset}}
        whileInView={{opacity: 1, x: 0, y: 0, scale: 1}}
        viewport={{once: true, margin}}
        transition={{duration: 0.3, ...(delay != null && {delay})}}
        className={cn('motion-pre-hidden', className)}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);
