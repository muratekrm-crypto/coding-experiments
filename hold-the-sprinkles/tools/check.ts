// npm run check: the quick subset for every commit. The static layer, the
// rules, the content checks, the reference policy's three draws on the house
// seed (judged two of three, D237), the sound bank, half an hour of random
// actions, and the browser tests tagged @check (the first minutes through real
// input, Node/browser determinism, and the honest-picture check).

import { runPipeline, type Step } from './pipeline.ts';

const steps: Step[] = [
  { layer: '1 static', name: 'typecheck', cmd: 'npm run -s typecheck' },
  { layer: '1 static', name: 'lint', cmd: 'npm run -s lint' },
  { layer: '1 static', name: 'build (production)', cmd: 'npm run -s build' },
  { layer: '1 static', name: 'build (test)', cmd: 'npm run -s build:test' },
  { layer: '1 static', name: 'build (the trial shift)', cmd: 'npm run -s build:trial' },
  { layer: '2 rules', name: 'rule tests (30 find seeds)', cmd: 'npx vitest run tests/rules', env: { HTS_FIND_SEEDS: '30' } },
  { layer: '3 content', name: 'content tests', cmd: 'npx vitest run tests/content' },
  { layer: '4 balance', name: 'model players, policies and band limits match the brief', cmd: 'npx vitest run tests/tools' },
  { layer: '4 balance', name: 'reference policy, house seed, three draws judged two of three (D237)', cmd: 'node tools/balance/run.ts --quick' },
  { layer: '10 sound', name: 'sound bank renders offline (not silent, no clipping, no offset)', cmd: 'npx vitest run tests/sound' },
  { layer: '6 whole game', name: 'random actions: half an hour of one shift, never stuck', cmd: 'npx vitest run tests/game', env: { HTS_RANDOM_HOURS: '0.5' } },
  { layer: '5 real input', name: 'browser tests tagged @check (real input, determinism, honesty)', cmd: 'npx playwright test --grep @check' },
];

runPipeline('check', steps);
