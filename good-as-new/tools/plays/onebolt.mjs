/**
 * The one-bolt build from the first letter to the second car, with a mouse and a keyboard and nothing
 * else: once too loose, once too tight, and once by ear, while the engine runs. Then the page is
 * closed in the middle of a bolt, and at last the bonnet is shut and the car goes home.
 *   node tools/play.mjs tools/plays/onebolt.mjs [--query "scene=onebolt&strips=1"] [--dist dist]
 */
export const options = { page: 'index.html', query: 'scene=onebolt', size: '960x540' };

const FRAME = 1 / 60;

export default async ({ page, gan, state, step, press, release, moveTo, click, key, shot, strip, expect, log, reload, options: { query = '' } }) => {
  const strips = query.includes('strips');
  const { width, height } = page.viewportSize();
  let at = [width / 2, height / 2];
  const go = async (place, seconds = 0.35) => {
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
  /** What is read from the storage takes real time, and the clock of the game knows nothing of it. */
  const uncovered = async () => {
    for (let i = 0; (await state()).covered; i++) {
      expect(i < 60, 'the shutter goes up');
      await page.waitForTimeout(100);
      await step(FRAME);
    }
  };
  /** Something on paper, by what stands on it. */
  const choose = async (words) => {
    // It may still be on its way.
    await step(0.8);
    const box = await page.locator(`[data-pick][aria-label^="${words}"]`).first().boundingBox({ timeout: 20_000 });
    expect(box !== null, `there is "${words}" to choose`);
    await click([box.x + box.width / 2, box.y + box.height / 2]);
  };
  const lean = async (where, dock) => {
    await go(where, 0.5);
    await click();
    await until(`leaning at ${dock}`, (now) => now.dock === dock && now.way === null, 3);
    await step(0.2);
  };
  const turnKey = async () => {
    await go('key', 0.4);
    await click();
  };

  // ---- The work ----
  const undo = async (id) => {
    await go(id, 0.4);
    await step(0.1);
    await press();
    await go(`${id}+0.15`, 0.5);
    await until(`${id} loose`, ({ bolts }) => bolts[id].turn < 0.5, 1.5);
    await release();
    await step(0.3);
  };
  const doUp = async (id) => {
    await go(id, 0.4);
    await press();
    await until(`${id} in its hole`, ({ bolts }) => bolts[id].where === 'hole', 2.5);
    await go(`${id}-0.056`, 0.35);
    await step(0.25);
    await release();
    await step(0.3);
    const { bolts } = await state();
    expect(bolts[id].rules > 0.75 && bolts[id].rules < 1.2, `${id} is tight: ${JSON.stringify(bolts[id])}`);
  };
  /** Levers the alternator from all the way in. In pixels of a window 720 high. */
  const lever = async (pixels) => {
    for (const x of [-160, pixels]) {
      await go('alternator', 0.4);
      await step(0.15);
      await press();
      await step(0.25);
      await go([at[0] + (x * height) / 720, at[1]], 0.45);
      await step(0.2);
      await release();
      await step(0.4);
    }
    return (await state()).give;
  };
  const thumb = async (name) => {
    await go('belt', 0.35);
    await press();
    await step(0.35);
    if (name) await shot(name);
    await release();
    await step(0.3);
  };
  const tighten = async (pixels) => {
    await undo('alt_arm');
    await undo('alt_pivot');
    const give = await lever(pixels);
    await thumb();
    await doUp('alt_arm');
    await doUp('alt_pivot');
    return give;
  };
  /** From the bay round to the key, on, and listen. What it sounded like at last. */
  const listen = async (seconds = 7) => {
    await key('KeyD');
    await until('at the window', (now) => now.dock === 'driver_window' && now.way === null, 3);
    await turnKey();
    await until('the engine runs', ({ running }) => running, 6);
    await step(seconds);
    return state();
  };
  const off = async () => {
    await turnKey();
    await until('the engine stands', ({ rpm }) => rpm < 5, 4);
    await key('KeyA');
    await until('back over the engine', (now) => now.dock === 'bay_front' && now.way === null, 3);
  };

  // ---- The first minute ----
  await shot('1-title');
  const { programs } = await state();
  await choose('New game');
  await uncovered();
  if (strips) await strip('2-in', 8, 0.25);
  else await step(2);
  let now;
  await until('Sabri looks up', ({ mood }) => mood === 'greets' || mood === 'calm', 2);
  await shot('3-shop');
  // An old man is the first thing people click. He shows them, and nobody goes anywhere.
  await go('sabri', 0.4);
  await click();
  await step(0.1);
  now = await state();
  expect(now.mood === 'shows' && now.dock === null, `Sabri answers a click: ${now.mood}, at ${now.dock}`);
  await lean('window', 'driver_window');
  await shot('4-window');
  await turnKey();
  await until('the engine runs', ({ running }) => running, 6);
  if (strips) await strip('5-start', 8, 0.2);
  else await step(0.4);
  now = await state();
  expect(now.noises.some(({ kind }) => kind === 'squeal'), `it squeals: ${JSON.stringify(now.noises)}`);
  await step(12);
  const squeals = ({ noises }) => noises.some(({ kind, loud }) => kind === 'squeal' && loud > 0.2);
  expect(squeals(await state()), `and goes on for as long as the engine runs: ${JSON.stringify((await state()).noises)}`);
  await go('lights', 0.4);
  await click();
  await step(0.6);
  now = await state();
  expect(now.lights && squeals(now), `with the lights, too: ${JSON.stringify(now.noises)}`);
  await click();
  await turnKey();
  await until('the engine stands', ({ rpm }) => rpm < 5, 4);
  await key('KeyA');
  await until('over the engine', (at_) => at_.dock === 'bay_front' && at_.way === null, 3);
  await step(0.3);
  await shot('6-bay');
  await thumb('7-thumb');
  log(`the belt gives ${(await state()).give.toFixed(1)} mm as it came`);

  // ---- Too loose, too tight ----
  for (const [name, pixels, wanted] of [['loose', 30, 'squeals'], ['tight', 112, 'whines']]) {
    const give = await tighten(pixels);
    now = await listen(name === 'tight' ? 6 : 7);
    log(`${name}: ${give.toFixed(1)} mm, tension ${now.tension.toFixed(2)}, he says it ${now.verdict} and ${now.mood}`);
    await shot(`8-${name}`);
    expect(now.verdict === wanted, `levered ${name}, it ${wanted}: ${JSON.stringify(now)}`);
    await off();
  }

  // ---- By ear: the engine runs, and what one pulls at is what one hears ----
  await undo('alt_arm');
  await undo('alt_pivot');
  await lever(12);
  await listen(5);
  await key('KeyA');
  await until('over the running engine', (at_) => at_.dock === 'bay_front' && at_.way === null, 3);
  // Whoever puts a finger into the fan, and keeps the button down, thinks better of it, and an old man says something.
  await go('fan', 0.4);
  const last = (await state()).notes.at(-1)?.t ?? 0;
  await press();
  await step(0.3);
  now = await state();
  const since = now.notes.filter(({ t }) => t > last).map(({ what, on }) => `${what} ${on}`);
  expect(since.includes('shied fan'), `the hand shies away from the fan: ${since}`);
  await step(0.8);
  await release();
  await go('alternator', 0.4);
  await step(0.15);
  await press();
  await step(0.3);
  const [from, order] = [at[0], []];
  const pixel = height / 720;
  const sounds = async () => (await state()).noises.find(({ kind, loud }) => (kind === 'squeal' && loud > 0.05) || (kind === 'whine' && loud > 0.02))?.kind ?? 'quiet';
  let far = 0;
  for (; far < 140 && order.at(-1) !== 'whine'; far += 3) {
    await go([from + far * pixel, at[1]], 0.1);
    await step(0.05);
    const now_ = await sounds();
    if (order.at(-1) !== now_) order.push(now_);
  }
  expect(order.join(' ') === 'squeal quiet whine', `a slow pull goes through all of it: ${order.join(' ')}`);
  for (let i = 0; i < 40 && (await sounds()) === 'whine'; i++, far -= 3) await go([from + far * pixel, at[1]], 0.1);
  await go([from + (far - 14) * pixel, at[1]], 0.3);
  await until('Sabri hears that it is quiet', ({ verdict, mood }) => verdict === 'eased' && mood === 'eases', 5);
  await shot('8-by-ear');
  await release();
  await step(0.3);
  await doUp('alt_arm');
  await doUp('alt_pivot');
  await key('KeyD');
  await until('at the window', (at_) => at_.dock === 'driver_window' && at_.way === null, 3);
  await turnKey();
  await until('the engine stands', ({ rpm }) => rpm < 5, 4);
  await turnKey();
  await until('the engine runs', ({ running }) => running, 6);
  await step(6.5);
  now = await state();
  log(`by ear: ${now.give.toFixed(1)} mm, tension ${now.tension.toFixed(2)}, he says it ${now.verdict} and ${now.mood}`);
  await shot('8-right');
  expect(now.verdict === 'quiet' && now.mood === 'nods', `tuned by ear it is right: ${JSON.stringify(now)}`);
  if (strips) {
    await gan('cam', 'man');
    await strip('9-nod', 8, 0.3);
    await gan('send', { free: false });
  }

  // Whatever joins the picture later was made ready with everything else, or it stops for a moment right there.
  const { programs: more } = await state();
  expect(more === programs, `no program came later: ${programs} at the title, ${more} at the end`);

  // ---- The page is closed with the spanner on a half loose bolt ----
  await off();
  await go('alt_arm', 0.4);
  await press();
  await go('alt_arm+0.05', 0.3);
  await until('it moves', ({ bolts }) => bolts.alt_arm.rules < 0.95, 2);
  const half = (await state()).bolts.alt_arm.turn;
  await reload();
  await choose('Continue');
  await uncovered();
  await step(1);
  now = await state();
  expect(now.dock === 'bay_front', `back over the engine, not at ${now.dock}`);
  expect(Math.abs(now.bolts.alt_arm.turn - half) < 0.35, `the bolt is where it was: ${half} and ${now.bolts.alt_arm.turn}`);
  await shot('10-back');

  // ---- Up undoes it, and still does after a gentle nip ----
  for (const metres of [0.022, 0.056]) {
    await go('alt_arm', 0.4);
    await press();
    await go(`alt_arm-${metres}`, 0.3);
    await step(0.3);
    await release();
    await step(0.4);
    const nipped = (await state()).bolts.alt_arm.rules;
    await go('alt_arm', 0.3);
    await press();
    await go([at[0], at[1] - (120 * height) / 720], 0.4);
    await until(`up undoes it, nipped to ${nipped.toFixed(2)}`, ({ bolts }) => bolts.alt_arm.turn < 0.5, 1);
    await release();
    await step(0.4);
  }

  // ---- Down with the bonnet, and home it goes ----
  await doUp('alt_arm');
  await listen(7);
  const mended = await state();
  expect(mended.verdict === 'quiet', `it is right again: ${JSON.stringify(mended)}`);
  await turnKey();
  await until('the engine stands', ({ rpm }) => rpm < 5, 4);
  await key('KeyS');
  await until('back in the shop', ({ dock, way }) => dock === null && way === null, 3);
  await until('Sabri shows what is left to do', ({ mood }) => mood === 'shuts', 40);
  await go('bonnet', 0.5);
  await shot('11-shuts');
  await click();
  await until('the bonnet is down', ({ shut }) => shut, 5);
  await shot('12-shut');
  await choose('Give it back');
  await until('one hears how it goes', ({ parting }) => parting !== null, 26);
  now = await state();
  expect(now.parting === 'quiet', `not a sound: ${now.parting}`);
  await shot('13-gone');
  // Nobody has to choose before it is clear how it goes.
  for (let t = 0; (await page.locator('.farewell .menu').count()) === 0; t += 0.25) {
    expect(t < 40, 'and then one may choose');
    await step(0.25);
  }
  await choose('The next one');
  await uncovered();
  await step(1.5);
  now = await state();
  expect(now.nth === 1 && now.plate !== mended.plate && now.bonnet === 1 && now.minute > mended.minute, `another car, later that morning: ${JSON.stringify(now)}`);
  await shot('14-next');
};
