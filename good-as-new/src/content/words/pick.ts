/** Which of many ways to say something: one that fits, that hasn't been heard lately, and that knows the most. */
import type { LineId } from '../../sim/people/lines.ts';
import type { PersonId } from '../../sim/people/types.ts';
import { fill } from './fill.ts';
import type { Loose } from './fill.ts';
import { hash } from './hash.ts';
import { GRANTED, MOTIFS, TURNS } from './types.ts';
import type { About, Group, Mood, Tag, Told } from './types.ts';
import { answered, appear, beat, enter, filledIn, room, tooLong, visitOf } from './wit.ts';

type Lines = readonly (string | Group<LineId>)[];

/** How many days something that is good `once` isn't said again. */
export const RESTS = 21;
/** So many visits, this one included, nobody says the same thing again, if they have anything else. */
const VISITS = 8;
/** So many days nobody uses a phrase that anybody else has used, if they have no voice of their own. */
export const STREET = 3;
/** Days before somebody comes back to a thing, where a night isn't enough. */
const APART: { readonly [tag in Tag]?: number } = { notebook: 6, custom: Infinity };

export interface Way {
  /** Its place in the stock, which is what `told` remembers. */
  id: number;
  say: string;
  tags: readonly Tag[];
  mood: Mood;
  seen: string | undefined;
  if: Loose;
}

/** A line, what one sees with it, and what is noted at its end. */
export function untag(text: string): { say: string; seen?: string; tags: Tag[] } {
  const [all, ...tags] = text.split(' #') as [string, ...Tag[]];
  const [, seen, say] = /^\(([^)]+)\) ?(.*)$/.exec(all) ?? [];
  return seen === undefined ? { say: all, tags } : { say: say!, seen, tags };
}

/** The stock of one line, one thing to say at a time. */
export function ways(lines: Lines): Way[] {
  const flat = lines.flatMap((one) => (typeof one === 'string' ? [{ seen: undefined, ...untag(one), mood: 'plain' as Mood, if: {} }]
    : one.say.map((say) => ({ seen: one.seen, ...untag(say), mood: one.mood ?? 'plain', if: (one.if ?? {}) as Loose }))));
  return flat.map((one, id) => ({ id, ...one }));
}

/** What a condition asks for: a value, one of several, a number between two, or anything at all. */
export function meets(value: unknown, wanted: unknown): boolean {
  if (wanted === 'known') return value !== null && value !== undefined;
  if (Array.isArray(wanted)) return wanted.includes(value);
  if (typeof wanted === 'object' && wanted !== null) {
    const { min = -Infinity, max = Infinity } = wanted as { min?: number; max?: number };
    return typeof value === 'number' && value >= min && value <= max;
  }
  return value === wanted;
}

export interface Fitting extends Way {
  bubbles: string[];
}

/** What "for days" begins with. */
const LONG = 4;
/** So warm that nobody would say "even in this weather" any more. */
const COOL = 15;
const GRANTS: Readonly<Record<(typeof GRANTED)[number], (about: About) => boolean>> = {
  drove: ({ drove }) => drove, long: ({ since }) => since >= LONG, cool: ({ around }) => around.degrees <= COOL, sunny: ({ weather }) => weather === 'sun', tray: ({ around }) => around.tea,
};
const isGranted = ({ tags }: Way, about: About): boolean => GRANTED.every((tag) => !tags.includes(tag) || GRANTS[tag](about));

/** Everything that could be said right now. */
export function fitting(lines: Lines, facts: Loose, about: About, who: PersonId): Fitting[] {
  let all = ways(lines).flatMap((way) => {
    if (!Object.entries(way.if).every(([key, wanted]) => meets(facts[key], wanted)) || !isGranted(way, about)) return [];
    const filled = fill(way.say, facts, about, who);
    const seen = way.seen === undefined ? undefined : fill(way.seen, facts, about, who);
    return filled === null || seen === null ? [] : [{ ...way, seen, bubbles: filled === '' ? [] : filled.split(' | ') }];
  });
  // Whoever stands there with a car that does something doesn't say how well it runs, whoever has been told that you
  // don't know doesn't say thank you for nothing, and whoever pays less says why. Without words of their own for that they use everybody's.
  for (const [key, value] of [['ails', true], ['found', false], ['less', true]] as const) {
    if (facts[key] === value) all = all.filter((way) => way.if[key] === value);
  }
  // Whoever has come back, won't move, gives in or begins with it only says what is written for that. And the first money of the day always falls.
  // What goes out at the kerb hasn't left anybody on the road, and nobody gets married twice.
  for (const [key, value] of [['feast', true], ['back', true], ['kerb', true], ['story', 'unfound'], ['moved', false], ['gap', true], ['far', true], ['event', true], ['first', true], ['lamp', 'last'], ['siftah', true], ['taught', false]] as const) {
    const special = facts[key] === value ? all.filter((way) => way.if[key] === value) : [];
    if (special.length > 0) all = special;
  }
  return all;
}

const saidKey = (key: string, id: number | string): string => `${key}#${id}`;
/** The visits somebody has said something in, the latest last. The night after one still belongs to it. */
const visitsKey = (who: PersonId): string => `${who}~visits`;
const latest = (who: PersonId, { visit }: About, told: Told): number => visit ?? told[visitsKey(who)]?.at(-1) ?? 0;

