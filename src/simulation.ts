import { bowlBall, type Ball, type Rng } from './models/Ball';
import { applyBall, createGame, BALLS_PER_OVER, OVERS_PER_INNINGS, type Game } from './models/Game';
import type { Player } from './models/Player';
import { bowlerForOver, createTeam } from './models/Team';

const MAX_BALLS = 2 * OVERS_PER_INNINGS * BALLS_PER_OVER; // 240

/** Seeded PRNG (mulberry32) returning values in [0, 1). Same seed -> same sequence. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SimulationResult = { game: Game; balls: Ball[] };

export function simulateGame(players: Player[], seed: number): SimulationResult {
  const rng = createRng(seed);
  const teams = { A: createTeam(players, 'A'), B: createTeam(players, 'B') };
  const game = createGame(teams);
  const balls: Ball[] = [];

  while (!game.outcome && balls.length < MAX_BALLS) {
    const bowlingTeam = game.innings === 'A' ? teams.B : teams.A;
    const bowler = bowlerForOver(bowlingTeam, game.overNumber);
    const ball = bowlBall(game.innings, game.overNumber, game.ballNumber, game.strikerId, bowler.playerId, rng);
    balls.push(ball);
    applyBall(game, ball, teams);
  }

  return { game, balls };
}
