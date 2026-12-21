/**
 * Pure logic for the terminal mini-games. Rendering, timers and input live in
 * the components; everything here is a plain reducer-friendly state transform
 * so it can be unit-tested with a deterministic RNG.
 */

export type Rng = () => number;
export type GameDirection = 'up' | 'down' | 'left' | 'right';
export type GameStatus = 'running' | 'paused' | 'over';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/* -------------------------------------------------------------------------- */
/* snake                                                                      */
/* -------------------------------------------------------------------------- */

export const SNAKE_COLS = 26;
export const SNAKE_ROWS = 10;

export type Cell = {x: number; y: number};

export type SnakeState = {
  snake: Cell[];
  food: Cell;
  score: number;
  dir: GameDirection;
  pending: GameDirection;
  status: GameStatus;
};

const DELTA: Record<GameDirection, Cell> = {
  up: {x: 0, y: -1},
  down: {x: 0, y: 1},
  left: {x: -1, y: 0},
  right: {x: 1, y: 0},
};

const OPPOSITE: Record<GameDirection, GameDirection> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

/** Pick a free cell (never on the snake) with the injected RNG. */
export function snakeFood(snake: Cell[], rng: Rng = Math.random): Cell {
  const free: Cell[] = [];
  for (let y = 0; y < SNAKE_ROWS; y++) {
    for (let x = 0; x < SNAKE_COLS; x++) {
      if (!snake.some((part) => part.x === x && part.y === y)) free.push({x, y});
    }
  }
  if (free.length === 0) return {x: -1, y: -1};
  return free[Math.floor(rng() * free.length)];
}

export function snakeInitial(rng: Rng = Math.random): SnakeState {
  const snake = [
    {x: 6, y: 5},
    {x: 5, y: 5},
    {x: 4, y: 5},
  ];
  return {snake, food: snakeFood(snake, rng), score: 0, dir: 'right', pending: 'right', status: 'running'};
}

/** Queue a turn. Pressing a direction while paused resumes the game. */
export function snakeTurn(state: SnakeState, dir: GameDirection): SnakeState {
  if (state.status === 'over' || dir === OPPOSITE[state.dir]) return state;
  return {...state, pending: dir, status: state.status === 'paused' ? 'running' : state.status};
}

export function snakeSetPaused(state: SnakeState, paused: boolean): SnakeState {
  if (state.status === 'over') return state;
  return {...state, status: paused ? 'paused' : 'running'};
}

export function snakeTogglePause(state: SnakeState): SnakeState {
  if (state.status === 'over') return state;
  return {...state, status: state.status === 'paused' ? 'running' : 'paused'};
}

export function snakeTick(state: SnakeState, rng: Rng = Math.random): SnakeState {
  if (state.status !== 'running') return state;
  const head = {
    x: state.snake[0].x + DELTA[state.pending].x,
    y: state.snake[0].y + DELTA[state.pending].y,
  };
  const hitsWall = head.x < 0 || head.y < 0 || head.x >= SNAKE_COLS || head.y >= SNAKE_ROWS;
  const hitsSelf = state.snake.some((part) => part.x === head.x && part.y === head.y);
  if (hitsWall || hitsSelf) return {...state, status: 'over', dir: state.pending};

  const snake = [head, ...state.snake];
  let {food, score} = state;
  if (head.x === food.x && head.y === food.y) {
    score += 1;
    food = snakeFood(snake, rng);
  } else {
    snake.pop();
  }
  return {...state, snake, food, score, dir: state.pending};
}

/* -------------------------------------------------------------------------- */
/* pong                                                                       */
/* -------------------------------------------------------------------------- */

export const PONG_COLS = 40;
export const PONG_ROWS = 12;
export const PONG_PADDLE = 3;
export const PONG_WIN_SCORE = 5;
export const PONG_PLAYER_X = 1;
export const PONG_AI_X = PONG_COLS - 2;

export type PongState = {
  ball: {x: number; y: number};
  vx: number;
  vy: number;
  playerY: number;
  aiY: number;
  playerScore: number;
  aiScore: number;
  status: GameStatus;
  winner: 'player' | 'ai' | null;
};

const PONG_SERVE_VX = 0.55;
const PONG_SERVE_VY = 0.22;
const PONG_MAX_VX = 1.2;
const PONG_MAX_VY = 0.45;

