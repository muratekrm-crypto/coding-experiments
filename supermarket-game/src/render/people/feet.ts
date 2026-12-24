/**
 * Two feet that carry somebody. A foot on the floor keeps its place in the room whatever the body does, and gets to
 * another place only by a step. In a walk the steps come one after the other, as the walk of the person has them, timed
 * by the metres that are walked and put down where the body is going to be. Otherwise a foot steps when the body has gone
 * too far away from it or turned too far, one foot at a time. No three.js here.
 */
import { turnBetween } from '../../shared/heading';
import type { Side } from './cast';
import type { Footing } from './puppet';
import { newRoot, type Root } from './track';

/** What one foot does during a round of a walk. All parts of a round are 0 to 1. */
export interface Tread {
  /** Comes down, and leaves the floor again. `up` is beyond 1 if that is in the next round. */
  down: number;
  up: number;
  /** Where it stands in the middle of its time on the floor, seen from the body. */
  x: number;
  z: number;
  turn: number;
  /** One number per frame: how it rolls, and how high it is. */
  pitch: Float32Array;
  toes: Float32Array;
  lift: Float32Array;
  /** Part of its way from one place to the next, from leaving the floor to coming down. */
  way: Float32Array;
}

/** A walk for the legs of one person. */
export interface Stride {
  /** Metres per second and metres per round when it looks best. */
  speed: number;
  length: number;
  /** Metres from the ankle to the joint of the toes. */
  ball: number;
  /** Metres that a foot may be behind the body before the hips have to come down. */
  behind: number;
  l: Tread;
  r: Tread;
}

export interface Going {
  /** Seconds since the last picture. */
  dt: number;
  /** Where the body is so many seconds from now. */
  ahead(seconds: number, target: Root): Root;
  stride: Stride;
  /** Where the feet are when it simply stands, seen from the body. */
  home: Readonly<Record<Side, Footing>>;
  /** What moves the feet by itself, down on a knee and up again. They are then in `home`. */
  leads: object | null;
  /** 1 is usual; more for people who take their time. */
  slow: number;
  /** 1 is usual; more for people who take long steps, and fewer of them. */
  long: number;
}

interface Place {
  x: number;
  z: number;
  turn: number;
}

export interface Foot extends Footing {
  side: Side;
  /** In the air. */
  isUp: boolean;
  /** A clip has lifted it. */
  swings: boolean;
  from: Place;
  to: Place;
  /** How far it is with its step, 0 to 1, and how many seconds that takes. */
  part: number;
  long: number;
  /** What is left of a posture it had when something else began. */
  rest: { pitch: number; toes: number; lift: number; x: number; z: number; turn: number };
}

type Mode = 'stand' | 'walk' | 'clip';

/** Metres per second forwards from which on somebody walks, and below which not any more. */
const WALKS = 0.42;
const STOPS = 0.3;
/** Strides grow with the speed, but less than it. */
const GROWS = 0.45;
/** But never longer than this against the usual ones: whoever is in a hurry takes more steps. */
const LONGEST = 1.16;
/** No round of a walk is slower than this part of the usual one: a foot in the air has to come down. */
const SLOWEST = 0.72;
/** Seconds in which the weight goes to one foot before the other one leaves the floor. */
const SHIFT = 0.1;
/** Metres that two feet keep apart, side by side. */
const APART = 0.085;
/** Radians between two feet: open, and with the toes towards each other. */
const OPEN = 1.25;
const INWARDS = 0.45;
/** Beyond this angle to the body a foot that is on its toes turns on them, and beyond the second one it gets up on them to turn. */
const PIVOT = 0.42;
const TWISTED = 0.85;
/** Metres that a foot may stand beside its place when a clip begins to lead it. */
const ASTRAY = 0.09;
/** No round of a walk is quicker than this against the usual one. */
const QUICKEST = 2.1;

const newPlace = (): Place => ({ x: 0, z: 0, turn: 0 });
const newFoot = (side: Side): Foot => ({
  side, x: 0, z: 0, turn: 0, pitch: 0, toes: 0, lift: 0, isUp: false, swings: false, from: newPlace(), to: newPlace(), part: 0, long: 0.3,
  rest: { pitch: 0, toes: 0, lift: 0, x: 0, z: 0, turn: 0 },
});

