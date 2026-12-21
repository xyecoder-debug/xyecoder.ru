'use client';

import {useState, useEffect, useRef} from 'react';
import {motion} from 'framer-motion';
import {siteConfig} from '@/config/site';
import {useMotion} from '@/hooks/use-motion';
import {PixelKitten} from '@/components/pixel-kitten';

const ASCII_GHOST = `
    .-""""-.
   /        \\
  |  O    O  |
  |  \\____/  |
  \\          /
   '-.____.-'
   /|      |\\
  (_|      |_)
`;

type Locale = 'ru' | 'en';

type Copy = {
  titleSuffix: string;
  kernelSuggestion: string;
  homeLabel: string;
  kittenLabel: string;
  kittenMeow: string;
};

// The root 404 renders outside the locale layout, so no next-intl here: this
// tiny map covers the primary copy and the URL prefix picks the language.
const COPY: Record<Locale, Copy> = {
  en: {
    titleSuffix: 'process exited with code 1',
    kernelSuggestion: '[  42.071] Kernel suggestion: have you tried the homepage?',
    homeLabel: 'cd ~',
    kittenLabel: 'Kitten: back home',
    kittenMeow: 'meow',
  },
  ru: {
    titleSuffix: 'процесс завершился с кодом 1',
    kernelSuggestion: '[  42.071] Подсказка ядра: а главную страницу не пробовали?',
    homeLabel: 'cd ~ # на главную',
    kittenLabel: 'Котёнок: на главную',
    kittenMeow: 'мяу',
  },
};

type Line = {
  type: 'cmd' | 'out' | 'err';
  text: string;
  copy?: keyof Copy;
};

const LINES: Line[] = [
  {type: 'cmd', text: `$ curl -I ${siteConfig.url}/???`},
  {type: 'out', text: 'HTTP/1.1 404 Not Found'},
  {type: 'out', text: 'X-Vibe-Check: failed'},
  {type: 'out', text: 'X-Page-Status: yeeted-into-the-void'},
  {type: 'out', text: ''},
  {type: 'cmd', text: '$ find / -name "this-page" -type f'},
  {type: 'err', text: 'find: the page you seek does not exist in this realm'},
  {type: 'out', text: ''},
  {type: 'cmd', text: '$ grep -r "meaning" /dev/null'},
  {type: 'err', text: '(no results — just like this page)'},
  {type: 'out', text: ''},
  {type: 'cmd', text: '$ dmesg | tail -3'},
  {type: 'out', text: '[  42.069] PAGE_FAULT: segment "cool-content" not mapped'},
  {type: 'out', text: '[  42.070] ENOENT: no such file or directory, open \'dreams\''},
  {type: 'out', text: '', copy: 'kernelSuggestion'},
];

type Props = {
  homeHref: string;
  /** Localized kitten strings; the root 404 falls back to the COPY map. */
  kitten?: {label: string; meow: string};
};

export function NotFoundTerminal({homeHref, kitten}: Props) {
  const {durationScale, ambientScale, reduced} = useMotion();
  const [visibleCount, setVisibleCount] = useState(0);
  const [showGhost, setShowGhost] = useState(false);
  const [pid, setPid] = useState<number | null>(null);
  const [locale, setLocale] = useState<Locale>('ru');
  // The reveal runs once; later mode changes retime only the next step, never
  // rewind lines that are already visible.
  const durationRef = useRef(durationScale);

  useEffect(() => {
    durationRef.current = durationScale;
  }, [durationScale]);

  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/en')) setLocale('en');
    else if (path.startsWith('/ru')) setLocale('ru');
  }, []);

  const copy = COPY[locale];

  useEffect(() => {
    setPid(Math.floor(Math.random() * 65535));
  }, []);

  useEffect(() => {
    let i = 0;
    let stepTimer: ReturnType<typeof setTimeout> | null = null;
    let ghostTimer: ReturnType<typeof setTimeout> | null = null;
    function step() {
      i++;
      setVisibleCount(i);
      if (i >= LINES.length) {
        ghostTimer = setTimeout(() => setShowGhost(true), 300 * durationRef.current);
        return;
      }
      stepTimer = setTimeout(step, 120 * durationRef.current);
    }
    stepTimer = setTimeout(step, 120 * durationRef.current);
    return () => {
      if (stepTimer) clearTimeout(stepTimer);
      if (ghostTimer) clearTimeout(ghostTimer);
    };
  }, []);

  return (
    <div className="relative z-10 min-h-screen text-white flex flex-col items-center justify-center px-4 py-16">
      <div className="relative w-full max-w-2xl">
        <PixelKitten
          href={homeHref}
          label={kitten?.label ?? copy.kittenLabel}
          meow={kitten?.meow ?? copy.kittenMeow}
          reduced={reduced}
        />
        <div className="rounded-lg border border-white/10 bg-black/60 backdrop-blur-sm overflow-hidden shadow-2xl shadow-red-500/5">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10 bg-white/5">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
            <div className="w-3 h-3 rounded-full bg-green-500/80" />
            <h1 className="ml-2 text-xs text-white/40 font-mono font-normal">
              404 — {copy.titleSuffix}
            </h1>
          </div>

          <div className="p-4 font-mono text-sm leading-relaxed">
            {LINES.slice(0, visibleCount).map((line, i) => {
              const text = line.copy ? copy[line.copy] : line.text;
              return (
                <motion.div
                  key={i}
                  initial={{opacity: 0, x: -5}}
                  animate={{opacity: 1, x: 0}}
                  transition={{duration: 0.15 * durationScale}}
                  className="mb-0.5"
                >
                  {line.type === 'cmd' && (
                    <span className="text-brand-400">{text}</span>
                  )}
                  {line.type === 'out' && (
                    <span className="text-white/60">{text}</span>
                  )}
                  {line.type === 'err' && (
                    <span className="text-red-400">{text}</span>
                  )}
                </motion.div>
              );
            })}

            {visibleCount < LINES.length && (
              <motion.span
                className="inline-block w-[7px] h-[14px] bg-brand-400"
                animate={{opacity: [1, 0, 1]}}
                transition={{duration: 1 * ambientScale, repeat: Infinity}}
              />
            )}

            {showGhost && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                transition={{duration: 0.5 * durationScale}}
              >
                <pre className="text-white/20 text-xs mt-4 text-center select-none">
                  {ASCII_GHOST}
                </pre>

                <div className="mt-4 pt-4 border-t border-white/5 text-center">
                  <p className="text-white/40 text-xs mb-4">
                    Error code: <span className="text-red-400">ENOPAGE</span>{' '}
                    | PID: {pid ?? '—'}{' '}
                    | Signal: <span className="text-yellow-400">SIGWHERE</span>
                  </p>
                  <a
                    href={homeHref}
                    className="inline-block px-6 py-2.5 text-sm font-mono border border-brand-500/30 text-brand-400 rounded hover:bg-brand-500/10 transition-colors"
                  >
                    {copy.homeLabel}
                  </a>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
