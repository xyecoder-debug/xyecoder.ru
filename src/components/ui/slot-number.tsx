'use client';

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';
import {useMotion} from '@/hooks/use-motion';
import {unlockAchievement} from '@/components/easter-eggs/achievements';
import {SLOT_STRIP, parseSlotValue, slotSettleIndex} from '@/lib/slots';
import {cn} from '@/lib/utils';

// One roll lasts ~700ms: 560ms per column plus a capped left-to-right stagger.
const ROLL_MS = 560;
const STAGGER_MS = 35;
const STAGGER_MAX_MS = 120;
const SETTLE_MS = 60;
const ANNOUNCE_MS = 40;

type SlotNumberProps = {
  /** Formatted value, already localized by the caller. */
  value: string;
  /** Optional name read with the value in the live announcement. */
  label?: string;
  className?: string;
};

/**
 * A stat number that spins like a slot machine when clicked and settles back
 * on its real value. Non-digits stay put, the digit window is sized by an
 * invisible copy of the value so nothing shifts, and the true value is always
 * in the DOM for assistive tech (announced once per roll through aria-live).
 * Under reduced motion the roll is skipped entirely.
 */
export function SlotNumber({value, label, className}: SlotNumberProps) {
  const {reduced} = useMotion();
  const [roll, setRoll] = useState(0); // 0 = settled; a counter restarts the roll
  const [announcement, setAnnouncement] = useState('');
  const rollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chars = parseSlotValue(value);
  const digitCount = chars.reduce((count, entry) => (entry.digit === null ? count : count + 1), 0);
  const spinDuration = ROLL_MS + Math.min(digitCount * STAGGER_MS, STAGGER_MAX_MS);

  const clearTimers = useCallback(() => {
    if (rollTimer.current) {
      clearTimeout(rollTimer.current);
      rollTimer.current = null;
    }
    if (announceTimer.current) {
      clearTimeout(announceTimer.current);
      announceTimer.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const announce = useCallback(() => {
    const text = label ? `${label}: ${value}` : value;
    // Clear first: a repeated value still changes the live region twice.
    setAnnouncement('');
    if (announceTimer.current) clearTimeout(announceTimer.current);
    announceTimer.current = setTimeout(() => {
      setAnnouncement(text);
      announceTimer.current = null;
    }, ANNOUNCE_MS);
  }, [label, value]);

  const spin = useCallback(() => {
    unlockAchievement('slots');
    if (reduced) {
      announce();
      return;
    }
    clearTimers();
    setRoll((count) => count + 1);
    rollTimer.current = setTimeout(() => {
      setRoll(0);
      announce();
      rollTimer.current = null;
    }, spinDuration + SETTLE_MS);
  }, [reduced, announce, clearTimers, spinDuration]);

  let digitOrder = 0;

  return (
    <span className={cn('slot-number inline-flex items-baseline', className)}>
      <button
        type="button"
        onClick={spin}
        className="slot-trigger cursor-pointer rounded-sm border-0 bg-transparent p-0 text-inherit focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal"
      >
        <span aria-hidden className="inline-flex items-baseline">
          {chars.map((entry, index) => {
            if (entry.digit === null) {
              return (
                <span key={index} className="whitespace-pre">
                  {entry.char}
                </span>
              );
            }
            const delay = Math.min(digitOrder * STAGGER_MS, STAGGER_MAX_MS);
            digitOrder += 1;
            return (
              <span
                key={index}
                className="slot-digit"
                style={{'--slot-delay': `${delay}ms`} as CSSProperties}
              >
                <span className={roll > 0 ? 'invisible' : undefined}>{entry.char}</span>
                {roll > 0 && (
                  <span key={roll} className="slot-window">
                    <span
                      className="slot-strip"
                      style={{'--slot-end': `${-slotSettleIndex(entry.digit)}em`} as CSSProperties}
                    >
                      {SLOT_STRIP.map((digit, stripIndex) => (
                        <span key={stripIndex} className="slot-strip-digit">
                          {digit}
                        </span>
                      ))}
                    </span>
                  </span>
                )}
              </span>
            );
          })}
        </span>
        <span className="sr-only">{value}</span>
      </button>
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </span>
  );
}
