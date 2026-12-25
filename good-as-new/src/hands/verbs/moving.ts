/**
 * A hand takes a part, feels whether it comes, brings it where it can lie; or fetches it from there and puts it
 * back. One job for all of that, because nobody decides beforehand: somebody pulls, and then one sees.
 *
 * What the part says it says by how the hand moves. Free: it rocks more with every time to and fro. Stuck: the
 * same, for longer. Bolted: it gives a hair, the heads that hold it creak, the hand slips off. In the way: it
 * comes until it meets what is in front of it, and both are heard.
 */
import { Matrix4, Quaternion, Ray, Vector3 } from 'three';
import type { SlotId } from '../../sim/index.ts';
import { palmAt } from '../arm.ts';
import type { Bolt } from '../bolts.ts';
import { clamp, soft } from '../ease.ts';
import { HAND, HELD, PART } from '../feel.ts';
import { OPEN, PINCH } from '../holds.ts';
import type { Goal, Job } from '../job.ts';
import type { Side } from '../limb.ts';
import { AHEAD, RIGHT, STAND } from '../stand.ts';
import { BACK } from '../touch.ts';
import type { Stuff } from '../touch.ts';
import type { On } from '../tray.ts';
import type { Work } from '../work.ts';
import type { Search } from './grip.ts';
import type { Taking } from './hold.ts';
import type { Stops } from './rules.ts';
import { handOn } from './thing.ts';
import type { Place, Thing } from './thing.ts';

/** Where something goes that is put down. */
export interface Down extends Place {
  readonly on: On;
}

/** Whom the job asks about everything that is not in its hand. */
export interface Hands {
  readonly work: Work;
  /** How one or two hands take it there, at `point` if somebody has shown where. */
  holds(thing: Thing, matrix: Matrix4, point: Vector3 | null, side: Side | null): Search<readonly Taking[]>;
  /** Why it doesn't come off, or go on. */
  stops(slot: SlotId): Stops | null;
  off(thing: Thing): Stops | null;
  /** Puts it into that place. */
  on(thing: Thing, slot: SlotId): Stops | null;
  /** A place to lie for it, which it has from then on. */
  down(thing: Thing): Down;
  /** What somebody means who carries it there: its own place, that of another part, or null for none. */
  means(thing: Thing, ray: Ray): SlotId | null;
  /** Why it doesn't go into that place. */
  bars(thing: Thing, into: SlotId): Stops | null;
  thing(slot: SlotId): Thing | null;
  stuff(slot: SlotId): Stuff;
  /** How long it takes to rock it free: turns to and fro. */
  sticks(slot: SlotId): number;
  bolt(id: string): Bolt | null;
  /** Has let go of it. `came`: it is somewhere else than before. */
  done(moving: Moving, came: 'off' | 'on' | null, refused: Stops | null): void;
}

type Phase = 'look' | 'fetch' | 'reach' | 'sit' | 'shy' | 'close' | 'pop' | 'carry' | 'away' | 'offer' | 'bump' | 'seat' | 'lay' | 'settle' | 'leave';

const UP = new Vector3(0, 1, 0);
/** Milliseconds a frame may spend on how a hand goes about it, and seconds after which it has to know. */
const [LOOKS, KNOWS] = [3, 0.16];
/** Metres over everything, where things are carried. */
const CARRY = 0.945;
const TAKE = {
  /** Near enough to close, and the longest it may take to get there. */
  near: 0.009, late: 0.9,
  /** Seconds the fingers take, and those of a click that only feels whether it is loose. */
  closes: 0.1, feels: 0.42,
  /** Radians and metres it rocks, more each time, and what steady pulling is worth a second. */
  rocks: 0.022, more: 0.017, comes: 0.0014, tug: 0.075, steady: 3.4,
  /** Metres it comes before it meets what is in front of it, and how far the hand pulls for that. */
  play: 0.007, pulls: 0.05,
  /** Metres out of its place where it is held before it goes in, and seconds it hesitates there. */
  offers: 0.035, waits: 0.3,
  /** How far from its place it goes in by itself, in metres beside the ray. */
  hits: 0.07,
  /** Seconds a hand stays away from something that turns, and how far. */
  shies: 0.3, keeps: 0.06,
} as const;

