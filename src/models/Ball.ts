import type { Player, TeamId } from './Player';

export type Runs = 0 | 1 | 2 | 3 | 4 | 6;
export type Rng = () => number;
export type Approach = 'AGGRESSIVE' | 'BALANCED';

export const RUN_VALUES: readonly Runs[] = [0, 1, 2, 3, 4, 6];

/** Wicket chance per ball for an evenly matched batter and bowler. */
export const WICKET_BASE: Record<Approach, number> = { AGGRESSIVE: 0.07, BALANCED: 0.05 };
export const MIN_WICKET_P = 0.01;
export const MAX_WICKET_P = 0.5;

/** Starting weights for each run value (0, 1, 2, 3, 4, 6), before skill adjustment. */
export const RUN_WEIGHTS: Record<Approach, readonly number[]> = {
  BALANCED: [35, 35, 10, 2, 12, 6],
  AGGRESSIVE: [32, 28, 8, 2, 18, 12],
};

/**
 * How strongly each run value reacts to the skill gap (0, 1, 2, 3, 4, 6).
 * Negative = less likely when the batter is better (dots); boundaries react most.
 */
export const SKILL_SENSITIVITY: readonly number[] = [-1, 0.25, 0.5, 0.5, 1, 1];

export type Ball = {
  innings: TeamId;
  over: number;
  ballNumber: number;
  batterId: string; // always the striker
  bowlerId: string;
  runs: Runs;
  wicket: boolean;
};

/** Positive = batter is better than the bowler. */
export function skillGap(batter: Player, bowler: Player): number {
  return batter.battingRating - bowler.bowlingRating;
}

export function wicketProbability(batter: Player, bowler: Player, approach: Approach): number {
  const skillFactor = 1 - skillGap(batter, bowler) / 100;
  const p = WICKET_BASE[approach] * skillFactor;
  return Math.min(MAX_WICKET_P, Math.max(MIN_WICKET_P, p));
}

/** Run weights for this matchup, in RUN_VALUES order. */
export function runWeights(batter: Player, bowler: Player, approach: Approach): number[] {
  const gap = skillGap(batter, bowler) / 100;
  return RUN_WEIGHTS[approach].map((w, i) => w * Math.max(0, 1 + SKILL_SENSITIVITY[i] * gap));
}

export function isWicket(rng: Rng, probability: number): boolean {
  return rng() <= probability;
}

/** Weighted draw: each run value's chance is its weight divided by the total. */
export function determineRuns(rng: Rng, weights: readonly number[]): Runs {
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) return RUN_VALUES[i];
  }
  return RUN_VALUES[RUN_VALUES.length - 1];
}

/** Wicket is decided first; a wicket scores 0 runs. */
export function bowlBall(
  innings: TeamId,
  over: number,
  ballNumber: number,
  batter: Player,
  bowler: Player,
  approach: Approach,
  rng: Rng,
): Ball {
  const wicket = isWicket(rng, wicketProbability(batter, bowler, approach));
  const runs = wicket ? 0 : determineRuns(rng, runWeights(batter, bowler, approach));
  return { innings, over, ballNumber, batterId: batter.playerId, bowlerId: bowler.playerId, runs, wicket };
}
