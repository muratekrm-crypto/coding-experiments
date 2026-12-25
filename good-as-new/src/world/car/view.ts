/**
 * The car you see. It reads the state of a car and the signals of its machine, and shows both: which
 * parts are on, how they sit, what they look like, what turns, shakes, swells, drips and glows. It
 * never asks for the name of a fault, and it knows nothing that a careful eye couldn't.
 *
 *     const view = new CarView(stage, spec, await loadCar(models, 'keklik'));
 *     view.sync(car);                          // it stands there, as if it had always been like this
 *     view.update(car, signals(run), dt);      // every frame, before `stage.draw`
 *     view.react(event);                       // whatever `game.drain()` says about this car
 *
 * The manual is docs/carview.md.
 */
import { BufferAttribute, BufferGeometry, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { Box3, Material, Matrix4, Sphere } from 'three';
import { kinds } from '../../content/cars/kinds.ts';
import type { BoltId, CarSpec, CarState, GameEvent, NodeId, Signals, SlotId } from '../../sim/index.ts';
import { mergeStill } from '../render/merge.ts';
import type { Model, Models } from '../render/model.ts';
import { UNPAINTED } from '../render/palette.ts';
import type { QualityName } from '../render/quality.ts';
import { CASTS } from '../render/shadows.ts';
import type { Stage } from '../render/stage.ts';
import { unseen } from '../render/unseen.ts';
import type { Assembly, Dried } from './assembly.ts';
import { look } from './batch.ts';
import type { Eye } from './batch.ts';
import { simplifying } from './coarse.ts';
import type { Curtains } from './curtains.ts';
import type { Standing } from './belt.ts';
import type { Dress } from './dress.ts';
import type { Fittings } from './fittings.ts';
import type { Gauges } from './gauges.ts';
import type { Said } from './gauges.ts';
import { Gives } from './gives.ts';
import type { Emission } from './gives.ts';
import type { Hinges } from './hinges.ts';
import { paintOf } from './paints.ts';
import { making } from './making.ts';
import type { Making, Strung } from './making.ts';
import type { CarModels } from './pattern.ts';
import { shownUnder } from './rig.ts';
import type { Bolt, Part, Rig } from './rig.ts';
import { Rocking } from './rock.ts';
import type { Drive, FollowerSpec } from './rock.ts';
import { breaks, Rockers } from './rockers.ts';
import { outBy, outOf, seat } from './seats.ts';
import { Springs } from './springs.ts';
import type { Load } from './springs.ts';
import { atOnce } from './steps.ts';
import type { Steps } from './steps.ts';
import { chance, clamp, ease, mix, ramp, wrap } from './sums.ts';
import type { Water } from './water.ts';

export type { CarModels, Emission, Load };

/** Cars one can look into. To ask the server for a file that isn't there would be an error on every visit. */
const WITH_CABIN: ReadonlySet<string> = new Set(['keklik']);

/** Loads what there is of a car: `loadCar(models, 'keklik')`. */
export async function loadCar(models: Models, name: string): Promise<CarModels> {
  const load = (what: string) => models.load(`${name}_${what}`);
  const [body, bay, cabin] = await Promise.all([load('body'), load('bay'), WITH_CABIN.has(name) ? load('cabin') : undefined, simplifying]);
  return { body, bay, ...(cabin !== undefined && { cabin }) };
}

/** From here on a door lets go of the switch of the roof lamp. */
const AJAR = 0.03;
/** Nobody can see these as long as what covers them is on. The edge of a gasket or the foot of a plug one can. */
const INSIDE: ReadonlySet<string> = new Set(['tappet', 'valve', 'thermostat', 'rotor', 'points', 'air_filter']);
/** Triangles a car may have in the picture. Whoever leans over its engine sees hardly anything else, so then it may have a good deal more. */
const MOST: Readonly<Record<QualityName, { readonly around: number; readonly over: number }>> = {
  low: { around: 55_000, over: 120_000 }, medium: { around: 90_000, over: 160_000 }, high: { around: 140_000, over: 200_000 },
};
/** Metres from the engine to the eye of whoever leans over it, and of whoever only stands there. */
const LEANS = { over: 1.3, around: 2.2 };
/** Times somebody has to look until nothing changes any more. */
const SETTLES = 40;
/** Tin and plastic, and what each hangs on. */
const FOLLOWERS: readonly (FollowerSpec & { axis: readonly [number, number, number]; slots: readonly SlotId[] })[] = [
  { id: 'air', on: 'engine', hz: 7.4, dies: 0.09, gain: 0.55, axis: [0.2, 0, 1], slots: ['air_box', 'air_lid'] },
  { id: 'filter', on: 'engine', hz: 11, dies: 0.12, gain: 0.35, axis: [1, 0, 0.3], slots: ['fuel_filter'] },
  { id: 'stick', on: 'engine', hz: 13, dies: 0.07, gain: 0.9, axis: [0.3, 0, 1], slots: ['dipstick'] },
  { id: 'shield', on: 'engine', hz: 21, dies: 0.05, gain: 0.7, axis: [0, 0.3, 1], slots: ['heat_shield'] },
  { id: 'bonnet', on: 'body', hz: 3.9, dies: 0.06, gain: 0.55, axis: [1, 0, 0], slots: [] },
  { id: 'coil', on: 'body', hz: 14, dies: 0.08, gain: 3, axis: [0, 0, 1], slots: ['coil'] },
  { id: 'bottle', on: 'body', hz: 5.2, dies: 0.1, gain: 1.6, axis: [0.4, 0, 1], slots: ['washer_bottle'] },
  { id: 'horn', on: 'body', hz: 17, dies: 0.06, gain: 4, axis: [1, 0, 0.5], slots: ['horn'] },
  { id: 'plate', on: 'body', hz: 19, dies: 0.05, gain: 5, axis: [1, 0, 0], slots: ['plate_front'] },
  { id: 'wipers', on: 'body', hz: 23, dies: 0.07, gain: 3, axis: [1, 0, 0], slots: ['wiper_l', 'wiper_r'] },
];

interface Shaking {
  id: string;
  axis: Vector3;
  /** `reach`: from the first of them, which they all turn round. */
  parts: { part: Part; reach: Vector3 }[];
}

/** What a pulley of the belt is called in the model, if it isn't its slot. */
const PULLEYS: Readonly<Record<SlotId, string>> = { water_pump: 'pump_pulley', alternator: 'alternator_pulley' };

const DEGREE = Math.PI / 180;
const TAU = 2 * Math.PI;
const WHEELS: readonly SlotId[] = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];

