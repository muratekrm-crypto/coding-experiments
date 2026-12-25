/**
 * Everything a computer can refuse, each once: the page in two tabs, papers that keep still, a graphics
 * card that gives up and comes back, a storage that doesn't answer, no sound, and no picture at all.
 *   node tools/play.mjs tools/plays/onebolt-slips.mjs [--dist dist]
 */
export const options = { page: 'index.html', query: 'scene=onebolt', size: '800x500' };

const FRAME = 1 / 60;

export default async ({ page, state, step, click, key, shot, expect, reload }) => {
  const real = async (what, done, most = 15) => {
    for (let t = 0; ; t += 0.1) {
      if (await done()) return;
      expect(t < most, `${what} within ${most} real seconds`);
      await page.waitForTimeout(100);
      await step(FRAME);
    }
  };
  const choose = async (words) => {
    await step(0.8);
    const box = await page.locator(`[data-pick][aria-label^="${words}"]`).first().boundingBox({ timeout: 20_000 });
    expect(box !== null, `there is "${words}" to choose`);
    await click([box.x + box.width / 2, box.y + box.height / 2]);
  };
  const reads = (words) => page.locator(`text=${words}`).count().then((n) => n > 0);
  const begin = async (words = 'New game') => {
    await choose(words);
    await real('the shutter goes up', async () => !(await state()).covered);
    await step(1);
  };

  // ---- The same page in another tab ----
  await begin();
  const other = await page.context().newPage();
  await other.goto(page.url());
  await page.bringToFront();
  await real('a slip about the other tab', () => reads('another tab'));
  await step(0.5);
  await shot('1-twice');
  await other.close();
  // A tab that is closed says so. One that is killed doesn't, and is missed after three hellos without an answer.
  await real('and it goes with the tab', async () => !(await reads('another tab')), 45);

  // ---- Papers keep still, in the middle of the game ----
  await key('Escape');
  await step(0.6);
  await shot('2-pause');
  await choose('Settings');
  await choose('Comfort');
  await choose('Still paper');
  await step(0.3);
  await shot('3-still');
  await key('Escape');
  await step(0.3);
  await key('Escape');
  await step(0.1);
  expect(!(await state()).covered, 'the shop is there at once');

  // ---- The graphics card gives up ----
  const kept = await state();
  await page.evaluate(() => {
    const canvas = document.querySelector('#view canvas');
    window.lost = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.lost.loseContext();
  });
  await real('a sheet says so', () => reads('The lights went out'));
  await shot('4-lost');
  await page.getByRole('button', { name: 'Try again' }).click();
  await real('there is a picture again', async () => (await state()) !== null && !(await state()).covered, 90);
  await step(0.5);
  const now = await state();
  expect(Math.abs(now.at.x - kept.at.x) < 0.05 && now.nth === kept.nth, `it goes on where it was: ${JSON.stringify([kept.at, now.at])}`);
  await shot('5-found');

  // ---- No sound, and a storage that never answers ----
  await page.addInitScript(() => {
    if (sessionStorage.getItem('dead') === null) return;
    for (const name of ['AudioContext', 'webkitAudioContext']) delete window[name];
    Object.defineProperty(IDBFactory.prototype, 'open', { value: () => ({}) });
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } });
  });
  await page.evaluate(() => sessionStorage.setItem('dead', '1'));
  await reload();
  await step(0.8);
  await shot('6-nothing-kept');
  await choose('New game');
  await step(0.4);
  await shot('7-nothing-heard');
  // It asks for a while whether there is anything to be lost, and only then says that it doesn't know.
  await real('a question', async () => !(await state()).covered || (await reads('Begin anyway')));
  if ((await state()).covered) await choose('Begin');
  await real('one can play all the same', async () => !(await state()).covered);

  // ---- No picture ----
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function context(kind, ...rest) {
      return /webgl/.test(kind) ? null : get.call(this, kind, ...rest);
    };
  });
  await reload();
  expect(await reads('Too dark to work'), 'a sheet says what is missing');
  await page.screenshot({ path: 'shots/onebolt-slips/8-dark.png' });
};
