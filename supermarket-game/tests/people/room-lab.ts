/**
 * Who stands in whom, in Node: everybody as they are drawn, clothes, arms, basket and stick included, in days that a bot
 * plays. A figure is cut into slices of five centimetres, and every slice into head, body, arms, legs and what they carry;
 * how deep two people are in each other is how far one of two such pieces would have to go aside at least.
 * `tools/lab-room.mjs` prints the table, `room.test.mjs` holds the limits.
 */
import { OrthographicCamera, Scene, ShaderMaterial } from 'three';
import type { Pack } from '../../src/render/pack';
import type { Actor } from '../../src/render/people/actor';
import { loosenBelongings } from '../../src/render/people/belongings';
import { createCast, loosenEyes, type PeopleMeta } from '../../src/render/people/cast';
import { BAG, BASKET } from '../../src/render/people/contents';
import { createCrowd, type Crowd } from '../../src/render/people/crowd';
import type { Somebody, Surroundings } from '../../src/render/people/gaze';
import { createKit, type Kit } from '../../src/render/people/kit';
import { floorAt } from '../../src/render/people/module';
import { counterAt, thingAt } from '../../src/render/people/things';
import { createShapes, type Shapes } from '../../src/render/solids/shapes';
import type { View } from '../../src/render/view';
import { materials } from '../../src/data/index';
import { roomNear } from '../../src/sim/nav/floor';
import type { Point } from '../../src/shared/grid';
import type { Body } from '../../src/sim/state/people';
import { findSlot, frontOf } from '../../src/sim/state/shop';
import type { Sim } from '../../src/sim/types';

const LAYER = 0.05;
const LAYERS = 44;
/** Directions in which a slice is measured, all round. */
const WAYS = 24;
const HALF = WAYS / 2;
const [WAY_X, WAY_Z] = [Math.sin, Math.cos].map((of) => Float32Array.from({ length: WAYS }, (_, k) => of((k * Math.PI * 2) / WAYS))) as [Float32Array, Float32Array];
/** Metres between two points of an edge that is longer than that, and cells of the rest pose that give one point each to the quick measure. */
const DENSE = 0.04;
const CELL = { high: 0.03, round: Math.PI / 10 };

export const REGIONS = ['head', 'body', 'upper arm', 'other upper arm', 'forearm', 'other forearm', 'hand', 'other hand', 'leg', 'other leg', 'own', 'satchel', 'basket', 'bag'] as const;
export type Region = (typeof REGIONS)[number];
const [HEAD, BODY, LEG, OWN, SATCHEL, BASKET_, BAG_] = (['head', 'body', 'leg', 'own', 'satchel', 'basket', 'bag'] as const).map((name) => REGIONS.indexOf(name)) as [number, number, number, number, number, number, number];

function regionOf(joint: string | undefined, part: string): number {
  if (joint === undefined) return part === 'head' ? HEAD : OWN;
  if (/^(satchel|shoulderbag|kitbag)$/.test(part)) return SATCHEL;
  const other = joint.endsWith('_r') ? 1 : 0;
  if (/^(neck|head|jaw|lid|brow)/.test(joint)) return HEAD;
  if (/^(upperarm|shoulder)/.test(joint)) return 2 + other;
  if (/^(lowerarm|elbow)/.test(joint)) return 4 + other;
  if (/^(hand|fingers|thumb)/.test(joint)) return 6 + other;
  if (/^(thigh|knee|calf|foot|ball)/.test(joint)) return 8 + other;
  return BODY;
}

/** Points of a figure in the rest pose: corners, and places between two of them. */
interface Skin {
  corners: Float32Array;
  joints: Uint8Array;
  shares: Float32Array;
  /** Two corners and the share of the second one. */
  a: Uint16Array;
  b: Uint16Array;
  part: Float32Array;
  region: Uint8Array;
}

type Mesh = { position: Float32Array; joints: Uint8Array; weights: Uint8Array; index: Uint16Array | Uint32Array };

