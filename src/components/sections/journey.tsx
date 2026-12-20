'use client';

import {useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import {Terminal, Code2, ShieldCheck, Network} from 'lucide-react';
import {journeyEntries, type JourneyEntry} from '@/config/journey';
import {SectionHeading} from '@/components/ui/section-heading';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_EASE} from '@/lib/motion';
import {cn} from '@/lib/utils';

const icons = {
  terminal: Terminal,
  code: Code2,
  shield: ShieldCheck,
  network: Network,
  rocket: Code2,
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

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

// Ruler ticks on the empty spine, centered on the line: a 5px wide strip of
// 1px marks every 10px reads as a scale without adding nodes.
const TICK_STYLE = {
  ...SPINE_STYLE,
  insetInlineStart: 'calc(var(--node) / 2)',
  width: '5px',
  transform: 'translateX(-50%)',
  backgroundImage:
    'repeating-linear-gradient(to bottom, var(--hairline-strong) 0 1px, transparent 1px 10px)',
  opacity: 0.45,
} as const;

export function Journey() {
  const t = useTranslations('journey');
  const listRef = useRef<HTMLOListElement>(null);
  const {reduced} = useMotion();
  const {scrollYProgress} = useScroll({
    target: listRef,
    offset: ['start 78%', 'end 45%'],
  });
  // One spring drives every segment; minimal motion keeps the line static instead.
  const fill = useSpring(
    scrollYProgress,
    reduced
      ? {stiffness: 420, damping: 44, restDelta: 0.001}
      : {stiffness: 150, damping: 32, restDelta: 0.001},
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

  // Progress is shared by every row: the segment after this node fills over
  // `[index, index + 1]` of the list, the segment before it over the previous
  // slice. The first node counts as already reached.
  const segmentFill = useTransform(fill, (value) =>
    isLast ? 1 : clamp01(value * segments - index),
  );
  const beforeFill = useTransform(fill, (value) =>
    index === 0 ? 1 : clamp01(value * segments - (index - 1)),
  );

  // The head rides the fill front. `top` is a percentage of the spine wrapper
  // (which spans exactly this segment), so it stays glued to the front; it only
  // ever animates this 3px absolutely-positioned leaf, never in-flow content.
  const headTop = useTransform(segmentFill, (value) => `${(clamp01(value) * 100).toFixed(2)}%`);
  const headOpacity = useTransform(segmentFill, (value) => (value > 0.02 && value < 0.985 ? 1 : 0));
  // Icon and copy settle as the front arrives: opacity-only minimum keeps the
  // text readable even before the line reaches it (nothing ever disappears).
  const iconLight = useTransform(beforeFill, [0.35, 1], [0, 1]);
  const textProgress = useTransform(beforeFill, [0.45, 1], [0, 1]);
  const textOpacity = useTransform(textProgress, (value) => 0.7 + 0.3 * value);
  const textY = useTransform(textProgress, (value) => 6 * (1 - value));

  // Discrete "lit" state flips once per node so the border/shadow transition
  // runs in CSS instead of repainting every frame. The first node starts lit
  // (its iconLight is constant, so no change event would ever arrive).
  const [lit, setLit] = useState(index === 0);
  useMotionValueEvent(iconLight, 'change', (value) => {
    setLit(value > 0.92);
  });

  const speed = reduced ? 'duration-150' : 'duration-500';
  const isLit = reduced || lit;

  return (
    <motion.li
      initial={reduced ? false : {opacity: 0, y: 12}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '0px 0px 60px 0px'}}
      transition={{
        duration: 0.35 * durationScale,
        delay: reduced ? 0 : index * 0.06 * durationScale,
        ease: MOTION_EASE,
      }}
      className={cn('group relative flex items-start gap-x-4 sm:gap-x-5', !isLast && 'pb-8 sm:pb-10')}
      data-journey-step={index}
    >
      {!isLast && (
        <>
          <span aria-hidden className="absolute w-px bg-hairline" style={SPINE_STYLE} />
          <span aria-hidden className="absolute" style={TICK_STYLE} />
          <span aria-hidden className="absolute w-px" style={SPINE_STYLE}>
            <motion.span
              className="absolute inset-0 origin-top bg-gradient-to-b from-signal/35 to-signal/80"
              style={{scaleY: reduced ? 1 : segmentFill}}
              data-journey-fill
            />
            {!reduced && (
              <motion.span
                aria-hidden
                className="absolute -left-[1px] h-[3px] w-[3px] bg-signal shadow-[0_0_7px_var(--signal)]"
                style={{top: headTop, opacity: headOpacity}}
                data-journey-head
              />
            )}
          </span>
        </>
      )}

      <span
        aria-hidden
        className={cn(
          'relative z-10 flex h-[var(--node)] w-[var(--node)] shrink-0 items-center justify-center overflow-hidden rounded-[7px] border bg-[var(--surface-solid)]',
          'shadow-[2px_2px_0_0_var(--hairline)] transition-[color,border-color,transform,box-shadow] ease-out active:scale-95',
          'group-hover:-translate-y-0.5 group-focus-within:-translate-y-0.5',
          isLit
            ? 'border-signal/45 text-signal shadow-[2px_2px_0_0_var(--signal-soft)]'
            : 'border-hairline text-signal/75',
          'group-hover:border-signal/45 group-hover:text-signal group-focus-within:border-signal/45 group-focus-within:text-signal',
          speed,
        )}
        data-journey-node
        data-lit={isLit ? '' : undefined}
      >
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-signal/10"
          style={{opacity: reduced ? 0 : iconLight}}
          data-journey-glow
        />
        <Icon
          aria-hidden
          className={cn(
            'relative h-4 w-4 transition-transform ease-out group-hover:scale-110 group-focus-within:scale-110',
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
        <motion.div
          className="max-w-xl md:max-w-none"
          style={reduced ? undefined : {opacity: textOpacity, y: textY}}
          data-journey-text
        >
          <div className="flex items-baseline gap-3">
            <h3
              id={titleId}
              className="text-base font-medium leading-snug tracking-[-0.01em] text-ink-1 sm:text-lg"
            >
              {t(`${entry.key}Title`)}
            </h3>
            <span
              aria-hidden
              className="hidden h-px flex-1 self-center border-b border-dotted border-hairline-strong/70 md:block"
            />
            <span
              aria-hidden
              className={cn(
                'shrink-0 font-mono text-[10px] tabular-nums tracking-[0.12em] transition-colors',
                isLit ? 'text-signal/70' : 'text-ink-3',
                speed,
              )}
            >
              {String(index + 1).padStart(2, '0')}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-2 sm:text-sm">
            {t(`${entry.key}Description`)}
          </p>
        </motion.div>
      </article>
    </motion.li>
  );
}
