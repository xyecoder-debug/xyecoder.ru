'use client';

import {motion} from 'framer-motion';
import {useMotion} from '@/hooks/use-motion';

export function FortuneToast({text, onClose}: {text: string; onClose: () => void}) {
  const {durationScale} = useMotion();
  return (
    <motion.button
      type="button"
      onClick={onClose}
      initial={{opacity: 0, y: 12, scale: 0.97}}
      animate={{opacity: 1, y: 0, scale: 1}}
      exit={{opacity: 0, y: 8, scale: 0.98}}
      transition={{duration: 0.22 * durationScale}}
      className="pointer-events-auto max-w-md cursor-pointer rounded-lg border border-brand-400/30 bg-black/95 px-4 py-3 text-left font-mono text-xs text-brand-300 shadow-lg shadow-brand-500/10"
    >
      <span className="block text-[10px] uppercase tracking-[0.2em] text-white/35">$ fortune</span>
      <span className="mt-1 block leading-relaxed text-white/80">{text}</span>
    </motion.button>
  );
}

export function AchievementToast({text}: {text: string}) {
  const {durationScale} = useMotion();
  return (
    <motion.div
      initial={{opacity: 0, y: 10, scale: 0.97}}
      animate={{opacity: 1, y: 0, scale: 1}}
      exit={{opacity: 0, y: 8, scale: 0.98}}
      transition={{duration: 0.2 * durationScale}}
      className="pointer-events-none flex items-center gap-2.5 rounded-lg border border-brand-400/40 bg-black/95 px-3.5 py-2 font-mono text-xs text-brand-300 shadow-lg shadow-brand-500/10"
    >
      <span
        aria-hidden
        className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-brand-400/30 bg-brand-500/10 text-[11px]"
      >
        ★
      </span>
      <span className="min-w-0 text-white/80">{text}</span>
    </motion.div>
  );
}
