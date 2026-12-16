// Runs many shifts of the model players at once, one worker thread a core.
// Each job is one shift (a policy on a seed to a horizon); the results come
// back in job order, exactly as runModel would have returned them one by one
// (a shift is deterministic, so the thread it runs on changes nothing).

import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { PolicyId } from './models.ts';
import type { HelpingFrom, RunResult } from './sim-run.ts';

export interface Job {
  seed: number;
  model: PolicyId;
  secs: number;
  /** A Second Helping, not a first shift. */
  from?: HelpingFrom;
  /** Which draw of the player's coin (sim-run.ts coinSeed); 0, the matrix's own, when not given. */
  draw?: number;
}

/** Run every job on up to `threads` workers (default: one a core). */
export async function runAll(jobs: readonly Job[], threads = availableParallelism()): Promise<RunResult[]> {
  const out: RunResult[] = new Array<RunResult>(jobs.length);
  let next = 0;
  const lanes = Math.max(1, Math.min(threads, jobs.length));
  const lane = (): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const w = new Worker(new URL('./pool-worker.ts', import.meta.url));
      const feed = (): void => {
        if (next >= jobs.length) {
          void w.terminate().then(() => resolve());
          return;
        }
        const i = next++;
        // a worker thread, not a window: there is no target origin to give
        // oxlint-disable-next-line unicorn/require-post-message-target-origin
        w.postMessage({ i, job: jobs[i] });
      };
      w.on('message', (m: { i: number; r: RunResult }) => {
        out[m.i] = m.r;
        feed();
      });
      w.on('error', reject);
      feed();
    });
  await Promise.all(Array.from({ length: lanes }, lane));
  return out;
}