export class Feet {
  readonly l = newFoot('l');
  readonly r = newFoot('r');
  mode: Mode = 'stand';
  /** Where in its round the walk is, 0 to 1. */
  phase = 0;
  /** Rounds per second. */
  rate = 0;
  /** How much of a walk is to be seen, 0 to 1. */
  walking = 0;
  /** Length of the strides against the usual ones. */
  size = 1;
  /** Metres by which the hips are moved, in the room: towards the foot that carries. */
  readonly sway = { x: 0, z: 0, vx: 0, vz: 0 };
  /** The foot that took the last step. */
  private last: Side = 'l';
  private sinceStep = 1;
  /** Which foot goes first and when, before a step. */
  private next: { side: Side; left: number } | null = null;
  /** Where the body stood when a clip began to lead the feet. */
  private readonly spot = newRoot();
  private leader: object | null = null;
  private readonly now = newRoot();
  private readonly soon = newRoot();
  private readonly later = newRoot();
  private readonly want = newPlace();
  /** Whoever starts from rest begins with this foot, unless the other one is far behind. */
  private readonly first: Side;

  constructor(first: Side) {
    this.first = first;
  }

  /** Stands at home at once. */
  reset(root: Root, home: Going['home']): void {
    this.mode = 'stand';
    this.walking = 0;
    this.phase = 0;
    this.rate = 0;
    this.next = null;
    this.sway.x = this.sway.z = this.sway.vx = this.sway.vz = 0;
    for (const foot of [this.l, this.r]) {
      const { pitch, toes, lift } = home[foot.side];
      Object.assign(foot, placeOf(root, home[foot.side], foot), { pitch, toes, lift, isUp: false, swings: false, part: 0 });
      Object.assign(foot.rest, { pitch: 0, toes: 0, lift: 0, x: 0, z: 0, turn: 0 });
    }
  }

  update(going: Going): void {
    const { dt, ahead, home, leads } = going;
    const { now, soon } = this;
    ahead(0, now);
    ahead(0.25, soon);
    const isBusy = this.l.isUp || this.r.isUp;
    this.sinceStep = isBusy ? 0 : this.sinceStep + dt;

    if (this.mode === 'walk') this.walk(going);
    else {
      const onwards = soon.vx * Math.sin(soon.heading) + soon.vz * Math.cos(soon.heading);
      const aside = Math.abs(soon.vx * Math.cos(soon.heading) - soon.vz * Math.sin(soon.heading));
      const wantsWalk = onwards > WALKS && aside < onwards * 0.5 + 0.05;
      if (leads && this.mode === 'stand' && !isBusy && Math.hypot(soon.vx, soon.vz) < 0.1 && Math.abs(soon.spin) < 0.5 && this.areHome(home)) this.follow(home, leads);
      else if (this.mode === 'clip') {
        if (!leads || wantsWalk || this.hasMoved()) this.takeOver();
        else if (leads !== this.leader) this.follow(home, leads);
      }
      if (this.mode === 'clip') this.letLead(home, dt);
      else if (wantsWalk) this.start(going);
      else this.stand(going);
    }

    const share = this.mode === 'walk' ? 1 : 0;
    this.walking += (share - this.walking) * (1 - Math.exp(-dt / (share ? 0.11 : 0.13)));
    if (Math.abs(this.walking - share) < 0.004) this.walking = share;
    this.balance(home, dt);
  }

  /* ------------------------------------------------------------------ walking */

  private start({ dt, stride, home, slow }: Going): void {
    const { l, r, now, soon } = this;
    const flying = l.isUp ? l : r.isUp ? r : null;
    if (flying) {
      // The step it is taking becomes the first one of the walk.
      this.enter(stride, flying.side, flying.part);
      return;
    }
    if (!this.next) {
      const behind = (foot: Foot) => {
        placeOf(now, home[foot.side], this.want);
        return (this.want.x - foot.x) * soon.vx + (this.want.z - foot.z) * soon.vz;
      };
      // The one that is behind, or the one on the side to which it turns.
      const lead = (behind(l) - behind(r)) / Math.max(0.2, Math.hypot(soon.vx, soon.vz)) + turnBetween(now.heading, soon.heading) * 0.25 + (this.first === 'l' ? 0.02 : -0.02);
      this.next = { side: lead > 0 ? 'l' : 'r', left: SHIFT * slow };
    }
    this.next.left -= dt;
    this.settle(l, home.l, dt);
    this.settle(r, home.r, dt);
    if (this.next.left <= 0) this.enter(stride, this.next.side, 0);
  }

