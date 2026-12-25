/**
 * The echo: who thanks you, for what, and what else gets back to you. The two that matter most are that
 * thanks don't know the truth, and that nothing you are told gives away what nobody has found out.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import type { GameEvent, PersonId } from '../../src/sim/index.ts';
import { cars } from '../../src/sim/car/module.ts';
import { clock } from '../../src/sim/clock.ts';
import { days } from '../../src/sim/day/module.ts';
import { drive } from '../../src/sim/drive/module.ts';
import { start } from '../../src/sim/game.ts';
import type { Module } from '../../src/sim/game.ts';
import type { Game } from '../../src/sim/index.ts';
import { job } from '../../src/sim/job/module.ts';
import { listen, overTea } from '../../src/sim/people/hearsay.ts';
import type { Action, Sentence } from '../../src/sim/people/lines.ts';
import type { Sign, SignKind } from '../../src/sim/people/notice.ts';
import { people } from '../../src/sim/people/module.ts';
import type { Told } from '../../src/sim/people/talk.ts';
import type { Here } from '../../src/sim/people/tally.ts';
import { asSaid, pick } from '../../src/sim/people/thanks.ts';
import type { Left, Street } from '../../src/sim/people/thanks.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import { sow, stream } from '../../src/sim/rng.ts';
import { LEAD, Scene } from './scene.ts';
import type { Setting } from './scene.ts';
import { shop } from './shop.ts';

type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
const all = <T extends GameEvent['type']>(one: Scene, type: T): Of<T>[] => one.own.heard.filter((event): event is Of<T> => event.type === type);

/** What an owner feels in the car, and what is told in a night, without the drive and without the night. */
interface Stand {
  state: object;
  command: { type: 'stand.says'; event: Felt } | { type: 'stand.night'; told: Told[] } | { type: 'stand.tea' };
  event: Felt;
  content: object;
}
type Felt = Of<'job.felt'>;
const stand: Module<Stand> = {
  name: 'stand',
  init: () => ({}),
  commands: {
    'stand.says': (game, { event }) => game.emit(event),
    'stand.night': (game, { told }) => listen(game as unknown as Here, told),
    'stand.tea': (game) => overTea(game as unknown as Here),
  },
};
const sign = (what: SignKind): Sign => ({ what, strength: 1, when: ['always'], minutes: null, share: 1 });
const says = (one: Scene, event: Felt): void => one.do({ type: 'stand.says', event } as never);

/** A shop with that in it. */
function open(who: PersonId, setting: Setting = {}): Scene {
  const one = Object.create(Scene.prototype) as Scene;
  const game = start([clock, cars, job, people, drive, days, stand], demirkuyu, setting.seed ?? 1) as unknown as Game;
  Object.assign(one, { own: shop(1, game), who, car: `${who}s` });
  one.do({ type: 'car.arrive', car: { id: one.car, model: 'keklik', owner: who, odo: 60_000 } });
  one.do({ type: 'car.break', car: one.car, cause: LEAD });
  one.do({ type: 'car.age', car: one.car, days: 1, driver: 'hayri', weather: [{ day: 24, night: 14, rain: 0 }] });
  one.back();
  return one;
}

/** Hands it over with a new lead, or with tape and the same words. */
function served(who: PersonId, really: boolean, { say = 'new', setting }: { say?: Sentence; setting?: Setting } = {}): Scene {
  const one = open(who, setting);
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 30);
  one.alone();
  if (really) one.mend(LEAD, slot);
  else one.botch(LEAD, slot);
  one.say(say);
  return one;
}

/** Somebody else's car is on the ramp all day, so everybody finds you with your arms in it. */
function busy(one: Scene): void {
  one.do({ type: 'car.arrive', car: { id: 'other', model: 'keklik', owner: 'salih', odo: 60_000 } });
  one.do({ type: 'job.open', car: 'other', who: 'salih' });
  one.do({ type: 'job.claim', job: one.state.jobs.at(-1)!.id, slot: 'belt', action: 'replace', price: 40 });
  while (one.state.jobs.at(-1)!.stage === 'haggle') one.do({ type: 'job.shake', job: one.state.jobs.at(-1)!.id, move: 'clap', on: 'theirs' });
}

/** Days go by, and nobody drives. */
function pass(one: Scene, count: number): void {
  for (let n = 0; n < count; n++) {
    one.do({ type: 'clock.sleep' });
    for (let hour = 8; hour < 18; hour++) {
      one.own.game.tick(1 / 120);
      one.do({ type: 'clock.wait', minutes: 60 });
    }
    one.own.game.drain();
  }
}

