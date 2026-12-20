'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {FxCanvas, type FxFrameContext} from '@/components/fx';
import {useMotion} from '@/hooks/use-motion';
import {mulberry32} from '@/lib/fx/math';

const REBOOT_KEYS = [
  'rebootLine1',
  'rebootLine2',
  'rebootLine3',
  'rebootLine4',
  'rebootLine5',
  'rebootLine6',
  'rebootLine7',
] as const;

const CREDIT_KEYS = [
  'creditLine1',
  'creditLine2',
  'creditLine3',
  'creditLine4',
  'creditLine5',
  'creditLine6',
  'creditLine7',
] as const;

const LOGO_TEXT = 'xyecoder.ru';
const SLICES = 6;
const RAIN_CELL = 14;
const PARTY_COLORS = ['#34d399', '#f59e0b', '#ef4444', '#3b82f6', '#a855f7', '#f472b6'];

/** One-shot overlay timer. The callback is kept fresh so parent renders never reset it. */
function useAutoDone(delay: number, onDone: () => void) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
}

/* -------------------------------------------------------------------------- */
/* glitch: the logo tears into offset slices for a blink.                      */
/* -------------------------------------------------------------------------- */

type LogoRect = {top: number; left: number; width: number; height: number};

export function GlitchOverlay({onDone}: {onDone: () => void}) {
  const {reduced} = useMotion();
  const [rect, setRect] = useState<LogoRect | null>(null);
  const [frame, setFrame] = useState(0);
  const duration = reduced ? 340 : 760;

  useAutoDone(duration, onDone);

  useEffect(() => {
    const element = document.querySelector('[data-easter-logo]');
    if (!element) return;
    const box = element.getBoundingClientRect();
    setRect({top: box.top, left: box.left, width: box.width, height: box.height});
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setFrame((value) => value + 1), reduced ? 120 : 60);
    return () => window.clearInterval(timer);
  }, [reduced]);

  if (!rect) return null;

  return (
    <motion.div
      aria-hidden
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: reduced ? 0.05 : 0.08}}
      className="pointer-events-none fixed z-[95] overflow-hidden"
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        transform: `translateX(${frame % 2 === 0 ? 1 : -1}px)`,
      }}
    >
      {Array.from({length: SLICES}, (_, index) => {
        const top = (index / SLICES) * 100;
        const bottom = 100 - ((index + 1) / SLICES) * 100;
        const shift = (((frame * 37 + index * 61) % 15) - 7) * (index % 2 === 0 ? 1 : -1);
        return (
          <span
            key={index}
            className={`absolute inset-x-0 top-0 whitespace-nowrap font-mono text-[12px] leading-5 tracking-[-0.01em] ${
              index % 3 === 0 ? 'text-signal' : 'text-ink-1'
            }`}
            style={{clipPath: `inset(${top}% 0 ${bottom}% 0)`, transform: `translateX(${shift}px)`}}
          >
            {LOGO_TEXT}
          </span>
        );
      })}
      <span className="absolute left-0 h-px w-full bg-signal/70" style={{top: `${(frame * 23) % 100}%`}} />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* reboot: a virtual terminal boots again; the real history is untouched.     */
/* -------------------------------------------------------------------------- */