  private enter(stride: Stride, side: Side, part: number): void {
    const { up, down } = stride[side];
    this.mode = 'walk';
    this.next = null;
    this.phase = (up + part * (down + 1 - up)) % 1;
    for (const foot of [this.l, this.r]) {
      const tread = stride[foot.side];
      keepRest(foot, at(tread.pitch, this.phase), at(tread.toes, this.phase), at(tread.lift, this.phase));
      if (foot.side === side && !foot.isUp) this.lift(foot);
    }
  }

  private lift(foot: Foot): void {
    this.last = foot.side;
    this.sinceStep = 0;
    foot.isUp = true;
    foot.part = 0;
    foot.from.x = foot.to.x = foot.x;
    foot.from.z = foot.to.z = foot.z;
    foot.from.turn = foot.to.turn = foot.turn;
  }

  private walk(going: Going): void {
    const { dt, ahead, stride, home, slow, long } = going;
    const { now, soon, later } = this;
    // A guess may be wrong: feet keep up with the body as it goes now, too.
    const speed = Math.max(Math.hypot(soon.vx, soon.vz), 0.8 * Math.hypot(now.vx, now.vz));
    const usual = stride.speed / stride.length;
    this.size = Math.min(LONGEST, Math.max(0.4, (speed / stride.speed) ** GROWS * long));
    this.rate = this.inTime(Math.max(speed / (stride.length * this.size), (SLOWEST * usual) / slow), usual * QUICKEST, going);
    const before = this.phase;
    this.phase = (before + this.rate * dt) % 1;

    let isDone = false;
    for (const foot of [this.l, this.r]) {
      const tread = stride[foot.side];
      const { down, up } = tread;
      const inAir = down + 1 - up;
      const part = ((((this.phase - up) % 1) + 1) % 1) / inAir;
      if (part < 1) {
        if (!foot.isUp) this.lift(foot);
        foot.part = part;
        const untilDown = ((1 - part) * inAir) / this.rate;
        // The body passes over the foot in the middle of its time on the floor.
        ahead(Math.min(1.2, untilDown + (up - down) / 2 / this.rate), later);
        placeOf(later, tread, this.want);
        this.keepApart(foot, later.heading);
        this.aim(foot, part, dt);
        const way = along(tread.way, part);
        foot.x = foot.from.x + (foot.to.x - foot.from.x) * way;
        foot.z = foot.from.z + (foot.to.z - foot.from.z) * way;
        foot.turn = foot.from.turn + turnBetween(foot.from.turn, foot.to.turn) * way;
      } else if (foot.isUp) {
        foot.isUp = false;
        foot.part = 0;
        foot.x = foot.to.x;
        foot.z = foot.to.z;
        foot.turn = foot.to.turn;
        ahead(0.12, later);
        const onwards = later.vx * Math.sin(later.heading) + later.vz * Math.cos(later.heading);
        const aside = Math.abs(later.vx * Math.cos(later.heading) - later.vz * Math.sin(later.heading));
        isDone = onwards < STOPS || aside > onwards * 0.7 + 0.1;
      }
      const size = Math.min(1, 0.35 + 0.65 * this.size);
      this.pivot(foot, stride.ball, dt);
      fade(foot, dt);
      foot.pitch = at(tread.pitch, this.phase) * size + foot.rest.pitch;
      foot.toes = at(tread.toes, this.phase) * size + foot.rest.toes;
      foot.lift = Math.max(0, at(tread.lift, this.phase) * size + foot.rest.lift);
    }
    if (!isDone) return;
    this.mode = 'stand';
    for (const foot of [this.l, this.r]) {
      keepRest(foot, home[foot.side].pitch, home[foot.side].toes, 0);
      // Only one foot is in the air at a time, and it has just come down.
      foot.isUp = false;
    }
  }

  /** Rounds per second, quick enough for each foot to leave the floor before the body is too far away from it. */
  private inTime(rate: number, most: number, { stride, ahead }: Going): number {
    const { later } = this;
    let quicker = rate;
    for (const foot of [this.l, this.r]) {
      if (foot.isUp) continue;
      const rounds = (((stride[foot.side].up - this.phase) % 1) + 1) % 1;
      for (let seconds = 0.04; seconds * quicker < rounds && seconds < 1; seconds += 0.04) {
        ahead(seconds, later);
        if (Math.hypot(later.x - foot.x, later.z - foot.z) <= stride.behind) continue;
        quicker = rounds / seconds;
        break;
      }
    }
    return Math.max(rate, Math.min(most, quicker));
  }

