/** Hayri's notebook: whether the seven mornings in it are true, and whether they are a clue. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page } from '../../src/content/words/index.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { loadGame, notes, runFor } from '../../src/sim/index.ts';
import type { CauseId, PersonId, Row, Weather } from '../../src/sim/index.ts';
import { notice } from '../../src/sim/people/notice.ts';
import { live } from '../../src/sim/people/notes.ts';
import type { Morning } from '../../src/sim/people/notes.ts';
import { lied } from './scene.ts';
import { DRY, shop } from './shop.ts';
import type { Shop } from './shop.ts';

const { people, drivers } = demirkuyu;
const [HOT, COOL, FROST]: Weather[] = [{ day: 31, night: 19, rain: 0 }, { day: 15, night: 7, rain: 0 }, { day: 1, night: -5, rain: 0 }];
const [WET, POURS]: Weather[] = [{ day: 15, night: 7, rain: 0.6 }, { day: 15, night: 7, rain: 1 }];

/** Somebody's car with something wrong with it, and a day on the road behind it. */
function owns(who: PersonId, cause: CauseId | null, seed = 1): Shop {
  const own = shop(seed);
  own.do({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: who, odo: 60_000 } });
  if (cause !== null) own.do({ type: 'car.break', car: 'car', cause });
  own.do({ type: 'car.age', car: 'car', days: 1, driver: people[who]!.driver!, weather: DRY });
  return own;
}
const isMorning = (row: Row): row is Morning => !('aside' in row);
const mornings = ({ game }: Shop, job = 1): Morning[] => notes(game.state, job).filter(isMorning);

/** What the same car does on such mornings, for the way somebody drives. */
type Week = ReturnType<typeof live>[];
const late = ({ began }: Week[number]): number => began ?? Infinity;
const lasts = ({ gone }: Week[number]): number => gone ?? Infinity;
const every = (week: Week, is: (one: Week[number]) => boolean): boolean => week.every(is);
const sounds = (kind: string) => ({ sign }: Week[number]): boolean => sign?.noise?.kind === kind;
/** Whatever the weather, from the key to the end. */
const steady = (kind: string) => (week: Week): boolean => every(week, (one) => sounds(kind)(one) && one.began === 0 && one.gone === null);
const onTheRoad = (kind: string, when: string) => (week: Week): boolean =>
  every(week, (one) => sounds(kind)(one) && one.began === null && one.sign!.when.includes(when as 'bends') && one.water === 0);

/** What has to be on the page for each fault, on a hot, a cool, a freezing, a wet and a pouring morning. */
const FITS: Record<CauseId, { who?: PersonId; fits(week: Week): boolean }> = {
  // It dries, and is quiet. When it rains it takes longer, or never is.
  belt_slack: { fits: (week) => every(week, (one) => sounds('squeal')(one) && one.began === 0) && lasts(week[4]!) >= lasts(week[1]!) && lasts(week[4]!) > 2 },
  alt_bearing: { fits: (week) => steady('growl')(week) && every(week, ({ water }) => water === 0) },
  // The same noise, and water. That tells one bearing from the other.
  pump_bearing: { fits: (week) => steady('growl')(week) && every(week, ({ water }) => water > 0) },
  clamp_dirty: { fits: (week) => week.filter(({ sign }) => sign?.what === 'start').length >= 3 },
  plug_fouled: { fits: steady('miss') },
  // Damp gets in where it is cracked.
  lead_cracked: { fits: (week) => every([week[3]!, week[4]!], ({ sign }) => sign !== null) && late(week[4]!) <= late(week[1]!) && every(week, ({ water }) => water === 0) },
  // It has to get hot before it lets go, and in the cold that takes longer.
  hose_split: { fits: (week) => every(week, (one) => late(one) >= 1 && one.water >= 1) && week[0]!.sign !== null && late(week[2]!) >= late(week[0]!) },
  // Nobody hears a hose begin to go. They only fill up more than they used to.
  hose_begun: { fits: (week) => every(week, ({ sign, water }) => sign === null && water > 0.5) },
  // It takes a hill. Whoever only goes to the baker's never knows.
  cap_weak: { who: 'bayram', fits: (week) => week.some(({ sign, water, began }) => sign?.what === 'steam' ? late({ began } as Week[number]) > 1 : water > 0) },
  // Metal grows when it is hot, and closes the gap.
  manifold_leak: { fits: (week) => every(week, (one) => sounds('tick')(one) && one.began === 0 && lasts(one) <= 3) },
  // No sky changes anything about it.
  points_worn: { fits: (week) => every(week, ({ sign }) => sign?.what === 'flat' || (sign?.what === 'start' && sign.key === 'long')) },
  vacuum_leak: { fits: (week) => every(week, (one) => steady('hiss')([one]) || (one.sign?.what === 'limp' && one.sign.when.includes('standing'))) },
  hanger_broken: { fits: onTheRoad('clunk', 'bumps') },
  boot_roller: { fits: onTheRoad('clunk', 'bends') },
  // From the moment the wheels go round, whatever the sky does.
  tins_tied: { fits: (week) => every(week, (one) => sounds('rattle')(one) && late(one) <= 1 && one.gone === null) },
  loose_tin: { fits: onTheRoad('rattle', 'speed') },
  tool_left: { fits: onTheRoad('clunk', 'stopping') },
  tappet_loose: { fits: steady('tick') },
};

