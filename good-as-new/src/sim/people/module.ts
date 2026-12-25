/**
 * People as a module of the game: what they think of you and what they tell each other. They hear
 * what happens to them from the jobs and never look into a car.
 */
import type { CarsState } from '../car/module.ts';
import type { CarContent } from '../car/types.ts';
import type { ClockEvent, ClockState } from '../clock.ts';
import type { DayContent, DayEvent, DaysState } from '../day/types.ts';
import type { Happening, Inside, Module } from '../game.ts';
import type { JobCommand, JobEvent, JobState } from '../job/inside.ts';
import type { Finding, Gap } from '../job/types.ts';
import { clamp } from '../num.ts';
import * as echo from './echo.ts';
import type { EchoCommand, EchoEvent } from './echo.ts';
import { listen } from './hearsay.ts';
import type { Said } from './lines.ts';
import { needFor, serves } from './needs.ts';
import { write } from './notes.ts';
import { characterOf, feel, street } from './opinion.ts';
import type { Signs } from './opinion.ts';
import { stranger } from './stranger.ts';
import { begin, gift, gossip, settle, shoe } from './talk.ts';
import { silence } from './tally.ts';
import { TUNE } from './tune.ts';
import type { Character, PeopleContent, PeopleState, PersonId, PersonState, Story, StoryKind } from './types.ts';

/** Somebody walks in whom nobody here knows. They have only heard what people say. */
export type PeopleCommand =
  | { type: 'people.meet'; id: PersonId }
  /** Today is the day. */
  | { type: 'people.marries'; id: PersonId }
  | EchoCommand;

export type PeopleEvent =
  | Said
  | EchoEvent
  | { type: 'people.met'; who: PersonId }
  /** What the street looks like when you open the shutter. */
  | ({ type: 'street.morning'; shoeWas: 'thrown' | 'gone' | null; gift: { who: PersonId; with: string } | null } & Signs);

export interface PeopleShape {
  state: PeopleState & ClockState & JobState & Partial<CarsState & DaysState>;
  command: PeopleCommand | Extract<JobCommand, { type: 'job.own' }>;
  event: PeopleEvent;
  content: PeopleContent & Partial<CarContent & Pick<DayContent, 'plan'>>;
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
      const { owed, claim, rest, unfound } = state.jobs.find(({ id }) => id === event.job)!;
      if (unfound === true) {
        feel(at, 'unfound');
        begin(state, 'unfound', event.who, about(event.job, event.who));
        return;
      }
      // The truth, and it cost them nothing: they came with a hand on their purse.
      if (!owed && (event.say === 'free' || (claim!.action === 'nothing' && event.paid <= 10 && rest === null))) {
        feel(at, 'free');
        begin(state, 'free', event.who, about(event.job, event.who));
      } else if (event.told) feel(at, 'honest');
      return;
    }
    case 'job.held': {
      const { doubt, claim, said, opened } = state.jobs.find(({ id }) => id === event.job)!;
      // Whoever has heard you lie waits for the other shoe.
      feel(at, 'held', doubt >= 1 ? 0.25 : serves(needFor(state, game.content, event.who, opened.day), claim!, said!.say));
      begin(state, 'held', event.who, about(event.job, event.who));
      return;
    }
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
    case 'job.denied': {
      feel(at, event.how === 'deny' ? 'denied' : 'charged');
      if (event.how !== 'deny' || state.talk.stories.some(({ job, kind }) => job === event.job && kind === 'denied')) return;
      nodded(game, begin(state, 'denied', event.who, about(event.job, event.who)));
      // On the first day it would have cost less to put right.
      at.most[event.job] = (at.most[event.job] ?? at.word) * (1 - TUNE.amends.denied);
      return;
    }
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

/** "And they let me thank them for it." */
function nodded({ state }: Here, story: Story): void {
  if (state.echo.nodded.includes(story.job)) story.thanked = true;
}

