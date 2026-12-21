'use client';

import {useCallback, useEffect, useRef, type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import type {GameDirection} from '@/lib/terminal-games';

const HOLD_MS = 90;

type DpadProps = {
  directions: GameDirection[];
  onDirection: (dir: GameDirection) => void;
  onQuit: () => void;
};

/**
 * Compact pixel d-pad for touch screens. A press acts once and then repeats
 * while held; the repeat interval and the global release listeners are always
 * torn down on unmount, so leaving a game cannot leak a timer.
 */
function TerminalDpad({directions, onDirection, onQuit}: DpadProps) {
  const t = useTranslations('terminal');
  const repeat = useRef<number | null>(null);
  const directionRef = useRef(onDirection);
  directionRef.current = onDirection;

  const stop = useCallback(() => {
    if (repeat.current !== null) {
      window.clearInterval(repeat.current);
      repeat.current = null;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      stop();
    };
  }, [stop]);

  const press = (dir: GameDirection) => {
    stop();
    directionRef.current(dir);
    repeat.current = window.setInterval(() => directionRef.current(dir), HOLD_MS);
  };

  const key = (dir: GameDirection, glyph: string) => {
    const label =
      dir === 'up' ? t('gameUp') : dir === 'down' ? t('gameDown') : dir === 'left' ? t('gameLeft') : t('gameRight');
    return (
      <button
        type="button"
        aria-label={label}
        onPointerDown={(event) => {
          event.preventDefault();
          press(dir);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onClick={(event) => {
          if (event.detail === 0) directionRef.current(dir);
        }}
        className="inline-flex h-11 w-11 touch-none select-none items-center justify-center rounded-md border border-brand-400/25 bg-brand-500/10 font-mono text-sm text-brand-300 transition-colors active:bg-brand-500/25 focus-visible:ring-2 focus-visible:ring-brand-400/40"
      >
        <span aria-hidden>{glyph}</span>
      </button>
    );
  };

  const empty = <span aria-hidden className="h-11 w-11" />;

  return (
    <div
      role="group"
      aria-label={t('gamePad')}
      className="mt-3 flex items-end justify-between gap-4 md:hidden"
      data-terminal-dpad
    >
      <div className="grid grid-cols-3 grid-rows-2 gap-1">
        <span className="col-start-2 row-start-1">{directions.includes('up') ? key('up', '▲') : empty}</span>
        <span className="col-start-1 row-start-2">{directions.includes('left') ? key('left', '◀') : empty}</span>
        <span className="col-start-2 row-start-2">{directions.includes('down') ? key('down', '▼') : empty}</span>
        <span className="col-start-3 row-start-2">{directions.includes('right') ? key('right', '▶') : empty}</span>
      </div>
      <button
        type="button"
        aria-label={t('gameQuit')}
        onClick={onQuit}
        className="inline-flex h-11 touch-none select-none items-center gap-1.5 rounded-md border border-white/15 px-3 font-mono text-[10px] uppercase tracking-[0.16em] text-white/50 transition-colors hover:border-white/30 hover:text-white/80 focus-visible:ring-2 focus-visible:ring-brand-400/40"
      >
        esc <span aria-hidden>✕</span>
      </button>
    </div>
  );
}

type FrameProps = {
  title: string;
  status: string;
  hint: string;
  live: string;
  directions: GameDirection[];
  onDirection: (dir: GameDirection) => void;
  onQuit: () => void;
  onPause: () => void;
  children: ReactNode;
};

/**
 * A game is a terminal state: it owns the keyboard while mounted, focuses its
 * own wrapper, pauses on blur / hidden tab, and announces changes through a
 * polite live region. The parent restores the prompt when `onQuit` runs.
 */
export function TerminalGameFrame({
  title,
  status,
  hint,
  live,
  directions,
  onDirection,
  onQuit,
  onPause,
  children,
}: FrameProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pauseRef = useRef(onPause);
  pauseRef.current = onPause;
  const mounted = useRef(true);

  useEffect(() => {
    rootRef.current?.focus({preventScroll: true});
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const pause = () => {
      if (mounted.current) pauseRef.current();
    };
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      data-terminal-game={title}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        if (mounted.current) pauseRef.current();
      }}
      className="my-2 select-none font-mono text-xs outline-none"
    >
      <div className="mb-1.5 flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
        <span className="text-brand-400/80">{title}</span>
        <span>{status}</span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-white/10 bg-white/[0.02] px-2 py-2">{children}</div>
      <p className="mt-1.5 text-[11px] text-white/40">{hint}</p>
      <TerminalDpad directions={directions} onDirection={onDirection} onQuit={onQuit} />
      <p className="sr-only" aria-live="polite">
        {live}
      </p>
    </div>
  );
}
