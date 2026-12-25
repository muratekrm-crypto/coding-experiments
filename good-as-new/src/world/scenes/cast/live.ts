/** No. 14 as people see it who walk about in it: what stands where, whose car that is, and what their hands do to it. */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { SPOTS } from '../../../content/story/places.ts';
import type { CarId, PersonId } from '../../../sim/index.ts';
import { ROLLS } from '../../people/clips/actor.ts';
import { KEKLIK, WALLS, placesOf } from '../../people/clips/places.ts';
import { ahead, yawOf } from '../../people/puppet-moves.ts';
import type { Seat } from '../../people/puppet-moves.ts';
import { Ways, carSolid, doorSolid } from '../../people/walk.ts';
import { solidsOf } from '../../shop/ground.ts';
import { STREET_PACK } from '../../shop/outside.ts';
import type { Shop } from '../shop.ts';
import type { Car } from '../shop/cars.ts';
import { poseAt } from '../shop/way.ts';
import { PLACES } from './reach.ts';
import type { Room, Wheels } from './room.ts';
import { Lanes, crossed } from './lanes.ts';
import type { Lane } from './lanes.ts';

/** The nodes on which one sits, and how high the wood is. */
const SEATS: Readonly<Record<string, string>> = { stool: 'sit:sabri', chair: 'sit:guest', tyres: 'sit:tyres', desk: 'sit:desk' };
const DEG = 180 / Math.PI;
/** The door beside the wheel. */
const DRIVER = 'fl';
/** A door swings this far round before nobody gets past it. */
const AJAR = 0.5;
/** What one sees of the street from in here. */
const GATE = { left: -2.1, right: 1.7, z: 5 } as const;
const FAR = 24;

export class LiveRoom implements Room {
  readonly ways: Ways;
  readonly you = new Vector3();
  readonly ahead = new Vector3(0, 0, -1);
  readonly stride = new Vector3();
  /** Whose faces are known here: somebody can be looked at by name. */
  faces: (who: string) => Vector3 | null = () => null;
  /** Who sits in his car. */
  rides: (who: PersonId) => boolean = () => false;
  /** What somebody has done that is more than a sound. */
  told: (who: PersonId, what: string, much: number) => void = () => {};
  readonly #shop: Shop;
  readonly #seats = new Map<string, Seat>();
  readonly #ways = new Lanes();
  #lanes: readonly Lane[] = [];
  /** One is on its way into the bay. */
  #comes = false;
  /** Where every car stood when ways were last asked about it. */
  readonly #blocks = new Map<string, string>();
  readonly #before = new Vector3();
  #still = 0;

  static async open(shop: Shop): Promise<LiveRoom> {
    const street = await shop.models.load(STREET_PACK);
    const { building, things, small } = shop.room;
    return new LiveRoom(shop, [...[building, things, small].map(({ mould }) => mould), street].flatMap(solidsOf));
  }

