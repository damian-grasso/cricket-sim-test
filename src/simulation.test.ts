import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { determineRuns, RUN_VALUES } from './models/Ball';
import { parsePlayersCsv } from './models/Player';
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

describe('determineRuns', () => {
  it('gives each run value roughly a 1/6 chance', () => {
    const rng = createRng(123);
    const n = 60_000;
    const counts = new Map<number, number>(RUN_VALUES.map((r) => [r, 0]));
    for (let i = 0; i < n; i++) {
      const r = determineRuns(rng);
      counts.set(r, counts.get(r)! + 1);
    }
    for (const r of RUN_VALUES) {
      expect(Math.abs(counts.get(r)! / n - 1 / 6)).toBeLessThan(0.02);
    }
  });
});
