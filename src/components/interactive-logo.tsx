'use client';

import {Link} from '@/i18n/navigation';

const LABEL = 'xyecoder.ru';

export function InteractiveLogo() {
  return (
    <Link
      href="/"
      aria-label={LABEL}
      className="group relative inline-flex items-center gap-2 font-mono text-sm text-white/60 transition-colors duration-200 hover:text-white"
    >
      <span aria-hidden className="relative flex h-2 w-2">
        <span className="absolute inset-0 rounded-full bg-brand-400/60 motion-safe:animate-ping" />
        <span className="relative h-2 w-2 rounded-full bg-brand-400" />
      </span>
      <span className="relative inline-flex overflow-hidden pb-0.5 leading-5">
        {LABEL.split('').map((char, index) => (
          <span
            key={index}
            style={{transitionDelay: `${index * 28}ms`}}
            className="inline-block transition-transform duration-300 ease-out group-hover:-translate-y-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
          >
            {char}
          </span>
        ))}
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-brand-400/70 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none"
        />
      </span>
    </Link>
  );
}
