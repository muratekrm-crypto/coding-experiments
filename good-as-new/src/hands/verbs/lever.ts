/**
 * The belt is made tight with a bar behind the alternator. One hand pulls, the other has a finger on the
 * rubber, and it gets tighter under one's eyes. What is right nobody says: one feels it, and does the nut up.
 *
 * Friction keeps the alternator where the bar has left it as long as its nuts are finger tight. Without them
 * it falls back by its own weight.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferAttribute, Mesh, Object3D } from 'three';
import type { Press } from '../../input/gestures/types.ts';
import type { Game } from '../../sim/index.ts';
import { palmAt } from '../arm.ts';
import { alongAt, leanBy } from '../bay.ts';
import type { Grip } from '../bay.ts';
import { clamp } from '../ease.ts';
import { BELT } from '../feel.ts';
import { FINGER, TIP } from '../holds.ts';
import type { Goal, Hint, Job } from '../job.ts';
import type { Side } from '../limb.ts';
import { reachFor } from '../reach.ts';
import type { Reach } from '../reach.ts';
import { BAR, ringOf } from '../spanner.ts';
import { AHEAD, RIGHT, STAND, whereverIStand } from '../stand.ts';
import { finish, gripFor } from './grip.ts';
import type { Found, Search } from './grip.ts';
import type { Parts } from './pull.ts';
import type { Doing, Under, Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

const UP = new Vector3(0, 1, 0);
/** From here on a nut holds the alternator, and nobody swings it. */
const HOLDS = 0.5;
/** Milliseconds a frame gives to finding room for the bar, and lines in the metal at which there is none. */
const [LOOKS, ROOM] = [2, 9];
/** Radians the bar leans outwards before anybody pulls, and ways it may lean along the engine. */
const [LEANS, TILTS] = [[-0.25, -0.1, 0.1], [0, 0.35, -0.35, 0.65, -0.65]];
/** What friction takes back when the bar comes out, and how fast something falls that nothing holds: turns of the lever a second. */
const [KEEPS, FALLS] = [0.97, 4.5];
/** Metres the finger has the belt out of its line, more on a slack one, and how far it stands off while it waits. */
const FEELS = { on: 0.001, off: 0.03 } as const;
/** Share of a run beside its ends where nobody puts a finger. */
const MIDDLE = 0.2;

/** The bar in its place: where its tip is, seen from the alternator, which way it goes from there, and how a hand has it. */
interface Room {
  readonly tip: Vector3;
  readonly out: Vector3;
  readonly side: Side;
  readonly grip: Grip;
}

export class Levering implements Verb {
  readonly id = 'lever';
  readonly verbs: Verbs;
  readonly #parts: Pick<Parts, 'shapes'>;
  /** What of this car it is about: the pulleys of pump and alternator, and what goes over them. */
  #pulleys: readonly [Object3D | null, Object3D | null] = [null, null];
  #belt: Mesh | null = null;
  #job: Pulling | null = null;
  #room: { readonly changes: number; readonly search: Search<Room | null>; found: Room | null | undefined } | null = null;
  /** How firmly its nuts held when somebody last looked, and turns it stands while it falls. */
  #grips = '';
  #falls: number | null = null;
  #game: Game | null = null;

