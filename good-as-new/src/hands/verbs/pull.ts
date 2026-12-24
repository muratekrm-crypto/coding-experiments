/**
 * Parts: pull one off, and it lies on the cloth in the order in which it came; press where it was, or on the
 * part itself, and it goes back. Hold on, and everything that lies there follows, the last one first, until
 * there is something to choose.
 */
import { Matrix4, Quaternion, Raycaster, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Press } from '../../input/gestures/types.ts';
import type { Grade, SlotId } from '../../sim/index.ts';
import type { Bolt } from '../bolts.ts';
import { LINE } from '../feel.ts';
import { Finding } from '../finding.ts';
import type { Goal, Hint } from '../job.ts';
import type { Side } from '../limb.ts';
import { RIGHT, STAND } from '../stand.ts';
import { Touch, stuffOf } from '../touch.ts';
import type { Stuff } from '../touch.ts';
import { Layout, highest } from '../tray.ts';
import type { Lying } from '../tray.ts';
import { Copies } from './copies.ts';
import type { Copy } from './copies.ts';
import type { Search } from './grip.ts';
import { takeAt } from './hold.ts';
import type { Solid, Taking, Way } from './hold.ts';
import { Moving } from './moving.ts';
import type { Down, Hands } from './moving.ts';
import type { Stops } from './rules.ts';
import { Shapes } from './shapes.ts';
import { Thing, handOn } from './thing.ts';
import type { Doing, Under, Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

const UP = new Vector3(0, 1, 0);
/** Nothing of these rings when it is put down. */
const SOFT = new Set(['hose', 'fuel_hose', 'lead', 'cable', 'vac_pipe', 'strap', 'belt', 'gasket', 'mat']);
/** Times to and fro until it comes. What has a gasket under it or a pipe in it sits, the rest only wants to be taken. */
const STICKS: Readonly<Record<string, number>> = {
  alternator: 3, water_pump: 3, housing: 3, manifold: 3, intake: 3, head: 4, cover: 2.5, hose: 2.5, starter: 2, carburettor: 2, fuel_pump: 2, distributor: 2.5,
  pipe: 2.5, thermostat: 1.5, lead: 1.4, fuel_hose: 1.6, vac_pipe: 1.2, dist_cap: 1, clamp: 2, valve: 1.5, mount: 2,
};
/** For everything else. */
const COMES = 0.8;
/** Parts one has moved before all the others follow by themselves. */
const KNOWS = 2;
/** What a hand gets elsewhere costs it so much more there that it would rather take the other one. */
const WORSE = 1;
/** Metres a hand waits off a thing the pointer is on: back along its arm, and over it. */
const WAITS = { back: 0.075, over: 0.03 } as const;
/** Milliseconds a frame spends on finding out how a hand would take what the pointer is on. */
const LOOKS = 2;
/** So near to its place a part goes in by itself, in metres beside the ray, or as share of its size. */
const NEAR = { least: 0.07, share: 0.35 } as const;
/** What a second hand on something big is off its middle, as share of how long it is. */
const APART = 0.36;
/** Metres beside a thin thing that still mean it. */
const BESIDE = 0.012;
/** Metres from which on nobody puts something hard on a cloth. */
const BIG = 0.24;
/** Metres of cloth. */
const THICK = 0.002;
/** Above this a finger goes round it, and the other hand is asked. */
const BAD = 5;

/** How the hands would take a part, found out while the pointer is on it. */
interface Known {
  readonly thing: Thing;
  readonly point: Vector3;
  readonly changes: number;
  readonly search: Search<readonly Taking[]>;
  found: readonly Taking[] | null;
}

export class Parts implements Verb, Hands {
  readonly id = 'parts';
  readonly work: Verbs['work'];
  readonly layout = new Layout();
  readonly #verbs: Verbs;
  readonly shapes: Shapes;
  readonly #things = new Map<SlotId, Thing | null>();
  readonly #stuffs = new Map<SlotId, Stuff>();
  readonly #footprints = new Map<SlotId, Footprint>();
  #moving: Moving | null = null;
  #known: Known | null = null;
  /** Parts these hands have moved. */
  known = 0;
  /** Somebody still holds on after something has gone back: what it was. */
  #chain: SlotId | null = null;
  /** New ones out of a box, and old ones that have had their day. */
  readonly copies: Copies;
  #told = false;
  readonly #root: Matrix4;

  constructor(verbs: Verbs) {
    this.#verbs = verbs;
    this.work = verbs.work;
    this.#root = verbs.view.root.matrixWorld.clone();
    this.shapes = new Shapes(verbs.models, verbs.rules.spec);
    this.copies = new Copies(verbs.view, verbs.rules, verbs.scene, (slot) => this.thing(slot));
    verbs.lying = (ray, most) => this.#lyingAt(ray, most);
    verbs.belongs = (ray, on) => this.#gapAt(ray, on);
  }

  // ---- What there is ------------------------------------------------------------------------------

  thing(slot: SlotId): Thing | null {
    let thing = this.#things.get(slot);
    if (thing === undefined) {
      const { spec } = this.#verbs.rules;
      const shape = spec.slots[slot]?.fixed === true || this.#verbs.view.part(slot) === null || this.#screwed.has(slot) ? null : this.shapes.of(slot);
      thing = shape === null ? null : new Thing(shape, this.#verbs.view, this.#root, SOFT.has(spec.slots[slot]!.kind));
      this.#things.set(slot, thing);
    }
    return thing;
  }

  /** What lies there under that name: the part itself, or a copy. */
  #called(key: string): Thing | null {
    return this.copies.get(key) ?? this.thing(key);
  }

  /** Parts that are their own bolts: those are turned and not pulled. */
  get #screwed(): ReadonlySet<SlotId> {
    return (this.#own ??= new Set(this.#verbs.bench.bolts.map(({ spot: { id } }) => this.#verbs.bench.ownOf(id)).filter((slot) => slot !== null)));
  }
  #own: ReadonlySet<SlotId> | null = null;

  stuff(slot: SlotId): Stuff {
    let stuff = this.#stuffs.get(slot);
    if (stuff === undefined) {
      const shape = this.shapes.of(slot);
      const { tris } = this.#verbs.bench;
      const counts = new Map<Stuff, number>();
      if (shape !== null) for (const [i, point] of shape.points.entries()) {
        if (i % 9 !== 0) continue;
        const [at, middle] = [point, shape.middle].map((p) => p.clone().applyMatrix4(shape.home).applyMatrix4(this.#root)) as [Vector3, Vector3];
        const way = middle.sub(at).normalize();
        const hit = tris.meetsOne(slot, null, at.addScaledVector(way, -0.01), way, 0.1);
        const of = stuffOf(hit?.craft);
        if (hit !== null) counts.set(of, (counts.get(of) ?? 0) + 1);
      }
      stuff = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'plastic';
      this.#stuffs.set(slot, stuff);
    }
    return stuff;
  }

  sticks(slot: SlotId): number {
    return STICKS[this.#verbs.rules.spec.slots[slot]!.kind] ?? COMES;
  }

  bolt(id: string): Bolt | null {
    return this.work.bolts.find(({ spot }) => spot.id === id) ?? null;
  }

  stops(slot: SlotId): Stops | null {
    return this.#verbs.rules.stops(slot);
  }

  // ---- How a hand takes it ------------------------------------------------------------------------

  *holds(thing: Thing, matrix: Matrix4, point: Vector3 | null, side: Side | null): Search<readonly Taking[]> {
    const { shape } = thing;
    const { tris } = this.#verbs.bench;
    const points = shape.points.map((p) => p.clone().applyMatrix4(matrix));
    const moved = this.#root.clone().invert().multiply(matrix).multiply(shape.home.clone().invert());
    const solid: Solid = { slot: thing.slot, points, meets: (from, way, most) => tris.meetsOne(thing.slot, moved, from, way, most)?.far ?? null };
    const metal = { crosses: (a: Vector3, b: Vector3) => tris.crossesBut(thing.slot, a, b) };
    const middle = shape.middle.clone().applyMatrix4(matrix);
    const sides: readonly Side[] = side === null ? ['right', 'left'] : [side, side === 'right' ? 'left' : 'right'];
    if (shape.both) {
      const along = points.map((p) => p.clone().sub(middle).dot(RIGHT));
      const [low, high] = [Math.min(...along), Math.max(...along)];
      const found: Taking[] = [];
      for (const one of sides) {
        const at = middle.clone().addScaledVector(RIGHT, (one === 'right' ? high : low) * APART * 2);
        const hold = yield* takeAt(solid, 'over', at, one, matrix, metal);
        if (hold !== null) found.push(hold);
      }
      return found;
    }
    const at = point ?? this.#grasp(points, middle, shape.way);
    const found: Taking[] = [];
    for (const one of side === null ? sides : [side]) {
      let hold = yield* takeAt(solid, shape.way, at, one, matrix, metal);
      // What can't be held as it should be is held somehow.
      if (hold === null || hold.cost > BAD * 1.6) {
        const other = yield* takeAt(solid, shape.way === 'pinch' ? 'over' : 'pinch', at, one, matrix, metal);
        if (other !== null && (hold === null || other.cost < hold.cost)) hold = other;
      }
      if (hold !== null) found.push(hold);
    }
    return found.sort((a, b) => a.cost - b.cost + (a.side === 'left' ? 0.2 : 0) - (b.side === 'left' ? 0.2 : 0)).slice(0, side === null ? 2 : 1);
  }

  /** Where one takes something nobody has pointed at: near its middle, and where one gets at it from above. */
  #grasp(points: readonly Vector3[], middle: Vector3, way: Way): Vector3 {
    if (way === 'over') return middle;
    const cost = (p: Vector3) => p.distanceTo(middle) - (p.y - middle.y) * 0.8;
    return points.reduce((best, p) => (cost(p) < cost(best) ? p : best), points[0]!);
  }

  /** How the hands would do it, as far as anybody has thought about it by now. */
  #ask(thing: Thing, point: Vector3): Known {
    const { changes } = this.#verbs.bench.tris;
    if (this.#known?.thing === thing && this.#known.changes === changes && this.#known.point.distanceTo(point) < 0.05) return this.#known;
    return (this.#known = { thing, point: point.clone(), changes, search: this.holds(thing, thing.matrix(), point, null), found: null });
  }

  #look(known: Known, most: number): void {
    const until = performance.now() + most;
    while (known.found === null && performance.now() < until) {
      const { done, value } = known.search.next();
      if (done === true) known.found = value;
    }
  }

  // ---- What the rules say -------------------------------------------------------------------------

  off(thing: Thing): Stops | null {
    const { rules } = this.#verbs;
    const { slot } = thing;
    const stops = this.stops(slot) ?? rules.off(slot);
    if (stops !== null) return stops;
    rules.slacken(slot);
    // What was still on its last threads comes along, and lies with the others.
    for (const id of rules.boltsOf(slot)) {
      const bolt = this.bolt(id);
      if (bolt === null || !bolt.in || bolt.part.keeps !== undefined) continue;
      rules.turn(id, 0);
      bolt.recall(0, bolt.thread.stripped, this.work.dish, new Vector3(0.02, 0.05, 0.01));
      this.work.foley.bolt.tray(bolt.spot.size, 0.2, this.#verbs.bench.dish.position.toArray());
    }
    this.#told = false;
    return null;
  }

  on(thing: Thing, into: SlotId): Stops | null {
    const { rules, view } = this.#verbs;
    const { slot } = thing;
    if (this.copies.is(thing)) return this.#renew(thing, into);
    if (into === slot) {
      const stops = rules.on(slot);
      if (stops !== null) return stops;
      rules.slacken(slot);
      thing.put();
      this.layout.take(slot);
      return null;
    }
    // Two of a kind: what was meant for there is now what lies here.
    const swapped = rules.act({ type: 'part.swap', slot, with: into }) ?? rules.on(into);
    if (swapped !== null) return swapped;
    const other = this.thing(into)!;
    const place = this.layout.of(into);
    view.put(into, thing.object!);
    other.object = null;
    other.put();
    this.layout.take(slot);
    if (place === null) thing.lie(this.down(thing));
    else {
      this.layout.rename(into, slot);
      thing.lie(this.#placeOf(thing, this.layout.of(slot)!));
    }
    return null;
  }

  /** The new one takes the place, and the old one stays on the cloth until somebody wants it. */
  #renew(copy: Copy, into: SlotId): Stops | null {
    const { rules } = this.#verbs;
    const own = this.thing(into)!;
    const lay = this.layout.of(into);
    const old = lay === null ? null : this.copies.keep(into);
    const stops = rules.on(into, copy.grade);
    if (stops !== null) {
      if (old !== null) this.copies.drop(old.key);
      return stops;
    }
    rules.slacken(into);
    if (old !== null) {
      this.layout.take(old.key);
      this.layout.rename(into, old.key);
      old.lie(this.#placeOf(old, this.layout.of(old.key)!));
    }
    own.put();
    this.layout.take(copy.key);
    this.copies.drop(copy.key);
    return null;
  }

  down(thing: Thing): Down {
    const { key, shape: { sides } } = thing;
    const lying = this.layout.of(key) ?? this.layout.place(key, this.#footprint(thing).size, { big: sides[0] > BIG && !thing.soft, hangs: thing.soft });
    return this.#placeOf(thing, lying);
  }

  means(thing: Thing, ray: Ray): SlotId | null {
    const home = { at: new Vector3(), turned: new Quaternion() };
    let best: { slot: SlotId; far: number } | null = null;
    for (const one of this.#things.values()) {
      if (one === null || one.place === 'on') continue;
      one.home(home);
      const far = ray.distanceToPoint(home.at);
      if (far < Math.max(NEAR.least, one.shape.sides[0] * NEAR.share) && far < (best?.far ?? Infinity)) best = { slot: one.slot, far };
    }
    if (best !== null) return best.slot;
    const gaps = this.#verbs.bench.tris.gaps(ray.origin, ray.direction, 1.6).filter((slot) => this.thing(slot) !== null);
    return gaps.includes(thing.slot) ? thing.slot : gaps[0] ?? null;
  }

  bars(thing: Thing, into: SlotId): Stops | null {
    const { rules } = this.#verbs;
    if (rules.part(into).fitted) return { on: into, why: 'on', stops: [into] };
    // What has had its day has been written off, and nobody puts it back.
    const old = this.copies.is(thing) && thing.grade === null;
    return old || !this.#fits(thing, into) ? { on: into, why: 'never', stops: [into] } : rules.stops(into);
  }

  /** Only one of the same kind goes into another's place. A wire is as long as it has to be, everything else has to be as big. */
  #fits(thing: Thing, into: SlotId): boolean {
    if (into === thing.slot) return true;
    const { slots } = this.#verbs.rules.spec;
    const other = this.thing(into);
    if (other === null || slots[into]!.kind !== slots[thing.slot]!.kind) return false;
    return thing.soft || other.shape.sides.every((side, i) => Math.abs(side - thing.shape.sides[i]!) < 0.004);
  }

  done(moving: Moving, came: 'off' | 'on' | null, refused: Stops | null): void {
    if (this.#moving !== moving) return;
    this.#moving = null;
    this.#known = null;
    if (came !== null) this.known++;
    if (came === 'on' && moving.more && this.known > KNOWS) this.#chain = moving.into;
    if (came === null && refused !== null && !moving.back) this.#tell(refused);
  }

  /** A finger goes to what holds it, or to what is in front of it. */
  #tell({ why, stops }: Stops): void {
    const { work } = this;
    if (why === 'bolted') {
      const bolts = stops.map((id) => this.bolt(id)).filter((bolt): bolt is Bolt => bolt !== null && bolt.in);
      // The one that is hardest to see comes last, and there the head stays for a while.
      const list = bolts.sort((a, b) => Number(this.#verbs.hides(a)) - Number(this.#verbs.hides(b)));
      if (list.length > 0) work.then(new Finding(work, list.slice(-5), { sees: (bolt) => this.#verbs.craning.after(bolt) }));
      return;
    }
    if (why !== 'behind') return;
    const at = this.#verbs.point(stops[0]!);
    if (at !== null) work.then(new Touch(work, { at, stuff: this.stuff(stops[0]!) }));
  }

  // ---- Where they lie -----------------------------------------------------------------------------

  #footprint({ slot, shape }: Thing): Footprint {
    let print = this.#footprints.get(slot);
    if (print === undefined) {
      const { points, middle, lies: { turned } } = shape;
      const all = points.map((p) => p.clone().sub(middle).applyQuaternion(turned));
      const [xs, ys, zs] = (['x', 'y', 'z'] as const).map((axis) => all.map((p) => p[axis])) as [number[], number[], number[]];
      const [low, high] = [[Math.min(...xs), Math.min(...zs)], [Math.max(...xs), Math.max(...zs)]] as const;
      print = { size: [high[0]! - low[0]!, high[1]! - low[1]!], middle: [(low[0]! + high[0]!) / 2, (low[1]! + high[1]!) / 2], high: -Math.min(...ys) };
      this.#footprints.set(slot, print);
    }
    return print;
  }

  /** Where the middle of a thing is that lies there. */
  #placeOf(thing: Thing, { on, x, z, spin, wide, deep }: Lying): Down {
    const { middle: [a, b], high } = this.#footprint(thing);
    const base = this.#verbs.surface(on);
    const turn = new Quaternion().setFromAxisAngle(UP, spin);
    const at = new Vector3(-a, 0, -b).applyQuaternion(turn);
    at.set(at.x + x, 0, at.z + z).applyMatrix4(base);
    at.y = (on === 'cloth' ? this.#under(at, wide, deep) : base.elements[13]!) + high;
    return { on, at, turned: new Quaternion().setFromRotationMatrix(base).multiply(turn).multiply(thing.shape.lies.turned) };
  }

  /** The highest point of the cloth under a thing of that size. */
  #under({ x, z }: Vector3, wide: number, deep: number): number {
    const { cloth, tris } = this.#verbs.bench;
    const caster = new Raycaster();
    let most = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const from = new Vector3(i * wide * 0.4, 0, j * deep * 0.4).applyQuaternion(cloth.quaternion).add(new Vector3(x, 1.4, z));
      caster.set(from, UP.clone().negate());
      const [hit] = caster.intersectObject(cloth, false);
      if (hit !== undefined) most = Math.max(most, hit.point.y + THICK);
    }
    return most > 0 ? most : highest(tris, x, z, 0.02) + THICK;
  }

  /** The nearest thing that lies under a ray. */
  #lyingAt(ray: Ray, most: number): { slot: SlotId; key: string; far: number; stuff: Stuff } | null {
    const { tris } = this.#verbs.bench;
    const back = this.#root.clone().invert();
    let best: { slot: SlotId; key: string; far: number; stuff: Stuff } | null = null;
    for (const { what, on } of this.layout.all) {
      const thing = this.#called(what);
      if (thing === null || thing.place !== 'lies' || on !== 'cloth') continue;
      const moved = back.clone().multiply(thing.matrix()).multiply(thing.shape.home.clone().invert());
      // A thin thing is meant a little beside it, too.
      const hit = tris.meetsOne(thing.slot, moved, ray.origin, ray.direction, best?.far ?? most);
      const near = hit?.far ?? this.#beside(thing, ray);
      if (near !== null && near < (best?.far ?? most + 0.03)) best = { slot: thing.slot, key: what, far: near, stuff: this.stuff(thing.slot) };
    }
    return best;
  }

  /** How far away a thing is that a ray only just misses. */
  #beside(thing: Thing, ray: Ray): number | null {
    const { sides: [long], points } = thing.shape;
    if (ray.distanceToPoint(thing.way.at) > long / 2 + BESIDE) return null;
    const matrix = thing.matrix();
    const at = new Vector3();
    for (const point of points) if (ray.distanceToPoint(at.copy(point).applyMatrix4(matrix)) < BESIDE) return at.distanceTo(ray.origin);
    return null;
  }

  /** Whether anything lies on the cloth. */
  get laid(): boolean {
    return this.layout.all.some(({ on }) => on === 'cloth');
  }

  /**
   * A new one out of its box: it lies on the cloth, and goes in like any other. What was there before stays
   * on the cloth from then on. A save doesn't know of it before it is on, so whoever keeps the boxes brings it again.
   */
  bring(slot: SlotId, grade: Grade): void {
    const copy = this.copies.bring(slot, grade);
    if (copy === null) return;
    this.layout.take(copy.key);
    copy.lie(this.down(copy));
    this.work.foley.part.set('cloth', copy.shape.sides[0], this.stuff(slot), copy.middle.toArray());
    this.#told = false;
  }

  /** An old one that lies there goes away: its owner has it now, or the box has. */
  gone(slot: SlotId): boolean {
    const old = this.copies.old(slot);
    if (old === null) return false;
    if (this.#moving?.thing === old) this.work.drop();
    this.layout.take(old.key);
    this.copies.drop(old.key);
    return true;
  }

  /** Somebody wants to shut the bonnet: a finger on the first thing that is still lying there. Asked again, it lets them. */
  remind(): boolean {
    // An old one may lie there for ever.
    const [first] = this.layout.all.filter(({ on, what }) => on === 'cloth' && !what.startsWith('old:'));
    const bolt = this.work.bolts.find(({ where }) => where === 'loose');
    if (this.#told || (first === undefined && bolt === undefined)) return false;
    this.#told = true;
    const at = first === undefined ? bolt!.at.clone() : this.#called(first.what)!.middle;
    this.work.start(new Touch(this.work, { at, stuff: first === undefined ? 'steel' : this.stuff(this.#called(first.what)!.slot) }));
    this.work.note('reminds', first?.what ?? bolt!.spot.id);
    return true;
  }

  // ---- A press ------------------------------------------------------------------------------------

  /** What a press there would take: a part that lies there, one that is on, or one that belongs there. */
  #meant({ slot, gap }: Under): { slot: SlotId; gap: boolean } | null {
    if (gap !== null) return { slot: gap, gap: true };
    return slot === null || this.thing(slot) === null ? null : { slot, gap: false };
  }

  /** What comes off next is meant before what has come off. Otherwise an empty place asks for its part. */
  #gapAt({ origin, direction }: Ray, on: SlotId | null): SlotId | null {
    const [gap = null] = this.#verbs.bench.tris.gaps(origin, direction, 1.6).filter((one) => this.thing(one)?.place === 'lies');
    return gap !== null && on !== null && this.thing(on) !== null && this.stops(on) === null ? null : gap;
  }

  grab(under: Under, _press: Press): Doing | null {
    const meant = this.#meant(under);
    if (meant === null) return null;
    this.#chain = null;
    const [thing, other] = this.#which(under, meant);
    if (other !== null) {
      // The old one or the new one: nobody else decides that. A finger on both, and one knows that there are two.
      const [first, second] = [thing, other].map((one) => new Touch(this.work, { at: one.middle, stuff: this.stuff(one.slot) })) as [Touch, Touch];
      this.work.start(first);
      this.work.then(second);
      return { click: { spec: {} } };
    }
    this.#start(thing, meant.gap ? null : under.at, meant.gap);
    return {
      pull: {
        spec: { at: under.at },
        move: ({ moved, ray }) => this.#moving?.drag(moved, ray),
      },
    };
  }

  /** The one that is meant, and the other one if it could be both. */
  #which(under: Under, { slot, gap }: { readonly slot: SlotId; readonly gap: boolean }): readonly [Thing, Thing | null] {
    const own = this.thing(slot)!;
    if (gap) return this.copies.fresh(slot) === null ? [own, null] : [own, this.copies.fresh(slot)];
    const key = under.lies ? this.#lyingAt(under.ray, under.far + 0.05)?.key : undefined;
    return [key === undefined ? own : this.#called(key)!, null];
  }

  #start(thing: Thing, at: Vector3 | null, alone: boolean): void {
    const lying = this.layout.of(thing.key);
    const rest = lying === null || thing.place === 'on' ? null : this.#placeOf(thing, lying);
    const point = at ?? thing.middle;
    const known = this.#ask(thing, point);
    const side = this.#sideFor(thing, known, point);
    const moving = new Moving(this, thing, point, { side, alone, rest, ready: known.found?.filter((hold) => thing.shape.both || hold.side === side) ?? null });
    this.#moving = moving;
    this.work.start(moving);
    // `start` has asked the one before to leave, which may have been this very thing.
    this.#moving = moving;
  }

  /** The hand that has it easier, if anybody knows. Otherwise the one on that side. */
  #sideFor(thing: Thing, { found }: Known, point: Vector3): Side {
    const own: Side = point.clone().sub(new Vector3(...STAND.at)).dot(RIGHT) < -0.02 ? 'left' : 'right';
    if (found === null || found.length === 0) return thing.shape.both ? 'right' : own;
    if (thing.shape.both) return found[0]!.side;
    const [right, left] = (['right', 'left'] as const).map((side) => found.find((hold) => hold.side === side)?.cost ?? Infinity) as [number, number];
    return Math.abs(right - left) < WORSE ? own : right < left ? 'right' : 'left';
  }

  hover(under: Under): Hint | null {
    const meant = this.#meant(under);
    if (meant === null) return null;
    const [thing] = this.#which(under, meant);
    if (this.layout.of(thing.key)?.on !== 'cloth' && thing.place !== 'on') return null;
    const known = this.#ask(thing, meant.gap ? thing.middle : under.at);
    this.#look(known, LOOKS);
    if (known.found === null || known.found.length === 0) return null;
    const side = this.#sideFor(thing, known, known.point);
    const hold = known.found.find((one) => one.side === side) ?? known.found[0]!;
    const hint = (into: Goal) => {
      handOn(hold, thing.matrix(), into);
      // More to its own side than above it: one wants to see what one is about to take.
      into.at.addScaledVector(into.along.clone().cross(into.out), WAITS.back * (hold.side === 'left' ? -1 : 1)).addScaledVector(into.out, WAITS.over);
      Object.assign(into, { where: `part ${thing.slot}`, closed: 0.15 });
    };
    return Object.assign(hint, { side: hold.side });
  }

  putDown(): boolean {
    this.#chain = null;
    return this.#moving?.putDown() ?? false;
  }

  point(name: string): Vector3 | null {
    const [slot = '', place] = name.split(':').reverse();
    if (place === 'home') {
      const thing = this.thing(slot);
      if (thing === null) return null;
      const home = { at: new Vector3(), turned: new Quaternion() };
      thing.home(home);
      return home.at;
    }
    const key = this.layout.of(name) === null ? slot : name;
    const thing = this.layout.of(key) === null ? null : this.#called(key);
    return thing?.place === 'lies' ? this.#shown(thing) : null;
  }

  /** A point on a lying thing that a ray meets: the nearest to its middle that one sees. */
  #shown(thing: Thing): Vector3 {
    const { eye } = this.#verbs.player.rig;
    const middle = thing.middle;
    const points = thing.shape.points.map((p) => p.clone().applyMatrix4(thing.matrix())).sort((a, b) => a.distanceTo(middle) - b.distanceTo(middle));
    return points.find((p) => this.#lyingAt({ origin: eye, direction: p.clone().sub(eye).normalize(), distanceToPoint: () => Infinity } as unknown as Ray, 3)?.key === thing.key) ?? middle;
  }

  // ---- Every frame --------------------------------------------------------------------------------

  frame(): void {
    if (this.#verbs.player.gestures.busy) return;
    this.#moving?.release();
    this.#chain = null;
  }

  step(dt: number): void {
    for (const thing of this.#things.values()) if (thing !== null && !thing.rests) thing.rock(dt);
    if (this.#moving !== null && !this.work.busy) this.#moving = null;
    this.#agree();
    if (this.#chain !== null && !this.work.busy) this.#goOn(this.#chain);
  }

  /** Somebody else has taken something off or put it on: what one sees follows. */
  #agree(): void {
    const { rules } = this.#verbs;
    for (const slot of Object.keys(rules.spec.slots)) {
      if (slot === this.#moving?.thing.slot) continue;
      const { fitted } = rules.part(slot);
      const known = this.#things.get(slot);
      if (known === undefined && fitted) continue;
      const thing = this.thing(slot);
      if (thing === null || fitted === (thing.place === 'on')) continue;
      if (fitted) {
        thing.put();
        this.layout.take(slot);
      } else thing.lie(this.down(thing));
    }
  }

  /**
   * Holding on brings back everything that lies there, one after the other, with its bolts. What somebody has
   * to choose ends it: how something is set, or a bolt of a kind these hands don't know yet.
   */
  #goOn(last: SlotId): void {
    const { rules } = this.#verbs;
    const { work } = this;
    const loose = rules.boltsOf(last).map((id) => this.bolt(id)).filter((bolt): bolt is Bolt => bolt !== null && bolt.where === 'loose' && !work.away(bolt));
    const known = loose.filter((bolt) => work.known(bolt) >= LINE.after);
    for (const bolt of known) work.order({ bolt, sense: 'do up' });
    if (known.length > 0) return;
    this.#chain = null;
    if (loose.length > 0 || rules.spec.slots[last]!.frees !== undefined) return;
    const next = this.layout.all.map(({ what }) => this.#called(what)!).findLast((thing) => thing.place === 'lies' && this.bars(thing, thing.slot) === null);
    // The old one or the new one: that is to be chosen, too.
    if (next === undefined || this.copies.fresh(next.slot) !== null) return;
    this.#start(next, null, true);
  }

  /** Dish and cloth have gone somewhere else, and what lies on them goes along. */
  moved(): void {
    for (const lying of this.layout.all) {
      const thing = this.#called(lying.what)!;
      if (thing.place === 'lies') thing.lie(this.#placeOf(thing, lying));
    }
    this.#known = null;
  }

  show(): void {
    for (const thing of this.#things.values()) thing?.nudge();
  }

  recall(): void {
    const { rules } = this.#verbs;
    this.#moving = this.#known = this.#chain = null;
    this.#told = false;
    this.copies.clear();
    this.layout.clear();
    for (const thing of this.#things.values()) {
      if (thing === null) continue;
      Object.assign(thing.rocked, { held: false });
      if (thing.object !== null && rules.part(thing.slot).fitted) thing.put();
    }
    // In the order in which it must have come off: whatever was in front of something came first.
    const off = Object.keys(rules.spec.slots).filter((slot) => !rules.part(slot).fitted && this.thing(slot) !== null);
    const depth = (slot: SlotId): number => Math.max(0, ...[...rules.spec.slots[slot]!.behind, ...rules.spec.slots[slot]!.under].filter((one) => off.includes(one)).map((one) => depth(one) + 1));
    for (const slot of off.sort((a, b) => depth(a) - depth(b))) {
      const thing = this.thing(slot)!;
      thing.lie(this.down(thing));
    }
    for (const { slot, bad } of rules.removed) {
      const old = this.copies.keep(slot, bad);
      old?.lie(this.down(old));
    }
  }
}

interface Footprint {
  /** Metres along x and z of a thing that lies as it lies best, and where the middle of that is, seen from its own. */
  readonly size: readonly [number, number];
  readonly middle: readonly [number, number];
  /** Its own middle over what it lies on. */
  readonly high: number;
}
