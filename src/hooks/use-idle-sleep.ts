'use client';

import {useEffect, useRef, useState} from 'react';

/** How long the page must stay untouched before the mascot falls asleep. */
export const IDLE_SLEEP_MS = 60_000;
const STRETCH_MS = 720;

// Every event that counts as "the visitor is still here". Listeners are
// passive: the handler only records a timestamp.
const ACTIVITY_EVENTS = [
  'pointermove',
  'pointerdown',
  'wheel',
  'scroll',
  'keydown',
  'touchstart',
  'click',
] as const;

export type IdleSleepState = {
  asleep: boolean;
  /** True for the short stretch animation right after waking up. */
  stretching: boolean;
};

/**
 * One idle timer for the whole page. Activity listeners never reset the timer
 * themselves; they only record the last interaction, and the single timeout
 * re-arms for the remainder when it fires early. That keeps pointermove free
 * of timer churn and idle time free of per-frame work.
 *
 * A hidden document never falls asleep, and coming back to the tab restarts
 * the countdown instead of resuming it.
 */
export function useIdleSleep(idleMs: number = IDLE_SLEEP_MS, enabled = true): IdleSleepState {
  const [asleep, setAsleep] = useState(false);
  const [stretching, setStretching] = useState(false);
  const stretchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = Date.now();
    let sleeping = false;

    function arm(delay: number) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(onTimeout, Math.max(delay, 250));
    }

    function onTimeout() {
      timer = null;
      if (document.hidden) return;
      const idle = Date.now() - last;
      if (idle < idleMs) {
        arm(idleMs - idle);
        return;
      }
      sleeping = true;
      setAsleep(true);
    }

    function onActivity() {
      last = Date.now();
      if (sleeping) {
        sleeping = false;
        setAsleep(false);
        setStretching(true);
        if (stretchTimer.current) clearTimeout(stretchTimer.current);
        stretchTimer.current = setTimeout(() => {
          stretchTimer.current = null;
          setStretching(false);
        }, STRETCH_MS);
        arm(idleMs);
      } else if (!timer) {
        arm(idleMs);
      }
    }

    function onVisibility() {
      last = Date.now();
      if (document.hidden) {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        return;
      }
      if (sleeping) {
        sleeping = false;
        setAsleep(false);
      }
      arm(idleMs);
    }

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, {passive: true});
    }
    document.addEventListener('visibilitychange', onVisibility);
    arm(idleMs);

    return () => {
      for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, onActivity);
      document.removeEventListener('visibilitychange', onVisibility);
      if (timer) clearTimeout(timer);
      if (stretchTimer.current) {
        clearTimeout(stretchTimer.current);
        stretchTimer.current = null;
      }
    };
  }, [idleMs, enabled]);

  return {asleep, stretching};
}
