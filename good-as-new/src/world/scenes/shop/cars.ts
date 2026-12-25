/**
 * All cars that are here: what one sees and hears of each. Who stands where and whose turn it is decides
 * `traffic.ts`. There is one owner for them and their running machines, and that is this. Everybody else asks:
 *
 *     cars.bay                                 // the one between the posts, or null: `view`, `run`, `signals`, `pose`
 *     cars.get('cream')?.view.open('fl', 1)
 *     cars.arrive('cream', 'wheels');          // by the arch, to the bay, or as near as there is room
 *     cars.leave('cream');                     // backwards, and by the arch
 *     cars.put('taxi', 'kerb');                // stands there, as if it had always
 *     cars.expect(['taxi', 'cream']);          // makes them ready, while nobody minds if it takes a second
 *     cars.onStands = (id, spot) => …; cars.onGone = (id) => …;
 */
import { Object3D, Quaternion, Vector3 } from 'three';
import { Machine } from '../../../audio/machine.ts';
import type { AudioGraph } from '../../../audio/graph.ts';
import { runFor, signals } from '../../../sim/index.ts';
import type { CarId, CarRun, Comes, GameEvent, Signals } from '../../../sim/index.ts';
import { loadCar } from '../../car/view.ts';
import type { Load } from '../../car/springs.ts';
import type { CarModels, CarView } from '../../car/view.ts';
import type { Models } from '../../render/model.ts';
import type { Regions } from '../../render/regions.ts';
import type { Stage } from '../../render/stage.ts';
import { carAt } from '../../shop/ground.ts';
import type { Ground } from '../../shop/ground.ts';
import { Tow } from './tow.ts';
import { Traffic } from './traffic.ts';
import type { Kept, Rolling, Spot, Stand, TrafficKit } from './traffic.ts';
import { Truck } from './truck.ts';
import { Views } from './views.ts';
import type { Wears } from './views.ts';
import { AXLE } from './way.ts';
import type { Pose } from './way.ts';

const WHEELS = ['fl', 'fr', 'rl', 'rr'] as const;
/** The tops of the cushions, in metres of the car. */
export type Seat = 'driver' | 'passenger' | 'rear_left' | 'rear_right';
const SEATS: Readonly<Record<Seat, readonly [number, number, number]>> = {
  driver: [-0.34, 0.5, 0.2], passenger: [0.34, 0.5, 0.2], rear_left: [-0.34, 0.46, 0.84], rear_right: [0.34, 0.46, 0.84],
};

/** What it keeps away from the floor. */
const DARKENS = { at: [0, 0.6, 0.05], half: [0.36, 0, 1.44], radius: 0.46, strength: 0.96 } as const;
/** Metres before the bend, and seconds from one tick of the relay to the next but one. */
const INDICATES = 5;
const BLINK = 0.74;
/** How much further the wheel turns than the wheels do, as a share of its way from lock to lock for each radian. */
const GEARED = 0.95;
/** The three places of the key, as shares of its way. */
const KEY = { off: 0, on: 54 / 95, start: 1 } as const;

/** How high the ground is where a wheel stands: the apron falls to the drain, and the road rises in its middle. */
export function groundAt(z: number): number {
  if (z < 5.3) return 0;
  const drain = Math.exp(-(((z - 8.8) / 0.24) ** 2)) * 0.034;
  return z < 8.8 ? -0.023 * ((z - 5.3) / 3.5) - drain : -0.023 + 0.043 * Math.min(1, (z - 8.8) / 2.4) - drain;
}

export class Car {
  readonly view: CarView;
  readonly voice: Machine;
  /** Where it is, and where to. */
  readonly rolls: Rolling;
  /** What the rules gave off in the last frame. */
  signals: Signals;
  /** Takes it out of the part of the world it stands in. One that rolls is in none, and always drawn. */
  goesOut: (() => void) | null = null;
  /** Takes away the dark beneath it. */
  lightens: (() => void) | null = null;
  /** Where people sit in it, looking ahead. The seats sway with the car. */
  readonly seats: Readonly<Record<Seat, Object3D>>;
  readonly #sprung: Object3D;
  readonly #wheels: readonly { readonly node: Object3D; readonly rest: Quaternion }[];
  readonly #loads = new Set<string>();
  #turned = { rolled: 0, steer: 0 };
  #blinks = 0;

