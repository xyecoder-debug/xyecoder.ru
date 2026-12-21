'use client';

import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {useMotion} from '@/hooks/use-motion';
import {siteConfig} from '@/config/site';
import {techStack} from '@/config/tech-stack';
import {projects} from '@/lib/data';
import {getTheme, toggleTheme} from '@/lib/effects';
import {SnakeGame} from '@/components/terminal-snake';
import {PongGame} from '@/components/terminal-pong';
import {TerminalFailure} from '@/components/terminal-failure';
import {MatrixRain} from '@/components/fx/matrix-rain';
import {isEasterEggId, runEasterEgg} from '@/components/easter-eggs/bus';
import {
  ACHIEVEMENT_IDS,
  isCollectorEligible,
  readAchievements,
  unlockAchievement,
} from '@/components/easter-eggs/achievements';

type TerminalLine = {
  type: 'command' | 'response';
  text: string;
};

type Props = {
  lines: TerminalLine[];
  className?: string;
};

type Entry = {
  id: number;
  kind: 'command' | 'output' | 'muted' | 'error' | 'node';
  text?: string;
  node?: ReactNode;
};

const COMMANDS = [
  'help',
  'whoami',
  'stack',
  'projects',
  'contact',
  'uptime',
  'matrix',
  'theme',
  'clear',
  'secret',
  'cat',
  'snake',
  'pong',
  'fx',
  'effects',
  'reset',
] as const;

const SECRET_ART = `██╗  ██╗██╗   ██╗███████╗ ██████╗ ██████╗ ██████╗ ███████╗██████╗
╚██╗██╔╝╚██╗ ██╔╝██╔════╝██╔════╝██╔═══██╗██╔══██╗██╔════╝██╔══██╗
 ╚███╔╝  ╚████╔╝ █████╗  ██║     ██║   ██║██║  ██║█████╗  ██████╔╝
 ██╔██╗   ╚██╔╝  ██╔══╝  ██║     ██║   ██║██║  ██║██╔══╝  ██╔══██╗
██╔╝ ██╗   ██║   ███████╗╚██████╗╚██████╔╝██████╔╝███████╗██║  ██║
╚═╝  ╚═╝   ╚═╝   ╚══════╝ ╚═════╝ ╚═════╝ ╚═════╝ ╚══════╝╚═╝  ╚═╝`;

const CAT_ART = ` /\\_/\\
( -.- ) zZ
 > ^ <`;

const COW_ART = String.raw`        \   ^__^
         \  (oo)\_______
            (__)\       )\/\
                ||----w |
                ||     ||`;

const TRAIN_ART = String.raw`      ====        ________
  _D _|  |_______/        \__[]
   |(_)---  |    H\________/ |   |________________
   /     |  |    H  |  |     |   |V|V|V|V|V|
  |      |  |    H  |__|     |___|_|_|_|_|_|
  |______|__|____H__________|
        (O)   (O)   (O)   (O)`;

const SANDWICH_ART = String.raw`  ▄▄▄▄▄▄▄▄▄▄▄▄
 █            █
 █ ░░░░░░░░░░ █
 █ ▒▒▒▒▒▒▒▒▒▒ █
 █ ▓▓▓▓▓▓▓▓▓▓ █
 █            █
  ▀▀▀▀▀▀▀▀▀▀▀▀`;

const COFFEE_ART = String.raw`      ( (
       ) )
    ┌────────┐
    │        │]
    │        │
    └────────┘
     ────────`;

const KONAMI_ART = '↑ ↑ ↓ ↓ ← → ← → B A';

