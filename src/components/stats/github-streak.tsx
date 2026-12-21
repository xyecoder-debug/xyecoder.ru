'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {Flame} from 'lucide-react';
import {useCountUp} from '@/hooks/use-count-up';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';
import {SlotNumber} from '@/components/ui/slot-number';
import {EmberShower, useEmberShower} from '@/components/ui/ember-shower';
import {useMotion} from '@/hooks/use-motion';

const STRIP_DAYS = 14;

function FlameIcon({intensity, onHover}: {intensity: number; onHover: (rect: DOMRect) => void}) {
  const iconRef = useRef<HTMLDivElement>(null);
  const {ambientScale} = useMotion();

  return (
    <div
      ref={iconRef}
      className="relative cursor-pointer"
      onMouseEnter={() => {
        if (iconRef.current) onHover(iconRef.current.getBoundingClientRect());
      }}
    >
      <motion.div
        animate={{y: [0, -1.5, 0], rotate: [-2, 2, -2]}}
        transition={{duration: 2.5 * ambientScale, repeat: Infinity, ease: 'easeInOut'}}
      >
        <Flame
          className="w-4 h-4 text-brand-400"
          style={{
            filter: `drop-shadow(0 0 ${3 + intensity * 7}px rgba(16,185,129,${0.35 + intensity * 0.45}))`,
          }}
        />
      </motion.div>
    </div>
  );
}

type GitHubStreakProps = {
  streak: number;
  contributions: number[][];
};

export function GitHubStreak({streak, contributions}: GitHubStreakProps) {
  const t = useTranslations('stats');
  const {durationScale} = useMotion();
  const {count, ref} = useCountUp(streak);
  const intensity = Math.min(streak / 30, 1);
  const {embers, trigger} = useEmberShower(12 + Math.round(intensity * 12));

  const recent = contributions.flat().slice(-STRIP_DAYS);
  const peak = Math.max(...recent, 1);

  return (
    <AnimatedReveal ref={ref} className="h-full">
      <StatCard compact className="overflow-visible">
        <EmberShower embers={embers} />

        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">{t('streakLabel')}</span>
          <FlameIcon intensity={intensity} onHover={trigger} />
        </div>

        <p className="numeral text-3xl font-bold leading-none text-brand-400">
          <SlotNumber value={String(count)} label={t('streakLabel')} />
        </p>
        <p className="mt-1 font-mono text-[11px] tracking-[0.04em] text-white/60">{t('streakDays', {count: streak})}</p>

        <div className="mt-auto pt-3">
          <motion.div
            initial={{clipPath: 'inset(100% 0 0 0)'}}
            whileInView={{clipPath: 'inset(0 0 0 0)'}}
            viewport={{once: true, margin: '0px 0px -10% 0px'}}
            transition={{duration: 0.7 * durationScale, ease: [0.16, 1, 0.3, 1]}}
          >
            <div className="flex items-end gap-1 h-10" dir="ltr">
              {recent.map((value, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-sm"
                  style={{
                    height: `${Math.max((value / peak) * 100, 4)}%`,
                    backgroundColor: value > 0 ? '#10B981' : 'rgba(128,128,128,0.22)',
                    opacity: value > 0 ? 0.35 + (value / peak) * 0.65 : 1,
                  }}
                />
              ))}
            </div>
          </motion.div>
        </div>

        <p className="mt-2.5 text-[12px] leading-relaxed text-white/45">
          {t('streakExplanation', {days: STRIP_DAYS})}
        </p>
      </StatCard>
    </AnimatedReveal>
  );
}
