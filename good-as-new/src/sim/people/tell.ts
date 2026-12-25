/**
 * From what somebody has noticed to what they say. Everybody notices the same car, but not
 * everybody can say it: a good witness hands it on as it is, a bad one is wrong the way people are
 * wrong. They take a noise for its neighbour, lose count, or remember the hill and not the lamp.
 *
 * A "no" is as good as an answer if they would know. `knows` is the border between the two.
 */
import { clamp } from '../num.ts';
import type { NoiseKind } from '../car/signals.ts';
import type { CarSpec, CarState, LogLine } from '../car/types.ts';
import type { Rng } from '../rng.ts';
import type { Facts, Impression, LineId, Onset } from './lines.ts';
import type { Needed } from './needs.ts';
import type { Rhythm, Sign, When } from './notice.ts';
import { TUNE } from './tune.ts';
import type { Ask, Character } from './types.ts';

/** One line, before anybody knows whose job it belongs to. */
export type Saying = { [L in LineId]: { line: L; facts: Facts[L] } }[LineId];

const say = <L extends LineId>(line: L, facts: Facts[L]): Saying => ({ line, facts }) as unknown as Saying;

/** What each noise is taken for, by somebody who half knows and by somebody who doesn't. A beat that is missing makes no noise that anybody could take for another: see `feels`. */
const TAKEN_FOR: Record<NoiseKind, readonly [near: NoiseKind, far: NoiseKind]> = {
  tick: ['knock', 'rattle'], knock: ['clunk', 'pop'], squeal: ['whine', 'scrape'], growl: ['hum', 'rattle'],
  hiss: ['whine', 'hum'], hum: ['growl', 'whine'], whine: ['squeal', 'hiss'], clunk: ['knock', 'rattle'],
  rattle: ['tick', 'clunk'], scrape: ['growl', 'squeal'], pop: ['knock', 'clunk'], miss: ['knock', 'knock'],
};

function rhythmAs(true_: Rhythm, ear: number): Rhythm {
  if (ear >= 0.7 || true_ === 'steady' || true_ === 'once') return true_;
  if (ear >= 0.4) return true_ === 'drifts' ? 'even' : true_ === 'gap' ? 'ragged' : true_;
  return 'ragged';
}

function impressionOf({ witness, drama }: Character, noise: NonNullable<Sign['noise']>, roll: Rng): Impression {
  const [near, far] = TAKEN_FOR[noise.kind];
  const wrong = 1 - witness.rhythm;
  return {
    kind: witness.kind >= 0.8 ? noise.kind : witness.kind >= 0.4 ? near : far,
    rhythm: rhythmAs(noise.rhythm, witness.rhythm),
    // Whoever is excited does it faster.
    rate: noise.rate * (1 + 0.5 * wrong * roll.wobble() + 0.4 * wrong * drama),
    loud: clamp(noise.loud * (1 + 0.8 * drama), 0.1, 1),
    sure: witness.sure,
  };
}

/** What they had got to by then. */
function placeAt({ way }: Character, minutes: number | null): string | null {
  if (minutes === null || minutes <= 0 || way.length === 0) return null;
  return way.reduce((best, one) => (Math.abs(one[0] - minutes) < Math.abs(best[0] - minutes) ? one : best))[1];
}

function whenAs(who: Character, sign: Sign): { when: When | 'sometimes' | null; place: string | null } {
  const { when, minutes } = sign;
  const first = when[0]!;
  if (who.witness.when >= 0.8) return { when: first, place: placeAt(who, minutes) };
  if (who.witness.when >= 0.4) return { when: first, place: null };
  // Below that it is always, or now and then, or a shrug.
  // Whoever remembers the day instead says that they don't know, and not something that isn't so.
  if (who.dates === true) return { when: null, place: null };
  return { when: who.drama > 0.5 ? 'always' : who.witness.when > 0.15 ? 'sometimes' : null, place: null };
}

/** Whoever has no ear for a gap in the beat doesn't bring a noise for it. They say what it does to them, and that is there for anybody. */
const feels = ({ witness }: Character, { noise }: Sign): boolean => noise?.kind === 'miss' && witness.kind < 0.4;

const times = ({ drama }: Character, often: number): number => Math.max(1, Math.round(often * (1 + 3 * drama)));

function sayingOf(who: Character, sign: Sign, roll: Rng): Saying {
  const there = whenAs(who, sign);
  const often = times(who, sign.times ?? 1);
  switch (sign.what) {
    case 'noise': return feels(who, sign) ? say('telling.limp', there) : say('telling.noise', { ...there, impression: impressionOf(who, sign.noise!, roll) });
    case 'start': return say('telling.start', { key: sign.key ?? 'long', times: often });
    case 'steam': return say('telling.steam', { ...there, times: often });
    case 'thirst': return say('telling.thirst', { times: often });
    case 'smell': return say('telling.smell', { ...there, smell: sign.smell! });
    case 'limp': return say('telling.limp', there);
    case 'flat': return say('telling.flat', there);
    case 'lamp': return say('telling.lamp', there);
    case 'died': return say('telling.died', { ...there, times: often, kerb: sign.when.includes('standing') });
  }
}

