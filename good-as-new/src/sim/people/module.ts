/**
 * People as a module of the game: what they think of you and what they tell each other. They hear
 * what happens to them from the jobs and never look into a car.
 */
import type { ClockEvent, ClockState } from '../clock.ts';
import type { DayEvent } from '../day/types.ts';
import type { Happening, Inside, Module } from '../game.ts';
import type { JobEvent, JobState } from '../job/inside.ts';
import type { Finding, Gap } from '../job/types.ts';
import { clamp } from '../num.ts';
import type { Said } from './lines.ts';
import { feel, street } from './opinion.ts';
import type { Signs } from './opinion.ts';
import { stranger } from './stranger.ts';
import { begin, gift, gossip, settle, shoe } from './talk.ts';
import { TUNE } from './tune.ts';
import type { PeopleContent, PeopleState, PersonId, PersonState, StoryKind } from './types.ts';

/** Somebody walks in whom nobody here knows. They have only heard what people say. */
export type PeopleCommand = { type: 'people.meet'; id: PersonId };

export type PeopleEvent =
  | Said
  | { type: 'people.met'; who: PersonId }
  /** What the street looks like when you open the shutter. */
  | ({ type: 'street.morning'; shoeWas: 'thrown' | 'gone' | null; gift: { who: PersonId; with: string } | null } & Signs);

export interface PeopleShape {
  state: PeopleState & ClockState & JobState;
  command: PeopleCommand;
  event: PeopleEvent;
  content: PeopleContent;
}

type Here = Inside<PeopleShape>;

const about = (job: number, whom: PersonId) => ({ job, whom });
/** A slip isn't a lie. */
const isLie = ({ what, known }: Finding): boolean => what !== 'loose' && what !== 'tool' && known.length > 0;
const STORY: Partial<Record<Gap, StoryKind>> = { danger: 'danger', dear: 'dear', loose: 'failed', broken: 'failed', tool: 'failed' };

function hear(game: Here, event: JobEvent): void {
  const { state } = game;
  const at = 'who' in event ? state.people[event.who] : undefined;
  if (at === undefined || !('who' in event)) return;
  switch (event.type) {
    case 'job.tea': return feel(at, 'tea');
    case 'job.insulted':
      feel(at, 'insult');
      begin(state, 'insult', event.who, about(event.job, event.who));
      return;
    case 'job.left': return feel(at, 'left');
    case 'job.sensed': return feel(at, 'sensed');
    case 'job.handed': {
      const { owed, claim, rest } = state.jobs.find(({ id }) => id === event.job)!;
      // The truth, and it cost them nothing: they came with a hand on their purse.
      if (!owed && (event.say === 'free' || (claim!.action === 'nothing' && event.paid <= 10 && rest === null))) {
        feel(at, 'free');
        begin(state, 'free', event.who, about(event.job, event.who));
      } else if (event.told) feel(at, 'honest');
      return;
    }
    case 'job.held':
      // Whoever has heard you lie waits for the other shoe.
      feel(at, 'held', state.jobs.find(({ id }) => id === event.job)!.doubt >= 1 ? 0.25 : 1);
      begin(state, 'held', event.who, about(event.job, event.who));
      return;
    case 'job.failed':
      feel(at, event.how);
      if (event.how !== 'died') begin(state, 'failed', event.who, about(event.job, event.who));
      return;
    case 'truth.out': return truth(game, at, event);
    case 'job.sorry':
      // Better than nothing, and still a story.
      feel(at, 'sorry');
      at.word = Math.min(at.word, at.most[event.job] ?? 1);
      if (!state.talk.stories.some(({ job }) => job === event.job)) begin(state, 'lie', event.who, about(event.job, event.who));
      return;
    case 'job.kept':
      // They would never say so. Those they have tea with hear it all the same.
      feel(at, 'kept');
      at.word = Math.min(at.word, at.most[event.job] ?? 1);
      if (!state.talk.stories.some(({ job }) => job === event.job)) begin(state, 'lie', event.who, about(event.job, event.who));
      return;
    case 'job.old_part': return event.give === 'cloth' ? feel(at, 'old') : undefined;
    case 'job.denied': return feel(at, event.how === 'deny' ? 'denied' : 'charged');
    case 'job.settled': {
      const { word } = at;
      // The second time they have heard it all before.
      const before = state.jobs.filter((one) => one.who === event.who && one.outcome === 'settled' && one.id !== event.job && one.truth.some(isLie)).length;
      const much = (event.matched ? TUNE.amends.matched : 1) * (event.lied ? TUNE.amends.again ** before : 1);
      feel(at, ({ fix: 'fixed', money: 'paidBack', sorry: 'sorry' } as const)[event.how], much);
      // A scar stays: nobody gets more out of a lie and an apology than out of the truth.
      if (event.lied) at.word = Math.max(word, Math.min(at.word, at.most[event.job] ?? 1));
      settle(state, event.job);
      begin(state, 'amends', event.who, about(event.job, event.who));
    }
  }
}

