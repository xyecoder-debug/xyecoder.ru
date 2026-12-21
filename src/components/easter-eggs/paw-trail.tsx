'use client';

import {useEffect, useRef} from 'react';
import {useMotion} from '@/hooks/use-motion';
import {unlockAchievement} from './achievements';

const MAX_PRINTS = 24;
const STEP_PX = 26;
const TOUCH_STEP_PX = 34;
const MAX_STEPS = 6;

// 7x7 pixel paw on the same chunky grid as the cat: three toes over a pad.
const PAW_SVG =
  '<svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><g fill="currentColor"><rect x="1" y="1" width="1" height="1"/><rect x="3" y="0" width="1" height="1"/><rect x="5" y="1" width="1" height="1"/><rect x="2" y="3" width="3" height="2"/><rect x="1" y="4" width="1" height="1"/><rect x="5" y="4" width="1" height="1"/></g></svg>';

/**
 * A trail of fading pixel paw prints behind the pointer: fine pointers walk on
 * pointermove, touch devices print on tap and drag. Prints are plain DOM nodes
 * with a CSS fade that removes itself on `animationend`; the node count is
 * capped, spawns are distance-gated and coalesced in one rAF, so a fast flick
 * costs a handful of nodes, never a per-frame loop.
 */
export function PawTrail() {
  const {reduced} = useMotion();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (reduced) return;
    // Typed local: TypeScript drops the ref narrowing inside nested functions.
    const layer: HTMLDivElement = container;

    let frame = 0;
    let pending: {x: number; y: number; step: number} | null = null;
    let lastX: number | null = null;
    let lastY = 0;
    let side = 0;
    let fired = false;

    function spawn(x: number, y: number, angle: number) {
      const print = document.createElement('span');
      print.className = 'paw-print';
      print.setAttribute('aria-hidden', 'true');
      print.style.left = `${x}px`;
      print.style.top = `${y}px`;
      print.style.transform = `rotate(${angle}deg)`;
      const glyph = document.createElement('span');
      glyph.className = 'paw-print-glyph';
      // Constant markup, never user input.
      glyph.innerHTML = PAW_SVG;
      glyph.addEventListener('animationend', () => print.remove(), {once: true});
      print.append(glyph);
      layer.append(print);
      while (layer.childElementCount > MAX_PRINTS) layer.firstElementChild?.remove();
      if (!fired) {
        fired = true;
        unlockAchievement('paw');
      }
    }

    function flush() {
      frame = 0;
      const point = pending;
      pending = null;
      if (!point) return;
      if (lastX === null) {
        lastX = point.x;
        lastY = point.y;
        return;
      }
      const dx = point.x - lastX;
      const dy = point.y - lastY;
      const distance = Math.hypot(dx, dy);
      if (distance < point.step) return;
      const ux = dx / distance;
      const uy = dy / distance;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      const count = Math.min(MAX_STEPS, Math.floor(distance / point.step));
      for (let index = 1; index <= count; index++) {
        side = side === 0 ? 1 : 0;
        const offset = side === 0 ? -4 : 4;
        spawn(
          lastX + ux * point.step * index - uy * offset,
          lastY + uy * point.step * index + ux * offset,
          angle + offset * 2,
        );
      }
      lastX += ux * point.step * count;
      lastY += uy * point.step * count;
    }

    function queue(x: number, y: number, step: number) {
      pending = {x, y, step};
      if (!frame) frame = requestAnimationFrame(flush);
    }

    function onPointerMove(event: PointerEvent) {
      // Touch is handled by the touch listeners below, so a drag never prints twice.
      if (event.pointerType === 'touch') return;
      queue(event.clientX, event.clientY, STEP_PX);
    }

    function onTouchStart(event: TouchEvent) {
      const touch = event.touches[0];
      if (!touch) return;
      lastX = touch.clientX;
      lastY = touch.clientY;
      side = side === 0 ? 1 : 0;
      spawn(touch.clientX, touch.clientY, side === 0 ? -12 : 12);
    }

    function onTouchMove(event: TouchEvent) {
      const touch = event.touches[0];
      if (!touch) return;
      queue(touch.clientX, touch.clientY, TOUCH_STEP_PX);
    }

    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('touchstart', onTouchStart, {passive: true});
    window.addEventListener('touchmove', onTouchMove, {passive: true});
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reduced]);

  return <div ref={containerRef} aria-hidden data-paw-trail className="paw-trail" />;
}