export function RebootOverlay({onDone}: {onDone: () => void}) {
  const t = useTranslations('easterEggs');
  const {reduced, durationScale} = useMotion();
  const [visible, setVisible] = useState(1);
  const duration = reduced ? 1100 : 2500;

  useAutoDone(duration, onDone);

  useEffect(() => {
    if (visible >= REBOOT_KEYS.length) return;
    const timer = window.setTimeout(() => setVisible((value) => value + 1), reduced ? 80 : 180);
    return () => window.clearTimeout(timer);
  }, [visible, reduced]);

  return (
    <motion.div
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: 0.15 * durationScale}}
      className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center p-4"
    >
      <motion.div
        initial={{opacity: 0, scale: 0.98, y: 8}}
        animate={{opacity: 1, scale: 1, y: 0}}
        exit={{opacity: 0, scale: 0.98}}
        transition={{duration: 0.18 * durationScale}}
        className="w-full max-w-sm overflow-hidden rounded-xl border border-white/10 bg-[#0c0c0c] font-mono text-xs shadow-2xl shadow-brand-500/10"
      >
        <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
          <span className="h-2 w-2 rounded-full bg-red-500/70" />
          <span className="h-2 w-2 rounded-full bg-yellow-500/70" />
          <span className="h-2 w-2 rounded-full bg-green-500/70" />
          <span className="ml-2 text-[10px] text-white/40">{t('reboot')}</span>
        </div>
        <div className="space-y-1 p-4 text-white/60">
          {REBOOT_KEYS.slice(0, visible).map((key, index) => (
            <p key={key} className={index === visible - 1 ? 'text-brand-300' : undefined}>
              {t(key)}
            </p>
          ))}
          <span className="inline-block h-3 w-1.5 animate-pulse bg-brand-400 align-middle" />
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* rain: temporary pixel rain, drawn on the shared FX canvas engine.          */
/* -------------------------------------------------------------------------- */

type RainState = {
  width: number;
  height: number;
  columns: number;
  y: Float32Array;
  speed: Float32Array;
  trail: Int32Array;
  rng: () => number;
};

function buildRain(width: number, height: number): RainState {
  const columns = Math.max(1, Math.ceil(width / RAIN_CELL));
  const rng = mulberry32(0x9e3779b9);
  const y = new Float32Array(columns);
  const speed = new Float32Array(columns);
  const trail = new Int32Array(columns);
  for (let column = 0; column < columns; column++) {
    y[column] = rng() * height;
    speed[column] = 90 + rng() * 240;
    trail[column] = 3 + Math.floor(rng() * 5);
  }
  return {width, height, columns, y, speed, trail, rng};
}

