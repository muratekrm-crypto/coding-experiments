/**
 * What people say, in words. The rules say that somebody turns up with a noise (`line.said`), and
 * here it becomes "Until the baker's." The lines are data, one file for each voice, and whoever has
 * none of their own yet borrows from the street. How to add some: docs/words.md.
 */
import type { LineId, Said } from '../../sim/people/lines.ts';
import type { PersonId } from '../../sim/people/types.ts';
import { common } from './common.ts';
import type { Loose } from './fill.ts';
import { fikret } from './fikret.ts';
import { hayri } from './hayri.ts';
import { fitting, hash, pick, resting } from './pick.ts';
import type { Fitting } from './pick.ts';
import { sabri, seref } from './street.ts';
import type { About, Group, Spoken, Stock, Told } from './types.ts';
import { visitOf } from './wit.ts';

export { aboutOf } from './about.ts';
export { noise } from './noise.ts';
export { called } from './called.ts';
export { nextScene, SCENES, scene, spent } from './scenes.ts';
export type { Scene, SceneId } from './scenes.ts';
export * as you from './you.ts';
export type { About, Mood, Spoken, Told, Weather } from './types.ts';

/** Who has a voice of their own. */
export const VOICES: Readonly<Record<PersonId, Stock>> = { hayri, fikret, sabri, seref };

export const linesOf = (stock: Stock | undefined, line: LineId): readonly (string | Group<LineId>)[] =>
  (stock?.[line] ?? []) as readonly (string | Group<LineId>)[];

/** What a condition may ask for that is neither in the facts nor in `About`: it is in what was said before. */
export interface Before {
  moved?: boolean;
  far?: boolean;
  first?: boolean;
}

/** A line's facts and everything else a condition may ask for, side by side. */
export function known({ who, facts }: Pick<Said, 'who' | 'facts'>, about: About, { moved = true, far = false, first = false }: Before = {}): Loose {
  const loose = facts as Loose;
  return {
    weather: about.weather, siftah: about.siftah, back: about.back, moved, far, first, lastSay: about.last?.say, lastTea: about.last?.tea, lastSettled: about.last?.settled,
    own: loose['whom'] === who, ...loose['impression'] as object | undefined, ...loose,
  };
}

/** Everything that would fit, and whose stock it is from. */
export function choices(said: Said, about: About, before: Before = {}): { from: PersonId | 'anybody'; all: Fitting[] } {
  const facts = known(said, about, before);
  const own = fitting(linesOf(VOICES[said.who], said.line), facts, about, said.who);
  return own.length > 0 ? { from: said.who, all: own }
    : { from: 'anybody', all: fitting(linesOf(common, said.line), facts, about, said.who) };
}

/** So many shakes in a row somebody who doesn't move says nothing at all. */
const SILENT = 2;
/** And so many never, whatever they have left to say. */
const DUMB = 3;
/** Whoever hasn't got more numbers than this in them. After that it is up to the hand. */
const NUMBERS: Readonly<Record<PersonId, number>> = { hayri: 2 };
/** From here on a price is far from the last number they said themselves, and they have to give in out loud. */
const FAR = 1.2;

const offers = (who: PersonId): string => `${who}~offer`;
const begun = (who: PersonId): string => `${who}~telling`;

/**
 * The words for one `line.said`. Writes into `told` which ones it was, so that the next time it is
 * something else; with the same `told` it is always the same. No bubbles means that they keep quiet.
 */
export function words(said: Said, about: About, told: Told): Spoken {
  if (said.line === 'shake.offers') return offer(said, about, told);
  const spoken = say(said, choices(said, about, before(said, about, told)), about, told);
  if (said.line.startsWith('telling.')) told[begun(said.who)] = [visitOf(about)];
  return spokenBy(spoken);
}

function before(said: Said, about: About, told: Told): Before {
  if (said.line.startsWith('telling.')) return { first: told[begun(said.who)]?.[0] !== visitOf(about) };
  if (said.line !== 'shake.deal' || said.facts.whose === 'middle') return {};
  const [visit, number] = told[offers(said.who)] ?? [];
  return { far: visit === visitOf(about) && said.facts.price >= FAR * number! };
}

const spokenBy = ({ bubbles, mood, seen }: Fitting): Spoken => ({ bubbles, mood, ...(seen === undefined ? {} : { seen }) });

function say(said: Said, { from, all }: ReturnType<typeof choices>, about: About, told: Told, short = false): Fitting {
  if (all.length === 0) throw new Error(`Nobody has words for ${said.line} ${JSON.stringify(said.facts)}`);
  return pick({ who: said.who, line: said.line, key: keyOf(said, from), facts: said.facts as Loose, short }, all, about, told);
}

/** Two people may use the same phrase. One person shouldn't twice. */
const keyOf = ({ who, line }: Said, from: string): string => `${who}/${line}${from === 'anybody' ? '*' : ''}`;

/**
 * A number, and from the third one on with something round it only every other time. Whoever stays where
 * they are, or has no more numbers in them, mostly keeps quiet, and now and then says something else.
 */
function offer(said: Extract<Said, { line: 'shake.offers' }>, about: About, told: Told): Spoken {
  const { who, facts: { count, theirs } } = said;
  const key = offers(who);
  const [, number, quiet = 0, talked = 0, named = 0] = count === 1 ? [] : told[key] ?? [];
  const moved = named === 0 || (number !== theirs && named < (NUMBERS[who] ?? Infinity));
  const found = choices(said, about, { moved });
  const visit = visitOf(about);
  if (!moved && (quiet < SILENT || (quiet < DUMB && found.all.every((one) => resting(keyOf(said, found.from), one, about, told))))) {
    told[key] = [visit, number!, quiet + 1, talked, named];
    return { bubbles: [], mood: found.all[0]!.mood };
  }
  const spoken = say(said, found, about, told, moved && named > 1 && talked === 1);
  told[key] = moved ? [visit, theirs, 0, Number(spoken.tags.includes('once')), named + 1] : [visit, number!, 0, talked, named];
  return spokenBy(spoken);
}

/**
 * What somebody says when they come in, in the order in which it comes to them. Give it every line that
 * `job.open` has raised. Hayri Bey has thought about it all the way here, but not always the same way
 * round, and now and then the notes stay in his pocket.
 */
export function arrange(events: readonly Said[], about: About): Said[] {
  const noise = events.findIndex(({ line }) => line === 'telling.noise');
  if (noise < 0 || events[noise]!.who !== 'hayri' || about.back) return [...events];
  const roll = hash(`${about.day} ${visitOf(about)}`);
  const all = roll % 3 === 0 ? events.filter(({ line }) => line !== 'telling.notes') : [...events];
  const lamp = all.findIndex((one) => one.line === 'telling.also' && one.facts.what === 'lamp');
  if (lamp < 0 || roll % 2 === 0) return all;
  const [first] = all.splice(lamp, 1);
  all.splice(noise, 0, first!);
  return all;
}
