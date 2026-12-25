/**
 * Whole lives, and somebody who listens to every word of them with the shop before their eyes: nobody
 * takes for granted what isn't there. A law here holds whoever speaks, whatever the car has and however the
 * day went. What a sentence is about is read off the sentence, so it is held against new ones as well.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { people } from '../../src/content/people/index.ts';
import { aboutOf, nextScene, SCENES, words } from '../../src/content/words/index.ts';
import type { About, SceneId, Told, Weather } from '../../src/content/words/index.ts';
import { skyOf } from '../../src/sim/index.ts';
import type { CarId, Game, GameEvent, Said } from '../../src/sim/index.ts';
import { HABITS } from './habits.ts';
import { play } from './play.ts';
import type { Habit } from './play.ts';
import { LEAD, Scene } from '../people/scene.ts';
import { comeIn, FAULTS } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';


/** A car that nobody could hear go by: with you, across the street, or where it broke down. */
const isOff = ({ state: { days, jobs } }: Game, car: CarId): boolean => {
  const garage = days.cars[car];
  return jobs.some((job) => job.car === car && job.stage !== 'done') || (garage !== undefined && (garage.ill !== null || garage.stands || garage.here || garage.across !== null));
};

/** What a scene of the evening speaks of, and whether that is so. */
const EVENING: readonly { about: RegExp; so: (evening: Evening) => boolean }[] = [
  { about: /the wing|the bonnet|pats the car|towards the car|closer to the car|room for the car/, so: ({ stands }) => stands },
  { about: /last car has gone|car's empty place|has driven off/, so: ({ stands }) => !stands },
  { about: /it's cold/i, so: ({ degrees }) => degrees <= 12 },
  { about: /\b(it rains|first drops|still raining|he's wet)\b/i, so: ({ weather }) => weather === 'rain' },
  { about: /street is still dry/, so: ({ weather }) => weather !== 'rain' },
  { about: /tow truck/i, so: ({ towed }) => towed },
  { about: /"Good as new"|Good as new, you said/, so: ({ said }) => said.has('new') },
  { about: /"It'll hold/, so: ({ said }) => said.has('holds') },
  { about: /"No charge/, so: ({ said }) => said.has('free') },
  { about: /what is left of the tea|^Tea,/, so: ({ tea }) => tea },
  { about: /Hayri Bey has gone/, so: ({ left }) => left.has('hayri') },
  { about: /Fikret has paid/, so: ({ left }) => left.has('fikret') },
];

interface Evening { stands: boolean; degrees: number; weather: Weather; towed: boolean; tea: boolean; said: Set<string>; left: Set<string> }

const AFTER_WORK = (Object.keys(SCENES) as SceneId[]).filter((id) => /^sabri\.(plain|quiet|evening|rain|after|shouts|chalk)\./.test(id));

class Listener {
  readonly wrong: Record<'evening' | 'thanks' | 'praise' | 'own', Set<string>> = { evening: new Set(), thanks: new Set(), praise: new Set(), own: new Set() };
  evenings = 0;
  readonly counted = { patted: 0, stands: 0, thanked: 0, praised: 0 };
  private readonly told: Told = {};
  private today = { tea: false, towed: false, said: new Set<string>(), left: new Set<string>() };

  hear(event: GameEvent, game: Game): void {
    const { state, content } = game;
    switch (event.type) {
      case 'day.began': this.today = { tea: false, towed: false, said: new Set(), left: new Set() }; break;
      case 'day.arrives': if (event.how === 'towed') this.today.towed = true; break;
      case 'job.handed': this.today.said.add(event.say); this.today.left.add(state.jobs.find(({ id }) => id === event.job)!.who); break;
      case 'day.gone': if (event.why === 'left') this.today.left.add(event.who); break;
      case 'day.closed': this.evening(content.plan!.days[event.number - 1]!.on, game); break;
      case 'line.said': this.line(event, game); break;
      case 'echo.thanks': {
        if (event.how === 'leaves' || event.how === 'visit') break;
        this.counted.praised++;
        const { car } = state.jobs.find(({ id }) => id === event.job)!;
        if (isOff(game, car)) this.wrong.praise.add(`${event.by} is glad about the car of ${event.who} (${event.how}), and it is off the road`);
        break;
      }
      default:
    }
  }

  /** Everything he could say or do now, one after the other, as somebody would who had just come in. */
  private evening(day: number, { state, content }: Game): void {
    this.evenings++;
    const sky = skyOf(content.plan!, day);
    const weather: Weather = sky.look === 'fog' ? 'grey' : sky.look;
    const degrees = (sky.day + sky.night) / 2;
    const stands = state.jobs.some(({ car, stage }) => stage !== 'done' && state.days.cars[car]?.here === true);
    if (stands) this.counted.stands++;
    const evening: Evening = { ...this.today, stands, degrees, weather, tea: state.jobs.some(({ opened, tea }) => tea && opened.day === day) };
    const about: About = aboutOf(state, { who: 'sabri', job: null }, content.people!, weather, undefined, { day, minute: 19 * 60, degrees });
    for (const id of AFTER_WORK) {
      if (nextScene([id], about, {}) === null) continue;
      if (id === 'sabri.quiet.8') this.counted.patted++;
      const { say, note } = SCENES[id];
      for (const { about: it, so } of EVENING) if ((it.test(note) || it.test(say)) && !so(evening)) this.wrong.evening.add(`${id}: ${note} ${say}`);
    }
  }

  private line(event: Said, game: Game): void {
    const { state, content } = game;
    const { look } = skyOf(content.plan!, state.clock.day);
    const { bubbles, seen = '' } = words(event, aboutOf(state, event, content.people!, look === 'fog' ? 'grey' : look), this.told);
    const text = `${event.who} ${event.line}: ${seen} ${bubbles.join(' ')}`;
    const visit = state.jobs.find(({ who, stage }) => who === event.who && stage !== 'done');
    if (event.line === 'thanks.says' && visit !== undefined && visit.signs.length > 0) {
      this.counted.thanked++;
      const { gone, action } = event.facts;
      if (action === 'nothing' || visit.signs.some(({ what }) => what === gone)) this.wrong.thanks.add(`${text} (${JSON.stringify(visit.signs.map(({ what }) => what))})`);
      if (/\b(quiet|silent|smooth(ly)?|like new|runs|running|nothing at all|hear the clock)\b/i.test(text.slice(text.indexOf(':')))) this.wrong.thanks.add(text);
    }
    if ((event.line === 'arrive.heard' || event.line === 'street.seref') && ['praise', 'held'].includes(event.facts.story)) {
      this.counted.praised++;
      const { job } = event;
      const about = state.talk.stories.filter(({ kind, whom }) => kind === event.facts.story && whom === event.facts.whom);
      if (about.length > 0 && about.every((story) => story.job !== job && isOff(game, state.jobs.find(({ id }) => id === story.job)!.car))) this.wrong.praise.add(text);
    }
    if (event.line === 'own.hears' && event.job !== null) {
      const { car } = state.jobs.find(({ id }) => id === event.job)!;
      const here = state.jobs.some((one) => one.car === car && one.stage !== 'done');
      if (event.facts.here !== here) this.wrong.own.add(text);
    }
  }
}

/** The same shop, with an ear in it. */
function overheard(own: Shop, listener: Listener): void {
  const { drain } = own.game;
  own.game.drain = () => {
    const events = drain();
    for (const event of events) listener.hear(event, own.game);
    return events;
  };
}

const listener = new Listener();
const owning: Habit = { ...HABITS.crooked, ownsUp: true };
for (const [habit, seed] of [[HABITS.honest, 1], [HABITS.honest, 4], [owning, 2], [HABITS.crooked, 3]] as const) {
  play(habit, seed, { until: 12, tell: (event, game) => listener.hear(event, game) });
}
/** Mended, and two days later they stand there again with whatever else can break. */
for (const cause of Object.keys(FAULTS)) for (const before of [LEAD, 'clamp_dirty']) for (const [who, seed] of [['hayri', 1], ['bayram', 2], ['anahit', 3], ['gulizar', 4]] as const) {
  const one = new Scene(who, before, { seed });
  overheard(one.own, listener);
  one.agree(one.slot(before), FAULTS[before]!.action, 45);
  if (one.job.stage !== 'work') continue;
  // It has cost them a lot, so it is on their mind.
  one.job.price = 150;
  one.mend(before);
  one.say('new');
  one.nights(2);
  comeIn(one.own, who, cause);
  one.own.game.tick(1 / 60);
  one.own.game.drain();
}

const { wrong, counted, evenings } = listener;

test('over thirty evenings Sabri Usta pats no car that isn\'t there, and feels no rain that doesn\'t fall', () => {
  assert.ok(evenings >= 30, `${evenings}`);
  assert.deepEqual([...wrong.evening], []);
  assert.ok(counted.stands === 0 || counted.patted > 0);
});

test('nobody thanks you for the very thing they have just complained about, nor for how a car runs that limps', () => {
  assert.ok(counted.thanked > 5, `${counted.thanked}`);
  assert.deepEqual([...wrong.thanks], []);
});

test('nobody passes on that a car runs like new on a day on which it doesn\'t drive', () => {
  assert.ok(counted.praised > 20, `${counted.praised}`);
  assert.deepEqual([...wrong.praise], []);
});

test('whoever hears "That was me" knows whether their car stands here', () => assert.deepEqual([...wrong.own], []));

test('a scene waits for what it is about', () => {
  const about = aboutOf({ seed: 1, clock: { day: 5, minute: 1140 }, jobs: [], people: {}, desk: { due: [] }, days: { number: 0, callers: [], cars: {}, stage: 'shut' } } as unknown as Game['state'],
    { who: 'sabri', job: null }, people, 'sun');
  const is = (id: SceneId, around: Partial<About['around']>, weather: Weather = 'sun'): boolean =>
    nextScene([id], { ...about, weather, around: { ...about.around, ...around } }, {}) === id;
  assert.ok(!is('sabri.quiet.8', {}) && is('sabri.quiet.8', { car: true }));
  assert.ok(!is('sabri.plain.1', { degrees: 30 }) && is('sabri.plain.1', { degrees: 4 }));
  assert.ok(!is('sabri.rain.1', {}) && is('sabri.rain.1', {}, 'rain'));
  assert.ok(!is('sabri.chalk.6', { gone: ['fikret'] }) && is('sabri.chalk.6', { gone: ['fikret', 'hayri'] }));
  assert.ok(!is('sabri.evening.4', { said: ['new'] }) && is('sabri.evening.4', { said: ['new'], untrue: ['patch'] }));
});
