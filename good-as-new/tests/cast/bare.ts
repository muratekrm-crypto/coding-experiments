/** The shop without a picture, with everybody in it: the game in words says what happens, and here bodies do it. */
import { Matrix4, Vector3 } from 'three';
import type { Solid } from '../../src/world/camera/floor.ts';
import { SPOTS } from '../../src/content/story/places.ts';
import type { PersonId } from '../../src/sim/index.ts';
import { Person } from '../../src/world/people/act.ts';
import { ROLLS } from '../../src/world/people/clips/actor.ts';
import { KEKLIK, WALLS, placesOf } from '../../src/world/people/clips/places.ts';
import { maker } from '../../src/world/people/clips/things.ts';
import type { Seat } from '../../src/world/people/puppet-moves.ts';
import { Ways, carSolid, doorSolid, solidsOf } from '../../src/world/people/walk.ts';
import type { Materials } from '../../src/world/render/materials.ts';
import type { Mould } from '../../src/world/render/model.ts';
import { looksOf } from '../../src/world/scenes/cast/people.ts';
import { PLACES } from '../../src/world/scenes/cast/reach.ts';
import { Floor } from '../../src/world/camera/floor.ts';
import { PERSON, Walker } from '../../src/world/camera/walker.ts';
import { bodyOf } from '../../src/world/scenes/cast/passing.ts';
import { crossed } from '../../src/world/scenes/cast/lanes.ts';
import type { Lane } from '../../src/world/scenes/cast/lanes.ts';
import type { Room, Wheels } from '../../src/world/scenes/cast/room.ts';
import type { Caption } from '../../src/world/scenes/cast/speech.ts';
import { Troupe } from '../../src/world/scenes/cast/troupe.ts';
import type { TroupeNow } from '../../src/world/scenes/cast/troupe.ts';
import { LETS } from '../../src/world/scenes/shop/traffic.ts';
import { Way } from '../../src/world/scenes/shop/way.ts';
import type { Pose } from '../../src/world/scenes/shop/way.ts';
import type { Stage } from '../../tools/story/stage.ts';
import { mouldOf } from '../puppet/people.ts';

export const POSE = 1 / 12;
/** Nothing is drawn here. */
const NO_MATERIALS = new Proxy({}, { get: () => () => ({ dispose() {} }) }) as Materials;
const props = maker(NO_MATERIALS);

const PACKS = ['sabri', 'hayri', 'fikret', 'bride', 'bride_father', 'people_crowd', 'zeyno_first'];
const SEATS: Readonly<Record<string, Seat>> = {
  stool: { at: new Vector3(1.95, 0.282, 0.6), yaw: 42 }, chair: { at: new Vector3(2.5, 0.442, 1.412), yaw: 58 }, tyres: { at: new Vector3(-2.2, 0.66, 3.4), yaw: -40 },
};
/** Where a pair of feet is for a place that the shop in words knows. */
const YOU: Readonly<Record<string, readonly [number, number, number]>> = {
  front: [0.1, 0, -2.75], left: [-1.45, 0, -0.95], right: [1.45, 0, -0.95], inside: [-0.35, 0, 0.3], under: [0, -1.4, -0.4], rear: [0, 0, 2.75], back: [0, 0, 2.75],
};

let moulds: Map<string, Mould> | null = null;
let furniture: Solid[] | null = null;
async function fetched(): Promise<void> {
  moulds ??= new Map(await Promise.all(PACKS.map(async (name) => [name, await mouldOf(name)] as const)));
  if (furniture !== null) return;
  furniture = [];
  for (const name of ['shop_building', 'shop_things', 'shop_small']) {
    const made = (await mouldOf(name)).make();
    made.updateMatrixWorld(true);
    furniture.push(...solidsOf(made));
  }
}

/** The car before you: where its middle is, where it rolls to, and whose it is. */
/** Where it stands before the door, and where it is gone. */
const [BEFORE, GONE] = [7.7, 12] as const;
/** Metres a second, with somebody at the wheel. */
const DRIVES = 1.6;

interface Rolls {
  z: number;
  to: number;
  readonly who: PersonId | null;
}

export interface KeptBare {
  readonly car: Rolls | null;
  readonly you: readonly number[];
  readonly ahead: readonly number[];
  readonly shoves: boolean;
  readonly shoved: boolean;
  readonly speed: number;
  readonly lets: number;
  readonly troupe: TroupeNow;
}

