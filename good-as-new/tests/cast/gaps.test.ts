/**
 * You get up from an engine with somebody beside you, or you go through where somebody stands. Nobody shuts you in,
 * nobody holds you up, and you never look at the inside of a head.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { ActId } from '../../src/content/story/acts.ts';
import type { SpotId } from '../../src/content/story/places.ts';
import type { PersonId } from '../../src/sim/index.ts';
import { PERSON } from '../../src/world/camera/walker.ts';
import { movementOf } from '../../src/world/scenes/cast/movement.ts';
import type { Performer } from '../../src/world/scenes/cast/performer.ts';
import type { Directs } from '../../src/world/scenes/cast/troupe.ts';
import { plays, TEMPERS } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare, POSE } from './bare.ts';

type Place = readonly [x: number, z: number];
const on = ([x, z]: Place): Vector3 => new Vector3(x, 0, z);

interface Limits {
  /** Seconds that somebody may cost you on two metres. */
  readonly lost: number;
  /** Metres between your eye and the middle of a head. */
  readonly near: number;
}
const LIMITS: Limits = { lost: 1, near: 0.35 };
/** Round the nose of the car you go round a corner, and before you turn nobody knows where you are going. */
const CORNER: Limits = { lost: 1.5, near: 0.34 };
const limits = (gap: string): Limits => (gap === 'round the nose' ? CORNER : LIMITS);
const TWO = 2;

interface Walked {
  /** Seconds. */
  readonly lost: number;
  readonly near: number;
  readonly there: boolean;
}

/** With a key held down, along the way that is there without people. Null if there is none. */
function walks(bare: Bare, from: Place, to: Place, pass: () => void): Walked | null {
  const way = bare.ways.yours(on(from), on(to), []);
  if (way === null) return null;
  bare.you.set(from[0], PERSON.eyes, from[1]);
  bare.stays = to;
  bare.strides(way.points.slice(1));
  const track = [{ at: 0, far: 0 }];
  const was = new Vector3();
  let [at, far, lost, near] = [0, 0, 0, Infinity];
  while (!bare.there && at < 15) {
    was.copy(bare.you);
    pass();
    at += POSE;
    far += was.distanceTo(bare.you);
    track.push({ at, far });
    const since = track.findLast((one) => one.far <= far - TWO) ?? track[0]!;
    lost = Math.max(lost, at - since.at - (far - since.far) / PERSON.speed);
    for (const [who, { plays: { now } }] of bare.troupe.all) if (!now.rides) near = Math.min(near, bare.you.distanceTo(bare.troupe.face(who)!));
  }
  return { lost, near, there: bare.there };
}

const wrong = ({ lost, near, there }: Walked, may = LIMITS): string | null =>
  (!there ? 'doesn\'t get there' : lost > may.lost ? `loses ${lost.toFixed(1)} s` : near < may.near ? `sees a head from ${near.toFixed(2)} m` : null);

/** A shop with a car in it, and nobody who says what happens but the test. */
async function shop(): Promise<{ bare: Bare; pass: () => void; asks: (who: PersonId, does: ActId, at: SpotId, looks: string | null) => void }> {
  const bare = await Bare.on(new Stage(1));
  bare.parks();
  const story = { now: 1, bodies: {}, runs: [], mouth: { now: null } };
  let people: Directs['people'] = [];
  return {
    bare,
    pass: () => {
      bare.walks();
      bare.troupe.pass(POSE, { people, story: story as unknown as Directs['story'], facts: { open: true, number: 1 } });
      story.now += POSE;
    },
    asks: (who, does, at, looks) => {
      people = [...people.filter((one) => one.who !== who), { who, does, at, with: null, looks, says: null, since: story.now }] as Directs['people'];
    },
  };
}

/** What somebody is at when you want to go: something in his hand for you, a word, a finger, money, tea, nothing. */
const AT_IT: Readonly<Record<string, readonly [PersonId, ActId]>> = {
  'holds something out': ['hayri', 'hayri.handkerchief'], 'offers seeds': ['fikret', 'fikret.crowded'], talks: ['fikret', 'any.says'], points: ['sabri', 'sabri.not him'],
  'stands there': ['hayri', 'any.stands'], pays: ['hayri', 'any.pays'], drinks: ['sabri', 'sabri.cold tea'], 'stands there in white': ['bride', 'any.says'],
};
const OUT: Readonly<Record<string, Place>> = { 'out of the gate': [0.2, 5.1], 'to the back': [1.9, -5.2] };