  /** On its toes a foot turns with the body, about the joint of the toes. If the body has turned too far for it, it gets up on them. */
  private pivot(foot: Foot, ball: number, dt: number): void {
    if (foot.isUp) return;
    const free = turnBetween(this.now.heading, foot.turn);
    if (Math.abs(free) > TWISTED) foot.rest.pitch += Math.max(0, 0.32 - foot.pitch) * (1 - Math.exp(-dt / 0.04));
    if (Math.abs(free) <= PIVOT || foot.pitch < 0.12) return;
    const turn = this.now.heading + Math.sign(free) * PIVOT;
    // No faster than the heel gets off the floor.
    const next = foot.turn + turnBetween(foot.turn, turn) * Math.min(1, (foot.pitch * 1.4 - 0.1) * (dt / 0.016));
    foot.x += (Math.sin(foot.turn) - Math.sin(next)) * ball;
    foot.z += (Math.cos(foot.turn) - Math.cos(next)) * ball;
    foot.turn = next;
  }

  /** Moves the place a foot is going to, less and less the nearer it is to the floor. */
  private aim(foot: Foot, part: number, dt: number): void {
    const { to } = foot;
    const { want } = this;
    if (part < 0.12) Object.assign(to, want);
    else if (part < 0.8) {
      const much = 1 - Math.exp(-dt / 0.07);
      to.x += (want.x - to.x) * much;
      to.z += (want.z - to.z) * much;
      to.turn += turnBetween(to.turn, want.turn) * much;
    }
  }

  /** Feet do not cross: moves `want` out of the way of the other foot, for a body that will look towards `heading`. */
  private keepApart(foot: Foot, heading: number): void {
    const { want } = this;
    const other = foot.side === 'l' ? this.r : this.l;
    const way = foot.side === 'l' ? 1 : -1;
    const [leftX, leftZ] = [Math.cos(heading) * way, -Math.sin(heading) * way];
    const beside = (want.x - other.x) * leftX + (want.z - other.z) * leftZ;
    if (beside < APART) {
      want.x += leftX * (APART - beside);
      want.z += leftZ * (APART - beside);
    }
    const open = turnBetween(other.turn, want.turn) * way;
    if (open > OPEN) want.turn = other.turn + OPEN * way;
    else if (open < -INWARDS) want.turn = other.turn - INWARDS * way;
  }

  /* ------------------------------------------------------------------ standing, turning, small steps */

  private stand({ dt, ahead, home, slow, stride }: Going): void {
    const { l, r, soon, later, want, now } = this;
    const flying = l.isUp ? l : r.isUp ? r : null;
    if (flying) {
      const other = flying === l ? r : l;
      this.pivot(other, stride.ball, dt);
      this.settle(other, home[other.side], dt);
      this.step(flying, dt, ahead, home[flying.side]);
      return;
    }
    this.settle(l, home.l, dt);
    this.settle(r, home.r, dt);
    const speed = Math.hypot(soon.vx, soon.vz);
    const isMoving = speed > 0.06 || Math.abs(soon.spin) > 0.35;
    if (!this.next) {
      const [far, turned] = isMoving ? [0.1, 0.42] : [0.04, 0.22];
      let most = 1;
      const aside = soon.vx * Math.cos(now.heading) - soon.vz * Math.sin(now.heading);
      for (const foot of [l, r]) {
        const way = foot.side === 'l' ? 1 : -1;
        placeOf(ahead(0.42, later), home[foot.side], want);
        let need = Math.hypot(want.x - foot.x, want.z - foot.z) / far + Math.abs(turnBetween(foot.turn, want.turn)) / turned;
        // The foot goes first on whose side the body goes or turns; otherwise legs would cross.
        need *= 1 + Math.max(-0.35, Math.min(0.35, (aside * 2 + soon.spin * 0.25) * way));
        // One after the other.
        if (isMoving && foot.side === this.last && this.sinceStep < 0.3) need *= 0.3;
        if (need <= most) continue;
        most = need;
        this.next = { side: foot.side, left: isMoving ? 0.02 : SHIFT * 0.8 * slow };
      }
    }
    if (!this.next) return;
    this.next.left -= dt;
    if (this.next.left > 0) return;
    const foot = this[this.next.side];
    this.next = null;
    this.lift(foot);
    // The further the body has turned already, the quicker the feet are.
    const turned = Math.abs(turnBetween(foot.turn, now.heading + home[foot.side].turn));
    const long = isMoving ? 0.28 - 0.06 * Math.min(1, turned / 0.9) : 0.31 * slow;
    placeOf(ahead(long * 1.5, later), home[foot.side], want);
    foot.long = Math.min(0.46 * slow, long + 0.22 * Math.hypot(want.x - foot.x, want.z - foot.z) * (isMoving ? 0.4 : 1));
  }

