import type { Ball } from './models/Ball';
import type { Player } from './models/Player';
import { simulateFirstInnings, type Approaches } from './simulation';

export type Scenario = { name: string; players: Player[] };

export type InningsSummary = {
  innings: number;
  legalBalls: number;
  totalRuns: number;
  totalWickets: number;
  totalBoundaries: number;
  meanRuns: number;
  meanWickets: number;
  runsPerBall: number;
  boundariesPerBall: number;
  wicketsPerBall: number;
};

export type ScenarioResult = { scenario: string } & InningsSummary;

export type ValidationReport = {
  seeds: { from: number; to: number };
  approaches: Approaches;
  scenarios: ScenarioResult[];
};

/** The model has no extras (wides / no-balls), so every delivery is a legal ball. */
export function isLegalBall(_ball: Ball): boolean {
  return true;
}

/** Means are per innings; per-ball rates are pooled totals divided by pooled legal balls. */
export function summariseInnings(innings: Ball[][]): InningsSummary {
  let legalBalls = 0, totalRuns = 0, totalWickets = 0, totalBoundaries = 0;
  for (const balls of innings) {
    for (const b of balls) {
      if (isLegalBall(b)) legalBalls += 1;
      totalRuns += b.runs;
      if (b.wicket) totalWickets += 1;
      if (b.runs === 4 || b.runs === 6) totalBoundaries += 1;
    }
  }
  const n = innings.length;
  return {
    innings: n,
    legalBalls,
    totalRuns,
    totalWickets,
    totalBoundaries,
    meanRuns: totalRuns / n,
    meanWickets: totalWickets / n,
    runsPerBall: totalRuns / legalBalls,
    boundariesPerBall: totalBoundaries / legalBalls,
    wicketsPerBall: totalWickets / legalBalls,
  };
}

/** Runs one first innings (Team A batting vs Team B) per seed for every scenario, using the same seeds each time. */
export function runValidation(
  scenarios: Scenario[],
  seedFrom = 1,
  seedTo = 1000,
  approaches: Approaches = { A: 'BALANCED', B: 'BALANCED' },
): ValidationReport {
  return {
    seeds: { from: seedFrom, to: seedTo },
    approaches,
    scenarios: scenarios.map(({ name, players }) => {
      const innings: Ball[][] = [];
      for (let seed = seedFrom; seed <= seedTo; seed++) 
        innings.push(simulateFirstInnings(players, seed, approaches).balls);
      return { scenario: name, ...summariseInnings(innings) };
    }),
  };
}