function readSkin({ blocks, meta }: Pack<PeopleMeta>, who: string, isWhole: boolean): Skin {
  const { position, joints, weights, index } = blocks as unknown as Mesh;
  const names = meta.rig.joints;
  type Dot = { a: number; b: number; part: number; region: number; x: number; y: number; z: number };
  const dots: Dot[] = [];
  for (const { part, shape, off } of meta.people[who]?.parts ?? []) {
    const lod = off ? undefined : meta.meshes[shape]?.lods[0];
    if (!lod) continue;
    const { v: [first, count], i: [start, long] } = lod;
    const region = (corner: number) => regionOf(names[joints[corner * 4] as number], part);
    const at = (corner: number) => [position[corner * 3], position[corner * 3 + 1], position[corner * 3 + 2]] as [number, number, number];
    for (let corner = first; corner < first + count; corner++) {
      const [x, y, z] = at(corner);
      dots.push({ a: corner, b: corner, part: 0, region: region(corner), x, y, z });
    }
    for (let k = start; k < start + long; k += 3) {
      for (let i = 0; i < 3; i++) {
        const [a, b] = [(index[k + i] as number) + first, (index[k + ((i + 1) % 3)] as number) + first];
        if (a > b) continue;
        const [p, q] = [at(a), at(b)];
        const pieces = Math.floor(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / DENSE);
        for (let n = 1; n <= pieces; n++) {
          const share = n / (pieces + 1);
          dots.push({ a, b, part: share, region: region(a), x: p[0] + (q[0] - p[0]) * share, y: p[1] + (q[1] - p[1]) * share, z: p[2] + (q[2] - p[2]) * share });
        }
      }
    }
  }
  let kept = dots;
  if (!isWhole) {
    // Of each cell round the middle of a limb the point that is furthest out.
    const middles = new Map<string, { x: number; z: number; count: number }>();
    const row = ({ region, y }: Dot) => `${region} ${Math.floor(y / CELL.high)}`;
    for (const dot of dots) {
      const middle = middles.get(row(dot)) ?? { x: 0, z: 0, count: 0 };
      middles.set(row(dot), { x: middle.x + dot.x, z: middle.z + dot.z, count: middle.count + 1 });
    }
    const furthest = new Map<string, [far: number, dot: Dot]>();
    for (const dot of dots) {
      const { x, z, count } = middles.get(row(dot)) as { x: number; z: number; count: number };
      const [dx, dz] = [dot.x - x / count, dot.z - z / count];
      const cell = `${row(dot)} ${Math.floor(Math.atan2(dx, dz) / CELL.round)}`;
      const far = Math.hypot(dx, dz);
      if (far >= (furthest.get(cell)?.[0] ?? 0)) furthest.set(cell, [far, dot]);
    }
    kept = [...furthest.values()].map(([, dot]) => dot);
  }
  const used = [...new Set(kept.flatMap(({ a, b }) => [a, b]))];
  const number = new Map(used.map((corner, k) => [corner, k]));
  return {
    corners: Float32Array.from(used.flatMap((corner) => [...position.subarray(corner * 3, corner * 3 + 3)])),
    joints: Uint8Array.from(used.flatMap((corner) => [...joints.subarray(corner * 4, corner * 4 + 4)])),
    shares: Float32Array.from(used.flatMap((corner) => [...weights.subarray(corner * 4, corner * 4 + 4)].map((share) => share / 255))),
    a: Uint16Array.from(kept, ({ a }) => number.get(a) as number),
    b: Uint16Array.from(kept, ({ b }) => number.get(b) as number),
    part: Float32Array.from(kept, ({ part }) => part),
    region: Uint8Array.from(kept, ({ region }) => region),
  };
}

/** Points on the walls of a box with its foot at 0, a little narrower below. */
function boxPoints(w: number, h: number, d: number, slim: number): [number, number, number][] {
  const rows = Math.ceil(h / DENSE);
  return Array.from({ length: rows + 1 }, (_, k) => {
    const part = k / rows;
    const [x, z] = [(w / 2) * (slim + (1 - slim) * part), (d / 2) * (slim + (1 - slim) * part)];
    return ([[x, z], [x, -z], [-x, z], [-x, -z]] as const).map(([px, pz]) => [px, h * part, pz] as [number, number, number]);
  }).flat();
}
const VESSELS = { basket: boxPoints(BASKET.w, BASKET.h, BASKET.d, BASKET.slim), bag: boxPoints(BAG.w, BAG.h, BAG.d, 1) };

