/**
 * Three cars go home, each in the state it is in, and it is heard. The belts are set by the script;
 * everything else is done with the mouse.
 *   node tools/play.mjs tools/plays/onebolt-goodbye.mjs [--dist dist]
 */
export const options = { page: 'index.html', size: '1280x720' };

const FRAME = 1 / 60;

export default async ({ page, gan, state, step, moveTo, click, key, shot, expect, log, reload }) => {
  const slip = (words) => page.locator(`[data-pick][aria-label^="${words}"]`).first();
  const choose = async (words) => {
    await step(0.8);
    const box = await slip(words).boundingBox();
    expect(box !== null, `there is "${words}" to choose`);
    await click([box.x + box.width / 2, box.y + box.height / 2]);
  };
  const until = async (what, done, most = 6) => {
    for (let t = 0; t < most; t += FRAME * 3) {
      if (done(await state())) return;
      await step(FRAME * 3);
    }
    const now = await state();
    expect(done(now), `${what} within ${most} s: ${JSON.stringify(now)}`);
  };
  const uncovered = async () => {
    for (let i = 0; (await state()).covered; i++) {
      expect(i < 90, 'the shutter goes up');
      await page.waitForTimeout(100);
      await step(FRAME);
    }
    await step(1.2);
  };
  const at = async (place) => {
    const { x, y } = await gan('hit', place);
    await moveTo([x, y], 0.4);
  };
  /** Behind a pulled down shutter: what one reads there once it is clear how that car goes. */
  const goes = async (name) => {
    await choose('Give it back');
    await until('one hears how it goes', ({ parting }) => parting !== null, 28);
    await step(2.4);
    await shot(name);
    const [{ parting, plate, minute }, line] = [await state(), await page.locator('.farewell .line').textContent()];
    log(`${plate}, ${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}: ${parting}. ${line}`);
    expect(line.length > 10, 'and reads it');
    return parting;
  };
  const down = () => until('the bonnet is down', ({ shut }) => shut, 5);

  await choose('New game');
  await uncovered();

  // ---- Mended. The slip can wait, and goes when the bonnet goes up again ----
  await gan('send', { tension: 1 });
  await gan('send', { bonnet: 'down' });
  await down();
  await choose('Not yet');
  await step(5);
  expect((await state()).slips.length === 0, 'not yet means not yet');
  await step(38);
  expect((await state()).slips.length === 1, `it is offered again: ${JSON.stringify((await state()).slips)}`);
  await at('bonnet');
  await click();
  await until('the bonnet goes up', ({ bonnet, slips }) => bonnet === 1 && slips.length === 0, 5);
  await gan('send', { bonnet: 'down' });
  await down();
  const first = await state();
  expect((await goes('1-quiet')) === 'quiet', 'a belt that is right isn’t heard');
  await choose('The next one');
  await uncovered();

  // ---- As it came ----
  const second = await state();
  expect(second.nth === 1 && second.plate !== first.plate && second.minute > first.minute && second.bonnet === 1, `another one: ${JSON.stringify(second)}`);
  await shot('2-second');
  // Somebody shuts the window at once, and comes back: it stands under the title, and it goes on with it.
  await reload();
  await step(0.5);
  expect((await state()).nth === 1, `the same car under the title: ${JSON.stringify(await state())}`);
  await choose('Continue');
  await uncovered();
  expect((await state()).plate === second.plate, 'and in the game');
  await gan('send', { bonnet: 'down' });
  await down();
  const went = await goes('3-as-it-came');
  expect(went !== 'quiet', `nobody has touched it: ${went}`);
  await choose('That’s enough');
  await page.waitForTimeout(900);
  await until('the title', () => true);
  await step(1.5);
  await shot('4-title');
  const third = await state();
  expect(third.covered && third.nth === 2 && third.plate !== second.plate, `tomorrow it is the next one: ${JSON.stringify(third)}`);

  // ---- The next day, in a new window ----
  await reload();
  await choose('Continue');
  await uncovered();
  const later = await state();
  expect(later.nth === 2 && later.plate === third.plate && later.minute === third.minute && later.bonnet === 1, `that one stands there: ${JSON.stringify(later)}`);
  await shot('5-continued');
  await key('Escape');
  await step(0.6);
  await choose('Saved games');
  await page.waitForTimeout(400);
  await step(1);
  await shot('6-drawer');
};