for (const cause of Object.keys(demirkuyu.causes).filter((one) => !one.includes(' '))) {
  test(`the mornings with ${cause} say what is wrong`, () => {
    assert.ok(FITS[cause] !== undefined, 'nobody has said what this looks like in a notebook');
    const { who = 'hayri', fits } = FITS[cause];
    const { driver, way } = people[who]!;
    for (let seed = 1; seed <= 5; seed++) {
      const { game } = owns(who, cause, seed);
      const run = runFor(game.state.cars['car']!, game.content);
      const about = notice(run, drivers[driver!]!, []);
      const week = [HOT, COOL, FROST, WET, POURS].map((weather) => live(run, { ...drivers[driver!]!, tops: true }, way, weather!, about));
      assert.ok(fits(week), `seed ${seed}: ${JSON.stringify(week.map(({ sign, ...one }) => ({ what: sign?.what, noise: sign?.noise?.kind, when: sign?.when, ...one })))}`);
    }
  });
}

test('seven mornings with their dates, and one line that has nothing to do with the car', () => {
  const own = owns('hayri', 'hose_split');
  while (own.game.state.clock.day < 27) own.do({ type: 'clock.sleep' });
  own.do({ type: 'job.open', car: 'car', since: 7 });
  const rows = notes(own.game.state, 1);
  assert.equal(rows.length, 8);
  assert.equal(rows.filter((row) => 'aside' in row).length, 1);
  assert.deepEqual(mornings(own).map(({ date }) => date.day), [15, 16, 17, 18, 19, 20, 21]);
  assert.ok(mornings(own).every(({ sign, place, water }) => sign !== null && place !== null && water > 0));
  assert.equal(page(rows, 'hayri').length, 8);
});

test('places stay where they are: on every page the school is as far out as on the others', () => {
  const found = new Map<string, Set<number>>();
  for (const seed of [1, 2, 3]) for (const cause of ['lead_cracked', 'hose_split', 'manifold_leak']) for (const day of [11, 32]) {
    const own = owns('hayri', cause, seed);
    while (own.game.state.clock.day < day) own.do({ type: 'clock.sleep' });
    own.do({ type: 'job.open', car: 'car', since: 7 });
    for (const { began, gone, place } of mornings(own)) {
      if (place !== null) found.set(place, (found.get(place) ?? new Set()).add(began === null || began === 0 ? gone! : began));
    }
  }
  assert.ok(found.size >= 3, [...found.keys()].join());
  for (const [place, minutes] of found) assert.equal(minutes.size, 1, `${place}: ${[...minutes].join()}`);
});

test('what stands there is true: before it began there was nothing, and what you do to the car now changes no line', () => {
  const own = owns('hayri', 'belt_slack');
  own.do({ type: 'job.open', car: 'car', since: 3 });
  const rows = mornings(own);
  assert.deepEqual(rows.map(({ sign }) => sign !== null), [false, false, false, false, true, true, true]);
  // The first morning there is was a Monday, and before that there was a Sunday.
  assert.deepEqual(rows.map(({ date }) => date.weekday), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(rows.at(-1)!.sign!.noise!.kind, own.game.state.jobs[0]!.signs[0]!.noise!.kind);
  own.do({ type: 'car.break', car: 'car', cause: 'hose_split' });
  assert.deepEqual(mornings(own), rows);
  // A sound car has nothing to write about.
  const sound = owns('hayri', null);
  sound.do({ type: 'job.open', car: 'car', since: 7 });
  assert.ok(mornings(sound).every(({ sign, water }) => sign === null && water === 0));
});

test('whoever is back shows you the mornings since you had it', () => {
  const one = lied('hayri');
  for (let n = 0; n < 4; n++) one.do({ type: 'clock.sleep' });
  one.back();
  assert.equal(mornings(one.own, 2).length, 3);
  assert.deepEqual(notes(one.state, 1), [], 'the page of a job that is over is still about');
});

test('nobody else has it written down', () => {
  for (const who of Object.keys(people).filter((one) => people[one]!.driver !== null && people[one]!.witness.when < 1)) {
    const own = owns(who, 'belt_slack');
    own.do({ type: 'job.open', car: 'car' });
    assert.deepEqual(notes(own.game.state, 1), [], who);
  }
});

test('a save keeps the page, and a save from before all this gets on without it', () => {
  const own = owns('hayri', 'belt_slack');
  own.do({ type: 'job.open', car: 'car', since: 3 });
  const json = own.game.save();
  assert.deepEqual(notes(loadGame(demirkuyu, json).state, 1), notes(own.game.state, 1));
  const old = JSON.parse(json) as Record<string, unknown>;
  assert.ok('echo' in old);
  delete old['echo'];
  const game = loadGame(demirkuyu, JSON.stringify(old));
  assert.deepEqual(notes(game.state, 1), []);
  game.dispatch({ type: 'job.claim', job: 1, slot: 'belt', action: 'replace', price: 30 });
  for (let n = 0; n < 5; n++) game.dispatch({ type: 'clock.sleep' });
});
