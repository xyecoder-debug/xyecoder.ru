'use client';

import {useEffect, useReducer, useRef} from 'react';
import {useTranslations} from 'next-intl';

const COLS = 26;
const ROWS = 10;
const TICK_MS = 140;

type Cell = {x: number; y: number};
type Dir = 'up' | 'down' | 'left' | 'right';

const DELTA: Record<Dir, Cell> = {
  up: {x: 0, y: -1},
  down: {x: 0, y: 1},
  left: {x: -1, y: 0},
  right: {x: 1, y: 0},
};

const OPPOSITE: Record<Dir, Dir> = {up: 'down', down: 'up', left: 'right', right: 'left'};

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

type State = {
  snake: Cell[];
  food: Cell;
  score: number;
  dir: Dir;
  pending: Dir;
  over: boolean;
  paused: boolean;
};

function randomFood(snake: Cell[]): Cell {
  for (let attempt = 0; attempt < 50; attempt++) {
    const cell = {x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS)};
    if (!snake.some((part) => part.x === cell.x && part.y === cell.y)) return cell;
  }
  return {x: 0, y: 0};
}

function initialState(): State {
  const snake = [
    {x: 6, y: 5},
    {x: 5, y: 5},
    {x: 4, y: 5},
  ];
  return {snake, food: randomFood(snake), score: 0, dir: 'right', pending: 'right', over: false, paused: false};
}

type Action = {type: 'tick'} | {type: 'turn'; dir: Dir} | {type: 'pause'} | {type: 'reset'};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'turn': {
      if (action.dir === OPPOSITE[state.dir]) return state;
      return {...state, pending: action.dir};
    }
    case 'pause':
      return state.over ? state : {...state, paused: !state.paused};
    case 'reset':
      return initialState();
    case 'tick': {
      if (state.over || state.paused) return state;
      const head = {
        x: state.snake[0].x + DELTA[state.pending].x,
        y: state.snake[0].y + DELTA[state.pending].y,
      };
      const hitsWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
      const hitsSelf = state.snake.some((part) => part.x === head.x && part.y === head.y);
      if (hitsWall || hitsSelf) return {...state, over: true, dir: state.pending};

      const snake = [head, ...state.snake];
      let {food, score} = state;
      if (head.x === food.x && head.y === food.y) {
        score += 1;
        food = randomFood(snake);
      } else {
        snake.pop();
      }
      return {...state, snake, food, score, dir: state.pending};
    }
    default:
      return state;
  }
}

export function SnakeGame({onExit}: {onExit: () => void}) {
  const t = useTranslations('terminal');
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' || event.key === 'q') {
        event.preventDefault();
        exitRef.current();
        return;
      }
      if (event.key === 'Enter' && state.over) {
        event.preventDefault();
        dispatch({type: 'reset'});
        return;
      }
      if (event.key === 'p') {
        dispatch({type: 'pause'});
        return;
      }
      const dir = KEYS[event.key] ?? KEYS[event.key.toLowerCase()];
      if (dir) {
        event.preventDefault();
        dispatch({type: 'turn', dir});
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.over]);

  useEffect(() => {
    if (state.over || state.paused) return;
    const timer = setInterval(() => dispatch({type: 'tick'}), TICK_MS);
    return () => clearInterval(timer);
  }, [state.over, state.paused]);

  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    let row = '';
    for (let x = 0; x < COLS; x++) {
      const isHead = state.snake[0].x === x && state.snake[0].y === y;
      const isBody = state.snake.some((part) => part.x === x && part.y === y);
      if (isHead) row += '@';
      else if (isBody) row += 'o';
      else if (state.food.x === x && state.food.y === y) row += '*';
      else row += '·';
    }
    rows.push(row);
  }

  const border = `+${'-'.repeat(COLS)}+`;

  return (
    <div className="my-2 select-none font-mono text-xs" data-snake-game>
      <pre className="leading-[1.15] text-brand-400/85">{`${border}\n${rows.map((row) => `|${row}|`).join('\n')}\n${border}`}</pre>
      <p className="mt-2 text-white/55">
        {t('snakeScore', {score: state.score})}
        {state.over ? ` · ${t('snakeOver', {score: state.score})}` : state.paused ? ` · ${t('snakePaused')}` : ''}
      </p>
      <p className="text-white/35">{state.over ? t('snakeRestart') : t('snakeHint')}</p>
    </div>
  );
}
