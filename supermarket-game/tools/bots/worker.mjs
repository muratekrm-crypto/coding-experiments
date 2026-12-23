/** One thread of tools/bots.mjs: plays what it is told, one trial after the other. */
import { parentPort, workerData } from 'node:worker_threads';

const { play, layoutFactor } = await import(workerData.bundle);

parentPort.on('message', ({ trial, layout }) => {
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a thread, not a window
  parentPort.postMessage(trial ? { run: play(trial).run } : { layout: layoutFactor(layout.days, layout.seed, layout.first) });
});
