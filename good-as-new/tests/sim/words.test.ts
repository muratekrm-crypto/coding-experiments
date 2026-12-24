/** What is told of a car: one or two plain sentences that hold every clue and never the answer. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { recount } from '../../src/content/cars/diary.ts';
import { describeCar, observe } from '../../src/sim/index.ts';
import type { CarRun, Mishap, SlotId, Spot, Test, Trouble } from '../../src/sim/index.ts';
import { CAUSES } from '../../tools/sim/fair.ts';
import { work } from '../../tools/sim/hands.ts';
import { arrive, bring, coldIdle, hotIdle, live, machine, RAIN } from '../../tools/sim/lab.ts';

const SPOTS: readonly Spot[] = ['front', 'left', 'right', 'cabin', 'under', 'rear'];
const { slots, nodes, tins } = cars.cars['keklik']!;
const TINS = tins.map(({ slot }) => slot);
const touch = (kind: 'heat' | 'buzz' | 'wet' | 'play' | 'look'): Test[] => Object.keys(slots).map((slot) => ({ kind, slot }));

/** Every kind of test. Whoever adds one is told by the compiler to add it here. */
const ALL: { [K in Test['kind']]: Extract<Test, { kind: K }>[] | Test[] } = {
  stand: SPOTS.map((from) => ({ kind: 'stand', from })),
  listen: SPOTS.map((from) => ({ kind: 'listen', from })),
  rod: Object.keys(nodes).map((at) => ({ kind: 'rod', at })),
  strip: Object.keys(nodes).map((at) => ({ kind: 'strip', at })),
  tea: [{ kind: 'tea' }],
  heat: touch('heat'), buzz: touch('buzz'), wet: touch('wet'), play: touch('play'), look: touch('look'),
  smell: [{ kind: 'smell' }],
  wipe: [{ kind: 'wipe' }],
  splash: [{ kind: 'splash' }],
  mist: [{ kind: 'mist' }],
  pull: [{ kind: 'pull' }],
  swap: [{ kind: 'swap', what: 'plug' }, { kind: 'swap', what: 'lead', mist: true }],
  press: [{ kind: 'press' }],
  beltoff: [{ kind: 'beltoff' }],
  spin: [{ kind: 'spin', slot: 'alternator' }, { kind: 'spin', slot: 'water_pump' }],
  squeeze: [{ kind: 'squeeze', slot: 'hose_top' }, { kind: 'squeeze', slot: 'hose_top', hot: true }],
  twist: [{ kind: 'twist', slot: 'clamp_pos' }, { kind: 'twist', slot: 'clamp_neg' }],
  jump: [{ kind: 'jump', over: 'clamps' }, { kind: 'jump', over: 'strap' }, { kind: 'jump', over: 'battery' }],
  rev: [{ kind: 'rev' }],
  overnight: [{ kind: 'overnight' }],
  dip: [{ kind: 'dip' }],
  clutch: [{ kind: 'clutch' }],
  key: [{ kind: 'key' }],
  lights: [{ kind: 'lights' }],
  feeler: [{ kind: 'feeler' }],
  warm: [{ kind: 'warm' }],
  wait: [{ kind: 'wait', minutes: 3 }],
  dash: [{ kind: 'dash' }],
  drive: [{ kind: 'drive' }, { kind: 'drive', place: 'grating' }, { kind: 'drive', place: 'quince' }],
  shake: ['tailpipe', 'hanger_2', ...TINS, 'battery'].map((slot) => ({ kind: 'shake', slot })),
  finger: TINS.map((slot) => ({ kind: 'finger', slot })),
  boot: [{ kind: 'boot' }],
  soap: ['vac_pipe', 'intake', 'manifold_gasket'].map((slot) => ({ kind: 'soap', slot })),
  pinch: [{ kind: 'pinch', slot: 'vac_pipe' }, { kind: 'pinch', slot: 'fuel_hose' }],
  dist: [{ kind: 'dist' }],
};

const tell = (run: CarRun, one: Test): string => cars.describe(observe(run, one));

/** Fails unless this is something one could read aloud. */
function plain(text: string, from: string): void {
  const sentences = text.split(/(?<=\.) (?=[A-Z])/);
  assert.ok(sentences.length <= 2 && text.length < 420, `${from}, too long: ${text}`);
  for (const one of sentences) assert.match(one, /^[A-Z].*[a-z0-9]\.$/, `${from}: ${text}`);
  assert.doesNotMatch(text, /undefined|NaN|Infinity|null|_| {2}|\d\.\d{3}|[.,;:] ?[.,;:]|\ba [aeio]/, `${from}: ${text}`);
}