/** Notes when it was said, and in which visit. */
export function remember(who: PersonId, key: string, about: About, told: Told): void {
  const visit = latest(who, about, told);
  told[key] = [about.day, visit];
  told[visitsKey(who)] = [...(told[visitsKey(who)] ?? []).filter((one) => one !== visit), visit].slice(-VISITS);
}

/** Whether they have said it in one of their last visits. */
export function lately(who: PersonId, key: string, about: About, told: Told): boolean {
  const [, visit] = told[key] ?? [];
  if (visit === undefined) return false;
  const now = latest(who, about, told);
  // The visit that begins now pushes the oldest one out.
  return [...(told[visitsKey(who)] ?? []).filter((one) => one !== now), now].slice(-VISITS).includes(visit);
}

/** Whether this has been said, and it's too soon to say it again. */
function resting(who: PersonId, key: string, { id, tags }: Way, about: About, told: Told): boolean {
  if (tags.includes('runner')) return false;
  const [last] = told[saidKey(key, id)] ?? [];
  return lately(who, saidKey(key, id), about, told) || (tags.includes('once') && last !== undefined && about.day - last < RESTS);
}

const rationed = (tags: readonly Tag[]): Tag[] => tags.filter((tag) => ([...MOTIFS, ...TURNS] as readonly Tag[]).includes(tag));

/** Whether they have been on about this today, or in this visit, already. */
export const mentioned = (who: PersonId, tags: readonly Tag[], about: About, told: Told): boolean =>
  rationed(tags).some((tag) => {
    const [day, visit] = told[`${who}#${tag}`] ?? [];
    return day !== undefined && (about.day - day < (APART[tag] ?? 1) || visit === visitOf(about));
  });

/** Notes what they have mentioned, whether it was a joke, and how long a sentence it was. */
export function note(who: PersonId, { tags, bubbles }: Pick<Fitting, 'tags' | 'bubbles'>, about: About, told: Told): void {
  for (const tag of rationed(tags)) told[`${who}#${tag}`] = [about.day, visitOf(about)];
  if (bubbles.length > 0) enter(who, tags, bubbles, about, told);
  appear(who, tags, about, told);
}

export interface Choice {
  who: PersonId;
  line: LineId;
  /** Under which it is remembered. */
  key: string;
  facts: Loose;
}

/** What mustn't be, the most important first. */
const rules = ({ who, line, key }: Choice, about: About, told: Told): readonly ((one: Fitting) => boolean)[] => [
  ({ tags }) => !tags.includes('joke') || room(who, line, about, told),
  ({ tags }) => !tags.includes('beats') || beat(who, about, told),
  ({ tags }) => !mentioned(who, tags, about, told),
  ({ say }) => !filledIn(who, line, say, about, told),
  (one) => !resting(who, key, one, about, told),
];

/** Everybody's stock ends in a star, and under this name the street remembers what has been taken out of it. */
const ofStreet = ({ line, key }: Choice): string | null => (key.endsWith('*') ? `anybody/${line}*` : null);

/** Whether somebody else has said it in the last few days. */
const heardOf = (choice: Choice, { id }: Way, about: About, told: Told): boolean => {
  const street = ofStreet(choice);
  const last = street === null ? undefined : told[saidKey(street, id)]?.[0];
  return last !== undefined && about.day - last <= STREET;
};

/** Whether they'd have to say something again, or break another rule. Whoever may keep quiet does that instead. */
export const worn = (choice: Choice, all: readonly Fitting[], about: About, told: Told): boolean =>
  !all.some((one) => rules(choice, about, told).every((fits) => fits(one)));

/** Takes one and remembers it in `told`. */
export function pick(choice: Choice, all: readonly Fitting[], about: About, told: Told): Fitting {
  const { who, line, key, facts } = choice;
  const before = told[key] ?? [];
  const dice = `${about.seed} ${key} ${about.day} ${JSON.stringify(facts)}`;
  // Each rule gives way only where nothing else would be left to say.
  const last = [(one: Fitting) => !heardOf(choice, one, about, told), ({ bubbles }: Fitting) => !tooLong(who, bubbles, told)];
  const left = [...rules(choice, about, told), ...last].reduce<readonly Fitting[]>((some, fit) => {
    const better = some.filter(fit);
    return better.length > 0 ? better : some;
  }, all);
  const rank = ({ id, tags, if: only }: Fitting) => [
    id === before.at(-1) ? 1 : 0,
    before.indexOf(id),
    -Object.keys(only).length,
    Math.min(hash(`${dice} ${id}`), tags.includes('best') ? hash(`${dice} best ${id}`) : Infinity),
  ];
  const best = left.map((one) => ({ one, at: rank(one) })).reduce((a, b) => {
    const i = a.at.findIndex((x, n) => x !== b.at[n]);
    return i < 0 || a.at[i]! < b.at[i]! ? a : b;
  }).one;
  told[key] = [...before.filter((id) => id !== best.id), best.id];
  remember(who, saidKey(key, best.id), about, told);
  const street = ofStreet(choice);
  if (street !== null && street !== key) told[saidKey(street, best.id)] = [about.day];
  note(who, best, about, told);
  answered(who, line, best.say, about, told);
  return best;
}
