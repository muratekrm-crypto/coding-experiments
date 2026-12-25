/**
 * Who stands where in front of No. 14, and whose turn it is. One car can be in the bay, one on the apron,
 * one at the wall, and the rest stand in the road; whatever drives in the yard before the door does that
 * alone, and everybody else waits at the edge of it. So nobody meets anybody, and nobody waits for ever.
 *
 * Pure rules, without a picture: `cars.ts` shows what comes of them.
 */
import { runFor } from '../../../sim/index.ts';
import type { CarId, Game } from '../../../sim/index.ts';
import { Driver } from './driver.ts';
import type { Going } from './driver.ts';
import { Tow } from './tow.ts';
import type { KeptTow } from './tow.ts';
import { APRON, ARCH, AXLE, HOLDS, poseAt, queued, wayIn, waysAside, waysOut, waysRound } from './way.ts';
import type { Pose, Way } from './way.ts';

/** Where a car stands. `way`: it is on one, or hangs on the hook. */
export type Spot = 'bay' | 'apron' | 'kerb' | 'wall' | 'road' | 'way';
export type Stand = Exclude<Spot, 'way'>;

/** Seconds whoever has come lets the engine run, so that you can hear what they have come for. */
export const LISTENS = 4;
/** Somebody has to be so far from the line of a car. */
const APART = 1.25;
/** And no farther than anybody can stand from its doors, where it goes dead straight: whoever has slapped its roof isn't in its way. */
const BESIDE = 1.06;
/** The shutter has to be up so far, in metres, before anybody drives in. */
const HIGH = 2;
/** Metres in front of the door where they wait for that. */
const BEFORE = 7.6;
/** From the middle of a car to the middle of the one behind it in the road. */
const QUEUE = 5;
/** Metres before the edge of the yard at which somebody looks whether it is free. */
const LOOKS = 9;
/** Seconds that a car which stands gives somebody to step aside, and when it says so. Nobody waits for ever. */
export const LETS = 4;
const TOOTS = 2.5;

/** On the way: from where to where, how far, and how. */
export interface Trip extends Going {
  to: Stand | 'gone';
  /** Which place in the road, 0 is the first. */
  nth: number;
  readonly from: Pose;
  leg: number;
}

export interface Kept {
  readonly cars: Readonly<Record<CarId, KeptCar>>;
  readonly yard: string | null;
  readonly tow: KeptTow | null;
}

/** What a save says about a car. */
export interface KeptCar {
  readonly spot: Spot;
  readonly pose: Pose;
  readonly waits: boolean;
  readonly goes: boolean;
  readonly pushed: boolean;
  readonly on: Trip | null;
}

/** One that has always stood there. */
export const inBay = (): KeptCar => ({ spot: 'bay', pose: poseAt('car.hook'), waits: false, goes: false, pushed: false, on: null });

export interface Rolling {
  readonly id: CarId;
  spot: Spot;
  pose: Pose;
  going: (Trip & { readonly ways: readonly Way[]; readonly driver: Driver }) | null;
  /** Metres its wheels have rolled, ahead less back, and where the front ones point. */
  rolled: number;
  steer: number;
  /** Metres its front axle is held up by the hook. */
  nose: number;
  /** Seconds since it has come to stand. */
  rests: number;
  /** For its turn in the bay, and to get away. */
  waits: boolean;
  goes: boolean;
  /** Doesn't drive by itself. */
  pushed: boolean;
}

export interface TrafficKit {
  game(): Game;
  /** Somebody's feet, for whoever drives to look out for. */
  feet(): { readonly x: number; readonly z: number; readonly y: number };
  /** Metres under the shutter. */
  gap(): number;
}

const MARK = { bay: 'car.hook', apron: 'car.apron', kerb: 'car.kerb', wall: 'car.parked' } as const;
const placeOf = (spot: Stand, nth = 0): Pose => (spot === 'road' ? queued(nth) : poseAt(MARK[spot]));

/** The ways of a trip. A save knows only from where to where. */
function waysFor({ to, from, nth }: Pick<Trip, 'to' | 'from' | 'nth'>): readonly Way[] {
  if (to === 'gone') return waysOut(from);
  if (to === 'wall') return waysAside(from);
  const along = from.turn > Math.PI / 4;
  if (along) return waysRound(from);
  const way = wayIn();
  // Whoever stood on the apron and makes room goes back as they have come.
  if (to === 'road' && from.x > HOLDS) return [way.back(way.where(({ z }) => z <= from.z), way.where(({ x }) => x >= queued(nth).x))];
  return [way];
}

