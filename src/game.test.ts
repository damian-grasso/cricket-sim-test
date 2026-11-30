import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Ball, Runs } from './models/Ball';
import { applyBall, createGame, type Game, type Teams } from './models/Game';
import { parsePlayersCsv } from './models/Player';
import { createTeam } from './models/Team';
import { simulateGame } from './simulation';

const players = parsePlayersCsv(readFileSync(resolve(__dirname, '../player_data.csv'), 'utf8'));

// These tests skip the random part: we choose each ball's result ourselves and feed it to the game rules.
function newGame() {
  const teams: Teams = { A: createTeam(players, 'A'), B: createTeam(players, 'B') };
  return { game: createGame(teams), teams };
}

function play(game: Game, teams: Teams, runs: Runs, wicket = false) {
  const ball: Ball = { innings: game.innings, over: game.overNumber, ballNumber: game.ballNumber, batterId: game.strikerId, bowlerId: 'X', runs, wicket };
  applyBall(game, ball, teams);
}

/** Team A scores 20 (five 4s) and is then bowled out, so Team B needs 21 to win. */
function teamAMakes20() {
  const { game, teams } = newGame();
  for (let i = 0; i < 5; i++) play(game, teams, 4);
  for (let i = 0; i < 10; i++) play(game, teams, 0, true);
  return { game, teams };
}

describe('innings end', () => {
  it('ends after 120 balls (20 overs)', () => {
    const { game, teams } = newGame();
    for (let i = 0; i < 119; i++) play(game, teams, 0);
    expect(game.innings).toBe('A'); // one ball left
    play(game, teams, 0);
    expect(game.innings).toBe('B');
    expect(game.overNumber).toBe(1);
    expect(game.ballNumber).toBe(1);
  });

  it('edge case: ends immediately when all out (10 wickets)', () => {
    const { game, teams } = newGame();
    for (let i = 0; i < 9; i++) play(game, teams, 0, true);
    expect(game.innings).toBe('A'); // 9 down, still batting
    play(game, teams, 0, true);
    expect(game.teamAWickets).toBe(10);
    expect(game.innings).toBe('B'); // Team B's openers are in
    expect(game.strikerId).toBe('B01');
    expect(game.nonStrikerId).toBe('B02');
  });
});

describe('match result', () => {
  it('Team B wins, and the chase stops on the ball that passes the target', () => {
    const { game, teams } = teamAMakes20();
    for (let i = 0; i < 5; i++) play(game, teams, 4); // B on 20: level, not yet a win
    expect(game.outcome).toBeNull();
    play(game, teams, 1); // B on 21
    expect(game.outcome).toEqual({ result: 'WIN', winner: 'B' });
  });

  it('Team A wins when Team B finishes short', () => {
    const { game, teams } = teamAMakes20();
    for (let i = 0; i < 10; i++) play(game, teams, 0, true); // B all out for 0
    expect(game.outcome).toEqual({ result: 'WIN', winner: 'A' });
  });

  it('in real simulations, no ball is bowled after Team B passes the target', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const { game, balls } = simulateGame(players, seed);
      if (game.outcome?.result !== 'WIN' || game.outcome.winner !== 'B') continue;
      const bBalls = balls.filter((b) => b.innings === 'B');
      const runsBeforeLastBall = bBalls.slice(0, -1).reduce((sum, b) => sum + b.runs, 0);
      expect(runsBeforeLastBall).toBeLessThanOrEqual(game.teamARuns); // hadn't won yet
      expect(game.teamBRuns).toBeGreaterThan(game.teamARuns); // the last ball won it
    }
  });
});
