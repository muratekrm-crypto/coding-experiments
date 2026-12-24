/**
 * Does everything the bench has to offer, first as somebody who has never held a spanner and then as
 * somebody with fifty bolts behind them, and says what it took.
 *   node tools/play.mjs bench/hands.play.mjs --query way=pull      (or turn)
 */
export const options = { page: 'bench/hands.html', size: '1280x720' };

const FRAME = 1 / 60;
const BOLTS = ['radiator_bolt_1', 'radiator_bolt_2', 'housing_bolt_1', 'shield_screw_1', 'alt_arm', 'alt_pivot'];
/** The six in the order a line comes past them. */
const LINE = ['radiator_bolt_2', 'shield_screw_1', 'housing_bolt_1', 'alt_arm', 'alt_pivot', 'radiator_bolt_1'];
/** What happens to a bolt, in the order in which it is felt. */
const FELT = ['contact', 'load', 'crack', 'jump', 'rise', 'out', 'toss', 'rings'];

export default async ({ gan, state, step, press, release, moveTo, shot, expect, log }) => {
  const { way } = await state();
  let [slow, px, at] = [1, 0, [640, 360]];
  const go = async (place, seconds) => {
    const { x, y } = Array.isArray(place) ? { x: place[0], y: place[1] } : await gan('hit', place);
    px += Math.hypot(x - at[0], y - at[1]);
    at = [x, y];
    await moveTo(at, Math.max(FRAME, seconds * slow));
  };
  const until = async (done, most) => {
    for (let t = 0; t < most; t += FRAME * 3) {
      if (done(await state())) return true;
      await step(FRAME * 3);
    }
    return done(await state());
  };
  const round = async (id, from, to, seconds, done) => {
    // Round is slower than along, however often one has done it.
    const n = Math.round(seconds * Math.max(slow, 0.8) * 60);
    for (let i = 1; i <= n; i++) {
      await go(`${id}@${from + ((to - from) * i) / n}`, 0);
      if (i % 3 === 0 && done?.(await state())) return;
    }
  };
  const arc = async (id) => (await state()).bolts[id].arc;

  /** Out, or loose as long as something else holds it. */
  const undone = (id) => ({ bolts }) => bolts[id].where !== 'hole' || (id.startsWith('alt') && bolts[id].turn < 0.5);
  const undo = async (id) => {
    await go(id, 0.35);
    await press();
    if (way === 'turn') {
      const [low] = await arc(id);
      // One that is loose already is wanted out.
      const loose = (await state()).bolts[id].turn < 0.5;
      await go(`${id}@${low + 5}`, 0.12);
      await round(id, low + 5, low + 205, 1.1, loose ? ({ bolts }) => bolts[id].where !== 'hole' : undone(id));
    } else {
      await go(`${id}+0.15`, 0.45);
      await until(undone(id), 1.2);
    }
    await release();
  };
  const doUp = async (id, metres = 0.056, holds = 0.22) => {
    await go(id, 0.35);
    await press();
    await until(({ bolts }) => bolts[id].where === 'hole', 2.5);
    if (way === 'turn') {
      const [, high] = await arc(id);
      await go(`${id}@${high - 10}`, 0.12);
      // Until it's felt to be tight, which is what the hand is there for.
      await round(id, high - 10, high - 55, 0.6, ({ bolts }) => bolts[id].load < -0.92);
    } else await go(`${id}-${metres}`, 0.3);
    await step(holds);
    await release();
    await step(0.15);
  };
  /** Pulls the first one and draws on over the others without letting go. */
  const line = async (order, sense) => {
    await go(order[0], 0.35);
    await press();
    await go(`${order[0]}${sense === 'undo' ? '+0.09' : '-0.05'}`, 0.2);
    for (const id of order.slice(1)) await go(id, 0.22);
    await release();
    await until(({ busy }) => !busy, 12);
  };
  const drag = async (name, x, y) => {
    await go(name, 0.35);
    await step(0.15);
    await press();
    await step(0.25);
    await go([at[0] + x, at[1] + y], 0.4);
    await step(0.15);
    await release();
    await step(0.4);
  };
  /** Says what `work` took for each of so many bolts. */
  const measured = async (what, work, each = BOLTS.length) => {
    const [t, from] = [(await state()).time, px];
    await work();
    log(`${what.padEnd(34)} ${(((await state()).time - t) / each).toFixed(2)} s and ${Math.round((px - from) / each)} px for each`);
  };

  // ---- Every bolt, out and in ----
  await step(0.8);
  for (const done of [0, 50]) {
    await gan('send', { done });
    const who = done === 0 ? 'beginner' : 'practised';
    slow = done === 0 ? 1 : 0.62;
    await measured(`${who}, undone`, async () => { for (const id of BOLTS) await undo(id); });
    await step(0.6);
    let { bolts } = await state();
    expect(BOLTS.every((id) => undone(id)({ bolts })), `${who}: all six come undone`);
    if (done === 0) await shot(`${way}-undone`);
    await measured(`${who}, done up`, async () => { for (const id of BOLTS) await doUp(id); });
    ({ bolts } = await state());
    expect(BOLTS.every((id) => bolts[id].turn > 0.75 && bolts[id].turn < 1.2 && !bolts[id].stripped), `${who}: all six are right again ${JSON.stringify(bolts)}`);
  }

  // ---- A pull that goes on, as soon as it opens and fifty bolts later ----
  for (const done of way === 'pull' ? [2, 50] : []) {
    await gan('send', { done });
    const who = `line, ${done === 2 ? 'third bolt' : 'practised'}`;
    slow = done === 2 ? 1 : 0.62;
    await measured(`${who}, undone`, () => line(LINE, 'undo'));
    let { bolts } = await state();
    expect(BOLTS.every((id) => undone(id)({ bolts })), `${who}: one line undoes all six`);
    await step(0.6);
    await measured(`${who}, run down`, () => line(LINE, 'do up'));
    ({ bolts } = await state());
    expect(BOLTS.every((id) => bolts[id].turn > 0.7 && bolts[id].turn < 0.86), `${who}: one line runs all six down`);
    await measured(`${who}, the last nip`, async () => { for (const id of BOLTS) await doUp(id); });
    ({ bolts } = await state());
    expect(BOLTS.every((id) => bolts[id].turn > 0.75 && bolts[id].turn < 1.2), `${who}: a pull for each makes them right`);
  }
  if (way === 'pull') {
    // The first of these has a tired thread and never feels quite tight. The line goes by the pull and not by that.
    const three = LINE.slice(0, 3);
    await line(three, 'undo');
    let { bolts } = await state();
    expect(three.every((id) => undone(id)({ bolts })), 'pulled out, a half tight one takes the others out');
    await step(0.6);
    await doUp(three[0], 0.02, 0);
    await line(three, 'do up');
    ({ bolts } = await state());
    expect(three.every((id) => bolts[id].turn > 0.7), 'and pulled in, it takes them in');
    for (const id of three) await doUp(id);
    await gan('send', { done: 0 });
  }
  slow = 1;

  // ---- What one sees and what one hears ----
  const { notes, sounds } = await state();
  const id = 'housing_bolt_1';
  const first = notes.find(({ what, on }) => what === 'crack' && on === id).t;
  const about = (one) => one.t > first - 0.5 && one.t < first + 1;
  log(`\n${id}, in frames from the crack\n  seen  ${notes.filter((one) => about(one) && one.on === id && FELT.includes(one.what)).map(({ t, what }) => `${what} ${Math.round((t - first) * 60)}`).join(', ')}`);
  log(`  heard ${sounds.filter((one) => about(one) && one.event.startsWith('bolt.')).map(({ t, event }) => `${event.slice(5)} ${Math.round((t - first) * 60)}`).filter((one, i, all) => one.split(' ')[0] !== all[i - 1]?.split(' ')[0]).join(', ')}\n`);

  // ---- From the button to the picture ----
  await go(id, 0.3);
  await step(0.5);
  const rest = (await state()).ring;
  await press();
  const moved = Math.hypot(...(await state()).ring.map((x, i) => x - rest[i])) * 1000;
  log(`one frame after the press the ring has moved ${moved.toFixed(1)} mm`);
  expect(moved > 1, 'the hand moves in the frame of the press');
  await release();
  await until(({ busy }) => !busy, 4);
  await step(0.5);

  // ---- The belt ----
  await undo('alt_arm');
  await undo('alt_pivot');
  await step(0.3);
  const pull = async (pixels) => {
    await drag('alternator', -200, 0);
    await drag('alternator', pixels, 0);
    return (await state()).give;
  };
  const [little, much, right] = [await pull(45), await pull(150), await pull(75)];
  log(`the belt gives ${little.toFixed(1)} mm when left loose, ${much.toFixed(1)} too tight, ${right.toFixed(1)} right`);
  expect(little > 14 && much < 6.5 && right > 8 && right < 13, 'the belt can be too loose, too tight and right');
  await doUp('alt_arm');
  await doUp('alt_pivot');
  const { give } = await state();
  expect(give > 8 && give < 13, `the belt stays right when the bolts are done up: ${give}`);

  // ---- The alternator ----
  await undo('alt_arm');
  await undo('alt_pivot');
  await step(0.3);
  await drag('alternator', -200, 0);
  await drag('belt', 60, -70);
  expect(!(await state()).belt.fitted, 'the belt comes off');
  await undo('alt_arm');
  await until(({ bolts }) => bolts.alt_arm.where === 'loose', 2);
  await undo('alt_pivot');
  await until(({ bolts }) => bolts.alt_pivot.where === 'loose', 2);
  await go('alternator', 0.35);
  await step(0.15);
  await press();
  await step(0.25);
  for (const x of [70, -70, 70, -70]) await go([at[0] + x, at[1]], 0.14);
  await go('cloth', 0.5);
  await release();
  await step(1);
  expect(!(await state()).alternator.fitted, 'the alternator comes off');
  await shot(`${way}-off`);
  await go('cloth', 0.3);
  await press();
  await step(0.3);
  await go('bracket', 0.6);
  await step(0.8);
  await release();
  await step(0.5);
  expect((await state()).alternator.fitted, 'the alternator goes back');
  await doUp('alt_arm', 0.02);
  await doUp('alt_pivot', 0.02);
  await go('belt', 0.3);
  await press();
  await step(0.3);
  await go('pulley', 0.5);
  await step(0.3);
  await release();
  await step(0.3);
  expect((await state()).belt.fitted, 'the belt goes back');
};