/** One figure as it stands there now: how far each slice of each piece goes, in the room, in every direction. */
export class Cut {
  readonly most = new Float32Array(REGIONS.length * LAYERS * WAYS);
  private readonly has = new Uint8Array(REGIONS.length * LAYERS);
  /** The slices there are. */
  readonly slices: number[] = [];
  /** The same for all of it from above. */
  readonly whole = new Float32Array(WAYS);
  tick = -1;
  private readonly skin: Skin;
  private readonly moved: Float32Array;

  constructor(skin: Skin) {
    this.skin = skin;
    this.moved = new Float32Array(skin.corners.length);
  }

  read(actor: Actor, matrices: Float32Array, at: number): void {
    const { skin, moved, most, has, slices, whole } = this;
    const { corners, joints, shares, a, b, part, region } = skin;
    const e = actor.place.elements as ArrayLike<number> as Float32Array;
    slices.length = 0;
    has.fill(0);
    whole.fill(-1e9);
    for (let k = 0; k < corners.length / 3; k++) {
      const [x, y, z] = [corners[k * 3], corners[k * 3 + 1], corners[k * 3 + 2]] as [number, number, number];
      let [px, py, pz] = [0, 0, 0];
      for (let i = k * 4; i < k * 4 + 4; i++) {
        const share = shares[i] as number;
        if (share === 0) continue;
        const m = at + (joints[i] as number) * 12;
        px += share * ((matrices[m] as number) * x + (matrices[m + 1] as number) * y + (matrices[m + 2] as number) * z + (matrices[m + 3] as number));
        py += share * ((matrices[m + 4] as number) * x + (matrices[m + 5] as number) * y + (matrices[m + 6] as number) * z + (matrices[m + 7] as number));
        pz += share * ((matrices[m + 8] as number) * x + (matrices[m + 9] as number) * y + (matrices[m + 10] as number) * z + (matrices[m + 11] as number));
      }
      moved[k * 3] = (e[0] as number) * px + (e[4] as number) * py + (e[8] as number) * pz + (e[12] as number);
      moved[k * 3 + 1] = (e[1] as number) * px + (e[5] as number) * py + (e[9] as number) * pz + (e[13] as number);
      moved[k * 3 + 2] = (e[2] as number) * px + (e[6] as number) * py + (e[10] as number) * pz + (e[14] as number);
    }
    const add = (piece: number, x: number, y: number, z: number) => {
      const slice = piece * LAYERS + Math.max(0, Math.min(LAYERS - 1, Math.floor((y - actor.floor) / LAYER)));
      const from = slice * WAYS;
      if (!has[slice]) {
        has[slice] = 1;
        slices.push(slice);
        most.fill(-1e9, from, from + WAYS);
      }
      for (let i = 0; i < WAYS; i++) {
        const far = x * (WAY_X[i] as number) + z * (WAY_Z[i] as number);
        if (far > (most[from + i] as number)) most[from + i] = far;
      }
    };
    for (let k = 0; k < a.length; k++) {
      const [i, j, share] = [(a[k] as number) * 3, (b[k] as number) * 3, part[k] as number];
      const of = (axis: number) => (moved[i + axis] as number) * (1 - share) + (moved[j + axis] as number) * share;
      add(region[k] as number, of(0), of(1), of(2));
    }
    const vessel = actor.hasBasketOn ? 'basket' : actor.hasBagOn ? 'bag' : null;
    if (vessel) {
      const { elements: v } = actor.hands.basket;
      const n = v as ArrayLike<number> as Float32Array;
      for (const [x, y, z] of VESSELS[vessel]) {
        add(vessel === 'basket' ? BASKET_ : BAG_, (n[0] as number) * x + (n[4] as number) * y + (n[8] as number) * z + (n[12] as number), (n[1] as number) * x + (n[5] as number) * y + (n[9] as number) * z + (n[13] as number), (n[2] as number) * x + (n[6] as number) * y + (n[10] as number) * z + (n[14] as number));
      }
    }
    for (const slice of slices) for (let i = 0; i < WAYS; i++) whole[i] = Math.max(whole[i] as number, most[slice * WAYS + i] as number);
  }
}

export interface Depth {
  /** Metres. */
  deep: number;
  /** Which piece of the first is in which one of the second. */
  a: Region;
  b: Region;
}