export class Traffic {
  onStands: (id: CarId, spot: Stand) => void = () => {};
  onGone: (id: CarId) => void = () => {};
  /** Has waited for somebody who stands in the way, you or another one. */
  onWaits: (id: CarId) => void = () => {};
  /** Whether somebody else than you is still right before it. It doesn't set off then, for a while. */
  isBefore: (id: CarId) => boolean = () => false;
  /** With somebody's car on its hook, or nothing. */
  tow: Tow | null = null;
  readonly #kit: TrafficKit;
  readonly #all = new Map<CarId, Rolling>();
  /** Who drives before the door just now. */
  #yard: string | null = null;
  #waited = 0;
  /** Seconds that it has let somebody step aside. */
  #lets = 0;

  constructor(kit: TrafficKit) {
    this.#kit = kit;
  }

  get all(): readonly Rolling[] {
    return [...this.#all.values()];
  }

  get(id: CarId): Rolling | undefined {
    return this.#all.get(id);
  }

  #add(id: CarId): Rolling {
    const known = this.#all.get(id);
    if (known !== undefined) return known;
    const car: Rolling = {
      id, spot: 'way', pose: ARCH, going: null, rolled: 0, steer: 0, nose: 0, rests: LISTENS, waits: false, goes: false, pushed: false,
    };
    this.#all.set(id, car);
    return car;
  }

  // ---- What the day wants

  /** There is room under the arch for another one. */
  get open(): boolean {
    return this.all.every(({ pose }) => Math.hypot(pose.x - ARCH.x, pose.z - ARCH.z) > QUEUE + 1);
  }