export class Bare implements Room {
  readonly ways: Ways;
  readonly you = new Vector3(1.55, 1.6, 2.7);
  readonly ahead = new Vector3(0, 0, -1);
  /** Your next step, metres a second, if nobody is in its way. Nothing while you stand. */
  readonly stride = new Vector3();
  readonly troupe: Troupe;
  readonly stage: Stage;
  readonly captions: (Caption & { at: number })[] = [];
  readonly told: { who: string; what: string; much: number }[] = [];
  /** Where you stand, for whoever wants to say so. Otherwise it is where your hands are. */
  stays: readonly [number, number] | null = null;
  /** Where you walk with a key held down, corner by corner, and are stopped by whoever stands there. */
  #strides: Vector3[] = [];
  readonly #feet = new Walker(new Floor({ solids: [], ground: [] }));
  /** Called after every pose. */
  onPose: () => void = () => {};
  #car: Rolls | null = null;
  #lanes: readonly Lane[] = [];
  #blocked = NaN;
  #shoves = false;
  /** Somebody has had his shoulder against this one. */
  #shoved = false;
  /** Nobody has come with it, and it stays. */
  #parked = false;
  #speed = 0;
  /** Seconds that it has let somebody step aside. */
  #lets = 0;
  #moves = false;
  #places = placesOf(KEKLIK, new Matrix4());

