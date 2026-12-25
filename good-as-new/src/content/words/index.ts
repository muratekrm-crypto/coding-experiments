/**
 * What people say, in words. The rules say that somebody turns up with a noise (`line.said`), and
 * here it becomes "Until the baker's." The lines are data, one file for each voice, and whoever has
 * none of their own yet borrows from the street. How to add some: docs/words.md.
 */
import type { LineId, Said } from '../../sim/people/lines.ts';
import type { PersonId } from '../../sim/people/types.ts';
import { bride } from './bride.ts';
import { common } from './common.ts';
import type { Loose } from './fill.ts';
import { fikret } from './fikret.ts';
import { hayri } from './hayri.ts';
import { hash } from './hash.ts';
import { others } from './others.ts';
import { fitting, pick, worn } from './pick.ts';
import type { Choice, Fitting } from './pick.ts';
import { sabri, seref } from './street.ts';
import type { About, Group, LampAt, Mood, Spoken, Stock, Told } from './types.ts';
import { visitOf } from './wit.ts';

export { aboutOf } from './about.ts';
export { noise } from './noise.ts';
export { NOTICED, noticed } from './noticed.ts';
export type { Noticed } from './noticed.ts';
export { page } from './notes.ts';
export { called, NAMELESS } from './called.ts';
export { fits, nextScene, SCENES, scene, spent } from './scenes.ts';
export type { Scene, SceneId } from './scenes.ts';
export * as you from './you.ts';
export type { About, Mood, Spoken, Told, Weather } from './types.ts';

/** Who has a voice of their own, for everything they can say or for a few lines so far. */
export const VOICES: Readonly<Record<PersonId, Stock>> = { hayri, fikret, sabri, seref, bride, ...others };

export const linesOf = (stock: Stock | undefined, line: LineId): readonly (string | Group<LineId>)[] =>
  (stock?.[line] ?? []) as readonly (string | Group<LineId>)[];

/** What a condition may ask for that is neither in the facts nor in `About`: it is in what was said before. */
export interface Before {
  moved?: boolean;
  far?: boolean;
  event?: boolean;
  gap?: boolean;
  taught?: boolean;
  first?: boolean;
  lamp?: LampAt;
}