/** What is in what: head, trunk and arms of one in head or trunk of the other; other limbs in limbs; anything they carry in anything. */
export const KINDS = ['bodies', 'limbs', 'things'] as const;
export type Kind = (typeof KINDS)[number];
const isTrunk = (piece: number) => piece === HEAD || piece === BODY;
const isLeg = (piece: number) => piece === LEG || piece === LEG + 1;
const kindOf = (a: number, b: number) => (a >= OWN || b >= OWN ? 2 : (isTrunk(a) || isTrunk(b)) && !isLeg(a) && !isLeg(b) ? 0 : 1);

/** How deep two figures are in each other, whatever is in whatever. */
export const depthOf = (one: Cut, other: Cut): Depth => depthsOf(one, other).reduce((most, depth) => (depth.deep > most.deep ? depth : most));

/** The same for each of KINDS. */
export function depthsOf(one: Cut, other: Cut): [Depth, Depth, Depth] {
  const all = KINDS.map(() => ({ deep: 0, a: 'body', b: 'body' })) as [Depth, Depth, Depth];
  for (let i = 0; i < WAYS; i++) if ((one.whole[i] as number) + (other.whole[(i + HALF) % WAYS] as number) <= 0) return all;
  for (const p of one.slices) {
    for (const q of other.slices) {
      if (p % LAYERS !== q % LAYERS) continue;
      const found = all[kindOf(Math.floor(p / LAYERS), Math.floor(q / LAYERS))] as Depth;
      let least = Infinity;
      for (let i = 0; i < WAYS && least > found.deep; i++) least = Math.min(least, (one.most[p * WAYS + i] as number) + (other.most[q * WAYS + ((i + HALF) % WAYS)] as number));
      if (least > found.deep) Object.assign(found, { deep: least, a: REGIONS[Math.floor(p / LAYERS)], b: REGIONS[Math.floor(q / LAYERS)] });
    }
  }
  return all;
}

/** How deep a figure is in a post of this radius that stands at x, z, between these heights: the player, or their eyes. */
export function depthInPost({ slices, most }: Cut, x: number, z: number, radius: number, from = 0, to = Infinity): Depth {
  const found: Depth = { deep: 0, a: 'body', b: 'body' };
  for (const p of slices) {
    const high = ((p % LAYERS) + 0.5) * LAYER;
    if (high < from || high > to) continue;
    let least = Infinity;
    for (let i = 0; i < WAYS && least > found.deep; i++) least = Math.min(least, (most[p * WAYS + i] as number) - x * (WAY_X[i] as number) - z * (WAY_Z[i] as number) + radius);
    if (least > found.deep) Object.assign(found, { deep: least, a: REGIONS[Math.floor(p / LAYERS)] });
  }
  return found;
}

export interface Troupe {
  readonly crowd: Crowd;
  /** The kit of everybody. */
  readonly kit: Kit;
  /** After every tick: all are where they would be in the picture at this moment. */
  follow(sim: Sim, player?: Readonly<Point> | null): void;
  /** A further picture before the next tick: `alpha` says how much of it has passed. */
  goOn(alpha: number, player?: Readonly<Point> | null): void;
  cut(id: number, isWhole?: boolean): Cut | null;
  /** Is told of everybody who has just been posed, while the puppet of the kit is still them. */
  posed: ((actor: Actor) => void) | null;
}