const echoes = (one: Scene): unknown[] => one.own.heard.filter(({ type }) => type.startsWith('echo.'))
  .concat(one.said().filter(({ line }) => line.startsWith('thanks.') || line === 'arrive.heard' || line === 'street.seref'));

// ——— Thanks don't know the truth ———

test('whoever picks the thanks can\'t look at what is true', () => {
  const knows = ['id', 'who', 'car', 'claim', 'said', 'paid', 'signs'];
  const blind = <T extends object>(what: T): T => new Proxy(what, {
    get(target, key) {
      assert.ok(knows.includes(String(key)), `it asks for ${String(key)}`);
      return Reflect.get(target, key) as unknown;
    },
  });
  const street: Street = {
    number: 3, lately: [], characterOf: (who) => demirkuyu.people[who]!, isAway: () => false, drives: () => true, friendOf: () => 'melek', isMute: false,
  };
  const [honest, lie] = [served('hayri', true).job, served('hayri', false).job];
  for (let seed = 0; seed < 40; seed++) {
    const of = (one: typeof honest): Left => asSaid(blind(one), 1, { what: 'daily', until: null }, stream({ echo: sow(seed, 'echo') }, 'echo'));
    assert.deepEqual(of(lie), of(honest));
    for (const isMute of [true, false]) {
      for (const spoken of [true, false]) assert.deepEqual(pick([of(lie)], { ...street, isMute }, spoken), pick([of(honest)], { ...street, isMute }, spoken));
    }
  }
});

test('a lie that nobody has found sounds exactly like good work, for a week and in every way', () => {
  let ways = 0;
  for (const who of ['hayri', 'salih', 'zeki', 'bayram', 'anahit', 'onur', 'perihan'] as const) {
    const [honest, lie] = [true, false].map((really) => {
      const one = served(who, really);
      busy(one);
      pass(one, 5);
      return one;
    }) as [Scene, Scene];
    assert.ok(lie.state.jobs[0]!.truth.some(({ what }) => what === 'patch'));
    // Whoever has seen it by now is somebody else. Perihan Hanım has, and doesn't move a brow.
    if (who !== 'perihan' && lie.state.jobs[0]!.truth.some(({ known }) => known.length > 0)) continue;
    assert.deepEqual(echoes(lie), echoes(honest), who);
    ways += echoes(lie).length;
  }
  assert.ok(ways > 5, `only ${ways}`);
});

test('they thank you for what you said: a repair, a patch you owned up to, nothing at all, and no charge', () => {
  const thanks = (say: Sentence, action: Action = 'replace') => {
    const one = open('hayri');
    const slot = one.slot(LEAD);
    one.look(slot);
    one.agree(action === 'nothing' ? null : slot, action, action === 'nothing' ? 10 : 30);
    one.mend(LEAD, slot);
    one.say(say);
    one.state.echo.out[0]!.quiet = false;
    busy(one);
    pass(one, 3);
    const line = one.find('thanks.says')!;
    const [event] = all(one, 'echo.thanks');
    assert.deepEqual([event!.part, event!.action, event!.say, event!.how, event!.car], [line.part, line.action, say, 'crosses', one.car]);
    return line;
  };
  assert.deepEqual([thanks('new').why, thanks('new').part], ['work', 'lead']);
  assert.equal(thanks('holds').why, 'holds');
  assert.equal(thanks('new', 'nothing').why, 'nothing');
  assert.equal(thanks('free').why, 'free');
});

test('they say so if it got them where they had to be', () => {
  const one = served('anahit', true);
  Object.assign(one.state.echo.out[0]!, { quiet: false, need: 'trip', until: one.state.clock.day });
  busy(one);
  pass(one, 3);
  assert.equal(one.find('thanks.says')!.need, 'trip');
});

// ——— The answer ———

/** Hayri Bey stands there and thanks you for tape. */
function thanked(): Scene {
  const one = served('hayri', false);
  one.state.echo.out[0]!.quiet = false;
  busy(one);
  for (let n = 0; n < 3 && one.state.echo.here === null; n++) {
    one.do({ type: 'clock.sleep' });
    for (let turns = 0; turns < 60 && one.state.echo.here === null; turns++) {
      one.do({ type: 'clock.wait', minutes: 10 });
      one.own.game.tick(1 / 120);
      one.own.game.drain();
    }
  }
  assert.equal(one.state.echo.here!.who, 'hayri');
  return one;
}