/** Where you lean in, or stand about, between things. */
const WHERE: Readonly<Record<string, Place>> = {
  'over the engine from the right': [1.45, -0.95], 'over it from the left': [-1.45, -0.95], 'at the nose': [0.1, -2.75], 'between trolley and bench': [1.75, -2.6],
  'at the bench': [1.7, -1.9], 'by the stool': [1.3, 1.6], 'at the tail': [0.95, 3], 'in the gate': [0.4, 4.7],
};

for (const [name, where] of Object.entries(WHERE)) test(`whoever comes to you doesn't shut you in: ${name}`, async () => {
  const found: string[] = [];
  for (const [what, [who, does]] of Object.entries(AT_IT)) for (const [out, to] of Object.entries(OUT)) {
    const { bare, pass, asks } = await shop();
    bare.stays = where;
    bare.you.set(where[0], PERSON.eyes, where[1]);
    asks(who, 'any.stands', 'gate', null);
    for (let i = 0; i < 24; i++) pass();
    asks(who, does, 'you', 'you');
    const { plays: he } = bare.troupe.all.get(who)!;
    for (let i = 0; i < 30 / POSE && he.now.stage !== 'does' && he.now.stage !== 'rests'; i++) pass();
    for (let i = 0; i < 12; i++) pass();
    const { x, z } = he.at;
    const bad = wrong(walks(bare, where, to, pass)!);
    if (bad !== null) found.push(`${who} ${what} at ${x.toFixed(2)} ${z.toFixed(2)}, and whoever goes ${out} ${bad}`);
  }
  assert.deepEqual(found, []);
});

/** Whatever one can get stuck in, from one end to the other. */
const GAPS: Readonly<Record<string, readonly [Place, Place]>> = {
  'between car and bench': [[1.25, 2], [1.8, -4.6]], 'between car and wall': [[-1.4, 3.7], [-1.2, -3.2]], 'round the nose': [[-1.3, -1.6], [1.9, -4.2]], 'out of the gate': [[0.2, 3.9], [0.2, 7.4]],
};

/** He stands there and is in the middle of it, whatever anybody says about where he ought to be. */
function puts(he: Performer, at: Vector3, yaw: number, does: ActId): void {
  he.person.leaves_it();
  he.person.place(at, yaw);
  const movement = movementOf(does, 'gate', null, 'you');
  if (movement !== null) he.person.do(movement.clip, movement.args);
  Object.assign(he.now, { goal: { at: [at.x, 0, at.z], yaw, seat: null }, stage: 'does', time: 0 });
}

for (const [gap, ends] of Object.entries(GAPS)) test(`whoever stands in your way goes out of it at once: ${gap}`, async () => {
  const found: string[] = [];
  for (const [from, to] of [ends, [ends[1], ends[0]]] as const) for (const share of [0.35, 0.65]) for (const [what, [who, does]] of Object.entries(AT_IT)) for (const turned of [0, 90, 180]) {
    const { bare, pass, asks } = await shop();
    bare.stays = from;
    bare.you.set(from[0], PERSON.eyes, from[1]);
    asks(who, does, 'chair', null);
    pass();
    const { points, long } = bare.ways.yours(on(from), on(to), [])!;
    let left = long * share;
    const i = points.findIndex((p, n) => n > 0 && (left -= p.distanceTo(points[n - 1]!)) <= 0);
    const [a, b] = [points[i - 1]!, points[i]!];
    const at = b.clone().lerp(a, -left / b.distanceTo(a));
    puts(bare.troupe.all.get(who)!.plays, at, (Math.atan2(a.x - b.x, a.z - b.z) * 180) / Math.PI + turned, does);
    for (let n = 0; n < 9; n++) pass();
    const bad = wrong(walks(bare, from, to, pass)!, limits(gap));
    if (bad !== null) found.push(`${who} ${what} at ${at.x.toFixed(2)} ${at.z.toFixed(2)}, turned by ${turned}, and whoever goes to ${to} ${bad}`);
  }
  assert.deepEqual(found, []);
});

