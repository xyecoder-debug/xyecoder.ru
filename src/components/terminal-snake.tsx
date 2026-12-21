'use client';

import {useCallback, useEffect, useReducer, useRef} from 'react';
import {useTranslations} from 'next-intl';
import {
  SNAKE_COLS,
  SNAKE_ROWS,
  snakeInitial,
  snakeSetPaused,
  snakeTick,
  snakeTogglePause,
  snakeTurn,
  type GameDirection,
  type SnakeState,
} from '@/lib/terminal-games';
import {TerminalGameFrame} from './terminal-game-ui';

const TICK_MS = 140;

const KEY_DIR: Record<string, GameDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

type Action =
  | {type: 'tick'}
  | {type: 'turn'; dir: GameDirection}
  | {type: 'togglePause'}
  | {type: 'setPaused'; paused: boolean}
  | {type: 'reset'};

function reducer(state: SnakeState, action: Action): SnakeState {
  switch (action.type) {
    case 'tick':
      return snakeTick(state);
    case 'turn':
      return snakeTurn(state, action.dir);
    case 'togglePause':
      return snakeTogglePause(state);
    case 'setPaused':
      return snakeSetPaused(state, action.paused);
    case 'reset':
      return snakeInitial();
    default:
      return state;
  }
}

export function SnakeGame({onExit}: {onExit: () => void}) {
  const t = useTranslations('terminal');
  const [state, dispatch] = useReducer(reducer, undefined, snakeInitial);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  const over = state.status === 'over';
  const paused = state.status === 'paused';

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === 'Escape' || key === 'q') {
        event.preventDefault();
        event.stopPropagation();
        exitRef.current();
        return;
      }
      if (key === 'Enter' && over) {
        event.preventDefault();
        event.stopPropagation();
        dispatch({type: 'reset'});
        return;
      }
      if (key === 'p') {
        event.preventDefault();
        event.stopPropagation();
        dispatch({type: 'togglePause'});
        return;
      }
      const dir = KEY_DIR[key];
      if (dir) {
        event.preventDefault();
        event.stopPropagation();
        dispatch({type: 'turn', dir});
      }
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [over]);

  useEffect(() => {
    if (over || paused) return;
    const timer = window.setInterval(() => dispatch({type: 'tick'}), TICK_MS);
    return () => window.clearInterval(timer);
  }, [over, paused]);

  const pause = useCallback(() => dispatch({type: 'setPaused', paused: true}), []);

  const rows: string[] = [];
  for (let y = 0; y < SNAKE_ROWS; y++) {
    let row = '';
    for (let x = 0; x < SNAKE_COLS; x++) {
      const isHead = state.snake[0].x === x && state.snake[0].y === y;
      const isBody = state.snake.some((part) => part.x === x && part.y === y);
      if (isHead) row += '@';
      else if (isBody) row += 'o';
      else if (state.food.x === x && state.food.y === y) row += '*';
      else row += '·';
    }
    rows.push(row);
  }

  const border = `+${'-'.repeat(SNAKE_COLS)}+`;
  const status = over
    ? t('snakeOver', {score: state.score})
    : paused
      ? `${t('snakeScore', {score: state.score})} · ${t('snakePaused')}`
      : t('snakeScore', {score: state.score});
  const hint = over ? t('snakeRestart') : paused ? t('snakeResume') : t('snakeHint');
  const live = over ? t('snakeOver', {score: state.score}) : paused ? t('snakePaused') : t('snakeScore', {score: state.score});

  return (
    <TerminalGameFrame
      title="snake"
      status={status}
      hint={hint}
      live={live}
      directions={['up', 'down', 'left', 'right']}
      onDirection={(dir) => dispatch({type: 'turn', dir})}
      onQuit={onExit}
      onPause={pause}
    >
      <pre aria-hidden className="text-[10px] leading-[1.2] text-brand-400/85 sm:text-xs">
        {`${border}\n${rows.map((row) => `|${row}|`).join('\n')}\n${border}`}
      </pre>
    </TerminalGameFrame>
  );
}
