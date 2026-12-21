'use client';

import {useEffect, useState, type CSSProperties} from 'react';
import {createPortal} from 'react-dom';

type StarVariant = 'dot' | 'plus' | 'spark';

type Star = {
  x: number; // % of viewport width
  y: number; // % of viewport height
  variant: StarVariant;
  delay: number; // s, staggered fade-in
  scale?: number;
};

// Sparse and top-weighted, so the dim never competes with the content below.
const STARS: Star[] = [
  {x: 7, y: 16, variant: 'plus', delay: 0.15},
  {x: 15, y: 38, variant: 'dot', delay: 0.55},
  {x: 23, y: 9, variant: 'dot', delay: 0.35},
  {x: 31, y: 28, variant: 'spark', delay: 0.75},
  {x: 44, y: 13, variant: 'dot', delay: 0.25},
  {x: 53, y: 34, variant: 'plus', delay: 0.95},
  {x: 62, y: 7, variant: 'dot', delay: 0.45},
  {x: 70, y: 24, variant: 'dot', delay: 0.65},
  {x: 83, y: 8, variant: 'spark', delay: 0.3},
  {x: 91, y: 30, variant: 'plus', delay: 0.85},
  {x: 96, y: 14, variant: 'dot', delay: 0.5},
  {x: 12, y: 56, variant: 'dot', delay: 1.05},
  {x: 89, y: 52, variant: 'dot', delay: 1.15},
];

function PixelStar({variant}: {variant: StarVariant}) {
  if (variant === 'dot') {
    return (
      <svg width="3" height="3" viewBox="0 0 3 3" aria-hidden shapeRendering="crispEdges">
        <rect width="3" height="3" fill="currentColor" />
      </svg>
    );
  }
  if (variant === 'plus') {
    return (
      <svg width="5" height="5" viewBox="0 0 5 5" aria-hidden shapeRendering="crispEdges">
        <g fill="currentColor">
          <rect x="2" width="1" height="5" />
          <rect y="2" width="5" height="1" />
        </g>
      </svg>
    );
  }
  return (
    <svg width="7" height="7" viewBox="0 0 7 7" aria-hidden shapeRendering="crispEdges">
      <g fill="currentColor">
        <rect x="3" y="1" width="1" height="5" />
        <rect x="1" y="3" width="5" height="1" />
        <rect x="3" width="1" height="1" />
        <rect x="3" y="6" width="1" height="1" />
        <rect y="3" width="1" height="1" />
        <rect x="6" y="3" width="1" height="1" />
      </g>
    </svg>
  );
}

// Crescent on a 9x11 grid: the same chunky pixel language as the cat.
function PixelMoon() {
  return (
    <svg width="27" height="33" viewBox="0 0 9 11" aria-hidden shapeRendering="crispEdges">
      <g fill="currentColor">
        <rect x="4" width="4" height="1" />
        <rect x="2" y="1" width="6" height="1" />
        <rect x="1" y="2" width="5" height="1" />
        <rect y="3" width="4" height="5" />
        <rect x="1" y="8" width="5" height="1" />
        <rect x="2" y="9" width="6" height="1" />
        <rect x="4" y="10" width="4" height="1" />
      </g>
    </svg>
  );
}

/**
 * The cat's night: a fixed, pointer-transparent layer above the ambient canvas
 * (z-1, below the z-10 page content) that dims the sky and fades in a few pixel
 * stars plus a small moon. It stays mounted after waking so the exit can fade
 * as well; all motion is CSS transitions/keyframes, no per-frame JS.
 */
export function CatSleepSky({active}: {active: boolean}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  return createPortal(
    <div
      aria-hidden
      data-cat-sky
      className={`cat-sky pointer-events-none fixed inset-0 z-[1] overflow-hidden ${active ? 'is-sleeping' : ''}`}
    >
      <div className="cat-sky-dim absolute inset-0" />
      {STARS.map((star, index) => (
        <span
          key={index}
          className="cat-star absolute"
          style={
            {
              left: `${star.x}%`,
              top: `${star.y}%`,
              '--cat-star-delay': `${star.delay}s`,
            } as CSSProperties
          }
        >
          <PixelStar variant={star.variant} />
        </span>
      ))}
      <span className="cat-moon absolute">
        <PixelMoon />
      </span>
    </div>,
    document.body,
  );
}
