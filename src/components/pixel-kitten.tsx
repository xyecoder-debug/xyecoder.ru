'use client';

import {useEffect, useRef, useState, type MouseEvent} from 'react';

// A sitting kitten on a 14x14 grid: '#' body, 'e' eyes, 'n' nose. Kept as a
// readable map and compiled to horizontal runs once at module load.
const KITTEN_MAP = [
  '..##......##..',
  '.####....####.',
  '.####....####.',
  '.############.',
  '.############.',
  '.##ee####ee##.',
  '.############.',
  '.#####nn#####.',
  '..##########..',
  '...##########.',
  '..##########.#',
  '..###.##.###.#',
  '..###.##.###..',
  '...##....##...',
];

type Tone = 'body' | 'eye' | 'nose';
type Run = {x: number; y: number; width: number; tone: Tone};

const TONES: Record<string, Tone> = {'#': 'body', e: 'eye', n: 'nose'};

const KITTEN_RUNS: Run[] = KITTEN_MAP.flatMap((row, y) => {
  const runs: Run[] = [];
  let x = 0;
  while (x < row.length) {
    const char = row[x];
    const tone = TONES[char];
    if (!tone) {
      x += 1;
      continue;
    }
    let end = x;
    while (end < row.length && row[end] === char) end += 1;
    runs.push({x, y, width: end - x, tone});
    x = end;
  }
  return runs;
});

type Props = {
  href: string;
  /** Accessible name, e.g. "Kitten: back home". */
  label: string;
  /** Speech-bubble text, e.g. "meow". */
  meow: string;
  reduced: boolean;
};

/**
 * The 404 kitten: perched on the terminal's top edge. Hover or focus makes it
 * blink and meow; activating it jumps once and goes home. Reduced motion skips
 * the jump and follows the link immediately.
 */
export function PixelKitten({href, label, meow, reduced}: Props) {
  const [jumping, setJumping] = useState(false);
  const jumpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (jumpTimer.current) clearTimeout(jumpTimer.current);
    },
    [],
  );

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (reduced) return; // plain link navigation
    event.preventDefault();
    if (jumping) return;
    setJumping(true);
    jumpTimer.current = setTimeout(() => window.location.assign(href), 380);
  }

  return (
    <a
      href={href}
      onClick={onClick}
      aria-label={label}
      className={`kitten group absolute -top-7 right-4 z-20 inline-flex flex-col items-end rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-400/50 sm:-top-8 sm:right-6 ${
        jumping ? 'is-jumping' : ''
      }`}
    >
      <span
        aria-hidden
        className="kitten-bubble pointer-events-none absolute bottom-full right-0 mb-1.5 border border-brand-400/40 bg-black/90 px-2 py-1 font-mono text-[10px] leading-none text-brand-300"
      >
        {meow}
        <span className="absolute -bottom-[3px] right-3 h-[3px] w-[3px] border-b border-r border-brand-400/40 bg-black/90" />
      </span>

      <svg
        viewBox="0 0 14 14"
        aria-hidden
        shapeRendering="crispEdges"
        className="kitten-art block h-9 w-9 text-white/70 transition-colors duration-200 group-hover:text-white/90 sm:h-10 sm:w-10"
      >
        {KITTEN_RUNS.map((run, index) => (
          <rect
            key={index}
            x={run.x}
            y={run.y}
            width={run.width}
            height={1}
            className={
              run.tone === 'eye' ? 'kitten-eye' : run.tone === 'nose' ? 'kitten-nose' : 'fill-current'
            }
          />
        ))}
      </svg>
    </a>
  );
}
