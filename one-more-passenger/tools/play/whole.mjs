// The whole evening in the real game: from a new save, through every act, the last passenger and the credits, to the last picture. A bot of `tools/bots`
// plays by the handles of the player (hand, cord, wall, map); the last passenger and whatever comes after that are done with the key, like anybody would.
// No jumps: a leg goes on from the save that the one before it has left, put into the drawer of the browser and loaded with the page.
// BOT, SEED, SPEED (8), FILE where the evening is kept (.cache/whole.json; an evening that is over begins anew), MINUTES on the wall for this leg (none: to the end).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ROOT } from '../shot.mjs';
import { bring } from './bots.mjs';
import { expect, reload, sameBus } from './lib.mjs';

const MARKS = [12, 21, 34, 50, 67, 82, 100, 200, 500, 1000, 2000, 5000, 9500, 15500, 25000, 33000, 47000, 50000, 100000, 200000, 400000, 600000, 800000, 999999, 1000000];
const ACTS = { stop: 'I', dough: 'II', inside: 'III', city: 'IV' };

export default async (page, h) => {
  const { SEED = '1', BOT = 'average', SPEED = '8', MINUTES } = process.env;
  const file = resolve(process.env.FILE ?? join(ROOT, '.cache/whole.json'));
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const book = old && !old.over && old.bot === BOT && old.seed === SEED ? old : { bot: BOT, seed: SEED, over: false, legs: 0, save: null, acts: {}, marks: {}, log: [] };
  const until = MINUTES ? performance.now() + Number(MINUTES) * 60000 : Infinity;
  const say = (text) => (book.log.push(text), console.log(text));
  const shot = (name) => h.shot(`t66/whole/${name}.jpg`);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e5) / 10;
  };
  const clock = (seconds) => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  book.legs++;
  if (book.save) {
    // The page writes its own save as it goes away: this one has to be there after that.
    await page.addInitScript(([key, text]) => {
      if (window.sessionStorage.getItem('leg')) return;
      window.sessionStorage.setItem('leg', '1');
      window.localStorage.setItem(key, text);
    }, ['omp.save', book.save]);
    await reload(page, h);
  }
  let s = await h.state();
  say(`-- leg ${book.legs}: ${s.game.best} aboard at the most, ${clock(s.game.time)} played`);
  if (!book.save) expect(s.game.trips === 0 && s.game.perfect + s.game.good + s.game.dull === 0 && s.game.time < 1, `a new game: ${s.game.best}`);
  await h.mouse.click(1880, 420); // The first gesture: sound.
  await bring(h, BOT, Number(SEED) + book.legs);
  await h.eval((x) => window.__omp.speed(x), Number(SPEED));
  const frame = 1000 / 60 * Number(SPEED);
  const dt = frame / Math.ceil(frame / 50);
  const keep = async () => {
    book.save = await h.do('save');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(book));
  };

  let [act, part, emptied, deeds, still, look] = [s.game.act, null, null, '', s.game.time, s.game.time];
  let pressed = 0;
  while (performance.now() < until) {
    await h.eval(([frames, dt]) => {
      for (let i = 0; i < frames; i++) window.__omp.step(dt, dt, i % 80 === 0);
    }, [160, dt]);
    s = await h.state();
    const { time, best } = s.game;
    if (s.game.act !== act) {
      book.acts[s.game.act] = time;
      say(`${clock(time)}  Act ${ACTS[act] ?? act} is over: ${best} aboard, ${s.game.trips} trips, ${s.game.bursts} bursts`);
      await shot(`act-${ACTS[s.game.act]}`);
      act = s.game.act;
      await keep();
    }
    for (const m of MARKS) if (best >= m && !book.marks[m]) {
      book.marks[m] = time;
      say(`${clock(time)}  ${m} aboard`);
      await shot(`at-${m}`);
    }
    const empty = s.city?.places?.filter((p) => p.state === 'empty').map((p) => p.id).join(' ') ?? '';
    if (empty !== emptied) {
      if (empty && emptied !== null) say(`${clock(time)}  empty: ${empty.split(' ').filter((id) => !emptied.split(' ').includes(id)).join(', ')} (${empty.split(' ').length} of 10), ${s.game.people} aboard`);
      emptied = empty;
      await keep();
    }
    const last = s.city?.last?.active ? s.city.last.part : null;
    if (last !== part) {
      if (last) {
        say(`${clock(time)}  the end: ${last}`);
        await shot(`end-${last}`);
      }
      part = last;
    }
    // One more: by the key, as it says there.
    if (last === 'queue' && s.city.last.active) {
      expect(++pressed < 40, 'the last passenger gets in');
      await h.key.down('Space');
      await h.step(900);
      await h.key.up('Space');
      await h.step(300);
    }
    if (last === 'last') {
      await h.step(4000);
      await shot('end');
      s = await h.state();
      expect(s.game.best === 1000000, `a million: ${s.game.best}`);
      book.over = true;
      await keep();
      say(`${clock(s.game.time)}  the last picture. ${s.game.trips} trips, ${s.game.bursts} bursts, ${s.game.perfect}/${s.game.good}/${s.game.dull}, ${Object.keys(s.album?.won ?? {}).length} stamps, ${book.legs} legs`);
      return;
    }
    if (!last && s.game.phase === 'board' && !s.dive.flying && act !== 'city') sameBus(s, `at ${best}, ${clock(time)}`, { soon: false });
    const now = JSON.stringify([s.game.trips, s.game.bursts, s.game.perfect, s.game.good, s.game.dull, s.game.people, last]);
    if (now !== deeds) [deeds, still] = [now, time];
    if (time - still > 90 && !last) {
      await shot('stuck');
      await keep();
      throw new Error(`Expected: something happens. ${clock(time)}, ${JSON.stringify({ game: s.game, hand: s.hand, city: s.city, pilot: s.pilot })}`);
    }
    if (time > look) {
      look = time + 600;
      const { things, textures, nodes } = await h.do('census');
      say(`${clock(time)}  best ${best}, ${s.game.trips} trips, ${s.game.bursts} bursts, ${s.game.money} coins; heap ${await heap()} MB, ${things} things, ${textures} textures, ${nodes} nodes; ${s.pilot.refused} of ${s.pilot.commands} refused`);
      expect(s.pilot.refused <= 5 + 0.03 * s.pilot.commands, `the view does what the hand wants: ${s.pilot.log.join(' | ')}`);
      await keep();
    }
  }
  await keep();
  say(`-- the leg ends at ${s.game.best} aboard, ${clock(s.game.time)} played. FILE=${file} goes on from here`);
  await keep();
};
