/**
 * A walk through every corner of the shop, and then somebody who tries for two minutes to get stuck: they run
 * into everything, turn at random, and lean on every wall. Never outside, never in a thing, never in a wall.
 *   node tools/play.mjs tools/plays/shop/walk.mjs [--dist dist]
 */
import { begin, legs } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop&quality=low', size: '800x500' };

/** The bay and the office, the dark bay, between the posts, the apron. */
const ROOMS = [[-2.6, 2.9, -7.4, 5.3], [-6.1, -2.6, -2.2, 5.3], [-3.1, -2.1, -2.2, 5.3], [-6.3, 3.2, 5, 8.8]];

const TOUR = {
  bench: [[1.1, 2], [1.75, 0.1], [1.75, -1.2]],
  office: [[1.2, -3.4], [1.2, -4.4], [1.2, -5.6], [1.4, -6.5]],
  stove: [[1.2, -5.6], [-1, -5.7]],
  back: [[1.2, -5.5], [1.2, -4.4], [0.6, -3.1]],
  loft: [[-1.4, -3], [-2.2, -3], [-2.2, -4], [-2.2, -5.2], [-1, -5.6], [1, -5.8]],
  down: [[-1.8, -5.7], [-2.2, -5.2], [-2.2, -3.6], [-2.2, -3], [-1.3, -2]],
  dark: [[-2.4, -1.2], [-4.4, -1.2], [-5.6, -1.1], [-5.6, 3.5], [-4.4, 4], [-3, 4], [-2, 3.4]],
  pit: [[-1, 4], [0, 4], [0, 3], [0, 1], [0, -0.6], [0, 3], [0, 4]],
  apron: [[0, 6], [2.6, 6], [2.6, 8.3], [-5.8, 8.3], [-5.8, 5.8], [-1, 6], [0.5, 4]],
};

export default async (play) => {
  const { state, step, press, release, expect, gan, shot } = play;
  const { follow, stop } = legs(play);
  await begin(play);
  await gan('send', { shutter: 0.96 });

  const seen = [];
  const every = ({ at: { x, z }, feet, above }) => {
    seen.push([x, z]);
    const near = 0.2;
    expect(ROOMS.some(([a, b, c, d]) => x > a + near && x < b - near && z > c + near && z < d - near + 0.2), `${x.toFixed(2)}, ${z.toFixed(2)} is inside`);
    expect(feet > -2 && feet < 2.4, `feet are at ${feet}`);
    expect(!above || z < -3, 'nobody floats');
  };
  for (const [where, path] of Object.entries(TOUR)) {
    await follow(path, { every });
    console.log(`${where}: ${JSON.stringify((await state()).at)}`);
  }

  // ---- And now with the head against the wall ----
  let seed = 7;
  const chance = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let still = 0;
  let before = (await state()).at;
  for (let t = 0; t < 120; t += 1) {
    const keys = [['KeyW', 'KeyW', 'KeyW', 'KeyS'][Math.floor(chance() * 4)], ...(chance() < 0.4 ? [chance() < 0.5 ? 'KeyA' : 'KeyD'] : [])];
    const turn = chance() < 0.6 ? [chance() < 0.5 ? 'ArrowLeft' : 'ArrowRight'] : [];
    for (const key of [...keys, ...turn]) await press(key);
    await step(0.2 + 0.5 * chance());
    for (const key of turn) await release(key);
    await step(0.5);
    for (const key of keys) await release(key);
    const now = await state();
    every(now);
    const went = Math.hypot(now.at.x - before.x, now.at.z - before.z);
    still = went < 0.03 ? still + 1 : 0;
    before = now.at;
    expect(still < 6, `nobody is stuck at ${JSON.stringify(now.at)}`);
  }
  await stop();
  const cells = new Set(seen.map(([x, z]) => `${Math.floor(x)},${Math.floor(z)}`));
  console.log(`${seen.length} looks, ${cells.size} square metres`);
  await shot('end');
};