test('a nod to thanks that aren\'t yours comes back with the lie', () => {
  const found = (nod: boolean): { word: number; one: Scene } => {
    const one = thanked();
    if (nod) one.do({ type: 'echo.answer', how: 'nod' });
    one.do({ type: 'job.look', car: one.car, by: 'cengiz', via: 'mechanic' });
    return { word: one.person.word, one };
  };
  const [nodded, silent] = [found(true), found(false)];
  assert.ok(nodded.word < silent.word, `${nodded.word} and ${silent.word}`);
  assert.equal(nodded.one.state.talk.stories.find(({ kind }) => kind === 'lie')!.thanked, true);
  const { desk } = nodded.one.state;
  while (!desk.due.some(({ day }) => day <= nodded.one.state.clock.day)) nodded.one.do({ type: 'clock.sleep' });
  nodded.one.back();
  nodded.one.own.game.tick(1 / 120);
  nodded.one.own.game.drain();
  assert.ok(nodded.one.find('comeback.thanked') !== undefined);
  assert.throws(() => nodded.one.do({ type: 'echo.answer', how: 'nod' }), /stands/);
});

test('"that was me" across the street: they know it from you, and bring the car the next morning', () => {
  const one = thanked();
  const slot = one.job.claim!.slot!;
  const { word } = one.person;
  one.do({ type: 'echo.answer', how: 'own' });
  assert.deepEqual(one.find('own.hears'), { part: 'lead', what: 'patch', mended: false, here: false, action: 'replace', grade: null });
  assert.deepEqual([one.known(), one.job.outcome, one.state.echo.here], [['patch'], 'found out', null]);
  assert.ok(all(one, 'truth.out').every(({ via, who }) => via === 'told' && who === 'hayri'));
  assert.ok(!one.state.talk.stories.some(({ kind }) => kind === 'lie'), 'nobody else has heard of it');
  const [due] = one.state.desk.due;
  assert.deepEqual([due!.asked, due!.slot, due!.wants, due!.day], [true, slot, 'fix', one.state.clock.day + 1]);

  // There is nothing to talk about, and it costs less than if somebody else had told him.
  const found = thanked();
  found.do({ type: 'job.look', car: found.car, by: 'cengiz', via: 'mechanic' });
  for (const each of [one, found]) {
    while (!each.state.desk.due.some(({ day }) => day <= each.state.clock.day)) each.do({ type: 'clock.sleep' });
    each.back();
    if (each === found) each.amends('fix');
    each.fit(slot);
    each.hand('new');
    assert.deepEqual([each.job.stage, each.state.jobs[0]!.outcome], ['done', 'settled']);
  }
  assert.ok(!one.said().some(({ line }) => line.startsWith('comeback.')));
  assert.ok(one.person.word > found.person.word + 0.1, `${one.person.word} and ${found.person.word}`);
  assert.ok(one.person.word < word, 'and it is still no good thing to have done');
});

test('you can give the money back on the spot instead', () => {
  const one = thanked();
  one.do({ type: 'echo.answer', how: 'own' });
  one.amends('money', 1);
  assert.deepEqual([one.job.outcome, one.state.desk.due], ['settled', []]);
});

test('with nothing to own up to, they look at the car, and that is all', () => {
  const one = thanked();
  const before = structuredClone([one.person, one.state.desk, one.state.jobs, one.state.talk]);
  one.do({ type: 'echo.answer', how: 'own', slot: 'radiator' });
  assert.equal(one.find('own.hears')!.what, 'nothing');
  assert.deepEqual([one.person, one.state.desk, one.state.jobs, one.state.talk], before);
});

test('you can only say it to somebody who stands there', () => {
  const one = thanked();
  const slot = one.job.claim!.slot!;
  one.state.echo.here!.who = 'fikret';
  assert.throws(() => one.do({ type: 'job.own', job: 1, slot }), /gone home/);
  one.state.echo.here = null;
  assert.throws(() => one.do({ type: 'job.own', job: 1, slot }), /gone home/);
  assert.deepEqual(one.known(), []);
  // Whoever is here with their car again hears it as part of that.
  one.back();
  one.state.echo.here = { job: 1, who: 'hayri', until: null };
  one.do({ type: 'echo.answer', how: 'own' });
  assert.deepEqual([one.job.back, one.job.owes, one.state.desk.due], [1, [slot], []]);
});

