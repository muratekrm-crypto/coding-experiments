/**
 * The opera glasses in a real browser. Not part of `npm run check`, because it has to wait for a slot:
 *
 *     node tests/glasses/browser.mjs [level]
 *
 * Up, a look round, down again: no message, no more than a few draw calls, and nothing of it is left in the picture.
 * The slip about a bare board lies on that board, the one about goods beside them.
 */
import { openGame } from '../../tools/lib/browser.mjs';

const [level = 'high'] = process.argv.slice(2);
/** Draw calls and milliseconds of script they may add. */
const MOST = { calls: 8, script: 1 };
const { page, problems, close } = await openGame({ query: { test: 1, preset: 'week2', seed: 3 }, width: 640, height: 360 });
let failures = 0;
const check = (isFine, what) => {
  if (!isFine) failures++;
  console.log(`${isFine ? '  ok   ' : '  WRONG'} ${what}`);
};

try {
  const seen = await page.evaluate(async (wanted) => {
    const sc = window.__sc;
    if (wanted !== 'high') await sc.quality(wanted);
    sc.do({ type: 'shop.open' });
    for (let i = 0; i < 9; i++) sc.do({ type: 'shopper.send', kind: ['pensioner', 'parent', 'commuter'][i % 3], luck: i * 7919 });
    await sc.advance(75, { fps: 0 });
    const start = sc.save();
    const begin = async () => {
      sc.load(start);
      sc.player.place(5.75, -2.75, 4.45, -0.12);
      await sc.advance(1, { fps: 20 });
    };
    /** Mean light and colour of the picture, and how much of it differs from another one. */
    const look = (other) => {
      const p = sc.pixels();
      let [light, colour, off] = [0, 0, 0];
      for (let i = 0; i < p.length; i += 4) {
        const [r, g, b] = [p[i], p[i + 1], p[i + 2]];
        light += (r + g + b) / 3;
        colour += Math.max(r, g, b) - Math.min(r, g, b);
        if (other && Math.abs(r - other[i]) + Math.abs(g - other[i + 1]) + Math.abs(b - other[i + 2]) > 40) off++;
      }
      return { pixels: p.slice(), light: (light * 4) / p.length, colour: (colour * 4) / p.length, off: (off * 4) / p.length };
    };
    const perfOf = async (pictures) => {
      const all = [];
      for (let i = 0; i < pictures; i++) {
        await sc.advance(0);
        all.push(sc.perf());
      }
      return all;
    };
    /** Not every picture of one moment costs the same, with or without glasses: so the cheapest of twelve counts. */
    const callsNow = async () => Math.min(...(await perfOf(12)).map(({ calls }) => calls));
    /** Up and down in turns, since a busy machine is slower at one time than at another. A quarter of the pictures were quicker than this. */
    const script = async () => {
      const times = { up: [], down: [] };
      for (let round = 0; round < 8; round++) {
        for (const which of round % 2 ? ['up', 'down'] : ['down', 'up']) {
          sc.glasses(which === 'up');
          await sc.advance(1.5, { fps: 10 });
          times[which].push(...(await perfOf(15)).map((one) => one.script));
        }
      }
      sc.glasses(false);
      const quick = (all) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 4)];
      return { time: quick(times.down), timeUp: quick(times.up) };
    };
    // People walk on meanwhile. So the same seconds pass twice, and the first time nobody has any glasses.
    const pass = async (isUp) => {
      await begin();
      const before = look();
      const calls = await callsNow();
      sc.glasses(isUp);
      for (let i = 0; i < 24; i++) await sc.advance(0.05, { fps: 20 });
      const up = look();
      const callsUp = await callsNow();
      sc.glasses(false);
      // Until the hands have gone as well.
      await sc.advance(3, { fps: 20 });
      return { before, calls, up, callsUp };
    };
    // Clouds pass, and the lamps swing a little: so much of the picture is another one after the same time without them.
    await pass(false);
    const first = look();
    await pass(false);
    const plain = look(first.pixels);
    const callsPlain = await callsNow();
    const { before, calls, up, callsUp } = await pass(true);
    const down = look(plain.pixels);
    const callsDown = await callsNow();
    const { time, timeUp } = await script();
    const only = ({ light, colour, off }) => ({ light, colour, off });
    return { before: only(before), up: only(up), down: only(down), usual: plain.off, calls, callsUp, callsPlain, callsDown, time, timeUp };
  }, level);
  console.log(seen);
  // As the screen has it, not as light: three quarters there are hardly more than half of the light.
  check(seen.up.light < seen.before.light * 0.75, 'the house goes dark');
  check(seen.up.colour < seen.before.colour * 0.75, 'and loses its colour');
  check(seen.callsUp - seen.calls <= MOST.calls, `${seen.callsUp - seen.calls} draw calls more, at most ${MOST.calls}`);
  check(seen.timeUp - seen.time <= MOST.script, `${(seen.timeUp - seen.time).toFixed(2)} ms of script more, at most ${MOST.script}`);
  check(seen.callsDown === seen.callsPlain, 'as many draw calls as without them when they are down again');
  check(seen.down.off < seen.usual * 1.5 + 0.001, `and nothing of them is left: ${(seen.down.off * 100).toFixed(2)} % of the picture differ from the same moment without them, ${(seen.usual * 100).toFixed(2)} % between two such moments`);
  const slips = await page.evaluate(async () => {
    const sc = window.__sc;
    const { shop } = sc.state();
    const [id, shelf] = Object.entries(shop.furniture).find(([, { kind }]) => kind === 'low_aisle_shelf');
    const board = shelf.slots.findIndex((row) => row.length > 1 && row[1].product);
    const saved = JSON.parse(sc.save());
    Object.assign(saved.shop.furniture[id].slots[board][0], { product: null, count: 0, batches: [] });
    sc.load(JSON.stringify(saved));
    sc.glasses(true);
    const middles = [];
    for (const n of [0, 1]) {
      const middle = sc.player.things('slot').find(({ target }) => target.slot === `${id}:${board}:${n}`);
      // Straight in front of it, and the eyes on its front edge: further in the board above it is in the way.
      const heading = (shelf.rot * Math.PI) / 2;
      const ahead = (metres) => ({ x: middle.x + Math.sin(heading) * metres, z: middle.z + Math.cos(heading) * metres });
      const [stand, edge] = [ahead(1), ahead(0.2)];
      sc.player.place(stand.x, stand.z, heading + Math.PI, 0);
      const { eye } = sc.player.now();
      sc.player.place(stand.x, stand.z, Math.atan2(edge.x - eye.x, edge.z - eye.z), Math.atan2(middle.y - 0.05 - eye.y, Math.hypot(edge.x - eye.x, edge.z - eye.z)));
      await sc.advance(1, { fps: 20 });
      const slip = document.querySelector('.seen')?.getBoundingClientRect();
      middles.push(slip ? { slot: sc.player.aim()?.target.slot, words: document.querySelector('.seen').textContent.slice(0, 20), left: slip.left, middle: slip.left + slip.width / 2 } : null);
    }
    sc.glasses(false);
    return { middles, half: innerWidth / 2 };
  });
  console.log(JSON.stringify(slips));
  const [bare, goods] = slips.middles;
  check(bare && Math.abs(bare.middle - slips.half) < 25, 'the slip about a bare board lies on it');
  check(goods && goods.left > slips.half + 25, 'and the one about goods beside them');
  const all = new Set([...problems, ...(await page.evaluate(() => window.__sc.errors()))]);
  check(all.size === 0, `no message${[...all].map((problem) => `\n         ${problem}`).join('')}`);
} finally {
  await close();
}
if (failures > 0) process.exitCode = 1;
