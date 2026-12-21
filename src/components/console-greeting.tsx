'use client';

import {useEffect} from 'react';
import {useTranslations} from 'next-intl';
import {unlockAchievement} from '@/components/easter-eggs/achievements';
import {runEasterEgg} from '@/components/easter-eggs/bus';
import {toggleTheme} from '@/lib/effects';

const CAT_ART = [' /\\_/\\', '( o.o )', ' > ^ <'].join('\n');

const BRAND = '#10b981';
const BRAND_SOFT = '#6ee7b7';
const INK = '#a1a1aa';
const DIM = '#71717a';

type ConsoleApi = {
  help: () => void;
  cat: () => void;
  matrix: () => void;
  theme: () => void;
  party: () => void;
  fortune: () => void;
  glitch: () => void;
  credits: () => void;
};

declare global {
  interface Window {
    xyecoder?: ConsoleApi;
  }
}

// DevTools replays buffered console messages when it opens, so logging once on
// mount is what the visitor sees the first time they look behind the curtain.
let greeted = false;

/**
 * Prints the console greeting once and installs a tiny `xyecoder` command
 * object so the listed commands actually work in DevTools. Styling is plain
 * %c CSS: environments without it just print readable text, never an error.
 */
export function ConsoleGreeting() {
  const t = useTranslations('consoleGreeting');

  useEffect(() => {
    function printCat() {
      console.log(`%c${CAT_ART}`, `color:${BRAND_SOFT};font-family:monospace;font-size:12px;line-height:1.15`);
    }

    function printHelp() {
      const rows: [string, string][] = [
        ['help', t('cmdHelp')],
        ['cat', t('cmdCat')],
        ['matrix', t('cmdMatrix')],
        ['theme', t('cmdTheme')],
        ['party', t('cmdParty')],
        ['fortune', t('cmdFortune')],
        ['glitch', t('cmdGlitch')],
        ['credits', t('cmdCredits')],
      ];
      console.log(`%c${t('commandsTitle')}`, `color:${BRAND};font-weight:700`);
      for (const [command, description] of rows) {
        console.log(
          `%cxyecoder.${command}()%c  ${description}`,
          `color:${BRAND_SOFT};font-family:monospace`,
          `color:${INK}`,
        );
      }
      console.log(`%c${t('hint')}`, `color:${DIM};font-style:italic`);
    }

    if (!greeted) {
      greeted = true;
      printCat();
      console.log(
        `%c xyecoder.ru %c ${t('tagline')}`,
        `color:#04150f;background:${BRAND};font-weight:700;padding:2px 6px;border-radius:3px`,
        `color:${INK}`,
      );
      printHelp();
    }

    const mark = () => unlockAchievement('console');
    const api: ConsoleApi = {
      help: () => {
        printHelp();
        mark();
      },
      cat: () => {
        printCat();
        mark();
      },
      matrix: () => {
        runEasterEgg('rain');
        mark();
      },
      theme: () => {
        toggleTheme();
        mark();
      },
      party: () => {
        runEasterEgg('party');
        mark();
      },
      fortune: () => {
        runEasterEgg('fortune');
        mark();
      },
      glitch: () => {
        runEasterEgg('glitch');
        mark();
      },
      credits: () => {
        runEasterEgg('credits');
        mark();
      },
    };
    window.xyecoder = api;
    return () => {
      if (window.xyecoder === api) delete window.xyecoder;
    };
  }, [t]);

  return null;
}
