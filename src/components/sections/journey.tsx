'use client';

import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {Terminal, Code2, ShieldCheck, Network} from 'lucide-react';
import {journeyEntries, type JourneyEntry} from '@/config/journey';
import {SectionHeading} from '@/components/ui/section-heading';
import {useMotion} from '@/hooks/use-motion';
import {cn} from '@/lib/utils';

const icons = {
  terminal: Terminal,
  code: Code2,
  shield: ShieldCheck,
  network: Network,
  rocket: Code2,
};

export function Journey() {
  const t = useTranslations('journey');

  return (
    <section id="path" className="relative py-8 md:py-10">
      <div className="shell">
        <SectionHeading title={t('heading')} className="mb-6 md:mb-8" />

        <ul className="grid max-w-3xl auto-rows-fr grid-cols-2 gap-3 sm:gap-4">
          {journeyEntries.map((entry, i) => (
            <JourneyTile key={entry.key} entry={entry} index={i} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function JourneyTile({entry, index}: {entry: JourneyEntry; index: number}) {
  const t = useTranslations('journey');
  const {durationScale, reduced} = useMotion();
  const Icon = icons[entry.icon ?? 'code'];
  const titleId = `journey-${entry.key}-title`;
  // CSS transitions are shortened - never removed - when motion is reduced.
  const speed = reduced ? 'duration-150' : 'duration-300';

  return (
    <motion.li
      initial={{opacity: 0, y: 10}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '0px 0px 60px 0px'}}
      transition={{duration: 0.35 * durationScale, delay: index * 0.06 * durationScale}}
      className="min-w-0"
    >
      <article
        tabIndex={0}
        aria-labelledby={titleId}
        className={cn(
          'group relative flex h-full flex-col rounded-xl border border-hairline bg-surface-1 p-3 outline-none sm:p-4',
          'transition-[border-color,background-color,box-shadow]',
          'hover:border-hairline-strong hover:bg-surface-2',
          'focus-visible:border-signal/50 focus-visible:ring-2 focus-visible:ring-signal/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          speed,
        )}
      >
        <span
          aria-hidden
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-[5px] border border-hairline bg-surface-2 text-signal/75',
            'shadow-[2px_2px_0_0_var(--hairline)] transition-[color,border-color,transform,box-shadow] ease-out',
            'group-hover:-translate-y-0.5 group-hover:border-signal/40 group-hover:text-signal group-hover:shadow-[2px_2px_0_0_var(--signal-soft)]',
            'group-focus-visible:-translate-y-0.5 group-focus-visible:border-signal/40 group-focus-visible:text-signal group-focus-visible:shadow-[2px_2px_0_0_var(--signal-soft)]',
            'sm:h-9 sm:w-9',
            speed,
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>

        <h3
          id={titleId}
          className="mt-3 text-[15px] font-medium leading-snug tracking-[-0.01em] text-ink-1 sm:text-base"
        >
          {t(`${entry.key}Title`)}
        </h3>
        <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-2 sm:text-sm">
          {t(`${entry.key}Description`)}
        </p>
      </article>
    </motion.li>
  );
}
