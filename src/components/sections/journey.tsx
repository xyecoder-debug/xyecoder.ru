'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {motion, useInView, useScroll, useSpring} from 'framer-motion';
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
    <section id="path" className="py-14 md:py-20">
      <div className="shell">
        <SectionHeading title={t('heading')} />

        <div ref={timelineRef} className="relative max-w-3xl">
          <div aria-hidden className="absolute start-[15px] top-4 bottom-4 w-px bg-white/10" />
          <motion.div
            aria-hidden
            className="absolute start-[15px] top-4 bottom-4 w-px origin-top bg-gradient-to-b from-brand-400 via-brand-500 to-brand-500/40"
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
  const ref = useRef<HTMLDivElement>(null);
  const active = useInView(ref, {margin: '-45% 0px -45% 0px'});
  const Icon = icons[entry.icon ?? 'code'];

  return (
    <motion.div
      ref={ref}
      initial={{opacity: 0, x: -20}}
      whileInView={{opacity: 1, x: 0}}
      viewport={{once: true, margin: '0px 0px 80px 0px'}}
      transition={{duration: 0.4 * durationScale, delay: index * 0.1 * durationScale}}
      className="relative ps-12 pb-14 last:pb-0"
    >
      <div
        className={`journey-node absolute start-0 top-0 flex h-8 w-8 items-center justify-center border transition-all duration-300 ${
          active
            ? 'border-brand-400 bg-brand-400 shadow-[0_0_18px_rgba(16,185,129,0.28)]'
            : 'border-white/15 bg-black'
        }`}
      >
        <Icon className={`h-3.5 w-3.5 transition-colors ${active ? 'text-black' : 'text-brand-400/70'}`} />
      </div>

      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[10px] text-white/25">{String(index + 1).padStart(2, '0')}</span>
        <h3 className={`text-xl font-semibold tracking-tight transition-colors md:text-2xl ${active ? 'text-white' : 'text-white/75'}`}>
          {t(`${entry.key}Title`)}
        </h3>
      </div>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/55">{t(`${entry.key}Description`)}</p>
    </motion.div>
  );
}
