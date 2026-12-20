'use client';

import {createElement, Fragment} from 'react';
import {motion} from 'framer-motion';
import {useMotion} from '@/hooks/use-motion';
import {
  MOTION_DURATIONS,
  MOTION_STAGGER,
  motionStagger,
  revealTransition,
} from '@/lib/motion';

type TextRevealTag = 'h1' | 'h2' | 'h3' | 'p' | 'span';

type TextRevealProps = {
  text: string;
  as?: TextRevealTag;
  /** Words keep the natural line flow; chars give a pixel-type cascade. */
  split?: 'words' | 'chars';
  className?: string;
  /** Position in a staggered group (adds a capped delay per token). */
  index?: number;
  /** Animate on mount instead of on viewport entry (above-the-fold copy). */
  eager?: boolean;
};

// Splits copy into individually animated tokens while keeping the text
// readable to assistive tech: the full string stays in a sr-only span and the
// visual tokens are aria-hidden. Motion is opacity + a small translate only,
// so layout never shifts and the content always ends up visible. The stagger
// lives in variants, so a whole heading shares a single viewport observer.
export function TextReveal({
  text,
  as = 'span',
  split = 'words',
  className,
  index = 0,
  eager = false,
}: TextRevealProps) {
  const {durationScale, reduced} = useMotion();
  const tokens = split === 'chars' ? Array.from(text) : text.split(/\s+/).filter(Boolean);
  // Long strings get a smaller step so the whole cascade still lands within a
  // blink; short headings keep the full per-token rhythm.
  const staggerStep =
    tokens.length > 1 ? Math.min(MOTION_STAGGER, 0.26 / tokens.length) : MOTION_STAGGER;

  const container = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduced ? 0 : staggerStep * durationScale,
        delayChildren: reduced ? 0 : motionStagger(index) * durationScale,
      },
    },
  };

  const item = {
    hidden: reduced ? {opacity: 0} : {opacity: 0, y: 10},
    show: {
      opacity: 1,
      y: 0,
      transition: revealTransition(
        0,
        durationScale,
        reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.fast,
      ),
    },
  };

  return createElement(
    as,
    {className},
    <span key="sr" className="sr-only">
      {text}
    </span>,
    <motion.span
      key="tokens"
      aria-hidden
      className="reveal-text"
      variants={container}
      initial="hidden"
      animate={reduced || eager ? 'show' : undefined}
      whileInView={reduced || eager ? undefined : 'show'}
      viewport={{once: true, margin: '0px 0px -5% 0px'}}
    >
      {tokens.map((token, i) => (
        <Fragment key={`${token}-${i}`}>
          <motion.span className="inline-block whitespace-pre" variants={item}>
            {token}
          </motion.span>
          {split === 'words' && i < tokens.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </motion.span>,
  );
}
