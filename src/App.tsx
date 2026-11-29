import { useState } from 'react';
import { parsePlayersCsv, type Player } from './models/Player';
import type { Approach } from './models/Ball';
import { simulateGame, type Approaches, type SimulationResult } from './simulation';

export default function App() {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [seed, setSeed] = useState(42);
  const [approaches, setApproaches] = useState<Approaches>({ A: 'BALANCED', B: 'BALANCED' });
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    setResult(null);
    setError(null);
    if (!file) return;
    try {
      setPlayers(parsePlayersCsv(await file.text()));
    } catch (e) {
      setPlayers(null);
      setError((e as Error).message);
    }
  }

  function onSimulate() {
    if (!players) return;
    try {
      setResult(simulateGame(players, seed, approaches));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const names = new Map(players?.map((p) => [p.playerId, p.name]));
  const name = (id: string) => `${names.get(id) ?? id} (${id})`;

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 16, maxWidth: 900 }}>
      <h1>T20 Cricket Simulator</h1>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <input type="file" accept=".csv" onChange={(e) => onFile(e.target.files?.[0])} />
        <label>
          Seed{' '}
          <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} style={{ width: 100 }} />
        </label>
        {(['A', 'B'] as const).map((t) => (
          <label key={t}>
            Team {t}{' '}
            <select
              value={approaches[t]}
              onChange={(e) => setApproaches({ ...approaches, [t]: e.target.value as Approach })}
            >
              <option value="BALANCED">Balanced</option>
              <option value="AGGRESSIVE">Aggressive</option>
            </select>
          </label>
        ))}
        <button onClick={onSimulate} disabled={!players}>
          Simulate
        </button>
      </div>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {result && (
        <>
          <h2>
            {result.game.outcome?.result === 'WIN' ? `WIN — Team ${result.game.outcome.winner}` : result.game.outcome?.result}
          </h2>
          <p>
            Team A: {result.game.teamARuns}/{result.game.teamAWickets} &nbsp;|&nbsp; Team B: {result.game.teamBRuns}/
            {result.game.teamBWickets} &nbsp;|&nbsp; {result.balls.length} balls
          </p>

          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead>
              <tr>
                {['Innings', 'Over.Ball', 'Batter', 'Bowler', 'Runs', 'Wicket'].map((h) => (
                  <th key={h} style={{ textAlign: 'left', borderBottom: '1px solid #999', padding: 4 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.balls.map((b, i) => (
                <tr key={i} style={{ background: b.wicket ? '#fdd' : undefined }}>
                  <td style={{ padding: 4 }}>{b.innings}</td>
                  <td style={{ padding: 4 }}>
                    {b.over}.{b.ballNumber}
                  </td>
                  <td style={{ padding: 4 }}>{name(b.batterId)}</td>
                  <td style={{ padding: 4 }}>{name(b.bowlerId)}</td>
                  <td style={{ padding: 4 }}>{b.runs}</td>
                  <td style={{ padding: 4 }}>{b.wicket ? 'Y' : 'N'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
