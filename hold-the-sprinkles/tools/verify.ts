// npm run verify: every verification layer in docs/SPEC.md. It is allowed to
// take a long time. Exits non-zero if any step fails. A summary is written to
// docs/VERIFY_REPORT.txt so the final report can quote it.

import { runPipeline, type Step } from './pipeline.ts';

const steps: Step[] = [
  { layer: '1 static', name: 'typecheck', cmd: 'npm run -s typecheck' },
  { layer: '1 static', name: 'lint', cmd: 'npm run -s lint' },
  { layer: '1 static', name: 'build (production)', cmd: 'npm run -s build' },
  { layer: '1 static', name: 'build (test)', cmd: 'npm run -s build:test' },
  { layer: '1 static', name: 'build (the trial shift)', cmd: 'npm run -s build:trial' },
  { layer: '2 rules', name: 'rule tests (1000 find seeds)', cmd: 'npx vitest run tests/rules' },
  { layer: '3 content', name: 'content tests', cmd: 'npx vitest run tests/content' },
  { layer: '4 balance', name: 'model players, policies and band limits match the brief', cmd: 'npx vitest run tests/tools' },
  { layer: '4 balance', name: 'policy matrix, draws 0, 1 and 2 of every player that flips a coin, judged two of three (D237)', cmd: 'node tools/balance/run.ts --matrix' },
  { layer: '10 sound', name: 'sound bank renders offline (not silent, no clipping, no offset)', cmd: 'npx vitest run tests/sound' },
  { layer: '6 whole game', name: 'random actions: three shifts played to the bell, never stuck', cmd: 'npx vitest run tests/game' },
  { layer: '8 budgets', name: 'budgets measured in Node (the tick, thirty minutes away, saves, playthroughs, the build), one file at a time', cmd: 'npx vitest run tests/budgets --no-file-parallelism' },
  // (with HTS_PAINT=always in the environment every page paints every frame it draws, not only those a test looks at: tests/e2e/paint.ts)
  { layer: '5-11 browser', name: 'all browser tests but the timed ones', cmd: 'npx playwright test --grep-invert @budget', env: { HTS_PLAY_ONCE: '1' } },
  { layer: '8 budgets', name: 'budgets measured in the browser (script time, counts, memory, opening, saves), alone on one worker', cmd: 'npx playwright test --grep @budget --workers=1', env: { HTS_PLAY_ONCE: '1' } },
  { layer: '8 budgets', name: "every budget in the brief's table, as measured above", cmd: 'node tools/budgets.ts', report: 'artifacts/budgets/table.txt' },
];

runPipeline('verify', steps, 'docs/VERIFY_REPORT.txt');