function TerminalShell({
  children,
  containerRef,
  skipVisible,
  resetVisible,
  onSkip,
  onReset,
}: {
  children: ReactNode;
  containerRef: React.RefObject<HTMLDivElement | null>;
  skipVisible: boolean;
  resetVisible: boolean;
  onSkip: () => void;
  onReset: () => void;
}) {
  const {durationScale} = useMotion();
  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[var(--surface-2)] shadow-2xl shadow-brand-500/5 backdrop-blur-sm">
      <div className="relative z-10 flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-3">
        <motion.div
          className="w-3 h-3 rounded-full bg-red-500/80"
          whileHover={{scale: 1.3, backgroundColor: 'rgb(239 68 68)'}}
          transition={{type: 'spring', stiffness: 400}}
        />
        <motion.div
          className="w-3 h-3 rounded-full bg-yellow-500/80"
          whileHover={{scale: 1.3, backgroundColor: 'rgb(234 179 8)'}}
          transition={{type: 'spring', stiffness: 400}}
        />
        <motion.div
          className="w-3 h-3 rounded-full bg-green-500/80"
          whileHover={{scale: 1.3, backgroundColor: 'rgb(34 197 94)'}}
          transition={{type: 'spring', stiffness: 400}}
        />
        <span className="ml-2 text-xs text-white/60 font-mono">{siteConfig.terminal.user}@{siteConfig.terminal.host} ~ %</span>

        <AnimatePresence mode="wait">
          {skipVisible && (
            <motion.button
              key="skip"
              initial={{opacity: 0, x: 5}}
              animate={{opacity: 1, x: 0}}
              exit={{opacity: 0, x: -5}}
              transition={{duration: 0.3 * durationScale}}
              onClick={onSkip}
              className="ml-auto text-xs text-white/45 hover:text-white/90 transition-colors font-mono cursor-pointer flex items-center gap-1.5"
            >
              skip
              <kbd className="px-1 py-0.5 rounded border border-white/10 text-[11px] leading-none">↵</kbd>
            </motion.button>
          )}
          {resetVisible && (
            <motion.button
              key="reset"
              initial={{opacity: 0, scale: 0.8}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0, scale: 0.8}}
              onClick={onReset}
              className="ml-auto text-xs text-white/55 hover:text-brand-400 transition-colors font-mono cursor-pointer"
            >
              reset ↻
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div
        ref={containerRef}
        className="relative z-10 p-4 font-mono text-sm leading-relaxed min-h-[200px] max-h-[400px] overflow-y-auto overflow-x-hidden break-words"
      >
        {children}
      </div>
    </div>
  );
}

