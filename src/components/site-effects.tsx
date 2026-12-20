'use client';

import {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {dispatchCat, isCrtOn, setCrt} from '@/lib/effects';
import {useMotion} from '@/hooks/use-motion';
import {fxBus} from '@/components/fx';

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];

export function SiteEffects() {
  const t = useTranslations('terminal');
  const {durationScale} = useMotion();
  const [toast, setToast] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let index = 0;

    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === KONAMI[index]) {
        index += 1;
        if (index === KONAMI.length) {
          index = 0;
          setCrt(!isCrtOn());
          dispatchCat('wake');
          setToast(true);
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => setToast(false), 3200);
        }
      } else {
        index = key === KONAMI[0] ? 1 : 0;
      }
    }

    window.addEventListener('keydown', onKeyDown);

    function onFx(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'pause') fxBus.setEnabled(false);
      else if (detail === 'resume') fxBus.setEnabled(true);
      else if (detail === 'pulse') fxBus.pulse();
    }

    window.addEventListener('xyecoder:fx', onFx);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('xyecoder:fx', onFx);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="crt-overlay" />
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-[99999] flex justify-center px-4"
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{opacity: 0, y: 12, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 12, scale: 0.96}}
              transition={{duration: 0.25 * durationScale}}
              className="rounded-lg border border-brand-400/30 bg-black/90 px-4 py-2 font-mono text-xs text-brand-300 shadow-lg shadow-brand-500/10"
            >
              {t('konami')}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
