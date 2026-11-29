import type { Ball } from './Ball';
import type { TeamId } from './Player';
import type { Team } from './Team';

export const OVERS_PER_INNINGS = 20;
export const BALLS_PER_OVER = 6;
export const MAX_WICKETS = 10;

export type Outcome = { result: 'WIN'; winner: TeamId } | { result: 'DRAW' } | null;

export type Game = {
  innings: TeamId; // also the batting team's id
  overNumber: number; // 1-20
  ballNumber: number; // 1-6
  strikerId: string;
  nonStrikerId: string;
  nextBatterIndex: number; // index into the batting team's batters for the next new batter
  teamARuns: number;
  teamBRuns: number;
  // TODO(review): per the spec these count wickets TAKEN BY the team while bowling,
  // i.e. teamAWickets increases during Team B's innings.
  teamAWickets: number;
  teamBWickets: number;
  outcome: Outcome;
};

export type Teams = { A: Team; B: Team };

export function createGame(teams: Teams): Game {
  return {
    innings: 'A',
    overNumber: 1,
    ballNumber: 1,
    strikerId: teams.A.batters[0].playerId,
    nonStrikerId: teams.A.batters[1].playerId,
    nextBatterIndex: 2,
    teamARuns: 0,
    teamBRuns: 0,
    teamAWickets: 0,
    teamBWickets: 0,
    outcome: null,
  };
}

/** Wickets lost by the team currently batting. */
export function battingWicketsLost(game: Game): number {
  return game.innings === 'A' ? game.teamBWickets : game.teamAWickets;
}

function swapStrike(game: Game): void {
  [game.strikerId, game.nonStrikerId] = [game.nonStrikerId, game.strikerId];
}

/** Apply a delivered ball to the game state (mutates `game`). */
export function applyBall(game: Game, ball: Ball, teams: Teams): void {
  const battingTeam = teams[game.innings];

  // 1. Runs
  if (game.innings === 'A') game.teamARuns += ball.runs;
  else game.teamBRuns += ball.runs;

  // 2. Wicket: bowling team takes it, next batter comes in as striker
  let allOut = false;
  if (ball.wicket) {
    if (game.innings === 'A') game.teamBWickets += 1;
    else game.teamAWickets += 1;
    allOut = battingWicketsLost(game) >= MAX_WICKETS;
    if (!allOut) {
      game.strikerId = battingTeam.batters[game.nextBatterIndex].playerId;
      game.nextBatterIndex += 1;
    }
  }

  // 3. Odd runs swap strike
  if (ball.runs === 1 || ball.runs === 3) swapStrike(game);

  // Chasing team may have won on this ball
  game.outcome = checkOutcome(game, false);
  if (game.outcome) return;

  // 4. Advance ball / over
  const overComplete = game.ballNumber === BALLS_PER_OVER;
  const inningsComplete = allOut || (overComplete && game.overNumber === OVERS_PER_INNINGS);

  if (inningsComplete) {
    if (game.innings === 'A') startSecondInnings(game, teams);
    else game.outcome = checkOutcome(game, true);
    return;
  }

  if (overComplete) {
    game.overNumber += 1;
    game.ballNumber = 1;
    swapStrike(game);
  } else {
    game.ballNumber += 1;
  }
}

function startSecondInnings(game: Game, teams: Teams): void {
  game.innings = 'B';
  game.overNumber = 1;
  game.ballNumber = 1;
  game.strikerId = teams.B.batters[0].playerId;
  game.nonStrikerId = teams.B.batters[1].playerId;
  game.nextBatterIndex = 2;
}

/**
 * Win/draw rules (only decided during Team B's innings):
 * - B passes A's total at any point -> B wins
 * - B's innings ends (all out or 20 overs) behind -> A wins
 * - B's innings ends level -> DRAW
 */
export function checkOutcome(game: Game, inningsOver: boolean): Outcome {
  if (game.innings !== 'B') return null;
  if (game.teamBRuns > game.teamARuns) return { result: 'WIN', winner: 'B' };
  if (!inningsOver) return null;
  if (game.teamBRuns < game.teamARuns) return { result: 'WIN', winner: 'A' };
  return { result: 'DRAW' };
}
