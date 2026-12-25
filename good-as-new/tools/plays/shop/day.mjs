/**
 * The first morning with keys and mouse: the shutter goes up on its chain, and behind it stands somebody with his
 * hat in his hands. He pushes his car in, it is let go with two slaps on the roof, he gets in, and it backs out
 * again. In between somebody looks under its bonnet, and the page is closed three times: while the car is being
 * pushed, while it stands there, and with its bonnet up.
 *   node tools/play.mjs tools/plays/shop/day.mjs [--query scene=shop&quality=low&strips=1] [--dist dist]
 */
import { begin, legs } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop&quality=low', size: '960x540' };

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
  const car = (now) => now.cars[0];
  /** Somebody may stand before what one wants to take hold of. Then one waits until he has gone on, and not for ever. */
  const takes = async (name) => {
    let [free, under] = [0, null];
    // One picture isn't enough: a shoulder comes and goes.
    for (let t = 0; t < 12 && free < 5; t += 0.15) {
      await moveTo(name, 0.15);
      ({ under } = await state());
      free = under === name ? free + 1 : 0;
    }
    expect(free === 5, `the hand gets to the ${name}, and not to ${under}`);
    await click();
  };
  /** Closes the page as a player does, and goes on with the first line on the shutter. */
  const again = async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(300);
    await reload();
    await begin(play, 'Continue');
  };

  await shot('1-title');
  await begin(play);
  await shot('2-behind-the-shutter');
  let now = await state();
  expect(now.gap < 0.02 && now.day === 0 && now.cars.length === 0, `nothing has begun: ${JSON.stringify(now)}`);

  // ---- The chain: a click is one good pull, and with the hand it goes as far as the hand does ----
  const { x, y } = await gan('hit', 'chain');
  await moveTo([x, y], 0.4);
  expect((await state()).under === 'chain', 'the hand is on the chain');
  await press();
  for (let i = 1; i <= 24; i++) await moveTo([x, y + i * 9], 1 / 30);
  await release();
  await step(1);
  const { shutter } = await state();
  expect(shutter > 0.1 && shutter < 0.9, `a part of the way: ${shutter}`);
  await shot('3-half');
  for (let i = 0; i < 5 && (await state()).goal < 0.95; i++) {
    await click('chain');
    await step(0.7);
  }
  await until('the shutter is up', ({ gap }) => gap > 2.3, 5);
  await until('the day has begun', ({ day }) => day === 1, 2);
  // Out of the way, where one sees it come.
  await follow([[1.7, 3.2]]);
  await face(Math.PI);
  await shot('4-morning');

  // ---- He has been standing there since eight ----
  const who = (now, name) => now.people.find((one) => one.who === name);
  const looksAt = async (name) => {
    const now = await state();
    const [x, , z] = who(now, name).where;
    await face(Math.atan2(now.at.x - x, now.at.z - z), -0.05);
  };
  await until('Hayri Bey stands in the gate', (one) => who(one, 'hayri')?.at === 'gate', 6);
  expect(who(await state(), 'sabri') !== undefined, 'the old man sits where he sat');
  if (strips) await strip('5-caught', 14, 1.5);
  await until('he puts his shoulder to it', (one) => who(one, 'hayri').doing.includes('pushes'), 60);
  await until('it rolls', (one) => car(one).to === 'bay' && car(one).speed > 0.1, 20);
  await shot('5-pushes');
  const before = car(await state());
  await again();
  now = car(await state());
  expect(now?.to === 'bay' && now.at >= before.at - 0.5, `it goes on rolling where it was: ${JSON.stringify([before, now])}`);
  await face(Math.PI);
  if (strips) await strip('6-in', 12, 0.8);
  await until('it stands in the bay', (one) => car(one)?.spot === 'bay', 40);
  await until('they are greeted', ({ callers }) => callers.some(({ stage }) => stage === 'in'), 20);
  await until('he tells what it does', (one) => who(one, 'hayri').at === 'your side' && who(one, 'hayri').stage === 'rests', 40);
  await looksAt('hayri');
  await shot('7-stands');
  await again();
  now = await state();
  expect(car(now)?.spot === 'bay' && now.day === 1 && now.shutter > 0.9, `everything is where it was: ${JSON.stringify(now)}`);
  expect(who(now, 'hayri') !== undefined && who(now, 'sabri') !== undefined, `and so is everybody: ${JSON.stringify(now.people)}`);

  // ---- Its bonnet goes up, and one sees what is under it ----
  await follow([[1.6, 1.2], [1.6, -1.25]]);
  await face(Math.PI / 2, -0.3);
  await takes('bonnet');
  await until('the bonnet is on its stay', (one) => car(one).doors.bonnet === 1, 6);
  await shot('8-bonnet');
  await again();
  now = await state();
  expect(car(now).doors.bonnet === 1 && now.dock === 'bay_front', `it is still up, and one leans in: ${now.dock}`);
  await key('KeyS');
  await step(1);
  await takes('bonnet');
  await until('the bonnet is shut', (one) => car(one).doors.bonnet === 0, 6);

  // ---- And off again ----
  await follow([[1.75, 1.2]]);
  await face(Math.PI / 2, 0.1);
  await takes('roof');
  // Nobody's car goes home without them.
  await shot('9-slapped');
  await until('he gets in', (one) => who(one, 'hayri')?.rides, 60);
  await until('it backs out', (one) => car(one)?.to === 'gone', 12);
  if (strips) await strip('10-out', 12, 0.6);
  else {
    await until('it is under way', (one) => car(one).pose.z > 3, 12);
    await shot('10-out');
  }
  now = await state();
  const [{ pose }, him] = [car(now), who(now, 'hayri')];
  expect(him.rides && Math.hypot(him.where[0] - pose.x, him.where[2] - pose.z) < 0.6, `and he sits in it: ${JSON.stringify([pose, him])}`);
  await until('it is gone', ({ cars }) => cars.every(({ id }) => id !== 'cream'), 40);
  await step(1);
  expect(who(await state(), 'hayri') === undefined, `and he with it: ${JSON.stringify((await state()).people)}`);
};