/** "What does it do?" The same once more, in one piece. */
export function now(who: Character, sign: Sign, roll: Rng): Saying {
  const what = feels(who, sign) ? 'limp' : sign.what;
  return say('answer.now', {
    ...whenAs(who, sign), what, impression: what === 'noise' ? impressionOf(who, sign.noise!, roll) : null,
    smell: sign.smell ?? null, key: what === 'start' ? sign.key ?? 'long' : null,
  });
}

/** Somebody's hands were on this car before it came to you. The last work that counts. */
export function workBefore(log: readonly LogLine[], who: (by: string) => boolean, before: { day: number; minute: number }): LogLine | undefined {
  return log.findLast(({ by, act, day, minute }) =>
    who(by) && /^(part|patch|bolt|fluid)\./.test(act) && (day < before.day || (day === before.day && minute < before.minute)));
}

/** Everything they say when they come in. `since`: how many days it has been like this, if anybody knows. */
export function tell(who: Character, signs: readonly Sign[], since: number, worked: boolean, roll: Rng): Saying[] {
  const [first, second] = signs;
  if (first === undefined) {
    // Nothing is wrong with it. Some come all the same, and bring a noise.
    if (!who.lonely) return [say('telling.service', {})];
    const impression: Impression = { kind: roll.pick(['tick', 'squeal', 'rattle']), rhythm: 'ragged', rate: 2, loud: 0.15, sure: 0.4 };
    return [say('telling.noise', { impression, when: 'sometimes', place: null })];
  }
  const said = [sayingOf(who, first, roll)];
  const { witness } = who;
  if (second !== undefined && second.what !== first.what && !(second.what === 'limp' && feels(who, first)) && (who.drama >= 0.5 || (witness.kind >= 0.95 && witness.when >= 0.8))) {
    said.push(say('telling.also', { what: second.what }));
  }
  // Only somebody who writes everything down is complete.
  if (witness.when >= 1) said.push(say('telling.notes', { since, rain: first.when.includes('rain') }));
  if (who.cousin !== undefined) said.push(say('telling.cousin', { part: who.cousin }));
  if (who.expert) said.push(say('telling.expert', { part: roll.pick(['valve', 'points', 'tappet', 'thermostat']) }));
  if (who.boss !== undefined) said.push(say('telling.hides', { what: worked ? 'work' : second !== undefined ? 'sign' : 'since' }));
  return said;
}

export interface Known {
  signs: readonly Sign[];
  since: number;
  /** Since what, for whoever knows. It takes a morning to find out. */
  what: () => Onset | null;
  car: CarState;
  spec: CarSpec;
  /** When they came in. */
  opened: { day: number; minute: number };
  /** What they think of your word: people are more honest with somebody who is. */
  word: number;
  owner: (by: string) => boolean;
  roll: Rng;
  need: Needed;
}

/**
 * Whether it would have struck them. Who keeps an eye on when things happen, who has a nose, and who is
 * the only one at that wheel. What they did themselves everybody knows.
 */
function knows({ witness, nose, shares, dates }: Character, ask: Ask): boolean {
  switch (ask) {
    case 'when': return witness.when >= TUNE.senses.when;
    case 'smell': return nose.car >= TUNE.senses.nose;
    case 'since': return witness.when >= TUNE.senses.since || dates === true;
    case 'who': return shares !== true;
    default: return true;
  }
}

/** What they answer. A liar says one thing too many. */
export function answer(who: Character, ask: Ask, known: Known): Saying {
  const { signs, since, what, car, spec, opened, word, owner, roll, need } = known;
  const first = signs[0];
  const would = knows(who, ask);
  const no = say(would ? 'answer.no' : 'answer.unnoticed', { ask });
  switch (ask) {
    case 'what': return first === undefined ? no : now(who, first, roll);
    case 'when': {
      if (first === undefined) return no;
      const also = who.witness.when >= 0.4 ? first.when[1] ?? null : null;
      return say('answer.when', { ...whenAs(who, first), also });
    }
    case 'since': return say('answer.since', would ? { days: since, what: what() } : { days: null, what: null });
    case 'smell': {
      // Through a cold only the worst of it gets to anybody.
      const smell = signs.find((sign) => sign.smell !== undefined && (would || sign.strength >= TUNE.senses.stinks))?.smell;
      return smell === undefined ? no : say('answer.smell', { smell });
    }
    case 'who': case 'did': {
      const mine = ask === 'did';
      const line = workBefore(car.log, (by) => by !== 'car' && owner(by) === mine, opened);
      // Whoever isn't alone with it has heard of what was done this week, and of nothing before.
      if (line === undefined || (!would && opened.day - line.day > TUNE.senses.heard)) return no;
      const slot = spec.bolts[line.on ?? '']?.slot ?? line.on ?? '';
      const about = spec.slots[slot];
      if (who.honest + 0.6 * (word - 0.5) < 0.6) {
        return say('answer.lies', { ask, slip: about?.region ?? spec.slots[spec.engine.block]!.region });
      }
      const part = about?.kind ?? null;
      return mine ? say('answer.did', { part, act: line.act }) : say('answer.who', { who: line.by, part, days: opened.day - line.day });
    }
    case 'why': return say('answer.needs', need);
  }
}
