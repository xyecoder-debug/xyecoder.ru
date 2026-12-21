'use client';

import {motion} from 'framer-motion';
import {cn} from '@/lib/utils';
import {TextReveal} from '@/components/ui/text-reveal';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS, MOTION_EASE, motionDuration} from '@/lib/motion';

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  className?: string;
};

// Title and subtitle cascade as one group (TextReveal index slots), the
// hairline rule fills left to right when the heading enters, and a 5px signal
// square lands at the start of the rule once it is drawn.
export function SectionHeading({title, subtitle, className}: SectionHeadingProps) {
  const {durationScale, reduced} = useMotion();
  const ruleDuration = motionDuration(
    reduced ? MOTION_DURATIONS.fast : MOTION_DURATIONS.slow,
    durationScale,
  );

  return (
    <div className={cn('mb-8 md:mb-10', className)}>
      <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-4">
        <TextReveal as="h2" text={title} className="display text-[clamp(1.9rem,3.6vw,3rem)]" />
        {subtitle && (
          <TextReveal
            as="p"
            text={subtitle}
            index={2}
            className="max-w-[42ch] font-mono text-[10px] uppercase leading-[1.7] tracking-[0.16em] text-ink-2 md:text-right"
          />
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-hairline" />
        <motion.span
          aria-hidden
          initial={{scaleX: 0}}
          animate={reduced ? {scaleX: 1} : undefined}
          whileInView={reduced ? undefined : {scaleX: 1}}
          viewport={{once: true, margin: '0px 0px -12% 0px'}}
          transition={{duration: ruleDuration, ease: MOTION_EASE}}
          className="absolute inset-x-0 bottom-0 h-px origin-left bg-gradient-to-r from-signal/60 via-hairline-strong to-transparent"
        />
        <motion.span
          aria-hidden
          initial={{opacity: 0, scale: 0}}
          animate={reduced ? {opacity: 1, scale: 1} : undefined}
          whileInView={reduced ? undefined : {opacity: 1, scale: 1}}
          viewport={{once: true, margin: '0px 0px -12% 0px'}}
          transition={{
            duration: motionDuration(MOTION_DURATIONS.micro, durationScale),
            ease: MOTION_EASE,
            delay: reduced ? 0 : ruleDuration * 0.55,
          }}
          className="absolute -bottom-[2px] left-0 h-[5px] w-[5px] bg-signal"
        />
      </div>
    </div>
  );
}
