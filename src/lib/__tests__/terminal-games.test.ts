import {describe, expect, it} from 'vitest';
import {
  PONG_AI_X,
  PONG_COLS,
  PONG_PADDLE,
  PONG_PLAYER_X,
  PONG_ROWS,
  PONG_WIN_SCORE,
  SNAKE_COLS,
  pongInitial,
  pongMovePlayer,
  pongSetPaused,
  pongStep,
  pongTogglePause,
  snakeFood,
  snakeInitial,
  snakeSetPaused,
  snakeTick,
  snakeTogglePause,
  snakeTurn,
  type PongState,
  type SnakeState,
} from '../terminal-games';

const baseSnake = snakeInitial(() => 0);
const basePong = pongInitial(() => 0);

describe('snake', () => {
  it('starts with a three-cell snake, a score and food off the body', () => {
    expect(baseSnake.snake).toHaveLength(3);
    expect(baseSnake.score).toBe(0);
    expect(baseSnake.status).toBe('running');
    expect(baseSnake.snake.some((part) => part.x === baseSnake.food.x && part.y === baseSnake.food.y)).toBe(false);
  });

  it('moves one cell in the pending direction and keeps its length', () => {
    const next = snakeTick(baseSnake);
    expect(next.snake[0]).toEqual({x: 7, y: 5});
    expect(next.snake).toHaveLength(3);
    expect(next.score).toBe(0);
  });

  it('turns and then moves in the new direction', () => {
    const next = snakeTick(snakeTurn(baseSnake, 'up'));
    expect(next.snake[0]).toEqual({x: 6, y: 4});
  });

  it('ignores a 180-degree turn', () => {
    expect(snakeTurn(baseSnake, 'left').pending).toBe('right');
  });

  it('eats food: score grows, the snake grows, new food is free', () => {
    const eating: SnakeState = {
      ...baseSnake,
      snake: [
        {x: 5, y: 4},
        {x: 4, y: 4},
        {x: 3, y: 4},
      ],
      dir: 'right',
      pending: 'right',
      food: {x: 6, y: 4},
      score: 0,
    };
    const next = snakeTick(eating, () => 0);
    expect(next.score).toBe(1);
    expect(next.snake).toHaveLength(4);
    expect(next.snake[0]).toEqual({x: 6, y: 4});
    expect(next.snake.some((part) => part.x === next.food.x && part.y === next.food.y)).toBe(false);
  });

  it('ends on the wall', () => {
    const edge: SnakeState = {
      ...baseSnake,
      snake: [
        {x: SNAKE_COLS - 1, y: 2},
        {x: SNAKE_COLS - 2, y: 2},
      ],
      dir: 'right',
      pending: 'right',
      food: {x: 0, y: 0},
    };
    expect(snakeTick(edge).status).toBe('over');
  });

  it('ends when biting itself', () => {
    const loop: SnakeState = {
      ...baseSnake,
      snake: [
        {x: 2, y: 2},
        {x: 2, y: 3},
        {x: 1, y: 3},
        {x: 1, y: 2},
        {x: 1, y: 1},
      ],
      dir: 'up',
      pending: 'left',
      food: {x: 0, y: 0},
    };
    expect(snakeTick(loop).status).toBe('over');
  });

  it('freezes while paused and resumes from a direction or P', () => {
    const paused = snakeSetPaused(baseSnake, true);
    expect(paused.status).toBe('paused');
    expect(snakeTick(paused)).toBe(paused);
    expect(snakeTogglePause(paused).status).toBe('running');
    expect(snakeTurn(paused, 'up').status).toBe('running');
  });

  it('never spawns food on the snake', () => {
    const snake = [
      {x: 0, y: 0},
      {x: 1, y: 0},
    ];
    expect(snakeFood(snake, () => 0)).toEqual({x: 2, y: 0});
    const random = snakeFood(snake, () => 0.999);
    expect(snake.some((part) => part.x === random.x && part.y === random.y)).toBe(false);
  });
});

