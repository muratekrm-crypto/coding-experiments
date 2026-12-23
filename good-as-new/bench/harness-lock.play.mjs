/**
 * Looking around with the pointer locked, refused, and lost in the middle.
 *   node tools/play.mjs bench/harness-lock.play.mjs --lock grant
 *   node tools/play.mjs bench/harness-lock.play.mjs --lock refuse
 */
export const options = { page: 'bench/harness.html', size: '960x540' };

export default async ({ options: { lock }, key, moveBy, step, state, expect, shot, loseLock, log }) => {
  const yaw = async () => (await state()).look.yaw;
  await key('KeyL');
  await step(0.2);

  if (lock === 'refuse') {
    expect((await state()).lock === 'refused', `the lock is refused, not ${(await state()).lock}`);
    await moveBy(200, 0);
    expect((await yaw()) === 0, 'moving without the lock does not turn the head');
    log('pointer lock refused');
    return;
  }

  expect((await state()).lock === 'held', `the lock is granted, not ${(await state()).lock}`);
  // Further than the window is wide: only a locked pointer can do that.
  await moveBy(-300, 0);
  const turned = await yaw();
  expect(Math.abs(turned - 0.45) < 0.01, `300 pixels to the left turn the head by 0.45, not ${turned}`);
  await shot('turned');
  await moveBy(1500, 0, 1);
  expect(Math.abs((await yaw()) + 1.8) < 0.01, `1500 pixels to the right, far past the edge, turn it to -1.8, not ${await yaw()}`);

  await loseLock();
  expect((await state()).lock === 'lost', 'the page notices that the lock is gone');
  const left = await yaw();
  await moveBy(-100, 0);
  expect((await yaw()) === left, 'without the lock the head stays where it is');
  log('pointer lock granted, used and lost');
};