test('what you broke and mended nobody would ever have known, and telling them is worth more than any bill you didn\'t write', () => {
  const one = open('hayri');
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 30);
  one.alone();
  one.mend(LEAD, slot);
  one.strip('earth_body');
  one.act({ type: 'bolt.fit', bolt: 'earth_body' }, { type: 'bolt.turn', bolt: 'earth_body', to: 1 });
  one.say('new');
  assert.deepEqual(one.gaps, []);
  one.state.echo.here = { job: 1, who: 'hayri', until: null };
  const { word } = one.person;
  one.do({ type: 'echo.answer', how: 'own', slot: 'earth_strap' });
  assert.deepEqual(one.find('own.hears'), { part: 'strap', what: 'broken', mended: true, here: false, action: null, grade: null });
  const free = open('hayri');
  const before = free.person.word;
  free.say('free');
  assert.ok(one.person.word - word > free.person.word - before);
  assert.deepEqual([one.state.echo.out, one.state.desk.due], [[], []]);
});

test('they go on, if you say nothing', () => {
  const one = thanked();
  one.do({ type: 'clock.wait', minutes: TUNE.echo.stands });
  one.own.game.tick(1 / 120);
  assert.equal(one.state.echo.here, null);
});

// ——— Who doesn't thank you ———

test('whoever has something to complain about doesn\'t thank you for it', () => {
  const worse = served('hayri', true);
  says(worse, { type: 'job.felt', job: 1, who: 'hayri', better: [], worse: [sign('steam')] });
  assert.deepEqual([worse.state.echo.out, worse.state.talk.stories], [[], []]);
  const better = served('hayri', true);
  says(better, { type: 'job.felt', job: 1, who: 'hayri', better: [sign('start')], worse: [] });
  assert.equal(better.state.echo.out[0]!.gone, 'start');

  // Gülizar has heard it in your voice, and says so. Then nobody hears good things about it from her.
  const heard = served('gulizar', false);
  assert.ok(heard.find('hand.senses') !== undefined && heard.state.echo.out[0]!.quiet);
  assert.ok(!heard.state.talk.stories.some(({ kind }) => kind === 'praise'));
  // Perihan Hanım has heard it as well. You don't see it now, and you don't see it later.
  const poker = served('perihan', false);
  assert.ok(poker.job.doubt === 1 && poker.find('hand.senses') === undefined);
  assert.deepEqual(poker.state.echo.out, served('perihan', true).state.echo.out);
});

test('whoever has just found one thing out doesn\'t hoot about the other', () => {
  const one = served('hayri', false);
  const { echo, jobs } = one.state;
  for (const [id, who] of [[50, 'hayri'], [51, 'salih']] as const) {
    jobs.unshift({ ...structuredClone(one.job), id, who, car: `another of ${who}`, truth: [] });
    echo.out.push({ ...echo.out[0]!, job: id, who });
  }
  one.do({ type: 'job.look', car: one.car, by: 'cengiz', via: 'mechanic' });
  assert.ok(all(one, 'truth.out').some(({ who }) => who === 'hayri'));
  assert.deepEqual(echo.out.map(({ who }) => who), ['salih']);
});

// ——— With the first tea ———

test('if two things went wrong in a night, Şeref has the worse one today and the other one tomorrow', () => {
  const one = served('adem', false);
  const first = one.job;
  for (const [i, who] of ['nevzat', 'bayram', 'fikret'].entries()) one.state.jobs.push({ ...structuredClone(first), id: first.id + 1 + i, who, car: `${who}s` });
  const told = (job: number, whom: PersonId, kind: Told['story']['kind'], from: PersonId): Told => ({
    from, to: 'seref', detail: 0.9, story: { id: 100 + job, kind, job, whom, day: one.state.clock.day, settled: false },
  });
  const night = (some: Told[]): void => one.do({ type: 'stand.night', told: some } as never);
  const tea = (): number[] => {
    const before = all(one, 'echo.heard').length;
    one.do({ type: 'stand.tea' } as never);
    return all(one, 'echo.heard').slice(before).map(({ job }) => job);
  };
  const [adem, nevzat, bayram, fikret] = [0, 1, 2, 3].map((more) => first.id + more) as [number, number, number, number];
  night([told(nevzat, 'nevzat', 'lie', 'cengiz'), told(adem, 'adem', 'denied', 'adem'), told(fikret, 'fikret', 'held', 'fikret')]);
  assert.deepEqual(tea(), [adem]);
  // Nothing new the night after, and by then the street may have forgotten it.
  night([]);
  assert.deepEqual(tea(), [nevzat]);
  night([]);
  assert.deepEqual(tea(), [], 'good news doesn\'t wait');
  // What you have put right in the meantime he keeps to himself.
  night([told(nevzat, 'nevzat', 'denied', 'cengiz'), told(bayram, 'bayram', 'lie', 'bayram')]);
  tea();
  for (const kept of one.state.echo.tea) kept.story.settled = true;
  night([]);
  assert.deepEqual(tea(), []);
  // And what has waited once and is still not the worst is old by then.
  night([told(nevzat, 'nevzat', 'failed', 'cengiz'), told(bayram, 'bayram', 'insult', 'bayram')]);
  assert.deepEqual(tea(), [nevzat]);
  night([told(fikret, 'fikret', 'danger', 'fikret')]);
  assert.deepEqual(tea(), [fikret]);
  night([]);
  assert.deepEqual(tea(), []);
});