export function RainOverlay({onDone}: {onDone: () => void}) {
  const {reduced} = useMotion();
  const stateRef = useRef<RainState | null>(null);

  useAutoDone(reduced ? 3500 : 7000, onDone);

  const frame = useCallback((fx: FxFrameContext) => {
    const {ctx, width, height} = fx;
    if (width < 2 || height < 2) return;
    let state = stateRef.current;
    if (!state || state.width !== width || state.height !== height) {
      state = buildRain(width, height);
      stateRef.current = state;
    }
    ctx.clearRect(0, 0, width, height);
    const size = Math.max(2, Math.round(3 * fx.detail));
    for (let column = 0; column < state.columns; column++) {
      if (fx.dt > 0 && !fx.reduced) state.y[column] += state.speed[column] * fx.dt;
      if (state.y[column] > height + state.trail[column] * RAIN_CELL) {
        state.y[column] = -state.rng() * height * 0.5;
        state.speed[column] = 90 + state.rng() * 240;
        state.trail[column] = 3 + Math.floor(state.rng() * 5);
      }
      const head = state.y[column];
      for (let index = 0; index < state.trail[column]; index++) {
        const y = head - index * RAIN_CELL;
        if (y < -RAIN_CELL || y > height) continue;
        ctx.globalAlpha = 0.8 * (1 - index / state.trail[column]);
        ctx.fillStyle = index === 0 ? fx.palette.accent : fx.palette.ink;
        ctx.fillRect(column * RAIN_CELL + 2, y, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }, []);

  return (
    <motion.div
      aria-hidden
      initial={{opacity: 0}}
      animate={{opacity: 0.85}}
      exit={{opacity: 0}}
      transition={{duration: reduced ? 0.08 : 0.3}}
      className="pointer-events-none fixed inset-0 z-[90]"
    >
      <FxCanvas id="easter-rain" frame={frame} maxDpr={2} ambient={false} />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* party: confetti on the same canvas engine (Konami lands here).             */
/* -------------------------------------------------------------------------- */

type Confetti = {x: number; y: number; vx: number; vy: number; size: number; color: string; alpha: number};
type PartyState = {width: number; height: number; pieces: Confetti[]; rng: () => number};

function buildParty(width: number, height: number): PartyState {
  const rng = mulberry32(0xc0ffee);
  const pieces: Confetti[] = [];
  for (let index = 0; index < 90; index++) {
    pieces.push({
      x: rng() * width,
      y: rng() * height,
      vx: (rng() - 0.5) * 40,
      vy: 50 + rng() * 130,
      size: 2 + Math.floor(rng() * 3),
      color: PARTY_COLORS[Math.floor(rng() * PARTY_COLORS.length)],
      alpha: 0.55 + rng() * 0.45,
    });
  }
  return {width, height, pieces, rng};
}

export function PartyOverlay({onDone}: {onDone: () => void}) {
  const {reduced} = useMotion();
  const stateRef = useRef<PartyState | null>(null);

  useAutoDone(reduced ? 1600 : 3000, onDone);

  const frame = useCallback((fx: FxFrameContext) => {
    const {ctx, width, height} = fx;
    if (width < 2 || height < 2) return;
    let state = stateRef.current;
    if (!state || state.width !== width || state.height !== height) {
      state = buildParty(width, height);
      stateRef.current = state;
    }
    ctx.clearRect(0, 0, width, height);
    for (const piece of state.pieces) {
      if (fx.dt > 0 && !fx.reduced) {
        piece.x += piece.vx * fx.dt;
        piece.y += piece.vy * fx.dt;
        if (piece.y > height + 8) {
          piece.y = -8;
          piece.x = state.rng() * width;
          piece.vy = 50 + state.rng() * 130;
        }
      }
      ctx.globalAlpha = piece.alpha;
      ctx.fillStyle = piece.color;
      ctx.fillRect(piece.x, piece.y, piece.size, piece.size * 2);
    }
    ctx.globalAlpha = 1;
  }, []);

  return (
    <motion.div
      aria-hidden
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: reduced ? 0.08 : 0.2}}
      className="pointer-events-none fixed inset-0 z-[90]"
    >
      <FxCanvas id="easter-party" frame={frame} maxDpr={2} ambient={false} />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* credits: the long scroll, or a compact card when motion is reduced.        */
/* -------------------------------------------------------------------------- */

export function CreditsOverlay({onDone}: {onDone: () => void}) {
  const t = useTranslations('easterEggs');
  const {reduced} = useMotion();

  useAutoDone(reduced ? 3200 : 12000, onDone);

  const lines = CREDIT_KEYS.map((key) => t(key));

  if (reduced) {
    return (
      <motion.div
        initial={{opacity: 0}}
        animate={{opacity: 1}}
        exit={{opacity: 0}}
        transition={{duration: 0.2}}
        className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-sm rounded-xl border border-white/10 bg-black/70 p-5 text-center backdrop-blur-sm">
          <p className="font-mono text-lg tracking-[0.2em] text-brand-300">{t('creditsTitle')}</p>
          <div className="mt-3 space-y-1 font-mono text-[11px] text-white/60">
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      aria-hidden
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: 0.3}}
      className="pointer-events-none fixed inset-0 z-[90] overflow-hidden bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        className="mx-auto w-full max-w-md px-6 text-center"
        initial={{y: '100vh'}}
        animate={{y: '-110vh'}}
        transition={{duration: 12, ease: 'linear'}}
      >
        <p className="font-mono text-2xl tracking-[0.3em] text-brand-300">{t('creditsTitle')}</p>
        <div className="mt-8 space-y-4 font-mono text-xs text-white/60">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="mt-10 text-[10px] uppercase tracking-[0.3em] text-white/30">esc</p>
      </motion.div>
    </motion.div>
  );
}
