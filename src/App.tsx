import { useState } from 'react';
import { parsePlayersCsv, type Player } from './models/Player';
import type { Approach } from './models/Ball';
import { battingSummary, bowlingSummary, matchReport } from './reports';
import { simulateGame, type Approaches, type SimulationResult } from './simulation';
import { runValidation, type ValidationReport } from './validation';
import baselineCsv from '../player_data.csv?raw';
import strongerBattingCsv from '../player_data_stronger_batting_team_a.csv?raw';
import strongerBowlingCsv from '../player_data_stronger_bowling_team_b.csv?raw';

const VALIDATION_SCENARIOS: [string, string][] = [
  ['Baseline', baselineCsv],
  ['Team A batting +10', strongerBattingCsv],
  ['Team B bowling +10', strongerBowlingCsv],
];

type ReportId = 'balls' | 'batting' | 'bowling';
const REPORTS: [ReportId, string][] = [
  ['balls', 'Ball-by-ball'],
  ['batting', 'Batting summary'],
  ['bowling', 'Bowling summary'],
];
const ROW_HEIGHT = 28;
const cell = { padding: '0 8px', height: ROW_HEIGHT, textAlign: 'left' as const };

function Table({ headers, rows, highlight }: { headers: string[]; rows: (string | number)[][]; highlight?: boolean[] }) {
  return (
    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} style={{ ...cell, borderBottom: '1px solid #999', position: 'sticky', top: 0, background: '#fff' }}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} style={{ background: highlight?.[i] ? '#fdd' : undefined }}>
            {r.map((v, j) => (
              <td key={j} style={cell}>
                {v}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function App() {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [seed, setSeed] = useState(42);
  const [approaches, setApproaches] = useState<Approaches>({ A: 'BALANCED', B: 'BALANCED' });
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [report, setReport] = useState<ReportId>('balls');
  const [error, setError] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationReport | null>(null);

  function onValidate() {
    setValidation(runValidation(VALIDATION_SCENARIOS.map(([name, csv]) => ({ name, players: parsePlayersCsv(csv) }))));
  }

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

  function onDownload() {
    if (!players || !result) return;
    const json = JSON.stringify(matchReport(players, result), null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `match-seed-${result.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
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

          <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
            {REPORTS.map(([id, label]) => (
              <button
                key={id}
                onClick={() => setReport(id)}
                style={{
                  borderRadius: 999,
                  padding: '6px 14px',
                  border: '1px solid #333',
                  cursor: 'pointer',
                  background: report === id ? '#333' : 'transparent',
                  color: report === id ? '#fff' : '#333',
                }}
              >
                {label}
              </button>
            ))}
            <button onClick={onDownload} style={{ marginLeft: 'auto', cursor: 'pointer' }}>
              Download JSON
            </button>
          </div>

          {report === 'balls' && (
            <div style={{ maxHeight: ROW_HEIGHT * 51, overflowY: 'auto' }}>
              <Table
                headers={['Innings', 'Over.Ball', 'Batter', 'Bowler', 'Result']}
                rows={result.balls.map((b) => [b.innings, `${b.over}.${b.ballNumber}`, name(b.batterId), name(b.bowlerId), b.wicket ? 'W' : b.runs])}
                highlight={result.balls.map((b) => b.wicket)}
              />
            </div>
          )}
          {report === 'batting' && (
            <Table
              headers={['Team', 'Batting order', 'Player', 'Balls faced', 'Runs', 'Dismissed']}
              rows={battingSummary(players!, result.game, result.balls).map((l) => [
                l.teamId, l.battingOrder, name(l.playerId), l.ballsFaced, l.runs, l.dismissed ? 'Yes' : 'No',
              ])}
            />
          )}
          {report === 'bowling' && (
            <Table
              headers={['Team', 'Bowling order', 'Player', 'Balls bowled', 'Runs conceded', 'Wickets']}
              rows={bowlingSummary(players!, result.balls).map((l) => [l.teamId, l.bowlingOrder, name(l.playerId), l.ballsBowled, l.runsConceded, l.wickets])}
            />
          )}
        </>
      )}

      <h2 style={{ marginTop: 32 }}>Validation (Task 2)</h2>
      <p>
        1,000 first innings (Team A batting vs Team B, both Balanced) per scenario, seeds 1–1,000. Per-ball rates are pooled
        across all innings.
      </p>
      <button onClick={onValidate} style={{ cursor: 'pointer' }}>
        Run validation
      </button>
      {validation && (
        <div style={{ marginTop: 12 }}>
          <Table
            headers={['Scenario', 'Mean runs', 'Mean wickets', 'Runs/ball', 'Boundaries/ball', 'Wickets/ball']}
            rows={validation.scenarios.map((s) => [
              s.scenario,
              s.meanRuns.toFixed(2),
              s.meanWickets.toFixed(2),
              s.runsPerBall.toFixed(4),
              s.boundariesPerBall.toFixed(4),
              s.wicketsPerBall.toFixed(4),
            ])}
          />
        </div>
      )}
    </main>
  );
}
