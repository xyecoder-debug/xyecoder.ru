'use client';

import {useState, useEffect, useCallback} from 'react';
import {useTranslations} from 'next-intl';
import {useMotion} from '@/hooks/use-motion';

const DONE_MESSAGE_KEYS = ['done1', 'done2', 'done3', 'done4', 'done5', 'done6', 'done7', 'done8'] as const;

export function ThoughtProgress() {
  const {durationScale} = useMotion();
  const t = useTranslations('thoughts');
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const [done, setDone] = useState(false);
  const [doneMessage, setDoneMessage] = useState('');

  const pickMessage = useCallback(() => {
    const key = DONE_MESSAGE_KEYS[Math.floor(Math.random() * DONE_MESSAGE_KEYS.length)];
    return t(key);
  }, [t]);

  useEffect(() => {
    const article = document.querySelector('article');
    if (!article) return;

    let wasDone = false;

    const update = () => {
      const rect = article.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      if (total <= 0) {
        setProgress(100);
        setVisible(true);
        if (!wasDone) {
          wasDone = true;
          setDone(true);
          setDoneMessage(pickMessage());
        }
        return;
      }
      const scrolled = Math.max(0, -rect.top);
      const pct = Math.min(100, (scrolled / total) * 100);
      setProgress(Math.round(pct));

      if (pct >= 98) {
        if (!wasDone) {
          wasDone = true;
          setDone(true);
          setDoneMessage(pickMessage());
        }
        setVisible(true);
      } else {
        if (wasDone) {
          wasDone = false;
          setDone(false);
        }
        setVisible(pct > 2);
      }
    };

    window.addEventListener('scroll', update, {passive: true});
    update();
    return () => window.removeEventListener('scroll', update);
  }, [pickMessage]);

  const filled = Math.round(progress / 6.25);
  const bar = '█'.repeat(filled) + '░'.repeat(16 - filled);

  return (
    <div
      style={{transitionDuration: `${500 * durationScale}ms`}}
      className={`fixed bottom-6 left-6 z-50 font-mono text-xs transition-all hidden xl:block ${
        visible
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-2 pointer-events-none'
      }`}
    >
      <div
        aria-live="polite"
        style={{transitionDuration: `${300 * durationScale}ms`}}
        className={`mb-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-hairline backdrop-blur-sm text-ink-3 transition-all ${
          done ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        {doneMessage}
      </div>
      <div
        role="progressbar"
        aria-label={t('progressLabel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="px-3 py-2 rounded-lg bg-surface-2 border border-hairline backdrop-blur-sm"
      >
        <span className="text-signal">$</span>
        <span className="text-ink-3"> {t('read')} </span>
        <span className="text-ink-3 opacity-50" aria-hidden="true">{bar}</span>
        <span className={done ? 'text-signal' : 'text-ink-2'}> {done ? t('done') : `${progress}%`}</span>
      </div>
    </div>
  );
}