test('after two mornings with something about you there is one with only tea, and what he had is still there the next', () => {
  const one = served('adem', false);
  const first = one.job;
  const day = one.state.clock.day;
  const lie = (job: number, detail = 0.9): Told => ({ from: 'cengiz', to: 'seref', detail, story: { id: 100 + job, kind: 'lie', job, whom: 'adem', day, settled: false } });
  const { number } = one.state.echo;
  const mornings = [1, 2, 3, 4, 5, 6, 7].map((more) => {
    one.state.jobs.push({ ...structuredClone(first), id: first.id + more });
    // There is something new about you every night.
    one.do({ type: 'stand.night', told: [lie(first.id + more, 0.9 - more / 100)] } as never);
    one.state.echo.number = number + more;
    const before = all(one, 'echo.heard').length;
    one.do({ type: 'stand.tea' } as never);
    return all(one, 'echo.heard').slice(before).map(({ job }) => job - first.id);
  });
  assert.deepEqual(mornings.map((told) => told.length), [1, 1, 0, 1, 1, 0, 1]);
  assert.deepEqual(mornings.slice(0, 4), [[1], [2], [], [3]]);
});

// ——— On the road ———

test('after a silent car somebody with a mouth or a horn goes first, and the next silent one comes after them', () => {
  const order = (others: Partial<Left>[], more: (one: Scene) => void = () => {}): string[] => {
    const one = served('hayri', true);
    // The morning has been, and has made its plans.
    one.own.game.tick(1 / 120);
    const { echo } = one.state;
    const mine = { ...echo.out[0]!, due: echo.number, quiet: true };
    echo.out = [mine, ...others.map((other, i) => ({ ...mine, job: 50 + i, quiet: false, ...other }))];
    for (const { job, who } of echo.out.slice(1)) one.state.jobs.push({ ...structuredClone(one.job), id: job, who });
    echo.lately = [{ number: echo.number - 1, what: 'passes bayram' }];
    echo.next = [{ job: mine.job, way: 'passes', by: 'hayri', at: 0 }];
    more(one);
    busy(one);
    for (let n = 0; n < 12; n++) {
      one.do({ type: 'clock.wait', minutes: 2 });
      one.own.game.tick(1 / 120);
      one.own.game.drain();
    }
    return all(one, 'echo.thanks').map(({ how, by }) => `${by} ${how}`);
  };
  assert.deepEqual(order([]), ['hayri passes'], 'better a silent car than nothing');
  assert.deepEqual(order([{ who: 'salih' }]), ['salih leaves', 'hayri passes']);
  assert.deepEqual(order([{ who: 'fikret' }]), ['fikret crosses', 'hayri passes']);
  const yesterday = ({ state: { echo } }: Scene): void => { echo.lately.unshift({ number: echo.number - 1, what: 'crosses belt' }); };
  assert.deepEqual(order([{ who: 'fikret' }], yesterday), ['fikret hoots', 'hayri passes'], 'somebody has come over yesterday');
  assert.deepEqual(order([{ who: 'fikret', quiet: true }]), ['hayri passes'], 'he isn\'t one to say so');
  // He wouldn't say anything himself, but Melek Hanım knows.
  assert.deepEqual(order([], ({ state: { talk, people: all } }) => {
    talk.stories.push({ id: 77, kind: 'praise', job: 1, whom: 'hayri', day: 1, settled: false });
    all['melek']!.heard.push({ story: 77, from: 'hayri', day: 1, detail: 0.7 });
  }), ['melek friend']);
});
