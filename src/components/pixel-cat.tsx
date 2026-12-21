'use client';

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {useMotion} from '@/hooks/use-motion';
import {useIdleSleep} from '@/hooks/use-idle-sleep';
import {CatSleepSky} from '@/components/cat-sleep-sky';

const Z_SPAWN_MS = 1000;
const Z_LIFE_MS = 2700;

type Heart = {id: number; slot: number};
type ZGlyph = {id: number};
type Eyelid = {left: string; top: string; width: string; height: string};

const HEART_SLOTS = [
  {x: -32, y: 2},
  {x: 16, y: -10},
  {x: -10, y: -24},
  {x: 30, y: -4},
  {x: -44, y: -16},
];

// Eye holes measured on each source image (the cat is a one-colour silhouette
// with semi-transparent eye slits). The overlay box mirrors the image geometry,
// so these percentages stay glued to the eyes at every rendered size. Each eye
// holds a static pupil and a body-coloured lid that unrolls over it when asleep.
const EYELIDS: Record<'dark' | 'light', [Eyelid, Eyelid]> = {
  dark: [
    {left: '55.2%', top: '60%', width: '12.4%', height: '7.4%'},
    {left: '78%', top: '60%', width: '11.6%', height: '7.4%'},
  ],
  light: [
    {left: '51.7%', top: '61.7%', width: '11.9%', height: '9.1%'},
    {left: '73.9%', top: '61.7%', width: '11.9%', height: '9.1%'},
  ],
};

function PixelHeart() {
  return (
    <svg width="14" height="12" viewBox="0 0 7 6" aria-hidden shapeRendering="crispEdges">
      <g fill="currentColor">
        <rect x="1" y="0" width="2" height="1" />
        <rect x="4" y="0" width="2" height="1" />
        <rect x="0" y="1" width="7" height="2" />
        <rect x="1" y="3" width="5" height="1" />
        <rect x="2" y="4" width="3" height="1" />
        <rect x="3" y="5" width="1" height="1" />
      </g>
    </svg>
  );
}

// The mascot is the two supplied pixel-cat images, background-trimmed but
// otherwise untouched: white cat for the dark theme, black cat for the light one.
// It breathes, streams Zzz and pops pixel hearts on click; after a minute
// without any interaction it also falls asleep (eyes fully closed under the
// eyelids, a dim starry sky) and stretches awake on the next event.
export function PixelCat({className = ''}: {className?: string}) {
  const t = useTranslations('terminal');
  const {reduced} = useMotion();
  const {asleep, stretching} = useIdleSleep();
  const [pulse, setPulse] = useState(0);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [zs, setZs] = useState<ZGlyph[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const later = useCallback((callback: () => void, delay: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      callback();
    }, delay);
    timers.current.add(timer);
  }, []);

  const pop = useCallback(() => {
    setPulse((value) => value + 1);
    const base = nextId.current;
    nextId.current += 3;
    const added: Heart[] = Array.from({length: 3}, (_, i) => ({
      id: base + i,
      slot: (base + i) % HEART_SLOTS.length,
    }));
    // Timers below remove each heart exactly at the end of its animation, so
    // the list is never trimmed early (a slice cap here could cut a heart that
    // is still visibly flying out on a rapid second click).
    setHearts((current) => [...current.slice(-21), ...added]);
    for (const heart of added) {
      later(
        () => setHearts((current) => current.filter((item) => item.id !== heart.id)),
        1700 + heart.slot * 120,
      );
    }
  }, [later]);

  // One Z every second; each lives 2.7s, so three letters with different phases
  // always drift at once. Reduced motion keeps the same stream but CSS swaps
  // the flight for a calm opacity fade (see .cat-z under data-motion-level).
  useEffect(() => {
    function spawn() {
      const id = nextId.current++;
      // Three letters are alive at once (1 s spawn, 2.7 s life); keep a small
      // safety margin so a late timer can never visibly cut a letter short.
      setZs((current) => [...current.slice(-3), {id}]);
      later(() => setZs((current) => current.filter((item) => item.id !== id)), Z_LIFE_MS);
    }
    spawn();
    const interval = setInterval(spawn, Z_SPAWN_MS);
    return () => clearInterval(interval);
  }, [later]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
    };
  }, []);

  return (
    <div className={`cat-sleep relative ${asleep ? 'cat-asleep' : ''} ${className}`}>
      <button
        type="button"
        onClick={pop}
        aria-label={asleep ? t('catSleepLabel') : t('catLabel')}
        className="relative block w-full cursor-pointer touch-manipulation select-none rounded-2xl outline-none transition-transform duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-brand-400/40 active:translate-y-0"
      >
        <span aria-hidden className="cat-zzz-layer pointer-events-none">
          {zs.map((z) => (
            <span key={z.id} className="cat-z">
              z
            </span>
          ))}
        </span>

        <span key={pulse} className="cat-pop block h-[136px] sm:h-[156px] md:h-[168px]">
          <span className="cat-breathe block h-full">
            <span className={`cat-body block h-full ${stretching && !reduced ? 'cat-stretch' : ''}`}>
              <img
                src="/cat/cat-dark.png"
                alt=""
                aria-hidden
                width={259}
                height={190}
                draggable={false}
                className="cat-image cat-image-dark absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 select-none"
              />
              <img
                src="/cat/cat-light.png"
                alt=""
                aria-hidden
                width={387}
                height={264}
                draggable={false}
                className="cat-image cat-image-light absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 select-none"
              />

              <span
                aria-hidden
                className="cat-eyes cat-eyes-dark absolute bottom-0 left-1/2 aspect-[259/190] h-full -translate-x-1/2"
              >
                {EYELIDS.dark.map((eye, index) => (
                  <span key={index} className="cat-eye" style={eye}>
                    <span className="cat-pupil" />
                    <span className="cat-eyelid" />
                  </span>
                ))}
              </span>
              <span
                aria-hidden
                className="cat-eyes cat-eyes-light absolute bottom-0 left-1/2 aspect-[387/264] h-full -translate-x-1/2"
              >
                {EYELIDS.light.map((eye, index) => (
                  <span key={index} className="cat-eye" style={eye}>
                    <span className="cat-pupil" />
                    <span className="cat-eyelid" />
                  </span>
                ))}
              </span>
            </span>
          </span>
        </span>

        {hearts.map((heart) => {
          const slot = HEART_SLOTS[heart.slot];
          return (
            <span
              key={heart.id}
              aria-hidden
              className="cat-heart pointer-events-none absolute left-[62%] top-[14%] text-brand-400"
              style={
                {
                  '--hx': `${slot.x}px`,
                  '--hy': `${slot.y}px`,
                  animationDelay: `${heart.slot * 120}ms`,
                } as CSSProperties
              }
            >
              <PixelHeart />
            </span>
          );
        })}
      </button>

      <CatSleepSky active={asleep && !reduced} />
    </div>
  );
}
