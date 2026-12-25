/**
 * All cars that are here: what one sees and hears of each, where it stands, and how it comes and goes.
 * There is one owner for them and their running machines, and that is this. Everybody else asks:
 *
 *     cars.bay                                 // the one between the posts, or null: `view`, `run`, `signals`, `pose`
 *     cars.get('cream')?.view.open('fl', 1)
 *     cars.arrive('cream', 'engine');          // by the arch, to the bay, or to the apron if somebody is in there
 *     cars.leave('cream');                     // backwards, and by the arch
 *     cars.put('taxi', 'kerb');                // stands there, as if it had always
 *     cars.onStands = (id, spot) => …; cars.onGone = (id) => …;
 */
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { Machine } from '../../../audio/machine.ts';
import type { AudioGraph } from '../../../audio/graph.ts';
import { runFor, signals } from '../../../sim/index.ts';
import type { CarId, CarRun, Game, GameEvent, Signals } from '../../../sim/index.ts';
import { CarView, loadCar } from '../../car/view.ts';
import type { CarModels } from '../../car/view.ts';
import type { Models, Mould } from '../../render/model.ts';
import type { Regions } from '../../render/regions.ts';
import type { Stage } from '../../render/stage.ts';
import { carAt } from '../../shop/ground.ts';
import type { Ground } from '../../shop/ground.ts';
import { Driver } from './driver.ts';
import type { Going } from './driver.ts';
import { Plates } from './plates.ts';
import { AXLE, poseAt, wayIn, waysOut } from './way.ts';
import type { Pose, Way } from './way.ts';

/** Where a car stands. `way`: it is on one. */
export type Spot = 'bay' | 'apron' | 'kerb' | 'wall' | 'way';
const MARK = { bay: 'car.hook', apron: 'car.apron', kerb: 'car.kerb', wall: 'car.parked' } as const;

const WHEELS = ['fl', 'fr', 'rl', 'rr'] as const;
/** Seconds whoever has come lets the engine run, so that you can hear what they have come for. */
const LISTENS = 4;
/** Somebody has to be so far from the line of a car. */
const APART = 1.25;
/** The shutter has to be up so far, in metres, before anybody drives in. */
const HIGH = 2;
/** Metres in front of the door where they wait for that. */
const BEFORE = 7.6;

/** On the way: from where to where, how far, and how. */
interface Trip extends Going {
  readonly to: 'bay' | 'apron' | 'gone';
  readonly from: Pose;
  leg: number;
}

/** What a save says about a car. */
export interface KeptCar {
  readonly spot: Spot;
  readonly on?: Trip;
}

/** How high the ground is where a wheel stands: the apron falls to the drain, and the road rises in its middle. */
export function groundAt(z: number): number {
  if (z < 5.3) return 0;
  const drain = Math.exp(-(((z - 8.8) / 0.24) ** 2)) * 0.034;
  return z < 8.8 ? -0.023 * ((z - 5.3) / 3.5) - drain : -0.023 + 0.043 * Math.min(1, (z - 8.8) / 2.4) - drain;
}

export class Car {
  readonly id: CarId;
  readonly view: CarView;
  readonly voice: Machine;
  spot: Spot = 'bay';
  pose: Pose = poseAt('car.hook');
  /** What the rules gave off in the last frame. */
  signals: Signals;
  /** Metres its wheels have rolled, ahead less back, and where the front ones point. */
  rolled = 0;
  steer = 0;
  /** Seconds since it has come to stand. */
  rests = 0;
  /** Takes it out of the part of the world it stands in. One that rolls is in none, and always drawn. */
  goesOut: () => void = () => {};
  going: (Trip & { readonly ways: readonly Way[]; readonly driver: Driver }) | null = null;
  readonly #sprung: Object3D | undefined;
  readonly #wheels: readonly (Object3D | null)[];

  constructor(id: CarId, view: CarView, voice: Machine, now: Signals) {
    this.id = id;
    this.view = view;
    this.voice = voice;
    this.signals = now;
    this.#sprung = view.root.getObjectByName('sprung');
    this.#wheels = WHEELS.map((name) => view.part(`wheel_${name}`));
  }

  /** The way its nose looks. */
  ahead(out = new Vector3()): Vector3 {
    return out.set(-Math.sin(this.pose.turn), 0, -Math.cos(this.pose.turn));
  }

