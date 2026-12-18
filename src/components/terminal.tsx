'use client';

import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {siteConfig} from '@/config/site';
import {techStack} from '@/config/tech-stack';
import {projects} from '@/lib/data';
import {dispatchCat, getTheme, isCrtOn, toggleCrt, toggleTheme} from '@/lib/effects';
import {SnakeGame} from '@/components/terminal-snake';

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
  'crt',
  'space',
  'effects',
  'reset',
] as const;

const SECRET_ART = `в–€в–€в•—  в–€в–€в•—в–€в–€в•—   в–€в–€в•—в–€в–€в–€в–€в–€в–€в–€в•— в–€в–€в–€в–€в–€в–€в•— в–€в–€в–€в–€в–€в–€в•— в–€в–€в–€в–€в–€в–€в•— в–€в–€в–€в–€в–€в–€в–€в•—в–€в–€в–€в–€в–€в–€в•—
в•љв–€в–€в•—в–€в–€в•”в•ќв•љв–€в–€в•— в–€в–€в•”в•ќв–€в–€в•”в•ђв•ђв•ђв•ђв•ќв–€в–€в•”в•ђв•ђв•ђв•ђв•ќв–€в–€в•”в•ђв•ђв•ђв–€в–€в•—в–€в–€в•”в•ђв•ђв–€в–€в•—в–€в–€в•”в•ђв•ђв•ђв•ђв•ќв–€в–€в•”в•ђв•ђв–€в–€в•—
 в•љв–€в–€в–€в•”в•ќ  в•љв–€в–€в–€в–€в•”в•ќ в–€в–€в–€в–€в–€в•—  в–€в–€в•‘     в–€в–€в•‘   в–€в–€в•‘в–€в–€в•‘  в–€в–€в•‘в–€в–€в–€в–€в–€в•—  в–€в–€в–€в–€в–€в–€в•”в•ќ
 в–€в–€в•”в–€в–€в•—   в•љв–€в–€в•”в•ќ  в–€в–€в•”в•ђв•ђв•ќ  в–€в–€в•‘     в–€в–€в•‘   в–€в–€в•‘в–€в–€в•‘  в–€в–€в•‘в–€в–€в•”в•ђв•ђв•ќ  в–€в–€в•”в•ђв•ђв–€в–€в•—
в–€в–€в•”в•ќ в–€в–€в•—   в–€в–€в•‘   в–€в–€в–€в–€в–€в–€в–€в•—в•љв–€в–€в–€в–€в–€в–€в•—в•љв–€в–€в–€в–€в–€в–€в•”в•ќв–€в–€в–€в–€в–€в–€в•”в•ќв–€в–€в–€в–€в–€в–€в–€в•—в–€в–€в•‘  в–€в–€в•‘
в•љв•ђв•ќ  в•љв•ђв•ќ   в•љв•ђв•ќ   в•љв•ђв•ђв•ђв•ђв•ђв•ђв•ќ в•љв•ђв•ђв•ђв•ђв•ђв•ќ в•љв•ђв•ђв•ђв•ђв•ђв•ќ в•љв•ђв•ђв•ђв•ђв•ђв•ќ в•љв•ђв•ђв•ђв•ђв•ђв•ђв•ќв•љв•ђв•ќ  в•љв•ђв•ќ`;

const CAT_ART = ` /\\_/\\
( -.- ) zZ
 > ^ <`;

const MATRIX_GLYPHS = 'г‚ўг‚¤г‚¦г‚Ёг‚Єг‚«г‚­г‚Їг‚±г‚іг‚µг‚·г‚№г‚»г‚Ѕг‚їгѓЃгѓ„гѓ†гѓ€гѓЉгѓ‹гѓЊгѓЌгѓЋ0123456789ABCDEF$#@%&*'.split('');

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

function makeMatrixRows() {
  return Array.from({length: 8}, () =>
    Array.from({length: 64}, () => (Math.random() < 0.18 ? ' ' : MATRIX_GLYPHS[Math.floor(Math.random() * MATRIX_GLYPHS.length)])).join(''),
  );
}

function MatrixRain({onDone}: {onDone: () => void}) {
  const [rows, setRows] = useState(makeMatrixRows);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const timer = setInterval(() => setRows(makeMatrixRows()), 100);
    const stop = setTimeout(() => {
      clearInterval(timer);
      onDoneRef.current();
    }, 2600);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, []);

  return (
    <pre aria-hidden className="my-2 max-h-40 select-none overflow-hidden font-mono text-[10px] leading-tight text-brand-400/80">
      {rows.join('\n')}
    </pre>
  );
}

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
  return (
    <div className="rounded-lg border border-white/10 bg-black/60 backdrop-blur-sm overflow-hidden shadow-2xl shadow-brand-500/5">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10 bg-white/5">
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
              transition={{duration: 0.3}}
              onClick={onSkip}
              className="ml-auto text-xs text-white/45 hover:text-white/90 transition-colors font-mono cursor-pointer flex items-center gap-1.5"
            >
              skip
              <kbd className="px-1 py-0.5 rounded border border-white/10 text-[11px] leading-none">в†µ</kbd>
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
              reset в†»
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div
        ref={containerRef}
        className="p-4 font-mono text-sm leading-relaxed min-h-[200px] max-h-[400px] overflow-y-auto overflow-x-hidden break-words"
      >
        {children}
      </div>
    </div>
  );
}