  constructor(rolls: Rolling, view: CarView, voice: Machine, now: Signals) {
    this.rolls = rolls;
    this.view = view;
    this.voice = voice;
    this.signals = now;
    this.#sprung = view.root.getObjectByName('sprung')!;
    this.seats = Object.fromEntries(Object.entries(SEATS).map(([name, at]) => {
      const seat = new Object3D();
      seat.name = `sit:${name}`;
      seat.position.set(...at);
      this.#sprung.add(seat);
      return [name, seat];
    })) as Record<Seat, Object3D>;
    this.#wheels = WHEELS.map((name) => {
      const node = view.part(`wheel_${name}`)!;
      return { node, rest: node.quaternion.clone() };
    });
  }

  get id(): CarId {
    return this.rolls.id;
  }

  get spot(): Spot {
    return this.rolls.spot;
  }

  get pose(): Pose {
    return this.rolls.pose;
  }

  /** The way its nose looks. */
  ahead(out = new Vector3()): Vector3 {
    return out.set(-Math.sin(this.pose.turn), 0, -Math.cos(this.pose.turn));
  }

  /** Stands on its wheels, wherever they are, or hangs on the hook with two of them. */
  place(): void {
    const { pose: { x, z, turn }, nose } = this.rolls;
    const reach = Math.cos(turn) * AXLE;
    const [front, rear] = [groundAt(z - reach) + nose, groundAt(z + reach)];
    const { root } = this.view;
    root.position.set(x, (front + rear) / 2, z);
    root.rotation.set((front - rear) / (2 * AXLE), turn, 0, 'YXZ');
  }

  /** Somebody gets in, or leans on it; null lets go. Whoever drives home in it needn't. */
  load(who: string, load: Load | null): void {
    this.#loads.add(who);
    this.view.load(who, load);
  }

  /** What whoever sits in it does there: a foot on the brake, the key, music, and which way they will turn, if they remember to say. */
  drives({ brake, key }: CarRun['live']['controls'], dt: number): void {
    const { going, pushed, steer } = this.rolls;
    const way = going?.ways[going.leg];
    this.view.light('brake', brake > 0.02 ? 1 : 0);
    this.view.light('radio', key === 'off' ? 0 : 1);
    this.view.move('key', KEY[key]);
    this.view.move('steering', 0.5 - steer * GEARED);
    const bend = way === undefined || pushed || way.gear < 0 ? 0 : way.at(going!.at + INDICATES).bend;
    const side = Math.abs(bend) < 0.02 ? 0 : Math.sign(bend);
    this.#blinks = side === 0 ? 0 : (this.#blinks + dt) % BLINK;
    const on = side !== 0 && this.#blinks < BLINK / 2 ? 1 : 0;
    this.view.light('turn_l', side > 0 ? on : 0);
    this.view.light('turn_r', side < 0 ? on : 0);
  }

  /** Out of the way, so that somebody else can have its body. */
  goes(): void {
    this.voice.stop();
    this.goesOut?.();
    this.lightens?.();
    for (const who of this.#loads) this.view.load(who, null);
    for (const { node, rest } of this.#wheels) node.quaternion.copy(rest);
  }

  /** After the view has been brought up to date: what only somebody knows who has seen it roll. */
  sways(radius: number): void {
    const { ride } = this.signals;
    const { steer, rolled } = this.rolls;
    this.#sprung.rotation.x -= ride.pitch;
    this.#sprung.position.y += (ride.lift.front + ride.lift.rear) / 2;
    // As long as it stands, its wheels belong to whoever works on them.
    if (rolled !== this.#turned.rolled || steer !== this.#turned.steer) {
      this.#turned = { rolled, steer };
      this.#wheels.forEach(({ node, rest }, i) => {
        node.quaternion.setFromAxisAngle(ACROSS, -rolled / radius).multiply(rest);
        if (i < 2) node.quaternion.premultiply(q.setFromAxisAngle(UP, steer));
      });
    }
    this.view.root.updateMatrixWorld(true);
  }
}

const q = new Quaternion();
const [UP, ACROSS] = [new Vector3(0, 1, 0), new Vector3(1, 0, 0)];

