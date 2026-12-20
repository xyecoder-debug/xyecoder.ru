'use client';

import type {ReactNode} from 'react';
import {motion, AnimatePresence} from 'framer-motion';
import {useMotion} from '@/hooks/use-motion';

type ChartTooltipProps = {
  children: ReactNode;
  x: number;
  y: number;
  visible: boolean;
};

export function ChartTooltip({children, x, y, visible}: ChartTooltipProps) {
  const {durationScale} = useMotion();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{opacity: 0, y: 2}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0}}
          transition={{duration: 0.15 * durationScale}}
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-hairline-strong bg-[var(--surface-solid)] px-2.5 py-1.5 text-xs text-ink-1 shadow-[var(--shadow-float)]"
          style={{left: x, top: y - 6}}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
