/**
 * Cars go home, each in the state it is in, and it is heard and drawn. What was mended brings money
 * and a few words; what wasn't is back within the hour, with the engine running, and is mended then.
 * The belts are set by the script; everything else is done with the mouse.
 *   node tools/play.mjs tools/plays/onebolt-goodbye.mjs [--dist dist]
 */
export const options = { page: 'index.html', query: 'scene=onebolt', size: '1280x720' };

const FRAME = 1 / 60;

export default async ({ page, gan, state, step, moveTo, click, key, shot, expect, log, reload }) => {
  const slip = (words) => page.locator(`[data-pick][aria-label^="${words}"]`).first();
  const choose = async (words) => {
    await step(0.8);
    const box = await slip(words).boundingBox({ timeout: 20_000 });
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
  const words = async (which) => {
    const all = page.locator(`.farewell ${which}`);
    return (await all.count()) === 0 ? null : (await all.allTextContents()).join(' | ');
  };
  /** Behind a pulled down shutter: what one reads there once it is clear how that car goes. `hurry`: somebody clicks, and doesn't wait for it. */
  const goes = async (name, hurry = false, quality = null) => {
    await choose('Give it back');
    if (quality !== null) {
      await gan('quality', quality);
      expect((await state()).changing, `the picture is being made ${quality} meanwhile`);
    }
    await step(hurry ? 1.4 : 5);
    expect((await page.locator('.farewell .menu').count()) === 0, 'nobody has to choose before it is clear how it goes');
    if (hurry) await click([700, 620]);
    else {
      await step(3);
      await shot(`${name}-road`);
    }
    let waited = 0;
    while ((await page.locator('.farewell .menu').count()) === 0) {
      const late = (waited += 0.25) >= (hurry ? 2 : 40);
      expect(!late, `one hears how it goes, and may choose: ${late ? await page.evaluate(() => JSON.stringify({ waits: document.querySelector('.farewell .wait')?.className ?? null, line: document.querySelector('.farewell .line')?.textContent ?? null, at: document.elementFromPoint(700, 620)?.className ?? null, seen: window.__seen })) : ''} ${JSON.stringify((await state()).parting)}`);
      await step(0.25);
    }
    await step(0.8);
    await shot(name);
    const { parting, plate, minute } = await state();
    const [line, scrap, back] = [await words('.line'), await words('.scrap'), await words('.hour.back')];
    log(`${plate}, ${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}: ${parting}. ${line}${back === null ? '' : ` ${back}.`}${scrap === null ? '' : ` "${scrap}"`}`);
    expect(line.length > 10, 'and reads it');
    expect((scrap === null) !== (back === null), 'either somebody says thank you, or it comes back');
    return { how: parting, scrap, notes: await page.locator('.farewell .cash').count() };
  };
  const down = () => until('the bonnet is down', ({ shut }) => shut, 5);
  const shut = async () => {
    await gan('send', { bonnet: 'down' });
    await down();
  };

  await page.evaluate(() => {
    for (const kind of ['pointerdown', 'pointerup', 'pointercancel', 'blur', 'visibilitychange'])
      addEventListener(kind, (e) => { window.__seen = [...(window.__seen ?? []), `${kind} ${e.target?.className ?? ''} ${Math.round(performance.now())}`].slice(-8); }, true);
  });
  await choose('New game');
  await uncovered();

  // ---- Mended. The slip can wait, and goes when the bonnet goes up again ----
  await gan('send', { tension: 1 });
  await shut();
  await choose('Not yet');
  await step(5);
  expect((await state()).slips.length === 0, 'not yet means not yet');
  await step(38);
  expect((await state()).slips.length === 1, `it is offered again: ${JSON.stringify((await state()).slips)}`);
  await at('bonnet');
  await click();
  await until('the bonnet goes up', ({ bonnet, slips }) => bonnet === 1 && slips.length === 0, 5);
  await shut();
  const first = await state();
  // A slow computer has its picture made simpler behind the shutter, and the car goes home all the same.
  const fine = await goes('1-quiet', false, 'medium');
  expect(fine.how === 'quiet' && fine.notes === 1, `a belt that is right isn’t heard, and is worth something: ${JSON.stringify(fine)}`);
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
  await shut();
  const went = await goes('3-as-it-came');
  expect(went.how === 'whines' && went.notes === 0, `nobody has touched it, and nobody pays for that: ${JSON.stringify(went)}`);
  await choose('It’s back');
  await uncovered();
  const back = await state();
  expect(back.nth === 1 && back.plate === second.plate && back.minute > second.minute && back.bonnet === 1, `the same car, later: ${JSON.stringify(back)}`);
  expect(back.rpm > 400 && back.noises.some(({ kind, loud }) => kind === 'whine' && loud > 0.03), `one hears what it is back for: ${JSON.stringify([back.rpm, back.noises])}`);
  await shot('4-back');

  // ---- Mended at last ----
  await gan('send', { tension: 1 });
  await gan('send', { use: 'key' });
  await shut();
  const again = await goes('5-at-last', true, 'low');
  expect(again.how === 'quiet' && again.notes === 2 && again.scrap !== fine.scrap, `it stays away now, and has paid less: ${JSON.stringify(again)}`);
  await choose('That’s enough');
  await page.waitForTimeout(900);
  await until('the title', () => true);
  await step(1.5);
  await shot('6-title');
  const third = await state();
  expect(third.covered && third.nth === 2 && third.plate !== second.plate, `tomorrow it is the next one: ${JSON.stringify(third)}`);

  // ---- The next day, in a new window ----
  await reload();
  await choose('Continue');
  await uncovered();
  const later = await state();
  expect(later.nth === 2 && later.plate === third.plate && later.minute === third.minute && later.bonnet === 1, `that one stands there: ${JSON.stringify(later)}`);
  await shot('7-continued');

  // ---- Whoever stops when a car is back finds that one ----
  await shut();
  const bad = await goes('8-loose', true);
  expect(bad.notes === 0, `loose nuts hold nothing: ${JSON.stringify(bad)}`);
  await choose('That’s enough');
  await page.waitForTimeout(900);
  await step(1.5);
  await reload();
  await choose('Continue');
  await uncovered();
  const same = await state();
  expect(same.nth === 2 && same.plate === later.plate && same.minute > later.minute && same.rpm < 20, `it stands there, and the key is off: ${JSON.stringify(same)}`);
  await key('Escape');
  await step(0.6);
  await choose('Saved games');
  await page.waitForTimeout(400);
  await step(1);
  const drawer = (await page.locator('.drawer, .screen').allTextContents()).join(' ');
  expect(/90/.test(drawer), `90 lira in the tin: ${drawer.slice(0, 200)}`);
  await shot('9-drawer');
};
