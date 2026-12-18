'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';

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

// The mascot is the two supplied pixel-cat images, background-trimmed but otherwise
// untouched: white cat for the dark theme, black cat for the light theme.
export function PixelCat({className = ''}: {className?: string}) {
  const t = useTranslations('terminal');
  const {awake, pulse, hearts, wake, sleep, pop} = useCatMood();

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={pop}
        onMouseEnter={wake}
        onMouseLeave={sleep}
        onFocus={wake}
        onBlur={sleep}
        aria-label={awake ? t('catAwakeLabel') : t('catLabel')}
        className="group relative block w-full cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand-400/40"
      >
        <span
          aria-hidden
          className={`cat-zzz pointer-events-none absolute right-[4%] top-[-10%] z-10 font-mono font-bold text-white/70 transition-opacity duration-500 ${
            awake ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <span className="cat-z cat-z1">z</span>
          <span className="cat-z cat-z2">z</span>
          <span className="cat-z cat-z3">z</span>
        </span>

        <span
          key={pulse}
          className={`block h-[140px] sm:h-[170px] md:h-[190px] ${awake ? 'cat-perk' : 'cat-breathe'}`}
        >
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

        {hearts.map((heart) => (
          <span
            key={heart}
            aria-hidden
            className="cat-heart pointer-events-none absolute left-[62%] top-[12%] text-sm text-brand-400"
          >
            ♥
          </span>
        ))}
      </button>
    </div>
  );
}
