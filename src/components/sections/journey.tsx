'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {motion, useInView, useReducedMotion, useScroll, useSpring} from 'framer-motion';
import {Terminal, Code2, ShieldCheck, Network} from 'lucide-react';
import {journeyEntries, type JourneyEntry} from '@/config/journey';
import {SectionHeading} from '@/components/ui/section-heading';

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
  const reducedMotion = useReducedMotion();
  const {scrollYProgress} = useScroll({target: timelineRef, offset: ['start 55%', 'end 55%']});
  const fill = useSpring(scrollYProgress, {stiffness: 140, damping: 30, restDelta: 0.001});

  return (
    <section id="path" className="py-24 px-4">
      <div className="max-w-4xl mx-auto">
        <SectionHeading title={t('heading')} />

        <div ref={timelineRef} className="relative">
          <div aria-hidden className="absolute start-[17px] top-4 bottom-4 w-px bg-white/10" />
          <motion.div
            aria-hidden
            className="absolute start-[17px] top-4 bottom-4 w-px origin-top bg-gradient-to-b from-brand-400 via-brand-500 to-brand-500/40"
            style={{scaleY: reducedMotion ? 1 : fill}}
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
  const ref = useRef<HTMLDivElement>(null);
  const active = useInView(ref, {margin: '-45% 0px -45% 0px'});
  const Icon = icons[entry.icon ?? 'code'];

  return (
    <motion.div
      ref={ref}
      initial={{opacity: 0, x: -20}}
      whileInView={{opacity: 1, x: 0}}
      viewport={{once: true, margin: '0px 0px 80px 0px'}}
      transition={{duration: 0.4, delay: index * 0.1}}
      className="relative ps-12 pb-12 last:pb-0"
    >
      <div
        className={`absolute start-0 top-0 w-9 h-9 rounded-full border bg-neutral-950 flex items-center justify-center transition-all duration-300 motion-reduce:transition-none ${
          active
            ? 'border-brand-400 shadow-[0_0_0_4px_rgba(16,185,129,0.12),0_0_24px_rgba(16,185,129,0.35)] scale-110'
            : 'border-brand-500/30'
        }`}
      >
        <Icon className={`w-4 h-4 transition-colors ${active ? 'text-brand-300' : 'text-brand-400/70'}`} />
      </div>

      <h3 className={`text-xl font-semibold transition-colors ${active ? 'text-white' : 'text-white/80'}`}>
        {t(`${entry.key}Title`)}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-white/65">{t(`${entry.key}Description`)}</p>
    </motion.div>
  );
}
