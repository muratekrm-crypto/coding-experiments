// One worker of pool.ts: plays the shifts it is sent and posts each result back.
// unplan.ts reads HTS_UNPLAN, which the worker inherits from the main thread.

import { parentPort } from 'node:worker_threads';
import './unplan.ts';
import type { Job } from './pool.ts';
import { runModel } from './sim-run.ts';

parentPort!.on('message', (m: { i: number; job: Job }) => {
  // a worker thread's port, not a window: there is no target origin to give
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  parentPort!.postMessage({ i: m.i, r: runModel(m.job.seed, m.job.model, m.job.secs, undefined, m.job.from, m.job.draw) });
});