/** Metres from the middle of a gap, and how many moments of a life are lived again. */
const [IN_IT, MOMENTS] = [0.6, 36] as const;
const HANDS: Readonly<Record<string, string>> = { hands_over: 'gives', receives: 'gives', pays: 'pays', points: 'points', drinks: 'drinks', behind_hand: 'talks', talks: 'talks' };

test('nor does anybody hold you up in the middle of a life', async () => {
  const stage = new Stage(1);
  const bare = await Bare.on(stage);
  const kept: { what: string; gap: string; game: string; bare: ReturnType<Bare['save']> }[] = [];
  const known = new Set<string>();
  bare.onPose = () => {
    if (kept.length === MOMENTS || bare.rolling().length > 0) return;
    for (const [who, { person, plays: { now } }] of bare.troupe.all) {
      const { root, sits } = person.puppet.moves;
      if (sits || now.rides || now.stage === 'goes' || now.stage === 'ends') continue;
      const does = person.doing.map((clip) => HANDS[clip]).find((one) => one !== undefined) ?? (now.stage === 'rests' ? 'rests' : null);
      if (does === null) continue;
      for (const [gap, ends] of Object.entries(GAPS)) {
        const what = `${who} ${does} ${gap}`;
        if (known.has(what)) continue;
        const middle = bare.ways.yours(on(ends[0]), on(ends[1]), [])?.points ?? [];
        if (!middle.some((p, i) => i > 0 && offLine(root, middle[i - 1]!, p) < IN_IT)) continue;
        known.add(what);
        kept.push({ what, gap, game: stage.save(), bare: bare.save() });
      }
    }
  };
  plays(TEMPERS.honest, 1, () => {}, stage);
  assert.ok(kept.length > 12, `only ${kept.length} moments: ${[...known].join(', ')}`);
  const found: string[] = [];
  for (const { what, gap, game, bare: before } of kept) for (const back of [false, true]) {
    const again = await Bare.on(Stage.load(game));
    again.load(before);
    const [from, to] = back ? [GAPS[gap]![1], GAPS[gap]![0]] : GAPS[gap]!;
    const walked = walks(again, from, to, () => {
      again.walks();
      again.troupe.pass(POSE, again.stage.director);
    });
    const bad = walked === null ? null : wrong(walked, limits(gap));
    if (bad !== null) found.push(`${what}, ${back ? 'back' : 'there'}: whoever goes there ${bad}`);
  }
  assert.deepEqual(found, []);
});

/** Metres from a line between two places. */
function offLine(p: Vector3, a: Vector3, b: Vector3): number {
  const [x, z] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / Math.max(1e-6, x * x + z * z)));
  return Math.hypot(a.x + x * t - p.x, a.z + z * t - p.z);
}

test('whoever is called back before he has set out doesn\'t go there all the same', async () => {
  const found: string[] = [];
  let waited = 0;
  // Somebody else is coming by, and he lets them pass first: a little nearer each time.
  for (let near = 0; near < 12; near++) {
    const { bare, pass, asks } = await shop();
    bare.stays = [0.4, 4.7];
    bare.you.set(0.4, PERSON.eyes, 4.7);
    asks('hayri', 'any.stands', 'you', 'you');
    asks('fikret', 'any.stands', 'chair', null);
    const [he, other] = (['hayri', 'fikret'] as const).map((who) => () => bare.troupe.all.get(who)!.plays);
    pass();
    for (let i = 0; i < 40 / POSE && (he!().now.stage !== 'rests' || other!().now.stage !== 'rests'); i++) pass();
    const at = he!().at.clone();
    asks('fikret', 'any.stands', 'gate', null);
    for (let i = 0; i < 3 * near; i++) pass();
    asks('hayri', 'any.stands', 'calendar', null);
    for (let i = 0; i < 0.3 / POSE; i++) pass();
    if (he!().person.still) waited++;
    asks('hayri', 'any.says', 'you', 'you');
    for (let i = 0; i < 5 / POSE; i++) pass();
    const far = he!().at.distanceTo(at);
    if (far > 1) found.push(`${near}: ${far.toFixed(1)} m from where he stood`);
  }
  assert.ok(waited > 0, 'he has let nobody by');
  assert.deepEqual(found, []);
});
