/** Consecutive pictures of something that moves. */
import { replay } from './film.mjs';

/**
 * `scene`: { state, camera, commands }, the commands as [tick, command] from the tick of the state on. Returns
 * { image, label } for each picture. The simulation has ten ticks a second; pictures in between show how the page fills the gaps.
 */
export async function takeStrip(page, name, { state, camera, commands = [] }, { frames, fps = 10 }) {
  await page.evaluate(async ([json, tripod]) => {
    window.__sc.load(json);
    window.__sc.camera(tripod);
    await window.__sc.settled();
  }, [state, camera ?? null]);
  const start = JSON.parse(state).tick;
  const perTick = Math.max(1, Math.round(fps / 10));
  const pictures = [];
  let done = 0;
  for (let i = 0; i < frames; i++) {
    pictures.push({ image: await page.screenshot(), label: `${name}, ${(i / (perTick * 10)).toFixed(2)} s` });
    if (perTick === 1 || i % perTick === perTick - 1) {
      const from = start + done;
      done++;
      await replay(page, commands.filter(([tick]) => tick >= from && tick < from + 1), { until: from, fps: 0 });
    }
    await page.evaluate((time) => window.__sc.advance(time, { fps: 1 / time }), 1 / (perTick * 10));
  }
  return pictures;
}
