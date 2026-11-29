import type { Ball } from './models/Ball';
import type { Game } from './models/Game';
import type { Player, TeamId } from './models/Player';
import type { SimulationResult } from './simulation';

export type BattingLine = { playerId: string; teamId: TeamId; battingOrder: number; ballsFaced: number; runs: number; dismissed: boolean };
export type BowlingLine = { playerId: string; teamId: TeamId; bowlingOrder: number; ballsBowled: number; runsConceded: number; wickets: number };

/**
 * Everyone who came to the crease, ordered by innings (A, then B), then batting order. Batters enter in order, so that is
 * the first (wickets lost + 2) of the batting order. This includes batters who never faced a ball.
 */
export function battingSummary(players: Player[], game: Game, balls: Ball[]): BattingLine[] {
  const lines: BattingLine[] = [];
  for (const teamId of ['A', 'B'] as const) {
    const teamBalls = balls.filter((b) => b.innings === teamId);
    if (teamBalls.length === 0) continue; // innings never started
    const wicketsLost = teamId === 'A' ? game.teamAWickets : game.teamBWickets;
    const batters = players
      .filter((p) => p.teamId === teamId)
      .sort((a, b) => a.battingOrder - b.battingOrder)
      .slice(0, wicketsLost + 2);
    for (const p of batters) {
      const faced = teamBalls.filter((b) => b.batterId === p.playerId);
      lines.push({
        playerId: p.playerId,
        teamId,
        battingOrder: p.battingOrder,
        ballsFaced: faced.length,
        runs: faced.reduce((sum, b) => sum + b.runs, 0),
        dismissed: faced.some((b) => b.wicket),
      });
    }
  }
  return lines;
}

/**
 * Everyone who bowled at least one ball, ordered by innings (A, then B), then bowling order.
 * Innings A is bowled by Team B, so Team B's bowlers come first.
 */
export function bowlingSummary(players: Player[], balls: Ball[]): BowlingLine[] {
  const order = new Map(players.map((p) => [p.playerId, p.bowlingOrder ?? Infinity]));
  const byBowler = new Map<string, BowlingLine>();
  for (const b of balls) {
    let line = byBowler.get(b.bowlerId);
    if (!line) {
      line = { playerId: b.bowlerId, teamId: b.innings === 'A' ? 'B' : 'A', bowlingOrder: order.get(b.bowlerId)!, ballsBowled: 0, runsConceded: 0, wickets: 0 };
      byBowler.set(b.bowlerId, line);
    }
    line.ballsBowled += 1;
    line.runsConceded += b.runs;
    if (b.wicket) line.wickets += 1;
  }
  const inningsBowled = (l: BowlingLine) => (l.teamId === 'B' ? 0 : 1);
  return [...byBowler.values()].sort(
    (a, b) => inningsBowled(a) - inningsBowled(b) || a.bowlingOrder - b.bowlingOrder,
  );
}

/** All reports for one match in a single object (for JSON export). */
export function matchReport(players: Player[], result: SimulationResult) {
  const { seed, approaches, game, balls } = result;
  return {
    seed,
    approaches,
    matchResult: {
      outcome: game.outcome,
      teamA: { runs: game.teamARuns, wicketsLost: game.teamAWickets },
      teamB: { runs: game.teamBRuns, wicketsLost: game.teamBWickets },
    },
    ballByBall: balls,
    battingSummary: battingSummary(players, game, balls),
    bowlingSummary: bowlingSummary(players, balls),
  };
}
