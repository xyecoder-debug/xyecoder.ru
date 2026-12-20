'use client';

import {useEffect} from 'react';

// One passive listener drives the pointer highlight of every [data-spotlight]
// card, so adding cards costs no extra listeners or React renders.
export function SpotlightTracker() {
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) {
      return;
    }

    let current: HTMLElement | null = null;
    let pending: PointerEvent | null = null;
    let frame = 0;

    function apply() {
      frame = 0;
      const event = pending;
      pending = null;
      if (!event) return;
      const target = (event.target as Element | null)?.closest?.('[data-spotlight]') as HTMLElement | null;
      if (target !== current) {
        if (current) current.removeAttribute('data-spotlight-active');
        current = target;
        if (current) current.setAttribute('data-spotlight-active', '');
      }
      if (current) {
        const rect = current.getBoundingClientRect();
        current.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
        current.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
      }
    }

    function onPointerMove(event: PointerEvent) {
      // Touch has no hover state; the coarse-pointer check above misses
      // hybrid laptops, so ignore touch pointers explicitly.
      if (event.pointerType === 'touch') return;
      pending = event;
      if (!frame) frame = requestAnimationFrame(apply);
    }

    document.addEventListener('pointermove', onPointerMove, {passive: true});
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
