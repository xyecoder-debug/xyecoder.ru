'use client';

import {useCallback, useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {motion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {useMotion} from '@/hooks/use-motion';

const CAT_ART = String.raw`      /\_/\
     ( o.o )  ?
      > ^ <
     /     \
    (       )`;

/**
 * The `rm -rf /` joke: a purely visual fake crash. Nothing is touched on disk -
 * the only side effects are this overlay and the terminal line added on close.
 * Any key, Esc or a pointer press dismisses it and returns focus.
 */
export function TerminalFailure({onClose}: {onClose: () => void}) {
  const t = useTranslations('terminal');
  const {reduced, durationScale} = useMotion();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const closed = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    closeRef.current();
  }, []);

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    buttonRef.current?.focus({preventScroll: true});
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    const onPointer = (event: PointerEvent) => {
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
      previousFocus.current?.focus({preventScroll: true});
    };
  }, [close]);

  return createPortal(
    <motion.div
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: (reduced ? 0.05 : 0.18) * durationScale}}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/85 p-4 font-mono backdrop-blur-sm"
      onPointerDown={close}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="terminal-crash-title"
        onPointerDown={(event) => event.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-xl border border-red-500/30 bg-[#0c0c0c] text-white shadow-2xl shadow-red-500/10"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 2px, rgba(255,255,255,0.5) 3px)',
          }}
        />
        <div className="relative flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
          <span className="h-2 w-2 rounded-full bg-red-500/70" />
          <span className="h-2 w-2 rounded-full bg-yellow-500/70" />
          <span className="h-2 w-2 rounded-full bg-green-500/70" />
          <span className="ml-2 text-[10px] uppercase tracking-[0.18em] text-white/40">tty1 · panic</span>
        </div>
        <div className="relative p-5">
          <motion.p
            id="terminal-crash-title"
            animate={reduced ? undefined : {x: [0, -2, 2, -1, 0], opacity: [1, 0.75, 1, 0.85, 1]}}
            transition={{duration: 0.45, repeat: Infinity, repeatDelay: 1.4}}
            className="text-base font-semibold tracking-[0.24em] text-red-400/90"
          >
            {t('crashTitle')}
          </motion.p>

          <pre aria-hidden className="mt-4 text-[11px] leading-tight text-brand-300/90">
            {CAT_ART}
          </pre>

          <div className="mt-4 space-y-1 text-[11px] leading-relaxed text-white/55">
            <p>
              <span className="text-red-400/80">[ 0.000000]</span> {t('crashLine1')}
            </p>
            <p>
              <span className="text-red-400/80">[ 0.001337]</span> {t('crashLine2')}
            </p>
            <p>
              <span className="text-brand-400/80">[ 0.004242]</span> {t('crashLine3')}
            </p>
          </div>

          <button
            ref={buttonRef}
            type="button"
            onClick={close}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 px-3 text-[10px] uppercase tracking-[0.16em] text-white/55 transition-colors hover:border-white/30 hover:text-white/85 focus-visible:ring-2 focus-visible:ring-brand-400/40"
          >
            {t('crashHint')} <span aria-hidden>esc</span>
          </button>
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}
