/**
 * Strips of what happens in the shop, seen from where one stands.
 *
 *   node tools/play.mjs bench/cast.play.mjs                              the first minute
 *   … --query "show=morning&every=4&from=10&to=120&cols=6"               seconds between two pictures, from and to
 *   … --out <folder>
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

export default async ({ options: { query, size, scale }, gan, shot, state, log, expect }) => {
  const asked = new URLSearchParams(query);
  const show = asked.get('show') ?? 'morning';
  const [every, from, to] = [['every', 4], ['from', 4], ['to', 76]].map(([name, usual]) => Number(asked.get(name) ?? usual));
  const does = [...SHOWS[show]];
  await gan('send', { title: false });
  await gan('step', 1 / 30, 45);
  const pictures = [];
  const out = 'shots/cast';
  let t = 0;
  const live = async (until) => {
    for (; t < until - 1e-6; t += 1 / 30) {
      while (does.length > 0 && does[0][0] <= t) await gan('send', does.shift()[1]);
      await gan('step', 1 / 30, 1);
    }
  };
  for (let at = from; at <= to; at += every) {
    await live(at);
    const name = `${show}-${String(Math.round(at * 10)).padStart(4, '0')}`;
    await shot(name);
    const file = join(out, `${name}.png`);
    const { people, story } = await state();
    pictures.push({ file, label: `${at.toFixed(1)} ${people.filter(({ act }) => act !== null).map(({ who, act, stage, doing }) => `${act}${stage === 'rests' ? '' : `/${stage}`} ${doing.join('+')}`).join(', ')}` });
    log(`${at.toFixed(1)} ${story.scenes.join('+')} | ${people.map(({ who, act, at: spot, stage, doing, where, yaw }) => `${who}: ${act} @${spot} ${stage} [${doing}] ${where} ${yaw}`).join(' | ')}`);
  }
  const sheet = join(out, `${show}.png`);
  await contactSheet(pictures, { out: sheet, size: size.split('x').map(Number), columns: Number(asked.get('cols') ?? 4) });
  log(sheet);
  expect(pictures.length > 0, 'there is something to see');
};
