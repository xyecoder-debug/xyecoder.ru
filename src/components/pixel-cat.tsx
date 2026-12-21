'use client';

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {useMotion} from '@/hooks/use-motion';
import {useIdleSleep} from '@/hooks/use-idle-sleep';
import {unlockAchievement} from '@/components/easter-eggs/achievements';
import {SUPERCAT_EVENT} from '@/components/easter-eggs/bus';
import {CatSleepSky} from '@/components/cat-sleep-sky';

const Z_SPAWN_MS = 1000;
const Z_LIFE_MS = 2700;
// Pupil tracking: full deflection at LOOK_RANGE_PX from the cat, then clamped
// to a couple of pixels so the gaze stays a subtle shift, never a slide.
const LOOK_RANGE_PX = 130;
const LOOK_MAX_X = 3;
const LOOK_MAX_Y = 2;
// A press that lasts this long is a pet, not a click.
const PET_HOLD_MS = 600;
const PET_FOUNTAIN_MS = 240;
const PET_FOUNTAIN_MAX = 8;
// The Konami supercat: a fixed beat, shorter when motion is reduced.
const SUPER_MS = 4000;
const SUPER_REDUCED_MS = 1400;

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
// so these percentages stay glued to the eyes at every rendered size.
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
// without any interaction it also falls asleep (closed eyes, a dim starry sky)
// and stretches awake on the next event. Holding it pets it; the Konami code
// turns it into a briefly super version without touching its resting look.
export function PixelCat({className = ''}: {className?: string}) {
  const t = useTranslations('terminal');
  const {reduced} = useMotion();
  const {asleep, stretching} = useIdleSleep();
  const [pulse, setPulse] = useState(0);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [zs, setZs] = useState<ZGlyph[]>([]);
  const [superCat, setSuperCat] = useState(false);
  const [petting, setPetting] = useState(false);
  const nextId = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const catRef = useRef<HTMLDivElement>(null);
  const superTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const petTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const petFountain = useRef<ReturnType<typeof setInterval> | null>(null);
  // A completed pet ends with a click on release; that click must not pop.
  const petted = useRef(false);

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
  // always drift at once. Reduced motion swaps the stream for a static glyph.
  useEffect(() => {
    if (reduced) {
      setZs([]);
      return;
    }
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
  }, [reduced, later]);

  useEffect(() => {
    if (asleep) unlockAchievement('sleep');
  }, [asleep]);

  // Konami supercat: rainbow aura, faster float and a heart burst, then it
  // settles back to the resting look. Reduced motion keeps a short glow only.
  useEffect(() => {
    function onSuper() {
      if (superTimer.current) clearTimeout(superTimer.current);
      setSuperCat(true);
      if (!reduced) {
        pop();
        for (let step = 1; step <= 4; step++) later(() => pop(), step * 260);
      }
      superTimer.current = setTimeout(() => {
        superTimer.current = null;
        setSuperCat(false);
      }, reduced ? SUPER_REDUCED_MS : SUPER_MS);
    }
    window.addEventListener(SUPERCAT_EVENT, onSuper);
    return () => {
      window.removeEventListener(SUPERCAT_EVENT, onSuper);
      if (superTimer.current) {
        clearTimeout(superTimer.current);
        superTimer.current = null;
      }
    };
  }, [reduced, pop, later]);

  // Pupils follow a fine pointer with a small clamped offset written straight
  // to CSS variables: no React render per move, just one rAF that coalesces
  // events. Closed eyes win - the effect stops while asleep and the lids sit
  // above the pupils - and a coarse pointer never starts it.
  useEffect(() => {
    const root = catRef.current;
    if (!root) return;
    if (asleep) return;
    if (typeof window.matchMedia === 'function' && !window.matchMedia('(pointer: fine)').matches) return;
    // Typed local: TypeScript drops the ref narrowing inside nested functions.
    const cat: HTMLDivElement = root;

    let frame = 0;
    let pending: {x: number; y: number} | null = null;
    let fired = false;

    function center() {
      cat.style.setProperty('--cat-look-x', '0px');
      cat.style.setProperty('--cat-look-y', '0px');
    }

    function apply() {
      frame = 0;
      const point = pending;
      pending = null;
      if (!point) return;
      const rect = cat.getBoundingClientRect();
      const dx = point.x - (rect.left + rect.width / 2);
      const dy = point.y - (rect.top + rect.height / 2);
      const lookX = Math.max(-1, Math.min(1, dx / LOOK_RANGE_PX)) * LOOK_MAX_X;
      const lookY = Math.max(-1, Math.min(1, dy / LOOK_RANGE_PX)) * LOOK_MAX_Y;
      cat.style.setProperty('--cat-look-x', `${lookX.toFixed(2)}px`);
      cat.style.setProperty('--cat-look-y', `${lookY.toFixed(2)}px`);
      if (!fired && (lookX !== 0 || lookY !== 0)) {
        fired = true;
        unlockAchievement('gaze');
      }
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      pending = {x: event.clientX, y: event.clientY};
      if (!frame) frame = requestAnimationFrame(apply);
    }

    function onLeave(event: PointerEvent) {
      if (event.relatedTarget) return;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      pending = null;
      center();
    }

    center();
    window.addEventListener('pointermove', onPointerMove, {passive: true});
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', center);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', center);
      if (frame) cancelAnimationFrame(frame);
      center();
    };
  }, [asleep]);

  // Petting: a 600 ms press starts the purr and a small heart fountain; any
  // release, leave or cancel stops it. A sleeping cat is not petted - the press
  // simply wakes it (the idle hook listens), so the next hold works.
  const stopPet = useCallback(() => {
    if (petTimer.current) {
      clearTimeout(petTimer.current);
      petTimer.current = null;
    }
    if (petFountain.current) {
      clearInterval(petFountain.current);
      petFountain.current = null;
    }
    setPetting(false);
  }, []);

  const startPet = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (asleep) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      petted.current = false;
      if (petTimer.current) clearTimeout(petTimer.current);
      petTimer.current = setTimeout(() => {
        petTimer.current = null;
        petted.current = true;
        setPetting(true);
        unlockAchievement('pet');
        pop();
        if (reduced) return;
        let ticks = 0;
        petFountain.current = setInterval(() => {
          pop();
          ticks += 1;
          if (ticks >= PET_FOUNTAIN_MAX && petFountain.current) {
            clearInterval(petFountain.current);
            petFountain.current = null;
          }
        }, PET_FOUNTAIN_MS);
      }, PET_HOLD_MS);
    },
    [asleep, pop, reduced],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      if (petTimer.current) clearTimeout(petTimer.current);
      if (petFountain.current) clearInterval(petFountain.current);
    };
  }, []);

  return (
    <div
      ref={catRef}
      className={`cat-sleep relative ${asleep ? 'cat-asleep' : ''} ${superCat ? 'cat-super' : ''} ${className}`}
    >
      <button
        type="button"
        onClick={() => {
          if (petted.current) {
            petted.current = false;
            return;
          }
          pop();
        }}
        onPointerDown={startPet}
        onPointerUp={stopPet}
        onPointerLeave={stopPet}
        onPointerCancel={stopPet}
        onBlur={stopPet}
        onContextMenu={(event) => event.preventDefault()}
        aria-label={petting ? t('catPurrLabel') : asleep ? t('catSleepLabel') : t('catLabel')}
        className="relative block w-full cursor-pointer touch-manipulation select-none rounded-2xl outline-none transition-transform duration-300 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-brand-400/40 active:translate-y-0"
      >
        {superCat && (
          <>
            <span aria-hidden className="cat-super-aura pointer-events-none" />
            {!reduced && <span aria-hidden className="cat-super-tail pointer-events-none" />}
          </>
        )}

        <span aria-hidden className="cat-zzz-layer pointer-events-none">
          {reduced ? (
            <span className="cat-zzz-static">z z Z</span>
          ) : (
            zs.map((z) => (
              <span key={z.id} className="cat-z">
                z
              </span>
            ))
          )}
        </span>

        <span key={pulse} className="cat-pop block h-[136px] sm:h-[156px] md:h-[168px]">
          <span className={`cat-breathe block h-full ${petting ? 'cat-purr' : ''}`}>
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
