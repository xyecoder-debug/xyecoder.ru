'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {motion, useScroll, useSpring, useTransform, type MotionValue} from 'framer-motion';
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

// The spine is derived from --node, so its x always equals the icon center:
// node center = var(--node) / 2, and the 1px line starts half a line to the left.
// Vertically it runs from this node's center to the next node's center
// (bottom: -node/2 crosses the row padding); the last row draws no segment,
// so the line never overshoots the final node.
const SPINE_STYLE = {
  insetInlineStart: 'calc(var(--node) / 2 - 0.5px)',
  top: 'calc(var(--node) / 2)',
  bottom: 'calc(var(--node) / -2)',
} as const;

export function Journey() {
  const t = useTranslations('journey');
  const listRef = useRef<HTMLOListElement>(null);
  const {reduced} = useMotion();
  const {scrollYProgress} = useScroll({
    target: listRef,
    offset: ['start 80%', 'end 55%'],
  });
  // One spring drives every segment; minimal motion keeps the line static instead.
  const fill = useSpring(
    scrollYProgress,
    reduced
      ? {stiffness: 420, damping: 44, restDelta: 0.001}
      : {stiffness: 140, damping: 30, restDelta: 0.001},
  );

  return (
    <section id="path" className="relative py-12 md:py-16">
      <div className="shell">
        <SectionHeading title={t('heading')} className="mb-6 md:mb-8" />

        <ol ref={listRef} className="relative max-w-3xl [--node:2.25rem] sm:[--node:2.5rem]">
          {journeyEntries.map((entry, i) => (
            <JourneyStep
              key={entry.key}
              entry={entry}
              index={i}
              total={journeyEntries.length}
              fill={fill}
              isLast={i === journeyEntries.length - 1}
            />
          ))}
        </ol>
      </div>
    </section>
  );
}

function JourneyStep({
  entry,
  index,
  total,
  fill,
  isLast,
}: {
  entry: JourneyEntry;
  index: number;
  total: number;
  fill: MotionValue<number>;
  isLast: boolean;
}) {
  const t = useTranslations('journey');
  const {durationScale, reduced} = useMotion();
  const Icon = icons[entry.icon ?? 'code'];
  const titleId = `journey-${entry.key}-title`;
  const segments = Math.max(1, total - 1);
  // Each segment fills in turn, weighted by the shared progress, so the front
  // moves continuously from the first node to the last.
  const segmentFill = useTransform(fill, (value) =>
    Math.min(1, Math.max(0, value * segments - index)),
  );
  const speed = reduced ? 'duration-150' : 'duration-300';

  return (
    <motion.li
      initial={reduced ? false : {opacity: 0, y: 12}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '0px 0px 60px 0px'}}
      transition={{
        duration: 0.35 * durationScale,
        delay: reduced ? 0 : index * 0.06 * durationScale,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={cn('group relative flex items-start gap-x-4 sm:gap-x-5', !isLast && 'pb-8 sm:pb-10')}
    >
      {!isLast && (
        <>
          <span aria-hidden className="absolute w-px bg-hairline" style={SPINE_STYLE} />
          <motion.span
            aria-hidden
            className="absolute w-px origin-top bg-signal/80"
            style={{...SPINE_STYLE, scaleY: reduced ? 1 : segmentFill}}
          />
        </>
      )}

      <span
        aria-hidden
        className={cn(
          'relative z-10 flex h-[var(--node)] w-[var(--node)] shrink-0 items-center justify-center rounded-[7px] border border-hairline bg-[var(--surface-solid)] text-signal/75',
          'shadow-[2px_2px_0_0_var(--hairline)] transition-[color,border-color,transform,box-shadow] ease-out',
          'group-hover:-translate-y-0.5 group-hover:border-signal/40 group-hover:text-signal group-hover:shadow-[2px_2px_0_0_var(--signal-soft)]',
          'group-focus-within:-translate-y-0.5 group-focus-within:border-signal/40 group-focus-within:text-signal group-focus-within:shadow-[2px_2px_0_0_var(--signal-soft)]',
          speed,
        )}
      >
        <Icon
          aria-hidden
          className={cn(
            'h-4 w-4 transition-transform ease-out group-hover:scale-110 group-focus-within:scale-110',
            speed,
          )}
          strokeWidth={1.75}
        />
      </span>

      <article
        tabIndex={0}
        aria-labelledby={titleId}
        className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-signal/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div className="flex max-w-xl items-baseline justify-between gap-4">
          <h3
            id={titleId}
            className="text-base font-medium leading-snug tracking-[-0.01em] text-ink-1 sm:text-lg"
          >
            {t(`${entry.key}Title`)}
          </h3>
          <span
            aria-hidden
            className={cn(
              'shrink-0 font-mono text-[10px] tabular-nums tracking-[0.12em] text-ink-3 transition-colors',
              'group-hover:text-signal/70 group-focus-within:text-signal/70',
              speed,
            )}
          >
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>
        <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-ink-2 sm:text-sm">
          {t(`${entry.key}Description`)}
        </p>
      </article>
    </motion.li>
  );
}