export function Terminal({lines, className}: Props) {
  const t = useTranslations('terminal');
  const tTech = useTranslations('tech');
  const tEgg = useTranslations('easterEggs');
  const {reduced, mode, durationScale, ambientScale, quality} = useMotion();

  const [entries, setEntries] = useState<Entry[]>([]);
  const [progress, setProgress] = useState(0);
  const [booted, setBooted] = useState(false);
  const [showBoot, setShowBoot] = useState(true);
  const [bootRun, setBootRun] = useState(0);
  const [input, setInput] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [activeGame, setActiveGame] = useState<'snake' | 'pong' | null>(null);
  const [failureOpen, setFailureOpen] = useState(false);
  const [matrixOpen, setMatrixOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(0);
  const matrixDone = useRef(false);
  const tabState = useRef<{base: string; index: number} | null>(null);
  const draftRef = useRef('');
  const startRef = useRef(Date.now());

  const totalChars = useMemo(() => lines.reduce((sum, line) => sum + line.text.length, 0), [lines]);

  const nextId = useCallback(() => {
    idRef.current += 1;
    return idRef.current;
  }, []);

  // Boot: type the hero lines once, then unlock the prompt.
  useEffect(() => {
    if (progress >= totalChars) {
      const timer = setTimeout(() => setBooted(true), 350);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setProgress((value) => Math.min(value + 1, totalChars)), 16 * durationScale);
    return () => clearTimeout(timer);
  }, [progress, totalChars, durationScale, bootRun]);

  const skipBoot = useCallback(() => {
    setProgress(totalChars);
    setBooted(true);
  }, [totalChars]);

  const reset = useCallback(() => {
    setEntries([]);
    setInput('');
    setCommandHistory([]);
    setHistoryIndex(null);
    setActiveGame(null);
    setFailureOpen(false);
    setMatrixOpen(false);
    matrixDone.current = false;
    setProgress(0);
    setBooted(false);
    setShowBoot(true);
    setBootRun((value) => value + 1);
    startRef.current = Date.now();
    tabState.current = null;
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (activeGame) {
      const game = el.querySelector<HTMLElement>('[data-terminal-game]');
      if (game) {
        el.scrollTop = Math.max(0, game.offsetTop - 8);
        return;
      }
    }
    el.scrollTop = el.scrollHeight;
  }, [entries, input, progress, activeGame, matrixOpen]);

  // A game unmounts the prompt; when it exits, hand focus back to the input
  // (history and the draft stay untouched because they live above the game).
  const gameWasActive = useRef(false);
  useEffect(() => {
    if (activeGame) {
      gameWasActive.current = true;
      return;
    }
    if (gameWasActive.current) {
      gameWasActive.current = false;
      inputRef.current?.focus({preventScroll: true});
    }
  }, [activeGame]);

  const push = useCallback(
    (target: Entry[], kind: Entry['kind'], text?: string, node?: ReactNode) => {
      target.push({id: nextId(), kind, text, node});
    },
    [nextId],
  );

  const execute = useCallback(
    (raw: string) => {
      const value = raw.trim();
      if (!value) return;
      const [name, ...args] = value.split(/\s+/);
      const command = name.toLowerCase();
      const out: Entry[] = [];

      if (command !== 'clear' && command !== 'reset') push(out, 'command', value);

      switch (command) {
        case 'help': {
          push(out, 'output', t('helpTitle'));
          for (const key of [
            'helpLine',
            'helpLine2',
            'helpLine3',
            'helpLine4',
            'helpLine5',
            'helpLine6',
            'helpLine7',
            'helpLine8',
            'helpLine9',
            'helpLine10',
            'helpLine11',
            'helpLine12',
            'helpLine13',
          ] as const) {
            push(out, 'muted', t(key));
          }
          push(out, 'muted', t('helpHint'));
          break;
        }
        case 'whoami': {
          push(out, 'output', t('whoami'));
          push(out, 'muted', t('whoamiDetail'));
          break;
        }
        case 'stack': {
          push(out, 'output', t('stackTitle'));
          push(out, 'muted', techStack.map((item) => tTech(item.key)).join(' · '));
          break;
        }
        case 'projects': {
          push(out, 'output', t('projectsTitle'));
          for (const project of projects.slice(0, 8)) {
            push(out, 'muted', `- ${project.title}${project.language ? ` (${project.language})` : ''}`);
          }
          break;
        }
        case 'contact': {
          push(out, 'output', t('contactTitle'));
          push(
            out,
            'node',
            undefined,
            <div className="space-y-0.5">
              <p>
                Telegram:{' '}
                <a className="text-brand-400 underline decoration-brand-400/30 underline-offset-4 hover:text-brand-300" href={siteConfig.social.telegramChannel} target="_blank" rel="noopener noreferrer">
                  @xyecoderaexe
                </a>
              </p>
              <p>
                DM:{' '}
                <a className="text-brand-400 underline decoration-brand-400/30 underline-offset-4 hover:text-brand-300" href={siteConfig.social.telegram} target="_blank" rel="noopener noreferrer">
                  @xyecoderexe
                </a>
              </p>
              <p>
                Email:{' '}
                <a className="text-brand-400 underline decoration-brand-400/30 underline-offset-4 hover:text-brand-300" href={`mailto:${siteConfig.email}`}>
                  {siteConfig.email}
                </a>
              </p>
              <p>
                GitHub:{' '}
                <a className="text-brand-400 underline decoration-brand-400/30 underline-offset-4 hover:text-brand-300" href={siteConfig.social.github} target="_blank" rel="noopener noreferrer">
                  xyecoder-debug
                </a>
              </p>
              <p>
                Web:{' '}
                <a className="text-brand-400 underline decoration-brand-400/30 underline-offset-4 hover:text-brand-300" href={siteConfig.url}>
                  xyecoder.ru
                </a>
              </p>
            </div>,
          );
          break;
        }
        case 'uptime': {
          const seconds = Math.floor((Date.now() - startRef.current) / 1000);
          const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
          const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
          const s = String(seconds % 60).padStart(2, '0');
          push(out, 'output', `${t('uptimePrefix')} ${h}:${m}:${s}`);
          break;
        }
        case 'matrix': {
          matrixDone.current = false;
          setMatrixOpen(true);
          break;
        }
        case 'theme': {
          const theme = toggleTheme();
          push(out, 'output', theme === 'light' ? t('themeLight') : t('themeDark'));
          break;
        }
        case 'clear': {
          setEntries([]);
          setShowBoot(false);
          break;
        }
        case 'secret': {
          push(
            out,
            'node',
            undefined,
            <pre className="my-2 overflow-x-auto text-[9px] leading-tight text-brand-400/90 sm:text-[11px]">{SECRET_ART}</pre>,
          );
          push(out, 'muted', t('secretCaption'));
          break;
        }
        case 'cat': {
          push(out, 'node', undefined, <pre className="my-1 text-brand-400/80">{CAT_ART}</pre>);
          push(out, 'muted', t('catMeow'));
          break;
        }
        case 'snake': {
          setActiveGame('snake');
          break;
        }
        case 'pong': {
          setActiveGame('pong');
          break;
        }
        case 'sudo': {
          if (args.join(' ').toLowerCase() === 'make me a sandwich') {
            push(out, 'node', undefined, (
              <pre className="my-1 overflow-x-auto text-[10px] leading-tight text-brand-400/90 sm:text-xs">{SANDWICH_ART}</pre>
            ));
            push(out, 'muted', t('sandwichGranted'));
          } else {
            push(out, 'error', t('sudoDenied'));
            push(out, 'muted', t('sudoHint'));
          }
          break;
        }
        case '42': {
          push(out, 'output', t('answer42'));
          push(out, 'muted', t('answer42b'));
          break;
        }
        case 'coffee': {
          push(out, 'node', undefined, (
            <pre className="my-1 text-brand-400/80">{COFFEE_ART}</pre>
          ));
          push(out, 'muted', t('coffeeCaption'));
          break;
        }
        case 'rm': {
          const flags = args.filter((arg) => arg.startsWith('-')).join('');
          const targets = args.filter((arg) => !arg.startsWith('-'));
          // The joke is a UI overlay; no filesystem call exists anywhere here.
          if (targets[0] === '/' && flags.includes('r') && flags.includes('f')) {
            setFailureOpen(true);
          } else {
            push(out, 'error', t('rmDenied'));
            push(out, 'muted', t('rmHint'));
          }
          break;
        }
        case 'konami': {
          push(out, 'node', undefined, (
            <pre className="my-1 text-brand-400/80">{KONAMI_ART}</pre>
          ));
          push(out, 'muted', t('konamiHint'));
          break;
        }
        case 'fx': {
          const sub = args[0];
          if (!sub) {
            push(out, 'output', t('fxTitle'));
            push(
              out,
              'muted',
              'global-network · matrix-rain',
            );
            push(
              out,
              'muted',
              `${t('fxQuality')}: ${quality} · ${t('effectsMotion')}: ${reduced ? t('effectsReduced') : t('effectsFull')} (${mode})`,
            );
            push(out, 'muted', t('fxHint'));
          } else if (sub === 'pause' || sub === 'resume') {
            window.dispatchEvent(new CustomEvent<string>('xyecoder:fx', {detail: sub}));
            push(out, 'output', sub === 'pause' ? t('fxPaused') : t('fxResumed'));
          } else if (sub === 'pulse') {
            window.dispatchEvent(new CustomEvent<string>('xyecoder:fx', {detail: 'pulse'}));
            push(out, 'output', t('fxPulse'));
          } else {
            push(out, 'error', t('fxUnknown'));
          }
          break;
        }
        case 'effects': {
          const sub = args[0];
          if (sub === 'theme') {
            const theme = toggleTheme();
            push(out, 'output', theme === 'light' ? t('themeLight') : t('themeDark'));
          } else {
            const currentTheme = getTheme();
            push(out, 'output', t('effectsTitle'));
            push(
              out,
              'muted',
              `${t('effectsTheme')}: ${t(
                currentTheme === 'light' ? 'themeLight' : currentTheme === 'crt' ? 'themeCrt' : 'themeDark',
              )}`,
            );
            push(out, 'muted', `${t('effectsMotion')}: ${reduced ? t('effectsReduced') : t('effectsFull')} (${mode})`);
          }
          break;
        }
        case 'achievements': {
          const unlocked = readAchievements();
          const eligible = isCollectorEligible(unlocked);
          // Unlocking the collector badge here is safe: execute runs in an event
          // handler, and the host's toast listens for the same event.
          if (eligible) unlockAchievement('collector');
          const shown =
            eligible && !unlocked.includes('collector')
              ? [...unlocked, 'collector' as const]
              : unlocked;
          push(
            out,
            'node',
            undefined,
            <div className="my-2 space-y-2" data-achievements>
              <p className="text-brand-400/90">
                {tEgg('achievementTitle')}{' '}
                <span className="text-white/45">
                  · {shown.length}/{ACHIEVEMENT_IDS.length}
                </span>
              </p>
              <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {ACHIEVEMENT_IDS.map((id) => {
                  const has = shown.includes(id);
                  return (
                    <li
                      key={id}
                      data-achievement={id}
                      data-unlocked={has ? 'true' : 'false'}
                      className={`flex items-center gap-1.5 font-mono text-[11px] ${
                        has ? 'text-brand-300' : 'text-white/30'
                      }`}
                    >
                      <span aria-hidden>{has ? '★' : '☆'}</span>
                      <span className="truncate">{has ? tEgg(id) : tEgg('locked')}</span>
                    </li>
                  );
                })}
              </ul>
              {eligible && <p className="text-brand-300" data-collector-line>{tEgg('collectorLine')}</p>}
            </div>,
          );
          break;
        }
        case 'reset': {
          reset();
          break;
        }
        case 'glitch':
        case 'reboot':
        case 'rain':
        case 'party':
        case 'fortune':
        case 'credits': {
          // Hidden eggs: the host renders them, the terminal state stays intact.
          if (isEasterEggId(command)) runEasterEgg(command);
          break;
        }
        case 'sl': {
          push(out, 'node', undefined, <pre className="my-2 overflow-x-auto text-[10px] leading-tight text-brand-400/80 sm:text-xs">{TRAIN_ART}</pre>);
          push(out, 'muted', t('slCaption'));
          break;
        }
        case 'cowsay': {
          const text = args.join(' ') || 'xyecoder';
          const bar = '_'.repeat(text.length + 2);
          const dash = '-'.repeat(text.length + 2);
          push(out, 'node', undefined, (
            <pre className="my-1 text-[10px] leading-tight text-white/60 sm:text-xs">{` ${bar}\n< ${text} >\n ${dash}\n`}{COW_ART}</pre>
          ));
          break;
        }
        default: {
          push(out, 'error', t('unknown', {cmd: name}));
        }
      }

      if (out.length > 0) setEntries((current) => [...current, ...out]);
      setCommandHistory((current) => [...current, value]);
    },
    [push, reduced, mode, quality, t, tEgg, tTech],
  );

  const submit = useCallback(() => {
    execute(input);
    setInput('');
    setHistoryIndex(null);
    tabState.current = null;
  }, [execute, input]);

  const navigateHistory = useCallback(
    (delta: number) => {
      if (commandHistory.length === 0) return;
      if (historyIndex === null) {
        draftRef.current = input;
        const index = commandHistory.length - 1;
        setHistoryIndex(index);
        setInput(commandHistory[index]);
        return;
      }
      const next = historyIndex + delta;
      if (next < 0) {
        setHistoryIndex(null);
        setInput(draftRef.current);
      } else if (next >= commandHistory.length) {
        setHistoryIndex(null);
        setInput('');
      } else {
        setHistoryIndex(next);
        setInput(commandHistory[next]);
      }
    },
    [commandHistory, historyIndex, input],
  );

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      navigateHistory(-1);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      navigateHistory(1);
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const base = tabState.current?.base ?? input.trim();
      const matches = COMMANDS.filter((command) => command.startsWith(base));
      if (matches.length === 0) return;
      const index = tabState.current ? (tabState.current.index + 1) % matches.length : 0;
      tabState.current = {base, index};
      setInput(matches[index]);
    }
  }

  const closeMatrix = () => {
    if (matrixDone.current) return;
    matrixDone.current = true;
    setMatrixOpen(false);
    setEntries((current) => [...current, {id: nextId(), kind: 'muted', text: t('matrixDone')}]);
  };

  const exitGame = useCallback(
    (game: 'snake' | 'pong') => {
      setActiveGame(null);
      setEntries((current) => [
        ...current,
        {id: nextId(), kind: 'muted', text: t(game === 'snake' ? 'snakeExit' : 'pongExit')},
      ]);
    },
    [nextId, t],
  );

  const closeFailure = useCallback(() => {
    setFailureOpen(false);
    setEntries((current) => [...current, {id: nextId(), kind: 'muted', text: t('crashSurvived')}]);
  }, [nextId, t]);

  return (
    <div className={`w-full max-w-2xl mx-auto ${className ?? ''}`}>
      <TerminalShell
        containerRef={containerRef}
        skipVisible={!booted}
        resetVisible={booted}
        onSkip={skipBoot}
        onReset={reset}
      >
        {showBoot &&
          (() => {
            let remaining = progress;
            return lines.map((line, index) => {
              const visible = line.text.slice(0, Math.max(0, remaining));
              remaining -= line.text.length;
              return (
                <div key={index} className="mb-1.5">
                  {line.type === 'command' ? (
                    visible ? (
                      <span>
                        <span className="text-brand-400">$</span> <span className="text-white">{visible}</span>
                      </span>
                    ) : null
                  ) : (
                    <span className="text-white/60">{visible}</span>
                  )}
                </div>
              );
            });
          })()}

        {!booted && (
          <motion.span
            className="inline-block h-[14px] w-[7px] bg-brand-400 align-middle"
            animate={{opacity: [1, 0, 1]}}
            transition={{duration: 1 * ambientScale, repeat: Infinity}}
          />
        )}

        {entries.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{opacity: 0, y: 4}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.2 * durationScale}}
            className="mb-1.5 whitespace-pre-wrap"
          >
            {entry.kind === 'command' && (
              <span>
                <span className="text-brand-400">$</span> <span className="text-white">{entry.text}</span>
              </span>
            )}
            {entry.kind === 'output' && <span className="text-white/70">{entry.text}</span>}
            {entry.kind === 'muted' && <span className="text-white/45">{entry.text}</span>}
            {entry.kind === 'error' && <span className="text-red-400/80">{entry.text}</span>}
            {entry.kind === 'node' && entry.node}
          </motion.div>
        ))}

        {activeGame === 'snake' && <SnakeGame onExit={() => exitGame('snake')} />}
        {activeGame === 'pong' && <PongGame onExit={() => exitGame('pong')} />}

        {booted && !activeGame && (
          <div className="flex items-center gap-2">
            <span className="text-brand-400">$</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setHistoryIndex(null);
                tabState.current = null;
              }}
              onKeyDown={onKeyDown}
              aria-label={t('hint')}
              placeholder={t('hint')}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              enterKeyHint="send"
              spellCheck={false}
              className="min-w-0 flex-1 overflow-hidden bg-transparent font-mono text-base text-white caret-brand-400 text-ellipsis outline-none placeholder:text-ink-3 sm:text-sm"
            />
          </div>
        )}
      </TerminalShell>

      {matrixOpen && <MatrixRain onClose={closeMatrix} label={t('matrixOverlay')} />}
      {failureOpen && <TerminalFailure onClose={closeFailure} />}
    </div>
  );
}
