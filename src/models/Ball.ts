import type { TeamId } from './Player';

export type Runs = 0 | 1 | 2 | 3 | 4 | 6;
export type Rng = () => number;

export const WICKET_PROBABILITY = 0.1;
export const RUN_VALUES: readonly Runs[] = [0, 1, 2, 3, 4, 6];

export type Ball = {
  innings: TeamId;
  over: number;
  ballNumber: number;
  batterId: string; // always the striker
  bowlerId: string;
  runs: Runs;
  wicket: boolean;
};

export function isWicket(rng: Rng): boolean {
  return rng() <= WICKET_PROBABILITY;
}

/** Each run value has an equal 1/6 chance. */
export function determineRuns(rng: Rng): Runs {
  return RUN_VALUES[Math.floor(rng() * RUN_VALUES.length)];
}

/** Wicket is decided first; a wicket scores 0 runs. */
export function bowlBall(
  innings: TeamId,
  over: number,
  ballNumber: number,
  batterId: string,
  bowlerId: string,
  rng: Rng,
): Ball {
  const wicket = isWicket(rng);
  const runs = wicket ? 0 : determineRuns(rng);
  return { innings, over, ballNumber, batterId, bowlerId, runs, wicket };
}
