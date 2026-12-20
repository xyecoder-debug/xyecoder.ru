'use client';

import {useCallback, useRef} from 'react';
import type {MotionQuality} from '@/lib/motion';
import {mulberry32, wrap} from '@/lib/fx/math';
import {createParticleField, repelParticles, stepParticleField, type ParticleField} from '@/lib/fx/particles';
import {FxCanvas} from './fx-canvas';
import type {FxFrameContext} from './engine';

const SEED = 0x4e4554;
const EDGE_MARGIN = 32;
const LINK_RADIUS = 150;
const POINTER_RADIUS = 190;
const TAU = Math.PI * 2;

type NetworkState = {
  width: number;
  height: number;
  dpr: number;
  quality: MotionQuality;
  count: number;
  field: ParticleField;
  pointerX: number;
  pointerY: number;
  pointerStrength: number;
  pulse: number;
};

/**
 * Particle budget for the single global canvas: scales with the viewport area
 * and the motion quality. Pure so the budget is covered by unit tests.
 */
export function particleCountFor(quality: MotionQuality, width: number, height: number): number {
  const area = Math.max(1, width * height);
  const base = area / 21000;
  const scale = quality === 'high' ? 1 : quality === 'medium' ? 0.72 : 0.48;
  return Math.max(20, Math.min(96, Math.round(base * scale)));
}

function buildState(width: number, height: number, dpr: number, quality: MotionQuality): NetworkState {
  const count = particleCountFor(quality, width, height);
  const rng = mulberry32(SEED);
  const field = createParticleField(count, rng);
  // The shared field starts in unit space; stretch it to the viewport and turn
  // the tiny unit velocities into a slow pixel-per-second drift.
  for (let i = 0; i < count; i++) {
    field.x[i] *= width;
    field.y[i] *= height;
    field.vx[i] *= width;
    field.vy[i] *= height;
  }
  return {
    width,
    height,
    dpr,
    quality,
    count,
    field,
    pointerX: -1e4,
    pointerY: -1e4,
    pointerStrength: 0,
    pulse: 0,
  };
}

function paintNetwork(
  ctx: CanvasRenderingContext2D,
  state: NetworkState,
  palette: FxFrameContext['palette'],
  pointerX: number,
  pointerY: number,
  pointerStrength: number,
): void {
  const {count, x, y} = state.field;
  const radiusSq = LINK_RADIUS * LINK_RADIUS;
  const band1 = radiusSq * 0.35;

  // Links are batched into two alpha bands: one stroke call per band.
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = palette.ink;
  for (let band = 0; band < 2; band++) {
    ctx.globalAlpha = 0.045 + band * 0.06;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const xi = x[i];
      const yi = y[i];
      for (let j = i + 1; j < count; j++) {
        const dx = xi - x[j];
        const dy = yi - y[j];
        const distanceSq = dx * dx + dy * dy;
        if (distanceSq >= radiusSq) continue;
        const bucket = distanceSq < band1 ? 1 : 0;
        if (bucket !== band) continue;
        ctx.moveTo(xi, yi);
        ctx.lineTo(x[j], y[j]);
      }
    }
    ctx.stroke();
  }

  if (pointerStrength > 0.01) {
    ctx.globalAlpha = 0.16 * pointerStrength;
    ctx.strokeStyle = palette.accent;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const dx = x[i] - pointerX;
      const dy = y[i] - pointerY;
      if (dx * dx + dy * dy >= radiusSq) continue;
      ctx.moveTo(pointerX, pointerY);
      ctx.lineTo(x[i], y[i]);
    }
    ctx.stroke();

    ctx.globalAlpha = 0.6 * pointerStrength;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(pointerX, pointerY, 2.4, 0, TAU);
    ctx.fill();
  }

  // Nodes: one path for the ink majority, one for the accent minority.
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    if (i % 7 === 0) continue;
    ctx.moveTo(x[i] + 1.1, y[i]);
    ctx.arc(x[i], y[i], 1.1, 0, TAU);
  }
  ctx.fill();

  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.55 + state.pulse * 0.3;
  ctx.beginPath();
  for (let i = 0; i < count; i += 7) {
    ctx.moveTo(x[i] + 1.5, y[i]);
    ctx.arc(x[i], y[i], 1.5, 0, TAU);
  }
  ctx.fill();
}

