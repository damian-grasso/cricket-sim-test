import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { determineRuns, runWeights, RUN_VALUES, wicketProbability, MAX_WICKET_P, MIN_WICKET_P } from './models/Ball';
import type { Player } from './models/Player';
import { parsePlayersCsv } from './models/Player';
import { battingSummary, bowlingSummary, matchReport } from './reports';
import { createRng, simulateGame } from './simulation';

const players = parsePlayersCsv(readFileSync(resolve(__dirname, '../player_data.csv'), 'utf8'));

describe('simulateGame', () => {
  it('is reproducible for the same seed', () => {
    expect(simulateGame(players, 42)).toEqual(simulateGame(players, 42));
    expect(simulateGame(players, 42).balls).not.toEqual(simulateGame(players, 43).balls);
  });

  it('produces a valid game for many seeds', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { game, balls } = simulateGame(players, seed);
      expect(game.outcome).not.toBeNull();
      expect(balls.length).toBeLessThanOrEqual(240);
      expect(balls.filter((b) => b.innings === 'A').length).toBeLessThanOrEqual(120);
      expect(balls.filter((b) => b.innings === 'B').length).toBeLessThanOrEqual(120);
      expect(balls.filter((b) => b.wicket).every((b) => b.runs === 0)).toBe(true);
      expect(game.teamAWickets).toBeLessThanOrEqual(10);
      expect(game.teamBWickets).toBeLessThanOrEqual(10);
    }
  });
});

const player = (battingRating: number, bowlingRating: number): Player => ({
  teamId: 'A', playerId: 'X', name: 'X', battingOrder: 1, bowlingOrder: 1, battingRating, bowlingRating,
});
const share = (w: number[], i: number) => w[i] / w.reduce((a, b) => a + b, 0);
const DOT = 0, FOUR = 4, SIX = 5; // indexes into RUN_VALUES

describe('determineRuns', () => {
  it('matches its weights', () => {
    const weights = runWeights(player(70, 0), player(0, 70), 'BALANCED');
    const rng = createRng(123);
    const n = 60_000;
    const counts = RUN_VALUES.map(() => 0);
    for (let i = 0; i < n; i++) counts[RUN_VALUES.indexOf(determineRuns(rng, weights))]++;
    RUN_VALUES.forEach((_, i) => expect(Math.abs(counts[i] / n - share(weights, i))).toBeLessThan(0.02));
  });
});

describe('approach and skill gap', () => {
  const bowler = player(0, 70);
  const strong = player(90, 0);
  const weak = player(40, 0);

  it('Aggressive takes more risk and hits more boundaries than Balanced', () => {
    expect(wicketProbability(strong, bowler, 'AGGRESSIVE')).toBeGreaterThan(wicketProbability(strong, bowler, 'BALANCED'));
    const agg = runWeights(strong, bowler, 'AGGRESSIVE');
    const bal = runWeights(strong, bowler, 'BALANCED');
    expect(share(agg, FOUR) + share(agg, SIX)).toBeGreaterThan(share(bal, FOUR) + share(bal, SIX));
  });

  it('a stronger batter gets out less, has fewer dots and more boundaries', () => {
    expect(wicketProbability(strong, bowler, 'BALANCED')).toBeLessThan(wicketProbability(weak, bowler, 'BALANCED'));
    const s = runWeights(strong, bowler, 'BALANCED');
    const w = runWeights(weak, bowler, 'BALANCED');
    expect(share(s, DOT)).toBeLessThan(share(w, DOT));
    expect(share(s, FOUR)).toBeGreaterThan(share(w, FOUR));
  });

  it('clamps the wicket chance at extreme ratings', () => {
    expect(wicketProbability(player(100, 0), player(0, 0), 'BALANCED')).toBe(MIN_WICKET_P);
    expect(wicketProbability(player(0, 0), player(0, 100), 'AGGRESSIVE')).toBeLessThanOrEqual(MAX_WICKET_P);
  });
});

describe('reports', () => {
  it('batting and bowling summaries add up to the match totals', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { game, balls } = simulateGame(players, seed);
      const batting = battingSummary(players, game, balls);
      const bowling = bowlingSummary(players, balls);
      for (const t of ['A', 'B'] as const) {
        const bat = batting.filter((l) => l.teamId === t);
        const bowl = bowling.filter((l) => l.teamId !== t); // bowlers facing team t
        const runs = t === 'A' ? game.teamARuns : game.teamBRuns;
        const wickets = t === 'A' ? game.teamAWickets : game.teamBWickets;
        const faced = balls.filter((b) => b.innings === t).length;
        expect(bat.reduce((s, l) => s + l.runs, 0)).toBe(runs);
        expect(bat.filter((l) => l.dismissed).length).toBe(wickets);
        expect(bat.reduce((s, l) => s + l.ballsFaced, 0)).toBe(faced);
        expect(bowl.reduce((s, l) => s + l.runsConceded, 0)).toBe(runs);
        expect(bowl.reduce((s, l) => s + l.wickets, 0)).toBe(wickets);
        expect(bowl.reduce((s, l) => s + l.ballsBowled, 0)).toBe(faced);
      }
      expect(batting.map((l) => l.playerId)).toEqual(
        [...batting].sort((x, y) => x.teamId.localeCompare(y.teamId) || x.battingOrder - y.battingOrder).map((l) => l.playerId),
      );
      // B's bowlers (innings A) first, then bowling order
      expect(bowling.map((l) => l.playerId)).toEqual(
        [...bowling].sort((x, y) => y.teamId.localeCompare(x.teamId) || x.bowlingOrder - y.bowlingOrder).map((l) => l.playerId),
      );
    }
  });
});

describe('matchReport', () => {
  it('bundles every report and survives a JSON round trip', () => {
    const result = simulateGame(players, 7, { A: 'AGGRESSIVE', B: 'BALANCED' });
    const report = matchReport(players, result);
    expect(report.seed).toBe(7);
    expect(report.ballByBall).toHaveLength(result.balls.length);
    expect(report.matchResult.outcome).toEqual(result.game.outcome);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });
});