/** Words that would be an answer instead of a clue. */
const ANSWERS = new RegExp([...CAUSES.map((cause) => cause.replace('_', '.')), 'fault', 'leak', 'fouled', 'broken', 'defect', 'repair'].join('|'), 'i');

test('every way of testing every car makes one or two plain sentences, and none names a fault', () => {
  for (const cause of [null, ...CAUSES]) {
    const stands = bring(cause, 3, 'bayram', 3);
    for (const run of [stands, hotIdle(stands)]) {
      for (const one of Object.values(ALL).flat()) {
        const text = tell(run, one);
        plain(text, `${cause}, ${JSON.stringify(one)}`);
        assert.doesNotMatch(text, ANSWERS);
      }
    }
  }
});

test('a tappet and a manifold in words: the same beat, another place, and another end', () => {
  const [tappet, manifold] = (['tappet_loose', 'manifold_leak'] as const).map((cause) => coldIdle(bring(cause, 1)));
  assert.match(tell(tappet!, { kind: 'rod', at: 'rocker' }), /sharp tick, one for every two marks/);
  assert.match(tell(tappet!, { kind: 'warm' }), /tick from the top of the engine, one for every two marks, unchanged/);
  assert.match(tell(manifold!, { kind: 'rod', at: 'manifold' }), /fuzzy tick, one for every two marks/);
  assert.match(tell(manifold!, { kind: 'warm' }), /tick from the right side of the engine, one for every two marks, (almost|now) gone/);
});

test('who stands somewhere else notices something else', () => {
  const run = hotIdle(bring('belt_slack', 1));
  const seen = new Set(SPOTS.map((from) => describeCar(run, from)));
  assert.equal(seen.size, SPOTS.length);
  assert.match(describeCar(run, 'front'), /squeal from the front of the engine.*black dust.*hot rubber/s);
  assert.match(describeCar(run, 'cabin'), /charge lamp glowing/);
  assert.doesNotMatch(describeCar(run, 'front'), /lamp|needle/);
  assert.match(describeCar(bring(null, 1), 'front'), /isn't running/);
});

test('a patched part shows with what, and how it is doing', () => {
  const game = arrive(3);
  work(game, { type: 'patch.put', slot: 'lead_2', material: 'tape', place: 'tube', care: 0.9 });
  const look = () => tell(machine(game), { kind: 'look', slot: 'lead_2' });
  assert.match(look(), /insulating tape round it, holding well/);
  live(game, 'fikret', 3, RAIN);
  assert.match(look(), /insulating tape round it, no longer holding/);
});

const spec = cars.cars['keklik']!;
const trouble = (what: Mishap, more: Partial<Trouble> = {}): Trouble =>
  ({ what, day: 3, km: 11.2, rain: true, driven: 40, times: 1, last: 3, then: 'drove on', ...more });

test('the diary of a taped lead', () => {
  assert.equal(
    recount(trouble({ type: 'patch.failed', slot: 'lead_2', material: 'tape', why: 'water' }), spec),
    'Plug lead 2: the insulating tape let go in the wet, on day 3 after 11 km, in the rain; they drove on.',
  );
  assert.equal(
    recount(trouble({ type: 'cylinder.dead', slot: 'plug_2', cylinder: 2 }, { rain: false, times: 4, last: 6, then: 'got help' }), spec),
    'Cylinder 2 went dead, its plug soaked, on day 3 after 11 km, 4 times until day 6; somebody had to push.',
  );
});

test('every trouble of three weeks with every cause and patch can be told', () => {
  const kinds = new Set<Mishap['type']>();
  const slot: SlotId = 'hose_top';
  for (const cause of CAUSES) {
    for (const driver of ['fikret', 'bayram']) {
      const game = arrive(5);
      game.dispatch({ type: 'car.break', car: 'car', cause });
      work(game, { type: 'patch.put', slot, material: 'tape', place: 'tube', care: 0.9 });
      for (const one of live(game, driver, 21, RAIN)) {
        kinds.add(one.what.type);
        plain(recount(one, spec), one.what.type);
      }
    }
  }
  for (const type of ['patch.failed', 'engine.boiled', 'cylinder.dead', 'fluid.topped', 'start.failed'] as const) assert.ok(kinds.has(type), type);
});
