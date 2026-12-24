/**
 * One thing at a time in pictures 1/30 s apart, with what the bench noted down in each of them.
 *   node tools/play.mjs bench/hands-strips.play.mjs --query way=pull       a bolt comes out in one pull
 *   node tools/play.mjs bench/hands-strips.play.mjs --query way=turn       and in strokes
 *   …--query "way=pull&show=in"      a bolt goes back and is done up      (also with turn)
 *   …--query "way=pull&show=line"    a pull goes on over three more, out and in again, 1/15 s apart
 *   …--query "way=pull&show=part"    the alternator comes loose
 */
import { join } from 'node:path';
import { contactSheet } from '../tools/lib/sheet.mjs';

export const options = { page: 'bench/hands.html', size: '1280x720' };

/** Where `shot` puts them. */
const OUT = 'shots/hands-strips';

export default async ({ gan, state, step, press, release, moveTo, shot, page, log }) => {
  const { way } = await state();
  const show = new URL(page.url()).searchParams.get('show') ?? 'out';
  const name = `${way}-${show}`;
  const pictures = [];
  /** What the arms hide, in every picture. */
  const arms = [];
  let [n, from, recording] = [0, 0, false];
  /** Frames from one picture to the next. */
  const every = show === 'line' ? 4 : 2;
  const frame = async () => {
    n++;
    if (!recording || n % every !== 0) return;
    const file = `${name}-${String(pictures.length).padStart(3, '0')}`;
    await shot(file);
    arms.push((await state()).arms);
    pictures.push({ file: join(OUT, `${file}.png`), label: `${pictures.length}` });
  };
  const record = async () => {
    [recording, n, from] = [true, 0, (await state()).time];
  };
  const wait = async (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      await step(1 / 60);
      await frame();
    }
  };
  /** As an arm moves a mouse: slowly off, and slowly there. */
  let at = [640, 360];
  const go = async (place, seconds) => {
    const goal = Array.isArray(place) ? place : await gan('hit', place).then(({ x, y }) => [x, y]);
    const start = at;
    const frames = Math.max(1, Math.round(seconds * 60));
    for (let i = 1; i <= frames; i++) {
      const s = (i / frames) ** 2 * (3 - (2 * i) / frames);
      at = start.map((x, k) => x + (goal[k] - x) * s);
      await moveTo(at, 1 / 60);
      await frame();
    }
  };
  const down = async () => { await press(); await frame(); };
  const up = async () => { await release(); await frame(); };
  const round = async (id, a, b, seconds) => {
    const frames = Math.round(seconds * 60);
    for (let i = 1; i <= frames; i++) await go(`${id}@${a + ((b - a) * i) / frames}`, 0);
  };
  const bolt = 'housing_bolt_1';
  const [low, high] = (await state()).bolts[bolt].arc;
  const pullOut = async (id, metres = 0.15) => {
    await go(id, 0.35);
    await down();
    await go(`${id}+${metres}`, 0.5);
    // The one at the pivot is seized, and takes as long as it takes.
    for (let i = 0; i < 20 && (await state()).bolts[id].turn > 0.5; i++) await wait(0.1);
    await wait(0.2);
    await up();
    await wait(0.8);
  };

  await step(0.8);
  if (show === 'part') {
    await pullOut('alt_arm');
    await pullOut('alt_pivot');
    await go('alternator', 0.3);
    await wait(0.15);
    await down();
    await wait(0.25);
    await go([at[0] - 200, at[1]], 0.4);
    await up();
    await wait(0.3);
    await go('belt', 0.3);
    await wait(0.15);
    await down();
    await wait(0.25);
    await go([at[0] + 60, at[1] - 70], 0.35);
    await wait(0.1);
    await up();
    await wait(0.4);
    await pullOut('alt_arm');
    await pullOut('alt_pivot');
    await go('alternator', 0.3);
    await wait(0.15);
    await record();
    await down();
    await wait(0.15);
    for (const x of [70, -70, 70, -70]) await go([at[0] + x, at[1]], 0.14);
    await go('cloth', 0.5);
    await wait(0.1);
    await up();
    // Laid down, rolled over, let go.
    await wait(1.2);
  } else if (show === 'line') {
    await gan('send', { done: 50 });
    const four = ['radiator_bolt_2', 'shield_screw_1', bolt, 'alt_arm'];
    await go(four[0], 0.3);
    await record();
    for (const pull of ['+0.09', '-0.05']) {
      await go(four[0], 0.25);
      await down();
      await go(`${four[0]}${pull}`, 0.15);
      for (const id of four.slice(1)) await go(id, 0.16);
      await up();
      for (let i = 0; i < 60 && (await state()).busy; i++) await wait(0.1);
      await wait(0.2);
    }
  } else {
    if (show === 'in') {
      await go(bolt, 0.3);
      await down();
      if (way === 'pull') await go(`${bolt}+0.15`, 0.45);
      else await round(bolt, low + 5, low + 205, 1.1);
      await wait(0.6);
      await up();
      await wait(0.6);
      // Something else to do in between.
      await go('dish', 0.3);
    }
    await go(bolt, 0.3);
    await record();
    await down();
    if (way === 'turn') await (show === 'in' ? go(`${bolt}@${high - 10}`, 0.6).then(() => round(bolt, high - 10, high - 45, 0.6)) : round(bolt, low + 5, low + 205, 1.1));
    else if (show === 'in') {
      await wait(0.6);
      await go(`${bolt}-0.056`, 0.4);
    } else await go(`${bolt}+0.15`, 0.45);
    await wait(0.3);
    await up();
    await wait(0.55);
  }

  const { notes, sounds } = await state();
  const line = (list, called) => pictures.map((_, i) => list.filter(({ t }) => Math.floor(Math.round((t - from) * 60 - 0.5) / every) === i).map(called).filter((one, k, all) => all.indexOf(one) === k).join(' '));
  const [seen, heard] = [line(notes, ({ what }) => what), line(sounds, ({ event }) => event)];
  pictures.forEach((_, i) => { if (seen[i] !== '' || heard[i] !== '') log(`${String(i).padStart(3)}  ${seen[i].padEnd(28)} ${heard[i]}`); });
  const shares = arms.map(({ share }) => share * 100).sort((a, b) => a - b);
  const often = (hides) => `${Math.round((arms.filter(hides).length / arms.length) * 100)} %`;
  log(`hand and sleeve: ${(shares.reduce((a, b) => a + b, 0) / shares.length).toFixed(1)} % of the picture, at most ${shares.at(-1).toFixed(1)} %, over 15 % in ${often(({ share }) => share > 0.15)} of the pictures`);
  log(`in front of the tray in ${often(({ tray }) => tray > 0.25)}, the belt in ${often(({ belt }) => belt)}, another bolt in ${often(({ bolts }) => bolts.length > 0)}`);
  const sheet = join(OUT, `${name}.png`);
  await contactSheet(pictures, { out: sheet, size: [1280, 720], columns: 6 });
  log(sheet);
};
