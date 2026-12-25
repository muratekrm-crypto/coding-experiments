/**
 * The front of the engine under a real mouse: everything comes off and goes on again, in the browser, without
 * pointer lock. Whoever plays goes by what the hand offers where the mouse is and by what a finger shows.
 *   node tools/play.mjs tools/plays/verbs.mjs [--query "done=5&short=true"]
 */
export const options = { page: 'bench/verbs.html', query: 'done=5', size: '1280x720', timeout: 240 };

const STANDS = ['bay_front', 'bay_left', 'bay_right'];
const FRONT = ['lead_1', 'lead_2', 'dist_cap', 'rotor', 'hose_top', 'belt', 'fan', 'alternator', 'water_pump', 'thermostat', 'radiator'];
const SHORT = ['belt', 'alternator'];
/** Turns from which on a bolt holds, and up to which it lets something swing. */
const [HOLDS, SLACK] = [0.85, 0.5];
const NUTS = ['alt_arm', 'alt_pivot'];
/** Millimetres. */
const GIVES = 10;
/** The bar among the tools (`spanner.ts`). */
const BAR = 250;
const FRAME = 1 / 60;

export default async ({ page, gan, state, step, press, release, moveTo, shot, expect }) => {
  const short = page.url().includes('short');
  let at = STANDS[0];
  const order = [];

  const stand = async (where) => {
    if (at === where) return;
    at = where;
    await gan('send', { go: where });
    await step(1.6);
  };
  const spot = async (name) => {
    const p = await gan('hit', name);
    return p !== null && p.x > 5 && p.y > 5 && p.x < 1275 && p.y < 715 ? [p.x, p.y] : null;
  };
  /** The view follows the mouse a little, so the last bit of the way is aimed again. */
  const go = async (name, seconds = 0.35) => {
    let to = await spot(name);
    if (to === null) return null;
    await moveTo(to, seconds);
    for (let i = 0; i < 3; i++) {
      const now = await spot(name);
      if (now === null || Math.hypot(now[0] - to[0], now[1] - to[1]) <= 1) break;
      to = now;
      await moveTo(to, 0.08);
    }
    return to;
  };
  const until = async (is, most) => {
    for (let t = 0; t < most; t += 4 * FRAME) {
      const now = await state();
      if (is(now)) return now;
      await step(4 * FRAME);
    }
    return state();
  };
  const rests = (most) => until(({ busy }) => !busy, most);
  const anywhere = async (name, act) => {
    for (const where of new Set([at, ...STANDS])) {
      await stand(where);
      const to = await go(name);
      if (to !== null && await act(await state(), to)) return true;
    }
    return false;
  };
  const stops = async (slot) => (await gan('send', { stops: slot }))[0];
  const turn = async (id) => (await state()).bolts[id].rules;

  /** `out`: right out of its hole. Otherwise only until it gives. */
  const undo = (id, out = true) => anywhere(id, async ({ offers }, [x, y]) => {
    if (offers.bolt !== id) return false;
    await press();
    await step(FRAME);
    // As far that way as the window goes.
    const [c, d] = await spot(`${id}+0.03`) ?? [x, y - 18];
    const [a, b] = [Math.min(1278, Math.max(1, x + (c - x) * 5)), Math.min(718, Math.max(1, y + (d - y) * 5))];
    const far = out ? 1 : 0.5;
    await moveTo([x + (a - x) * far, y + (b - y) * far], 0.4);
    await until(({ bolts }) => bolts[id].rules <= (out ? 0.05 : SLACK), 1.2);
    await release();
    await rests(2);
    return await turn(id) <= SLACK;
  });
  const tighten = (id) => anywhere(id, async ({ offers }) => {
    if (offers.bolt !== id) return false;
    for (let i = 0; i < 4 && await turn(id) < HOLDS; i++) {
      await go(id);
      await press();
      await until(({ bolts }) => bolts[id].where === 'hole', 3);
      await go(`${id}-0.07`, 0.3);
      await step(0.2);
      await release();
      await rests(2);
    }
    return await turn(id) >= HOLDS;
  });

  const pull = (slot) => anywhere(slot, async ({ offers }, [x, y]) => {
    if (offers.slot !== slot || offers.bolt !== null || offers.lies || offers.gap !== null) return false;
    await step(0.1);
    await press();
    for (let i = 0; i < 9 && (await state()).parts[slot].fitted; i++) await moveTo([x + (i % 2 === 0 ? 80 : -80), y - 50], 0.22);
    await release();
    await rests(5);
    if (!(await state()).parts[slot].fitted) return true;
    const why = await stops(slot);
    let some = false;
    for (const id of why?.why === 'bolted' ? why.stops : []) some = await undo(id) || some;
    return some && pull(slot);
  });
  const off = async (slot) => {
    for (let i = 0; i < 6 && (await state()).parts[slot].fitted; i++) {
      const why = await stops(slot);
      if (why === null) break;
      for (const one of why.stops) if (!(why.why === 'behind' ? await off(one) : await undo(one)) && why.why === 'behind') return false;
    }
    if (!(await state()).parts[slot].fitted) return true;
    if (!await pull(slot)) return false;
    order.push(slot);
    return true;
  };

  const brings = async (slot) => {
    for (const name of [slot, `home:${slot}`]) {
      if (await anywhere(name, async ({ offers }) => {
        if ((name === slot ? !offers.lies || offers.slot !== slot : offers.gap !== slot) || offers.bolt !== null) return false;
        await press();
        await step(0.05);
        await release();
        await rests(5);
        return (await state()).parts[slot].fitted;
      })) return true;
    }
    return false;
  };
  const on = async (slot) => {
    if (!await brings(slot)) {
      // No belt goes over an alternator that has its arm right out: then those two nuts are slackened first.
      const why = await stops(slot);
      if (why?.why !== 'bolted') return false;
      for (const id of why.stops) await undo(id, false);
      if (!await brings(slot)) return false;
    }
    const [, holds] = await gan('send', { stops: slot });
    for (const id of holds) if (await turn(id) < HOLDS && !await tighten(id)) return false;
    return true;
  };
  /** Both nuts slack, the bar behind the alternator, and out with it until the belt gives a finger's breadth. */
  const tension = async () => {
    for (const id of NUTS) if (!await undo(id, false)) return false;
    await stand(STANDS[0]);
    // Beside its middle if that is where one of its nuts is.
    const [a, b] = await go('alternator');
    let [x, y] = [a, b];
    for (const [right, down] of [[0, 0], [-30, -10], [-20, 25], [25, 25], [30, -20], [0, 45]]) {
      [x, y] = [a + right, b + down];
      await moveTo([x, y], 0.1);
      await step(0.3);
      const { offers } = await state();
      if (offers.slot === 'alternator' && offers.bolt === null) break;
    }
    await press();
    const { size } = await until((now) => now.size === BAR, 2);
    expect(size === BAR, 'and has the bar');
    for (let far = 0; far < 160 && (await state()).gives > GIVES - 0.3; far += 3) await moveTo([x + far, y], 0.12);
    await shot('bar');
    await release();
    await rests(3);
    for (const id of NUTS) if (!await tighten(id)) return false;
    return true;
  };

  await step(1);
  const before = await state();
  await shot('whole');
  for (const slot of short ? SHORT : FRONT) expect(await off(slot), `${slot} comes off`);
  await stand(STANDS[0]);
  await moveTo([640, 200], 0.3);
  await step(1);
  await shot('apart');
  const bare = await state();
  expect(order.every((slot) => !bare.parts[slot].fitted), 'the rules know that all of it is off');

  // A save in the middle, and the hands go on from there.
  await gan('send', { save: true });
  await gan('send', { back: true });
  await step(0.5);

  for (const slot of order.toReversed()) {
    if (!(await state()).parts[slot].fitted) expect(await on(slot), `${slot} goes on again`);
  }
  expect(await tension(), 'the belt is set with the bar');
  await stand(STANDS[0]);
  await moveTo([640, 200], 0.3);
  await step(1);
  await shot('together');
  const after = await state();
  const missing = Object.keys(before.parts).filter((slot) => before.parts[slot].fitted && !after.parts[slot].fitted);
  const loose = Object.keys(before.bolts).filter((id) => before.bolts[id].rules >= HOLDS && after.bolts[id].rules < HOLDS);
  expect(missing.length === 0, `nothing is missing (${missing})`);
  expect(loose.length === 0, `nothing is loose (${loose})`);
  expect(Math.abs(after.gives - GIVES) < 4, `the belt gives a finger's breadth (${after.gives.toFixed(1)} mm)`);
};
