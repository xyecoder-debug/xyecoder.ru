'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {unlockAchievement} from './achievements';

const SPARKS_PER_BURST = 9;
const BURST_LIFE_MS = 700;
const MAX_BURSTS = 4;

// Double clicks over anything that already reacts (or takes text) stay untouched.
const INTERACTIVE_SELECTOR = [
  'a',
  'button',
  'input',
  'textarea',
  'select',
  'option',
  'label',
  'summary',
  'video',
  'audio',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="radio"]',
  '[role="checkbox"]',
  '[role="slider"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[contenteditable="true"]',
  '[data-egg-ignore]',
].join(',');

const SPARK_COLORS = ['var(--signal)', 'var(--signal)', 'var(--ink-1)', 'var(--ink-3)'];

type Spark = {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
};

type Burst = {id: number; x: number; y: number; sparks: Spark[]};

let seed = 0;

function buildBurst(x: number, y: number): Burst {
  seed += 1;
  const sparks = Array.from({length: SPARKS_PER_BURST}, (_, index): Spark => {
    const angle = (Math.PI * 2 * index) / SPARKS_PER_BURST + Math.random() * 0.7;
    const distance = 15 + Math.random() * 27;
    return {
      id: seed * 100 + index,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - 6,
      size: 2 + Math.floor(Math.random() * 3),
      color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
      delay: Math.random() * 50,
      duration: 420 + Math.random() * 200,
    };
  });
  return {id: seed, x, y, sparks};
}

/**
 * Pixel sparks at the double-click point. Each burst is a few absolutely
 * positioned squares with a CSS flight animation; a single timer per burst
 * removes it from the DOM, and unmounting clears those timers.
 */
export function SparkBurst() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    let fired = false;

    function onDoubleClick(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) return;
      const burst = buildBurst(event.clientX, event.clientY);
      setBursts((current) => [...current.slice(-(MAX_BURSTS - 1)), burst]);
      const timer = setTimeout(() => {
        pending.delete(timer);
        setBursts((current) => current.filter((item) => item.id !== burst.id));
      }, BURST_LIFE_MS);
      pending.add(timer);
      if (!fired) {
        fired = true;
        unlockAchievement('spark');
      }
    }

    window.addEventListener('dblclick', onDoubleClick);
    return () => {
      window.removeEventListener('dblclick', onDoubleClick);
      for (const timer of pending) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  return (
    <div aria-hidden data-spark-layer className="spark-layer">
      {bursts.map((burst) => (
        <div key={burst.id} className="spark-burst" style={{left: burst.x, top: burst.y}}>
          <span className="spark-core" />
          {burst.sparks.map((spark) => (
            <span
              key={spark.id}
              className="spark"
              style={
                {
                  '--spark-x': `${spark.x.toFixed(1)}px`,
                  '--spark-y': `${spark.y.toFixed(1)}px`,
                  width: spark.size,
                  height: spark.size,
                  background: spark.color,
                  animationDelay: `${spark.delay}ms`,
                  animationDuration: `${spark.duration}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ))}
    </div>
  );
}
