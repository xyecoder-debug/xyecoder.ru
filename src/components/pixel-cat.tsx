'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';

// Pixel map of the sleeping cat: '#' is fur, 'o' marks the eyes, '.' is empty.
const CAT_ROWS = [
  '................................',
  '................................',
  '................................',
  '........###.....###.............',
  '.......#####...#####............',
  '......###############...........',
  '.....#################..........',
  '....###################.........',
  '.#..####################........',
  '.##.####################........',
  '.###########oo####oo####........',
  '.#.#.###################........',
  '.##..###################........',
  '.....##################.........',
  '......################..........',
  '.......####..####..####.........',
  '................................',
  '................................',
];

type Pixel = {x: number; y: number};

const FUR: Pixel[] = [];
const EYES: Pixel[] = [];
const EYE_BOTTOM = new Set<string>();

CAT_ROWS.forEach((row, y) => {
  [...row].forEach((cell, x) => {
    if (cell === '#') FUR.push({x, y});
    else if (cell === 'o') EYES.push({x, y});
  });
});

// When awake, each 2x1 eye slit opens into a 2x2 gap: drop the fur row below it.
for (const eye of EYES) EYE_BOTTOM.add(`${eye.x},${eye.y + 1}`);

function rectPath({x, y}: Pixel, w = 1, h = 1) {
  return `M${x} ${y}h${w}v${h}h-${w}z`;
}

function useCatMood() {
  const [awake, setAwake] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [hearts, setHearts] = useState<number[]>([]);
  const nextHeart = useRef(0);
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wake = useCallback(() => {
    setAwake(true);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setAwake(false), 3500);
  }, []);

  const pop = useCallback(() => {
    setPulse((value) => value + 1);
    setHearts((current) => [...current.slice(-3), nextHeart.current++]);
  }, []);

  useEffect(() => {
    function onCat(event: Event) {
      const action = (event as CustomEvent<string>).detail;
      if (action === 'sleep') {
        if (moodTimer.current) clearTimeout(moodTimer.current);
        setAwake(false);
        return;
      }
      wake();
      pop();
    }
    window.addEventListener('xyecoder:cat', onCat);
    return () => {
      window.removeEventListener('xyecoder:cat', onCat);
      if (moodTimer.current) clearTimeout(moodTimer.current);
    };
  }, [wake, pop]);

  useEffect(() => {
    if (hearts.length === 0) return;
    const timer = setTimeout(() => setHearts((current) => current.slice(1)), 1600);
    return () => clearTimeout(timer);
  }, [hearts]);

  return {awake, pulse, hearts, wake, sleep: () => setAwake(false), pop};
}

export function PixelCat({className = ''}: {className?: string}) {
  const t = useTranslations('terminal');
  const {awake, pulse, hearts, wake, sleep, pop} = useCatMood();

  const catPath = FUR.filter((pixel) => !(awake && EYE_BOTTOM.has(`${pixel.x},${pixel.y}`)))
    .map((pixel) => rectPath(pixel))
    .join('');

  return (
    <div className={`relative flex flex-col items-center ${className}`}>
      <button
        type="button"
        onClick={pop}
        onMouseEnter={wake}
        onMouseLeave={sleep}
        onFocus={wake}
        onBlur={sleep}
        aria-label={awake ? t('catAwakeLabel') : t('catLabel')}
        className="group relative block w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 rounded-xl"
      >
        <svg
          viewBox="0 0 32 18"
          role="img"
          aria-hidden
          className="h-auto w-full overflow-visible text-white [shape-rendering:crispEdges]"
        >
          <g
            key={pulse}
            className={awake ? 'cat-awake' : 'cat-breathe'}
            style={{transformOrigin: '50% 90%'}}
          >
            <path d={catPath} fill="currentColor" fillRule="evenodd" />
          </g>
        </svg>

        <span
          aria-hidden
          className={`cat-zzz pointer-events-none absolute right-[12%] top-[6%] font-mono font-bold text-brand-400 transition-opacity duration-500 ${
            awake ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <span className="cat-z cat-z1">z</span>
          <span className="cat-z cat-z2">z</span>
          <span className="cat-z cat-z3">z</span>
        </span>

        {hearts.map((heart) => (
          <span
            key={heart}
            aria-hidden
            className="cat-heart pointer-events-none absolute left-1/2 top-[8%] text-sm text-brand-400"
          >
            ♥
          </span>
        ))}
      </button>
    </div>
  );
}
