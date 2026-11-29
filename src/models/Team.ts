import type { Approach } from './Ball';
import type { Player, TeamId } from './Player';

export type Team = {
  id: TeamId;
  batters: Player[]; // sorted by batting order
  bowlers: Player[]; // players with a bowling order, sorted
  approach: Approach; // batting approach
};

export function createTeam(players: Player[], id: TeamId, approach: Approach = 'BALANCED'): Team {
  const members = players.filter((p) => p.teamId === id);
  const batters = [...members].sort((a, b) => a.battingOrder - b.battingOrder);
  const bowlers = members
    .filter((p) => p.bowlingOrder !== null)
    .sort((a, b) => a.bowlingOrder! - b.bowlingOrder!);
  if (batters.length < 2) throw new Error(`Team ${id} needs at least 2 batters`);
  if (bowlers.length === 0) throw new Error(`Team ${id} has no bowlers`);
  return { id, batters, bowlers, approach };
}

/** Bowlers rotate every over: with 5 bowlers, each bowls 4 of the 20 overs. */
export function bowlerForOver(team: Team, over: number): Player {
  return team.bowlers[(over - 1) % team.bowlers.length];
}