  private step(foot: Foot, dt: number, ahead: Going['ahead'], home: Footing): void {
    const { later, soon } = this;
    foot.part = Math.min(1, foot.part + dt / foot.long);
    const { part, from, to } = foot;
    const isMoving = Math.hypot(soon.vx, soon.vz) > 0.06 || Math.abs(soon.spin) > 0.35;
    placeOf(ahead((1 - part) * foot.long + (isMoving ? foot.long * 0.6 : 0.1), later), home, this.want);
    this.keepApart(foot, later.heading);
    this.aim(foot, part, dt);
    const way = part * part * part * (10 - 15 * part + 6 * part * part);
    foot.x = from.x + (to.x - from.x) * way;
    foot.z = from.z + (to.z - from.z) * way;
    foot.turn = from.turn + turnBetween(from.turn, to.turn) * way;
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const onwards = ((to.x - from.x) * Math.sin(foot.turn) + (to.z - from.z) * Math.cos(foot.turn)) / 0.4;
    const up = Math.sin(Math.PI * Math.min(1, part * 1.04));
    fade(foot, dt);
    // The heel leaves the floor first, and in a step forwards it comes down first.
    const heel = Math.min(1, part / 0.3) * Math.max(0, 1 - part / 0.62);
    const strike = Math.max(0, (part - 0.6) / 0.4) * -0.2 * Math.max(-1.2, Math.min(1, onwards));
    foot.pitch = heel * (0.16 + 0.5 * Math.min(1, Math.abs(onwards))) * 2 + strike + home.pitch * way + foot.rest.pitch;
    foot.toes = Math.min(0.1, foot.pitch * 0.35) + foot.rest.toes;
    foot.lift = Math.max(0, up * (0.022 + 0.06 * Math.min(0.5, far)) + foot.rest.lift);
    if (part < 1) return;
    foot.isUp = false;
    foot.part = 0;
    keepRest(foot, home.pitch, home.toes, 0);
  }

  /** A foot that stands comes to rest: flat, or as the clip has it. */
  private settle(foot: Foot, home: Footing, dt: number): void {
    fade(foot, dt);
    foot.pitch = home.pitch + foot.rest.pitch;
    foot.toes = home.toes + foot.rest.toes;
    foot.lift = Math.max(0, foot.rest.lift);
  }

  /* ------------------------------------------------------------------ clips that move the feet */

  /** Both feet stand about where a clip has them. A foot that is still behind has to take its step first. */
  private areHome(home: Going['home']): boolean {
    for (const foot of [this.l, this.r]) {
      placeOf(this.now, home[foot.side], this.want);
      if (Math.hypot(this.want.x - foot.x, this.want.z - foot.z) > ASTRAY || Math.abs(turnBetween(foot.turn, this.want.turn)) > TWISTED / 2) return false;
    }
    return true;
  }

  /** The body goes or turns while a clip still has the feet: they have to take steps of their own. */
  private hasMoved(): boolean {
    const { now, spot } = this;
    return Math.hypot(now.x - spot.x, now.z - spot.z) > 0.1 || Math.abs(turnBetween(spot.heading, now.heading)) > 0.3;
  }

  /** No clip leads any more. A foot that is in the air comes down in a step of its own. */
  private takeOver(): void {
    this.mode = 'stand';
    let isBusy = false;
    for (const foot of [this.l, this.r]) {
      if (foot.swings && !isBusy) {
        this.lift(foot);
        foot.long = 0.26;
        isBusy = true;
      }
      foot.swings = false;
    }
  }

  private follow(home: Going['home'], leader: object): void {
    this.mode = 'clip';
    this.leader = leader;
    Object.assign(this.spot, this.now);
    this.next = null;
    for (const foot of [this.l, this.r]) {
      const { pitch, toes, lift } = home[foot.side];
      placeOf(this.now, home[foot.side], this.want);
      keepRest(foot, pitch, toes, lift);
      foot.rest.x = foot.x - this.want.x;
      foot.rest.z = foot.z - this.want.z;
      foot.rest.turn = turnBetween(this.want.turn, foot.turn);
    }
  }

