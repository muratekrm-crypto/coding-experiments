import { Worker } from 'node:worker_threads';

/** Plays all these trials on so many threads, and gives their results in the order in which they are done. `bundle`: from bundleGame(). */
export function playAll(bundle, list, threads) {
  const waiting = [...list];
  const done = [];
  return Promise.all(Array.from({ length: Math.min(threads, list.length) }, () => new Promise((finish, fail) => {
    const worker = new Worker(new URL('worker.mjs', import.meta.url), { workerData: { bundle } });
    const next = () => {
      const job = waiting.shift();
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a thread, not a window
      if (job) worker.postMessage(job);
      else void worker.terminate().then(finish);
    };
    worker.on('message', (result) => {
      done.push(result);
      next();
    });
    worker.on('error', fail);
    next();
  }))).then(() => done);
}