export interface CarsKit extends TrafficKit {
  readonly stage: Stage;
  readonly models: Models;
  readonly sound: AudioGraph;
  readonly ground: Ground;
  readonly regions: Regions;
}

/** What a save says about all of them, and which of their doors stand open. */
export interface KeptCars extends Kept {
  readonly doors: Readonly<Record<CarId, readonly string[]>>;
}
export const NOBODY: KeptCars = { cars: {}, yard: null, tow: null, doors: {} };

export class Cars {
  onStands: (id: CarId, spot: Stand) => void = () => {};
  onGone: (id: CarId) => void = () => {};
  /** Has waited for somebody who stands in the way. */
  onWaits: (id: CarId) => void = () => {};
  /** Whether somebody else than you is still right before it, when it is about to set off. */
  isBefore: (id: CarId) => boolean = () => false;
  readonly #kit: CarsKit;
  readonly #traffic: Traffic;
  readonly #here = new Map<CarId, Car>();
  /** On their way home: for a moment they go on living, until whoever drives has switched off. */
  readonly #home = new Map<CarId, number>();
  #views: Views | null = null;
  #models: CarModels | null = null;
  #truck: Truck | null = null;

  constructor(kit: CarsKit) {
    this.#kit = kit;
    this.#traffic = new Traffic(kit);
    this.#traffic.onStands = (id, spot) => this.onStands(id, spot);
    this.#traffic.onWaits = (id) => this.onWaits(id);
    this.#traffic.isBefore = (id) => this.isBefore(id);
    this.#traffic.onGone = (id) => {
      this.take(id);
      this.onGone(id);
    };
  }

  async load(): Promise<void> {
    const { stage, models, game } = this.#kit;
    const [car, press] = await Promise.all([loadCar(models, 'keklik'), models.load('plates')]);
    this.#models = car;
    this.#views = new Views(stage, game().content.cars.keklik!, this.#models, press);
  }

  /** The tow truck. Until it is there, what it would bring is pushed. */
  async loadTruck(): Promise<void> {
    this.#truck = await Truck.load(this.#kit);
  }

  /** What all of them are made of. */
  get models(): CarModels {
    return this.#models!;
  }

  get all(): readonly Car[] {
    return [...this.#here.values()];
  }

  get(id: CarId): Car | null {
    return this.#here.get(id) ?? null;
  }

  get tow(): Tow | null {
    return this.#traffic.tow;
  }

  get bay(): Car | null {
    return this.all.find(({ spot }) => spot === 'bay') ?? null;
  }

  run(id: CarId): CarRun {
    const game = this.#kit.game();
    return runFor(game.state.cars[id]!, game.content);
  }

  // ---- Coming and going

  /** Makes what one will see of whoever comes that day, in their order. For when nobody minds if it takes a second. */
  expect(ids: readonly CarId[]): void {
    this.#views!.expect(ids.map((id) => this.#wears(id)));
  }

  /** Whether it already looks like itself. If not, one asks again in the next frame: that is what gets it there. */
  ready(id: CarId): boolean {
    return this.#views!.ready(this.#wears(id), this.run(id));
  }

  /** Somebody else has just come in by the arch, and there is no room under it yet. */
  get open(): boolean {
    return this.#traffic.open && this.#traffic.tow === null;
  }

  /** By the arch and as near as there is room, or out of the side street on the hook. */
  arrive(id: CarId, how: Comes): void {
    this.#wakes(id);
    const tows = how === 'towed' && this.#truck !== null;
    this.#shows(tows ? this.#traffic.bring(id, new Tow(this.#kit.game().content)) : this.#traffic.arrive(id, how === 'wheels' ? 'engine' : 'hands'));
  }

  /** Backwards, and out by the arch, as soon as nobody is in the way. */
  leave(id: CarId): void {
    const view = this.get(id)?.view;
    for (const door of view?.doors ?? []) view!.open(door, 0);
    this.#traffic.leave(id);
  }

  put(id: CarId, spot: Stand): Car {
    this.#wakes(id);
    return this.#shows(this.#traffic.put(id, spot));
  }

  /** It isn't here any more, and whoever drives it switches off somewhere else. */
  take(id: CarId): void {
    if (!this.#here.has(id)) return;
    this.#traffic.drop(id);
    this.#clear(id);
    if (this.#kit.game().state.cars[id] === undefined) return;
    this.#home.set(id, 1);
    this.#kit.game().dispatch({ type: 'car.wish', car: id, by: 'owner', wish: 'stop' });
  }

  /** Nothing is left of it. What it looked like is there for the next one. */
  #clear(id: CarId): void {
    const car = this.#here.get(id)!;
    this.#here.delete(id);
    car.goes();
    this.#views!.back(car.view);
    this.#kit.ground.gate(`car ${id}`, null);
  }

  #wears(id: CarId): Wears {
    return this.#kit.game().content.town?.cars[id]?.wears ?? [];
  }

  #wakes(id: CarId): void {
    this.#home.delete(id);
    this.#kit.game().dispatch({ type: 'car.wake', car: id, awake: true });
  }

  /** What one sees and hears of something that is here. */
  #shows(rolls: Rolling): Car {
    const { id } = rolls;
    const known = this.#here.get(id);
    if (known !== undefined) {
      this.#moves(known);
      return known;
    }
    const view = this.#views!.take(this.#wears(id));
    const run = this.run(id);
    const car = new Car(rolls, view, new Machine(this.#kit.sound, run, { character: 'saloon' }), signals(run));
    view.sync(run.car);
    this.#views!.plate(view, run.car.plate);
    this.#here.set(id, car);
    car.lightens = this.#kit.stage.shades.add({ object: view.root, ...DARKENS });
    this.#moves(car);
    return car;
  }

  /** The things that have to know where it is now. */
  #moves(car: Car): void {
    const { spot, pose: { x, z, turn }, id } = car;
    car.place();
    car.voice.stand([x, 0, z], turn);
    this.#kit.ground.gate(`car ${id}`, carAt(x, z, turn));
    car.goesOut?.();
    car.goesOut = spot === 'way' ? null : this.#kit.regions.put(spot === 'bay' ? 'shop' : 'street', car.view.root);
  }

  // ---- Every frame

  /** Whoever drives works the pedals. Before the game ticks. */
  step(dt: number): void {
    for (const [id, left] of this.#home) {
      if (left > 0) this.#home.set(id, left - dt);
      else {
        this.#home.delete(id);
        if (this.#kit.game().state.cars[id] !== undefined) this.#kit.game().dispatch({ type: 'car.wake', car: id, awake: false });
      }
    }
    const before = this.all.map(({ rolls: { spot, pose } }) => ({ spot, pose }));
    this.#traffic.step(dt);
    this.all.forEach((car, i) => {
      if (car.spot !== before[i]?.spot || car.pose !== before[i]?.pose) this.#moves(car);
    });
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
      car.drives(run.car.live.controls, dt);
      car.view.update(run.car, car.signals, dt);
      car.sways(run.spec.road.wheel);
      car.voice.hear(car.signals, ear, { hood: car.view.isOpen('bonnet') > 0.5 ? 0 : 1 });
    }
    this.#truck?.show(dt, ear, this.#traffic.tow);
    this.#views!.show();
  }

  // ---- Saves

  get kept(): KeptCars {
    const doors = this.all.map(({ id, view }) => [id, view.doors.filter((door) => view.isOpen(door) > 0.5)]);
    return { ...this.#traffic.kept, doors: Object.fromEntries(doors) };
  }

  /** Everything as a save says. What it doesn't know isn't here. */
  set kept(kept: KeptCars) {
    for (const { id } of this.all) this.#clear(id);
    this.#home.clear();
    const { cars } = this.#kit.game().state;
    for (const [id, { live }] of Object.entries(cars)) if (live.awake && kept.cars[id] === undefined) this.#kit.game().dispatch({ type: 'car.wake', car: id, awake: false });
    this.#traffic.kept = kept;
    for (const rolls of this.#traffic.all) {
      this.#wakes(rolls.id);
      const { view } = this.#shows(rolls);
      for (const door of view.doors) view.open(door, kept.doors[rolls.id]?.includes(door) ? 1 : 0, true);
    }
  }

  stop(): void {
    for (const { voice } of this.all) voice.stop();
    this.#truck?.stop();
  }
}
