'use client';

import {useCallback, useEffect, useRef} from 'react';
import {motion} from 'framer-motion';
import {cn} from '@/lib/utils';
import {TextReveal} from '@/components/ui/text-reveal';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS, MOTION_EASE, motionDuration} from '@/lib/motion';
import {unlockAchievement} from '@/components/easter-eggs/achievements';

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  className?: string;
};

// Matches the .is-glitching animation in globals.css (plus its stagger tail).
const GLITCH_MS = 540;

// Title and subtitle cascade as one group (TextReveal index slots), the
// hairline rule fills left to right when the heading enters, and a 5px signal
// square lands at the start of the rule once it is drawn. Double-clicking the
// heading scatters its aria-hidden token layer for half a second; the real
// text stays in the sr-only span, and only transforms animate.
export function SectionHeading({title, subtitle, className}: SectionHeadingProps) {
  const {durationScale, reduced} = useMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const glitchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ruleDuration = motionDuration(
    reduced ? MOTION_DURATIONS.fast : MOTION_DURATIONS.slow,
    durationScale,
  );

  useEffect(
    () => () => {
      if (glitchTimer.current) clearTimeout(glitchTimer.current);
    },
    [],
  );

  const onDoubleClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    if (!root) return;
    // The second click of a double click selects a word: drop it so the
    // glitch is the only feedback.
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
    const tokens = root.querySelectorAll<HTMLElement>('h2 .reveal-text > span');
    if (tokens.length === 0) return;
    if (glitchTimer.current) clearTimeout(glitchTimer.current);
    root.classList.remove('is-glitching');
    // Force a style flush so a repeated double click restarts the keyframes.
    void root.offsetWidth;
    tokens.forEach((token) => {
      const angle = Math.random() * Math.PI * 2;
      const distance = 3 + Math.random() * 6;
      token.style.setProperty('--gx', `${(Math.cos(angle) * distance).toFixed(2)}px`);
      token.style.setProperty('--gy', `${(Math.sin(angle) * distance - 1.5).toFixed(2)}px`);
      token.style.setProperty('--gs', `${((Math.random() - 0.5) * 14).toFixed(1)}deg`);
      token.style.setProperty('--gd', `${Math.round(Math.random() * 80)}ms`);
    });
    root.classList.add('is-glitching');
    unlockAchievement('glitch');
    glitchTimer.current = setTimeout(() => {
      root.classList.remove('is-glitching');
      tokens.forEach((token) => {
        token.style.removeProperty('--gx');
        token.style.removeProperty('--gy');
        token.style.removeProperty('--gs');
        token.style.removeProperty('--gd');
      });
      glitchTimer.current = null;
    }, GLITCH_MS);
  }, []);

  return (
    <div
      ref={rootRef}
      onDoubleClick={onDoubleClick}
      className={cn('mb-8 md:mb-10', className)}
    >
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