/** The last thing on a car. When the scene gets to it, it knows where everything before it is. */
class Last extends Object3D {
  readonly #then: () => void;

  constructor(then: () => void) {
    super();
    this.name = 'last';
    this.#then = then;
  }

  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    this.#then();
  }
}

/** What somebody has put on their car. */
interface Wearing { readonly wears?: readonly string[] }

export class CarView {
  /** On the ground between the axles. */
  readonly root: Object3D;
  /** Slots and bolts of the car that no model has. */
  readonly missing: readonly string[];
  readonly #stage: Stage;
  readonly #spec: CarSpec;
  readonly #models: readonly Model[];
  /** Everything above the springs. */
  readonly #sprung: Object3D;
  readonly #rig: Rig;
  readonly #made: Assembly;
  readonly #dress: Dress;
  readonly #hinges: Hinges;
  readonly #springs = new Springs();
  readonly #rocking: Rocking;
  readonly #rockers: Rockers;
  readonly #shaking: readonly Shaking[];
  readonly #engine: Making['engine'];
  readonly #belt: Strung | null;
  readonly #gauges: Gauges;
  readonly #fittings: Fittings;
  /** The doors one gets in by. */
  readonly #doors: readonly string[];
  readonly #water: Water | null;
  readonly #gives: Gives;
  readonly #drive: Drive & { push: Float64Array };
  /** Each pulley of the belt with what it sits on. */
  readonly #pulleys: { pulley: Standing; node: Object3D }[];
  readonly #mounts: readonly Part[];
  /** What somebody rocks with a hand, −1 to 1. */
  readonly #rocked = new Map<SlotId, number>();
  readonly #tail = new Vector3();
  readonly #curtains: Curtains;
  #detail: 'near' | 'far' = 'near';
  #crowded = 1;
  /** The car only asks where its own things are. No picture comes of that. */
  #asks = false;
  /** Frames have gone by that nobody has seen. */
  #missed = false;
  /** Radians its wheels have turned, and where the front ones point: `now` is how one sees them. */
  readonly #rolls = { turned: 0, steer: 0, now: { turned: 0, steer: 0 } };
  #colour = '';
  /** Nobody has looked since the car was put here: what swings, swings as if it had always done so. */
  #fresh = true;
  #shownStale = true;
  #clock = 0;
  /** Turns of the crank since the car was put here. */
  #round = 0;

  /**
   * `wears`: what this one has on of all that its model brings, as in `wear:taxi`. A car without that is plain.
   * This takes as long as it takes. While somebody plays, `inSteps` makes the same car.
   */
  constructor(stage: Stage, spec: CarSpec, moulds: CarModels, { wears = [] }: Wearing = {}, all: Making = atOnce(making(stage, spec, moulds, wears))) {
    this.#stage = stage;
    this.#spec = spec;
    this.root = all.root;
    this.#sprung = all.sprung;
    this.#models = all.models;
    this.#hinges = all.hinges;
    this.#rig = all.rig;
    this.#curtains = all.curtains;
    this.#engine = all.engine;
    this.#belt = all.belt;
    this.#made = all.made;
    this.#dress = all.dress;
    this.#gauges = all.gauges;
    this.#fittings = all.fittings;
    this.#water = all.water;
    this.missing = [...this.#rig.missing, ...this.#gauges.missing];
    this.#doors = this.#hinges.names.filter((id) => /^[fr][lr]$/.test(id));
    this.#mounts = this.#rig.allParts.filter(({ spec: { kind } }) => kind === 'mount');
    this.#pulleys = (this.#belt?.belt.pulleys ?? []).flatMap((pulley) => {
      const node = this.#rig.node(PULLEYS[pulley.slot] ?? pulley.slot);
      return node === null ? [] : [{ pulley, node }];
    });
    this.#gives = new Gives(spec, this.#rig, this.#made.tears);

