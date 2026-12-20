'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Moon, Sun} from 'lucide-react';
import {getTheme, toggleTheme, type Theme} from '@/lib/effects';
import {useMotion} from '@/hooks/use-motion';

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

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={t('toggleTheme')}
      title={t('toggleTheme')}
      onClick={() => toggleTheme()}
      className="relative flex h-7 w-[54px] shrink-0 cursor-pointer items-center rounded-full border border-hairline bg-surface-1 p-0.5 transition-colors hover:border-hairline-strong"
    >
      <span
        aria-hidden
        style={{transitionDuration: `${300 * durationScale}ms`}}
        className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full border border-hairline bg-surface-3 shadow-[inset_0_1px_0_0_var(--edge-highlight)] transition-transform ${
          isLight ? 'translate-x-6' : 'translate-x-0'
        }`}
      />
      <span
        aria-hidden
        style={{transitionDuration: `${300 * durationScale}ms`}}
        className={`relative z-10 flex h-6 w-6 items-center justify-center transition-colors ${
          isLight ? 'text-ink-3' : 'text-signal'
        }`}
      >
        <Moon size={12} />
      </span>
      <span
        aria-hidden
        style={{transitionDuration: `${300 * durationScale}ms`}}
        className={`relative z-10 flex h-6 w-6 items-center justify-center transition-colors ${
          isLight ? 'text-signal' : 'text-ink-3'
        }`}
      >
        <Sun size={12} />
      </span>
    </button>
  );
}
