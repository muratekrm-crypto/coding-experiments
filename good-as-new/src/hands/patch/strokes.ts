/**
 * The five movements. Each is a hand at one place for a few seconds: it may let go and take hold again, and only
 * when it has left the thing alone for a moment is that a patch, for better or worse. Whatever it does is written down as it
 * is done (`handwork.ts`), and that is all anybody ever knows of it.
 */
import { Matrix4, Vector2, Vector3 } from 'three';
import type { Press, RubReport, WrapReport } from '../../input/gestures/types.ts';
import type { MaterialId } from '../../sim/index.ts';
import { DABS } from '../../world/car/patches/dabs.ts';
import { FINE, STEPS, turnsOf } from '../../world/car/patches/handwork.ts';
import type { Handwork, Way } from '../../world/car/patches/handwork.ts';
import { roundWheels } from '../../world/car/patches/strands.ts';
import { clamp, mix, smooth } from '../../world/car/sums.ts';
import type { Foley } from '../../audio/foley.ts';
import { AHEAD, RIGHT } from '../stand.ts';
import type { Doing } from '../verbs/verb.ts';
import { pullOf } from './neat.ts';
import { TAU, turnTo } from './site.ts';
import type { Site } from './site.ts';
import { STUFFS } from './stuffs.ts';

const UP = new Vector3(0, 1, 0);

const CIRCLE = 180 / Math.PI;

/** Something that goes from the hose to the hand, for whoever draws it. */
export interface Between {
  readonly from: Vector3;
  readonly out: Vector3;
  readonly to: Vector3;
  /** 0 hangs, 1 is stretched. */
  readonly pull: number;
}

/** As the thing lies before somebody who looks at it, its top this way. */
export function lyingAt(at: Vector3, out: Vector3, into: Matrix4): Matrix4 {
  const y = out.clone().normalize();
  const x = RIGHT.clone().addScaledVector(y, -RIGHT.dot(y)).normalize();
  return into.makeBasis(x, y, x.clone().cross(y)).setPosition(at);
}

export abstract class Stroke {
  readonly stuff: MaterialId;
  readonly site: Site;
  readonly way: Way;
  /** Something that lies there already, and stays under it. */
  readonly on: Handwork | null;
  protected readonly foley: Foley;
  readonly marks: number[] = [];
  from = 0;
  round: 1 | -1 = 1;
  end: number | null = null;
  /** The button is down. */
  down = false;
  /** Seconds since it was let go. */
  rests = 0;
  /** What the hand has left of it, 1 to 0. */
  left = 1;
  /** Where the hand is, in the world, and the way the top of what it holds looks. */
  readonly at = new Vector3();
  readonly out = new Vector3(0, 1, 0);
  /** Goes up by one whenever there is more to see. */
  changes = 0;
  between: Between | null = null;

  constructor(stuff: MaterialId, site: Site, way: Way, foley: Foley, on: Handwork | null = null) {
    [this.stuff, this.site, this.way, this.foley, this.on] = [stuff, site, way, foley, on];
  }

  /** Seconds that somebody may take a breath before it counts as done. */
  abstract readonly lingers: number;
  /** Whether that is anything at all. If not it falls off again. */
  abstract readonly holds: boolean;
  /** Somebody presses, for the first time or once more: what may become of it. */
  abstract press(press: Press): Doing;
  /** Time goes by, whether anybody pulls or not. */
  abstract step(dt: number): void;
  /** The last thing one does to it, if there is any: so many seconds of it have gone. False when it is over. */
  finish(_t: number, _eye: Vector3): boolean {
    return false;
  }

  /** Takes up what was begun before. */
  goesOn({ marks, from, round, end }: Handwork): void {
    this.marks.splice(0, Infinity, ...marks);
    [this.from, this.round, this.end] = [from, round, end];
    this.changes++;
  }