function truth(game: Here, at: PersonState, { job, who, owner, what, via, before, quiet }: Extract<JobEvent, { type: 'truth.out' }>): void {
  const { state } = game;
  const { word } = at;
  const { scar } = TUNE.amends;
  // What they find when they go through the rest of the bill is no second first time.
  const more = who === owner && at.most[job] !== undefined && quiet !== true;
  if (who === owner) at.most[job] ??= word * (1 - (via === 'told' ? scar.told : scar.caught));
  // Somebody else's car, or told by you before they found out: it hurts, but not like that.
  // What you kept quiet about while you made good the rest counts double.
  const much = (quiet === true ? 2 : 1) * (who === owner ? (via === 'told' ? 0.3 : 1) : 0.4);
  for (const [i, one] of what.entries()) {
    // Two lies about one car aren't twice as bad. The first is what they can't get over.
    feel(at, one, (i === 0 && !more ? 1 : 0.3) * much * (one === 'needless' ? 1.4 - word : 1));
  }
  if (via === 'told') return;
  const kind = STORY[what[0]!] ?? 'lie';
  const same = state.talk.stories.find((one) => one.job === job && one.kind === kind);
  if (same === undefined) {
    begin(state, kind, who, about(job, owner), before);
  } else if (!at.heard.some((one) => one.story === same.id)) {
    at.heard.push({ story: same.id, from: null, day: state.clock.day, detail: 1 });
  }
}

/** Nobody likes to be sent away. Those who come tomorrow have been asked, and that is something else. */
function gone({ state }: Here, { who, why }: Extract<DayEvent, { type: 'day.gone' }>): void {
  const at = state.people[who];
  if (at !== undefined && (why === 'tired' || why === 'no' || why === 'shut')) feel(at, 'waited');
}

/** The night is over. Moods have settled, and everybody has had tea with somebody. */
function morning(game: Here, days: number): void {
  const { state, content } = game;
  const { loses } = TUNE.talk;
  for (const person of Object.values(state.people)) person.mood *= 0.5 ** days;
  for (let ago = days - 1; ago >= 0; ago--) {
    for (const { from, to, story, detail } of gossip(state, content, state.clock.day - ago)) {
      const { claim, paid } = state.jobs.find(({ id }) => id === story.job)!;
      const price = story.kind === 'insult' ? claim!.price : paid;
      const facts = {
        to, story: story.kind, whom: detail < loses.price ? null : story.whom,
        part: detail < loses.part ? null : claim?.part ?? null, price: detail < loses.price ? null : price,
      };
      game.emit({ type: 'line.said', who: from, line: 'gossip.tells', facts, job: story.job });
    }
  }
  const shoeWas = shoe(state);
  const been = (id: PersonId) => state.jobs.filter(({ who, said }) => who === id && said !== null).length;
  const given = gift(state, content, been, game.rng('gifts'));
  if (given !== null) game.emit({ type: 'line.said', who: given.who, line: 'street.gift', facts: { with: given.with }, job: null });
  game.emit({ type: 'street.morning', shoeWas, gift: given, ...street(state, content) });
}

export const people: Module<PeopleShape, PeopleState> = {
  name: 'people',
  init: ({ people: all = {} }) => ({
    people: Object.fromEntries(Object.entries(all).map(([id, { hands, word }]) =>
      [id, { hands, word, mood: 0, most: {}, heard: [], gave: null } satisfies PersonState])),
    talk: { stories: [], shoe: null },
  }),
  commands: {
    'people.meet': (game, { id }) => {
      const { state, content } = game;
      if (state.people[id] !== undefined || content.people[id] !== undefined) throw new Error(`${id} has been here before`);
      const character = stranger(id, content.people, game.rng('strangers'));
      const all = Object.keys(state.people);
      const { hands, word } = character;
      // Somebody at the station said something about you.
      const mean = (of: 'hands' | 'word') => all.reduce((sum, one) => sum + state.people[one]![of], 0) / Math.max(1, all.length);
      state.people[id] = {
        hands: clamp(0.5 * hands + 0.5 * mean('hands')), word: clamp(0.5 * word + 0.5 * mean('word')), mood: 0, most: {}, heard: [], gave: null, character,
      };
      game.emit({ type: 'people.met', who: id });
    },
  },
  hear(game, event: Happening) {
    if (game.content.people === undefined) return;
    if (event.type === 'clock.moved') {
      const { minute, passed } = event as ClockEvent;
      const days = Math.ceil((passed - minute) / (24 * 60));
      if (days > 0) morning(game, days);
    } else if (event.type === 'day.gone') gone(game, event as Extract<DayEvent, { type: 'day.gone' }>);
    else hear(game, event as JobEvent);
  },
};