  private letLead(home: Going['home'], dt: number): void {
    for (const foot of [this.l, this.r]) {
      const { rest } = foot;
      const { pitch, toes, lift } = home[foot.side];
      fade(foot, dt);
      // Where it stands beside its place it stays, until the clip lifts it.
      foot.swings = lift + rest.lift > 0.004;
      const back = foot.swings ? Math.exp(-dt / 0.09) : 1;
      rest.x *= back;
      rest.z *= back;
      rest.turn *= back;
      placeOf(this.spot, home[foot.side], this.want);
      foot.x = this.want.x + rest.x;
      foot.z = this.want.z + rest.z;
      foot.turn = this.want.turn + rest.turn;
      foot.pitch = pitch + rest.pitch;
      foot.toes = toes + rest.toes;
      foot.lift = Math.max(0, lift + rest.lift);
    }
  }

  /* ------------------------------------------------------------------ weight */

  /** The hips go over the foot that carries, a moment before the other one is lifted. */
  private balance(home: Going['home'], dt: number): void {
    const { l, r, now, want, sway } = this;
    let x = 0;
    let z = 0;
    if (this.mode === 'stand') {
      const middleX = (l.x + r.x) / 2;
      const middleZ = (l.z + r.z) / 2;
      placeOf(now, home.l, want);
      const homeX = want.x;
      const homeZ = want.z;
      placeOf(now, home.r, want);
      x = (middleX - (homeX + want.x) / 2) * 0.45;
      z = (middleZ - (homeZ + want.z) / 2) * 0.45;
      const lifted = l.isUp || this.next?.side === 'l' ? l : r.isUp || this.next?.side === 'r' ? r : null;
      if (lifted && lifted.part < 0.7) {
        const carries = lifted === l ? r : l;
        x += (carries.x - middleX) * 0.5;
        z += (carries.z - middleZ) * 0.5;
      }
      const long = Math.hypot(x, z);
      const most = 0.075;
      if (long > most) {
        x *= most / long;
        z *= most / long;
      }
    }
    // A damped spring, in steps small enough for a slow frame.
    const parts = Math.max(1, Math.ceil(dt / 0.02));
    const each = dt / parts;
    for (let k = 0; k < parts; k++) {
      sway.vx += ((x - sway.x) * 150 - sway.vx * 24) * each;
      sway.vz += ((z - sway.z) * 150 - sway.vz * 24) * each;
      sway.x += sway.vx * each;
      sway.z += sway.vz * each;
    }
  }
}

/** A place that is given as seen from the body, in the room. */
export function placeOf({ x, z, heading }: Readonly<Pick<Root, 'x' | 'z' | 'heading'>>, home: Readonly<Place>, target: Place): Place {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const { x: aside, z: ahead, turn } = home;
  target.x = x + cos * aside + sin * ahead;
  target.z = z - sin * aside + cos * ahead;
  target.turn = heading + turn;
  return target;
}

/** The posture of this moment stays, and gives way to the new one little by little. */
function keepRest({ rest, pitch, toes, lift }: Foot, newPitch: number, newToes: number, newLift: number): void {
  rest.pitch = pitch - newPitch;
  rest.toes = toes - newToes;
  rest.lift = lift - newLift;
}

function fade({ rest }: Foot, dt: number): void {
  const left = Math.exp(-dt / 0.06);
  rest.pitch *= left;
  rest.toes *= left;
  rest.lift *= left;
}

/** The value of a row of numbers that goes from 0 to 1. */
function along(row: Float32Array, part: number): number {
  const place = Math.min(1, Math.max(0, part)) * (row.length - 1);
  const from = Math.min(row.length - 2, Math.floor(place));
  return (row[from] as number) + ((row[from + 1] as number) - (row[from] as number)) * (place - from);
}

/** The value of a row of numbers, one per frame, at this part of a round. */
export function at(row: Float32Array, phase: number): number {
  const place = (((phase % 1) + 1) % 1) * row.length;
  const from = Math.floor(place) % row.length;
  const part = place - Math.floor(place);
  return (row[from] as number) * (1 - part) + (row[(from + 1) % row.length] as number) * part;
}