  get work(): Handwork {
    const { stuff, site: { place }, way, marks, from, round, end } = this;
    const own: Handwork = { stuff, place, way, marks: [...marks], from: Math.round(((from % 360) + 360) % 360), round, end: end === null ? null : Math.round(end) };
    if (this.on === null) return own;
    const { over: _, ...under } = this.on;
    return marks.length === 0 ? under : { ...under, over: own };
  }

  /** What to put down in the world for where the hand has the thing. */
  hand(into: Matrix4): Matrix4 {
    return lyingAt(this.at, this.out, into);
  }

  protected spot(): [number, number, number] {
    return this.at.toArray();
  }
}

// ---- Round and round ------------------------------------------------------------------------------

/** Rounds after which it counts as going round, and not as somebody who trembles. */
const BEGINS = 0.13;
/** Metres the hand is nearer to the eye than the hose, and by how much that changes on the way over it and behind it. */
const [NEARER, OVER] = [0.03, 0.028];
/** Radians by which what is wound lies behind the hand. */
const LAGS = 0.95;

/** Where the hand goes round, on the picture. */
interface Circle {
  readonly at: Vector2;
  readonly rounds: number;
}

/** Hands that go round something. What they lead lies down where they lead it. */
/** Turns the other way round from which on somebody means it. */
const OTHER = 0.12;

abstract class Round extends Stroke {
  /** Turns since the first one, on and off again. */
  protected turned = 0;
  /** Of it that were there before this press. */
  #before = 0;
  #sense = 0;
  /** Radians between where the hand is and where the count says it is. */
  #off = 0;
  #front = 0;
  readonly #seen: Circle[] = [];
  protected u = 0;
  #u = 0;
  protected pull = 0.3;
  protected rate = 0;
  protected radius = 0;
  #began = false;

  /** Whoever presses first says where it begins. */
  protected begins(press: Press): void {
    const { site } = this;
    if (this.marks.length > 0) this.u = this.marks.at(-2)! * FINE;
    else this.u = site.touches(press.ray).u;
    this.#u = this.u;
    this.turned = Math.max(0, this.marks.length / 2 - 1) / STEPS;
    this.#before = this.turned;
    [this.#sense, this.#off, this.#began] = [0, 0, false];
    this.#seen.length = 0;
    this.#front = site.facing(this.u, site.toEye(site.middle(this.u)));
    this.#follows(press.at);
  }

  /** The hand is where the pointer is, over the hose or behind it. */
  #follows(at: Vector2): void {
    const { site } = this;
    const middle = site.middle(this.u);
    const { at: on, along } = site.axes(this.u);
    const over = clamp((at.clone().sub(on).dot(along) * site.pixel(middle)) / 0.05, -1, 1);
    this.at.copy(site.under(at, middle, NEARER + OVER * over * this.round));
    this.out.copy(AHEAD).multiplyScalar(-0.6).add(UP).normalize();
  }

