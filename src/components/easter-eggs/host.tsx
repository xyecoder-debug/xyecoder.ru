'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {AnimatePresence} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {ACHIEVEMENT_EVENT, isAchievementId} from './achievements';
import {EASTER_EGG_EVENT, isEasterEggId, type EasterEggId} from './bus';
import {CreditsOverlay, GlitchOverlay, PartyOverlay, RainOverlay, RebootOverlay} from './overlays';
import {AchievementToast, FortuneToast} from './toasts';

const FORTUNE_COUNT = 8;
const NOTICE_MS = {fortune: 6000, achievement: 3200} as const;

type Notice = {id: number; kind: 'fortune' | 'achievement'; text: string};

/**
 * The single listener for `xyecoder:easter-egg`. Every effect lives in its own
 * short-lived overlay here: it auto-ends, Esc closes it, and unmounting clears
 * its timers, so nothing outlives the effect.
 */
export function EasterEggHost() {
  const t = useTranslations('easterEggs');
  const [egg, setEgg] = useState<EasterEggId | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeId = useRef(0);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissNotice = useCallback(() => {
    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current);
      noticeTimer.current = null;
    }
    setNotice(null);
  }, []);

  const showNotice = useCallback((kind: Notice['kind'], text: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeId.current += 1;
    setNotice({id: noticeId.current, kind, text});
    noticeTimer.current = setTimeout(() => {
      noticeTimer.current = null;
      setNotice(null);
    }, NOTICE_MS[kind]);
  }, []);

  useEffect(() => {
    function onEgg(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!isEasterEggId(detail)) return;
      if (detail === 'fortune') {
        const index = 1 + Math.floor(Math.random() * FORTUNE_COUNT);
        showNotice('fortune', t(`fortune${index}`));
        return;
      }
      setEgg(detail);
    }
    function onAchievement(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!isAchievementId(detail)) return;
      showNotice('achievement', t('unlocked', {name: t(detail)}));
    }
    window.addEventListener(EASTER_EGG_EVENT, onEgg);
    window.addEventListener(ACHIEVEMENT_EVENT, onAchievement);
    return () => {
      window.removeEventListener(EASTER_EGG_EVENT, onEgg);
      window.removeEventListener(ACHIEVEMENT_EVENT, onAchievement);
    };
  }, [showNotice, t]);

  // Esc closes whatever the host is showing; no listener outlives the effect.
  useEffect(() => {
    if (!egg && !notice) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setEgg(null);
      dismissNotice();
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [egg, notice, dismissNotice]);

  // Touch has no Esc: a tap anywhere lets the overlay go early too.
  useEffect(() => {
    if (!egg) return;
    const onPointerDown = () => setEgg(null);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [egg]);

  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    },
    [],
  );

  const closeEgg = useCallback((id: EasterEggId) => {
    setEgg((current) => (current === id ? null : current));
  }, []);

  return (
    <>
      <AnimatePresence>
        {egg === 'glitch' && <GlitchOverlay key="glitch" onDone={() => closeEgg('glitch')} />}
        {egg === 'reboot' && <RebootOverlay key="reboot" onDone={() => closeEgg('reboot')} />}
        {egg === 'rain' && <RainOverlay key="rain" onDone={() => closeEgg('rain')} />}
        {egg === 'party' && <PartyOverlay key="party" onDone={() => closeEgg('party')} />}
        {egg === 'credits' && <CreditsOverlay key="credits" onDone={() => closeEgg('credits')} />}
      </AnimatePresence>
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-16 z-[99999] flex justify-center px-4"
      >
        <AnimatePresence mode="wait">
          {notice?.kind === 'fortune' && (
            <FortuneToast key={notice.id} text={notice.text} onClose={dismissNotice} />
          )}
          {notice?.kind === 'achievement' && <AchievementToast key={notice.id} text={notice.text} />}
        </AnimatePresence>
      </div>
    </>
  );
}
