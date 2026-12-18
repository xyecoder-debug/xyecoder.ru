'use client';

import {useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Eraser, FlipHorizontal2, Pause, Play, Sparkles} from 'lucide-react';

const controlClass =
  'flex h-7 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors';
const idleControl = 'border-white/10 text-white/40 hover:border-white/25 hover:text-white/70';
const activeControl = 'border-brand-400/50 bg-brand-400/15 text-brand-400';

function accentOf(canvas: HTMLCanvasElement) {
  return getComputedStyle(canvas).getPropertyValue('--accent-rgb').trim() || '16, 185, 129';
}

function Experiment({
  index,
  title,
  text,
  hint,
  controls,
  children,
}: {
  index: string;
  title: string;
  text: string;
  hint?: string;
  controls?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article className="grid gap-6 border-t border-white/10 pt-10 lg:grid-cols-12 lg:gap-8">
      <header className="lg:col-span-4">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-[10px] tracking-[0.2em] text-brand-400">{index}</span>
          <h2 className="text-2xl font-semibold tracking-[-0.03em]">{title}</h2>
        </div>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/50">{text}</p>
        {hint && (
          <p className="mt-4 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
            <Sparkles className="h-3 w-3" />
            {hint}
          </p>
        )}
      </header>
      <div className="lg:col-span-8">
        <div className="border border-white/10 bg-white/[0.015] p-3 sm:p-4">
          {controls && <div className="mb-3 flex flex-wrap items-center gap-2">{controls}</div>}
          {children}
        </div>
      </div>
    </article>
  );
}

function DitherExperiment() {
  const t = useTranslations('playground');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [brush, setBrush] = useState(2);
  const [mirror, setMirror] = useState(true);
  const [dirty, setDirty] = useState(false);

  const W = 128;
  const H = 72;

  function paint(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    setDirty(true);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * W);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * H);
    ctx.fillStyle = `rgb(${accentOf(canvas)})`;

    const dot = (px: number, py: number) => {
      for (let dy = -brush; dy <= brush; dy++) {
        for (let dx = -brush; dx <= brush; dx++) {
          if (dx * dx + dy * dy <= brush * brush + 1) ctx.fillRect(px + dx, py + dy, 1, 1);
        }
      }
    };
    dot(x, y);
    if (mirror) dot(W - 1 - x, y);
  }

  function clear() {
    canvasRef.current?.getContext('2d')?.clearRect(0, 0, W, H);
    setDirty(false);
  }

  return (
    <Experiment
      index="01"
      title={t('ditherTitle')}
      text={t('ditherText')}
      hint={t('hint')}
      controls={
        <>
          <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/30">{t('brush')}</span>
          {[1, 2, 3, 5].map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => setBrush(size)}
              aria-pressed={brush === size}
              className={`${controlClass} ${brush === size ? activeControl : idleControl} w-7 justify-center px-0`}
            >
              {size}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-white/10" />
          <button type="button" onClick={() => setMirror((value) => !value)} aria-pressed={mirror} className={`${controlClass} ${mirror ? activeControl : idleControl}`}>
            <FlipHorizontal2 className="h-3 w-3" />
            {t('mirror')}
          </button>
          <button type="button" onClick={clear} className={`${controlClass} ${idleControl}`}>
            <Eraser className="h-3 w-3" />
            {t('clear')}
          </button>
        </>
      }
    >
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          aria-label={t('canvasLabel')}
          onPointerDown={(event) => {
            drawing.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            paint(event);
          }}
          onPointerMove={paint}
          onPointerUp={() => {
            drawing.current = false;
          }}
          onPointerCancel={() => {
            drawing.current = false;
          }}
          className="playground-canvas block aspect-[2/1] w-full touch-none border border-white/[0.06] bg-black/40"
        />
        {!dirty && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            {t('drawHere')}
          </span>
        )}
      </div>
    </Experiment>
  );
}

