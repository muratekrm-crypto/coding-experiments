/**
 * Listens to a whole day with one pair of ears, and writes down every event and what sounded:
 *
 *   node tools/ears.mjs                               day 2 of the slice, played by the average bot
 *   node tools/ears.mjs --preset week2 --who expert   a fuller shop
 *   node tools/ears.mjs --preset day1 --minutes 3     only the beginning
 *
 * The log goes to .shots/ears/<preset>.txt. It ends with 1 if
 *   - something the player does makes no sound, or an event has neither a sound nor a reason to be silent,
 *   - a take is heard twice in a row,
 *   - something sounds and nobody is there who could have done it,
 *   - what is said to be heard instead of an event is not heard,
 *   - the page does not live through the same day as Node: tools/day.mjs finds the tick.
 * The table shows for all others how much of what they do near us is heard. It cannot judge whether that is beautiful.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { isHeard, judgeDay, listenTo, writeDay } from './lib/ears.mjs';
import { ROOT } from './lib/paths.mjs';
import { importGame } from './lib/sim.mjs';
import { visit } from './lib/visit.mjs';

const text = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({ options: { who: text('average'), preset: text('slice'), seed: text('3'), days: text('1'), minutes: text('0') } });

const { film, maps, sounds } = await importGame('tools/bots/film.ts', 'src/audio/maps.ts', 'src/audio/table.ts');
const movie = film({ who: values.who, preset: values.preset, days: Number(values.days), seed: Number(values.seed) });
const problems = [...movie.problems];
const until = Number(values.minutes) > 0 ? Math.min(movie.end.tick, movie.start + Number(values.minutes) * 600) : movie.end.tick;

let day = null;
await visit({ query: { test: 1, preset: values.preset, seed: values.seed, blind: 1 } }, problems, async (page) => {
  day = await listenTo(page, movie, until);
});
if (day) {
  const { rows, answers, unheard, apart } = day;
  problems.push(...answers.slice(0, 5).map((line) => `The page does not answer like Node: ${line}`));
  if (apart) problems.push(`The page and Node live through different days: ${apart}`);
  const folder = join(ROOT, '.shots/ears');
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `${values.preset}.txt`);
  writeFileSync(file, writeDay(rows));

  const reasons = Object.assign({}, ...maps.map(({ silent }) => silent ?? {}));
  const { silent, nobody, twice, table, broken } = judgeDay(rows, { reasons, takesOf: (id) => sounds[id]?.at.length ?? 0 });
  const list = (map, say) => problems.push(...[...map].map(([key, ticks]) => `${say(key)}: ${ticks.length} times, first at tick ${ticks[0]}`));
  problems.push(...unheard.map((event) => `Nobody has thought of a sound for ${event}, nor of a reason for silence`));
  list(silent, (type) => `We do this and hear nothing: ${type}`);
  list(nobody, (what) => `Nobody is there who could have done it: ${what}`);
  list(broken, (type) => `${type} is silent because something else is heard, and that is not`);
  if (twice.length > 0) problems.push(`The same take twice in a row, ${twice.length} times: ${twice.slice(0, 4).join('; ')}`);

  const entries = rows.flatMap((row) => row.sounds);
  const heard = entries.filter(isHeard);
  console.log(`${rows.length} ticks, ${rows.reduce((sum, { events }) => sum + events.length, 0)} events, ${heard.length} sounds of ${new Set(heard.map(({ id }) => id)).size} kinds; at most ${Math.max(...rows.map(({ inside }) => inside))} people inside`);
  console.log(`\n${'event'.padEnd(24)}${'times'.padStart(6)}${'heard'.padStart(7)}${'near us'.padStart(9)}${'heard'.padStart(7)}`);
  for (const [type, { count, heard: some, near, nearHeard, reason }] of [...table].toSorted(([a], [b]) => a.localeCompare(b))) {
    console.log(`${type.padEnd(24)}${String(count).padStart(6)}${(reason ? '–' : String(some)).padStart(7)}${String(near).padStart(9)}${(reason ? '–' : String(nearHeard)).padStart(7)}${reason ? `  ${reason}` : ''}`);
  }
  const counts = new Map();
  for (const { id } of heard) counts.set(id, (counts.get(id) ?? 0) + 1);
  console.log(`\nheard: ${[...counts].toSorted(([, a], [, b]) => b - a).map(([id, count]) => `${id} ${count}`).join(', ')}`);
  console.log(`\n${relative(process.cwd(), file)}`);
}
console.log(problems.length === 0 ? 'No problems.' : `\n${problems.length} problems:\n${problems.map((line) => `- ${line}`).join('\n')}`);
process.exitCode = problems.length > 0 ? 1 : 0;
