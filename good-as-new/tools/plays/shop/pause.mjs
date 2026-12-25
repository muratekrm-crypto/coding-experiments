/**
 * How much has to be there before one can play, and how long the longest frame is while cars come in, the first and one that looks different. What counts is the
 * time the page itself works, not what this computer does besides, and every frame is drawn, because half of
 * what a new car costs is spent when it is seen for the first time.
 *   node tools/play.mjs tools/plays/shop/pause.mjs [--query scene=shop&quality=low] [--dist dist]
 */
import { begin } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop', size: '640x360', drawAll: true };

/** Milliseconds: a blink. */
const MOST = 50;
/** Megabytes, as they lie in the folder. */
const FIRST = 25;

export default async (play) => {
  const { page, state, gan, step, expect } = play;
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Performance.enable', { timeDomain: 'threadTicks' });
  const worked = async () => {
    const { metrics } = await devtools.send('Performance.getMetrics');
    return 1000 * metrics.find(({ name }) => name === 'ScriptDuration').value;
  };
  const come = await page.evaluate(() => performance.getEntriesByType('resource').map(({ name, decodedBodySize }) => ({ name, size: decodedBodySize / 1e6 })));
  const all = come.reduce((sum, { size }) => sum + size, 0);
  console.log(`${come.length} files, ${all.toFixed(1)} MB before the title: ${come.sort((a, b) => b.size - a.size).slice(0, 6).map(({ name, size }) => `${name.split('/').at(-1)} ${size.toFixed(1)}`).join(', ')}`);
  await begin(play);
  await gan('send', { shutter: 0.96, to: { x: 2, z: 0.5, yaw: 200 } });
  await step(0.5);

  const slow = [];
  const frames = [];
  const watch = async (what, done, seconds) => {
    let before = await worked();
    for (let t = 0; t < seconds; t += 1 / 12) {
      await gan('step', 1 / 12, 1);
      const now = await worked();
      frames.push(now - before);
      if (now - before > 25) slow.push({ what, t: Number(t.toFixed(2)), ms: Math.round(now - before) });
      before = now;
      if (done(await state())) return;
    }
    throw new Error(`${what}: ${JSON.stringify((await state()).cars)}`);
  };
  await watch('the first', ({ cars }) => cars[0]?.spot === 'bay', 60);
  await gan('send', { arrive: 'taxi' });
  await watch('the second', ({ cars }) => cars[1]?.spot === 'apron', 60);
  expect(all < FIRST, `one can play after ${FIRST} MB`);
  frames.sort((a, b) => a - b);
  console.log(`${frames.length} frames, half of them under ${frames[frames.length >> 1].toFixed(1)} ms, the longest ${frames.at(-1).toFixed(1)} ms`);
  console.log(JSON.stringify(slow));
  expect(frames.at(-1) < MOST, `nothing stops for longer than ${MOST} ms`);
};
