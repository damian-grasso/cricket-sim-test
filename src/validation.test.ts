import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Ball, Runs } from './models/Ball';
import { parsePlayersCsv, type Player } from './models/Player';
import { simulateFirstInnings, simulateGame } from './simulation';
import { runValidation, summariseInnings } from './validation';

const load = (file: string) => parsePlayersCsv(readFileSync(resolve(__dirname, '..', file), 'utf8'));
const baseline = load('player_data.csv');
const strongerBatting = load('player_data_stronger_batting_team_a.csv');
const strongerBowling = load('player_data_stronger_bowling_team_b.csv');

describe('simulateFirstInnings', () => {
  it('only plays Team A innings and ends at all out or 20 overs', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { game, balls } = simulateFirstInnings(baseline, seed);
      expect(balls.every((b) => b.innings === 'A')).toBe(true);
      expect(balls.length === 120 || game.teamAWickets === 10).toBe(true);
    }
  });

  it('matches Team A innings of the full game for the same seed', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const full = simulateGame(baseline, seed).balls.filter((b) => b.innings === 'A');
      expect(simulateFirstInnings(baseline, seed).balls).toEqual(full);
    }
  });
});

const ball = (runs: Runs, wicket = false): Ball => ({ innings: 'A', over: 1, ballNumber: 1, batterId: 'X', bowlerId: 'Y', runs, wicket });

describe('summariseInnings', () => {
  it('reports per-innings means and pooled per-ball rates', () => {
    // Innings 1: 4 balls, 5 runs, 1 wicket, 1 boundary. Innings 2: 1 ball, 6 runs, 1 boundary.
    const s = summariseInnings([[ball(4), ball(1), ball(0, true), ball(0)], [ball(6)]]);
    expect(s).toMatchObject({ innings: 2, legalBalls: 5, totalRuns: 11, totalWickets: 1, totalBoundaries: 2 });
    expect(s.meanRuns).toBe(5.5);
    expect(s.meanWickets).toBe(0.5);
    expect(s.runsPerBall).toBeCloseTo(11 / 5);
    expect(s.boundariesPerBall).toBeCloseTo(2 / 5);
    expect(s.wicketsPerBall).toBeCloseTo(1 / 5);
    // Pooled, not the average of per-innings rates ((5/4 + 6/1) / 2 = 3.625)
    expect(s.runsPerBall).not.toBeCloseTo(3.625);
  });
});

describe('scenario files', () => {
  const ratings = (ps: Player[]) => new Map(ps.map((p) => [p.playerId, p]));
  const cap = (r: number) => Math.min(100, r + 10);

  it('apply +10 (capped at 100) only to the modified group', () => {
    const bat = ratings(strongerBatting);
    const bowl = ratings(strongerBowling);
    for (const p of baseline) {
      const b = bat.get(p.playerId)!;
      expect(b.battingRating).toBe(p.teamId === 'A' ? cap(p.battingRating) : p.battingRating);
      expect(b.bowlingRating).toBe(p.bowlingRating);
      const w = bowl.get(p.playerId)!;
      expect(w.battingRating).toBe(p.battingRating);
      // Only Team B's bowlers bowl in the first innings, so only they need the boost
      const boosted = p.teamId === 'B' && p.bowlingOrder !== null;
      expect(w.bowlingRating).toBe(boosted ? cap(p.bowlingRating) : p.bowlingRating);
    }
    for (const p of [...strongerBatting, ...strongerBowling]) {
      expect(p.battingRating).toBeLessThanOrEqual(100);
      expect(p.bowlingRating).toBeLessThanOrEqual(100);
    }
  });
});

describe('runValidation', () => {
  it('moves the rates in the expected direction', () => {
    const [base, agg, bat, bowl] = runValidation(
      [
        { name: 'Baseline', players: baseline, approach: 'BALANCED' },
        { name: 'Aggressive', players: baseline, approach: 'AGGRESSIVE' },
        { name: 'Bat', players: strongerBatting, approach: 'BALANCED' },
        { name: 'Bowl', players: strongerBowling, approach: 'BALANCED' },
      ],
      1,
      1000,
    ).scenarios;
    expect(agg.runsPerBall).toBeGreaterThan(base.runsPerBall);
    expect(agg.boundariesPerBall).toBeGreaterThan(base.boundariesPerBall);
    expect(agg.wicketsPerBall).toBeGreaterThan(base.wicketsPerBall);
    expect(agg.approach).toBe('AGGRESSIVE');
    expect(bat.runsPerBall).toBeGreaterThan(base.runsPerBall);
    expect(bat.wicketsPerBall).toBeLessThan(base.wicketsPerBall);
    expect(bowl.runsPerBall).toBeLessThan(base.runsPerBall);
    expect(bowl.wicketsPerBall).toBeGreaterThan(base.wicketsPerBall);
    expect(base.innings).toBe(1000);
  });
});