/** Metres of pull that are still a click, and seconds in the hand after which nobody is going to pull any more. */
const [CLICKS, SHOWN] = [0.02, 0.14];

/** Out of the picture, on the side of that hand: to its side, up and ahead of the eye. */
const ASIDE = [0.56, -0.4, 0.3] as const;

/** Where its own node is when its middle is there. */
function matrixOf({ shape: { middle } }: Thing, { at, turned }: Place): Matrix4 {
  return new Matrix4().compose(middle.clone().applyQuaternion(turned).negate().add(at), turned, new Vector3(1, 1, 1));
}

export class Moving implements Job {
  readonly side: Side;
  readonly thing: Thing;
  phase: Phase = 'look';
  /** It lies somewhere and is to go back. */
  readonly back: boolean;
  readonly #hands: Hands;
  #held = true;
  /** Nobody pulls: it is brought where it belongs, all in one go. */
  #alone: boolean;
  #time = 0;
  readonly #moved = new Vector3();
  /** The farthest somebody has pulled before the hand was there. */
  readonly #pulled = new Vector3();
  readonly #ray = new Ray();
  readonly #point: Vector3;
  #search: Search<readonly Taking[]> | null;
  #takes: readonly Taking[] = [];
  /** The same hands at the other end of the way. */
  #others: readonly Taking[] = [];
  #next: Search<readonly Taking[]> | null = null;
  readonly #goal = { at: new Vector3(), turned: new Quaternion() };
  readonly #home = { at: new Vector3(), turned: new Quaternion() };
  #rest: Down | null;
  #into: SlotId;
  #refused: Stops | null = null;
  #came: 'off' | 'on' | null = null;
  loosened = 0;
  #way = 0;
  #turned = 0;
  #leans = 0;
  #base = 0;
  #knocked = 0;
  /** Seconds since the hand has slipped off, or null while it has it. */
  #off: number | null = null;
  #share = 0;
  /** It lies where one doesn't see it from here. */
  readonly #far: boolean;
  /** It has been shown that it doesn't go there: not again before the cursor has been somewhere else. */
  #sorry: SlotId | null = null;