export function Terminal({lines, className}: Props) {
  const t = useTranslations('terminal');
  const tTech = useTranslations('tech');
  const prefersReduced = useReducedMotion() ?? false;

  const [entries, setEntries] = useState<Entry[]>([]);
  const [progress, setProgress] = useState(0);
  const [booted, setBooted] = useState(false);
  const [showBoot, setShowBoot] = useState(true);
  const [bootRun, setBootRun] = useState(0);
  const [input, setInput] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [snakeActive, setSnakeActive] = useState(false);
  const [matrix, setMatrix] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(0);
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
    if (prefersReduced) {
      setProgress(totalChars);
      setBooted(true);
      return;
    }
    if (progress >= totalChars) {
      const timer = setTimeout(() => setBooted(true), 350);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setProgress((value) => Math.min(value + 1, totalChars)), 16);
    return () => clearTimeout(timer);
  }, [progress, totalChars, prefersReduced, bootRun]);

  const skipBoot = useCallback(() => {
    setProgress(totalChars);
    setBooted(true);
  }, [totalChars]);

  const reset = useCallback(() => {
    setEntries([]);
    setInput('');
    setCommandHistory([]);
    setHistoryIndex(null);
    setSnakeActive(false);
    setMatrix(0);
    setProgress(0);
    setBooted(false);
    setShowBoot(true);
    setBootRun((value) => value + 1);
    startRef.current = Date.now();
    tabState.current = null;
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, input, progress, snakeActive, matrix]);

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
          push(out, 'muted', techStack.map((item) => tTech(item.key)).join(' В· '));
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
          setMatrix((value) => value + 1);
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
          const sub = args[0];
          if (!sub) {
            dispatchCat('wake');
            push(out, 'node', undefined, <pre className="my-1 text-brand-400/80">{CAT_ART}</pre>);
            push(out, 'muted', t('catAwake'));
          } else if (sub === 'sleep') {
            dispatchCat('sleep');
            push(out, 'muted', t('catSleep'));
          } else if (sub === 'feed') {
            dispatchCat('feed');
            push(out, 'muted', t('catMeow'));
          } else {
            push(out, 'error', t('catUnknown'));
          }
          break;
        }
        case 'snake': {
          setSnakeActive(true);
          break;
        }
        case 'crt': {
          const on = toggleCrt();
          push(out, 'output', on ? t('crtOn') : t('crtOff'));
          break;
        }
        case 'space': {
          const sub = args[0];
          if (!sub) {
            push(out, 'muted', t('spaceHint'));
            break;
          }
          const actions = {warp: 'spaceWarp', meteor: 'spaceMeteor', pause: 'spacePause', resume: 'spaceResume'} as const;
          if (sub in actions) {
            window.dispatchEvent(new CustomEvent<string>('xyecoder:space', {detail: sub}));
            push(out, 'output', t(actions[sub as keyof typeof actions]));
          } else {
            push(out, 'error', t('spaceUnknown'));
          }
          break;
        }
        case 'effects': {
          const sub = args[0];
          if (sub === 'crt') {
            const on = toggleCrt();
            push(out, 'output', on ? t('crtOn') : t('crtOff'));
          } else if (sub === 'theme') {
            const theme = toggleTheme();
            push(out, 'output', theme === 'light' ? t('themeLight') : t('themeDark'));
          } else {
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            push(out, 'output', t('effectsTitle'));
            push(out, 'muted', `${t('effectsTheme')}: ${t(getTheme() === 'light' ? 'themeLight' : 'themeDark')}`);
            push(out, 'muted', `CRT: ${isCrtOn() ? 'on' : 'off'}`);
            push(out, 'muted', `${t('effectsMotion')}: ${reduced ? t('effectsReduced') : t('effectsFull')}`);
          }
          break;
        }
        case 'reset': {
          reset();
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
    [push, t, tTech],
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

  const matrixNode = matrix > 0 && (
    <MatrixRain
      key={matrix}
      onDone={() => {
        setMatrix(0);
        setEntries((current) => [...current, {id: nextId(), kind: 'muted', text: t('matrixDone')}]);
      }}
    />
  );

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
            transition={{duration: 1, repeat: Infinity}}
          />
        )}

        {entries.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{opacity: 0, y: 4}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.2}}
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

        {matrixNode}

        {snakeActive && (
          <SnakeGame
            onExit={() => {
              setSnakeActive(false);
              setEntries((current) => [...current, {id: nextId(), kind: 'muted', text: t('snakeExit')}]);
            }}
          />
        )}

        {booted && !snakeActive && (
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
              className="min-w-0 flex-1 bg-transparent font-mono text-base text-white caret-brand-400 outline-none placeholder:text-white/20 sm:text-sm"
            />
          </div>
        )}
      </TerminalShell>
    </div>
  );
}