function pongServe(state: PongState, toward: 'player' | 'ai', rng: Rng): PongState {
  if (state.playerScore >= PONG_WIN_SCORE || state.aiScore >= PONG_WIN_SCORE) {
    return {
      ...state,
      status: 'over',
      winner: state.playerScore >= PONG_WIN_SCORE ? 'player' : 'ai',
    };
  }
  return {
    ...state,
    ball: {x: PONG_COLS / 2, y: PONG_ROWS / 2},
    vx: (toward === 'player' ? -1 : 1) * PONG_SERVE_VX,
    vy: (rng() < 0.5 ? -1 : 1) * PONG_SERVE_VY,
    status: 'running',
  };
}

export function pongInitial(rng: Rng = Math.random): PongState {
  return {
    ball: {x: PONG_COLS / 2, y: PONG_ROWS / 2},
    vx: PONG_SERVE_VX,
    vy: (rng() < 0.5 ? -1 : 1) * PONG_SERVE_VY,
    playerY: (PONG_ROWS - PONG_PADDLE) / 2,
    aiY: (PONG_ROWS - PONG_PADDLE) / 2,
    playerScore: 0,
    aiScore: 0,
    status: 'running',
    winner: null,
  };
}

export function pongMovePlayer(state: PongState, direction: 'up' | 'down'): PongState {
  if (state.status === 'over') return state;
  const delta = direction === 'up' ? -1 : 1;
  return {
    ...state,
    playerY: clamp(state.playerY + delta, 0, PONG_ROWS - PONG_PADDLE),
    status: state.status === 'paused' ? 'running' : state.status,
  };
}

export function pongSetPaused(state: PongState, paused: boolean): PongState {
  if (state.status === 'over') return state;
  return {...state, status: paused ? 'paused' : 'running'};
}

export function pongTogglePause(state: PongState): PongState {
  if (state.status === 'over') return state;
  return {...state, status: state.status === 'paused' ? 'running' : 'paused'};
}

export function pongStep(state: PongState, rng: Rng = Math.random): PongState {
  if (state.status !== 'running') return state;

  let {playerY, aiY, playerScore, aiScore} = state;
  const ball = {...state.ball};
  let {vx, vy} = state;

  // The CPU paddle chases the ball while it approaches, and drifts home otherwise.
  const aiCenter = aiY + PONG_PADDLE / 2;
  const aiSpeed = vx > 0 ? 0.3 : 0.1;
  const aiTarget = vx > 0 ? ball.y : PONG_ROWS / 2;
  if (aiTarget < aiCenter - 0.5) aiY = clamp(aiY - aiSpeed, 0, PONG_ROWS - PONG_PADDLE);
  else if (aiTarget > aiCenter + 0.5) aiY = clamp(aiY + aiSpeed, 0, PONG_ROWS - PONG_PADDLE);

  ball.x += vx;
  ball.y += vy;

  if (ball.y <= 0) {
    ball.y = -ball.y;
    vy = Math.abs(vy);
  } else if (ball.y >= PONG_ROWS - 1) {
    ball.y = 2 * (PONG_ROWS - 1) - ball.y;
    vy = -Math.abs(vy);
  }

  // Player paddle on the left.
  if (vx < 0 && ball.x <= PONG_PLAYER_X + 0.5 && ball.y >= playerY - 0.5 && ball.y <= playerY + PONG_PADDLE - 0.5) {
    ball.x = PONG_PLAYER_X + 0.5;
    vx = Math.min(Math.abs(vx) * 1.06, PONG_MAX_VX);
    vy = clamp(vy + (ball.y - (playerY + PONG_PADDLE / 2)) * 0.14, -PONG_MAX_VY, PONG_MAX_VY);
  }

  // CPU paddle on the right.
  if (vx > 0 && ball.x >= PONG_AI_X - 0.5 && ball.y >= aiY - 0.5 && ball.y <= aiY + PONG_PADDLE - 0.5) {
    ball.x = PONG_AI_X - 0.5;
    vx = -Math.min(Math.abs(vx) * 1.03, PONG_MAX_VX);
    vy = clamp(vy + (ball.y - (aiY + PONG_PADDLE / 2)) * 0.1, -PONG_MAX_VY, PONG_MAX_VY);
  }

  if (ball.x < -0.5) {
    aiScore += 1;
    return pongServe({...state, playerY, aiY, playerScore, aiScore}, 'player', rng);
  }
  if (ball.x > PONG_COLS - 0.5) {
    playerScore += 1;
    return pongServe({...state, playerY, aiY, playerScore, aiScore}, 'ai', rng);
  }

  return {...state, ball, vx, vy, playerY, aiY, playerScore, aiScore};
}