  constructor(verbs: Verbs, parts: Pick<Parts, 'shapes'>) {
    [this.verbs, this.#parts] = [verbs, parts];
    whereverIStand(() => { this.#room = null; });
  }

  // ---- What there is ------------------------------------------------------------------------------

  /** What makes the belt tight. */
  get arm(): string {
    return this.verbs.rules.spec.belt.arm;
  }

  get adjust(): number {
    return this.verbs.rules.part(this.arm).adjust;
  }

  /** 1 is right, 0 hangs. */
  get tension(): number {
    const { rules } = this.verbs;
    return rules.part(rules.spec.belt.slot).fitted ? Math.max(0, this.adjust - this.free) : 0;
  }

  /** Turns that only take up what the belt has stretched in its life. */
  get free(): number {
    const { rules } = this.verbs;
    return 1.5 * rules.part(rules.spec.belt.slot).wear;
  }

  /** Turns after pulling so far, from where it was. */
  pulled(from: number, metres: number): number {
    const free = Math.max(0.05, this.free);
    const start = from < free ? (from / free) * BELT.slack : BELT.slack + (from - free) * BELT.turn;
    const now = Math.max(0, start + metres);
    return Math.min(BELT.most, now < BELT.slack ? (now / BELT.slack) * free : free + (now - BELT.slack) / BELT.turn);
  }

  /** Away from the engine, the way that makes it tight. */
  get away(): Vector3 {
    const [pump, own] = this.#pulleys.map((node, i) => node?.getWorldPosition(new Vector3()) ?? this.verbs.view.at(i === 0 ? 'water_pump' : this.arm, new Vector3())) as [Vector3, Vector3];
    return own.sub(pump).setY(0).normalize();
  }

  matrix(): Matrix4 {
    const node = this.verbs.view.part(this.arm)!;
    node.updateWorldMatrix(true, false);
    return node.matrixWorld;
  }

  /** It can swing, and there is a belt on it that wants to be tight. */
  get #swings(): boolean {
    const { rules } = this.verbs;
    const { belt, slots } = rules.spec;
    return rules.part(belt.arm).fitted && rules.part(belt.slot).fitted && rules.car.live.rpm === 0 && (slots[belt.arm]!.frees ?? []).every((id) => rules.grip(id) <= HOLDS);
  }

  /** The middle of the upper run as it hangs just now, and which way is out there. */
  run(): { at: Vector3; out: Vector3 } | null {
    const [pump, own] = this.#pulleys;
    if (this.#belt === null || pump === null || own === null) return null;
    this.#belt.updateWorldMatrix(true, false);
    const inside = this.#belt.matrixWorld.clone().invert();
    const [a, b] = [pump, own].map((node) => node.getWorldPosition(new Vector3()).applyMatrix4(inside)) as [Vector3, Vector3];
    const way = b.clone().sub(a).setZ(0);
    const long = way.length();
    way.divideScalar(long);
    const up = new Vector3(-way.y, way.x, 0);
    if (up.y < 0) up.negate();
    const position = this.#belt.geometry.getAttribute('position') as BufferAttribute;
    const [sum, p] = [new Vector3(), new Vector3()];
    let [n, top] = [0, 0];
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const from = p.clone().sub(a);
      const [t, high] = [from.dot(way) / long, from.dot(up)];
      if (t < 0.5 - MIDDLE || t > 0.5 + MIDDLE || high < 0) continue;
      sum.add(p);
      top = Math.max(top, high);
      n++;
    }
    if (n === 0) return null;
    sum.divideScalar(n);
    // Its outer face: that is where a finger lies.
    sum.addScaledVector(up, Math.max(0, top - sum.clone().sub(a).dot(up)) * 0.5);
    return { at: sum.applyMatrix4(this.#belt.matrixWorld), out: up.transformDirection(this.#belt.matrixWorld) };
  }

  // ---- Room for the bar ---------------------------------------------------------------------------

  /** Where a bar goes behind it, so that neither bar nor fist nor arm is in the metal. */
  *#look(): Search<Room | null> {
    const { tris } = this.verbs.bench;
    const shape = this.#parts.shapes.of(this.arm);
    if (shape === null) return null;
    const matrix = this.matrix().clone();
    const inside = matrix.clone().invert();
    const middle = shape.middle.clone().applyMatrix4(matrix);
    const away = this.away;
    const along = away.clone().cross(UP).normalize();
    const { lever: _, ring } = ringOf(BAR);
    const long = ring.length();
    // Its skin on the side of the engine, not too low.
    const behind = shape.points.map((p) => p.clone().applyMatrix4(matrix)).filter((p) => p.clone().sub(middle).dot(away) < -0.02 && p.y > middle.y - 0.02);
    const tries: { cost: number; tip: Vector3; out: Vector3 }[] = [];
    for (let i = 0; i < behind.length; i += Math.max(1, Math.floor(behind.length / 14))) {
      yield;
      const tip = behind[i]!.clone().addScaledVector(away, -0.008);
      for (const lean of LEANS) for (const tilt of TILTS) {
        const out = UP.clone().addScaledVector(away, lean).addScaledVector(along, tilt).normalize();
        const side = out.clone().cross(AHEAD).setLength(0.009);
        const [from, to] = [tip.clone().addScaledVector(out, 0.012), tip.clone().addScaledVector(out, long + 0.08)];
        const lines = [side, side.clone().negate()].filter((off) => tris.crosses(from.clone().add(off), to.clone().add(off))).length;
        // Nobody holds a bar before their own eyes.
        const near = Math.max(0, 0.42 - to.distanceTo(new Vector3(...STAND.at))) * 8;
        tries.push({ cost: lines * 3 + near + Math.abs(tilt) * 0.5 + (middle.y - tip.y) * 4 + tip.distanceTo(middle), tip, out });
      }
    }
    tries.sort((a, b) => a.cost - b.cost);
    let best: { cost: number; room: Room } | null = null;
    for (const { cost, tip, out } of tries.slice(0, 5)) {
      const own: Side = tip.clone().addScaledVector(out, long).sub(new Vector3(...STAND.at)).dot(RIGHT) < -0.05 ? 'left' : 'right';
      const found: Found | null = yield* gripFor({ at: tip, out, tool: BAR }, own, tris);
      if (found === null || found.through > ROOM) continue;
      const all = cost + found.cost;
      if (best === null || all < best.cost) best = { cost: all, room: { tip: tip.clone().applyMatrix4(inside), out: out.clone().transformDirection(inside), side: own, grip: found.grip } };
    }
    return best?.room ?? null;
  }

  /** `most`: milliseconds, or null for as long as it takes. */
  #roomFor(most: number | null): Room | null | undefined {
    const { changes } = this.verbs.bench.tris;
    if (this.#room === null || this.#room.changes !== changes) this.#room = { changes, search: this.#look(), found: undefined };
    const room = this.#room;
    if (most === null) room.found ??= finish(room.search);
    const until = performance.now() + (most ?? 0);
    while (room.found === undefined && performance.now() < until) {
      const { done, value } = room.search.next();
      if (done === true) room.found = value ?? null;
    }
    return room.found;
  }

  // ---- A press ------------------------------------------------------------------------------------

  grab({ slot, lies, at }: Under, _press: Press): Doing | null {
    if (slot !== this.arm || lies || !this.#swings) return null;
    const room = this.#roomFor(null);
    if (room == null) return null;
    const job = new Pulling(this, room);
    this.#falls = null;
    this.verbs.work.start(job);
    this.#job = job;
    return { pull: { spec: { at }, move: ({ moved }) => { if (moved !== null) job.drag(moved); } } };
  }

  hover({ slot, lies }: Under): Hint | null {
    if (slot !== this.arm || lies || !this.#swings) return null;
    const room = this.#roomFor(LOOKS);
    const run = this.run();
    if (room == null || run === null) return null;
    const { work, bench: { tris } } = this.verbs;
    const other: Side = room.side === 'right' ? 'left' : 'right';
    const reach = fingerOn(run, work.limbs[other].shoulder(), other, tris, work.limbs[other]);
    return Object.assign((into: Goal) => putFinger(this.run() ?? run, reach, into, FEELS.off, 'lever'), { side: other });
  }

  putDown(): boolean {
    const had = this.#job !== null;
    this.#job?.release();
    return had;
  }

  frame(): void {
    if (this.#job === null || this.verbs.player.gestures.busy) return;
    this.#job.release();
    this.#job = null;
  }

  step(dt: number): void {
    const { rules } = this.verbs;
    const { belt } = rules.spec;
    const now = this.#holds.map((grip) => grip.toFixed(2)).join();
    // Somebody has turned its nuts just now. Did that let it go?
    if (this.#grips !== '' && now !== this.#grips && rules.car.live.hand !== belt.arm) this.#falls = this.adjust;
    this.#grips = now;
    this.#fall(dt);
  }

  /** How firmly each of its nuts holds. */
  get #holds(): readonly number[] {
    const { rules } = this.verbs;
    return (rules.spec.slots[this.arm]!.frees ?? []).map((id) => rules.grip(id));
  }

  /** Turns at which friction in them has it. */
  get #least(): number {
    return BELT.most * this.verbs.rules.stays(this.#holds);
  }

  /** The bar is out: friction has it, or it falls back. */
  let(): void {
    this.#falls = this.adjust;
  }

  #fall(dt: number): void {
    if (this.#falls === null) return;
    const { verbs: { rules, work }, arm } = this;
    const least = this.#least;
    if (!rules.part(arm).fitted || this.adjust <= least + 1e-3) {
      this.#falls = null;
      return;
    }
    const to = Math.max(least, this.adjust - FALLS * dt);
    rules.lean(arm, to, false);
    if (to > least + 1e-3) return;
    work.foley.knock('aluminium', 0.35, this.verbs.view.at(arm, new Vector3()).toArray());
    work.note('falls', arm);
  }

  leaves(): void {
    const { rules } = this.verbs;
    // What nothing holds any more doesn't stay up only because nobody looks.
    if (this.#falls !== null && rules.game === this.#game) rules.lean(this.arm, Math.min(this.adjust, this.#least), false);
    [this.#pulleys, this.#belt, this.#job, this.#falls, this.#room] = [[null, null], null, null, null, null];
  }

  recall(): void {
    const { rules, view } = this.verbs;
    this.#game = rules.game;
    // From their parts: one that lies on the cloth just now isn't in the car.
    this.#pulleys = [view.part('water_pump')?.getObjectByName('pump_pulley') ?? null, view.part(this.arm)?.getObjectByName('alternator_pulley') ?? null];
    this.#belt = (view.part(rules.spec.belt.slot)?.getObjectByName('belt') as Mesh | undefined) ?? null;
    this.#job = null;
    this.#falls = null;
    this.#grips = '';
    this.#room = null;
    // Whoever opens a save has their hands free.
    if (rules.car.live.hand === this.arm) rules.lean(this.arm, this.adjust, false);
  }
}

/** How a finger gets to the belt, for a hand of that side. */
function fingerOn({ at, out }: { at: Vector3; out: Vector3 }, shoulder: Vector3, side: Side, metal: Parameters<typeof reachFor>[4], limb: { mirror(at: Vector3, way?: boolean): Vector3 }): Reach & { back: Vector3; side: Side } {
  const back = limb.mirror(out.clone().addScaledVector(AHEAD, -0.5).normalize(), true);
  const seen = { ...metal, crosses: (a: Vector3, b: Vector3) => metal.crosses(limb.mirror(a.clone()), limb.mirror(b.clone())) } as typeof metal;
  return { ...reachFor(limb.mirror(at.clone()), TIP, back, shoulder, seen), back: limb.mirror(back.clone(), true), side };
}

function putFinger({ at, out }: { at: Vector3; out: Vector3 }, { lean, elbow, fore, back, side }: ReturnType<typeof fingerOn>, into: Goal, off: number, where: string): void {
  const way = side === 'left' ? mirroredWay(fore) : fore;
  palmAt(at.clone().addScaledVector(out, off), TIP, back, way, into, side === 'left' ? -1 : 1);
  Object.assign(into, { where, hold: FINGER, closed: 1, elbow, bare: true });
  into.lean.copy(lean);
}
const mirroredWay = (way: Vector3): Vector3 => way.clone().addScaledVector(RIGHT, -2 * way.dot(RIGHT));

/** One hand at the bar, the other on the belt. */
class Pulling implements Job {
  readonly side: Side;
  readonly #all: Levering;
  readonly #room: Room;
  readonly #from: number;
  readonly #game: Game;
  #reach: ReturnType<typeof fingerOn> | null = null;
  #held = true;
  #on = false;
  #touched = false;
  #time = 0;
  #moved = 0;
  /** Where the hand is by now, in turns, and how far the bar has gone with it, in metres. */
  #now: number;
  #swung = 0;

  constructor(all: Levering, room: Room) {
    [this.#all, this.#room, this.side] = [all, room, room.side];
    this.#from = this.#now = all.adjust;
    this.#game = all.verbs.rules.game;
  }

  drag(moved: Vector3): void {
    this.#moved = moved.dot(this.#all.away) + moved.y * 0.25;
  }

  release(): void {
    this.#held = false;
  }

  leave(): void {
    if (!this.#on) return;
    this.#on = false;
    const { verbs: { rules, work }, arm } = this.#all;
    // Somebody has opened a save: there it is as it was then.
    if (rules.game !== this.#game) return;
    rules.lean(arm, this.#now * KEEPS, false);
    rules.adjust(arm, this.#now * KEEPS);
    this.#all.let();
    work.foley.knock('steel', 0.3, this.#tip().toArray());
    work.note('set', arm);
  }

  #tip(): Vector3 {
    return this.#room.tip.clone().applyMatrix4(this.#all.matrix());
  }

  step(dt: number, into: Goal): boolean {
    const { verbs: { work, rules }, arm } = this.#all;
    this.#time += dt;
    const { grip, out } = this.#room;
    work.limbs[this.side].tool(BAR);
    const away = this.#all.away;
    const long = ringOf(BAR).ring.length();
    into.bare = false;
    into.at.copy(this.#tip());
    // The bar turns about what it leans on, and the hand goes as far as the mouse does.
    const axis = into.out.copy(out).transformDirection(this.#all.matrix()).clone().cross(away).normalize();
    into.out.applyQuaternion(new Quaternion().setFromAxisAngle(axis, clamp(this.#swung / long, -0.35, 0.6)));
    into.along.copy(alongAt(into.out, (grip.arc[0] + grip.arc[1]) / 2));
    leanBy(grip.lean, into.lean);
    Object.assign(into, { elbow: grip.elbow, roll: 0, where: this.#on ? 'hold bar' : 'bar', closed: 1 });
    into.clear.copy(into.out).multiplyScalar(0.1);
    if (!this.#on) {
      if (!work.thereWith(BAR, 0.012) && this.#time < 1.3) return this.#held || this.#time < 0.9;
      this.#on = true;
      work.foley.knock('steel', 0.4, this.#tip().toArray());
      work.foley.knock('aluminium', 0.3, this.#tip().toArray());
      work.note('takes', 'bar');
    }
    if (!this.#held) {
      this.leave();
      return false;
    }
    const before = this.#now;
    const wants = this.#all.pulled(this.#from, this.#moved);
    const { tension: tight } = this.#all;
    // What it takes to get there is felt in how slowly it follows.
    this.#now += (wants - this.#now) * (1 - Math.exp(-dt / (0.03 + 0.05 * tight)));
    this.#swung += (this.#moved - this.#swung) * (1 - Math.exp(-dt / (0.02 + 0.05 * tight)));
    if (Math.abs(this.#now - before) > 1e-4 || rules.car.live.hand !== arm) rules.lean(arm, this.#now, true);
    const speed = Math.abs(this.#now - before) / Math.max(dt, 1e-6);
    const run = this.#all.run();
    if (run !== null && tight > 0.02 && speed > 0.02) work.foley.belt(clamp(speed * 0.35, 0, 1), clamp(tight / 2, 0, 1), run.at.toArray());
    const hard = clamp((tight - 1.2) / 0.9, 0, 1);
    const t = work.time * Math.PI * 2;
    // Whoever has to pull that hard trembles.
    into.out.addScaledVector(away, hard * 0.012 * (Math.sin(t * 9.1) + 0.6 * Math.sin(t * 13.3))).normalize();
    work.strain(away.multiplyScalar(-0.55 * tight));
    into.closed = 1 + 0.05 * clamp(tight, 0, 1.5);
    return rules.part(arm).fitted;
  }

  /** The finger on the belt goes up and down with it. */
  other(_dt: number, into: Goal): boolean {
    const { verbs: { work, bench }, tension } = this.#all;
    const run = this.#all.run();
    if (run === null) return false;
    const side: Side = this.side === 'right' ? 'left' : 'right';
    this.#reach ??= fingerOn(run, work.limbs[side].shoulder(), side, bench.tris, work.limbs[side]);
    putFinger(run, this.#reach, into, -FEELS.on * (1 + 2 * clamp(1 - tension, 0, 1)), 'belt');
    into.clear.copy(run.out).multiplyScalar(0.06);
    if (!this.#touched && work.thereToo(0.006)) {
      this.#touched = true;
      work.foley.knock('rubber', 0.18, run.at.toArray());
      work.note('touch', 'belt');
    }
    return true;
  }
}
