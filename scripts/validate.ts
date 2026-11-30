import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parsePlayersCsv } from '../src/models/Player';
import { runValidation } from '../src/validation';

const root = resolve(__dirname, '..');
const load = (file: string) => parsePlayersCsv(readFileSync(resolve(root, file), 'utf8'));

const baseline = load('player_data.csv');
const report = runValidation([
  { name: 'Baseline (Balanced)', players: baseline, approach: 'BALANCED' },
  { name: 'Baseline (Aggressive)', players: baseline, approach: 'AGGRESSIVE' },
  { name: 'Team A batting +10', players: load('player_data_stronger_batting_team_a.csv'), approach: 'BALANCED' },
  { name: 'Team B bowling +10', players: load('player_data_stronger_bowling_team_b.csv'), approach: 'BALANCED' },
]);

console.log(`First innings (Team A batting), seeds ${report.seeds.from}-${report.seeds.to}. Approach is Team A's batting approach.`);
console.table(
  report.scenarios.map((s) => ({
    Scenario: s.scenario,
    Approach: s.approach,
    'Mean runs': +s.meanRuns.toFixed(2),
    'Mean wickets': +s.meanWickets.toFixed(2),
    'Runs/ball': +s.runsPerBall.toFixed(4),
    'Boundaries/ball': +s.boundariesPerBall.toFixed(4),
    'Wickets/ball': +s.wicketsPerBall.toFixed(4),
  })),
);

const out = resolve(root, 'result/task-2-validation.json');
writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
console.log(`Wrote ${out}`);
