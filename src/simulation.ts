import { bowlBall, type Approach, type Ball, type Rng } from './models/Ball';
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

export type Approaches = { A: Approach; B: Approach };

/** Includes the inputs, so a result can be reproduced from its seed and approaches. */
export type SimulationResult = { seed: number; approaches: Approaches; game: Game; balls: Ball[] };

const DEFAULT_APPROACHES: Approaches = { A: 'BALANCED', B: 'BALANCED' };

export function simulateGame(players: Player[], seed: number, approaches: Approaches = DEFAULT_APPROACHES): SimulationResult {
  return simulate(players, seed, approaches, false);
}

/**
 * Only Team A's innings (stops at all out or 20 overs). The first innings uses the RNG first, so the balls are
 * identical to Team A's innings in simulateGame with the same seed.
 */
export function simulateFirstInnings(players: Player[], seed: number, approaches: Approaches = DEFAULT_APPROACHES): SimulationResult {
  return simulate(players, seed, approaches, true);
}

function simulate(players: Player[], seed: number, approaches: Approaches, firstInningsOnly: boolean): SimulationResult {
  const rng = createRng(seed);
  const teams = { A: createTeam(players, 'A', approaches.A), B: createTeam(players, 'B', approaches.B) };
  const byId = new Map(players.map((p) => [p.playerId, p]));
  const game = createGame(teams);
  const balls: Ball[] = [];

  while (!game.outcome && balls.length < MAX_BALLS && !(firstInningsOnly && game.innings === 'B')) {
    const battingTeam = teams[game.innings];
    const bowlingTeam = game.innings === 'A' ? teams.B : teams.A;
    const bowler = bowlerForOver(bowlingTeam, game.overNumber);
    const batter = byId.get(game.strikerId)!;
    const ball = bowlBall(game.innings, game.overNumber, game.ballNumber, batter, bowler, battingTeam.approach, rng);
    balls.push(ball);
    applyBall(game, ball, teams);
  }

  return { seed, approaches, game, balls };
}