describe('pong', () => {
  it('starts centered with a running status', () => {
    expect(basePong.status).toBe('running');
    expect(basePong.playerY).toBe((PONG_ROWS - PONG_PADDLE) / 2);
    expect(basePong.aiY).toBe((PONG_ROWS - PONG_PADDLE) / 2);
    expect(basePong.playerScore + basePong.aiScore).toBe(0);
  });

  it('advances the ball every tick', () => {
    const next = pongStep(basePong, () => 0.5);
    expect(next.ball.x).toBeGreaterThan(basePong.ball.x);
    expect(next.ball.y).toBeLessThan(basePong.ball.y);
  });

  it('bounces off the top and bottom walls', () => {
    const top = pongStep({...basePong, ball: {x: 10, y: 0.05}, vx: 0.55, vy: -0.22});
    expect(top.vy).toBeGreaterThan(0);
    expect(top.ball.y).toBeGreaterThanOrEqual(0);

    const bottom = pongStep({...basePong, ball: {x: 10, y: PONG_ROWS - 1.05}, vx: 0.55, vy: 0.22});
    expect(bottom.vy).toBeLessThan(0);
    expect(bottom.ball.y).toBeLessThanOrEqual(PONG_ROWS - 1);
  });

  it('bounces off the player paddle', () => {
    const hit = pongStep({
      ...basePong,
      ball: {x: PONG_PLAYER_X + 0.4, y: basePong.playerY + 1},
      vx: -0.55,
      vy: 0,
      aiY: 0,
    });
    expect(hit.vx).toBeGreaterThan(0);
  });

  it('bounces off the CPU paddle', () => {
    const hit = pongStep({
      ...basePong,
      ball: {x: PONG_AI_X - 0.4, y: basePong.aiY + 1},
      vx: 0.55,
      vy: 0,
    });
    expect(hit.vx).toBeLessThan(0);
  });

  it('scores for the player when the ball passes the CPU side', () => {
    const scored = pongStep(
      {...basePong, ball: {x: PONG_COLS - 0.4, y: 5}, vx: 0.55, vy: 0, aiY: 0},
      () => 0.5,
    );
    expect(scored.playerScore).toBe(1);
    expect(scored.aiScore).toBe(0);
    expect(scored.ball).toEqual({x: PONG_COLS / 2, y: PONG_ROWS / 2});
  });

  it('scores for the CPU when the ball passes the player side', () => {
    const scored = pongStep({...basePong, ball: {x: 0, y: 5}, vx: -0.55, vy: 0, playerY: 0}, () => 0.5);
    expect(scored.aiScore).toBe(1);
    expect(scored.playerScore).toBe(0);
  });

  it('ends the match at the winning score', () => {
    const won = pongStep({
      ...basePong,
      playerScore: PONG_WIN_SCORE - 1,
      ball: {x: PONG_COLS - 0.4, y: 5},
      vx: 0.55,
      vy: 0,
      aiY: 0,
    });
    expect(won.status).toBe('over');
    expect(won.winner).toBe('player');

    const lost = pongStep({
      ...basePong,
      aiScore: PONG_WIN_SCORE - 1,
      ball: {x: 0, y: 5},
      vx: -0.55,
      vy: 0,
      playerY: 0,
    });
    expect(lost.status).toBe('over');
    expect(lost.winner).toBe('ai');
  });

  it('clamps the player paddle and resumes when moved', () => {
    expect(pongMovePlayer({...basePong, playerY: 0}, 'up').playerY).toBe(0);
    expect(pongMovePlayer({...basePong, playerY: PONG_ROWS - PONG_PADDLE}, 'down').playerY).toBe(
      PONG_ROWS - PONG_PADDLE,
    );
    expect(pongMovePlayer(basePong, 'down').playerY).toBe(basePong.playerY + 1);
    const paused = pongSetPaused(basePong, true);
    expect(pongMovePlayer(paused, 'up').status).toBe('running');
  });

  it('freezes while paused', () => {
    const paused = pongSetPaused(basePong, true);
    expect(pongStep(paused)).toBe(paused);
    expect(pongTogglePause(paused).status).toBe('running');
  });

  it('moves the CPU paddle toward the ball', () => {
    const next = pongStep({...basePong, aiY: 0, ball: {x: 20, y: 10}, vx: 0.55});
    expect(next.aiY).toBeGreaterThan(0);
  });

  it('does not mutate the input state', () => {
    const state: PongState = {...basePong, ball: {x: 12, y: 6}};
    const snapshot = JSON.parse(JSON.stringify(state));
    pongStep(state);
    pongMovePlayer(state, 'down');
    expect(state).toEqual(snapshot);
  });
});
