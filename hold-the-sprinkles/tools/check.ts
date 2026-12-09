// npm run check: the quick subset for every commit. The static layer, the
// rules, the content checks, one seed of the reference policy, and the first
// five minutes through real input.

import { runPipeline, type Step } from './pipeline.ts';

const steps: Step[] = [
  { layer: '1 static', name: 'typecheck', cmd: 'npm run -s typecheck' },
  { layer: '1 static', name: 'lint', cmd: 'npm run -s lint' },
  { layer: '1 static', name: 'build (production)', cmd: 'npm run -s build' },
  { layer: '1 static', name: 'build (test)', cmd: 'npm run -s build:test' },
  { layer: '2 rules', name: 'rule tests (30 find seeds)', cmd: 'npx vitest run tests/rules', env: { HTS_FIND_SEEDS: '30' } },
  { layer: '3 content', name: 'content tests', cmd: 'npx vitest run tests/content' },
  { layer: '4 balance', name: 'reference policy, one seed', cmd: 'node tools/balance/run.ts --quick' },
  { layer: '5 real input', name: 'browser tests tagged @check', cmd: 'npx playwright test --grep @check' },
];

runPipeline('check', steps);
