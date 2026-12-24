/**
 * What people think of you. Everybody has lived through something with you, or heard something, and
 * their opinion is made of these two and nothing else. There is no reputation anywhere: what the
 * street thinks is what the people in it think.
 */
import type { ClockState } from '../clock.ts';
import { clamp, line } from '../num.ts';
import type { Feeling } from './tune.ts';
import { TUNE } from './tune.ts';
import type { Character, PeopleContent, PeopleState, PersonId, PersonState } from './types.ts';

export interface Trust {
  hands: number;
  word: number;
}

type World = PeopleState & ClockState;

/** Above zero a share of what is missing to 1, below zero a share of what is there. */
const moved = (x: number, by: number): number => (by >= 0 ? x + (1 - x) * by : x * (1 + by));

export function characterOf(state: PeopleState, content: Partial<PeopleContent>, id: PersonId): Character {
  const found = content.people?.[id] ?? state.people[id]?.character;
  if (found === undefined) throw new Error(`Nobody here is called '${id}'`);
  return found;
}

/** Something has happened to them. `much`: how much of it reaches them. */
export function feel(person: PersonState, what: Feeling, much = 1): void {
  const [hands, word, mood] = TUNE.feels[what];
  person.hands = moved(person.hands, clamp(hands * much, -1, 1));
  person.word = moved(person.word, clamp(word * much, -1, 1));
  person.mood = clamp(person.mood + mood * much, -1, 1);
}

/** What they think of you, all told. */
export function trust(state: World, content: Partial<PeopleContent>, id: PersonId): Trust {
  const person = state.people[id];
  if (person === undefined) throw new Error(`Nobody here is called '${id}'`);
  const { talk: T, rumours } = TUNE;
  const { stories } = state.talk;
  let { hands, word } = person;
  const been = stories.some(({ whom, kind }) => whom === id && kind !== 'praise') ? T.own : 1;
  const denied = new Set(person.heard.flatMap(({ story: number }) => stories.filter(({ id: one, kind }) => one === number && kind === 'denied').map(({ job }) => job)));
  let wary = false;
  for (const { story: number, from, day, detail } of person.heard) {
    const story = stories.find((one) => one.id === number);
    // What happened to themselves they know without being told.
    if (story === undefined || story.whom === id) continue;
    // What you did is the smaller half of what you did and then denied.
    if (denied.has(story.job) && (story.kind === 'lie' || story.kind === 'danger')) continue;
    if (story.kind === 'denied' && !story.settled && state.clock.day - day <= T.wary.days) wary = true;
    const [onHands, onWord] = rumours[story.kind];
    const credit = from === null ? 1 : characterOf(state, content, from).credit;
    const much = detail * credit * been * 0.5 ** ((state.clock.day - day) / (story.kind === 'denied' ? T.denied.fades : T.fades)) * (story.settled ? T.settled : 1);
    hands = moved(hands, onHands * much);
    word = moved(word, onWord * much);
  }
  return { hands, word: wary ? Math.min(word, T.wary.word) : word };
}

/** One number for whoever needs one. Golden hands don't make up for a word that is worth nothing, nor the other way round. */
export const regard = ({ hands, word }: Trust): number => hands ** 0.4 * word ** 0.6;

/** Whether they bring their car to you or to the man with the printer. */
export function comes(state: World, content: Partial<PeopleContent>, id: PersonId): boolean {
  // To their face you said it wasn't you. Nobody asks twice.
  if (state.talk.stories.some(({ kind, whom, settled }) => kind === 'denied' && whom === id && !settled)) return false;
  // Somebody who comes for company comes for a long time.
  return regard(trust(state, content, id)) >= TUNE.street.comes * (characterOf(state, content, id).lonely ? 0.5 : 1);
}

export interface Signs {
  /** A coin by the lock in the morning. */
  coin: boolean;
  /** How many of your five stools are taken. */
  stools: number;
  /** On your roof, and since when. */
  shoe: PeopleState['talk']['shoe'];
  /** Parts now, money later. */
  credit: boolean;
}

/** What you see of it when you open the shutter. */
export function street(state: World, content: Partial<PeopleContent>): Signs {
  const { street: S } = TUNE;
  const all = Object.keys(state.people).map((id) => trust(state, content, id));
  if (all.length === 0) return { coin: false, stools: 0, shoe: null, credit: false };
  const mean = (of: (one: Trust) => number) => all.reduce((sum, one) => sum + of(one), 0) / all.length;
  const { nurten } = state.people;
  return {
    coin: mean(({ word }) => word) >= S.coin,
    stools: Math.round(5 * line(mean(regard), S.stools.none, S.stools.all)),
    shoe: state.talk.shoe,
    credit: nurten !== undefined && trust(state, content, 'nurten').word >= S.credit,
  };
}
