'use client';

import {Link} from '@/i18n/navigation';

const LABEL = 'xyecoder.ru';

export function InteractiveLogo() {
  return (
    <Link
      href="/"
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