  /** In by the arch, and as near as there is room. */
  arrive(id: CarId, by: Going['by']): Rolling {
    const car = this.#add(id);
    Object.assign(car, { waits: true, goes: false, pushed: by === 'hands' });
    const first = this.all.every((one) => one === car || !one.waits || one.spot === 'bay' || one.going?.to === 'bay');
    let nth = 1;
    while (this.#taken('road', nth)) nth++;
    this.#sets(car, first && !this.#taken('bay') ? 'bay' : first && !this.#taken('apron') ? 'apron' : 'road', nth, ARCH);
    return car;
  }

  /** On the hook of the truck, out of the side street. */
  bring(id: CarId, tow: Tow): Rolling {
    const car = this.#add(id);
    Object.assign(car, { waits: true, goes: false, pushed: true });
    this.tow = tow;
    tow.takes(car);
    return car;
  }

  /** Gets away as soon as there is room. */
  leave(id: CarId): void {
    const car = this.#all.get(id);
    if (car !== undefined) Object.assign(car, { goes: true, waits: false, pushed: false });
  }

  /** Stands there, as if it had always. */
  put(id: CarId, spot: Stand): Rolling {
    const car = this.#add(id);
    if (this.#yard === id) this.#yard = null;
    return Object.assign(car, { spot, going: null, pose: placeOf(spot), rests: LISTENS, nose: 0, steer: 0, waits: false, goes: false });
  }

  drop(id: CarId): void {
    this.#all.delete(id);
    if (this.#yard === id) this.#yard = null;
    if (this.tow?.car === id) this.tow = null;
  }

  // ---- Whose turn it is

  #taken(spot: Stand, nth = 0): boolean {
    return this.all.some((car) => (spot === 'road'
      ? (car.going?.to === 'road' ? car.going.nth === nth : car.spot === 'road' && Math.abs(car.pose.x - queued(nth).x) < 1)
      : (car.going === null ? car.spot : car.going.to) === spot));
  }

  /** Everybody who stands about and would like to come in, whoever is nearest first. */
  #line(): Rolling[] {
    const order: readonly Spot[] = ['apron', 'kerb', 'wall', 'road'];
    return this.all.filter(({ waits, spot }) => waits && order.includes(spot))
      .sort((a, b) => order.indexOf(a.spot) - order.indexOf(b.spot) || b.pose.x - a.pose.x);
  }

  /** The yard is free, and somebody gets it. */
  #next(): void {
    const at = (spot: Spot): Rolling | undefined => this.all.find((car) => car.spot === spot);
    const high = this.#kit.gap() >= HIGH;
    const line = this.#line();
    const [apron, kerb] = [at('apron'), at('kerb')];
    // What the truck brings goes over the apron, whether it goes in or to the wall.
    if (this.tow?.wants && !this.#taken('kerb') && !(this.#taken('bay') && this.#taken('wall'))) {
      if (apron !== undefined) this.#starts(apron, 'road');
      else this.#yard = 'tow';
      return;
    }
    // Whatever stands at the kerb stands in everybody's way.
    if (kerb !== undefined && !kerb.goes && !(kerb.waits && high && !this.#taken('bay')) && !this.#taken('wall')) return this.#starts(kerb, 'wall');
    // Out of the road one goes on by the side street, if nobody is in front and no truck comes out of it.
    const free = ({ spot, pose }: Rolling): boolean =>
      (spot === 'bay' ? high : spot !== 'road' || !(this.tow?.comes || this.all.some((other) => other.spot === 'road' && other.pose.x > pose.x)));
    const goes = this.all.filter((car) => car.goes && car.spot !== 'way' && free(car)).sort((a) => (a.spot === 'bay' ? 1 : -1))[0];
    if (goes !== undefined) return goes.spot === 'bay' && apron !== undefined ? this.#starts(apron, 'road') : this.#starts(goes, 'gone');
    const [first] = line;
    if (first !== undefined && high && !this.#taken('bay')) return this.#starts(first, 'bay');
    const road = line.find(({ spot }) => spot === 'road');
    if (road !== undefined && !this.#taken('apron') && !this.#taken('wall') && at('bay')?.goes !== true) this.#starts(road, 'apron');
  }

  #starts(car: Rolling, to: Trip['to']): void {
    this.#yard = car.id;
    this.#sets(car, to, 0, car.pose);
  }

  #sets(car: Rolling, to: Trip['to'], nth: number, from: Pose): void {
    const ways = waysFor({ to, from, nth });
    const along = ways.length === 1 && ways[0]!.gear === 1 && from.turn <= 0.1 && from !== ARCH;
    const at = along && to !== 'gone' ? ways[0]!.where((pose) => (from.turn < -1 ? pose.x >= from.x : pose.z <= from.z)) : 0;
    car.spot = 'way';
    car.going = { to, nth, from, leg: 0, by: car.pushed ? 'hands' : 'engine', at, speed: 0, ways, driver: new Driver(this.#kit.game(), car.id) };
    car.pose = ways[0]!.at(at);
  }

  // ---- Every frame

  step(dt: number): void {
    if (this.#yard === null) this.#next();
    if (this.tow !== null) this.#tows(dt, this.tow);
    for (const car of this.all) {
      if (car.going !== null) this.#rolls(car, dt);
      else if (car.spot !== 'way') {
        const before = car.rests;
        car.rests += dt;
        if (before < LISTENS && car.rests >= LISTENS) this.#kit.game().dispatch({ type: 'car.wish', car: car.id, by: 'owner', wish: 'stop' });
      }
    }
  }

  #tows(dt: number, tow: Tow): void {
    // Somebody is just going round its corner.
    if (tow.hidden && this.all.some(({ going, pose }) => going?.to === 'gone' && pose.turn < 0)) return;
    const { car } = tow;
    tow.step(dt, this.#yard === 'tow');
    if (tow.car === null && car !== null) {
      const down = this.#all.get(car)!;
      Object.assign(down, { spot: 'kerb', rests: LISTENS });
      this.onStands(car, 'kerb');
    }
    if (this.#yard === 'tow' && tow.past) this.#yard = null;
    if (tow.gone) this.tow = null;
  }

  #rolls(car: Rolling, dt: number): void {
    const going = car.going!;
    // Somebody has let the shutter down in front of their nose.
    if (going.to === 'bay' && this.#kit.gap() < HIGH && car.pose.z > BEFORE && !this.#taken('apron')) going.to = 'apron';
    const way = going.ways[going.leg]!;
    const last = going.leg === going.ways.length - 1;
    const end = !last ? Infinity
      : going.to === 'apron' ? way.where(({ z }) => z <= APRON)
      : going.to === 'road' && way.gear > 0 ? way.where(({ x }) => x >= queued(going.nth).x) : Infinity;
    const until = Math.min(end, this.#held(car, dt) ? going.at : this.#free(car, way));
    const before = going.at;
    const run = runFor(this.#kit.game().state.cars[car.id]!, this.#kit.game().content);
    let there = going.driver.step(dt, going, way, run, until);
    there ||= going.at >= end - 0.04 && going.speed < 0.06;
    if (going.driver.gives && going.by === 'engine') going.by = 'hands';
    const here = way.at(going.at);
    car.pose = here;
    car.rolled += (going.at - before) * way.gear;
    car.steer += (Math.atan(2 * AXLE * here.bend * way.gear) - car.steer) * Math.min(1, dt * 6);
    if (going.to === 'gone' && last && (here.turn > 0 ? here.x < HOLDS : here.x > 12) && this.#yard === car.id) this.#yard = null;
    if (!there) return;
    if (!last) {
      Object.assign(going, { leg: going.leg + 1, at: 0, speed: 0 });
      return;
    }
    car.going = null;
    if (this.#yard === car.id) this.#yard = null;
    if (going.to === 'gone') {
      this.onGone(car.id);
      return;
    }
    Object.assign(car, { spot: going.to, rests: 0 });
    if (going.to === 'bay') car.waits = false;
    // Nobody lets it run who has only made room for somebody.
    if (going.by === 'engine') going.driver.stops(going.to !== 'road');
    this.onStands(car.id, going.to);
  }

  /** Whoever stands sets off when there is nobody before him any more. Once it rolls they have to look after themselves. */
  #held({ id, going }: Rolling, dt: number): boolean {
    if (going!.speed > 0.02) this.#lets = 0;
    else if (this.#lets < LETS && this.isBefore(id)) {
      const before = this.#lets;
      this.#lets += dt;
      if (before < TOOTS && this.#lets >= TOOTS && going!.by === 'engine') this.onWaits(id);
      return true;
    }
    return false;
  }

  /** Metres along its way that are free: nobody drives over anybody, through a shutter or into another car. */
  #free(car: Rolling, way: Way): number {
    const { at, by, to } = car.going!;
    const { pose: { x: here, z: out, turn } } = car;
    let most = Infinity;
    if (way.gear > 0 && turn < -1.5 && to !== 'gone') {
      const edge = way.where(({ x }) => x >= HOLDS);
      if (this.#yard === null && to !== 'road' && at > edge - LOOKS) this.#yard = car.id;
      if (this.#yard !== car.id) most = edge;
    }
    // Along the street one stays behind whoever is in front.
    const ahead = -Math.sin(turn);
    if (way.gear > 0 && Math.abs(ahead) > 0.99) {
      for (const { pose, id } of this.#all.values()) {
        const far = (pose.x - here) * ahead;
        if (id !== car.id && far > 0 && Math.abs(pose.z - out) < 1.7 && Math.abs(pose.turn - turn) < 0.3) most = Math.min(most, at + Math.max(0, far - QUEUE));
      }
    }
    if (way.gear > 0 && to === 'bay' && this.#kit.gap() < HIGH && out > BEFORE - 0.1) most = Math.min(most, way.where(({ z }) => z <= BEFORE));
    const { x, z, y } = this.#kit.feet();
    // Whoever lies in the pit is driven over, and has a good view.
    if (y < -0.5) return most;
    for (let ahead = by === 'hands' ? 1.2 : 0; ahead < 7; ahead += 0.25) {
      const pose = way.at(at + ahead);
      const [dx, dz] = [x - pose.x, z - pose.z];
      const [across, along] = [dx * Math.cos(pose.turn) - dz * Math.sin(pose.turn), (dx * Math.sin(pose.turn) + dz * Math.cos(pose.turn)) * -way.gear];
      if (Math.abs(across) >= (Math.abs(Math.sin(pose.turn)) < 0.02 ? BESIDE : APART) || along <= 0 || along >= 2.4) continue;
      this.#waits(car);
      return Math.min(most, at + Math.max(0, ahead - 0.8));
    }
    return most;
  }

  /** Sooner or later whoever sits in it leans on the horn. */
  #waits(car: Rolling): void {
    if (car.going!.speed >= 0.05) this.#waited = 0;
    else if (++this.#waited > 150) {
      this.#waited = -360;
      this.onWaits(car.id);
    }
  }

  // ---- Saves

  get kept(): Kept {
    const cars = Object.fromEntries(this.all.map(({ id, spot, pose: { x, z, turn }, waits, goes, pushed, going }): [CarId, KeptCar] => {
      const on = going === null ? null : (({ to, nth, from, leg, by, at, speed }) => ({ to, nth, from, leg, by, at, speed }))(going);
      return [id, { spot, pose: { x, z, turn }, waits, goes, pushed, on }];
    }));
    return { cars, yard: this.#yard, tow: this.tow?.kept ?? null };
  }

  /** Everything as a save says. Who isn't in it isn't here. */
  set kept({ cars, yard, tow }: Kept) {
    this.#all.clear();
    this.#yard = yard;
    this.#waited = 0;
    for (const [id, { spot, pose, waits, goes, pushed, on }] of Object.entries(cars)) {
      if (this.#kit.game().state.cars[id] === undefined) continue;
      const car = Object.assign(this.#add(id), { spot, pose, waits, goes, pushed });
      if (on !== null) car.going = { ...on, ways: waysFor(on), driver: new Driver(this.#kit.game(), id) };
    }
    const hangs = tow?.car == null ? undefined : this.#all.get(tow.car);
    this.tow = tow === null ? null : Tow.from(this.#kit.game().content, tow, hangs ?? null);
  }
}
