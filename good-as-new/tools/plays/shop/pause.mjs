/**
 * How much has to be there before one can play, and how long the longest frame is while cars come in: the first
 * one, and one that looks different. What counts is the time the page itself works, not what this computer does
 * besides. As soon as there is a car every frame is drawn, because much of what it costs is spent when it is first seen.
 *   node tools/play.mjs tools/plays/shop/pause.mjs [--query scene=shop&quality=low] [--dist dist]
 */
import { begin } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop', size: '640x360' };

/** Milliseconds: a blink. */
const MOST = 50;
/** Megabytes, as they lie in the folder. */
const FIRST = 25;

export default async (play) => {
  const { page, state, gan, step, expect } = play;
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Performance.enable', { timeDomain: 'threadTicks' });
  // Not `ScriptDuration`: it leaves out whatever a script like this one calls, and that is everything here.
  const worked = async () => {
    const { metrics } = await devtools.send('Performance.getMetrics');
    return 1000 * metrics.find(({ name }) => name === 'TaskDuration').value;
  };
  const cost = async (what) => {
    const before = await worked();
    await what();
    return (await worked()) - before;
  };
  // First of all it is held up on purpose, or nobody knows whether this would notice.
  const held = await cost(() => page.evaluate(() => {
    const from = performance.now();
    while (performance.now() - from < 500) Math.sqrt(from);
  }));
  expect(held > 50, `a stop made on purpose is seen: ${held.toFixed(1)} ms`);
  const come = await page.evaluate(() => performance.getEntriesByType('resource').map(({ name, decodedBodySize }) => ({ name, size: decodedBodySize / 1e6 })));
  const all = come.reduce((sum, { size }) => sum + size, 0);
  console.log(`${come.length} files, ${all.toFixed(1)} MB before the title: ${come.sort((a, b) => b.size - a.size).slice(0, 6).map(({ name, size }) => `${name.split('/').at(-1)} ${size.toFixed(1)}`).join(', ')}`);
  await begin(play);
  await gan('send', { shutter: 0.96, to: { x: 2, z: 0.5, yaw: 200 } });
  await step(0.5);

  const slow = [];
  const frames = [];
  const watch = async (what, seen, done, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 12) {
      const ms = await cost(() => gan('step', 1 / 12, 1));
      frames.push(ms);
      const now = await state();
      if (ms > 25) slow.push({ what, t: Number(t.toFixed(2)), ms: Math.round(ms), at: now.cars.map(({ id, spot, at }) => `${id} ${at?.toFixed(1) ?? spot}`).join() });
      if (done(now)) return;
      await gan('draw', now.cars.length > seen);
    }
    throw new Error(`${what}: ${JSON.stringify((await state()).cars)}`);
  };
  await watch('the first', 0, ({ cars }) => cars[0]?.spot === 'bay', 60);
  await gan('send', { arrive: 'taxi' });
  await watch('the second', 1, ({ cars }) => cars[1]?.spot === 'apron', 60);
  expect(all < FIRST, `one can play after ${FIRST} MB`);
  frames.sort((a, b) => a - b);
  console.log(`${frames.length} frames, half of them under ${frames[frames.length >> 1].toFixed(1)} ms, the longest ${frames.at(-1).toFixed(1)} ms`);
  console.log(JSON.stringify(slow));
  expect(frames.at(-1) < MOST, `nothing stops for longer than ${MOST} ms`);
};
