'use client';

import {forwardRef} from 'react';
import {motion, type HTMLMotionProps} from 'framer-motion';
import {cn} from '@/lib/utils';

type AnimatedRevealProps = {
  delay?: number;
  margin?: string;
} & HTMLMotionProps<'div'>;

export const AnimatedReveal = forwardRef<HTMLDivElement, AnimatedRevealProps>(
  function AnimatedReveal({delay, margin = '0px 0px 80px 0px', className, children, ...props}, ref) {
    return (
      <motion.div
        ref={ref}
        initial={{opacity: 0, y: 12}}
        whileInView={{opacity: 1, y: 0}}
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
