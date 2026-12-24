/** One thread of tools/bots.mjs: plays what it is told, one trial after the other. */
import { parentPort, workerData } from 'node:worker_threads';

const { play, layoutFactor } = await import(workerData.bundle);

/** With how often the watch over those who walk had to help: src/sim/nav/watch.ts. */
const tell = ({ run, sim }) => ({ run: { ...run, helped: sim.state.walking.helped } });

parentPort.on('message', ({ trial, layout }) => {
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a thread, not a window
  parentPort.postMessage(trial ? tell(play(trial)) : { layout: layoutFactor(layout.days, layout.seed, layout.first) });
});