/** Everybody of a simulation the way the page draws them, but nothing is drawn. */
export function createTroupe(pack: Pack<PeopleMeta>): Troupe {
  loosenEyes(pack, [materials.get('eye').number, materials.get('paper').number]);
  loosenBelongings(pack);
  const kit = createKit(createCast(pack));
  const shapes: Shapes = createShapes(['position', 'normal', 'uv', 'mat', 'joints', 'weights']);
  shapes.add(pack);
  // Sees the whole shop from above, so that everybody is moved in every picture.
  const eye = new OrthographicCamera(-40, 40, 40, -40, -40, 40);
  eye.position.set(4.5, 1, -4);
  eye.rotation.x = -Math.PI / 2;
  eye.updateMatrixWorld();
  const nothing = () => undefined;
  const thing = () => ({ set: nothing, moveTo: nothing, move: nothing, shade: nothing, remove: nothing });
  const view = {
    materials: { get: () => new ShaderMaterial() }, world: new Scene(), casters: new Scene(), passes: new Set(), marks: new Set(), touch: nothing, eye, look: {},
    feet: { add: thing }, solids: { add: thing }, goods: { unit: thing },
  } as unknown as View;
  let now: Sim | null = null;
  /** Bots have no body; a player of flesh and blood is where the last picture was asked for. */
  let player: Readonly<Point> | null = null;
  const crowd = createCrowd(view, kit, shapes, floorAt, { freeAt: (x, z) => (now ? roomNear(now.derived.walkFloor, x, z) : Infinity), player: () => player });
  const others: Somebody[] = [];
  const around: Surroundings = {
    tick: 0, others,
    slotAt(id) {
      const found = now && findSlot(now.state.shop, id);
      if (!found) return null;
      const { x, y, z } = frontOf(found.piece, found.level, found.index);
      return { x, y: y + 0.12, z };
    },
    thingAt: (at) => now && thingAt(now.state.shop, at),
    counterAt: (at) => now && counterAt(now.state, at),
    gazeOf: (id) => now?.state.shoppers[id]?.gaze ?? null,
  };
  // The puppet is somebody else by the time one asks: every pose is kept.
  const matrices = new Map<number, Float32Array>();
  const skins = new Map<string, Skin>();
  const cuts = new Map<string, Cut>();
  let tick = 0;

  function listen(actor: Actor): void {
    const own = new Float32Array(kit.puppet.rows * 12);
    matrices.set(actor.id, own);
    const pose = actor.pose.bind(actor);
    actor.pose = (target, at) => {
      pose(target, at);
      own.set(target.subarray(at, at + own.length));
      troupe.posed?.(actor);
    };
  }

  const troupe: Troupe = {
    crowd, kit, posed: null,
    follow(sim, me = null) {
      now = sim;
      player = me;
      const { state } = sim;
      tick = state.tick;
      const bodies: Body[] = Object.values(state.bodies);
      others.length = 0;
      others.push({ id: 0, x: state.player.x, z: state.player.z, eye: 1.62, squeezes: false });
      for (const { id, x, z, eye: high, gait } of bodies) others.push({ id, x, z, eye: high, squeezes: gait === 'squeeze' });
      around.tick = tick;
      crowd.tick(tick, bodies, state.walking.walks, around, state.faces.of);
      for (const [id, actor] of crowd.actors) if (!matrices.has(id)) listen(actor);
      for (const id of matrices.keys()) {
        if (crowd.actors.has(id)) continue;
        matrices.delete(id);
        cuts.delete(`${id}`);
        cuts.delete(`${id} whole`);
      }
      crowd.frame(tick, 0);
    },
    goOn(alpha, me = null) {
      player = me;
      crowd.frame(tick, alpha);
    },
    cut(id, isWhole = false) {
      const actor = crowd.actors.get(id);
      const own = matrices.get(id);
      if (!actor || !own) return null;
      const key = isWhole ? `${id} whole` : `${id}`;
      const name = `${actor.who} ${isWhole}`;
      if (!skins.has(name)) skins.set(name, readSkin(pack, actor.who, isWhole));
      const cut = cuts.get(key) ?? new Cut(skins.get(name) as Skin);
      cuts.set(key, cut);
      if (cut.tick !== tick) cut.read(actor, own, 0);
      cut.tick = tick;
      return cut;
    },
  };
  return troupe;
}

/* ------------------------------------------------------------------ days */

/** Metres from middle to middle at which two are near each other. */
export const NEAR = 1.2;
/** Metres deep from which on it can be seen, and from which on nobody can miss it. */
export const DEEP = [0.02, 0.04] as const;
/** The rooms of the shop. */
export const isInside = ({ x, z }: { x: number; z: number }) => z < 0 && z > -12 && x > -0.5 && x < 14;

/** A time in which two were deeper in each other than nobody can miss. */
export interface Clash {
  seconds: number;
  deepest: number;
  /** From middle to middle then. */
  apart: number;
  a: string;
  b: string;
  pieces: string;
  at: { x: number; z: number };
  seed: number;
  day: number;
  time: number;
  tick: number;
}

export interface Tally {
  /** Hours that people were inside, and seconds that two of them were near each other. */
  hours: number;
  near: number;
  /** For each of KINDS, and for all together: seconds deeper than the two of DEEP, and each time deeper than the second. */
  of: Record<Kind | 'all', { deep: [number, number]; clashes: Clash[] }>;
  /** Seconds by what was in what. */
  pieces: Record<string, [number, number]>;
}

