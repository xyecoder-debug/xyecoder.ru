'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {motion, useScroll, useSpring} from 'framer-motion';
import {Terminal, Code2, ShieldCheck, Network} from 'lucide-react';
import {journeyEntries, type JourneyEntry} from '@/config/journey';
import {SectionHeading} from '@/components/ui/section-heading';
import {useMotion} from '@/hooks/use-motion';

const icons = {
  terminal: Terminal,
  code: Code2,
  shield: ShieldCheck,
  network: Network,
  rocket: Code2,
};

export function Journey() {
  const t = useTranslations('journey');
  const timelineRef = useRef<HTMLDivElement>(null);
  const {reduced} = useMotion();
  const {scrollYProgress} = useScroll({target: timelineRef, offset: ['start 55%', 'end 55%']});
  const fill = useSpring(
    scrollYProgress,
    reduced ? {stiffness: 400, damping: 40, restDelta: 0.001} : {stiffness: 140, damping: 30, restDelta: 0.001},
  );

  return (
    <section id="path" className="relative py-16 md:py-24">
      <div className="shell">
        <SectionHeading title={t('heading')} />

        <div ref={timelineRef} className="relative max-w-3xl">
          <div aria-hidden className="absolute start-5 top-2 bottom-2 w-px bg-hairline" />
          <motion.div
            aria-hidden
            className="absolute start-5 top-2 bottom-2 w-px origin-top bg-gradient-to-b from-signal via-signal/60 to-signal/10"
            style={{scaleY: fill}}
          />
          {journeyEntries.map((entry, i) => (
            <JourneyItem key={entry.key} entry={entry} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function JourneyItem({entry, index}: {entry: JourneyEntry; index: number}) {
  const t = useTranslations('journey');
  const {durationScale} = useMotion();
  const Icon = icons[entry.icon ?? 'code'];

  return (
    <motion.div
      initial={{opacity: 0, x: -20}}
      whileInView={{opacity: 1, x: 0}}
      viewport={{once: true, margin: '0px 0px 80px 0px'}}
      transition={{duration: 0.4 * durationScale, delay: index * 0.1 * durationScale}}
      className="group relative ps-14 pb-12 last:pb-0"
    >
      <div className="journey-node absolute start-0 top-0 flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-surface-1 text-signal/70 transition-colors duration-300 group-hover:border-hairline-strong group-hover:text-signal">
        <Icon className="h-4 w-4" />
      </div>

      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[10px] tabular-nums tracking-[0.2em] text-ink-3">
          {String(index + 1).padStart(2, '0')}
        </span>
        <h3 className="text-xl font-medium tracking-[-0.02em] text-ink-1 md:text-2xl">
          {t(`${entry.key}Title`)}
        </h3>
      </div>
      <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-ink-2">{t(`${entry.key}Description`)}</p>
    </motion.div>
  );
}
