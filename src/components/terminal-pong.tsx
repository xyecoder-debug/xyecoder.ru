'use client';

import {useCallback, useEffect, useReducer, useRef} from 'react';
import {useTranslations} from 'next-intl';
import {
  PONG_AI_X,
  PONG_COLS,
  PONG_PADDLE,
  PONG_PLAYER_X,
  PONG_ROWS,
  pongInitial,
  pongMovePlayer,
  pongSetPaused,
  pongStep,
  pongTogglePause,
  type PongState,
} from '@/lib/terminal-games';
import {TerminalGameFrame} from './terminal-game-ui';

const TICK_MS = 55;

type Action =
  | {type: 'tick'}
  | {type: 'move'; dir: 'up' | 'down'}
  | {type: 'togglePause'}
  | {type: 'setPaused'; paused: boolean}
  | {type: 'reset'};

function reducer(state: PongState, action: Action): PongState {
  switch (action.type) {
    case 'tick':
      return pongStep(state);
    case 'move':
      return pongMovePlayer(state, action.dir);
    case 'togglePause':
      return pongTogglePause(state);
    case 'setPaused':
      return pongSetPaused(state, action.paused);
    case 'reset':
      return pongInitial();
    default:
      return state;
  }
}

export function PongGame({onExit}: {onExit: () => void}) {
  const t = useTranslations('terminal');
  const [state, dispatch] = useReducer(reducer, undefined, pongInitial);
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
      if (key === 'ArrowUp' || key === 'w') {
        event.preventDefault();
        event.stopPropagation();
        dispatch({type: 'move', dir: 'up'});
      } else if (key === 'ArrowDown' || key === 's') {
        event.preventDefault();
        event.stopPropagation();
        dispatch({type: 'move', dir: 'down'});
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

  const ballX = Math.round(state.ball.x);
  const ballY = Math.round(state.ball.y);
  const playerTop = Math.round(state.playerY);
  const aiTop = Math.round(state.aiY);
  const rows: string[] = [];
  for (let y = 0; y < PONG_ROWS; y++) {
    let row = '';
    for (let x = 0; x < PONG_COLS; x++) {
      const inPaddle = (top: number) => y >= top && y < top + PONG_PADDLE;
      if (x === PONG_PLAYER_X && inPaddle(playerTop)) row += '█';
      else if (x === PONG_AI_X && inPaddle(aiTop)) row += '█';
      else if (x === ballX && y === ballY) row += '●';
      else row += ' ';
    }
    rows.push(row);
  }

  const score = t('pongScore', {player: state.playerScore, ai: state.aiScore});
  const status = over
    ? state.winner === 'player'
      ? t('pongWin', {player: state.playerScore, ai: state.aiScore})
      : t('pongLose', {player: state.playerScore, ai: state.aiScore})
    : paused
      ? `${score} · ${t('pongPaused')}`
      : score;
  const hint = over ? t('pongRestart') : paused ? t('pongResume') : t('pongHint');
  const live = over ? status : paused ? t('pongPaused') : score;

  return (
    <TerminalGameFrame
      title="pong"
      status={status}
      hint={hint}
      live={live}
      directions={['up', 'down']}
      onDirection={(dir) => {
        if (dir === 'up' || dir === 'down') dispatch({type: 'move', dir});
      }}
      onQuit={onExit}
      onPause={pause}
    >
      <pre aria-hidden className="text-[9px] leading-[1.2] text-brand-400/85 sm:text-xs">
        {rows.join('\n')}
      </pre>
    </TerminalGameFrame>
  );
}
