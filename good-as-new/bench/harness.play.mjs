/**
 * Clicks, drags, scrolls and types on the harness bench.
 *   node tools/play.mjs bench/harness.play.mjs
 * It prints the final state, which has to be the same after every run.
 */
export const options = { page: 'bench/harness.html', size: '960x540' };

export default async ({ moveTo, click, drag, key, wheel, step, state, text, expect, shot, strip, gan, reload, log }) => {
  const before = await state();
  await click('button');
  expect((await state()).lamp && !before.lamp, 'a click on the button lights the lamp');
  await click('wheel');
  expect((await state()).clicks === 1, 'a click on the flywheel is no click on the button');

  await key('Space');
  expect((await state()).rings === 1, 'the space bar rings the bell once');
  expect((await text()).includes('ringing'), 'the text says that the bell rings');
  await strip('ring', 6, 1 / 20);

  const { x, y } = await gan('hit', 'lever');
  await drag(['lever', [x + 45, y], [x + 130, y + 45]], 0.6);
  expect((await state()).lever > 0.9, `dragging the lever to the right means full speed, not ${(await state()).lever}`);
  const slow = (await state()).speed;
  await step(2);
  expect((await state()).speed > slow + 0.1, 'the wheel gets faster after a while');
  await shot('fast');

  await moveTo('knob', 0.2);
  for (let i = 0; i < 3; i++) await wheel(100);
  await wheel(-100);
  expect((await state()).trim === 2, 'three notches down and one up are two');

  await drag([[480, 60], [380, 80]], 0.3);
  expect((await state()).look.yaw > 0.1, 'dragging the wall turns the head');
  await shot('end');
  const end = JSON.stringify(await state());

  await reload();
  expect((await state()).clicks === 0 && (await gan('time')) === 0, 'after loading again everything starts afresh');
  log(`final state ${end}`);
};