function GravityExperiment() {
  const t = useTranslations('playground');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({x: 0, y: 0, active: false});
  const [attract, setAttract] = useState(true);
  const [running, setRunning] = useState(true);
  const attractRef = useRef(true);
  const runningRef = useRef(true);

  useEffect(() => {
    attractRef.current = attract;
  }, [attract]);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const W = 160;
    const H = 90;
    canvas.width = W;
    canvas.height = H;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const particles = Array.from({length: 110}, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: 0,
      vy: 0,
    }));
    let frame = 0;
    let visible = false;
    let last = performance.now();

    function draw(dt: number) {
      ctx!.globalCompositeOperation = 'destination-out';
      ctx!.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx!.fillRect(0, 0, W, H);
      ctx!.globalCompositeOperation = 'source-over';
      ctx!.fillStyle = `rgb(${accentOf(canvas!)})`;

      for (const particle of particles) {
        if (pointer.current.active) {
          const dx = pointer.current.x - particle.x;
          const dy = pointer.current.y - particle.y;
          const force = (attractRef.current ? 1 : -1) * 320 / (dx * dx + dy * dy + 60);
          particle.vx += dx * force * dt;
          particle.vy += dy * force * dt;
        }
        particle.vx *= 0.985;
        particle.vy *= 0.985;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        if (particle.x < 0) particle.x += W;
        if (particle.x >= W) particle.x -= W;
        if (particle.y < 0) particle.y += H;
        if (particle.y >= H) particle.y -= H;
        ctx!.fillRect(particle.x | 0, particle.y | 0, 1, 1);
      }

      if (pointer.current.active) {
        ctx!.fillStyle = `rgba(${accentOf(canvas!)}, 0.4)`;
        ctx!.fillRect(pointer.current.x - 2, pointer.current.y, 5, 1);
        ctx!.fillRect(pointer.current.x, pointer.current.y - 2, 1, 5);
      }
    }

    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || !runningRef.current) return;
      const dt = Math.min(2, (now - last) / 16.7);
      last = now;
      draw(dt);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(canvas);

    if (reduced) {
      draw(1);
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <Experiment
      index="02"
      title={t('gravityTitle')}
      text={t('gravityText')}
      controls={
        <>
          <button
            type="button"
            onClick={() => setAttract((value) => !value)}
            aria-pressed={attract}
            className={`${controlClass} ${attract ? activeControl : idleControl}`}
          >
            {attract ? t('attract') : t('repel')}
          </button>
          <button type="button" onClick={() => setRunning((value) => !value)} aria-pressed={!running} className={`${controlClass} ${running ? idleControl : activeControl}`}>
            {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {running ? t('pause') : t('play')}
          </button>
        </>
      }
    >
      <canvas
        ref={canvasRef}
        aria-label={t('gravityCanvasLabel')}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          pointer.current = {
            x: ((event.clientX - rect.left) / rect.width) * 160,
            y: ((event.clientY - rect.top) / rect.height) * 90,
            active: true,
          };
        }}
        onPointerLeave={() => {
          pointer.current.active = false;
        }}
        className="block aspect-[16/9] w-full touch-none border border-white/[0.06] bg-black/40"
      />
    </Experiment>
  );
}

function SignalExperiment() {
  const t = useTranslations('playground');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({x: 0.5, y: 0.5, active: false});
  const [running, setRunning] = useState(true);
  const runningRef = useRef(true);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const W = 180;
    const H = 60;
    canvas.width = W;
    canvas.height = H;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let phase = 0;
    let frame = 0;
    let visible = false;
    let last = performance.now();

    function draw(dt: number) {
      phase += dt * 0.06;
      ctx!.globalCompositeOperation = 'destination-out';
      ctx!.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx!.fillRect(0, 0, W, H);
      ctx!.globalCompositeOperation = 'source-over';

      const amp = pointer.current.active ? 6 + pointer.current.y * (H / 2 - 12) : 18;
      const freq = pointer.current.active ? 0.04 + pointer.current.x * 0.14 : 0.08;
      ctx!.fillStyle = `rgb(${accentOf(canvas!)})`;
      for (let x = 0; x < W; x++) {
        const envelope = Math.sin((x / W) * Math.PI);
        const y = H / 2 + Math.sin(x * freq + phase * 4) * amp * envelope * (0.7 + 0.3 * Math.sin(x * 0.03 + phase));
        ctx!.fillRect(x, y | 0, 1, 1);
      }
      ctx!.fillStyle = `rgba(${accentOf(canvas!)}, 0.25)`;
      ctx!.fillRect(0, H / 2, W, 1);
    }

    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || !runningRef.current) return;
      const dt = Math.min(2, (now - last) / 16.7);
      last = now;
      draw(dt);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(canvas);

    if (reduced) {
      draw(1);
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <Experiment
      index="03"
      title={t('signalTitle')}
      text={t('signalText')}
      controls={
        <button type="button" onClick={() => setRunning((value) => !value)} aria-pressed={!running} className={`${controlClass} ${running ? idleControl : activeControl}`}>
          {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          {running ? t('pause') : t('play')}
        </button>
      }
    >
      <canvas
        ref={canvasRef}
        aria-label={t('signalCanvasLabel')}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          pointer.current = {
            x: (event.clientX - rect.left) / rect.width,
            y: (event.clientY - rect.top) / rect.height,
            active: true,
          };
        }}
        onPointerLeave={() => {
          pointer.current.active = false;
        }}
        className="block aspect-[3/1] w-full touch-none border border-white/[0.06] bg-black/40"
      />
    </Experiment>
  );
}

export function Experiments() {
  return (
    <div className="space-y-14">
      <DitherExperiment />
      <GravityExperiment />
      <SignalExperiment />
    </div>
  );
}
