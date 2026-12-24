/**
 * The alternator: something heavy that swings on one bolt, sits as if it had grown there, and comes
 * loose with a pop. It knows where it is; the jobs further down are what a hand does with it.
 */
import { Object3D, Quaternion, Ray, Vector3 } from 'three';
import type { BufferAttribute } from 'three';
import { palmAt } from './arm.ts';
import type { Bay } from './bay.ts';
import { CLOTH, leanBy } from './bay.ts';
import { Carried, Wobble, clamp, mix } from './ease.ts';
import { HAND, PART } from './feel.ts';
import { GRIPS } from './grips.ts';
import { OVER } from './holds.ts';
import type { Goal, Job } from './job.ts';
import type { Work } from './work.ts';

const DEGREE = Math.PI / 180;
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** Seen from its pivot: the middle of the body. */
export const BODY = new Vector3(0.005, 0.088, -0.04);
const RADIUS = 0.061;
/**
 * How a hand goes round it, as seen from the body: the palm over the top of it, the fingers down the far
 * side, the thumb on the near one, and the forearm off to where its owner stands.
 */
export const GRIP = { back: new Vector3(0.259, 0.966, 0), fore: new Vector3(-0.8754, 0.2346, -0.4226), at: new Vector3(0.0141, 0.0527, -0.04) } as const;
/** How far fingers are closed on their way round it, and when they have let go. */
const COMES = 0.7;
const OPEN = 0.3;
/** Where the shoulder leans for that and where the elbow goes, in the car and over the cloth. */
const LEANS = { car: { lean: [0.2, -0.1, 0.12], elbow: 40 }, cloth: { lean: [0, 0.3, 0], elbow: -75 } } as const;
/** On the side of the body, away from both bolts. */
const FLANK = new Vector3(0.042, 0.105, 0.01);
/** The hollow of the open hand, seen from the wrist. */
export const PALM = new Vector3(...GRIPS.heavy.at).divideScalar(100);
/** The way it comes out from under its bracket, and the height it is carried at. */
const OUT = new Vector3(-0.92, 0.38, -0.1).normalize();
const CARRY = 0.945;
/** Lying on the cloth, in degrees: which way it points, and how it lies when it touches and when it's still. */
const LIES = { turn: -75, touches: -48, still: -66 } as const;
/** The heavy end of it, seen from the body: it hangs down from the hand. */
const HEAVY = new Vector3(0, 0, -0.03);

export type Place = 'on' | 'hand' | 'cloth';

export class Alternator {
  readonly bay: Bay;
  readonly object: Object3D;
  place: Place = 'on';
  /** How it stands on its pivot, in degrees, and how much it is being rocked on top of that. */
  readonly lean = new Wobble();
  readonly rock = new Wobble();
  /** Nobody has a hand on it: it swings until it is tired of it. */
  free = false;
  stands = 0;
  rocked = 0;
  /** What it is being rocked about, seen from its pivot: another bolt that still holds it. */
  readonly about = new Vector3();
  /** Where it is in the world, once it's off. */
  readonly way = new Carried();
  /** How it turns in the grip, tips forward and pulls the hand down with it. */
  readonly #turns = new Wobble();
  readonly #tips = new Wobble();
  readonly #sinks = new Wobble();
  /** 1 when it has just touched the cloth, 0 when it lies still. */
  readonly #rolls = new Wobble();
  /** Height of its middle over the cloth, for every degree from `still` to `touches`. */
  readonly #heights: readonly number[];
  readonly rest: { readonly at: Vector3; readonly turned: Quaternion };

  constructor(bay: Bay) {
    this.bay = bay;
    this.object = bay.alternator;
    this.#heights = this.#measure();
    this.rest = this.lies(0);
  }

