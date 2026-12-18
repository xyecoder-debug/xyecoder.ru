'use client';

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {useReducedMotion} from 'framer-motion';

const Z_SPAWN_MS = 900;
const Z_LIFE_MS = 2700;
const SLEEP_AFTER_MS = 4000;

type Heart = {id: number; slot: number};
type ZGlyph = {id: number};

const HEART_SLOTS = [
  {x: -32, y: 2},
  {x: 16, y: -10},
  {x: -10, y: -24},
  {x: 30, y: -4},
  {x: -44, y: -16},
];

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

function useCatMood() {
  const reduced = useReducedMotion() ?? false;
  const [awake, setAwake] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [zs, setZs] = useState<ZGlyph[]>([]);
  const nextId = useRef(0);
  const sleepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const removalTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const hovering = useRef(false);

  const scheduleSleep = useCallback(() => {
    if (sleepTimer.current) clearTimeout(sleepTimer.current);
    sleepTimer.current = setTimeout(() => {
      if (!hovering.current) setAwake(false);
    }, SLEEP_AFTER_MS);
  }, []);

  const wake = useCallback(
    (hold = false) => {
      setAwake(true);
      if (sleepTimer.current) clearTimeout(sleepTimer.current);
      if (!hold) scheduleSleep();
    },
    [scheduleSleep],
  );

  const sleep = useCallback(() => {
    if (sleepTimer.current) clearTimeout(sleepTimer.current);
    setAwake(false);
  }, []);

  const enterHover = useCallback(() => {
    hovering.current = true;
    wake(true);
  }, [wake]);

  const leaveHover = useCallback(() => {
    hovering.current = false;
    scheduleSleep();
  }, [scheduleSleep]);

  const pop = useCallback(() => {
    setPulse((value) => value + 1);
    const base = nextId.current;
    nextId.current += 4;
    const added: Heart[] = Array.from({length: 4}, (_, i) => ({id: base + i, slot: (base + i) % HEART_SLOTS.length}));
    setHearts((current) => [...current.slice(-6), ...added]);
    for (const heart of added) {
      const timer = setTimeout(() => {
        setHearts((current) => current.filter((item) => item.id !== heart.id));
        removalTimers.current.delete(timer);
      }, 1700 + heart.slot * 120);
      removalTimers.current.add(timer);
    }
  }, []);

  // Spawn one Z every 0.9s; each lives 2.7s, so three letters with different
  // phases are always drifting at once. Spawning stops on wake, but letters
  // already in flight keep their own timers and finish the animation.
  useEffect(() => {
    if (awake || reduced) return;
    function spawn() {
      const id = nextId.current++;
      setZs((current) => [...current.slice(-2), {id}]);
      const timer = setTimeout(() => {
        setZs((current) => current.filter((item) => item.id !== id));
        removalTimers.current.delete(timer);
      }, Z_LIFE_MS);
      removalTimers.current.add(timer);
    }
    spawn();
    const interval = setInterval(spawn, Z_SPAWN_MS);
    return () => clearInterval(interval);
  }, [awake, reduced]);

  useEffect(() => {
    function onCat(event: Event) {
      const action = (event as CustomEvent<string>).detail;
      if (action === 'sleep') {
        sleep();
      } else if (action === 'feed') {
        wake();
        pop();
      } else {
        wake();
      }
    }
    window.addEventListener('xyecoder:cat', onCat);
    return () => window.removeEventListener('xyecoder:cat', onCat);
  }, [wake, sleep, pop]);

  useEffect(() => {
    const timers = removalTimers.current;
    return () => {
      if (sleepTimer.current) clearTimeout(sleepTimer.current);
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  return {awake, pulse, hearts, zs, reduced, wake, sleep, pop, enterHover, leaveHover};
}

// The mascot is the two supplied pixel-cat images, background-trimmed but
// otherwise untouched: white cat for the dark theme, black cat for the light one.
export function PixelCat({className = ''}: {className?: string}) {
  const t = useTranslations('terminal');
  const {awake, pulse, hearts, zs, reduced, pop, enterHover, leaveHover} = useCatMood();

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={pop}
        onMouseEnter={enterHover}
        onMouseLeave={leaveHover}
        onFocus={enterHover}
        onBlur={leaveHover}
        aria-label={awake ? t('catAwakeLabel') : t('catLabel')}
        className="group relative block w-full cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand-400/40"
      >
        <span aria-hidden className="cat-zzz-layer pointer-events-none">
          {reduced
            ? !awake && <span className="cat-zzz-static">z z Z</span>
            : zs.map((z) => (
                <span key={z.id} className="cat-z">
                  z
                </span>
              ))}
        </span>

        <span key={pulse} className="cat-pop block h-[140px] sm:h-[170px] md:h-[190px]">
          <span className={`cat-lift block h-full ${awake ? 'is-awake' : ''}`}>
            <span className={`block h-full ${awake ? '' : 'cat-breathe'}`}>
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
              style={{'--hx': `${slot.x}px`, '--hy': `${slot.y}px`, animationDelay: `${heart.slot * 120}ms`} as CSSProperties}
            >
              <PixelHeart />
            </span>
          );
        })}
      </button>
    </div>
  );
}
