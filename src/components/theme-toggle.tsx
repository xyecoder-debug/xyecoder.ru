'use client';

import {useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Moon, Sun} from 'lucide-react';
import {getTheme, toggleTheme, type Theme} from '@/lib/effects';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS} from '@/lib/motion';

const SPRING_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

// Minimal shape of the View Transitions entry point; guarded at runtime so the
// toggle works (with a plain color crossfade) where it is unsupported.
type ViewTransitionLike = {finished: Promise<void>};
type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

export function ThemeToggle() {
  const t = useTranslations('nav');
  const [theme, setTheme] = useState<Theme>('dark');
  const {durationScale, reduced} = useMotion();
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transitionBusy = useRef(false);

  useEffect(() => {
    setTheme(getTheme());
    function onChange(event: Event) {
      setTheme((event as CustomEvent<Theme>).detail);
    }
    window.addEventListener('xyecoder:theme', onChange);
    return () => {
      window.removeEventListener('xyecoder:theme', onChange);
      if (fadeTimer.current) clearTimeout(fadeTimer.current);
      // Never leave a half-finished crossfade class on the root.
      const root = document.documentElement;
      root.classList.remove('theme-fade', 'theme-switching');
      root.style.removeProperty('--theme-x');
      root.style.removeProperty('--theme-y');
      root.style.removeProperty('--theme-duration');
    };
  }, []);

  const isLight = theme === 'light';
  const transitionDuration = `${Math.round(MOTION_DURATIONS.fast * 1000 * durationScale)}ms`;

  // One paint-friendly crossfade: View Transitions reveal the new palette from
  // the toggle when available, otherwise a short global color transition does
  // the same job. Minimal motion switches instantly.
  function onToggle(event: React.MouseEvent<HTMLButtonElement>) {
    if (reduced) {
      toggleTheme();
      return;
    }
    const root = document.documentElement;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const duration = Math.round(MOTION_DURATIONS.slow * 1000 * durationScale);
    const startViewTransition = (document as ViewTransitionDocument).startViewTransition;

    if (typeof startViewTransition === 'function' && !transitionBusy.current) {
      root.style.setProperty('--theme-x', `${Math.round(x)}px`);
      root.style.setProperty('--theme-y', `${Math.round(y)}px`);
      root.style.setProperty('--theme-duration', `${duration}ms`);
      root.classList.add('theme-switching');
      transitionBusy.current = true;
      const cleanup = () => {
        transitionBusy.current = false;
        root.classList.remove('theme-switching');
        root.style.removeProperty('--theme-x');
        root.style.removeProperty('--theme-y');
        root.style.removeProperty('--theme-duration');
      };
      try {
        const transition = startViewTransition.call(document, () => toggleTheme());
        transition.finished.finally(cleanup);
        return;
      } catch {
        // A transition already in flight: drop back to the color crossfade.
        cleanup();
      }
    }

    // Fallback: crossfade colors for one short beat instead of hard-cutting.
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
    root.classList.add('theme-fade');
    toggleTheme();
    fadeTimer.current = setTimeout(() => {
      root.classList.remove('theme-fade');
      fadeTimer.current = null;
    }, duration + 40);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={t('toggleTheme')}
      title={t('toggleTheme')}
      onClick={onToggle}
      data-theme-toggle
      className="group relative flex h-7 w-[54px] shrink-0 cursor-pointer items-center rounded-full border border-hairline bg-surface-1 p-0.5 transition-[border-color,background-color,transform] duration-200 before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[''] hover:border-hairline-strong active:scale-[0.96]"
    >
      <span
        aria-hidden
        style={{transitionDuration, transitionTimingFunction: SPRING_EASE}}
        className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full border border-hairline bg-surface-3 shadow-[inset_0_1px_0_0_var(--edge-highlight)] transition-transform ${
          isLight ? 'translate-x-6' : 'translate-x-0'
        }`}
      />
      <span
        aria-hidden
        style={{transitionDuration, transitionTimingFunction: SPRING_EASE}}
        className={`relative z-10 flex h-6 w-6 items-center justify-center transition-[color,transform] ${
          isLight ? '-rotate-90 scale-75 text-ink-3' : 'rotate-0 scale-100 text-signal'
        }`}
      >
        <Moon size={12} />
      </span>
      <span
        aria-hidden
        style={{transitionDuration, transitionTimingFunction: SPRING_EASE}}
        className={`relative z-10 flex h-6 w-6 items-center justify-center transition-[color,transform] ${
          isLight ? 'rotate-0 scale-100 text-signal' : 'rotate-90 scale-75 text-ink-3'
        }`}
      >
        <Sun size={12} />
      </span>
    </button>
  );
}
