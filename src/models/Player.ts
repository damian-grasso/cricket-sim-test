export type TeamId = 'A' | 'B';

export type Player = {
  teamId: TeamId;
  playerId: string;
  name: string;
  battingOrder: number;
  bowlingOrder: number | null; // null = does not bowl
  battingRating: number;
  bowlingRating: number;
};

/** Parse the player CSV (one player per line). Columns are looked up by header name. */
export function parsePlayersCsv(text: string): Player[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines[0].split(',').map((h) => h.trim());
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i === -1) throw new Error(`CSV missing column: ${name}`);
    return i;
  };
  const idx = {
    teamId: col('team_id'),
    playerId: col('player_id'),
    name: col('name'),
    battingOrder: col('batting_order'),
    bowlingOrder: col('bowling_order'),
    battingRating: col('batting_rating'),
    bowlingRating: col('bowling_rating'),
  };

  return lines.slice(1).map((line) => {
    const f = line.split(',').map((v) => v.trim());
    const teamId = f[idx.teamId];
    if (teamId !== 'A' && teamId !== 'B') throw new Error(`Invalid team_id: ${teamId}`);
    const bowling = f[idx.bowlingOrder] ?? '';
    return {
      teamId,
      playerId: f[idx.playerId],
      name: f[idx.name],
      battingOrder: Number(f[idx.battingOrder]),
      bowlingOrder: bowling === '' ? null : Number(bowling),
      battingRating: Number(f[idx.battingRating]),
      bowlingRating: Number(f[idx.bowlingRating]),
    };
  });
}
