'use client';

import {useEffect, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {useMotion} from '@/hooks/use-motion';

const CREDIT_KEYS = [
  'creditLine1',
  'creditLine2',
  'creditLine3',
  'creditLine4',
  'creditLine5',
  'creditLine6',
  'creditLine7',
] as const;

const LOGO_TEXT = 'xyecoder.ru';
const SLICES = 6;

/** One-shot overlay timer. The callback is kept fresh so parent renders never reset it. */
function useAutoDone(delay: number, onDone: () => void) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
}

/* -------------------------------------------------------------------------- */
/* glitch: the logo tears into offset slices for a blink.                      */
/* -------------------------------------------------------------------------- */

type LogoRect = {top: number; left: number; width: number; height: number};

export function GlitchOverlay({onDone}: {onDone: () => void}) {
  const {reduced} = useMotion();
  const [rect, setRect] = useState<LogoRect | null>(null);
  const [frame, setFrame] = useState(0);
  const duration = reduced ? 340 : 760;

  useAutoDone(duration, onDone);

  useEffect(() => {
    const element = document.querySelector('[data-easter-logo]');
    if (!element) return;
    const box = element.getBoundingClientRect();
    setRect({top: box.top, left: box.left, width: box.width, height: box.height});
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setFrame((value) => value + 1), reduced ? 120 : 60);
    return () => window.clearInterval(timer);
  }, [reduced]);

  if (!rect) return null;

  return (
    <motion.div
      aria-hidden
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: reduced ? 0.05 : 0.08}}
      className="pointer-events-none fixed z-[95] overflow-hidden"
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        transform: `translateX(${frame % 2 === 0 ? 1 : -1}px)`,
      }}
    >
      {Array.from({length: SLICES}, (_, index) => {
        const top = (index / SLICES) * 100;
        const bottom = 100 - ((index + 1) / SLICES) * 100;
        const shift = (((frame * 37 + index * 61) % 15) - 7) * (index % 2 === 0 ? 1 : -1);
        return (
          <span
            key={index}
            className={`absolute inset-x-0 top-0 whitespace-nowrap font-mono text-[12px] leading-5 tracking-[-0.01em] ${
              index % 3 === 0 ? 'text-signal' : 'text-ink-1'
            }`}
            style={{clipPath: `inset(${top}% 0 ${bottom}% 0)`, transform: `translateX(${shift}px)`}}
          >
            {LOGO_TEXT}
          </span>
        );
      })}
      <span className="absolute left-0 h-px w-full bg-signal/70" style={{top: `${(frame * 23) % 100}%`}} />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* credits: the long scroll, or a compact card when motion is reduced.        */
/* -------------------------------------------------------------------------- */

export function CreditsOverlay({onDone}: {onDone: () => void}) {
  const t = useTranslations('easterEggs');
  const {reduced} = useMotion();

  useAutoDone(reduced ? 3200 : 12000, onDone);

  const lines = CREDIT_KEYS.map((key) => t(key));

  if (reduced) {
    return (
      <motion.div
        initial={{opacity: 0}}
        animate={{opacity: 1}}
        exit={{opacity: 0}}
        transition={{duration: 0.2}}
        className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-sm rounded-xl border border-white/10 bg-black/70 p-5 text-center backdrop-blur-sm">
          <p className="font-mono text-lg tracking-[0.2em] text-brand-300">{t('creditsTitle')}</p>
          <div className="mt-3 space-y-1 font-mono text-[11px] text-white/60">
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      aria-hidden
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: 0.3}}
      className="pointer-events-none fixed inset-0 z-[90] overflow-hidden bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        className="mx-auto w-full max-w-md px-6 text-center"
        initial={{y: '100vh'}}
        animate={{y: '-110vh'}}
        transition={{duration: 12, ease: 'linear'}}
      >
        <p className="font-mono text-2xl tracking-[0.3em] text-brand-300">{t('creditsTitle')}</p>
        <div className="mt-8 space-y-4 font-mono text-xs text-white/60">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="mt-10 text-[10px] uppercase tracking-[0.3em] text-white/30">esc</p>
      </motion.div>
    </motion.div>
  );
}