  private constructor(shop: Shop, solids: ReturnType<typeof solidsOf>) {
    this.#shop = shop;
    this.ways = new Ways({ solids: [...WALLS, ...solids], ground: [] });
    this.ways.meets('you', () => (shop.player.rig.walker.feet < -0.3 ? null : this.you), () => this.#still > 0.25);
    const { small } = shop.room;
    const [at, turn, size] = [new Vector3(), new Quaternion(), new Vector3()];
    for (const [name, node] of Object.entries(SEATS)) {
      const { matrixWorld } = small.find(node) as Object3D;
      matrixWorld.decompose(at, turn, size);
      this.#seats.set(name, { at: at.clone(), yaw: yawOf(new Vector3(0, 0, -1).applyQuaternion(turn)) });
    }
  }

  /** Once per frame, before anybody moves. */
  step(dt: number): void {
    const { player: { rig }, cars } = this.#shop;
    this.you.copy(rig.eye);
    this.ahead.copy(ahead(rig.look.yaw * DEG));
    this.stride.set(rig.walker.wants.x, 0, rig.walker.wants.z);
    this.#still = this.#before.distanceTo(this.you) > 0.25 * dt ? 0 : this.#still + dt;
    this.#before.copy(this.you);
    const here = new Set<string>();
    for (const car of cars.all) {
      const { x, z, turn } = car.pose;
      const open = car.view.isOpen(DRIVER) > AJAR;
      const where = `${Math.round(x * 3)} ${Math.round(z * 3)} ${Math.round(turn * 8)} ${open}`;
      here.add(car.id);
      if (this.#blocks.get(car.id) === where) continue;
      this.#blocks.set(car.id, where);
      this.ways.block(`car ${car.id}`, carSolid(x, z, turn * DEG));
      this.ways.block(`door ${car.id}`, open ? doorSolid(x, z, turn * DEG) : null);
    }
    this.#lanes = this.#ways.of(cars.all.map(({ rolls }) => rolls), cars.tow, new Set(this.#shop.day.kept.leaving.map(({ car }) => car)));
    // A car that comes in stops for you, and for nobody else. So nobody sets out through the bay any more.
    const comes = cars.all.some(({ rolls }) => rolls.going?.to === 'bay');
    if (comes !== this.#comes) {
      this.#comes = comes;
      const { x, z, turn } = poseAt('car.hook');
      this.ways.block('bay', comes ? carSolid(x, z, turn * DEG) : null);
    }
    for (const id of [...this.#blocks.keys()]) {
      if (here.has(id)) continue;
      this.#blocks.delete(id);
      for (const what of ['car', 'door']) this.ways.block(`${what} ${id}`, null);
    }
  }

  /** The car somebody has come with, wherever it is. Whoever has been sent home has one as long as it is to be seen. */
  of(who: PersonId): Car | null {
    const { cars, game } = this.#shop;
    const own = game.state.days.callers.findLast((one) => one.who === who && one.stage !== 'expected')?.car;
    return own === undefined ? null : cars.get(own);
  }

  /** Whoever hasn't come with one means the one that everybody stands round, but nobody drives off in that. */
  #means(who: PersonId): Car | null {
    return this.of(who) ?? (this.rides(who) ? null : this.#shop.cars.bay);
  }

  car(who: PersonId): Wheels | null {
    const car = this.#means(who);
    return car === null ? null : { id: car.id, at: matrixOf(car), rolls: car.rolls.going !== null, bay: car.spot === 'bay' && car.rolls.going === null };
  }

  rolling(): readonly Matrix4[] {
    return this.#shop.cars.all.filter(({ rolls }) => rolls.going !== null).map(matrixOf);
  }

  for(who: PersonId): Room {
    const places = () => {
      const car = this.#means(who);
      return car === null ? null : placesOf(KEKLIK, matrixOf(car));
    };
    return {
      ways: this.ways, you: this.you, ahead: this.ahead, stride: this.stride,
      for: (other) => this.for(other), car: (other) => this.car(other), rolling: () => this.rolling(), sees: (place) => this.sees(place),
      crossed: (other, place, soon) => this.crossed(other, place, soon), rolls: (other, place, soon) => this.rolls(other, place, soon),
      tell: (other, what, much, at) => this.tell(other, what, much, at),
      where: (name) => (name.startsWith('car.') ? places()?.where(name) ?? null : this.where(name)),
      seat: (name) => (name.startsWith('car.') ? places()?.seat(name) ?? null : this.seat(name)),
    };
  }

  where(name: string): Vector3 | null {
    if (name === 'your hands') return this.you.clone().addScaledVector(this.ahead, 0.5).add(new Vector3(0, -0.55, 0));
    if (name === ROLLS) {
      const car = (this.#lanes.find(({ rolls }) => rolls) ?? this.#lanes[0])?.car;
      const pose = car == null ? undefined : this.#shop.cars.get(car)?.pose;
      return pose === undefined ? null : new Vector3(pose.x, 0.9, pose.z);
    }
    const face = this.faces(name);
    if (face !== null) return face;
    if (name.startsWith('car.')) {
      const { bay } = this.#shop.cars;
      return bay === null ? null : placesOf(KEKLIK, matrixOf(bay)).where(name);
    }
    const place = PLACES[name] ?? (name in SPOTS ? SPOTS[name as keyof typeof SPOTS].at : undefined);
    return place === undefined ? null : new Vector3(place[0], place[1] || 1.1, place[2]);
  }

  seat(name: string): Seat | null {
    return this.#seats.get(name) ?? null;
  }

  crossed(who: PersonId, place: Vector3, soon?: number): boolean {
    return crossed(this.#lanes, place, this.of(who)?.id ?? null, soon);
  }

  rolls(who: PersonId, place: Vector3, soon: number): boolean {
    return crossed(this.#lanes.filter(({ rolls }) => rolls), place, this.of(who)?.id ?? null, soon);
  }

  /** What this car has before it, once it is on its way. */
  lane(id: CarId): Lane | null {
    return this.#lanes.find(({ car, rolls }) => car === id && rolls) ?? null;
  }

  sees({ x, z }: Vector3): boolean {
    const { you } = this;
    if (you.z > GATE.z) return Math.abs(x - you.x) < FAR;
    if (z < GATE.z) return this.#shop.room.open > 0 || z < GATE.z;
    if (this.#shop.room.shutter.gap < 0.15) return false;
    const at = you.x + ((x - you.x) * (GATE.z - you.z)) / (z - you.z);
    return at > GATE.left && at < GATE.right;
  }

  tell(who: PersonId, what: string, much: number, at: Vector3): void {
    const { foley } = this.#shop;
    const car = this.#means(who);
    const spot = at.toArray();
    if (what === 'door') car?.view.open(DRIVER, much);
    else if (what === 'rap') foley.knock(car?.spot === 'bay' && at.distanceTo(new Vector3(car.pose.x, 1, car.pose.z)) < 2 ? 'sheet' : 'wood', 0.35 + 0.4 * much, spot);
    else if (what === 'kick') foley.knock('rubber', 0.6, spot);
    else if (what === 'chalk') foley.scrape(0.3, 0.3, spot);
    this.told(who, what, much);
  }
}

const matrixOf = ({ view: { root }, pose: { x, z, turn } }: Car): Matrix4 =>
  new Matrix4().compose(new Vector3(x, root.position.y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(1, 1, 1));

export type { CarId };
