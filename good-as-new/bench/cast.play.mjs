/**
 * Strips of what happens in the shop, seen from where one stands.
 *
 *   node tools/play.mjs bench/cast.play.mjs                                            the first minute
 *   … --query "show=morning&every=4&from=10&to=120&cols=6"                             seconds between two pictures, from and to
 *   … --query "tape=honest-1&scene=he limps in&nth=0&every=1.5&to=20&quality=low"      a scene of a tape (node tests/cast/tape.ts honest 1)
 *   … --query "tape=honest-1&scenes=quinces|thirteen|a drip&every=2&to=12"             several of them, a strip for each
 */
import { join } from 'node:path';
import { contactSheet } from '../tools/lib/sheet.mjs';

export const options = { page: 'bench/cast.html', size: '640x400', query: 'show=morning&seed=2&quality=high', timeout: 240 };

/** What a hand does on the first morning, and when. */
const SHOWS = {
  morning: [
    [3, { use: 'chain' }], [9, { use: 'chain' }], [15, { use: 'chain' }], [17.5, { use: 'chain' }],
  ],
};
const STEP = 1 / 30;

export default async ({ options: { query, size }, gan, shot, state, log, expect }) => {
  const asked = new URLSearchParams(query);
  const tape = asked.get('tape');
  const [every, from, to] = [['every', 4], ['from', tape === null ? 4 : 0], ['to', tape === null ? 76 : 20]].map(([name, usual]) => Number(asked.get(name) ?? usual));
  const out = 'shots/cast';

  /** `to` seconds of it, and a picture now and then. */
  const strip = async (name, does) => {
    const pictures = [];
    let t = 0;
    for (let at = from; at <= to; at += every) {
      for (; t < at - 1e-6; t += STEP) {
        while (does.length > 0 && does[0][0] <= t) await gan('send', does.shift()[1]);
        await gan('step', STEP, 1);
      }
      const file = `${name}-${String(Math.round(at * 10)).padStart(4, '0')}`;
      await shot(file);
      const { people, story } = await state();
      pictures.push({ file: join(out, `${file}.png`), label: `${at.toFixed(1)} ${people.filter(({ doing }) => doing.length > 0).map(({ who, doing }) => `${who.slice(0, 6)} ${doing.join('+')}`).join(', ')}`.slice(0, 48) });
      log(`${at.toFixed(1)} ${story.scenes.join('+')} | ${people.map(({ who, act, at: spot, stage, doing, where, yaw }) => `${who}: ${act} @${spot} ${stage} [${doing}] ${where} ${yaw}`).join(' | ')}`);
    }
    const sheet = join(out, `${name}.png`);
    await contactSheet(pictures, { out: sheet, size, columns: Number(asked.get('cols') ?? 4) });
    log(sheet);
    expect(pictures.length > 0, `there is something to see of ${name}`);
  };

  await gan('send', { title: false });
  if (tape === null) {
    const show = asked.get('show') ?? 'morning';
    await gan('step', STEP, 45);
    await strip(show, [...SHOWS[show]]);
    return;
  }
  const scenes = (asked.get('scenes') ?? asked.get('scene') ?? '').split('|').filter((one) => one !== '');
  if (scenes.length === 0) await strip(tape, []);
  for (const scene of scenes) {
    await gan('send', { scene, nth: Number(asked.get('nth') ?? 0) });
    while ((await gan('waiting')).length > 0) await gan('step', STEP, 1);
    await strip(`${tape}-${scene.replace(/\W+/g, '-')}`, []);
  }
  const { missed } = await state();
  for (const one of missed) log(`gave up waiting for ${one}`);
};
