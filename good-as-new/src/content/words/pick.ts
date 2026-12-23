/** Which of many ways to say something: one that fits, that hasn't been heard lately, and that knows the most. */
import type { LineId } from '../../sim/people/lines.ts';
import type { PersonId } from '../../sim/people/types.ts';
import { fill } from './fill.ts';
import type { Loose } from './fill.ts';
import { MOTIFS, TURNS } from './types.ts';
import type { About, Group, Mood, Tag, Told } from './types.ts';
import { enter, room, visitOf } from './wit.ts';

type Lines = readonly (string | Group<LineId>)[];

/** How many days something that is good `once` isn't said again. */
export const RESTS = 21;
/** Days before somebody comes back to a thing, where a night isn't enough. */
const APART: { readonly [tag in Tag]?: number } = { notebook: 6 };

export interface Way {
  /** Its place in the stock, which is what `told` remembers. */
  id: number;
  say: string;
  tags: readonly Tag[];
  mood: Mood;
  seen: string | undefined;
  if: Loose;
}

/** A line and what is noted at its end. */
export function untag(text: string): { say: string; tags: Tag[] } {
  const [say, ...tags] = text.split(' #');
  return { say: say!, tags: tags as Tag[] };
}

/** The stock of one line, one thing to say at a time. */
export function ways(lines: Lines): Way[] {
  const flat = lines.flatMap((one) => (typeof one === 'string' ? [{ ...untag(one), mood: 'plain' as Mood, seen: undefined, if: {} }]
    : one.say.map((say) => ({ ...untag(say), mood: one.mood ?? 'plain', seen: one.seen, if: (one.if ?? {}) as Loose }))));
  return flat.map((one, id) => ({ id, ...one }));
}

function meets(value: unknown, wanted: unknown): boolean {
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

/** Everything that could be said right now. */
export function fitting(lines: Lines, facts: Loose, about: About, who: PersonId): Fitting[] {
  let all = ways(lines).flatMap((way) => {
    if (!Object.entries(way.if).every(([key, wanted]) => meets(facts[key], wanted))) return [];
    const filled = fill(way.say, facts, about, who);
    return filled === null ? [] : [{ ...way, bubbles: filled.split(' | ') }];
  });
  // Whoever has come back, won't move, gives in or begins with it only says what is written for that.
  for (const [key, value] of [['back', true], ['moved', false], ['far', true], ['first', true]] as const) {
    const special = facts[key] === value ? all.filter((way) => way.if[key] === value) : [];
    if (special.length > 0) all = special;
  }
  return all;
}

/** A number for a text, the same today and tomorrow. */
export function hash(text: string): number {
  let sum = 2166136261;
  for (const letter of text) sum = Math.imul(sum ^ letter.codePointAt(0)!, 16777619) >>> 0;
  return sum;
}

const onceKey = (key: string, id: number): string => `${key}#${id}`;

/** Whether this has been said, and it's too soon to say it again. */
export function resting(key: string, { id, tags }: Way, { day }: About, told: Told): boolean {
  const [last] = told[onceKey(key, id)] ?? [];
  return tags.includes('once') && last !== undefined && day - last < RESTS;
}

const rationed = (tags: readonly Tag[]): Tag[] => tags.filter((tag) => ([...MOTIFS, ...TURNS] as readonly Tag[]).includes(tag));

/** Whether they have been on about this today, or in this visit, already. */
export const mentioned = (who: PersonId, tags: readonly Tag[], about: About, told: Told): boolean =>
  rationed(tags).some((tag) => {
    const [day, visit] = told[`${who}#${tag}`] ?? [];
    return day !== undefined && (about.day - day < (APART[tag] ?? 1) || visit === visitOf(about));
  });

/** Notes what they have mentioned, and whether it was a joke. */
export function note(who: PersonId, tags: readonly Tag[], about: About, told: Told): void {
  for (const tag of rationed(tags)) told[`${who}#${tag}`] = [about.day, visitOf(about)];
  enter(who, tags, about, told);
}

export interface Choice {
  who: PersonId;
  line: LineId;
  /** Under which it is remembered. */
  key: string;
  facts: Loose;
  /** They have just made a speech, so rather not another. */
  short?: boolean;
}

/** Takes one and remembers it in `told`. */
export function pick({ who, line, key, facts, short = false }: Choice, all: readonly Fitting[], about: About, told: Told): Fitting {
  const before = told[key] ?? [];
  const dice = `${key} ${about.day} ${JSON.stringify(facts)}`;
  // What mustn't be, the most important first. Each gives way only where nothing else would be left to say.
  const fits: readonly ((one: Fitting) => boolean)[] = [
    ({ tags }) => !tags.includes('joke') || room(who, line, about, told),
    ({ tags }) => !mentioned(who, tags, about, told),
    (one) => !resting(key, one, about, told),
  ];
  const left = fits.reduce<readonly Fitting[]>((some, fit) => {
    const better = some.filter(fit);
    return better.length > 0 ? better : some;
  }, all);
  const rank = ({ id, tags, if: only }: Fitting) => [
    id === before.at(-1) ? 1 : 0,
    short && tags.includes('once') ? 1 : 0,
    before.indexOf(id),
    -Object.keys(only).length,
    tags.includes('best') ? 0 : 1,
    hash(`${dice} ${id}`),
  ];
  const best = left.map((one) => ({ one, at: rank(one) })).reduce((a, b) => {
    const i = a.at.findIndex((x, n) => x !== b.at[n]);
    return i < 0 || a.at[i]! < b.at[i]! ? a : b;
  }).one;
  told[key] = [...before.filter((id) => id !== best.id), best.id];
  if (best.tags.includes('once')) told[onceKey(key, best.id)] = [about.day];
  note(who, best.tags, about, told);
  return best;
}
