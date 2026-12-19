'use client';

import {useEffect, useRef, type ReactNode} from 'react';
import {useMotion} from '@/hooks/use-motion';

// Scroll parallax for a single element: cheap, rAF-throttled and paused
// when the element is off screen.
export function Parallax({children, speed = 0.08, className}: {children: ReactNode; speed?: number; className?: string}) {
  const ref = useRef<HTMLDivElement>(null);
  const {reduced, quality} = useMotion();
  const factor = reduced ? 0.4 : quality === 'low' ? 0.6 : quality === 'medium' ? 0.8 : 1;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const effectiveSpeed = speed * factor;
    let frame = 0;
    let visible = false;

    function update() {
      frame = 0;
      if (!visible || !el) return;
      const rect = el.getBoundingClientRect();
      const offset = (rect.top + rect.height / 2 - window.innerHeight / 2) * -effectiveSpeed;
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) onScroll();
    });
    observer.observe(el);
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [speed, factor]);

  return (
    <div ref={ref} className={className} style={{willChange: 'transform'}}>
      {children}
    </div>
  );
}
