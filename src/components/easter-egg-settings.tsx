'use client';

import {useCallback, useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {motion, AnimatePresence} from 'framer-motion';
import {Moon, ScanLine, Sparkles, Sun, X} from 'lucide-react';
import {getTheme, isCrtOn, toggleCrt, toggleTheme, type Theme} from '@/lib/effects';
import {setMotionMode, type MotionMode} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

const MOTION_OPTIONS: {value: MotionMode; label: 'motionFull' | 'motionMinimal' | 'motionSystem'}[] = [
  {value: 'full', label: 'motionFull'},
  {value: 'minimal', label: 'motionMinimal'},
  {value: 'system', label: 'motionSystem'},
];

function Toggle({checked}: {checked: boolean}) {
  return (
    <span
      aria-hidden
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 ${
        checked ? 'bg-brand-500' : 'bg-white/10'
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </span>
  );
}

export function EasterEggSettings() {
  const t = useTranslations('preferences');
  const {mode, durationScale} = useMotion();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>('dark');
  const [crt, setCrt] = useState(false);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    setTheme(getTheme());
    setCrt(isCrtOn());
  }, [open]);

  useEffect(() => {
    const onTheme = (event: Event) => setTheme((event as CustomEvent<Theme>).detail);
    const onCrt = (event: Event) => setCrt((event as CustomEvent<boolean>).detail);
    window.addEventListener('xyecoder:theme', onTheme);
    window.addEventListener('xyecoder:crt', onCrt);
    return () => {
      window.removeEventListener('xyecoder:theme', onTheme);
      window.removeEventListener('xyecoder:crt', onCrt);
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
      if (event.key === 'Escape') close();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const rows = [
    {
      key: 'theme',
      icon: theme === 'light' ? <Sun size={15} /> : <Moon size={15} />,
      checked: theme === 'light',
      onToggle: () => toggleTheme(),
    },
    {
      key: 'crt',
      icon: <ScanLine size={15} />,
      checked: crt,
      onToggle: () => toggleCrt(),
    },
  ] as const;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.2 * durationScale}}
            className="fixed inset-0 z-[99998] bg-black/60 backdrop-blur-sm"
            onClick={close}
          />
          <motion.div
            initial={{opacity: 0, scale: 0.95, y: 20}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.95, y: 20}}
            transition={{duration: 0.2 * durationScale, ease: [0.16, 1, 0.3, 1]}}
            className="pointer-events-none fixed inset-0 z-[99999] flex items-center justify-center p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('title')}
              className="pointer-events-auto w-full max-w-md overflow-hidden rounded-xl border border-white/10 bg-[#0c0c0c] shadow-2xl shadow-brand-500/5"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-5 py-3.5">
                <span className="text-sm font-medium text-white/70">{t('title')}</span>
                <button
                  type="button"
                  onClick={close}
                  aria-label={t('close')}
                  className="cursor-pointer text-white/30 transition-colors hover:text-white/60"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[60vh] space-y-1 overflow-y-auto p-4">
                {rows.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    role="switch"
                    aria-checked={row.checked}
                    onClick={row.onToggle}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="text-brand-400/80">{row.icon}</span>
                      <span className="min-w-0">
                        <span className="block text-sm text-white/70">{t(row.key)}</span>
                        <span className="mt-0.5 block text-xs text-white/30">{t(`${row.key}Description`)}</span>
                      </span>
                    </span>
                    <Toggle checked={row.checked} />
                  </button>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="text-brand-400/80">
                      <Sparkles size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm text-white/70">{t('motion')}</span>
                      <span className="mt-0.5 block text-xs text-white/30">{t('motionDescription')}</span>
                    </span>
                  </span>
                  <div role="radiogroup" aria-label={t('motion')} className="flex shrink-0 items-center gap-1">
                    {MOTION_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={mode === option.value}
                        onClick={() => setMotionMode(option.value)}
                        className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs transition-colors ${
                          mode === option.value
                            ? 'bg-brand-500/20 border-brand-400/40 text-brand-300'
                            : 'border-white/10 text-white/50 hover:text-white/80'
                        }`}
                      >
                        {t(option.label)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t border-white/[0.06] bg-white/[0.01] px-5 py-3">
                <p className="text-center font-mono text-[10px] text-white/15">
                  {t('hint')} <kbd className="rounded border border-white/10 px-1 py-0.5 text-[9px]">Ctrl ,</kbd>
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
