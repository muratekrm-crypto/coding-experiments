/**
 * How a story gets about: from mouth to mouth along real friendships, a day or two at each. Every
 * time it is told something falls off it, and after two weeks nobody remembers. Whoever has no
 * friends hears nothing. That you looked somebody in the eye and denied it is told first, whole, and
 * for much longer.
 */
import type { Rng } from '../rng.ts';
import type { ClockState } from '../clock.ts';
import { TUNE } from './tune.ts';
import { characterOf, regard, trust } from './opinion.ts';
import type { PeopleContent, PeopleState, PersonId, Story, StoryKind } from './types.ts';

type World = PeopleState & ClockState;

/** Somebody has something to tell. Those in `also` were there and know it as well. */
export function begin(state: World, kind: StoryKind, by: PersonId, about: { whom: PersonId; job: number }, also: readonly PersonId[] = []): Story {
  const { talk, clock: { day } } = state;
  const story: Story = { id: (talk.stories.at(-1)?.id ?? 0) + 1, kind, ...about, day, settled: false };
  talk.stories.push(story);
  for (const id of new Set([by, ...also])) state.people[id]?.heard.push({ story: story.id, from: null, day, detail: TUNE.rumours[kind][2] });
  return story;
}

const forgets = (kind: StoryKind): number =>
  (kind === 'denied' ? TUNE.talk.denied.forgotten : kind === 'praise' ? TUNE.talk.praise : TUNE.talk.forgotten);

export interface Told {
  from: PersonId;
  to: PersonId;
  story: Story;
  detail: number;
}

/** One day of tea. Returns who told whom what. */
export function gossip(state: World, content: Partial<PeopleContent>, day: number): Told[] {
  const { stories } = state.talk;
  const { keeps, stops, denied } = TUNE.talk;
  const told: Told[] = [];
  for (const [from, { heard }] of Object.entries(state.people)) {
    const { talks, poker } = characterOf(state, content, from);
    if (poker) continue;
    for (const { story: id, day: since, detail } of heard) {
      const story = stories.find((one) => one.id === id);
      if (story === undefined || detail < stops) continue;
      const whole = story.kind === 'denied';
      const left = detail * (whole ? denied.keeps : keeps);
      for (const [to, days] of Object.entries(talks)) {
        const friend = state.people[to];
        if (friend === undefined || day < since + (whole ? 1 : days) || to === story.whom || friend.heard.some((one) => one.story === id)) continue;
        // Two friends on the same morning: the one who knows more is believed.
        const same = told.find((one) => one.to === to && one.story === story);
        if (same === undefined) told.push({ from, to, story, detail: left });
        else if (left > same.detail) Object.assign(same, { from, detail: left });
      }
    }
  }
  for (const { from, to, story, detail } of told) state.people[to]!.heard.push({ story: story.id, from, day, detail });
  state.talk.stories = stories.filter((one) => day - one.day <= forgets(one.kind));
  for (const person of Object.values(state.people)) {
    person.heard = person.heard.filter(({ story }) => state.talk.stories.some(({ id }) => id === story));
  }
  return told;
}

/** Lies in the open that you have done nothing about, and how many know each. */
export function openLies(state: PeopleState): { story: Story; known: PersonId[] }[] {
  return state.talk.stories
    .filter(({ kind, settled }) => (kind === 'lie' || kind === 'danger') && !settled)
    .map((story) => ({
      story, known: Object.keys(state.people).filter((id) => state.people[id]!.heard.some((one) => one.story === story.id)),
    }));
}

/** At night somebody throws a shoe, and at night somebody fetches it down again. */
export function shoe(state: World): 'thrown' | 'gone' | null {
  const { shoe: S } = TUNE.street;
  const { talk } = state;
  if (talk.shoe === null) {
    const open = openLies(state).filter(({ known }) => known.length >= S.known);
    if (open.length < S.lies) return null;
    talk.shoe = { day: state.clock.day, by: open.at(-1)!.story.whom, jobs: open.map(({ story }) => story.job) };
    return 'thrown';
  }
  // Time alone doesn't bring it down, and neither do new customers.
  if (talk.shoe.jobs.length >= S.lies) return null;
  talk.shoe = null;
  return 'gone';
}

/** You have made good. The story goes on being told, with another end. */
export function settle(state: World, job: number): void {
  for (const story of state.talk.stories) if (story.job === job) story.settled = true;
  if (state.talk.shoe !== null) state.talk.shoe.jobs = state.talk.shoe.jobs.filter((one) => one !== job);
}

/** Somebody who has every reason to brings you something. One a day, and once each. */
export function gift(state: World, content: Partial<PeopleContent>, been: (id: PersonId) => number, roll: Rng): { who: PersonId; with: string } | null {
  for (const [who, person] of Object.entries(state.people)) {
    const { gift: with_ } = characterOf(state, content, who);
    if (with_ === undefined || person.gave !== null || been(who) < 2) continue;
    if (regard(trust(state, content, who)) < TUNE.street.gift || !roll.chance(0.4)) continue;
    person.gave = state.clock.day;
    return { who, with: with_ };
  }
  return null;
}
