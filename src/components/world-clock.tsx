'use client';

import {useEffect, useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';

function formatTime(timezone: string, locale: string) {
  return new Date().toLocaleTimeString(locale, {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function offsetLabel(timezone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    timeZoneName: 'shortOffset',
  }).formatToParts(new Date());
  return parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
}

export function WorldClock() {
  const t = useTranslations('worldClock');
  const locale = useLocale();
  const [times, setTimes] = useState<{utc: string; local: string} | null>(null);
  const [visitor, setVisitor] = useState<{timezone: string; offset: string} | null>(null);

  useEffect(() => {
    const visitorTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

    const update = () => {
      setTimes({utc: formatTime('UTC', locale), local: formatTime(visitorTz, locale)});
      setVisitor({timezone: visitorTz, offset: offsetLabel(visitorTz)});
    };

    update();
    const interval = setInterval(update, 10_000);
    return () => clearInterval(interval);
  }, [locale]);

  const entry = (label: string, time: string, variant: 'default' | 'brand' = 'default', hint?: string) => (
    <div className="group relative flex flex-col items-center gap-1">
      <span className={`text-xs uppercase tracking-widest ${variant === 'brand' ? 'text-brand-400' : 'text-white/55'}`}>
        {label}
      </span>
      <span className={`tabular-nums ${variant === 'brand' ? 'text-brand-400/60' : ''}`}>{time}</span>
      {hint && (
        <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-white/10 px-2.5 py-1 text-[11px] italic text-brand-400 opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 sm:block">
          {hint}
        </span>
      )}
    </div>
  );

  return (
    <div className="flex items-center justify-center gap-10 text-xs font-mono text-white/45">
      {entry(t('utc'), times?.utc ?? '--:--')}
      {entry(t('you'), times?.local ?? '--:--', 'brand', visitor ? `${visitor.timezone} · ${visitor.offset}` : undefined)}
    </div>
  );
}
