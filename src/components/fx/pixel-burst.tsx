'use client';

import {useEffect, useRef} from 'react';
import {useMotion} from '@/hooks/use-motion';
import type {MotionQuality} from '@/lib/motion';
import {fxBus} from './engine';

/**
 * Lightweight pixel debris on press. One fixed, pointer-transparent layer for
 * the whole site listens to `pointerdown` in the capture phase, finds the
 * nearest interactive element and spawns a handful of square particles with
 * the Web Animations API - no canvas, no per-button listeners, no React state
 * per click. Motion level, quality and the global FX switch are all honoured.
 */

const INTERACTIVE_SELECTOR = [
  'button',
  'a[href]',
  '[role="button"]',
  '[role="switch"]',
  '[role="tab"]',
  'summary',
  '[data-pixel-burst]',
].join(',');

const MAX_PARTICLES = 56;

const COUNT_BY_QUALITY: Record<MotionQuality, number> = {high: 7, medium: 6, low: 5};

type BurstSettings = {
  reduced: boolean;
  durationScale: number;
  quality: MotionQuality;
};

function spawnBurst(layer: HTMLDivElement, x: number, y: number, settings: BurstSettings): void {
  const {reduced, durationScale, quality} = settings;
  // Minimal motion keeps a tiny, quick flicker instead of the full scatter.
  const count = reduced ? 4 : COUNT_BY_QUALITY[quality];
  const spread = reduced ? 8 : 22 + 10 * (quality === 'high' ? 1 : quality === 'medium' ? 0.7 : 0.45);
  const duration = (reduced ? 180 : 420) * durationScale;

  for (let i = 0; i < count; i++) {
    if (layer.childElementCount >= MAX_PARTICLES) layer.firstElementChild?.remove();
    const particle = document.createElement('span');
    const size = reduced ? 2 : i % 3 === 0 ? 3 : 2;
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.8;
    const distance = spread * (0.5 + Math.random() * 0.7);
    const dx = Math.cos(angle) * distance;
    // Gravity: debris always ends a little lower than it started.
    const dy = Math.sin(angle) * distance + (reduced ? 0 : 8 + Math.random() * 8);
    particle.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${
      i % 4 === 0 ? 'var(--ink-2)' : 'var(--signal)'
    };pointer-events:none;will-change:transform,opacity;`;
    layer.appendChild(particle);
    if (typeof particle.animate !== 'function') {
      particle.remove();
      return;
    }
    const animation = particle.animate(
      [
        {transform: 'translate(-50%, -50%) scale(1)', opacity: 0.9},
        {
          transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(0.4)`,
          opacity: 0,
        },
      ],
      {
        duration,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      },
    );
    animation.onfinish = () => particle.remove();
    animation.oncancel = () => particle.remove();
  }
}

export function PixelBurst() {
  const layerRef = useRef<HTMLDivElement>(null);
  const {reduced, durationScale, quality} = useMotion();

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const onPointerDown = (event: PointerEvent): void => {
      if (!event.isPrimary) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!fxBus.enabled) return;
      const target = event.target instanceof Element ? event.target.closest(INTERACTIVE_SELECTOR) : null;
      if (!target) return;
      if (
        target.closest('[aria-disabled="true"], [disabled], [data-pixel-burst="off"]') ||
        target.matches(':disabled')
      ) {
        return;
      }
      spawnBurst(layer, event.clientX, event.clientY, {reduced, durationScale, quality});
    };

    window.addEventListener('pointerdown', onPointerDown, {capture: true, passive: true});
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, {capture: true});
      layer.replaceChildren();
    };
  }, [reduced, durationScale, quality]);

  return (
    <div
      ref={layerRef}
      aria-hidden
      data-pixel-burst-layer
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
    />
  );
}
