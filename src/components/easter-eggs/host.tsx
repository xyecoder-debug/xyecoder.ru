'use client';

import {useCallback, useEffect, useState} from 'react';
import {AnimatePresence} from 'framer-motion';
import {EASTER_EGG_EVENT, isEasterEggId, type EasterEggId} from './bus';
import {CreditsOverlay, GlitchOverlay} from './overlays';

/**
 * The single listener for `xyecoder:easter-egg`. Every effect lives in its own
 * short-lived overlay here: it auto-ends, Esc closes it, and unmounting clears
 * its timers, so nothing outlives the effect.
 */
export function EasterEggHost() {
  const [egg, setEgg] = useState<EasterEggId | null>(null);

  useEffect(() => {
    function onEgg(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!isEasterEggId(detail)) return;
      setEgg(detail);
    }
    window.addEventListener(EASTER_EGG_EVENT, onEgg);
    return () => window.removeEventListener(EASTER_EGG_EVENT, onEgg);
  }, []);

  // Esc closes whatever the host is showing; no listener outlives the effect.
  useEffect(() => {
    if (!egg) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setEgg(null);
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [egg]);

  // Touch has no Esc: a tap anywhere lets the overlay go early too.
  useEffect(() => {
    if (!egg) return;
    const onPointerDown = () => setEgg(null);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [egg]);

  const closeEgg = useCallback((id: EasterEggId) => {
    setEgg((current) => (current === id ? null : current));
  }, []);

  return (
    <AnimatePresence>
      {egg === 'glitch' && <GlitchOverlay key="glitch" onDone={() => closeEgg('glitch')} />}
      {egg === 'credits' && <CreditsOverlay key="credits" onDone={() => closeEgg('credits')} />}
    </AnimatePresence>
  );
}
