'use client';

import {useMemo} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';
import {useMotion} from '@/hooks/use-motion';

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

type Day = {date: string; count: number};

export function WeekdayActivity({days}: {days: Day[]}) {
  const t = useTranslations('stats');
  const locale = useLocale();
  const {durationScale} = useMotion();

  const {averages, peakDow, peakAvg} = useMemo(() => {
    const totals = Array.from({length: 7}, () => ({sum: 0, days: 0}));
    for (const day of days) {
      const dow = new Date(`${day.date}T00:00:00Z`).getUTCDay();
      totals[dow].sum += day.count;
      totals[dow].days += 1;
    }
    const values = totals.map((entry) => (entry.days > 0 ? entry.sum / entry.days : 0));
    let peak = 0;
    for (let i = 1; i < 7; i++) {
      if (values[i] > values[peak]) peak = i;
    }
    return {averages: values, peakDow: peak, peakAvg: values[peak]};
  }, [days]);

  const longNames = useMemo(
    () => Array.from({length: 7}, (_, i) =>
      new Intl.DateTimeFormat(locale, {weekday: 'long', timeZone: 'UTC'}).format(new Date(Date.UTC(2024, 0, 7 + i))),
    ),
    [locale],
  );
  const shortNames = useMemo(
    () => Array.from({length: 7}, (_, i) =>
      new Intl.DateTimeFormat(locale, {weekday: 'short', timeZone: 'UTC'}).format(new Date(Date.UTC(2024, 0, 7 + i))),
    ),
    [locale],
  );

  const peak = Math.max(...averages, 1);
  const numberFormat = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  const hasActivity = peakAvg > 0;

  return (
    <AnimatedReveal className="h-full">
      <StatCard compact>
        <span className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">{t('weekdayLabel')}</span>

        <p className="text-2xl font-bold text-brand-400 capitalize">
          {hasActivity ? longNames[peakDow] : '—'}
        </p>
        <p className="mt-1 text-xs text-white/60">
          {numberFormat.format(peakAvg)} {t('weekdayAvg', {count: peakAvg})}
        </p>

        <div className="mt-auto pt-3" dir="ltr">
          <motion.div
            initial={{clipPath: 'inset(100% 0 0 0)'}}
            whileInView={{clipPath: 'inset(0 0 0 0)'}}
            viewport={{once: true, margin: '0px 0px -10% 0px'}}
            transition={{duration: 0.7 * durationScale, ease: [0.16, 1, 0.3, 1]}}
          >
            <div className="flex items-end gap-1.5 h-10">
              {WEEK_ORDER.map((dow) => (
                <div
                  key={dow}
                  className="flex-1 rounded-t-sm"
                  style={{
                    height: `${Math.max((averages[dow] / peak) * 100, 8)}%`,
                    backgroundColor: dow === peakDow && hasActivity ? '#10B981' : 'rgba(128,128,128,0.22)',
                  }}
                />
              ))}
            </div>
          </motion.div>
          <div className="flex gap-1.5 mt-1.5">
            {WEEK_ORDER.map((dow) => (
              <span
                key={dow}
                className={`flex-1 text-center text-[12px] font-mono leading-none ${
                  dow === peakDow && hasActivity ? 'text-brand-400' : 'text-white/50'
                }`}
              >
                {shortNames[dow].slice(0, 1)}
              </span>
            ))}
          </div>
        </div>

        <p className="mt-2.5 text-[12px] leading-relaxed text-white/45">{t('weekdayExplanation')}</p>
      </StatCard>
    </AnimatedReveal>
  );
}
