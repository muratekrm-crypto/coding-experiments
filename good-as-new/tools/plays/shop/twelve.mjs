/**
 * Twelve pictures of one day in the shop, for looking at: what somebody would see who thinks about buying it.
 *   node tools/play.mjs tools/plays/shop/twelve.mjs [--dist dist] [--size 960x540]
 */
import { begin } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop', size: '1920x1080', timeout: 900 };

/** What has to happen first, how long that takes, and from where one looks. Without a `cam` it is what the player sees. */
const DAY = [
  // Half past seven, and gold.
  { name: '01-somebody-comes', sends: [{ shutter: 0.96, to: { x: 1.7, z: 3.2, yaw: 180 } }], comes: 21, cam: { p: [2.9, 1.5, 7.6], t: [-0.6, 0.8, 7.4], fov: 60 } },
  { name: '02-stands', stands: 'cream', wait: 5, cam: { p: [1.9, 1.6, -2.6], t: [-0.4, 0.9, 0.6], fov: 55 } },
  { name: '03-bonnet', sends: [{ to: { x: -0.3, z: -3.05, yaw: 175, pitch: -20 } }, { use: 'bonnet' }], wait: 0.85 },
  { name: '04-engine', wait: 3 },
  // Noon.
  { name: '05-noon', sends: [{ to: { x: 2.3, z: -4.4, yaw: 150 } }, { minute: 775 }], wait: 0.5, cam: 'wide' },
  { name: '06-noon-street', cam: 'front' },
  // What the truck brings in the afternoon.
  { name: '07-hook', sends: [{ minute: 1010 }, { arrive: { car: 'taxi', how: 'towed' } }, { to: { x: 2.7, z: 7, yaw: 120 } }], wait: 20, cam: { p: [-3.2, 1.6, 6.2], t: [-3.6, 0.9, 10.5], fov: 62 } },
  // Evening.
  { name: '08-evening', sends: [{ minute: 1130 }], wait: 0.5, cam: 'front' },
  { name: '09-bench', cam: 'bench' },
  { name: '10-lamps', cam: 'wide' },
  // Night.
  { name: '11-night', sends: [{ minute: 1350 }], wait: 0.5, cam: { p: [-4.6, 1.6, 8.6], t: [1.4, 1.6, 5.2], fov: 60 } },
  { name: '12-across', cam: 'across' },
];

export default async (play) => {
  const { gan, state, step, shot, key, expect } = play;
  const until = async (what, done) => {
    for (let t = 0; t < 60; t += 0.1) {
      if (done(await state())) return;
      await step(0.1);
    }
    throw new Error(`${what}: ${JSON.stringify((await state()).cars)}`);
  };
  await begin(play);
  // Whoever has gone a few steps isn't told any more how that is done.
  await key('KeyW', 1.2);
  for (const { name, sends = [], wait = 0, comes, stands, cam } of DAY) {
    for (const one of sends) {
      await gan('send', one);
      // What opens on a car is there again a frame after everything has been put in its place.
      await step(1 / 30);
    }
    if (comes !== undefined) await until('somebody comes', ({ cars }) => cars[0]?.at > comes);
    if (stands !== undefined) await until(`${stands} stands there`, ({ cars }) => cars.some(({ id, spot }) => id === stands && spot === 'bay'));
    await step(wait);
    if (cam !== undefined) await gan('cam', cam);
    await step(1 / 30);
    await shot(name);
    const { calls, tris } = await gan('look');
    console.log(`${name}: ${calls} calls, ${tris} triangles`);
    expect(calls < 300 && tris < 700_000, `${name} keeps to the budget: ${calls}, ${tris}`);
    if (cam !== undefined) await gan('send', { free: false });
  }
};