/** What your work was like for its owner, and how it went from there. */
function follow(game: Here, event: JobEvent): void {
  const { state } = game;
  // Whoever shows nothing doesn't show that you have stopped hearing from them, either.
  const shows = 'who' in event && !characterOf(state, game.content, event.who).poker;
  switch (event.type) {
    case 'job.opened':
      state.echo.door = event.job;
      write(game, event.job);
      if (event.back !== null) echo.forget(game, event.back);
      return;
    case 'job.felt': return echo.felt(game, event);
    case 'job.handed': return echo.remember(game, event.job);
    case 'job.sensed': return shows ? echo.hush(game, event.job) : undefined;
    case 'truth.out': return shows && event.who === event.owner ? echo.forget(game, event.job) : undefined;
    case 'job.failed': case 'comeback.due': case 'job.kept': case 'job.settled': case 'job.denied': case 'job.sorry': return shows ? echo.forget(game, event.job) : undefined;
    case 'job.owned': {
      const at = state.people[event.who];
      echo.forget(game, event.job);
      if (at === undefined || !event.mended) return;
      // Whoever has heard a lie gets back what the truth leaves of it. Everybody else has a story to tell.
      const most = at.most[event.job];
      if (most === undefined) feel(at, 'owned');
      else at.word = Math.max(at.word, most);
      if (!state.talk.stories.some(({ job, kind }) => job === event.job && kind === 'amends')) begin(state, 'amends', event.who, about(event.job, event.who));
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
  const thanked = who === owner && state.echo.nodded.includes(job) ? TUNE.echo.nodded : 1;
  // What you kept quiet about while you made good the rest counts double.
  const much = thanked * (quiet === true ? 2 : 1) * (who === owner ? (via === 'told' ? 0.3 : 1) : 0.4);
  for (const [i, one] of what.entries()) {
    // Two lies about one car aren't twice as bad. The first is what they can't get over.
    feel(at, one, (i === 0 && !more ? 1 : 0.3) * much * (one === 'needless' ? 1.4 - word : 1));
  }
  if (via === 'told') return;
  const kind = STORY[what[0]!] ?? 'lie';
  const same = state.talk.stories.find((one) => one.job === job && one.kind === kind);
  if (same === undefined) {
    nodded(game, begin(state, kind, who, about(job, owner), before));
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
    const told = gossip(state, content, state.clock.day - ago);
    listen(game, told);
    for (const { from, to, story, detail } of told) {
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

const asTheyAre = ({ hands, word }: Pick<Character, 'hands' | 'word'>): PersonState => ({ hands, word, mood: 0, most: {}, heard: [], gave: null });

export const people: Module<PeopleShape, PeopleState> = {
  name: 'people',
  init: ({ people: all = {} }) => ({
    people: Object.fromEntries(Object.entries(all).filter(([, { marries }]) => marries === undefined).map(([id, one]) => [id, asTheyAre(one)])),
    talk: { stories: [], shoe: null },
    echo: silence(),
  }),
  commands: {
    'people.meet': (game, { id }) => {
      const { state, content } = game;
      const known = content.people[id];
      if (state.people[id] !== undefined || (known !== undefined && known.marries === undefined)) throw new Error(`${id} has been here before`);
      if (known !== undefined) {
        // Somebody who only comes to be married has been in town all along, and nobody in this street knew.
        state.people[id] = asTheyAre(known);
        return game.emit({ type: 'people.met', who: id });
      }
      const { needs, any, thanks, leaves } = content.strangers ?? { needs: {}, any: [], thanks: [], leaves: [] };
      const need = needs[id] ?? (any.length > 0 ? game.rng('needs').pick(any) : 'daily');
      const roll = game.rng('echo');
      const own = thanks.length === 0 ? {} : { thanks: roll.pick(thanks), leaves: roll.pick(leaves) };
      const character: Character = { ...stranger(id, content.people, game.rng('strangers')), ...(need === 'daily' ? {} : { needs: [need] }), ...own };
      const all = Object.keys(state.people);
      const { hands, word } = character;
      // Somebody at the station said something about you.
      const mean = (of: 'hands' | 'word') => all.reduce((sum, one) => sum + state.people[one]![of], 0) / Math.max(1, all.length);
      state.people[id] = { ...asTheyAre({ hands: clamp(0.5 * hands + 0.5 * mean('hands')), word: clamp(0.5 * word + 0.5 * mean('word')) }), character };
      game.emit({ type: 'people.met', who: id });
    },
    'people.marries': ({ state: { people: all, clock: { day } } }, { id }) => { all[id]!.feast = day; },
    'echo.answer': echo.answer,
  },
  tick(game) {
    if (game.content.people !== undefined) echo.look(game);
  },
  hear(game, event: Happening) {
    if (game.content.people === undefined) return;
    if (event.type === 'clock.moved') {
      const { minute, passed } = event as ClockEvent;
      const days = Math.ceil((passed - minute) / (24 * 60));
      if (days > 0) morning(game, days);
    } else if (event.type === 'day.quiet') echo.quiet(game);
    else if (event.type === 'day.gone') gone(game, event as Extract<DayEvent, { type: 'day.gone' }>);
    else {
      const about = event as JobEvent;
      // Something is done about their car, so they have finished saying what it does.
      if (game.state.echo.door !== null && about.type !== 'line.said' && about.type !== 'job.opened' && 'job' in about && about.job === game.state.echo.door) echo.come(game);
      hear(game, about);
      follow(game, about);
    }
  },
};
