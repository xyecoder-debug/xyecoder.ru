'use client';

import {useRef} from 'react';
import {Link} from '@/i18n/navigation';
import {runEasterEgg} from '@/components/easter-eggs/bus';
import {unlockAchievement} from '@/components/easter-eggs/achievements';

const LABEL = 'xyecoder.ru';
// Five quick clicks: the logo glitches and a secret badge drops. No lasting
// change to the logo itself - the glitch is a short-lived overlay in the host.
const CLICKS = 5;
const CLICK_WINDOW_MS = 2000;

export function InteractiveLogo() {
  const clicks = useRef<number[]>([]);

  function onClick() {
    const now = Date.now();
    const recent = clicks.current.filter((time) => now - time <= CLICK_WINDOW_MS);
    recent.push(now);
    clicks.current = recent;
    if (recent.length >= CLICKS) {
      clicks.current = [];
      runEasterEgg('glitch');
      unlockAchievement('logo');
    }
  }

  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label={LABEL}
      className="group relative inline-flex items-center gap-1.5 px-0.5 font-mono text-[12px] tracking-[-0.01em] text-ink-2 transition-colors duration-200 hover:text-ink-1"
    >
      <span aria-hidden className="relative flex h-1.5 w-1.5">
        <span className="absolute inset-0 rounded-full bg-signal/50 animate-ping" />
        <span className="relative h-1.5 w-1.5 rounded-full bg-signal shadow-[0_0_10px_var(--signal-glow)]" />
      </span>
      <span data-easter-logo className="relative inline-flex overflow-hidden pb-0.5 leading-5">
        {LABEL.split('').map((char, index) => (
          <span
            key={index}
            style={{transitionDelay: `${index * 28}ms`}}
            className="logo-lift inline-block transition-transform duration-300 ease-out group-hover:-translate-y-[3px]"
          >
            {char}
          </span>
        ))}
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-signal/70 transition-transform duration-300 ease-out group-hover:scale-x-100"
        />
      </span>
    </Link>
  );
}
