'use client';

import {useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Eraser, FlipHorizontal2, Sparkles} from 'lucide-react';
import {SectionHeading} from '@/components/ui/section-heading';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

const W = 128;
const H = 72;

// A tiny dither painting toy: low-resolution canvas, nearest-neighbour upscale,
// optional mirror symmetry. No animation loop runs while nobody draws.
export function Playground() {
  const t = useTranslations('playground');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [brush, setBrush] = useState(2);
  const [mirror, setMirror] = useState(true);

  function paint(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * W);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * H);
    const accent = getComputedStyle(canvas).getPropertyValue('--accent-rgb').trim() || '16, 185, 129';
    ctx.fillStyle = `rgb(${accent})`;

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
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, W, H);
  }

  return (
    <section id="playground" className="py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <AnimatedReveal variant="scale">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-white/35">{t('brush')}</span>
              {[1, 2, 3, 5].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setBrush(size)}
                  aria-pressed={brush === size}
                  className={`h-7 w-7 rounded-md border font-mono text-xs transition-colors ${
                    brush === size
                      ? 'border-brand-400/50 bg-brand-400/15 text-brand-400'
                      : 'border-white/10 text-white/40 hover:border-white/25 hover:text-white/70'
                  }`}
                >
                  {size}
                </button>
              ))}
              <span className="mx-2 hidden h-4 w-px bg-white/10 sm:block" />
              <button
                type="button"
                onClick={() => setMirror((value) => !value)}
                aria-pressed={mirror}
                className={`flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors ${
                  mirror
                    ? 'border-brand-400/50 bg-brand-400/15 text-brand-400'
                    : 'border-white/10 text-white/40 hover:border-white/25 hover:text-white/70'
                }`}
              >
                <FlipHorizontal2 size={12} />
                {t('mirror')}
              </button>
              <button
                type="button"
                onClick={clear}
                className="flex h-7 items-center gap-1.5 rounded-md border border-white/10 px-2.5 text-xs text-white/40 transition-colors hover:border-white/25 hover:text-white/70"
              >
                <Eraser size={12} />
                {t('clear')}
              </button>
              <span className="ml-auto hidden items-center gap-1.5 font-mono text-[11px] text-white/25 sm:flex">
                <Sparkles size={11} />
                {t('hint')}
              </span>
            </div>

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
              className="playground-canvas block aspect-[16/9] w-full touch-none rounded-lg border border-white/[0.06] bg-black/40"
            />
          </div>
        </AnimatedReveal>
      </div>
    </section>
  );
}