  #measure(): number[] {
    const position = this.bay.alternatorShape.getAttribute('position') as BufferAttribute;
    const p = new Vector3();
    return Array.from({ length: LIES.touches - LIES.still + 1 }, (_, i) => {
      const turn = new Quaternion().setFromAxisAngle(Z, (LIES.still + i) * DEGREE);
      let low = 0;
      for (let k = 0; k < position.count; k++) low = Math.min(low, p.fromBufferAttribute(position, k).sub(BODY).applyQuaternion(turn).y);
      return -low;
    });
  }

  /** On the cloth: at 1 it has only just touched it, at 0 it has rolled over and lies still. */
  lies(share: number): { at: Vector3; turned: Quaternion } {
    const most = LIES.touches - LIES.still;
    const by = share * most;
    const i = clamp(Math.floor(by), 0, most - 1);
    const t = clamp(by - i, 0, 1);
    const high = this.#heights[i]! * (1 - t) + this.#heights[i + 1]! * t;
    const turn = new Quaternion().setFromAxisAngle(Y, LIES.turn * DEGREE);
    const way = Z.clone().applyQuaternion(turn).cross(Y);
    return {
      at: new Vector3(CLOTH.at.x, this.bay.clothTop + high - 0.001, CLOTH.at.z).addScaledVector(way, RADIUS * by * DEGREE),
      turned: turn.multiply(new Quaternion().setFromAxisAngle(Z, (LIES.still + by) * DEGREE)),
    };
  }

  /** How far that moves its foot, in the space of the engine. */
  get shift(): Vector3 {
    return this.about.clone().sub(this.about.clone().applyAxisAngle(Z, this.rock.value * DEGREE));
  }

  /** Where it belongs, as the middle of its body and its turn. */
  home(into: { at: Vector3; turned: Quaternion }): void {
    const { object } = this.bay.mounts.engine;
    object.updateMatrixWorld();
    const swing = new Quaternion().setFromAxisAngle(Z, (this.lean.value + this.rock.value) * DEGREE);
    into.turned.copy(object.quaternion).multiply(swing);
    into.at.copy(BODY).applyQuaternion(swing).add(this.bay.pivot).add(this.shift).applyMatrix4(object.matrixWorld);
  }

  /** Where its middle belongs. */
  get bracket(): Vector3 {
    const home = { at: new Vector3(), turned: new Quaternion() };
    this.home(home);
    return home.at;
  }

  /** The middle of its body. */
  get middle(): Vector3 {
    this.object.updateWorldMatrix(true, false);
    return BODY.clone().applyMatrix4(this.object.matrixWorld);
  }

  takeOff(): void {
    const now = { at: new Vector3(), turned: new Quaternion() };
    this.home(now);
    this.place = 'hand';
    this.bay.mounts.engine.object.remove(this.object);
    this.bay.mounts.engine.object.parent!.add(this.object);
    this.way.put(now.at, now.turned);
    this.rock.value = this.rock.velocity = this.rocked = 0;
    this.#show();
  }

  putOn(): void {
    this.place = 'on';
    this.object.removeFromParent();
    this.bay.mounts.engine.object.add(this.object);
    this.#show();
  }

  step(dt: number): void {
    this.lean.step(dt, this.stands, 3.4, 0.42);
    if (this.free) this.rock.step(dt, this.rocked, ...PART.swings);
    else this.rock.step(dt, this.rocked, 8, 0.55);
    this.#show();
  }

  /** Moves it through the world. `held` says how much of its weight hangs from the hand. */
  carry(dt: number, at: Vector3, turned: Quaternion, held: number): void {
    this.way.step(dt, at, turned);
    const { velocity } = this.way;
    this.#turns.step(dt, (PART.turns + clamp(velocity.x * 0.3, -0.16, 0.16)) * held, 2.4, 0.3);
    this.#tips.step(dt, (PART.tips + clamp(velocity.z * -0.2, -0.06, 0.08)) * held, 2.8, 0.34);
    this.#sinks.step(dt, -PART.sinks * held, 2.2, 0.42);
    this.#show();
  }

  /** It has touched the cloth and rolls until it lies. `false` once it's still. */
  settle(dt: number, fresh: boolean): boolean {
    if (fresh) Object.assign(this.#rolls, { value: 1, velocity: 0 });
    const share = this.#rolls.step(dt, 0, 1.9, 0.5);
    const { at, turned } = this.lies(share);
    this.way.put(at, turned);
    this.carry(dt, at, turned, 0);
    return Math.abs(share) > 0.06 || Math.abs(this.#rolls.velocity) > 0.9;
  }

  /** Nothing hangs from anything. */
  still(): void {
    for (const each of [this.#turns, this.#tips, this.#sinks]) each.value = each.velocity = 0;
  }

  /** Where the hand has it: its middle and its turn, before its weight has its way. */
  #held(): { at: Vector3; turned: Quaternion } {
    if (this.place !== 'on') return { at: this.way.at.clone().setY(this.way.at.y + this.#sinks.value), turned: this.way.turned.clone() };
    this.object.updateWorldMatrix(true, false);
    return { at: this.middle, turned: this.object.getWorldQuaternion(new Quaternion()) };
  }

  #show(): void {
    const { object } = this;
    if (this.place === 'on') {
      object.position.copy(this.bay.pivot).add(this.shift);
      object.quaternion.setFromAxisAngle(Z, (this.lean.value + this.rock.value) * DEGREE);
      return;
    }
    const { at, turned } = this.#held();
    const grip = GRIP.at.clone().applyQuaternion(turned);
    const heavy = HEAVY.clone().applyQuaternion(turned).sub(grip);
    const axis = heavy.cross(new Vector3(0, -1, 0));
    const tip = axis.lengthSq() < 1e-8 ? new Quaternion() : new Quaternion().setFromAxisAngle(axis.normalize(), this.#tips.value);
    object.quaternion.copy(tip).multiply(turned).multiply(new Quaternion().setFromAxisAngle(Z, this.#turns.value));
    const middle = grip.clone().negate().applyQuaternion(tip).add(grip).add(at);
    object.position.copy(BODY).applyQuaternion(object.quaternion).negate().add(middle);
  }

  /** A hand that has gone round it, or has slipped round it by so many degrees. The way it was turned when it touched the cloth is the way the hand stays. */
  hold(into: Goal, stays: Quaternion | null = null, slipped = 0): void {
    const { at, turned } = this.#held();
    if (stays !== null) turned.copy(stays);
    if (slipped !== 0) turned.multiply(new Quaternion().setFromAxisAngle(Z, slipped * DEGREE));
    const over = this.place === 'on' ? 0 : clamp((-1.42 - at.z) / 0.35, 0, 1);
    leanBy([0, 1, 2].map((i) => mix(LEANS.car.lean[i]!, LEANS.cloth.lean[i]!, over)) as [number, number, number], into.lean);
    into.elbow = mix(LEANS.car.elbow, LEANS.cloth.elbow, over);
    into.hold = OVER;
    palmAt(at.add(GRIP.at.clone().applyQuaternion(turned)), PALM, GRIP.back.clone().applyQuaternion(turned), GRIP.fore.clone().applyQuaternion(turned), into);
  }

  /** A place on it that no bolt sits on, for whoever wants to point at it. */
  get flank(): Vector3 {
    this.object.updateWorldMatrix(true, false);
    return FLANK.clone().applyMatrix4(this.object.matrixWorld);
  }

  /** Whether a ray means it. */
  under(ray: Ray): boolean {
    return ray.distanceToPoint(this.middle) < RADIUS * 1.25;
  }
}

/** Takes it off, carries it, lays it down; or picks it up and puts it back. All in one go or bit by bit. */
export class Moving implements Job {
  readonly #part: Alternator;
  readonly #work: Work;
  readonly #rules: { off(): boolean; on(): boolean };
  /** `sit`: still in its place. `take`: about to be lifted off the cloth. */
  phase: 'sit' | 'take' | 'close' | 'pop' | 'carry' | 'offer' | 'seat' | 'lay' | 'settle' | 'leave';
  #held = true;
  #time = 0;
  /** What the hand has done since the press, in metres, and where the cursor points. */
  readonly #moved = new Vector3();
  readonly #ray = new Ray();
  /** Which way it is being pushed, and how far that went. */
  #side = 0;
  #turned = 0;
  loosened = 0;
  /** It came from the cloth, so near its place it wants to go back in. */
  readonly #back: boolean;
  readonly #goal = { at: new Vector3(), turned: new Quaternion() };
  #pinch = 0;
  #there = false;
  /** How it was turned when it touched the cloth. */
  #touched: Quaternion | null = null;

  constructor(part: Alternator, work: Work, rules: { off(): boolean; on(): boolean }) {
    [this.#part, this.#work, this.#rules] = [part, work, rules];
    this.#back = part.place !== 'on';
    this.phase = this.#back ? 'take' : 'sit';
  }

  drag(moved: Vector3 | null, ray: Ray): void {
    if (moved !== null) this.#moved.copy(moved);
    this.#ray.copy(ray);
  }

  release(): void {
    this.#held = false;
  }

  /** Something else has come in between. */
  leave(): void {
    const part = this.#part;
    part.rocked = 0;
    if (part.place === 'on') return;
    // Nobody drops an alternator.
    part.way.put(part.rest.at, part.rest.turned);
    part.still();
    part.place = 'cloth';
    part.carry(0, part.rest.at, part.rest.turned, 0);
  }

  #next(phase: Moving['phase']): void {
    this.phase = phase;
    this.#time = 0;
    if (phase === 'leave') this.#work.note('lets go', 'alternator');
  }

  /** The hand has got there, and from then on it has it. */
  #round(): boolean {
    this.#there ||= this.#work.there(0.008);
    return this.#there;
  }

  step(dt: number, into: Goal): boolean {
    const [part, work] = [this.#part, this.#work];
    this.#time += dt;
    const { foley } = work;
    const spot = part.middle.toArray();
    into.closed = 1;
    into.where = 'hold';
    switch (this.phase) {
      case 'sit': {
        if (this.#round()) this.#rock(dt, spot);
        else {
          into.closed = COMES;
          if (!this.#held && this.#time > 0.4) this.#next('leave');
        }
        break;
      }
      case 'take': {
        if (!this.#round()) {
          into.closed = COMES;
          if (!this.#held && this.#time > 0.4) this.#next('leave');
        } else this.#next('close');
        break;
      }
      case 'close': {
        // Nobody lifts anything before the fingers are round it.
        if (this.#time > 0.14 * work.quick) {
          part.place = 'hand';
          part.way.send(0.2 * work.quick * PART.weight, new Vector3(0, 0.03, 0));
          this.#next('carry');
          foley.cloth(0.5, spot);
          work.note('lifted', 'alternator');
        }
        break;
      }
      case 'pop': {
        part.home(this.#goal);
        this.#goal.at.addScaledVector(OUT, PART.pop);
        part.carry(dt, this.#goal.at, this.#goal.turned, 1);
        if (this.#time > 0.1) {
          part.way.send(0.24 * work.quick * PART.weight, new Vector3(0, 0.06, 0));
          this.#next('carry');
        }
        break;
      }
      case 'carry': {
        this.#follow();
        part.carry(dt, this.#goal.at, this.#goal.turned, 1);
        if (this.#back && this.#near()) {
          part.way.send(0.16 * work.quick * PART.weight, new Vector3(0, 0.02, 0));
          this.#next('offer');
        } else if (!this.#held && (this.#back || this.#time > 0.12)) {
          const far = part.way.at.distanceTo(part.rest.at);
          part.way.send((HAND.least + HAND.further * Math.sqrt(far)) * work.quick * PART.lays, new Vector3(0, 0.03 + far * 0.18, 0));
          this.#next('lay');
        }
        break;
      }
      case 'offer': {
        part.home(this.#goal);
        this.#goal.at.addScaledVector(OUT, 0.03);
        part.carry(dt, this.#goal.at, this.#goal.turned, 0.4);
        if (this.#held && !this.#near()) {
          part.way.send(0.2 * work.quick * PART.weight, null);
          this.#next('carry');
        } else if (part.way.left < 0.004 && (!this.#held || this.#time > 0.45)) {
          part.way.send(0.1);
          this.#next('seat');
        }
        break;
      }
      case 'seat': {
        part.home(this.#goal);
        part.carry(dt, this.#goal.at, this.#goal.turned, 0);
        if (part.way.left < 0.0012) {
          part.still();
          part.putOn();
          this.#rules.on();
          foley.part.set('engine', 0.16, 'aluminium', spot);
          work.note('seat', 'alternator');
          work.bay.mounts.engine.knock(OUT.clone().multiplyScalar(-0.035));
          part.lean.velocity = 34;
          work.jolt(0.2);
          this.#next('leave');
        }
        break;
      }
      case 'lay': {
        const { at, turned } = part.lies(1);
        part.carry(dt, at, turned, clamp(part.way.left / 0.05, 0, 1));
        if (part.way.left < 0.0016) {
          this.#touched = turned;
          foley.part.set('cloth', 0.16, 'aluminium', spot);
          work.note('laid', 'alternator');
          part.settle(0, true);
          this.#next('settle');
        }
        break;
      }
      case 'settle': {
        // It rolls over in the hand, which stays round it and only then lets go.
        const rolls = part.settle(dt, false);
        into.closed = 0.9 - 0.25 * clamp(this.#time / 0.2, 0, 1);
        if (!rolls && this.#time > PART.stays) {
          part.place = 'cloth';
          foley.cloth(0.22, spot);
          this.#next('leave');
        }
        break;
      }
      case 'leave': {
        into.closed = part.place === 'on' ? HAND.slack : OPEN;
        if (part.place === 'cloth') part.settle(dt, false);
        if (this.#time > (part.place === 'cloth' ? 0.3 : 0.14)) {
          part.still();
          return false;
        }
        break;
      }
    }
    part.hold(into, part.place === 'on' ? null : this.#touched);
    this.#pinch += ((this.phase === 'sit' ? 0.04 * Math.abs(this.#part.rock.value) : 0) - this.#pinch) * 0.3;
    into.closed += this.#pinch;
    return true;
  }

  #rock(dt: number, spot: [number, number, number]): void {
    const [part, work] = [this.#part, this.#work];
    const side = clamp(-this.#moved.x / PART.reach, -1, 1) + clamp(this.#moved.y / PART.reach, -1, 1) * 0.4;
    const tug = clamp(this.#moved.length() / PART.tug, 0, 1);
    const much = PART.rocks + PART.more * this.loosened;
    part.rocked = clamp(side, -1, 1) * much;
    const before = this.loosened;
    // To and fro counts wherever it happens. The first push only takes up the play.
    if (this.#side === 0 ? Math.abs(side) > 0.45 : (this.#turned - side) * this.#side > PART.back) {
      this.loosened += this.#side === 0 ? 0.5 : 1;
      this.#side = this.#side === 0 ? Math.sign(side) : -this.#side;
      this.#turned = side;
    }
    this.#turned = this.#side > 0 ? Math.max(this.#turned, side) : Math.min(this.#turned, side);
    if (tug > 0.55) this.loosened += dt * PART.steady * tug;
    if (Math.floor(this.loosened * 2) > Math.floor(before * 2) && this.loosened < PART.sticks) {
      work.foley.part.stick(0.16, 'aluminium', spot);
      work.note('stick', 'alternator');
      work.crumbs(part.middle.add(new Vector3(0, 0.06, -0.07)), 5);
      work.bay.mounts.engine.knock(new Vector3(-this.#side * 0.02, 0.006, 0));
    }
    work.strain(new Vector3(-clamp(side, -1, 1) * 0.7, tug * 0.5, 0));
    if (this.loosened >= PART.sticks) {
      if (!this.#rules.off()) {
        this.loosened = 0;
        return;
      }
      work.foley.part.pop(0.16, 'aluminium', spot);
      work.note('pop', 'alternator');
      part.takeOff();
      part.way.send(0.13);
      work.bay.mounts.engine.knock(OUT.clone().multiplyScalar(0.05));
      work.jolt(0.26);
      work.crumbs(part.middle.add(new Vector3(0, 0.05, -0.07)), 16);
      this.#next('pop');
    } else if (!this.#held) this.#next('leave');
    if (this.phase === 'leave') part.rocked = 0;
  }

  /** Under the cursor, high enough to clear everything. */
  #follow(): void {
    const { origin, direction } = this.#ray;
    const far = clamp((CARRY - origin.y) / Math.min(-0.2, direction.y), 0.3, 0.9);
    this.#goal.at.copy(origin).addScaledVector(direction, far);
    this.#goal.at.x = clamp(this.#goal.at.x, -0.62, 0.4);
    this.#goal.at.z = clamp(this.#goal.at.z, -1.86, -1.4);
    // Turns over on its way to the cloth, as a wrist would do it.
    const share = clamp((-1.42 - this.#goal.at.z) / 0.35, 0, 1);
    this.#goal.turned.identity().slerp(this.#part.lies(1).turned, share);
  }

  #near(): boolean {
    this.#part.home(this.#goal);
    return this.#ray.distanceToPoint(this.#goal.at) < 0.075;
  }
}