  constructor(hands: Hands, thing: Thing, point: Vector3, { side, alone = false, rest = null, ready = null }: { readonly side: Side; readonly alone?: boolean; readonly rest?: Down | null; readonly ready?: readonly Taking[] | null }) {
    [this.#hands, this.thing, this.#alone, this.side, this.#rest] = [hands, thing, alone, side, rest];
    this.back = thing.place !== 'on';
    this.#point = point.clone();
    this.#into = thing.slot;
    this.#share = this.back ? 1 : 0;
    thing.home(this.#home);
    this.#far = this.back && rest !== null && rest.on !== 'cloth';
    this.#search = this.#far ? hands.holds(thing, matrixOf(thing, this.#home), null, side) : hands.holds(thing, thing.matrix(), this.back && alone ? null : point, side);
    // Somebody has thought about it while the pointer was on it.
    if (ready !== null && ready.length > 0 && !this.#far) [this.#takes, this.#search] = [ready.toSorted((a) => (a.side === side ? -1 : 1)), null];
    this.#ray.set(new Vector3(...STAND.at), point.clone().sub(new Vector3(...STAND.at)).normalize());
  }

  drag(moved: Vector3 | null, ray: Ray): void {
    if (moved !== null) this.#moved.copy(moved);
    this.#ray.copy(ray);
  }

  release(): void {
    this.#held = false;
  }

  /** Something else comes first. Nobody drops anything: it is where it was going to be put. */
  leave(): void {
    const { thing } = this;
    thing.rocked.held = false;
    this.#still();
    if (thing.place !== 'hand') return;
    thing.lie(this.#rest ??= this.#hands.down(thing));
  }

  #go(phase: Phase): void {
    this.phase = phase;
    this.#time = 0;
  }

  /** Q: whatever is in the hand goes where it can lie. */
  putDown(): boolean {
    this.#held = this.#alone = false;
    if (!['close', 'carry', 'offer', 'bump', 'fetch', 'pop'].includes(this.phase)) return false;
    if (this.thing.place === 'hand') this.#lays();
    else this.#go('leave');
    return true;
  }

  /** The place it has gone into, or was meant for. */
  get into(): SlotId {
    return this.#into;
  }

  /** Somebody has only pressed on it, and still holds on: they want more than this one. Whoever has carried it there lets go when they see it sit. */
  get more(): boolean {
    return this.#held && this.#alone;
  }

  #still(): void {
    if (this.#refused?.why === 'bolted') for (const id of this.#refused.stops) {
      const bolt = this.#hands.bolt(id);
      if (bolt !== null) bolt.gives = 0;
    }
  }

  // ---- The hands ----------------------------------------------------------------------------------

  /** The one of the other side, if it takes both. */
  other(_dt: number, into: Goal): boolean {
    const [, second] = this.#takes;
    if (second === undefined || this.phase === 'look') return false;
    this.#put(second, into);
    return true;
  }

  #put(hold: Taking, into: Goal): void {
    const { thing, phase } = this;
    const next = this.#others.find(({ side }) => side === hold.side);
    const off = phase === 'leave' ? HAND.away * soft(this.#time / 0.16) : 0;
    const matrix = phase === 'fetch' ? matrixOf(thing, { at: this.#aside, turned: this.#home.turned }) : thing.matrix();
    handOn(hold, matrix, into, off, next === undefined ? null : { hold: next, share: this.back ? 1 - this.#share : this.#share });
    into.where = 'hold';
    into.closed = phase === 'reach' ? 0.1 : phase === 'leave' ? HAND.open : phase === 'close' ? clamp(this.#time / TAKE.closes, 0.1, 1) : 1;
  }

  /** Before anybody knows how: it is on its way there, over it, and open. */
  #sets(into: Goal): void {
    const at = this.#point.clone().addScaledVector(UP, 0.05).addScaledVector(AHEAD, -0.03);
    const shoulder = this.#hands.work.limbs[this.side].root(into.lean.set(0, 0, 0));
    palmAt(at, PINCH, BACK, shoulder.sub(at).normalize(), into, this.side === 'left' ? -1 : 1);
    Object.assign(into, { where: 'near', hold: OPEN, closed: 0.2, elbow: -40 });
  }

  /** So many milliseconds for what isn't known yet. */
  #think(): void {
    const until = performance.now() + LOOKS;
    const late = this.#time > KNOWS;
    while (this.#search !== null && (late || performance.now() < until)) {
      const { done, value } = this.#search.next();
      if (done !== true) continue;
      this.#search = null;
      this.#takes = value;
    }
    while (this.#next !== null && this.#search === null && performance.now() < until) {
      const { done, value } = this.#next.next();
      if (done !== true) continue;
      this.#next = null;
      this.#others = value;
    }
  }

  /** How the same hands have it at the other end, asked for as soon as that is known. */
  #ahead(place: Place): void {
    this.#next = this.#hands.holds(this.thing, matrixOf(this.thing, place), null, this.side);
  }

  // ---- One frame ----------------------------------------------------------------------------------

  step(dt: number, into: Goal): boolean {
    const { work } = this.#hands;
    this.#time += dt;
    this.#think();
    if (this.phase === 'look') {
      if (this.#search !== null) {
        this.#early(dt);
        this.#sets(into);
        return true;
      }
      if (this.#takes.length === 0) {
        // Nobody gets a hand on it from here, and that is what they find out.
        this.#sets(into);
        return this.#feel(into);
      }
      this.#go(this.#far ? 'fetch' : 'reach');
      if (this.back && !this.#far) this.#ahead(this.#home);
    }
    if (this.phase === 'reach') this.#early(dt);
    this.#act(dt);
    // It has become something else in that very step.
    if (this.#done) {
      this.#hands.done(this, this.#came, this.#refused);
      return false;
    }
    this.#put(this.#takes[0]!, into);
    if (this.#off !== null) {
      const away = 1 - soft((this.#off - HELD.flies.breath) / HELD.flies.back);
      into.at.addScaledVector(RIGHT, this.#way * HELD.flies.far * away).y += HELD.flies.high * away;
      into.closed = 0.7 - 0.25 * away;
    } else if (this.phase === 'shy') into.at.addScaledVector(AHEAD, -TAKE.keeps).y += TAKE.keeps;
    if (this.phase === 'reach') work.limbs[this.side].tool(null);
    return true;
  }
  #done = false;

  #act(dt: number): void {
    switch (this.phase) {
      case 'look': return;
      case 'fetch': return this.#inFetch();
      case 'reach': return this.#inReach();
      case 'shy': return this.#inShy();
      case 'sit': return this.#inSit(dt);
      case 'close': return this.#inClose();
      case 'pop': return this.#inPop(dt);
      case 'carry': return this.#inCarry(dt);
      case 'away': return this.#inAway(dt);
      case 'offer': return this.#inOffer(dt);
      case 'bump': return this.#inBump(dt);
      case 'seat': return this.#inSeat(dt);
      case 'lay': return this.#inLay(dt);
      case 'settle': return this.#inSettle(dt);
      case 'leave': return this.#inLeave();
    }
  }

  #feel(into: Goal): boolean {
    const hands = this.#hands;
    const { work } = hands;
    into.at.y -= 0.03;
    into.closed = 0.6;
    if (this.#time < 0.35) return true;
    work.foley.knock(hands.stuff(this.thing.slot), 0.2, this.#point.toArray());
    work.note('touched', this.thing.slot);
    this.#hands.done(this, null, null);
    return false;
  }

  get #there(): boolean {
    return (this.#hands.work.there(TAKE.near) && (this.#takes.length < 2 || this.#hands.work.thereToo(TAKE.near * 2))) || this.#time > TAKE.late;
  }

  get #spot(): [number, number, number] {
    return this.thing.middle.toArray();
  }

  get #size(): number {
    return clamp(this.thing.shape.sides[0], 0.04, 0.4);
  }

  /** Seconds a thing of that weight makes out of those of an empty hand. */
  #slow(seconds: number): number {
    const { quick } = this.#hands.work;
    return seconds * quick * (1 + (PART.weight - 1) * this.thing.weight);
  }

  /** Out of the picture, to the trolley. */
  #inFetch(): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    if (!work.there(0.06) && this.#time < 0.8) return;
    work.foley.knock(hands.stuff(thing.slot), 0.25, this.#spot);
    work.note('lifted', thing.slot);
    thing.take();
    thing.way.put(this.#aside, this.#home.turned);
    thing.way.send(this.#slow(0.3), new Vector3(0, 0.05, 0));
    this.#go('carry');
  }

  #inReach(): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    if (!this.back && hands.stops(thing.slot)?.why === 'turning' && this.#time > 0.12) {
      work.foley.cloth(0.35, this.#point.toArray());
      work.note('shies', thing.slot);
      this.#refused = hands.stops(thing.slot);
      this.#go('shy');
      return;
    }
    if (!this.#there) return;
    work.foley.knock(hands.stuff(thing.slot), 0.1 + 0.08 * thing.weight, this.#spot);
    work.note('takes', thing.slot);
    // However long the hand has taken: what was pulled by then counts, and the last jerk is one that is seen.
    if (!this.#held && !this.back) this.#moved.copy(this.#pulled);
    this.loosened = Math.min(this.loosened, hands.sticks(thing.slot) - 0.5);
    this.#go(this.back ? 'close' : 'sit');
  }

  /** Somebody pulls, and the hand is still on its way. */
  #early(dt: number): void {
    if (this.back || !this.#held) return;
    if (this.#moved.lengthSq() > this.#pulled.lengthSq()) this.#pulled.copy(this.#moved);
    this.#counts(dt);
  }

  #inShy(): void {
    if (this.#time > TAKE.shies) this.#go('leave');
  }

  #inSit(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    const why = hands.stops(thing.slot);
    const feels = !this.#held && this.#moved.length() < 0.012;
    // A click asks whether it is loose: once to and fro.
    if (feels) this.#moved.copy(RIGHT).multiplyScalar(Math.sin(Math.min(1, this.#time / TAKE.feels) * Math.PI * 2) * PART.reach * 0.8);
    this.#rocks(why);
    if (this.#off !== null) return this.#flies(dt);
    if (why === null) this.#rock(dt, !feels);
    else this.#refuse(dt, why);
    if (this.phase !== 'sit') return;
    if (this.#held || (feels ? this.#time < TAKE.feels : this.#time < 0.3)) return;
    thing.rocked.held = false;
    this.#still();
    this.#hands.work.note(why === null ? 'loose' : 'fast', thing.slot);
    this.#go('leave');
  }

  /** Where the pull goes, and how much of it is to and fro. */
  #rocks(why: Stops | null): void {
    const { thing: { rocked, shape }, thing } = this;
    const moved = this.#moved;
    const out = shape.out.clone();
    rocked.held = true;
    const along = moved.lengthSq() < 1e-8 ? out : moved.clone().normalize();
    // Whatever way one pulls, it can only come the way it goes, and leans the way it is pulled.
    rocked.along.copy(why?.why === 'bolted' ? along : out);
    rocked.axis.copy(thing.shape.way === 'tube' ? AHEAD : out).cross(along.clone().addScaledVector(out, -along.dot(out) * 0.8));
    if (rocked.axis.lengthSq() < 1e-6) rocked.axis.copy(RIGHT);
    rocked.axis.normalize();
  }

  /** How far to one side it is pulled, and how hard. */
  get #sideways(): number {
    return clamp(this.#moved.dot(RIGHT) / PART.reach, -1, 1) + clamp(this.#moved.y / PART.reach, -1, 1) * 0.4;
  }

  get #tug(): number {
    return clamp(this.#moved.length() / TAKE.tug, 0, 1);
  }

  /** Every time to and fro loosens it, and so does a steady pull. */
  #counts(dt: number): void {
    const [side, tug] = [this.#sideways, this.#tug];
    if (this.#way === 0 ? Math.abs(side) > 0.45 : (this.#turned - side) * this.#way > PART.back) {
      this.loosened += this.#way === 0 ? 0.5 : 1;
      this.#way = this.#way === 0 ? Math.sign(side) : -this.#way;
      this.#turned = side;
    }
    this.#turned = this.#way > 0 ? Math.max(this.#turned, side) : Math.min(this.#turned, side);
    if (tug > 0.55) this.loosened += dt * TAKE.steady * tug;
  }

  /** Free, or only stuck: more play with every time to and fro, and then it is off. */
  #rock(dt: number, counts: boolean): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    const [side, tug] = [this.#sideways, this.#tug];
    const most = hands.sticks(thing.slot);
    const before = this.loosened;
    thing.rocked.turn = clamp(Math.abs(side) + tug * 0.3, 0, 1) * (TAKE.rocks + TAKE.more * Math.min(3, this.loosened));
    thing.rocked.out = tug * TAKE.comes * (1 + this.loosened);
    if (!counts) {
      if (this.#way === 0) {
        this.#way = 1;
        work.foley.part.stick(this.#size, hands.stuff(thing.slot), this.#spot);
      }
      return;
    }
    this.#counts(dt);
    if (Math.floor(this.loosened * 2) > Math.floor(before * 2) && this.loosened < most) {
      if (thing.shape.way === 'tube') work.foley.hose(0.5, this.loosened / most, this.#spot);
      work.foley.part.stick(this.#size, hands.stuff(thing.slot), this.#spot);
      work.note('stick', thing.slot);
      if (most > 1.5) work.crumbs(thing.middle, 4);
      work.bay.mounts.engine.knock(new Vector3(-this.#way * 0.014 * thing.weight, 0.004, 0));
    }
    if (thing.weight > 0.6) work.strain(new Vector3(clamp(side, -1, 1) * 0.6, tug * 0.4, 0));
    if (this.loosened >= most && (tug > 0.3 || this.loosened > most + 1)) this.#pop();
  }

  #pop(): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    const spot = this.#spot;
    if (hands.off(thing) !== null) {
      this.loosened = 0;
      return;
    }
    this.#came = 'off';
    const turn = thing.turn.value;
    thing.home(this.#home);
    thing.take();
    work.foley.part.pop(this.#size, hands.stuff(thing.slot), spot);
    work.note('pop', thing.slot);
    if (thing.weight > 0.5) work.jolt(0.24 * thing.weight);
    work.bay.mounts.engine.knock(thing.shape.out.clone().multiplyScalar(-0.04 * thing.weight));
    if (!thing.soft) work.crumbs(thing.middle, Math.round(4 + 10 * thing.weight));
    thing.way.spin.set(0, 0, turn);
    this.#rest = hands.down(thing);
    this.#ahead(this.#rest);
    thing.way.send(0.13);
    this.#go('pop');
  }

  #inPop(dt: number): void {
    const { thing } = this;
    this.#goal.at.copy(this.#home.at).addScaledVector(thing.shape.out, PART.pop);
    thing.carry(dt, this.#goal.at, this.#home.turned, 1);
    if (this.#time < 0.09) return;
    thing.way.send(this.#slow(0.22), new Vector3(0, 0.05, 0));
    this.#go('carry');
  }

  /** Under the cursor, high enough to clear everything, and turned the more the nearer it gets to where it lies. */
  #follow(): void {
    const { origin, direction } = this.#ray;
    const far = clamp((CARRY + this.thing.shape.sides[2] * 0.3 - origin.y) / Math.min(-0.2, direction.y), 0.36, 0.95);
    this.#goal.at.copy(origin).addScaledVector(direction, far);
  }

  /** 0 where it belongs, 1 where it lies. */
  #shares(): void {
    const { at } = this.thing.way;
    const rest = this.#rest;
    if (rest === null) return;
    const [here, there] = [at.distanceTo(this.#home.at), rest.on === 'cloth' ? at.distanceTo(rest.at) : at.distanceTo(this.#aside)];
    this.#share = soft(clamp((here - 0.05) / Math.max(0.05, here + there - 0.1), 0, 1));
    this.#goal.turned.copy(this.#home.turned).slerp(rest.turned, this.#share);
  }

  get #aside(): Vector3 {
    const [right, high, ahead] = ASIDE;
    const up = RIGHT.clone().cross(AHEAD);
    return new Vector3(...STAND.at).addScaledVector(RIGHT, this.side === 'left' ? -right : right).addScaledVector(up, high).addScaledVector(AHEAD, ahead);
  }

  #inCarry(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    // Whoever only clicks on it wants it back where it belongs, and so does whoever holds on and shows no other place.
    if (this.back && (!this.#held || this.#time > SHOWN) && this.#moved.length() < CLICKS) this.#alone = true;
    const into = this.#alone ? thing.slot : hands.means(thing, this.#ray);
    if (into !== this.#sorry) this.#sorry = null;
    this.#follow();
    if (this.#alone) this.#goal.at.copy(this.#home.at).addScaledVector(thing.shape.out, 0.1);
    this.#shares();
    thing.carry(dt, this.#goal.at, this.#goal.turned, 1);
    const flies = this.#time > 0.1;
    if (this.back && into !== null && this.#sorry === null && flies) {
      this.#into = into;
      this.#aim();
      thing.way.send(this.#slow(0.17), new Vector3(0, 0.02, 0));
      this.#go('offer');
    } else if (!this.#held && !this.#alone && flies) this.#lays();
  }

  /** Where it is going to sit. */
  #aim(): void {
    const other = this.#into === this.thing.slot ? this.thing : this.#hands.thing(this.#into);
    (other ?? this.thing).home(this.#home);
  }

  #lays(): void {
    const { thing } = this;
    const rest = (this.#rest ??= this.#hands.down(thing));
    const far = thing.way.at.distanceTo(rest.on === 'cloth' ? rest.at : this.#aside);
    // What goes out of the picture sinks on its way: over the upper corner an arm would come from above.
    const over = rest.on === 'cloth' ? 0.03 + far * 0.16 : 0.03;
    thing.way.send(this.#slow((HAND.least + HAND.further * Math.sqrt(far)) * PART.lays), new Vector3(0, over, 0));
    this.#go(rest.on === 'cloth' ? 'lay' : 'away');
  }

  #inOffer(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    const { out } = thing.shape;
    this.#goal.at.copy(this.#home.at).addScaledVector(out, TAKE.offers);
    this.#shares();
    thing.carry(dt, this.#goal.at, this.#goal.turned, 0.4);
    if (this.#held && !this.#alone && hands.means(thing, this.#ray) !== this.#into) {
      thing.way.send(this.#slow(0.17), null);
      this.#go('carry');
      return;
    }
    if (thing.way.left > 0.004 || (this.#held && !this.#alone && this.#time < TAKE.waits)) return;
    const why = hands.bars(thing, this.#into);
    if (why !== null) {
      this.#refused = why;
      this.#knocked = 0;
      thing.way.send(0.06);
      this.#go('bump');
      return;
    }
    thing.way.send(0.1);
    this.#go('seat');
  }

  /** It meets what is in front of it, or a place that isn't its own. Twice, and one knows. */
  #inBump(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    const { out } = thing.shape;
    const inwards = this.#knocked % 2 === 0;
    this.#goal.at.copy(this.#home.at).addScaledVector(out, TAKE.offers * (inwards ? 0.62 : 1.1));
    thing.carry(dt, this.#goal.at, this.#goal.turned, 0.3);
    if (this.#time < 0.085) return;
    this.#time = 0;
    if (inwards) {
      const [front] = this.#refused!.stops;
      work.foley.knock(hands.stuff(thing.slot), 0.35, this.#spot);
      if (front !== undefined && hands.thing(front) !== null) {
        work.foley.knock(hands.stuff(front), 0.3, hands.thing(front)!.middle.toArray());
        hands.thing(front)!.knock(out.clone().negate(), 0.05);
      }
      work.note('bumps', thing.slot);
    }
    this.#knocked++;
    thing.way.send(0.09);
    if (this.#knocked < 4) return;
    this.#sorry = this.#into;
    if (this.#held && !this.#alone) {
      this.#refused = null;
      thing.way.send(this.#slow(0.2), new Vector3(0, 0.05, 0));
      this.#go('carry');
    } else this.#lays();
  }

  #inSeat(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    this.#share = 0;
    thing.carry(dt, this.#home.at, this.#home.turned, 0);
    if (thing.way.left > 0.0012) return;
    const spot = this.#spot;
    const own = this.#into === thing.slot ? thing : this.#hands.thing(this.#into) ?? thing;
    if (this.#hands.on(thing, this.#into) !== null) return this.#lays();
    this.#came = 'on';
    this.#rest = null;
    work.foley.part.set('engine', this.#size, hands.stuff(thing.slot), spot);
    work.note('seat', this.#into);
    own.knock(thing.shape.out.clone().negate(), 0.05 + 0.05 * thing.weight);
    work.bay.mounts.engine.knock(thing.shape.out.clone().multiplyScalar(-0.03 * thing.weight));
    if (thing.weight > 0.5) work.jolt(0.18 * thing.weight);
    this.#go('leave');
  }

  #inLay(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    const touches = thing.touches(this.#rest!);
    this.#share = Math.max(this.#share, soft(1 - thing.way.share));
    thing.carry(dt, touches.at, touches.turned, clamp(thing.way.left / 0.05, 0, 1));
    if (thing.way.left > 0.0018) return;
    this.#share = 1;
    work.foley.part.set('cloth', this.#size, hands.stuff(thing.slot), this.#spot);
    work.note('laid', thing.slot);
    thing.settle(0, true, this.#rest!);
    this.#go('settle');
  }

  /** Out of the picture, where the trolley is. One hears it being put down there. */
  #inAway(dt: number): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    this.#shares();
    thing.carry(dt, this.#aside, this.#goal.turned, 1);
    if (thing.way.left > 0.06 && this.#time < 1.2) return;
    thing.lie(this.#rest!);
    work.foley.part.set(this.#rest!.on === 'floor' ? 'floor' : 'bench', this.#size, hands.stuff(thing.slot), this.#spot);
    work.note('laid', thing.slot);
    this.#done = true;
  }

  #inSettle(dt: number): void {
    const { thing } = this;
    const rolls = thing.settle(dt, false, this.#rest!);
    if (rolls && this.#time < 0.5) return;
    thing.lie(this.#rest!);
    this.#hands.work.foley.cloth(0.16, this.#spot);
    this.#go('leave');
  }

  /** From where it lies into the hand. */
  #inClose(): void {
    if (this.#time < TAKE.closes * this.#hands.work.quick) return;
    const { thing } = this;
    const { work } = this.#hands;
    thing.take();
    thing.way.send(this.#slow(0.2), new Vector3(0, 0.03, 0));
    work.foley.cloth(0.4, this.#spot);
    work.note('lifted', thing.slot);
    this.#go('carry');
  }

  #inLeave(): void {
    if (this.#time > 0.16) this.#done = true;
  }

  // ---- What doesn't come --------------------------------------------------------------------------

  #refuse(dt: number, why: Stops): void {
    const { thing } = this;
    const hands = this.#hands;
    const { work } = hands;
    if (this.#refused?.why !== why.why) {
      this.#still();
      this.#refused = why;
      this.#leans = this.#knocked = 0;
    }
    const pull = this.#moved.length() - this.#base;
    if (why.why === 'behind') {
      const far = clamp(pull / TAKE.pulls, 0, 1);
      thing.rocked.out = far * TAKE.play;
      thing.rocked.turn = far * 0.02;
      // It has come as far as it goes, and there is the other one.
      if (far > 0.8 && this.#knocked === 0) {
        this.#knocked = 1;
        work.foley.knock(hands.stuff(thing.slot), 0.4, this.#spot);
        for (const one of why.stops.slice(0, 2)) {
          const front = hands.thing(one);
          if (front === null) continue;
          work.foley.knock(hands.stuff(one), 0.35, front.middle.toArray());
          front.knock(thing.shape.out, 0.07);
        }
        work.note('bumps', thing.slot);
      } else if (far < 0.4) this.#knocked = 0;
      return;
    }
    const much = clamp(pull / HELD.hard, 0, 1);
    const [t, holding] = [work.time * Math.PI * 2, why.stops.map((id) => hands.bolt(id)).filter((one): one is Bolt => one !== null)];
    const jerk = Math.max(0, Math.sin(t * HELD.jerks)) * much;
    thing.rocked.out = 0.0007 * much;
    thing.rocked.turn = 0.006 * much * (0.6 + 0.4 * jerk);
    if (this.#knocked === 0 && much > 0.4) {
      this.#knocked = 1;
      work.foley.knock(hands.stuff(thing.slot), 0.3, this.#spot);
      work.note('refused', thing.slot);
    }
    for (const one of holding) {
      const { seized, size } = one.spot;
      const { gives, crumbs, coarse } = seized ? HELD.seized : HELD;
      one.gives = much > HELD.answers ? gives * jerk : 0;
      if (much <= HELD.answers) continue;
      work.foley.bolt.creak(0.4 + 0.5 * jerk, size, 0.2, one.at.toArray());
      if (Math.sin(t * 9.7 + size) > 1 - (crumbs * dt) / 2) work.crumbs(one.ring(0), 1, coarse, one.out());
    }
    work.strain(this.#moved.clone().setLength(much * 0.9));
    this.#leans = much > 0.9 ? this.#leans + dt : 0;
    if (this.#leans < HELD.holds || !this.#held) return;
    // Nobody can hang on for ever to what won't come.
    this.#off = 0;
    this.#way = Math.sign(this.#moved.dot(RIGHT)) || 1;
    thing.rocked.held = false;
    work.foley.wipe(0.8, 'iron', this.#spot);
    work.foley.knock(hands.stuff(thing.slot), 0.35, this.#spot);
    work.note('slipped', thing.slot);
    this.#still();
  }

  /** Off it, and after a breath back on it, for another try. */
  #flies(dt: number): void {
    this.thing.rocked.held = false;
    const { breath, back } = HELD.flies;
    this.#off! += dt;
    if (!this.#held && this.#off! < breath) {
      this.#off = null;
      this.#hands.work.note('fast', this.thing.slot);
      this.#go('leave');
    } else if (this.#off! > breath + back) {
      this.#off = null;
      this.#leans = this.#knocked = this.#way = 0;
      this.#base = this.#moved.length();
    }
  }
}
