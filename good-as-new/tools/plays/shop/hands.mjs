/**
 * The same two hands on one car after the other: a car comes in, somebody lifts its bonnet, undoes and tightens the
 * bolt of its alternator, shuts it and sends it home. Then the taxi stands there, and they do it again. In the
 * middle of a pull the page is closed once.
 *   node tools/play.mjs tools/plays/shop/hands.mjs [--query scene=shop&strips=1] [--dist dist]
 */
import { begin, legs } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop', size: '960x540', timeout: 400 };

const BOLT = 'alt_arm';

export default async (play) => {
  const { gan, state, step, press, release, moveTo, click, key, shot, strip, reload, expect, page, options: { query } } = play;
  const strips = query.includes('strips');
  const { face, follow } = legs(play);
  const until = async (what, done, most) => {
    for (let t = 0; t < most; t += 0.1) {
      if (done(await state())) return;
      await step(0.1);
    }
    expect(done(await state()), `${what} within ${most} s: ${JSON.stringify(await state())}`);
  };
  const turn = async () => (await state()).hands.bolts[BOLT];
  const see = async (name, seconds) => (strips ? strip(name, 10, seconds / 10) : step(seconds));
  /** The view follows the mouse a little, so the last bit of the way is aimed again. */
  const goes = async (name) => {
    for (const seconds of [0.35, 0.08, 0.08]) {
      const at = await gan('hit', name);
      expect(at !== null, `one sees ${name}`);
      await moveTo([at.x, at.y], seconds);
    }
  };
  /** Takes hold and pulls once: the ring goes on, and then the way that undoes it, or the other one. */
  const pulls = async (way, lets = true) => {
    await goes(BOLT);
    await press();
    await step(0.45);
    await goes(`${BOLT}${way}`);
    await step(0.2);
    if (!lets) return;
    await release();
    await step(0.5);
  };

  const works = async (name) => {
    await follow([[1.7, 1.2], [1.7, -1.25], [1.75, -3.1], [0.1, -3.1]]);
    await face(Math.PI, -0.35);
    await click('bonnet');
    await see(`${name}-lifts`, 2);
    await until('one leans in under it', ({ dock, cars, hands }) => dock === 'bay_front' && cars[0].doors.bonnet === 1 && hands.here, 5);
    await step(0.8);
    await shot(`${name}-engine`);
    const tight = await turn();
    await pulls('+0.2');
    await shot(`${name}-pulls`);
    const undone = await turn();
    expect(undone < tight - 0.05, `it gives: ${tight}, ${undone}`);
  };
  const ends = async (name) => {
    for (let i = 0; i < 6 && (await turn()) < 0.95; i++) await pulls('-0.2');
    expect((await turn()) > 0.85, `it is tight again: ${await turn()}`);
    await key('KeyQ');
    await key('KeyS');
    await until('one stands before it again', ({ dock }) => dock === null, 2);
    await step(1);
    await click('bonnet');
    await see(`${name}-shuts`, 3);
    await until('it is shut, and one is free to go', ({ dock, cars }) => dock === null && cars[0].doors.bonnet === 0, 5);
    await follow([[1.75, -3.1], [1.7, -1.25], [1.3, 0.3]]);
    await face(Math.PI / 2, 0.1);
    const given = (await state()).cars[0].id;
    await click('roof');
    await until('it backs out', ({ cars }) => cars[0]?.to === 'gone', 6);
    await follow([[1.3, 1.4], [1.7, 2.6]]);
    await until('it is gone', ({ cars }) => cars.every(({ id }) => id !== given), 40);
  };

  await begin(play);
  const ready = (await state()).programs;
  await gan('send', { shutter: 0.96, to: { x: 1.7, z: 2.6, yaw: 180 } });
  await until('somebody comes', ({ cars }) => cars[0]?.spot === 'bay' && cars[0].rpm < 5, 60);
  const first = (await state()).cars[0].id;
  await works('1');
  const later = (await state()).programs;
  console.log(`${ready} programs for the graphics card before the first car, ${later} with a hand in it`);

  // ---- Closed in the middle of a pull ----
  await pulls('+0.1', false);
  const before = await turn();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(300);
  await release();
  await reload();
  await begin(play, 'Continue');
  const now = await state();
  expect(now.dock === 'bay_front' && now.hands.on === first && now.hands.task === null, `one leans there with empty hands: ${JSON.stringify(now)}`);
  expect(Math.abs((await turn()) - before) < 0.02, `the bolt is as it was: ${before}, ${await turn()}`);
  await ends('1');

  // ---- And somebody else ----
  const next = first === 'taxi' ? 'cream' : 'taxi';
  // Whoever is next on that day may be on the way already.
  if (!(await state()).cars.some(({ id }) => id === next)) await gan('send', { arrive: next });
  await follow([[1.7, 1.2]]);
  await until('the next one stands there', ({ cars }) => cars[0]?.id === next && cars[0].spot === 'bay', 60);
  await step(3);
  await works('2');
  expect((await state()).hands.on === next, 'they are on the next one');
  await ends('2');
};
