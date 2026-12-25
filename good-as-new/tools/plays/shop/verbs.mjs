/**
 * What hands do to an engine, in the shop and on the car that stands there: the belt is made tight with a bar, a plug
 * lead and a hose come off and go on again, and the page is closed while the hose lies on the cloth.
 *   node tools/play.mjs tools/plays/shop/verbs.mjs [--query "scene=shop&visit=lead_cracked&up"] [--dist dist]
 */
import { begin } from './walker.mjs';

export const options = { page: 'index.html', query: 'scene=shop&visit=belt_slack&up', size: '1280x720', timeout: 600 };

/** What holds the alternator, and what holds the hose. */
const [NUTS, CLIPS] = [['alt_arm', 'alt_pivot'], ['hose_top_clip_1', 'hose_top_clip_2']];
const [LEAD, HOSE] = ['lead_2', 'hose_top'];
/** Turns from which on a bolt holds, and up to which it lets go. */
const [HOLDS, SLACK] = [0.85, 0.5];
/** Round the car from one place to the next, and the front again at last. */
const ROUND = ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowRight'];

export default async (play) => {
  const { gan, state, step, press, release, moveTo, moveBy, click, key, shot, reload, expect, page } = play;
  const hands = async () => (await state()).hands;
  const turn = async (id) => (await hands()).bolts[id];
  const tight = async () => (await state()).cars[0].tight;
  const lies = async (slot) => (await hands()).lies.includes(slot);
  const until = async (is, most) => {
    for (let t = 0; t < most && !(await is()); t += 0.1) await step(0.1);
    return is();
  };
  const rests = () => until(async () => !(await hands()).busy, 5);
  /** The view follows the mouse a little, so the last bit of the way is aimed again. Null if one doesn't see it from here. */
  const goes = async (name) => {
    let at = null;
    for (const seconds of [0.35, 0.08, 0.08]) {
      at = await gan('hit', name);
      if (at === null || at.x < 5 || at.y < 5 || at.x > 1275 || at.y > 715) return null;
      await moveTo([at.x, at.y], seconds);
    }
    return [at.x, at.y];
  };
  /** From where one stands, and else from beside the car. */
  const anywhere = async (what, act) => {
    for (const way of [null, ...ROUND]) {
      if (way !== null) {
        await key(way);
        await step(1.6);
      }
      if (await act()) return;
    }
    expect(false, `${what}: ${JSON.stringify(await hands())}`);
  };
  const front = async () => {
    for (let i = 0; i < 2 && (await state()).dock !== 'bay_front'; i++) {
      await key((await state()).dock === 'bay_left' ? 'ArrowLeft' : 'ArrowRight');
      await step(1.6);
    }
    expect((await state()).dock === 'bay_front', 'one stands before the car');
  };

  const undoes = (id) => anywhere(`${id} gives`, async () => {
    const at = await goes(id);
    if (at === null) return false;
    await press();
    await step(1 / 60);
    const to = await gan('hit', `${id}+0.03`);
    const [x, y] = to === null ? [at[0], at[1] - 18] : [to.x, to.y];
    await moveTo([at[0] + (x - at[0]) * 4, at[1] + (y - at[1]) * 4], 0.4);
    await until(async () => (await turn(id)) <= SLACK, 1.2);
    await release();
    await rests();
    return (await turn(id)) <= SLACK;
  });
  const tightens = (id) => anywhere(`${id} is tight`, async () => {
    for (let i = 0; i < 4 && (await turn(id)) < HOLDS && (await goes(id)) !== null; i++) {
      await press();
      await step(0.8);
      await goes(`${id}-0.07`);
      await step(0.2);
      await release();
      await rests();
    }
    return (await turn(id)) >= HOLDS;
  });
  /** To and fro, as one does with something that sits. */
  const pulls = (slot) => anywhere(`${slot} comes off`, async () => {
    const at = await goes(slot);
    if (at === null) return false;
    await press();
    for (let i = 0; i < 9 && !(await lies(slot)); i++) await moveTo([at[0] + (i % 2 === 0 ? 80 : -80), at[1] - 50], 0.22);
    await release();
    await rests();
    return lies(slot);
  });
  /** One click on it where it lies. */
  const brings = (slot) => anywhere(`${slot} goes on again`, async () => {
    if ((await goes(slot)) === null) return false;
    await click();
    await rests();
    return !(await lies(slot));
  });

  await begin(play);
  await click('engine');
  expect(await until(async () => (await state()).dock === 'bay_front' && (await hands()).here, 5), 'one leans in');
  await step(0.8);
  await shot('1-engine');

  // ---- The belt ----
  const before = await tight();
  for (const id of NUTS) await undoes(id);
  await front();
  expect((await goes('alternator')) !== null, 'one sees the alternator');
  await press();
  for (let i = 0; i < 160 && (await tight()) < 1.02; i++) await moveBy(1.5, 0, 1 / 30);
  await shot('2-levers');
  await release();
  await rests();
  for (const id of NUTS) await tightens(id);
  const set = await tight();
  console.log(`the belt had a tension of ${before.toFixed(2)}, and now it has ${set.toFixed(2)}`);
  expect(set > 0.85 && set < 1.15, `it is as tight as it should be: ${set}`);

  // ---- A plug lead ----
  await pulls(LEAD);
  await shot('3-lead');
  await brings(LEAD);

  // ---- A hose, and the page closed in the middle ----
  for (const id of CLIPS) await undoes(id);
  await pulls(HOSE);
  await shot('4-hose');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(300);
  await reload();
  await begin(play, 'Continue');
  await step(0.8);
  expect((await state()).dock !== null && (await lies(HOSE)), `one leans there, and the hose lies where it lay: ${JSON.stringify(await hands())}`);
  await brings(HOSE);
  for (const id of CLIPS) await tightens(id);
  await front();
  await moveTo([640, 200], 0.3);
  await step(1);
  await shot('5-done');
  const now = await hands();
  expect(now.lies.length === 0, `nothing is left over: ${now.lies}`);
  for (const id of [...NUTS, ...CLIPS]) expect(now.bolts[id] >= HOLDS, `${id} holds: ${now.bolts[id]}`);
  expect(Math.abs((await tight()) - set) < 0.03, 'and the belt is as it was set');
};