  private constructor(stage: Stage) {
    this.stage = stage;
    this.ways = new Ways({ solids: [...WALLS, ...furniture!], ground: [] });
    this.ways.meets('you', () => (stage.shop.bench.hasCar && ['inside', 'under'].includes(stage.shop.bench.book.spot) ? null : this.you), () => !this.#moves);
    this.troupe = new Troupe({
      room: this, din: () => 0, goes: () => {}, shows: (caption) => this.captions.push({ ...caption, at: stage.director.story.now }),
      makes: (who) => {
        const { pack, ...looks } = looksOf(who);
        const person = new Person(moulds!.get(pack)!, {
          ...looks, who, props,
          around: { ways: this.ways, you: () => this.you.clone(), where: (name) => this.where(name), seat: (name) => this.seat(name), tell: (what, much) => this.tell(who, what, much) },
        });
        return { person, mouth: null };
      },
    });
    stage.onBeat = () => {
      for (let i = 0; i < 3; i++) {
        this.#rolls();
        this.walks();
        this.troupe.pass(POSE, stage.director);
        this.onPose();
      }
      this.troupe.holds(stage.director);
    };
  }

  static async on(stage: Stage): Promise<Bare> {
    await fetched();
    return new Bare(stage);
  }

  /** From now on you have feet of your own, and go there. */
  strides(corners: readonly Vector3[]): void {
    if (this.#strides.length === 0) this.#feet.put(this.you.x, this.you.z);
    this.#strides = corners.map((one) => one.clone());
  }

  /** You are there. */
  get there(): boolean {
    return this.#strides.length === 0;
  }

  /** One pose of that, as the real one does it. */
  #steps(): void {
    const { body } = this.#feet;
    const people = [...this.troupe.all].flatMap(([who, { person: { puppet: { moves } }, plays: { now } }]) => (now.rides ? [] : bodyOf(moves.root, this.troupe.face(who)!)));
    this.#feet.floor = new Floor({ solids: [...this.ways.solids, ...people], ground: [] });
    for (let i = 0; i < 5; i++) {
      while (this.#strides.length > 0 && Math.hypot(this.#strides[0]!.x - body.x, this.#strides[0]!.z - body.z) < (this.#strides.length > 1 ? 0.3 : 0.12)) this.#strides.shift();
      const [to] = this.#strides;
      const yaw = to === undefined ? 0 : Math.atan2(body.x - to.x, body.z - to.z);
      this.#feet.step(POSE / 5, to === undefined ? 0 : 1, 0, yaw, yaw);
    }
    this.you.set(body.x, PERSON.eyes, body.z);
    this.stride.set(this.#feet.wants.x, 0, this.#feet.wants.z);
    this.#moves = this.stride.length() > 0;
    if (this.#moves) this.ahead.copy(this.stride).normalize();
  }

  /** You are where your hands are, and it takes you a moment to get there. */
  walks(): void {
    if (this.#strides.length > 0) {
      this.#steps();
      return;
    }
    this.stride.set(0, 0, 0);
    const { shop, outside, game: { state } } = this.stage;
    const { days } = state;
    const [x, y, z] = this.stays !== null ? [this.stays[0], 0, this.stays[1]] : days.stage !== 'open' || !(outside || shop.bench.hasCar) ? [1.55, 0, 2.7] : outside ? [0.5, 0, 7.6] : YOU[shop.bench.book.spot] ?? YOU['front']!;
    const to = new Vector3(x, y + 1.6, z).sub(this.you);
    const far = to.length();
    this.#moves = far > 0.05;
    if (far > 0.01) this.you.add(to.setLength(Math.min(far, 1.6 * POSE)));
    const ahead = (this.stage.shop.bench.hasCar ? new Vector3(0, 0, -0.9) : new Vector3(0.2, 0, 4)).sub(this.you).setY(0);
    if (ahead.length() > 0.2) this.ahead.lerp(ahead.normalize(), 0.2).normalize();
  }

  #rolls(): void {
    if (this.#parked) return;
    const { shop: { bench: { hasCar } }, game: { state: { days } } } = this.stage;
    if (hasCar && this.#car === null) {
      this.#car = { z: BEFORE, to: 0, who: days.callers.findLast(({ stage }) => stage === 'in')?.who ?? null };
      [this.#speed, this.#lets, this.#shoved] = [0, 0, false];
    }
    if (this.#car === null) {
      const waits = days.callers.find(({ stage, how }) => stage === 'door' && how !== 'foot');
      this.#lanes = waits === undefined ? [] : [{ car: waits.car, rolls: false, ways: [straight(BEFORE, 0)], leg: 0, at: 0 }];
      return;
    }
    // Nobody's car goes home without them.
    const owner = this.#car.who === null ? undefined : this.troupe.all.get(this.#car.who);
    if (!hasCar && owner?.plays.now.rides !== false) this.#car.to = GONE;
    const left = this.#car.to - this.#car.z;
    // Whoever has it pushed waits until there is a shoulder against it.
    const pushed = [...this.troupe.all.values()].some(({ person }) => person.doing.includes('pushes'));
    // Whoever stands right before it steps aside first.
    const goes = hasCar ? this.#car.to : GONE;
    const lane: Lane = { car: this.#own(this.#car.who), rolls: true, ways: [straight(this.#car.z, goes)], leg: 0, at: 0 };
    const held = left !== 0 && this.#speed === 0 && (!pushed || this.#shoved) && this.#lets < LETS && this.troupe.before(lane);
    if (held) this.#lets += POSE;
    // It weighs a ton: like the real one it is slow to start, after a game has been loaded, too.
    // And once it rolls it rolls, whoever is still behind it.
    if (left === 0 || held) this.#speed = 0;
    else if (!pushed) this.#speed = Math.min(DRIVES, this.#speed + 0.8 * POSE);
    else this.#speed = this.#shoved ? Math.min(0.8, this.#speed + 0.5 * POSE) : 0;
    this.#car.z += Math.sign(left) * Math.min(Math.abs(left), this.#speed * POSE);
    this.#places = placesOf(KEKLIK, new Matrix4().makeTranslation(0, 0, this.#car.z));
    const { z } = this.#car;
    this.#lanes = z === goes ? [] : [{ ...lane, rolls: held || this.#speed > 0, ways: [straight(z, goes)] }];
    if (!hasCar && z >= GONE) this.#car = null;
    const now = this.#car === null ? NaN : Math.round(this.#car.z * 2) / 2;
    if (Object.is(now, this.#blocked)) return;
    this.#blocks(now);
  }

  #own(who: PersonId | null): string | null {
    return this.stage.game.state.days.callers.findLast((one) => one.who === who)?.car ?? null;
  }

  /** Cars that somebody else drives, and what they have before them. */
  passes(cars: readonly Pose[], lanes: readonly Lane[]): void {
    this.#lanes = lanes;
    cars.forEach(({ x, z, turn }, i) => this.ways.block(`car ${i}`, carSolid(x, z, (turn * 180) / Math.PI)));
  }

  crossed(who: PersonId, place: Vector3, soon?: number): boolean {
    return crossed(this.#lanes, place, this.#own(who), soon);
  }

  rolls(who: PersonId, place: Vector3, soon: number): boolean {
    return crossed(this.#lanes.filter(({ rolls }) => rolls), place, this.#own(who), soon);
  }

  /** A car stands in the bay, whatever the game says. */
  parks(): void {
    this.#parked = true;
    this.#stands({ z: 0, to: 0, who: null });
  }

  #stands(car: Rolls | null): void {
    this.#car = car;
    this.#places = placesOf(KEKLIK, new Matrix4().makeTranslation(0, 0, car?.z ?? 0));
    this.#blocks(car === null ? NaN : Math.round(car.z * 2) / 2);
  }

  #blocks(z: number): void {
    this.#blocked = z;
    this.ways.block('car', this.#car === null ? null : carSolid(0, z, 0));
    this.ways.block('bay', this.#car !== null && this.#car.to === 0 && z > 0 ? carSolid(0, 0, 0) : null);
  }

  save(): KeptBare {
    return structuredClone({ car: this.#car, you: this.you.toArray(), ahead: this.ahead.toArray(), shoves: this.#shoves, shoved: this.#shoved, speed: this.#speed, lets: this.#lets, troupe: this.troupe.save() });
  }

  load({ car, you, ahead, shoves, shoved, speed, lets, troupe }: KeptBare): void {
    this.#stands(car);
    this.you.fromArray(you);
    this.ahead.fromArray(ahead);
    [this.#shoves, this.#shoved] = [shoves, shoved];
    [this.#speed, this.#lets] = [speed, lets];
    this.troupe.load(troupe);
  }

  for(): Room {
    return this;
  }

  where(name: string): Vector3 | null {
    if (name === 'your hands') return this.you.clone().addScaledVector(this.ahead, 0.5).setY(1);
    if (name === ROLLS) {
      const lane = this.#lanes.find(({ rolls }) => rolls) ?? this.#lanes[0];
      if (lane === undefined) return null;
      const { x, z } = lane.ways[lane.leg]!.at(lane.at);
      return new Vector3(x, 0.9, z);
    }
    const face = this.troupe.face(name);
    if (face !== null) return face;
    if (this.#car !== null || !name.startsWith('car.')) {
      const at = this.#places.where(name);
      if (at !== null) return at;
    }
    const place = PLACES[name] ?? (name in SPOTS ? SPOTS[name as keyof typeof SPOTS].at : undefined);
    return place === undefined ? null : new Vector3(place[0], place[1] || 1.1, place[2]);
  }

  seat(name: string): Seat | null {
    if (name.startsWith('car.')) return this.#car === null ? null : this.#places.seat(name);
    return SEATS[name] ?? null;
  }

  /** Where the car is between the street and the pit. */
  get rolled(): number | null {
    return this.#car?.z ?? null;
  }

  car(_who: PersonId): Wheels | null {
    if (this.#car === null) return null;
    const { z, to } = this.#car;
    return { id: 'car', at: new Matrix4().makeTranslation(0, 0, z), rolls: Math.abs(z - to) > 0.01, bay: Math.abs(z) < 0.1 };
  }

  rolling(): readonly Matrix4[] {
    const car = this.#car;
    return car !== null && Math.abs(car.z - car.to) > 0.01 ? [new Matrix4().makeTranslation(0, 0, car.z)] : [];
  }

  /** The car in the bay goes, whatever the game says. */
  drives(): void {
    this.#parked = false;
    this.#stands({ z: 0, to: 12, who: null });
  }

  sees({ x, z }: Vector3): boolean {
    const { you } = this;
    if (you.z > 5) return Math.abs(x) < 24;
    if (z < 5) return true;
    const t = (5 - you.z) / (z - you.z);
    const at = you.x + (x - you.x) * t;
    return at > -2.1 && at < 1.7;
  }

  tell(who: PersonId, what: string, much: number): void {
    this.told.push({ who, what, much });
    if (what === 'pushes') [this.#shoves, this.#shoved] = [much > 0, this.#shoved || much > 0];
    if (what === 'door') this.ways.block('door', much > 0.5 && this.#car !== null ? doorSolid(0, this.#car.z, 0) : null);
  }
}

/** Along the middle of the bay, in with its nose first or out the other way. */
const straight = (from: number, to: number): Way => new Way({ x: 0, z: from, turn: 0 }, from > to ? 1 : -1, [[Math.abs(from - to), 0, 0]]);
