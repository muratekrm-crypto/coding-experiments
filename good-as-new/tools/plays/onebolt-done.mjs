/**
 * Is it finished? What an old man, a slip and the bonnet say to that, for a car that chirps, one that
 * still squeals and one that is right. And the radio, because it stands there.
 *   node tools/play.mjs tools/plays/onebolt-done.mjs [--dist dist]
 */
export const options = { page: 'index.html', query: 'scene=onebolt', size: '1280x720' };

const FRAME = 1 / 60;

export default async ({ page, gan, state, step, press, release, moveTo, click, key, shot, strip, expect, log }) => {
  let at = [640, 360];
  const go = async (place, seconds = 0.4) => {
    const { x, y } = Array.isArray(place) ? { x: place[0], y: place[1] } : await gan('hit', place);
    at = [x, y];
    await moveTo(at, Math.max(FRAME, seconds));
  };
  const until = async (what, done, most = 6) => {
    for (let t = 0; t < most; t += FRAME * 3) {
      if (done(await state())) return;
      await step(FRAME * 3);
    }
    const now = await state();
    expect(done(now), `${what} within ${most} s: ${JSON.stringify(now)}`);
  };
  const choose = async (words) => {
    await step(0.8);
    const box = await page.locator(`[data-pick][aria-label^="${words}"]`).first().boundingBox({ timeout: 20_000 });
    expect(box !== null, `there is "${words}" to choose`);
    await click([box.x + box.width / 2, box.y + box.height / 2]);
  };
  const uncovered = async () => {
    for (let i = 0; (await state()).covered; i++) {
      expect(i < 90, 'the shutter goes up');
      await page.waitForTimeout(100);
      await step(FRAME);
    }
    await step(1.2);
  };
  const lean = async (where, dock) => {
    await go(where, 0.5);
    await click();
    await until(`leaning at ${dock}`, (now) => now.dock === dock && now.way === null, 3);
    await step(0.2);
  };
  const back = async () => {
    await key('KeyS');
    await until('back in the shop', ({ dock, way }) => dock === null && way === null, 3);
  };
  const turnKey = async (on) => {
    await go('key', 0.4);
    await click();
    if (on) await until('the engine runs', ({ running }) => running, 6);
    else await until('the engine stands', ({ rpm }) => rpm < 5, 4);
  };
  /** Runs it with the belt like this for so many seconds, and steps back from the window. */
  const runs = async (tension, seconds, leave = true) => {
    await gan('send', { tension });
    await lean('window', 'driver_window');
    await turnKey(true);
    await step(seconds);
    if (leave) await turnKey(false);
    await back();
  };

  await choose('New game');
  await uncovered();
  await step(1.5);

  // ---- The radio on the bench ----
  await go('radio', 0.5);
  await step(0.2);
  expect((await state()).under === 'hand', `a hand can do something with it: ${(await state()).under}`);
  await click();
  await step(0.5);
  const { radio } = await state();
  expect(radio?.plays === true, `it plays at once: ${JSON.stringify(radio)}`);
  expect((await gan('text')).includes('The radio plays.'), `and is heard: ${await gan('text')}`);
  await gan('cam', { p: [1.75, 1.35, -1.35], t: [2.72, 0.98, -0.95], fov: 40 });
  await shot('1-radio');
  await gan('send', { free: false });
  await click();
  await step(0.3);
  const { radio: other } = await state();
  expect(other !== null && other.name !== radio.name, `then the other station: ${JSON.stringify(other)}`);
  await click();
  await step(0.3);
  expect((await state()).radio === null, 'and then it is off');

  // ---- Before anybody has been at the engine, a click on the open bonnet leans in, and only its edge pulls it down ----
  await go('bonnet', 0.4);
  await press();
  await go([at[0], at[1] + 120], 0.3);
  await release();
  await step(0.6);
  expect((await state()).bonnet === 1, 'nobody shuts a car they have not looked into');
  // That was a look, so the picture has gone along with the mouse. Back again.
  await press();
  await go([at[0], at[1] - 120], 0.3);
  await release();
  await step(0.4);
  await go('edge', 0.4);
  await press();
  await go([at[0], at[1] + 120], 0.35);
  await release();
  await until('by its front edge anybody can pull it down', ({ shut }) => shut, 5);
  await choose('Not yet');
  const lift = async () => {
    await go('bonnet', 0.4);
    await click();
    await until('a click lifts it', ({ bonnet }) => bonnet === 1, 5);
    await step(0.6);
    if ((await state()).dock !== null) await back();
  };
  await lift();

  // ---- And whoever has had a look shuts it with a click, though nothing has been done to it. Lifting it was one ----
  await go('bonnet', 0.4);
  await click();
  await until('one look is enough', ({ shut }) => shut, 5);
  await choose('Not yet');
  await lift();
  await lean('belt', 'bay_front');

  // ---- One bolt out and in again: that is work ----
  await go('alt_arm', 0.4);
  await press();
  await go('alt_arm+0.15', 0.5);
  await until('it is loose', ({ bolts }) => bolts.alt_arm.turn < 0.5, 1.5);
  await release();
  await step(0.6);
  await back();
  // A loose bolt doesn't change what a click on the bonnet means. Back to work one gets by the engine.
  await lean('belt', 'bay_front');
  await go('alt_arm', 0.4);
  await press();
  await go('alt_arm-0.056', 0.35);
  await step(0.25);
  await release();
  await step(0.3);
  await back();

  // ---- Nearly ----
  await runs(0.64, 7);
  await until('he tips a flat hand', ({ mood }) => mood === 'weighs', 4);
  let now = await state();
  expect(now.waits?.how === 'nearly', `it chirped: ${JSON.stringify(now.waits)}, ${now.verdict}`);
  await gan('cam', 'man');
  await strip('2-nearly', 16, 0.2);
  await gan('send', { free: false });
  await until('a slip', ({ slips }) => slips.length > 0, 20);
  now = await state();
  log(now.slips[0]);
  await shot('3-slip');

  // ---- It still complains ----
  await runs(0.15, 8);
  await until('he holds his ear', ({ mood }) => mood === 'refuses', 6);
  expect((await state()).waits?.how === 'badly', `it squealed: ${JSON.stringify((await state()).waits)}`);
  await gan('cam', 'man');
  await strip('4-badly', 16, 0.2);
  await gan('send', { free: false });
  await step(1);
  await go('sabri', 0.4);
  await click();
  await step(0.3);
  expect((await state()).mood === 'refuses', `and says it again to whoever asks: ${(await state()).mood}`);
  await step(3);

  // ---- Whoever drags across the bonnet looks round, whoever pulls it down shuts it ----
  const onIt = async () => {
    await go('bonnet', 0.4);
    expect((await state()).under === 'drop', `on the bonnet: ${(await state()).under}`);
  };
  await onIt();
  const { yaw } = await state();
  for (const way of [160, -160]) {
    await press();
    await go([at[0] + way, at[1] + 10], 0.4);
    await release();
    await step(0.4);
    now = await state();
    expect(now.bonnet === 1 && (way < 0 || Math.abs(now.yaw - yaw) > 0.1), `sideways is a look: ${yaw} and ${now.yaw}, bonnet ${now.bonnet}`);
  }
  await onIt();
  await press();
  await go([at[0] - 4, at[1] + 90], 0.35);
  await release();
  await until('downwards shuts it', ({ shut }) => shut, 5);
  await shot('5-shut');
  await lift();

  // ---- Right ----
  await runs(1, 7);
  await until('he shows what is left to do', ({ mood }) => mood === 'shuts', 4);
  await until('a slip', ({ slips }) => slips.length > 0, 12);
  now = await state();
  log(now.slips[0]);
  await go('bonnet', 0.4);
  await click();
  await until('a click shuts it', ({ shut }) => shut, 5);
  // The slip can be answered without the mouse, too: Enter goes to the first answer, left and right to the other.
  const marked = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null);
  await step(0.8);
  await key('Enter');
  expect((await marked()) === 'Give it back', `Enter goes to the first answer: ${await marked()}`);
  await key('ArrowRight');
  expect((await marked()) === 'Not yet', `right goes to the other: ${await marked()}`);
  await key('ArrowLeft');
  await key('Enter');
  await until('one hears how it goes', ({ parting }) => parting !== null, 28);
  await step(2.4);
  expect((await state()).parting === 'quiet', `not a sound: ${(await state()).parting}`);
  const { notes } = await state();
  const spoilt = notes.some(({ what }) => what === 'strip');
  log(await page.locator('.farewell .line').textContent(), spoilt ? 'with a thread that is gone' : '');
  await shot('6-gone');
};