    const { cylinders } = spec.engine;
    this.#drive = { crank: 0, rpm: 0, push: new Float64Array(cylinders.length), surge: 0, starter: 0, soft: 0 };
    this.#rocking = new Rocking(cylinders, FOLLOWERS);
    this.#rockers = new Rockers(spec, this.#rig);
    this.#shaking = FOLLOWERS.flatMap(({ id, axis, slots }) => {
      const parts = slots.flatMap((slot) => this.#rig.parts.get(slot) ?? []);
      const [first] = parts;
      return first === undefined ? [] : [{ id, axis: new Vector3(...axis).normalize(), parts: parts.map((part) => ({ part, reach: part.home.at.clone().sub(first.home.at) })) }];
    });
    this.#hinges.onShut = (_, hard) => {
      this.#springs.shove(-0.045 * hard);
      this.#rocking.knock(0.05 * hard, 0.8 * hard);
    };
    this.#join();
  }

  /** The same car, made while others drive: one step whenever there is time. */
  static* inSteps(stage: Stage, spec: CarSpec, moulds: CarModels, { wears = [] }: Wearing = {}): Steps<CarView> {
    return new CarView(stage, spec, moulds, { wears }, yield* making(stage, spec, moulds, wears));
  }

  /** Into the scene, everything on the layers it belongs to. */
  #join(): void {
    const { scene } = this.#stage;
    for (const batch of this.#made.batches) batch.join(this.root, scene);
    this.root.add(new Last(() => this.#choose()));
    this.#stage.join(this.root);
    for (const batch of this.#made.batches) {
      batch.seen.layers.set(0);
      batch.shade.layers.set(CASTS);
      // Glass lets the sun through, and nothing that glows or is wet has a shadow of its own.
      if (!this.#made.solid.has(batch)) batch.shade.visible = false;
    }
    for (const { spinner: { veil } } of this.#made.turning) veil?.layers.set(0);
    for (const { mesh } of this.#gauges.lamps) mesh.layers.set(0);
    this.#water?.mesh.layers.set(0);
  }

  readonly #lit = (slot: SlotId): number => (this.#rig.parts.get(slot)?.fitted === true ? this.#gauges.lit(slot) : 0);
  readonly #hides = (ball: Sphere): boolean => this.#curtains.hides(ball);
  readonly #hidesBox = (box: Box3, place: Matrix4): boolean => this.#curtains.hidesBox(box, place);

  /**
   * What of it is drawn, and how finely. The last thing before a picture: by now the camera stands where it will be,
   * and hands have moved what they hold. Frames that nobody sees, and cars that wait where nobody does, do without.
   */
  #choose(): void {
    if (unseen.on) this.#missed = true;
    if (unseen.on || this.#asks || !this.root.visible) return;
    const from = this.#eye();
    for (let tries = 0; tries < SETTLES; tries++) {
      for (const batch of this.#made.batches) batch.choose(from);
      if (!this.#missed) return;
      // Whoever has looked all the time would be used to it by now.
      const { crowded } = from;
      this.#crowd();
      from.crowded = this.#crowded;
      if (from.crowded === crowded) break;
    }
    this.#missed = false;
  }

  #eye(): typeof eye {
    const { camera, renderer, quality } = this.#stage;
    eye.camera = camera;
    eye.height = renderer.domElement.height;
    eye.quality = quality;
    eye.crowded = this.#crowded;
    eye.hides = this.#hides;
    eye.hidesBox = this.#hidesBox;
    look(eye);
    this.#curtains.look(p.setFromMatrixPosition(camera.matrixWorld), this.root.matrixWorld, this.#hinges.isOpen('bonnet') > 0.98);
    return eye;
  }

  // ---- What there is ------------------------------------------------------------------------------

  /** The object of a part, wherever it is. Null if no model has it. */
  part(slot: SlotId): Object3D | null {
    return this.#rig.parts.get(slot)?.home.node ?? null;
  }

  bolt(id: BoltId): Object3D | null {
    return this.#rig.bolts.get(id)?.home.node ?? null;
  }

  /** Whether an eye could see it now: it is on or in somebody's hand, and nothing is over it. */
  sees(what: SlotId | BoltId): boolean {
    const part = this.#rig.parts.get(what);
    const bolt = this.#rig.bolts.get(what);
    if (part !== undefined) return part.home.node.visible && shownUnder(part.home.node) && !this.#covered(part);
    return bolt !== undefined && this.#boltShown(bolt) && shownUnder(bolt.home.node) && !this.#covered(bolt.part);
  }

  /** Which part or bolt an object belongs to, for what a ray has hit. */
  whose(object: Object3D): { slot: SlotId | null; bolt: BoltId | null } {
    for (let one: Object3D | null = object; one !== null; one = one.parent) {
      if (one.name.startsWith('bolt:')) return { slot: this.#rig.above(one)?.id ?? null, bolt: one.name.slice('bolt:'.length) };
      if (one.name.startsWith('slot:')) return { slot: one.name.slice('slot:'.length), bolt: null };
    }
    return { slot: null, bolt: null };
  }

  /**
   * Where something is, in the world: the place a noise comes from, the place a part leaks or is
   * torn at, or else its middle.
   */
  at(what: NodeId | SlotId | BoltId, out: Vector3): Vector3 {
    const mark = this.#rig.node(`node:${what}`);
    if (mark !== null) return mark.getWorldPosition(out);
    const node = this.#spec.nodes[what];
    if (node !== undefined) {
      this.root.updateWorldMatrix(true, false);
      return out.set(...node.at).applyMatrix4(this.root.matrixWorld);
    }
    const part = this.#rig.parts.get(what);
    if (part !== undefined) {
      const { node: object } = part.home;
      object.updateWorldMatrix(true, false);
      const { drawn } = this.#made;
      const own = drawn.find((one) => one.node === object && one.seat === null);
      return own === undefined ? object.getWorldPosition(out) : out.copy(own.piece.ball.center).applyMatrix4(object.matrixWorld);
    }
    const bolt = this.#rig.bolts.get(what);
    if (bolt !== undefined) return bolt.home.node.getWorldPosition(out);
    throw new Error(`A ${this.#spec.name} has nothing called '${what}'`);
  }

  /** Where water, gas or a spark leaves a part, in the world, and which way. False if it has no such place. */
  leaksAt(slot: SlotId, at: Vector3, way?: Vector3): boolean {
    return this.#gives.vent(slot, at, way);
  }

  /** What comes out of it. Refilled in every frame, and the entries are used again: copy what you want to keep. */
  get gives(): readonly Emission[] {
    return this.#gives.list;
  }

  /** Triangles of the car in the last picture, without shadows. */
  get triangles(): number {
    let sum = 0;
    for (const batch of this.#made.batches) sum += batch.triangles;
    return sum + (this.#belt?.belt.triangles ?? 0);
  }

  // ---- Near and far -------------------------------------------------------------------------------

  get detail(): 'near' | 'far' {
    return this.#detail;
  }

  /** `far`: only what one sees from the other end of the street, and nothing in it moves. */
  set detail(detail: 'near' | 'far') {
    if (detail === this.#detail) return;
    this.#detail = detail;
    const near = detail === 'near';
    for (const batch of this.#made.batches) {
      const shows = near || this.#made.outside.has(batch);
      batch.visible = shows;
      if (!this.#made.solid.has(batch)) batch.shade.visible = false;
    }
    if (this.#belt !== null) this.#belt.belt.mesh.visible = near;
    this.#fresh = true;
    this.#shownStale = true;
  }

  // ---- Taking it apart ----------------------------------------------------------------------------

  /** From now on somebody else moves it. The same object, with the same dirt on it. */
  take(what: SlotId | BoltId): Object3D {
    const home = this.#rig.parts.get(what)?.home ?? this.#rig.bolts.get(what)?.home;
    if (home === undefined) throw new Error(`There is no model of '${what}'`);
    home.node.visible = true;
    this.#stop(what);
    // Where the engine is just now, so that nothing jumps in the hand.
    home.node.updateWorldMatrix(true, false);
    this.#stage.scene.attach(home.node);
    this.#shownStale = true;
    return home.node;
  }

  /** Whoever takes a part measures it at once, so it can't wait for the next frame to look like something that lies still. */
  #stop(what: SlotId | BoltId): void {
    for (const { spinner, part } of this.#made.turning) if (part?.id === what) spinner.stop();
    if (this.#belt?.part.id !== what) return;
    const { belt, state } = this.#belt;
    belt.loose = true;
    belt.run(state);
  }

  /**
   * Puts it where it belongs. If it is the part of another slot, the two change places: what lay on
   * the cloth is now what belongs here, and the state of both says what they look like.
   */
  put(what: SlotId | BoltId, part: Object3D): void {
    const home = this.#rig.parts.get(what)?.home ?? this.#rig.bolts.get(what)?.home;
    if (home === undefined) throw new Error(`There is no model of '${what}'`);
    const { node } = home;
    if (part !== node && home.left) {
      const { parent } = node;
      part.position.copy(node.position);
      part.quaternion.copy(node.quaternion);
      parent?.add(part);
    }
    home.back();
    node.visible = true;
    this.#shownStale = true;
    const own = this.#rig.parts.get(what);
    if (own !== undefined) own.read = NaN;
  }

  /**
   * What a part looks like right now as a thing of its own, that no longer changes: for the old one
   * that stays on the cloth when a new one goes on. Whoever asks for it throws it away: `dispose` its geometry.
   */
  twin(slot: SlotId): Mesh {
    const part = this.#rig.parts.get(slot);
    const belt = this.#belt?.part.id === slot ? this.#belt.belt.mesh : null;
    // Everything that hangs on it, in the state it is in. Its bolts lie in the tray.
    const own = this.#made.drawn.filter((one) => one.part === part && one.bolt === null && one.seat === null && one.fits);
    if (part === undefined || (own.length === 0 && belt === null)) throw new Error(`There is no model of '${slot}'`);
    const { node } = part.home;
    node.updateWorldMatrix(true, true);
    const mesh = belt === null ? this.#whole(node, own) : new Mesh(belt.geometry.clone(), belt.material);
    mesh.name = `twin of ${slot}`;
    node.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.layers.enable(CASTS);
    return mesh;
  }

  /** Several pieces as one mesh that stands where `node` stands. */
  #whole(node: Object3D, pieces: Assembly['drawn']): Mesh {
    const materials = [...new Set(pieces.map(({ batch }) => batch.seen.material))];
    const inside = node.matrixWorld.clone().invert();
    const parts = materials.map((material) => pieces.filter(({ batch }) => batch.seen.material === material).map(({ batch, piece, node: at }) => (
      { geometry: cut(batch.geometry, piece), matrix: inside.clone().multiply(at.matrixWorld), slots: UNPAINTED })));
    const geometry = mergeStill(parts.flat(), this.#stage.book);
    let from = 0;
    if (materials.length > 1) {
      parts.forEach((list, i) => {
        const count = list.reduce((sum, one) => sum + (one.geometry.index as BufferAttribute).count, 0);
        geometry.addGroup(from, count, i);
        from += count;
      });
    }
    return new Mesh<BufferGeometry, Material | Material[]>(geometry, materials.length === 1 ? materials[0] : materials);
  }

  /** Somebody rocks a part by hand, −1 to 1. It only moves if its bearing or joint lets it. */
  rock(slot: SlotId, how: number): void {
    if (how === 0) this.#rocked.delete(slot);
    else this.#rocked.set(slot, clamp(how, -1, 1));
  }

  // ---- The body -----------------------------------------------------------------------------------

  /** `bonnet`, `boot`, `fl`, `fr`, `rl`, `rr`, 0 shut to 1 open. */
  open(door: string, share: number, atOnce = false): void {
    this.#hinges.open(door, share, atOnce);
  }

  /** How far a door is open now. */
  isOpen(door: string): number {
    return this.#hinges.isOpen(door);
  }

  get doors(): readonly string[] {
    return this.#hinges.names;
  }

  /** The foot on the brake, an indicator that is on just now, the sign on the roof, the wireless: 0 dark, 1 bright. All other lamps hang on the signals or on the doors. */
  light(what: Said, much: number): void {
    this.#gauges.say(what, much);
  }

  /** Where the dial of the wireless stands, 0 to 1. Its hand follows. */
  tune(dial: number): void {
    this.#fittings.tune(dial);
  }

  /** The wheel, a lever, a winder, a visor: anything in the cabin that has two ends. 0 is one of them, 1 the other. */
  move(what: string, share: number): void {
    this.#fittings.move(what, share);
  }

  /** Shows a part with that face, whatever its numbers say. Null gives it back to them. For pages without a game. */
  face(slot: SlotId, name: string | null): void {
    if (name === null) this.#made.forced.delete(slot);
    else this.#made.forced.set(slot, name);
  }

  /** How far its wheels have turned, in radians, ahead is more, and where the front ones point. As long as it stands they belong to whoever works on them. */
  roll(turned: number, steer: number): void {
    Object.assign(this.#rolls, { turned, steer });
  }

  /** Somebody leans on the wing or gets in. `key` says who, `null` lets go. */
  load(key: string, load: Load | null): void {
    this.#springs.load(key, load);
  }

  // ---- What the state says ------------------------------------------------------------------------

  /** Whoever wipes the car paints its dirt themselves (task 1.17): then only what belongs to the parts is painted here. */
  set soils(on: boolean) {
    this.#dress.soils = on;
  }

  /** Fits the picture to the state at once: arrival, loading. What somebody holds that is off, they keep. */
  sync(car: CarState): void {
    atOnce(this.becoming(car));
  }

  /** The same for a car that isn't here yet: to paint all the rust and dirt of its owner takes longer than a blink. One part in every step. */
  *becoming(car: CarState): Steps<void> {
    this.#fresh = true;
    Object.assign(this.#rolls, { turned: 0, steer: 0, now: { turned: 0, steer: 0 } });
    for (const part of this.#rig.allParts) {
      const state = car.parts[part.id];
      if (state === undefined) continue;
      part.fitted = state.fitted;
      if (state.fitted) part.home.back();
    }
    for (const bolt of this.#rig.allBolts) {
      const state = car.bolts[bolt.id];
      if (state === undefined) continue;
      if (state.turn > 0 && !state.missing) bolt.home.back();
      bolt.turn = state.turn;
    }
    for (const part of this.#rig.allParts) part.read = NaN;
    this.#paint(car);
    for (const one of this.#made.dried.values()) if (this.#dries(one, car)) yield;
    for (const shape of this.#made.shapes) {
      shape(car);
      yield;
    }
    this.#read(car, 0);
    yield;
    yield* this.#dress.all(car);
  }

  /** What somebody just did to it, or what it did by itself. */
  react(event: GameEvent): void {
    this.#gives.react(event, (what, to) => (this.#rig.parts.has(what) || this.#rig.bolts.has(what) ? this.at(what, to) : this.root.getWorldPosition(to)));
    if (event.type === 'part.on' || event.type === 'part.fitted') {
      const part = this.#rig.parts.get(event.slot);
      if (part === undefined) return;
      part.home.back();
      part.read = NaN;
      this.#shownStale = true;
      this.#springs.shove(-0.004);
    }
    // The spanner jerks when a bolt lets go, and everything it hangs on jerks with it.
    if (event.type === 'bolt.cracked') {
      this.#rocking.knock(0.045, 0.5);
      this.#springs.shove(-0.006, 0.01);
    }
  }

  /** Bolts and parts as the state has them. `dt` 0 is at once. */
  #read(car: CarState, dt: number): void {
    for (const bolt of this.#rig.allBolts) {
      const state = car.bolts[bolt.id];
      if (state === undefined) continue;
      if (state.missing !== bolt.missing || state.stripped !== bolt.stripped || state.turn !== bolt.goal) {
        bolt.missing = state.missing;
        bolt.stripped = state.stripped;
        bolt.goal = state.turn;
        this.#shownStale = true;
      }
      // Nobody turns a bolt from one picture to the next.
      if (bolt.turn !== bolt.goal) bolt.turn = dt === 0 || Math.abs(bolt.turn - bolt.goal) < 0.004 ? bolt.goal : ease(bolt.turn, bolt.goal, dt, 0.07);
    }
    for (const part of this.#rig.allParts) {
      const state = car.parts[part.id];
      if (state === undefined) continue;
      if (state.fitted !== part.fitted) {
        part.fitted = state.fitted;
        if (state.fitted) part.home.back();
        this.#shownStale = true;
      }
      let key = 7 + Number(state.fitted) + 1000 * state.adjust + 1e5 * state.damage + 1e7 * Math.round(state.wear * 64) + 1e9 * Math.round(state.dirt * 64);
      for (const bolt of part.bolts) key = key * 1.0001 + outBy(bolt) * 37 + Number(bolt.missing);
      if (part.read !== key) {
        part.read = key;
        this.#shownStale = true;
        seat(part, state);
        for (const bolt of part.bolts) this.#threads(bolt, 0);
      }
      if (part.home.left) continue;
      part.home.node.position.copy(part.seat.at);
      part.home.node.quaternion.copy(part.seat.turn);
    }
    if (!this.#shownStale) return;
    for (const shape of this.#made.shapes) shape(car);
    this.#show(car);
  }

  /** Scale grows where water has dried. The first drop already leaves its hem, so it starts fast. Whether one sees a difference. */
  #dries(one: Dried, car: CarState): boolean {
    const much = this.#dress.soils ? Math.round(24 * ((car.grime[one.region]?.crust ?? 0) * one.share(car)) ** 0.28) / 24 : 0;
    if (much === one.now) return false;
    one.now = much;
    one.growth.show(one.shape, much);
    this.#shownStale = true;
    return true;
  }

  /** Puts a bolt where its thread has it. `shiver` in degrees. */
  #threads(bolt: Bolt, shiver: number): void {
    const { home: { node, at, turn: seated, left }, travel, stripped, spec: { head } } = bolt;
    if (left || bolt.piece === null) return;
    const out = outBy(bolt);
    node.position.copy(at);
    node.quaternion.copy(seated);
    if (head === 'clip') {
      // It has been pushed back over the hose, and nobody has squeezed it straight.
      if (out > 0) node.quaternion.multiply(turn.setFromAxisAngle(p.set(chance(bolt.id) - 0.5, 0.2, chance(bolt.id, 1) - 0.5).normalize(), 11 * DEGREE * out));
      return;
    }
    node.position.addScaledVector(outOf(bolt, p), travel * out);
    // Two and a half turns are enough to believe in many.
    if (out > 0) node.quaternion.multiply(turn.setFromAxisAngle(Y, out * 2.5 * TAU));
    const lean = (stripped ? 8 : 5 * ramp(0.6, 1, out)) + shiver;
    if (lean !== 0) node.quaternion.multiply(turn.setFromAxisAngle(p.set(chance(bolt.id) - 0.5, 0, chance(bolt.id, 1) - 0.5).normalize(), lean * DEGREE));
  }

  #covered({ spec: { under, kind } }: Part): boolean {
    if (!INSIDE.has(kind)) return false;
    for (const id of under) {
      const part = this.#rig.parts.get(id);
      if (part !== undefined && part.fitted && !part.home.left) return true;
    }
    return false;
  }

  #boltShown({ home, part, missing, turn: now, spec: { head } }: Bolt): boolean {
    if (home.left) return true;
    if (missing) return false;
    // Whoever takes a part off has put its bolts into the tray.
    return head === 'clip' || (part.fitted && !part.home.left) || now > 0.15;
  }

  /** Decides for every piece whether it is drawn, and whether it is still on the car. */
  #show(car: CarState): void {
    this.#shownStale = false;
    const stained = new Set<Part>();
    for (const { home, fitted, spec: { kind } } of this.#rig.allParts) if (!home.left) home.node.visible = fitted || kind === 'clamp';
    for (const one of this.#made.drawn) {
      const { piece, batch, node, part, behind, bolt, seat: from, when } = one;
      one.fits = when === null || when(car, this.#made);
      let shown = shownUnder(node) && one.fits;
      if (part !== null && this.#covered(part)) shown = false;
      if (behind !== null && behind.fitted && !behind.home.left && part?.home.left !== true) shown = false;
      if (bolt !== null && !this.#boltShown(bolt)) shown = false;
      if (bolt !== null) piece.whole = outBy(bolt) > 0.02;
      if (from !== null) shown &&= from.home.left || from.missing || (outBy(from) > 0.05 && from.spec.head === 'nut');
      if (part !== null && shown && piece.name.endsWith('_stain')) stained.add(part);
      batch.show(piece, shown, !this.#onCar(node));
    }
    // A stain is a hair above the finest skin. A simpler one would come through it.
    for (const { piece, part, bolt } of this.#made.drawn) if (part !== null && bolt === null) piece.whole = stained.has(part);
    if (this.#belt !== null) {
      const { belt, part } = this.#belt;
      belt.loose = part.home.left;
      belt.mesh.visible = (this.#detail === 'near' || part.home.left) && shownUnder(part.home.node);
    }
  }

  #onCar(node: Object3D): boolean {
    for (let one: Object3D | null = node; one !== null; one = one.parent) if (one === this.root) return true;
    return false;
  }

  /** The colour of the body. */
  #paint(car: CarState): void {
    if (car.colour !== this.#colour) {
      this.#colour = car.colour;
      const [paint_a, paint_b] = paintOf(car.colour);
      for (const model of this.#models) model.slots = { paint_a, paint_b };
    }
  }

  // ---- Every frame --------------------------------------------------------------------------------

  /** `dt` in seconds. 0 shows the same moment again. */
  update(car: CarState, signals: Signals, dt: number): void {
    const fresh = this.#fresh;
    this.#fresh = false;
    this.#clock += dt;
    for (const one of this.#made.dried.values()) this.#dries(one, car);
    this.#read(car, fresh ? 0 : dt);
    this.#paint(car);
    this.#dress.some(car);
    const near = this.#detail === 'near';
    if (near) {
      this.#rockEngine(car, signals, dt, fresh);
      this.#turn(car, signals, fresh);
      this.#runBelt(car, signals);
      this.#fill(car, dt, fresh);
      if (this.#uncovered()) this.#rockers.update(car, signals.crank);
      const { points } = this.#made;
      if (points !== null && !this.#covered(points.part)) breaks(points, car, signals.crank, this.#spec.engine.cylinders.length);
      this.#water?.update(car, signals.shake.amp, signals.crank, this.#clock);
    }
    // Its switches sit in the doors, and it burns as well as the battery lets it.
    let ajar = false;
    for (const id of this.#doors) ajar ||= this.#hinges.isOpen(id) > AJAR;
    this.#gauges.say('cabin', ajar ? clamp(car.live.volts / 13) ** 3 : 0);
    this.#gauges.update(signals, dt, fresh);
    if (near) this.#fittings.update(car, dt, fresh);
    for (const { slot, mesh } of this.#gauges.lamps) if (slot !== null) mesh.visible &&= this.#rig.parts.get(slot)?.fitted === true;
    if (fresh) this.#springs.settle(near && signals.rpm < 1 ? this.#rocking.force : 0);
    else this.#springs.update(dt, near ? this.#rocking.force : 0);
    // Hands push it down, and so do the road and the brakes.
    const { ride } = signals;
    this.#sprung.position.y = this.#springs.up + (ride.lift.front + ride.lift.rear) / 2;
    this.#sprung.rotation.set(this.#springs.pitch - ride.pitch, 0, this.#springs.roll);
    this.#rollWheels();
    this.#hinges.update(dt, near ? this.#rocking.follower('bonnet')?.angle ?? 0 : 0);

    if (!unseen.on) this.#crowd();
    this.#asks = true;
    this.root.updateMatrixWorld(false);
    this.#asks = false;
    this.at(this.#spec.exhaust.tail, this.#tail);
    this.#gives.update(car, signals, dt, fresh, this.root.matrixWorld, this.#tail, this.#lit);
  }

  /** Whatever models come, and wherever somebody looks from: too many triangles make all of them a little coarser. */
  #crowd(): void {
    const { quality, camera } = this.#stage;
    const { around, over } = MOST[quality];
    const lean = this.#engine === null ? 0 : ramp(LEANS.around, LEANS.over, p.setFromMatrixPosition(this.#engine.node.matrixWorld).distanceTo(camera.position));
    const [most, now] = [mix(around, over, lean), this.triangles];
    if (now > most) this.#crowded = Math.min(6, this.#crowded * 1.08);
    else if (now < most * 0.8 && this.#crowded > 1) this.#crowded = Math.max(1, this.#crowded / 1.08);
  }

  #rollWheels(): void {
    const { turned, steer, now } = this.#rolls;
    if (turned === now.turned && steer === now.steer) return;
    this.#rolls.now = { turned, steer };
    WHEELS.forEach((id, i) => {
      const home = this.#rig.parts.get(id)?.home;
      if (home === undefined || home.left) return;
      const { quaternion } = home.node;
      quaternion.premultiply(turn.setFromAxisAngle(X, -turned));
      if (i < 2) quaternion.premultiply(turn.setFromAxisAngle(Y, steer));
    });
  }

  #uncovered(): boolean {
    const cover = this.#rig.parts.get(this.#spec.engine.cover);
    return cover === undefined || !cover.fitted || cover.home.left;
  }

  #rockEngine({ live, parts }: CarState, { rpm, crank, cyl }: Signals, dt: number, fresh: boolean): void {
    const drive = this.#drive;
    let soft = 0;
    let sag = 0;
    for (const { id, home } of this.#mounts) {
      const mount = parts[id];
      if (mount === undefined) continue;
      const gives = mount.fitted ? clamp(0.5 * ramp(0.35, 1, mount.wear) + ramp(0.1, 0.8, mount.damage)) : 1;
      soft = Math.max(soft, gives);
      // It hangs down on the side where the rubber has torn.
      sag += gives * Math.sign(home.at.x);
    }
    drive.crank = crank;
    drive.rpm = rpm;
    drive.surge = live.surge;
    drive.starter = live.pull;
    drive.soft = soft;
    for (let i = 0; i < drive.push.length; i++) drive.push[i] = cyl[i]?.push ?? 0;
    if (fresh) this.#rocking.settle(drive);
    else this.#rocking.update(drive, dt);
    if (this.#engine !== null) {
      const { node, at } = this.#engine;
      node.position.copy(at);
      node.position.y -= 0.006 * Math.abs(sag);
      node.rotation.set(this.#rocking.pitch, 0, this.#rocking.roll - 0.022 * sag);
    }
    for (const { id, axis, parts: all } of this.#shaking) {
      const angle = this.#rocking.follower(id)?.angle ?? 0;
      for (const { part, reach } of all) {
        if (part.home.left) continue;
        const { node } = part.home;
        turn.setFromAxisAngle(axis, clamp(angle * this.#looser(part), -0.09, 0.09));
        node.quaternion.premultiply(turn);
        node.position.add(p.copy(reach).applyQuaternion(turn).sub(reach));
      }
    }
    if (rpm < 60) return;
    for (const bolt of this.#rig.allBolts) {
      const out = outBy(bolt);
      if (out < 0.25 || bolt.missing) continue;
      this.#threads(bolt, 6 * out * (0.4 + Math.min(1, 6 * Math.abs(this.#rocking.roll))) * Math.sin(TAU * (3 * crank + chance(bolt.id, 2))));
    }
  }

  /** Tin that has lost a bolt rattles three times as far. */
  #looser({ bolts }: Part): number {
    let [n, out] = [0, 0];
    for (const bolt of bolts) {
      n++;
      out += outBy(bolt);
    }
    return n === 0 ? 1 : 1 + (2 * out) / n;
  }

  /** Metres that a hand can rock what sits on this bearing. */
  #play(car: CarState, slot: SlotId | null): number {
    const own = slot === null ? undefined : car.parts[slot];
    if (own === undefined || own.damage < 0.12) return 0;
    return ((kinds[own.kind]?.rocks ?? 0) * own.damage) / 1000;
  }

  #turn(car: CarState, { rpm, crank, belt }: Signals, fresh: boolean): void {
    // The crank counts to two and starts again. What only creeps must not jump back with it.
    this.#round = fresh ? crank : this.#round + wrap(crank - this.#round, 2);
    for (const { spinner, part, by, ratio, bearing, rim } of this.#made.turning) {
      if (part !== null && part.home.left) continue;
      const speed = (rpm / 60) * ratio * (by === 'belt' ? 1 - belt.slip : 1);
      const turns = by === 'belt' ? belt.turns * ratio : this.#round * ratio;
      const play = this.#play(car, bearing);
      if (play === 0) {
        spinner.show(turns, speed, null, null);
        continue;
      }
      // The balls go round at half the speed of the shaft, and it leans to wherever they have gone.
      const angle = TAU * 0.4 * turns;
      const much = speed > 0.05 ? 1 : 0.35;
      const hand = this.#rocked.get(bearing as SlotId) ?? 0;
      off.set(Math.cos(angle) * 0.3 * much, Math.sin(angle) * 0.3 * much - 0.15, 0).multiplyScalar(play);
      off.y += 0.4 * hand * play;
      // As far at the rim as a hand could rock it, and three times that for the eye.
      p.set(-Math.sin(angle) * much - hand, Math.cos(angle) * much, 0);
      const tilt = p.length();
      lean.setFromAxisAngle(p.divideScalar(Math.max(1e-6, tilt)), ((3 * play) / rim) * tilt);
      spinner.show(turns, speed, off, lean);
    }
  }

  #runBelt(car: CarState, { rpm, belt: { turns, slip, tension, wet } }: Signals): void {
    if (this.#belt === null) return;
    const { belt, part, state } = this.#belt;
    const own = car.parts[part.id];
    if (own === undefined || !belt.mesh.visible) return;
    for (const { pulley, node } of this.#pulleys) this.#groove(pulley, node, part);
    state.turns = turns;
    state.speed = (rpm / 60) * (1 - slip);
    state.tension = tension;
    state.slip = slip;
    state.frayed = own.damage;
    const { soot = 0 } = car.grime[part.spec.region] ?? {};
    belt.look(ramp(0.25, 0.6, own.wear), soot, wet);
    belt.run(state);
  }

  /** Where the groove of a pulley is and how it leans, in the space of the belt. Every pulley turns round its own Z. */
  #groove(pulley: Standing, node: Object3D, { home }: Part): void {
    p.copy(node.position);
    shaft.set(0, 0, 1).applyQuaternion(node.quaternion);
    // Up to the engine, on which the belt hangs, too.
    for (let one = node.parent; one !== null && one !== home.parent; one = one.parent) {
      p.applyQuaternion(one.quaternion).add(one.position);
      shaft.applyQuaternion(one.quaternion);
    }
    pulley.x = p.x - home.at.x;
    pulley.y = p.y - home.at.y;
    pulley.z = p.z - home.at.z;
    pulley.leanX = shaft.x / shaft.z;
    pulley.leanY = shaft.y / shaft.z;
  }

  /** Water in the hoses: how much, and how hard it presses. */
  #fill(car: CarState, dt: number, fresh: boolean): void {
    const { live: { water }, fluids: { coolant } } = car;
    const empty = 1 - ramp(0.3, 0.75, coolant.level);
    const { opens } = this.#spec.cooling;
    for (const { hose, shape, slot, look } of this.#made.hoses) {
      const own = car.parts[slot];
      if (own === undefined) continue;
      const tight = own.fitted ? clamp(water / opens, 0, 1.25) : 0;
      look.tight = fresh ? tight : ease(look.tight, tight, dt, 0.3);
      look.empty = own.fitted ? empty : 0.4;
      look.perished = ramp(0.4, 1, own.wear);
      look.crust = car.grime[this.#spec.slots[slot]?.region ?? '']?.crust ?? 0;
      hose.show(shape, look);
    }
  }

  dispose(): void {
    for (const batch of this.#made.batches) batch.dispose();
    for (const { spinner } of this.#made.turning) spinner.dispose();
    this.#belt?.belt.dispose();
    this.#gauges.dispose();
    this.#water?.dispose();
    for (const { home } of [...this.#rig.allParts, ...this.#rig.allBolts]) if (home.left) home.node.removeFromParent();
    for (const model of this.#models) model.dispose();
    this.root.removeFromParent();
  }
}

const eye = {} as { -readonly [K in keyof Eye]: Eye[K] };
const [X, Y] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0)];
const [p, off, shaft] = [new Vector3(), new Vector3(), new Vector3()];
const [turn, lean] = [new Quaternion(), new Quaternion()];

/** One part of a batch as a mesh of its own. */
function cut(whole: BufferGeometry, { from, spans }: Assembly['drawn'][number]['piece']): BufferGeometry {
  const span = spans[0] as { from: number; count: number };
  const index = whole.index as BufferAttribute;
  let last = from;
  const corners = Uint32Array.from({ length: span.count }, (_, i) => {
    const v = index.getX(span.from + i);
    last = Math.max(last, v);
    return v - from;
  });
  const geometry = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'mat', 'mask']) {
    const { array, itemSize, normalized } = whole.getAttribute(name) as BufferAttribute;
    geometry.setAttribute(name, new BufferAttribute(array.slice(from * itemSize, (last + 1) * itemSize), itemSize, normalized));
  }
  geometry.setIndex(new BufferAttribute(corners, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
