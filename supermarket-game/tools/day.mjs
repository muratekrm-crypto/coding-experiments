/**
 * Plays the first day in the page, from the cartons on the pavement to the next morning, and looks and listens:
 *
 *   node tools/day.mjs                              day 1, played by the average bot, with twelve pictures
 *   node tools/day.mjs --who expert --days 3 --seed 5
 *   node tools/day.mjs --preset week2 --blind       only what needs no picture
 *
 * The bot (tools/bots) plays in Node; the page gets the same commands at the same ticks through window.__sc.
 * One page without 3D lives through all of it: every command has to be accepted, both worlds have to be the same in the
 * end, every action must be heard, and a saved game has to go on like the one that was not saved. A second page with 3D
 * goes to each of the moments (unpack, stock, price, open, browse, cash, card, refill, close, order, sleep, delivery),
 * plays on from there and takes a picture. They go to .shots/day, and together to .shots/day.png.
 *
 * `--plant silent` or `--plant error` puts a mistake into the page, to see that this tool finds it.
 * Ends with 1 if anything was wrong. It cannot judge whether a picture is right: look at them.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { DIGITS, firstDifference, playFilm, replay, silentActions } from './lib/film.mjs';
import { ROOT } from './lib/paths.mjs';
import { joinPictures } from './lib/sheet.mjs';
import { importGame } from './lib/sim.mjs';
import { hideInterface } from './lib/views.mjs';
import { plant } from './lib/plant.mjs';
import { visit } from './lib/visit.mjs';

const text = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({ options: { who: text('average'), preset: text('day1'), days: text('1'), seed: text('3'), blind: { type: 'boolean', default: false }, plant: { type: 'string' } } });

const SIZE = { width: 640, height: 360 };
/** Ticks that are played after a moment before the picture is taken: hands move, goods fly, a sound begins. */
const AFTER = 6;
/** Share of the comparisons with Node that may fail: none on a quiet day, one in eight in a full shop. */
const CHANCE = 1 / 8;
const problems = [];
const begin = performance.now();
const seconds = () => `${((performance.now() - begin) / 1000).toFixed(0)} s`;

const { film, MOMENTS, maps } = await importGame('tools/bots/film.ts', 'src/audio/maps.ts');
const movie = film({ who: values.who, preset: values.preset, days: Number(values.days), seed: Number(values.seed) });
problems.push(...movie.problems);
const missing = MOMENTS.filter((name) => !movie.moments.some((moment) => moment.name === name));
for (const { day, customers, buyers, takings, minutes } of movie.days) {
  console.log(`day ${day}: ${customers} people, ${buyers} bought, ƒ${(takings / 100).toFixed(2)}, ${(minutes.morning + minutes.open + minutes.evening).toFixed(0)} minutes of play`);
}
if (missing.length > 0) console.log(`Did not happen: ${missing.join(', ')}`);

const query = { test: 1, preset: values.preset, seed: values.seed };
const parts = [live()];
if (!values.blind) parts.push(look());
for (const result of await Promise.allSettled(parts)) if (result.status === 'rejected') problems.push(String(result.reason?.stack ?? result.reason));

/** Everything, without a picture. */
async function live() {
  await visit({ query: { ...query, blind: 1 }, prepare: values.plant && ((page) => plant(page, values.plant)) }, problems, async (page) => {
    const { refused, actions, played, unheard, apart: early, parts: compared } = await playFilm(page, movie, { end: movie.end.tick });
    problems.push(...refused.slice(0, 5).map((line) => `Refused in the page, not in Node: ${line}`));
    const reasons = maps.flatMap((map) => Object.keys(map.silent ?? {}));
    problems.push(...silentActions(actions, played, reasons));
    problems.push(...unheard.map((event) => `Nobody has thought of a sound for ${event}, nor of a reason for silence`));

    const saved = await page.evaluate(() => window.__sc.save());
    const last = firstDifference(JSON.parse(saved), JSON.parse(movie.end.state), DIGITS);
    const apart = [...early, ...(last ? [last] : [])];
    // In a crowd the last digit can now and then decide within two minutes who goes first. A mistake does it more often.
    if (apart.length > compared * CHANCE) problems.push(`The page and Node have lived through different days: ${apart[0]}`);
    else if (apart.length > 0) console.log(`Once people went another way in the page than in Node, as may happen in a crowd: ${apart[0]}`);
    // Once more from here: first simply on, then from the saved shop.
    const later = await page.evaluate(async ([json, ticks]) => {
      const api = window.__sc;
      const goOn = async () => {
        api.do({ type: 'shop.open' });
        await api.advance(ticks / 10, { fps: 0 });
        return api.save();
      };
      const unsaved = await goOn();
      api.load(json);
      const loaded = api.save();
      return { unsaved, loaded, after: await goOn() };
    }, [saved, movie.later.ticks]);
    const lost = firstDifference(JSON.parse(later.loaded), JSON.parse(saved)) ?? firstDifference(JSON.parse(later.after), JSON.parse(later.unsaved));
    if (lost) problems.push(`A saved shop does not go on like the one that was not saved: ${lost}`);
    const drift = firstDifference(JSON.parse(later.unsaved), JSON.parse(movie.later.state), DIGITS);
    if (drift && !lost && !last) problems.push(`The page and Node go different ways the next morning: ${drift}`);
    console.log(`Played, saved and loaded: ${movie.commands.length} commands, ${Object.keys(actions).length} kinds of actions, ${played.length} causes of sounds (${seconds()})`);
  });
}

/** The moments, with a picture of each. */
async function look() {
  const folder = join(ROOT, '.shots/day');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  await visit({ query, ...SIZE }, problems, async (page) => {
    const pictures = [];
    await hideInterface(page, false);
    for (const [i, { name, day, hour, at, tick, state }] of movie.moments.entries()) {
      await page.evaluate((json) => window.__sc.load(json), state);
      await page.evaluate(() => window.__sc.settled());
      await replay(page, movie.commands.slice(at, at + 400), { until: tick + AFTER, fps: 10 });
      const image = await page.screenshot();
      const label = `${name}, day ${day}, ${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
      pictures.push({ image, label });
      writeFileSync(join(folder, `${String(i + 1).padStart(2, '0')}-${name}.png`), image);
    }
    const sheet = join(ROOT, '.shots/day.png');
    writeFileSync(sheet, await joinPictures(page.context(), pictures, SIZE));
    console.log(`${relative(process.cwd(), sheet)}: ${pictures.length} pictures (${seconds()})`);
  });
}

const all = [...new Set(problems)];
console.log(all.length === 0 ? 'No problems.' : `\n${all.length} problem${all.length > 1 ? 's' : ''}:\n${all.map((line) => `- ${line}`).join('\n')}`);
process.exitCode = all.length > 0 ? 1 : 0;