/**
 * The one ambient canvas of the site: a slow particle network with dynamic
 * links and a smooth pointer/touch reaction. It is fixed to the viewport, so
 * the field is continuous at every scroll depth - there is nothing to restart.
 */
export function GlobalBackground({className}: {className?: string}) {
  const stateRef = useRef<NetworkState | null>(null);
  const pulseRef = useRef(0);

  const onPulse = useCallback(() => {
    pulseRef.current = 1;
  }, []);

  const frame = useCallback((fx: FxFrameContext) => {
    const {ctx, width, height} = fx;
    if (width < 2 || height < 2) return;

    let state = stateRef.current;
    if (
      !state ||
      state.width !== width ||
      state.height !== height ||
      state.dpr !== fx.dpr ||
      state.quality !== fx.quality
    ) {
      state = buildState(width, height, fx.dpr, fx.quality);
      stateRef.current = state;
    }

    const field = state.field;

    if (fx.dt > 0) {
      const dt = fx.dt;
      const inside = fx.pointer.inside;
      const follow = 1 - Math.exp(-10 * dt);
      if (inside) {
        state.pointerX = state.pointerX < -1000 ? fx.pointer.x : state.pointerX + (fx.pointer.x - state.pointerX) * follow;
        state.pointerY = state.pointerY < -1000 ? fx.pointer.y : state.pointerY + (fx.pointer.y - state.pointerY) * follow;
      }
      const targetStrength = inside ? 1 : 0;
      state.pointerStrength += (targetStrength - state.pointerStrength) * (1 - Math.exp(-6 * dt));

      if (state.pointerStrength > 0.01) {
        repelParticles(field, state.pointerX, state.pointerY, POINTER_RADIUS, 90 * state.pointerStrength, dt);
      }

      if (pulseRef.current > 0) {
        state.pulse = Math.max(state.pulse, pulseRef.current);
        pulseRef.current = 0;
      }
      if (state.pulse > 0.005) {
        const cx = width / 2;
        const cy = height / 2;
        for (let i = 0; i < state.count; i++) {
          const dx = field.x[i] - cx;
          const dy = field.y[i] - cy;
          const distance = Math.max(1, Math.hypot(dx, dy));
          const force = state.pulse * 140 * dt;
          field.vx[i] += (dx / distance) * force;
          field.vy[i] += (dy / distance) * force;
        }
        state.pulse *= Math.exp(-2.4 * dt);
      }

      stepParticleField(field, dt, 0.5);
      // A gentle seeded wander keeps the field alive after damping.
      for (let i = 0; i < state.count; i++) {
        const phase = field.seed[i] * TAU + fx.time * 0.25;
        field.vx[i] += Math.cos(phase) * 2.2 * dt;
        field.vy[i] += Math.sin(phase) * 2.2 * dt;
        field.x[i] = wrap(field.x[i] + EDGE_MARGIN, width + EDGE_MARGIN * 2) - EDGE_MARGIN;
        field.y[i] = wrap(field.y[i] + EDGE_MARGIN, height + EDGE_MARGIN * 2) - EDGE_MARGIN;
      }
    }

    ctx.clearRect(0, 0, width, height);
    paintNetwork(
      ctx,
      state,
      fx.palette,
      state.pointerX,
      state.pointerY,
      fx.reduced ? 0 : state.pointerStrength,
    );
  }, []);

  return (
    <div className={`pointer-events-none fixed inset-0 z-0 ${className ?? ''}`} data-global-background>
      <FxCanvas id="global-network" frame={frame} maxDpr={0.75} maxFps={45} onPulse={onPulse} />
    </div>
  );
}