const EVERY = ['all', ...KINDS] as const;
const noTimes = () => ({ deep: [0, 0] as [number, number], clashes: [] as Clash[] });
export const newTally = (): Tally => ({ hours: 0, near: 0, of: { all: noTimes(), bodies: noTimes(), limbs: noTimes(), things: noTimes() }, pieces: {} });

export function addTally(all: Tally, more: Tally): Tally {
  all.hours += more.hours;
  all.near += more.near;
  for (const kind of EVERY) {
    all.of[kind].clashes.push(...more.of[kind].clashes);
    for (const k of [0, 1] as const) all.of[kind].deep[k] += more.of[kind].deep[k];
  }
  for (const [name, [first, second]] of Object.entries(more.pieces)) {
    const [a, b] = all.pieces[name] ?? [0, 0];
    all.pieces[name] = [a + first, b + second];
  }
  return all;
}

const TICK = 0.1;
const nameOf = (piece: Region) => piece.replace('other ', '').replace('upper ', '');

/** Watches everybody inside, ten times a second: call `see` after every tick. */
export function watchRoom(troupe: Troupe, sim: Sim, seed: number): { tally: Tally; see(): void; end(): void } {
  const tally = newTally();
  const open = new Map<string, Clash>();
  const say = (body: Body) => {
    const { doing } = sim.state.shoppers[body.id] ?? {};
    return `${body.id} ${troupe.crowd.actors.get(body.id)?.who ?? body.look} ${body.gait} ${body.gesture?.kind ?? '-'} ${doing ?? '-'} r${body.radius} h${Math.round((body.heading * 180) / Math.PI)}${body.hands.left ? ` ${body.hands.left.kind}` : ''}`;
  };
  return {
    tally,
    see() {
      const { state } = sim;
      const inside = Object.values(state.bodies).filter(isInside);
      tally.hours += (inside.length * TICK) / 3600;
      if (inside.length === 0 && troupe.crowd.actors.size === 0) return;
      troupe.follow(sim);
      let isClose = false;
      for (const [i, one] of inside.entries()) {
        for (const other of inside.slice(i + 1)) {
          const [p, q] = [troupe.crowd.actors.get(one.id)?.drawn, troupe.crowd.actors.get(other.id)?.drawn];
          const apart = p && q ? Math.hypot(p.x - q.x, p.z - q.z) : Infinity;
          isClose ||= apart < NEAR + 0.5;
          const [cut, cut2] = apart < NEAR ? [troupe.cut(one.id), troupe.cut(other.id)] : [null, null];
          const depths = cut && cut2 ? depthsOf(cut, cut2) : null;
          if (depths) tally.near += TICK;
          for (const [n, kind] of EVERY.entries()) {
            const depth = depths && (n > 0 ? (depths[n - 1] as Depth) : depths.reduce((most, each) => (each.deep > most.deep ? each : most)));
            const { deep, clashes } = tally.of[kind];
            for (const k of [0, 1] as const) {
              if (!depth || depth.deep <= DEEP[k]) continue;
              deep[k] += TICK;
              if (n === 0) (tally.pieces[[nameOf(depth.a), nameOf(depth.b)].toSorted().join(' in ')] ??= [0, 0])[k] += TICK;
            }
            const key = `${kind} ${one.id} ${other.id}`;
            if (depth && depth.deep > DEEP[1]) {
              const clash = open.get(key) ?? { seconds: 0, deepest: 0, apart: 0, a: '', b: '', pieces: '', at: { x: 0, z: 0 }, seed, day: state.clock.day, time: state.clock.time, tick: state.tick };
              clash.seconds += TICK;
              if (depth.deep > clash.deepest) Object.assign(clash, { deepest: depth.deep, apart, a: say(one), b: say(other), pieces: `${depth.a} | ${depth.b}`, at: { x: one.x, z: one.z } });
              open.set(key, clash);
            } else if (open.has(key)) {
              clashes.push(open.get(key) as Clash);
              open.delete(key);
            }
          }
        }
      }
      // Whoever makes room for somebody does it from picture to picture.
      if (isClose) for (const alpha of [1 / 3, 2 / 3]) troupe.goOn(alpha);
    },
    end() {
      for (const [key, clash] of open) tally.of[key.split(' ')[0] as Kind | 'all'].clashes.push(clash);
      open.clear();
    },
  };
}