  protected goes({ rounds, at, ray: _, radius, rate }: WrapReport): void {
    const { site } = this;
    this.rate = Math.abs(rate);
    this.#seen.push({ at: at.clone(), rounds });
    while (this.#seen.length > 2 && Math.abs(rounds - this.#seen[0]!.rounds) > 1) this.#seen.shift();
    const middle = site.middle(this.u);
    this.radius = radius * site.pixel(middle);
    const pull = pullOf(this.radius, this.rate);
    this.pull += (pull - this.pull) * 0.16;
    if (this.#sense === 0) {
      if (Math.abs(rounds) < BEGINS) return this.#follows(at);
      this.#sense = Math.sign(rounds);
    }
    // The middle of the last circle, and no more than that, is where the next turn goes.
    const [low, high] = [new Vector2(Infinity, Infinity), new Vector2(-Infinity, -Infinity)];
    for (const { at: one } of this.#seen) {
      low.min(one);
      high.max(one);
    }
    const centre = low.add(high).multiplyScalar(0.5);
    const sure = smooth(0.35, 0.9, Math.abs(rounds));
    const { at: on, along, across } = site.axes(this.u);
    const leads = clamp(centre.clone().sub(on).dot(along) * site.pixel(middle), -0.05, 0.05);
    this.u = clamp(this.u + leads * sure * 0.12, site.where.bed.low + 0.008, site.where.bed.high - 0.008);
    // Over the hose is towards its one end on the picture, behind it towards the other.
    const reach = at.clone().sub(centre);
    const over = Math.atan2(reach.dot(across), reach.dot(along));
    const side = turnTo(this.#front, site.facing(this.u, this.#across(across, middle)));
    const way = Math.sign(side) || 1;
    // Anticlockwise on the picture goes from `along` to `across`: y points down there.
    const now = way * over;
    if (!this.#began) {
      this.#began = true;
      const round = (way * this.#sense) as 1 | -1;
      if (this.marks.length === 0) {
        this.round = round;
        this.from = (this.#front + now - round * LAGS) * CIRCLE;
        this.marks.push(Math.round(this.u / FINE), Math.round(100 * this.pull));
      }
      this.#off = this.round * this.#sense * way;
      this.#u = rounds * this.#sense;
      this.changes++;
    }
    // Round the other way than one began takes it off again.
    const sign = this.#off;
    const turned = this.#before + sign * (rounds * this.#sense - this.#u);
    if (this.#before === 0 && turned < -OTHER) {
      // The first bit of a quick circle looks like one the other way round. And whoever has unwound all of it may go on like that.
      this.marks.length = 0;
      [this.#began, this.#sense] = [false, -this.#sense];
      return this.#follows(at);
    }
    this.#lay(Math.max(0, turned));
    this.#follows(at);
  }

  /** The way across the hose on the picture, in the world. */
  #across(across: Vector2, middle: Vector3): Vector3 {
    const { site } = this;
    const { at } = site.axes(this.u);
    return site.under(at.clone().addScaledVector(across, 40), middle).sub(site.under(at, middle)).normalize();
  }

  #lay(turned: number): void {
    const steps = Math.floor(turned * STEPS);
    const have = this.marks.length / 2 - 1;
    if (steps > have) for (let i = have; i < Math.min(steps, have + STEPS); i++) this.marks.push(Math.round(this.u / FINE), Math.round(100 * this.pull));
    else if (steps < have) this.marks.length = Math.max(1, steps + 1) * 2;
    if (steps !== have) this.changes++;
    if (Math.floor(turned) !== Math.floor(this.turned) && turned > this.turned) this.once(Math.floor(turned));
    this.turned = turned;
  }

  /** Once round. */
  protected once(_turns: number): void {}

  /** Where what lies on the hose leaves it for the hand. */
  protected leaves(): Between {
    const out = new Vector3();
    const { where: { wheels }, place, part } = this.site;
    if (wheels !== null && place === 'link') {
      const from = new Vector3();
      roundWheels(wheels, this.round * Math.min(1, this.turned), from, out);
      return { from: part.localToWorld(from), out: out.transformDirection(part.matrixWorld), to: this.at, pull: this.pull };
    }
    const v = this.marks.length === 0 ? this.#front : this.from / CIRCLE + this.round * this.turned * TAU;
    const from = this.site.on(this.u, v, 0.001, out);
    return { from, out, to: this.at, pull: this.pull };
  }
}

/** What each thing says while it is pulled off its roll, or stretched. */
const SAYS: Readonly<Record<string, (foley: Foley, speed: number, pull: number) => void>> = {
  tape: (foley, speed) => foley.tape.pull(clamp(speed)),
  tube: (foley, speed, pull) => foley.hose(clamp(speed * 0.8), pull),
  foil: (foley, speed) => foley.paper.tear(clamp(speed * 0.35)),
  card: (foley, speed) => foley.cardboard(clamp(speed)),
};

export class Wrapping extends Round {
  readonly lingers = 1.5;
  #hand = new Vector3();
  #torn = false;

  get holds(): boolean {
    return turnsOf(this) > (this.stuff === 'card' ? 0.6 : 0.9);
  }

  press(press: Press): Doing {
    this.down = true;
    this.end = null;
    this.begins(press);
    if (this.marks.length === 0) this.foley.tape.press(this.spot());
    return {
      wrap: {
        spec: {},
        move: (report) => this.goes(report),
        end: ({ speed }) => this.lets(speed),
        cancel: ({ speed }) => this.lets(speed),
      },
    };
  }

  /** Somebody who stops first presses the end on. Whoever lets go in the middle of it doesn't. */
  protected lets(speed: number): void {
    this.down = false;
    this.rests = 0;
    this.#hand.copy(this.at);
    this.end = 100 * mix(0.2, 0.95, smooth(620, 90, speed)) * mix(0.7, 1, this.pull);
  }

  step(dt: number): void {
    if (!this.down) this.rests += dt;
    const speed = this.down ? this.rate * TAU * Math.min(0.12, this.radius) * 2.4 : 0;
    if (speed > 0.02 && this.marks.length > 0) (SAYS[this.stuff] ?? ((foley: Foley, one: number) => foley.wipe(clamp(one * 0.5), 'grease')))(this.foley, speed, this.pull);
    this.left = STUFFS[this.stuff]!.takes === 'take' ? 1 : clamp(1.15 - turnsOf(this) / 7, 0.25, 1);
    this.between = this.leaves();
  }

  protected override once(): void {
    if (this.stuff === 'tape') this.foley.tape.press(this.spot());
    else this.foley.cloth(0.08, this.spot());
  }

  /** Tape is torn with the teeth, everything else by a jerk. Then a thumb goes over the end. */
  override finish(t: number, eye: Vector3): boolean {
    const teeth = this.stuff === 'tape';
    const mouth = eye.clone().addScaledVector(UP, -0.13).addScaledVector(AHEAD, 0.3);
    const away = teeth ? mouth : this.#hand.clone().addScaledVector(UP, 0.09).addScaledVector(RIGHT, 0.05);
    const tears = teeth ? 0.34 : 0.2;
    this.at.copy(this.#hand).lerp(away, smooth(0, tears, t));
    if (t < tears) this.between = { ...this.leaves(), pull: 1 };
    else this.between = null;
    if (t >= tears && !this.#torn) {
      this.#torn = true;
      if (teeth || this.stuff === 'foil') this.foley.paper.tear(0.9, this.spot());
      else this.foley.cloth(0.4, this.spot());
    }
    const [back, all] = [tears + 0.08, tears + 0.42];
    if (t > back) this.at.copy(away).lerp(this.site.on(this.u, this.from / CIRCLE + this.round * this.turned * TAU, 0.03), smooth(back, all, t));
    if (t < all) return true;
    this.foley.tape.press(this.spot());
    return false;
  }
}

// ---- Round, through, and tight ----------------------------------------------------------------------

/** Metres of a pull that is as hard as anybody pulls, and turns of a twist. */
const HARD = 0.13;
const TWISTS = 3.2;
/** Turns of a wire from which it is only a question of when, and what is left of it then. */
const SNAPS = 4.6;

/** Radians beside where one looks at which a knot still is seen well. */
const KNOTS = 0.6;

export class Tying extends Round {
  /** It has been round, and now both ends stand up. */
  ends = false;
  #tight = 0;
  #from = 0;
  #clicks = 0;
  #knot = new Vector3();
  /** It has broken off in the hand. */
  snapped = false;

  get lingers(): number {
    return this.ends && this.#tight > 0.02 ? 1.3 : 5;
  }

  get holds(): boolean {
    return turnsOf(this) > 0.75;
  }

  override goesOn(work: Handwork): void {
    super.goesOn(work);
    this.ends = turnsOf(this) > 0.75;
    this.#tight = (work.end ?? 0) / 100;
  }

  press(press: Press): Doing {
    this.down = true;
    this.rests = 0;
    if (this.ends) return this.#pulls(press);
    this.begins(press);
    return { wrap: { spec: {}, move: (report) => this.goes(report), end: () => this.#lets(), cancel: () => this.#lets() } };
  }

  #lets(): void {
    [this.down, this.rests] = [false, 0];
    if (!this.holds) return;
    // Nobody ties a knot where they can't see it, so the ends come round to where one looks.
    if (!this.ends && this.site.place !== 'link') {
      const { site, u } = this;
      const here = site.facing(u, site.toEye(site.middle(u)));
      this.from = Math.round((here + clamp(turnTo(here, this.from / CIRCLE), -KNOTS, KNOTS)) * CIRCLE);
    }
    this.ends = true;
    this.end ??= 8;
    this.changes++;
  }

  /** Where both ends come together. */
  #where(): Vector3 {
    const out = new Vector3();
    const first = this.site.place === 'link' ? this.site.middle(0) : this.site.on(this.u, this.from / CIRCLE, 0.004, out);
    if (this.site.place === 'link') out.copy(this.site.toEye(first));
    this.out.copy(out).add(UP).normalize();
    return first;
  }

  #pulls(press: Press): Doing {
    this.#knot.copy(this.#where());
    this.#from = this.#tight;
    if (this.stuff === 'wire') {
      return {
        wrap: {
          spec: {},
          move: ({ rounds }) => this.#twists(Math.abs(rounds)),
          end: () => this.#done(), cancel: () => this.#done(),
        },
      };
    }
    void press;
    return {
      pull: {
        spec: { at: this.#knot },
        move: ({ moved, velocity }) => {
          const far = moved?.length() ?? 0;
          this.#tightens(this.#from + (1 - this.#from) * smooth(0, HARD, far), velocity.length());
          this.at.copy(this.#knot).add((moved ?? new Vector3()).clone().multiplyScalar(0.6)).addScaledVector(this.out, 0.045);
        },
        end: () => this.#done(), cancel: () => this.#done(),
      },
    };
  }

  #twists(rounds: number): void {
    if (this.snapped) return;
    const turns = this.#from * TWISTS + rounds;
    if (Math.floor(turns * 2) > this.#clicks) {
      this.#clicks = Math.floor(turns * 2);
      this.foley.wire.twist(clamp(turns / TWISTS), this.#knot.toArray());
    }
    const angle = rounds * TAU;
    this.at.copy(this.#knot).addScaledVector(this.out, 0.045).addScaledVector(RIGHT, 0.012 * Math.sin(angle)).addScaledVector(UP, 0.01 * Math.cos(angle));
    this.#tight = clamp(turns / TWISTS);
    if (turns > SNAPS) {
      // Once too often.
      [this.snapped, this.#tight] = [true, 0.22];
      this.foley.spanner.slip(8, this.#knot.toArray());
    }
    this.#says();
  }

  #tightens(tight: number, speed: number): void {
    const before = this.#tight;
    this.#tight = Math.max(this.#tight, clamp(tight));
    const more = this.#tight - before;
    if (this.stuff === 'tie') {
      if (Math.floor(this.#tight * 14) > Math.floor(before * 14)) this.foley.ratchet.click(clamp(0.2 + speed / 900), this.#knot.toArray());
    } else if (more > 1e-4) this.foley.hose(clamp(more * 26), this.#tight, this.#knot.toArray());
    this.#says();
  }

  #says(): void {
    const end = Math.round(100 * Math.max(0.08, this.#tight));
    if (end === this.end) return;
    this.end = end;
    this.changes++;
  }

  #done(): void {
    [this.down, this.rests] = [false, 0];
    this.foley.cloth(0.15 + 0.3 * this.#tight, this.#knot.toArray());
  }

  step(dt: number): void {
    if (!this.down) this.rests += dt;
    if (!this.ends) {
      const speed = this.down ? this.rate * TAU * Math.min(0.12, this.radius) : 0;
      if (speed > 0.03 && this.marks.length > 0) this.foley.wipe(clamp(speed), 'grease');
      this.between = this.leaves();
      return;
    }
    if (!this.down) this.at.lerp(this.#where().addScaledVector(this.out, 0.05), 0.15);
    this.between = null;
    this.left = 0;
  }
}

// ---- In it --------------------------------------------------------------------------------------------

/** Metres of pushing to and fro until something is all the way in, and of tucking until one side is. */
const [PUSHED, TUCKED] = [1.15, 0.1];
/** Share of the way in from which on one tucks in what sticks out. */
const IN = 0.62;

export class Stuffing extends Stroke {
  readonly lingers = 2.6;
  #deep = 0;
  #said = 0;
  #tucks = 0;
  #speed = 0;
  #angle = 0;

  get holds(): boolean {
    return this.#deep > 0.22;
  }

  override goesOn(work: Handwork): void {
    super.goesOn(work);
    for (let i = 0; i < work.marks.length; i += 3) if (work.marks[i + 2]! < 50) this.#deep = Math.max(this.#deep, work.marks[i + 1]! / 100);
    this.#said = this.#deep;
  }

  press(press: Press): Doing {
    [this.down, this.rests, this.end] = [true, 0, null];
    this.#at(press.ray);
    this.foley.cloth(0.2, this.spot());
    const lets = () => {
      [this.down, this.rests, this.end, this.#speed] = [false, 0, 60, 0];
    };
    return { rub: { spec: {}, move: (report) => this.#rubs(report), end: lets, cancel: lets } };
  }

  #at(ray: Press['ray']): void {
    const { site } = this;
    const { bed } = site.where;
    const { u, v } = site.touches(ray);
    const across = bed.round ? v * bed.radius : v;
    this.#angle = Math.atan2(across, u);
    const most = bed.outline === null ? bed.radius * 0.6 : Infinity;
    const far = Math.min(1, most / Math.max(1e-6, Math.hypot(u, across)));
    this.at.copy(site.on(u * far, v * (bed.round ? 1 : far), mix(0.018, 0.006, this.#deep), this.out));
  }

  #rubs({ delta, speed, ray }: RubReport): void {
    this.#at(ray);
    const went = delta * this.site.pixel(this.at);
    this.#speed = speed;
    const degrees = Math.round((this.#angle * CIRCLE + 360) % 360);
    if (this.#deep < 1) {
      // The further in, the harder it goes.
      this.#deep = Math.min(1, this.#deep + (went / PUSHED) * mix(1.5, 0.6, this.#deep));
      if (this.#deep - this.#said > 0.09 || (this.#deep === 1 && this.#said < 1)) {
        this.#said = this.#deep;
        this.marks.push(degrees, Math.round(100 * this.#deep), 0);
        this.changes++;
        this.foley.part.stick(0.06, STUFFS[this.stuff]!.sounds, this.spot());
      }
    }
    if (this.#deep < IN) return;
    this.#tucks += went;
    if (this.#tucks < TUCKED) return;
    this.#tucks = 0;
    this.marks.push(degrees, Math.round(100 * clamp(1.15 - speed / 2600, 0.5, 1)), 100);
    this.changes++;
    this.foley.cloth(0.12, this.spot());
  }

  step(dt: number): void {
    if (!this.down) this.rests += dt;
    if (this.down && this.#speed > 40) (this.stuff === 'card' || this.stuff === 'foil' ? this.foley.cardboard(clamp(this.#speed / 900)) : this.foley.wipe(clamp(this.#speed / 900), 'grease'));
    this.left = 1 - smooth(0.05, 0.5, this.#deep);
  }
}

// ---- On it --------------------------------------------------------------------------------------------

/** How many good dabs there are in what the hand has. */
const LASTS: Readonly<Record<MaterialId, number>> = { gum: 15, soap: 46, putty: 26, honey: 34, egg: 24, tape: 60, foil: 60, tube: 40 };
/** Metres from one dab to the next, and seconds a thumb stays in one place until it gives another. */
const [DABBED, STAYS] = [0.0045, 0.14];
/** Metres past what can be seen of it that a thumb goes. */
const PAST = 0.004;

export class Smearing extends Stroke {
  readonly lingers = 2.2;
  #last: { u: number; v: number } | null = null;
  #stays = 0;
  #used = 0;
  #speed = 0;

  get holds(): boolean {
    return this.#used > 1.2;
  }

  get #strip(): boolean {
    return DABS[this.stuff] === undefined;
  }

  override goesOn(work: Handwork): void {
    super.goesOn(work);
    for (let i = 2; i < work.marks.length; i += 3) this.#used += work.marks[i]! / 100;
  }

  /** An egg doesn't wait until somebody has made up their mind. */
  spills(press: Press): void {
    const { u, v } = this.site.touches(press.ray);
    const { bed } = this.site.where;
    for (let i = 0; i < 9; i++) {
      const [r, a] = [0.0052 * Math.sqrt(i), i * 2.4];
      this.#dab(u + r * Math.cos(a), v + (r * Math.sin(a)) / (bed.round ? bed.radius : 1), 0.8);
    }
    this.marks.push(this.marks.at(-3)!, this.marks.at(-2)!, 0);
  }

  press(press: Press): Doing {
    [this.down, this.rests, this.end, this.#last, this.#stays] = [true, 0, null, null, 0];
    this.#goes(press.ray, 0);
    const lets = () => {
      [this.down, this.rests, this.#speed] = [false, 0, 0];
      // A lifted thumb, and the end of a strip.
      if (this.marks.length > 0 && this.marks.at(-1) !== 0) this.marks.push(this.marks.at(-3)!, this.marks.at(-2)!, 0);
      this.end = clamp(30 + this.marks.length * 0.8, 30, 95);
      if (this.#strip) this.foley.tape.press(this.spot());
    };
    return {
      rub: {
        spec: {},
        move: ({ path, speed }) => {
          this.#speed = speed;
          for (const { ray } of path) this.#goes(ray, speed * this.site.pixel(this.at));
        },
        end: lets, cancel: lets,
      },
    };
  }

  #goes(ray: Press['ray'], speed: number): void {
    const { bed } = this.site.where;
    const { u, v } = this.site.touches(ray);
    const scale = bed.round ? bed.radius : 1;
    const inside = bed.round ? u > bed.low && u < bed.high : Math.hypot(u, v) < bed.radius + PAST;
    this.at.copy(this.site.on(u, v, 0.004, this.out));
    if (!inside || this.left <= 0) return;
    if (this.#last !== null && Math.hypot(u - this.#last.u, turnTo(this.#last.v * (bed.round ? 1 : 0), v * (bed.round ? 1 : 0)) * scale + (bed.round ? 0 : v - this.#last.v)) < DABBED) return;
    // Whoever hurries leaves less.
    this.#dab(u, v, this.#strip ? clamp(1.05 - speed * 1.4, 0.25, 1) : clamp(0.95 - speed * 2.1, 0.12, 0.95));
  }

  #dab(u: number, v: number, much: number): void {
    const { bed } = this.site.where;
    this.marks.push(Math.round(u / FINE), Math.round(bed.round ? v * CIRCLE : v / FINE), Math.max(1, Math.round(100 * much)));
    this.#last = { u, v };
    this.#stays = 0;
    this.#used += much;
    this.left = clamp(1 - this.#used / (LASTS[this.stuff] ?? 30));
    this.changes++;
  }

  step(dt: number): void {
    if (!this.down) {
      this.rests += this.left <= 0 ? dt * 2.5 : dt;
      return;
    }
    if (this.#strip) {
      if (this.#speed > 40) this.foley.tape.pull(clamp(this.#speed / 1100));
      return;
    }
    if (this.#speed > 40) this.foley.wipe(clamp(this.#speed / 1000), this.stuff === 'soap' ? 'glass' : 'grease');
    this.#stays += dt;
    if (this.#stays > STAYS && this.#last !== null && this.left > 0) this.#dab(this.#last.u, this.#last.v, 0.5);
  }
}

// ---- Round it, and flat -----------------------------------------------------------------------------

/** Metres of a hand that bends a sheet of tin round something, and turns of two little screws. */
const [BENT, SCREWED] = [0.42, 2.4];

export class Tapping extends Stroke {
  readonly lingers = 3.4;
  #bent = 0;
  #screwed = 0;
  #from = 0;
  #clicks = 0;
  #blow = 0;
  #speed = 0;

  get holds(): boolean {
    return this.#bent >= 1;
  }

  override goesOn(work: Handwork): void {
    super.goesOn(work);
    [this.#bent, this.#screwed] = [1, (work.end ?? 0) / 100];
  }

  press(press: Press): Doing {
    [this.down, this.rests] = [true, 0];
    const { u, v } = this.site.touches(press.ray);
    this.at.copy(this.site.on(u, v, 0.012, this.out));
    const lets = () => {
      [this.down, this.rests, this.#speed] = [false, 0, 0];
    };
    if (this.#bent < 1) {
      if (this.#bent === 0) this.from = v * CIRCLE;
      return {
        rub: {
          spec: {},
          move: ({ delta, ray, speed }) => {
            const spot = this.site.touches(ray);
            this.at.copy(this.site.on(spot.u, spot.v, 0.014, this.out));
            this.#speed = speed;
            this.#bends(delta * this.site.pixel(this.at));
          },
          end: lets, cancel: lets,
        },
      };
    }
    this.#from = this.#screwed;
    return {
      click: { spec: { slop: 9, within: 0.4 }, end: () => { lets(); this.#knocks(u, v, press); }, cancel: lets },
      wrap: { spec: {}, move: ({ rounds, at }) => this.#screws(Math.abs(rounds), at), end: lets, cancel: lets },
    };
  }

  #bends(went: number): void {
    const before = this.#bent;
    this.#bent = Math.min(1, this.#bent + went / BENT);
    if (Math.floor(this.#bent * 4) > Math.floor(before * 4)) this.foley.knock('sheet', 0.12 + 0.1 * this.#bent, this.spot());
    if (this.#bent >= 1 && before < 1) {
      this.end = 6;
      this.changes++;
      this.foley.part.set('car', 0.08, 'sheet', this.spot());
    }
  }

  #screws(rounds: number, at: Vector2): void {
    this.#screwed = clamp(this.#from + rounds / SCREWED);
    const angle = rounds * TAU;
    void at;
    this.at.addScaledVector(RIGHT, 0.0016 * Math.cos(angle));
    if (Math.floor(rounds * 5) > this.#clicks) {
      this.#clicks = Math.floor(rounds * 5);
      this.foley.ratchet.click(0.15 + 0.5 * this.#screwed, this.spot());
    }
    const end = Math.round(100 * Math.max(0.06, this.#screwed));
    if (end === this.end) return;
    this.end = end;
    this.changes++;
  }

  #knocks(u: number, v: number, press: Press): void {
    void press;
    const { bed } = this.site.where;
    this.marks.push(Math.round(u / FINE), Math.round(bed.round ? v * CIRCLE : v / FINE), 62);
    this.#blow = 0.16;
    this.changes++;
    this.foley.knock('sheet', 0.55, this.spot());
  }

  step(dt: number): void {
    if (!this.down) this.rests += dt;
    this.#blow = Math.max(0, this.#blow - dt);
    if (this.#speed > 40 && this.#bent < 1) this.foley.scrape(clamp(this.#speed / 1500), 0.25);
    this.left = this.#bent >= 1 ? 0 : 1;
  }

  override hand(into: Matrix4): Matrix4 {
    // It comes back from the metal as fast as it went there.
    return lyingAt(this.at.clone().addScaledVector(this.out, 0.05 * (this.#blow > 0 ? Math.sin((this.#blow / 0.16) * Math.PI) : this.#bent >= 1 ? 0.5 : 0)), this.out, into);
  }
}

export function strokeFor(way: Way, stuff: MaterialId, site: Site, foley: Foley, on: Handwork | null): Stroke {
  const Kind = { wrap: Wrapping, tie: Tying, stuff: Stuffing, smear: Smearing, tap: Tapping }[way];
  return new Kind(stuff, site, way, foley, on);
}

