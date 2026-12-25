/**
 * The first morning as somebody plays it, with a mouse and a keyboard and nothing else: the shutter goes up on its
 * chain, Hayri Bey comes in with a belt that squeals, the bonnet goes up, the belt is made tight, the page is closed
 * in the middle of a nut and opened again, the bonnet comes down, and the car leaves without a sound from its belt.
 *   node tools/play.mjs tools/plays/shop/repair.mjs [--lock grant] [--query scene=shop&strips=1] [--dist dist]
 */
import { begin, legs } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop', size: '960x540', timeout: 600 };

/** What holds the alternator, and swings it. */
const NUTS = ['alt_arm', 'alt_pivot'];
/** How loud a belt squeals, 0 to 1: one hears it all over the street, and nobody would. */
const [SQUEALS, QUIET] = [0.2, 0.01];

export default async (play) => {
  const { state, step, press, release, moveTo, moveBy, click, key, shot, strip, reload, expect, page, options: { query } } = play;
  const strips = query.includes('strips');
  const { face, follow } = legs(play);
  /** With a locked pointer this turns the head, or moves the hand. The view follows a little, so it is aimed twice. */
  const goes = async (name, seconds = 0.35) => {
    await moveTo(name, seconds);
    await moveTo(name, 0.05);
  };
  const until = async (what, done, most, every = 0.1, look = () => {}) => {
    for (let t = 0; t < most; t += every) {
      const now = await state();
      look(now);
      if (done(now)) return;
      await step(every);
    }
    expect(done(await state()), `${what} within ${most} s: ${JSON.stringify(await state())}`);
  };
  const see = (name, seconds) => (strips ? strip(name, 10, seconds / 10) : step(seconds));
  const turn = async (id) => (await state()).hands.bolts[id];
  const car = ({ cars }) => cars[0];
  const uses = async (name) => {
    await goes(name);
    await click();
  };
  /** Takes hold of a nut and pulls once, the way that undoes it or the other one. */
  const pulls = async (id, way, lets = true) => {
    await goes(id);
    await press();
    await step(0.45);
    await goes(`${id}${way}`);
    await step(0.2);
    if (!lets) return;
    await release();
    await step(0.5);
  };

  // ---- The shutter ----
  await begin(play);
  await goes('chain');
  await press();
  for (let i = 0; i < 24; i++) await moveBy(0, 9, 1 / 30);
  await release();
  await step(1);
  const { shutter, lock } = await state();
  expect(shutter > 0.1 && shutter < 0.9, `it goes as far as the hand does: ${shutter}`);
  console.log(`the pointer is ${lock}, and the first pull brings the shutter to ${shutter.toFixed(2)}`);
  for (let i = 0; i < 5 && (await state()).goal < 0.95; i++) {
    await uses('chain');
    await step(0.7);
  }
  await follow([[1.7, 3.2]]);

  // ---- Somebody comes, and one hears why ----
  let loudest = 0;
  await until('Hayri Bey stands in the bay', (now) => car(now)?.id === 'cream' && car(now).spot === 'bay' && car(now).rpm < 5, 60, 0.1, (now) => {
    loudest = Math.max(loudest, car(now)?.squeals ?? 0);
  });
  const { tight } = car(await state());
  expect(loudest > SQUEALS, `his belt squeals: ${loudest}`);
  await follow([[1.7, 1.2], [1.7, -1.25], [1.75, -3.1], [0.1, -3.1]]);
  await face(Math.PI);
  await uses('bonnet');
  await until('one leans in under it', ({ dock, hands }) => dock === 'bay_front' && hands.here, 8);
  await step(0.8);
  await shot('1-engine');

  // ---- The belt ----
  for (const id of NUTS) {
    for (let i = 0; i < 3 && (await turn(id)) > 0.45; i++) await pulls(id, '+0.2');
    expect((await turn(id)) < 0.5, `${id} lets the alternator go: ${await turn(id)}`);
  }
  await shot('2-loose');
  await goes('alternator');
  await press();
  for (let i = 0; i < 90 && car(await state()).tight < 1.02; i++) await moveBy(1.5, 0, 1 / 30);
  await shot('3-levers');
  await release();
  await step(0.6);
  const set = car(await state()).tight;
  for (const id of NUTS) for (let i = 0; i < 4 && (await turn(id)) < 0.95; i++) await pulls(id, '-0.2');
  console.log(`the belt squealed with ${loudest.toFixed(2)} at a tension of ${tight.toFixed(2)}; now it has ${set.toFixed(2)}`);
  expect(set > 0.85 && set < 1.15, `it is as tight as it should be: ${set}`);

  // ---- Closed in the middle of a nut ----
  await pulls(NUTS[0], '-0.05', false);
  const before = await state();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(300);
  await release();
  await reload();
  await begin(play, 'Continue');
  const now = await state();
  expect(now.dock === 'bay_front' && now.hands.task === null, `one leans there with empty hands: ${JSON.stringify(now)}`);
  for (const id of NUTS) expect(Math.abs(now.hands.bolts[id] - before.hands.bolts[id]) < 0.02, `${id} is as it was`);
  expect(Math.abs(car(now).tight - set) < 0.03, `and so is the belt: ${car(now).tight}`);
  await shot('4-goes-on');

  // ---- Shut, and off it goes ----
  await key('KeyQ');
  await key('KeyS');
  await until('one stands before it again', ({ dock }) => dock === null, 2);
  await step(1);
  await uses('bonnet');
  await see('5-shuts', 3);
  await until('it is shut', (then) => then.dock === null && car(then).doors.bonnet === 0, 6);
  await follow([[1.75, -3.1], [1.7, -1.25], [1.3, 0.3]]);
  await face(Math.PI / 2, 0.1);
  await uses('roof');
  loudest = 0;
  await until('it backs out', (then) => car(then)?.to === 'gone', 6);
  await follow([[1.3, 1.4], [1.7, 2.6]]);
  await face(Math.PI);
  await shot('6-leaves');
  await until('it is gone', ({ cars }) => cars.every(({ id }) => id !== 'cream'), 40, 0.1, (then) => {
    loudest = Math.max(loudest, then.cars.find(({ id }) => id === 'cream')?.squeals ?? 0);
  });
  expect(loudest < QUIET, `and nothing squeals: ${loudest}`);
  console.log(`it left with a squeal of ${loudest.toFixed(3)} at most`);
};