  /** Stands on its wheels, wherever they are. */
  place(): void {
    const { x, z, turn } = this.pose;
    const reach = Math.cos(turn) * AXLE;
    const [front, rear] = [groundAt(z - reach), groundAt(z + reach)];
    const { root } = this.view;
    root.position.set(x, (front + rear) / 2, z);
    root.rotation.set((front - rear) / (2 * AXLE), turn, 0, 'YXZ');
  }

  /** After the view has been brought up to date: what only somebody knows who has seen it roll. */
  rolls(radius: number): void {
    const { ride } = this.signals;
    if (this.#sprung !== undefined) {
      this.#sprung.rotation.x -= ride.pitch;
      this.#sprung.position.y += (ride.lift.front + ride.lift.rear) / 2;
    }
    this.#wheels.forEach((wheel, i) => {
      if (wheel === null) return;
      if (i < 2) wheel.quaternion.premultiply(q.setFromAxisAngle(UP, this.steer));
      wheel.quaternion.multiply(q.setFromAxisAngle(ACROSS, -this.rolled / radius));
    });
    this.view.root.updateMatrixWorld(true);
  }
}

const q = new Quaternion();
const [UP, ACROSS] = [new Vector3(0, 1, 0), new Vector3(1, 0, 0)];

export interface CarsKit {
  readonly stage: Stage;
  readonly models: Models;
  readonly sound: AudioGraph;
  readonly ground: Ground;
  readonly regions: Regions;
  game(): Game;
  /** Somebody's feet, for whoever drives to look out for. */
  feet(): { readonly x: number; readonly z: number; readonly y: number };
  /** Metres under the shutter. */
  gap(): number;
}

export class Cars {
  onStands: (id: CarId, spot: Spot) => void = () => {};
  onGone: (id: CarId) => void = () => {};
  /** Has waited for somebody who stands in the way. */
  onWaits: (id: CarId) => void = () => {};
  readonly #kit: CarsKit;
  readonly #here = new Map<CarId, Car>();
  /** Made ahead of time, by what they wear. */
  readonly #spare = new Map<string, CarView[]>();
  readonly #plates = new WeakMap<CarView, Plates>();
  /** On their way home: for a moment they go on living, until whoever drives has switched off. */
  readonly #home = new Map<CarId, number>();
  #packs: CarModels | null = null;
  #press: Mould | null = null;
  #waited = 0;

  constructor(kit: CarsKit) {
    this.#kit = kit;
  }