/** A line's facts and everything else a condition may ask for, side by side. */
export function known({ who, facts }: Pick<Said, 'who' | 'facts'>, about: About, { moved = true, far = false, event = false, gap = false, taught = true, first = false, lamp }: Before = {}): Loose {
  const loose = facts as Loose;
  return {
    weather: about.weather, siftah: about.siftah, back: about.back, moved, far, event, gap, taught, first, lamp, lastSay: about.last?.say, lastTea: about.last?.tea, lastSettled: about.last?.settled, lastFeast: about.last?.feast,
    feast: about.around.feast,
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

/** So many shakes in a row somebody who doesn't move says nothing at all. After that something happens, or they speak. */
const SILENT = 1;
/** And so many never, whatever they have left to say. */
const DUMB = 2;
/** Whoever hasn't got as many numbers in them as others. After that it is up to the hand. */
const NUMBERS: Readonly<Record<PersonId, number>> = { hayri: 2 };
const MANY = 4;
/** One number is an offer and two are a haggle, but with the third something has to happen. */
const PLAIN = 2;
/** From here on a price is far from the last number they said themselves, and they have to give in out loud. */
const FAR = 1.2;
/** And from here on nobody would know whether eighty-five is all of it. */
const GAP = 3;

const offers = (who: PersonId): string => `${who}~offer`;
const begun = (who: PersonId): string => `${who}~telling`;

/** Where there is nothing new to say about it, nobody says it again. They stand there, or keep it to themselves. */
const UNSAID: readonly LineId[] = ['arrive.watches', 'watch.stays', 'telling.notes', 'gossip.tells'];

/** One visit in three he doesn't mention the lamp at all, and otherwise not always in the same place. You see it anyway when you turn the key. */
export const lampAt = (about: About): LampAt =>
  (['never', 'never', 'first', 'last', 'after', 'after'] as const)[hash(`lamp ${about.seed} ${visitOf(about)}`) % 6]!;

/** A different person every time, and each of them once. You would notice if they all came in with the same words. */
const ONCE: readonly LineId[] = ['arrive.first', 'arrive.again', 'arrive.watches', 'arrive.heard', 'arrive.across', 'telling.wants', 'thanks.says', 'thanks.through', 'own.hears', 'hand.new', 'hand.old_part', 'old_part.right', 'old_part.gone', 'comeback.thanked', 'comeback.part_not_changed', 'comeback.part_not_needed', 'comeback.wants'];

const keepsQuiet = (mood: Mood = 'plain'): Spoken => ({ bubbles: [], mood });

/**
 * The words for one `line.said`. Writes into `told` which ones it was, so that the next time it is
 * something else; with the same `told` it is always the same. No bubbles means that they keep quiet.
 */
export function words(said: Said, about: About, told: Told): Spoken {
  if (said.line === 'shake.offers') return offer(said, about, told);
  const known = before(said, about, told);
  if (known.lamp === 'never') return keepsQuiet();
  const found = choices(said, about, known);
  if (UNSAID.includes(said.line) && worn(choiceOf(said, found.from), found.all, about, told)) return keepsQuiet(found.all[0]!.mood);
  const spoken = say(said, found, about, told);
  if (said.line.startsWith('telling.')) told[begun(said.who)] = [visitOf(about)];
  return spokenBy(spoken);
}

function before(said: Said, about: About, told: Told): Before {
  if (said.line.startsWith('telling.')) {
    const first = told[begun(said.who)]?.[0] !== visitOf(about);
    return said.line === 'telling.also' && said.facts.what === 'lamp' && !about.back ? { first, lamp: lampAt(about) } : { first };
  }
  if (said.line === 'hand.pays') return { taught: told[`${said.who}#custom`] !== undefined };
  if (said.line !== 'shake.deal' || said.facts.whose !== 'yours') return {};
  const [visit, number] = told[offers(said.who)] ?? [];
  return { far: visit === visitOf(about) && said.facts.price >= FAR * number! };
}

const spokenBy = ({ bubbles, mood, seen }: Fitting): Spoken => ({ bubbles, mood, ...(seen === undefined ? {} : { seen }) });

function say(said: Said, { from, all }: ReturnType<typeof choices>, about: About, told: Told): Fitting {
  if (all.length === 0) throw new Error(`Nobody has words for ${said.line} ${JSON.stringify(said.facts)}`);
  return pick(choiceOf(said, from), all, about, told);
}

/** Two people may use the same phrase. One person shouldn't twice. */
const choiceOf = ({ who, line, facts }: Said, from: string): Choice =>
  ({ who, line, key: `${from === 'anybody' && ONCE.includes(line) ? 'anybody' : who}/${line}${from === 'anybody' ? '*' : ''}`, facts: facts as Loose });

/**
 * Two numbers, and from the third one on only if something happens with it, and not every time. Whoever
 * stays where they are, or has no more numbers in them, keeps quiet, and the next time does something or
 * says something else: you have named two numbers by then, and a third into the air is a bore.
 */
function offer(said: Extract<Said, { line: 'shake.offers' }>, about: About, told: Told): Spoken {
  const { who, facts: { count, yours, theirs } } = said;
  const key = offers(who);
  const visit = visitOf(about);
  const [, number, quiet = 0, named = 0] = count === 1 ? [] : told[key] ?? [];
  const moved = named === 0 || (number !== theirs && named < (NUMBERS[who] ?? MANY));
  const event = moved && named >= PLAIN;
  const found = choices(said, about, { moved, event, gap: moved && yours > GAP * theirs });
  const nothing = worn(choiceOf(said, found.from), found.all, about, told);
  const waits = event ? quiet === 0 && hash(`${about.seed} ${visit} ${count}`) % 2 === 0 : !moved && quiet < SILENT;
  if (waits || (nothing && (event || !moved) && quiet < DUMB)) {
    told[key] = [visit, number!, quiet + 1, named];
    return keepsQuiet(found.all[0]!.mood);
  }
  const spoken = say(said, found, about, told);
  told[key] = moved ? [visit, theirs, 0, named + 1] : [visit, number!, 0, named];
  return spokenBy(spoken);
}

/**
 * What somebody says when they come in, in the order in which it comes to them. Give it every line that
 * `job.open` has raised. The lamp isn't always an afterthought, and Hayri Bey's notes stay in his pocket
 * now and then, and always when he has come back: by then you know what is in them.
 */
export function arrange(events: readonly Said[], about: About): Said[] {
  const [{ who } = { who: '' }] = events;
  const roll = hash(`notes ${about.seed} ${visitOf(about)}`);
  const all = events.filter(({ line }) => line !== 'telling.notes' || (!about.back && roll % 3 > 0));
  const lamp = all.findIndex((one) => one.line === 'telling.also' && one.facts.what === 'lamp');
  const at = lampAt(about);
  if (lamp < 0 || about.back || VOICES[who]?.['telling.also'] === undefined || (at !== 'first' && at !== 'last')) return all;
  const [one] = all.splice(lamp, 1);
  all.splice(at === 'last' ? all.length : all.findIndex(({ line }) => line.startsWith('telling.')), 0, one!);
  return all;
}
