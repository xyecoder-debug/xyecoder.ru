'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Moon, Sun} from 'lucide-react';
import {getTheme, toggleTheme, type Theme} from '@/lib/effects';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS} from '@/lib/motion';

const SPRING_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export function ThemeToggle() {
  const t = useTranslations('nav');
  const [theme, setTheme] = useState<Theme>('dark');
  const {durationScale} = useMotion();

  useEffect(() => {
    setTheme(getTheme());
    function onChange(event: Event) {
      setTheme((event as CustomEvent<Theme>).detail);
    }
    window.addEventListener('xyecoder:theme', onChange);
    return () => window.removeEventListener('xyecoder:theme', onChange);
  }, []);

  const isLight = theme === 'light';
  const transitionDuration = `${Math.round(MOTION_DURATIONS.fast * 1000 * durationScale)}ms`;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={t('toggleTheme')}
      title={t('toggleTheme')}
      onClick={() => toggleTheme()}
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