  async load(): Promise<void> {
    [this.#packs, this.#press] = await Promise.all([loadCar(this.#kit.models, 'keklik'), this.#kit.models.load('plates')]);
  }

  get all(): readonly Car[] {
    return [...this.#here.values()];
  }

  get(id: CarId): Car | null {
    return this.#here.get(id) ?? null;
  }

  get bay(): Car | null {
    return this.all.find(({ spot }) => spot === 'bay') ?? null;
  }

  run(id: CarId): CarRun {
    const game = this.#kit.game();
    return runFor(game.state.cars[id]!, game.content);
  }

  // ---- Coming and going

  /** Makes what one will see of a car, long before it comes: it takes longer than a blink. */
  expect(id: CarId): void {
    if (this.#here.has(id)) return;
    const wears = this.#wears(id);
    const spare = this.#spare.get(wears.join()) ?? [];
    if (spare.length === 0) this.#spare.set(wears.join(), [this.#make(wears)]);
  }

  arrive(id: CarId, by: Going['by']): void {
    const car = this.#bring(id);
    const to = this.bay === null && !this.all.some(({ going }) => going?.to === 'bay') ? 'bay' : 'apron';
    this.#sets(car, { to, from: poseAt('car.hook'), leg: 0, by, at: by === 'hands' ? wayIn().where(({ x }) => x > -7.5) : 0, speed: 0 });
  }

  /** From the apron into the bay, now that it is free. */
  enter(id: CarId): void {
    const car = this.#here.get(id)!;
    this.#sets(car, { to: 'bay', from: car.pose, leg: 0, by: 'engine', at: wayIn().where(({ z }) => z <= car.pose.z), speed: 0 });
  }

  leave(id: CarId): void {
    const car = this.#here.get(id)!;
    this.#sets(car, { to: 'gone', from: car.pose, leg: 0, by: 'engine', at: 0, speed: 0 });
  }

  put(id: CarId, spot: Exclude<Spot, 'way'>): Car {
    const car = this.#bring(id);
    Object.assign(car, { going: null, pose: poseAt(MARK[spot]), rests: LISTENS });
    this.#moves(car);
    this.#parks(car, spot);
    return car;
  }

  /** It isn't here any more, and whoever drives it switches off somewhere else. */
  take(id: CarId): void {
    if (!this.#here.has(id)) return;
    this.#clear(id);
    if (this.#kit.game().state.cars[id] === undefined) return;
    this.#home.set(id, 1);
    this.#kit.game().dispatch({ type: 'car.wish', car: id, by: 'owner', wish: 'stop' });
  }

  /** Nothing is left of it. What it looked like is kept for the next one. */
  #clear(id: CarId): void {
    const car = this.#here.get(id)!;
    this.#here.delete(id);
    car.voice.stop();
    car.goesOut();
    car.view.root.visible = false;
    const wears = this.#wears(id).join();
    this.#spare.set(wears, [...(this.#spare.get(wears) ?? []), car.view]);
    this.#kit.ground.gate(`car ${id}`, null);
  }

  #wears(id: CarId): readonly string[] {
    return this.#kit.game().content.town?.cars[id]?.wears ?? [];
  }

  #make(wears: readonly string[]): CarView {
    const view = new CarView(this.#kit.stage, this.#kit.game().content.cars.keklik!, this.#packs!, { wears });
    view.root.visible = false;
    this.#plates.set(view, new Plates(this.#kit.stage, this.#press!, view));
    return view;
  }

  #bring(id: CarId): Car {
    const known = this.#here.get(id);
    if (known !== undefined) return known;
    const wears = this.#wears(id);
    const view = this.#spare.get(wears.join())?.pop() ?? this.#make(wears);
    const run = this.run(id);
    const car = new Car(id, view, new Machine(this.#kit.sound, run, { character: 'saloon' }), signals(run));
    view.root.visible = true;
    view.sync(run.car);
    this.#plates.get(view)!.words = run.car.plate;
    this.#here.set(id, car);
    this.#home.delete(id);
    this.#kit.game().dispatch({ type: 'car.wake', car: id, awake: true });
    return car;
  }

  #sets(car: Car, trip: Trip): void {
    const ways = trip.to === 'gone' ? waysOut(trip.from) : [wayIn()];
    car.goesOut();
    car.spot = 'way';
    car.going = { ...trip, ways, driver: new Driver(this.#kit.game(), car.id) };
    car.pose = ways[trip.leg]!.at(trip.at);
    this.#moves(car);
  }

  #parks(car: Car, spot: Exclude<Spot, 'way'>): void {
    car.goesOut();
    car.spot = spot;
    car.goesOut = this.#kit.regions.put(spot === 'bay' ? 'shop' : 'street', car.view.root);
  }

  #moves(car: Car): void {
    const { x, z, turn } = car.pose;
    car.place();
    car.voice.stand([x, 0, z], turn);
    this.#kit.ground.gate(`car ${car.id}`, carAt(x, z, turn));
  }

  // ---- Every frame

  step(dt: number): void {
    for (const [id, left] of this.#home) {
      if (left > 0) this.#home.set(id, left - dt);
      else {
        this.#home.delete(id);
        if (this.#kit.game().state.cars[id] !== undefined) this.#kit.game().dispatch({ type: 'car.wake', car: id, awake: false });
      }
    }
    for (const car of this.all) {
      if (car.going !== null) this.#rolls(car, dt);
      else {
        const before = car.rests;
        car.rests += dt;
        if (before < LISTENS && car.rests >= LISTENS) this.#kit.game().dispatch({ type: 'car.wish', car: car.id, by: 'owner', wish: 'stop' });
      }
    }
  }

  #rolls(car: Car, dt: number): void {
    const going = car.going!;
    const way = going.ways[going.leg]!;
    const end = going.to === 'apron' ? way.where(({ z }) => z <= poseAt('car.apron').z) : Infinity;
    const until = Math.min(end, this.#free(car, way));
    const before = going.at;
    const run = this.run(car.id);
    let there = going.driver.step(dt, going, way, run, until);
    there ||= going.at >= end - 0.04 && going.speed < 0.06;
    if (going.driver.gives && going.by === 'engine') going.by = 'hands';
    const here = way.at(going.at);
    car.pose = here;
    car.rolled += (going.at - before) * way.gear;
    car.steer += (Math.atan(2 * AXLE * here.bend * way.gear) - car.steer) * Math.min(1, dt * 6);
    this.#waited = until < end && going.speed < 0.05 ? this.#waited + dt : 0;
    if (this.#waited > 2.5) {
      this.#waited = -6;
      this.onWaits(car.id);
    }
    this.#moves(car);
    if (!there) return;
    if (going.leg < going.ways.length - 1) {
      Object.assign(going, { leg: going.leg + 1, at: 0, speed: 0 });
      return;
    }
    car.going = null;
    if (going.to === 'gone') {
      this.take(car.id);
      this.onGone(car.id);
      return;
    }
    this.#parks(car, going.to);
    car.rests = 0;
    going.driver.stops(true);
    this.onStands(car.id, going.to);
  }

  /** Metres along its way that are free: nobody drives over anybody, through a shutter or into another car. */
  #free(car: Car, way: Way): number {
    const { at, by } = car.going!;
    const { x, z, y } = this.#kit.feet();
    if (way.gear > 0 && this.#kit.gap() < HIGH && z > 0 && car.pose.z > BEFORE - 0.1 && car.going!.to === 'bay') {
      return way.where((pose) => pose.z <= BEFORE);
    }
    // Whoever lies in the pit is driven over, and has a good view.
    if (y < -0.5) return Infinity;
    for (let ahead = by === 'hands' ? 1.2 : 0; ahead < 7; ahead += 0.25) {
      const pose = way.at(at + ahead);
      const [dx, dz] = [x - pose.x, z - pose.z];
      const [across, along] = [dx * Math.cos(pose.turn) - dz * Math.sin(pose.turn), (dx * Math.sin(pose.turn) + dz * Math.cos(pose.turn)) * -way.gear];
      if (Math.abs(across) < APART && along > 0 && along < 2.4) return at + Math.max(0, ahead - 0.8);
    }
    return Infinity;
  }

  /** Brings every one of them up to date with the rules. After the game has ticked. */
  show(dt: number, ear: readonly [number, number, number], events: readonly GameEvent[]): void {
    for (const car of this.all) {
      const run = this.run(car.id);
      for (const event of events) if ('car' in event && event.car === car.id) car.view.react(event);
      car.signals = signals(run);
      const { camera } = this.#kit.stage;
      const far = camera.position.distanceTo(car.view.root.position);
      car.view.detail = far > (car.view.detail === 'far' ? 11 : 12.5) ? 'far' : 'near';
      car.place();
      car.view.update(run.car, car.signals, dt);
      car.rolls(run.spec.road.wheel);
      car.voice.hear(car.signals, ear, { hood: car.view.isOpen('bonnet') > 0.5 ? 0 : 1 });
    }
  }

  // ---- Saves

  kept(): Record<CarId, KeptCar> {
    return Object.fromEntries(this.all.map(({ id, spot, going }) => {
      if (going === null) return [id, { spot }];
      const { to, from, leg, by, at, speed } = going;
      return [id, { spot, on: { to, from, leg, by, at, speed } }];
    }));
  }

  /** Everything as a save says. What it doesn't know isn't here. */
  stand(kept: Readonly<Record<CarId, KeptCar>>): void {
    for (const { id } of this.all) this.#clear(id);
    this.#home.clear();
    const { cars } = this.#kit.game().state;
    for (const [id, { live }] of Object.entries(cars)) if (live.awake && kept[id] === undefined) this.#kit.game().dispatch({ type: 'car.wake', car: id, awake: false });
    for (const [id, { spot, on }] of Object.entries(kept)) {
      if (cars[id] === undefined) continue;
      if (on === undefined) this.put(id, spot === 'way' ? 'bay' : spot);
      else this.#sets(this.#bring(id), on);
    }
  }

  stop(): void {
    for (const { voice } of this.all) voice.stop();
  }
}
