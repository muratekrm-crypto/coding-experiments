/**
 * The place where the hands work: the open front of a car from its packs, with everything still in
 * three meshes and everything a hand can move as an object of its own.
 */
import { Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { SceneMaterial } from '../world/render/materials.ts';
import { mergeStill } from '../world/render/merge.ts';
import type { StillPart } from '../world/render/merge.ts';
import { SHOWN_LATER } from '../world/render/model.ts';
import { UNPAINTED } from '../world/render/palette.ts';
import type { Stage } from '../world/render/stage.ts';
import { DISH_RADIUS } from './dish.ts';
import type { Side } from './limb.ts';
import { GIVE, GONE, SWING } from './feel.ts';
import { Wobble } from './ease.ts';
import type { Model } from './model.ts';
import { Once } from './once.ts';
import { AHEAD, DEEP, RIGHT } from './stand.ts';
import { TOWEL, curlShape, dishShape, studShape } from './things.ts';
import type { Towel } from './things.ts';
import { Heights } from './heights.ts';
import { clothOver, highest } from './tray.ts';
import { Tris } from './tris.ts';
import type { Metal } from './tris.ts';

export { AHEAD, EYE, RIGHT } from './stand.ts';

/** What gives way under a load as one. */
export type Mount = 'engine' | 'radiator' | 'body';

export interface Grip {
  /** Between which angles the handle has room, see `alongAt`. */
  readonly arc: readonly [number, number];
  /**
   * Moves the shoulder outwards, up and ahead, so that the sleeve stays out of the car. It leaves the
   * picture near its own lower corner, or low at its own side, as the arm of whoever looks does.
   */
  readonly lean: readonly [number, number, number];
  /** Where the elbow goes, see `elbowTo` in `arm.ts`. */
  readonly elbow: number;
  /** What fits on there, if it isn't a ring spanner of its size: a socket on a long bar, see `LONG`. */
  readonly tool?: number;
}

export interface Spot {
  /** Name of the bolt in the pack and in the machine. */
  readonly id: string;
  readonly size: number;
  /** Bolts of one kind are done alike. Left out, they are all of one. */
  readonly kind?: string;
  readonly mount: Mount;
  /** For the hands that may do it. One in the middle is for either, so a line doesn't change hands twice. */
  readonly grips: { readonly [side in Side]?: Grip };
  readonly seized?: boolean;
  readonly tired?: boolean;
}

const DEGREE = Math.PI / 180;

/** The bolts of the bench. Arcs were looked for with `tests/hands/clearance.ts`. */
export const SPOTS: readonly Spot[] = [
  { id: 'radiator_bolt_1', size: 10, mount: 'radiator', grips: { right: { arc: [32, 74], lean: [0.1, 0.1, 0.12], elbow: -45 } } },
  { id: 'radiator_bolt_2', size: 10, mount: 'radiator', grips: { left: { arc: [104, 148], lean: [0.2, 0.1, 0.24], elbow: -45 } }, tired: true },
  { id: 'housing_bolt_1', size: 13, mount: 'engine', grips: { right: { arc: [-26, 34], lean: [0.2, 0.1, -0.1], elbow: -60 } } },
  { id: 'shield_screw_1', size: 10, mount: 'engine', grips: { left: { arc: [152, 202], lean: [0.2, -0.1, 0.24], elbow: -60 } } },
  { id: 'alt_arm', size: 13, mount: 'engine', grips: { right: { arc: [28, 86], lean: [0.1, 0.1, 0], elbow: -20 } } },
  { id: 'alt_pivot', size: 17, mount: 'engine', grips: { right: { arc: [0, 45], lean: [-0.1, 0.35, -0.1], elbow: 60 } }, seized: true },
];

/**
 * The dish stands on whatever is highest there: beside the fan, so that belt, fan and pulleys lie open in the picture,
 * and between the hose and the bolt of the radiator.
 */
const DISH_AT = { x: 0.09, z: -1.81 } as const;
export const CLOTH = { at: new Vector3(-0.445, 0, -1.79), wide: 0.27, deep: 0.135 } as const;

/** How somebody has put things down here before the work began. Nobody does it twice alike. */
export interface Laid {
  /** Metres from where the cloth usually lies, and how far it is turned. */
  readonly cloth: { readonly x: number; readonly z: number; readonly turn: number; readonly towel: Towel };
  readonly dish: { readonly turn: number };
}
const USUAL: Laid = { cloth: { x: 0, z: 0, turn: 0, towel: TOWEL }, dish: { turn: 0 } };

/** One bolt or nut of the bench, in the pack's words. */
export interface BoltPart {
  readonly spot: Spot;
  /** Moves with what the bolt is screwed into. */
  readonly hole: Object3D;
  /** The bolt itself. Its +y points out of the thread, 0 is under the head. */
  readonly object: Object3D;
  readonly nut: boolean;
  readonly head: number;
  readonly wide: number;
  /** Length of the shank. */
  readonly long: number;
  readonly thick: number;
  /** What is seen of a thread that has gone: a curl of metal beside the head, which it holds up on that side. */
  readonly curl: Object3D;
  readonly crooked: Quaternion;
  /** Metres it comes up on its thread on the way from tight to out, for one that shows how loose it is, and turns it makes meanwhile. */
  readonly comes?: number;
  readonly winds?: number;
  /** Metres above its seat where its tool sits. Left out: a ring round the middle of its head. */
  readonly sits?: number;
  /** A clip stays where it is and only lets go: it is never looser than this. */
  readonly keeps?: number;
}

/** Something that gives a little under whoever pulls at it. */
export interface Giving {
  readonly object: Object3D;
  /** How far it is from where it rests, in metres. */
  readonly moved: number;
  /** `push` is a direction as long as the load. */
  step(dt: number, push: Vector3): void;
  knock(push: Vector3): void;
}

/** What hands ask of the place they work at, whoever has built it. */
export interface Bench {
  readonly bolts: readonly BoltPart[];
  readonly mounts: Readonly<Record<Mount, Giving>>;
  readonly tris: Metal;
  /** What lies there for bolts, and what for hands and parts. */
  readonly dish: Mesh;
  readonly cloth: Mesh;
  /** What goes round while an engine runs. */
  readonly turning: ReadonlyMap<string, Object3D>;
}

/** Something on rubber: leans under a load and rings when it goes. */
export class Mounted implements Giving {
  readonly object = new Object3D();
  /** What it does by itself, on top of that: a running engine. Metres, and how far it rolls about the crank. */
  readonly shake = new Vector3();
  roll = 0;
  readonly #rest: Vector3;
  readonly #swing = [new Wobble(), new Wobble(), new Wobble()] as const;
  readonly #beat: readonly [number, number];
  readonly #give: number;

  constructor(name: Mount, rest = new Vector3()) {
    this.object.name = name;
    this.#rest = rest.clone();
    this.object.position.copy(rest);
    this.#beat = SWING[name];
    this.#give = GIVE[name];
  }

  step(dt: number, push: Vector3): void {
    const [x, y, z] = this.#swing;
    const [beat, calm] = this.#beat;
    x.step(dt, push.x * this.#give, beat, calm);
    y.step(dt, push.y * this.#give * 0.6, beat * 1.25, calm);
    z.step(dt, push.z * this.#give, beat * 1.1, calm);
    this.object.position.set(x.value, y.value, z.value).add(this.#rest).add(this.shake);
    // It turns a little about its feet as well, which is most of what one sees at the top.
    this.object.rotation.set(z.value * 0.9, 0, -x.value * 0.9 + this.roll);
  }

  knock(push: Vector3): void {
    this.#swing.forEach((swing, i) => { swing.velocity += push.getComponent(i); });
  }

  /** As if nobody had ever touched it. */
  still(): void {
    for (const swing of this.#swing) swing.value = swing.velocity = 0;
    this.object.position.copy(this.#rest);
    this.object.quaternion.identity();
  }

  get moved(): number {
    return this.#swing.reduce((sum, { value }) => sum + Math.abs(value), 0);
  }
}

const shapes = new Once<BufferGeometry>();
const heaps = new Once<Tris>();
const trisOf = (parts: readonly StillPart[]): Tris => heaps.get(parts, null, () => new Tris(parts));

export class Bay implements Bench {
  readonly mounts: Readonly<Record<Mount, Mounted>>;
  readonly bolts: readonly BoltPart[];
  readonly alternator = new Object3D();
  readonly alternatorMesh: Mesh;
  /** All of it, its pulley too, for whoever has to know how big it is. */
  readonly alternatorShape: BufferGeometry;
  /** Where the alternator turns, in the space of the engine. */
  readonly pivot: Vector3;
  /** All still metal, for whoever has to know what is where. */
  readonly tris: Tris;
  readonly heights: Heights;
  readonly dish: Mesh;
  readonly cloth: Mesh;
  /** Height of the cloth in its middle. */
  clothTop = 0;
  /** What goes round with the engine about its own z axis, by its name in the pack. */
  readonly turning: ReadonlyMap<string, Object3D>;
  /** What the car wears. Its `slots` paint it, and whatever else is made of this. */
  readonly paint: SceneMaterial;

  /**
   * `leave` names what isn't there, or what the scene draws itself: a window that is wound down. `shut`
   * names doors that stay shut. `apart` names what the scene draws, with everything that hangs on it,
   * because it moves: to the hands it is there all the same.
   */
  constructor(stage: Stage, bay: Model, body: Model, leave: ReadonlySet<string> = new Set(), shut: readonly string[] = [], apart: readonly string[] = []) {
    body.pose('open');
    for (const door of shut) body.rest(door);
    const { materials, book } = stage;
    const still = materials.set({ still: true });
    const own = materials.set();
    this.paint = materials.set({ still: true, slots: { ...bay.pack.slots, ...body.pack.slots } });
    const mesh = (name: string, parts: readonly StillPart[], material = still): Mesh => {
      const one = new Mesh(shapes.get(parts, book, () => mergeStill(parts, book)), material);
      one.name = name;
      return one;
    };

    const bolts = new Set(SPOTS.map(({ id }) => `bolt:${id}`));
    const mounted = { engine: bay.node('engine'), radiator: bay.node('slot:radiator') } as const;
    const turns = new Set(bay.pack.nodes.filter(({ props }) => props.spins === 'z').map(({ name }) => name));
    const skip = (name: string) => bolts.has(name) || turns.has(name) || name === 'slot:alternator' || name === 'slot:belt';
    const rest = bay.pack.nodes.filter(({ parent }) => parent < 0).map(({ name }) => name).filter((name) => name !== 'engine' && name !== 'slot:radiator');

    this.mounts = { engine: new Mounted('engine', mounted.engine.position), radiator: new Mounted('radiator', mounted.radiator.position), body: new Mounted('body') };
    const solid: StillPart[] = [];
    for (const name of ['engine', 'radiator'] as const) {
      const names = bay.below(mounted[name].name, skip);
      this.mounts[name].object.add(mesh(`${name} still`, bay.parts(names, mounted[name])));
      solid.push(...bay.parts(names, null));
    }
    const shown = body.pack.nodes.map(({ name }) => name).filter((name) => !leave.has(name) && !SHOWN_LATER.test(name));
    const swings = new Set(apart.flatMap((name) => body.below(name)));
    const metal = [...rest.flatMap((name) => bay.parts(bay.below(name), null)), ...body.parts(shown.filter((name) => !swings.has(name)), null)];
    const car = [...metal, ...body.parts(shown.filter((name) => swings.has(name)), null)];
    stage.join(mesh('car', metal.map((part) => ({ ...part, slots: UNPAINTED })), this.paint), { still: true, mirrored: true });
    const glass = body.parts(shown, null, 'glass');
    stage.join(mesh('glass', glass, materials.glass({ tint: 0.2, clean: 0.6 })), { casts: false });

    // The alternator comes off, so it's a thing of its own that turns about its lower bolt.
    const alternator = bay.node('slot:alternator');
    this.pivot = alternator.position.clone();
    this.alternator.name = 'alternator';
    this.alternator.position.copy(this.pivot);
    this.alternatorMesh = mesh('alternator body', bay.parts(bay.below('slot:alternator', (name) => bolts.has(name) || turns.has(name)), alternator), own);
    const whole = bay.parts(bay.below('slot:alternator', (name) => bolts.has(name)), alternator);
    this.alternatorShape = shapes.get(whole, book, () => mergeStill(whole, book));
    this.alternator.add(this.alternatorMesh);
    this.mounts.engine.object.add(this.alternator);

    this.turning = new Map([...turns].map((name) => {
      const node = bay.node(name);
      const parts = bay.parts(bay.below(name), node);
      const wheel = mesh(name, parts, own);
      const ofAlternator = name.startsWith('alternator');
      const [home, frame] = ofAlternator ? [this.alternator, alternator] : [this.mounts.engine.object, mounted.engine];
      new Matrix4().multiplyMatrices(frame.matrixWorld.clone().invert(), node.matrixWorld).decompose(wheel.position, wheel.quaternion, new Vector3());
      home.add(wheel);
      // A hand may bump into them all the same.
      if (!ofAlternator) solid.push(...bay.parts(bay.below(name), null));
      return [name, wheel];
    }));

    this.bolts = SPOTS.map((spot) => {
      const name = `bolt:${spot.id}`;
      const node = bay.node(name);
      const geometry = bay.geometry(name);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      const hole = new Object3D();
      hole.name = `${spot.id} hole`;
      const home = spot.id.startsWith('alt_') ? this.alternator : this.mounts[spot.mount].object;
      const frame = home === this.alternator ? alternator : mounted[spot.mount as 'engine' | 'radiator'];
      new Matrix4().multiplyMatrices(frame.matrixWorld.clone().invert(), node.matrixWorld).decompose(hole.position, hole.quaternion, new Vector3());
      home.add(hole);
      const nut = min.y > -0.002;
      if (nut) hole.add(this.#stud(own, max.x * 0.5, max.y));
      const object = new Mesh(geometry, own);
      object.name = spot.id;
      stage.join(object);
      const [wide, long] = [(max.x - min.x) / 2, Math.max(0, -min.y)];
      return { spot, hole, object, nut, head: max.y, wide, long, thick: spot.size * 0.00031, ...goneIn(own, hole, node.matrixWorld, wide, long) };
    });
    this.tris = trisOf([...solid, ...car]);
    for (const { object } of Object.values(this.mounts)) stage.join(object);

    this.dish = new Mesh(dishShape(), own);
    this.dish.name = 'dish';
    this.dish.position.set(DISH_AT.x, highest(this.tris, DISH_AT.x, DISH_AT.z, DISH_RADIUS) + 0.0018, DISH_AT.z);
    stage.join(this.dish);
    this.heights = new Heights([this.tris, trisOf(bay.parts(bay.below('slot:alternator'), null))], this.dish.position);
    this.cloth = new Mesh<BufferGeometry>(undefined, own);
    this.cloth.name = 'cloth';
    this.lay(USUAL);
    stage.join(this.cloth);
    stage.scene.updateMatrixWorld(true);
  }

  /** Puts dish and cloth down as somebody else would. What has been wiped into the cloth is gone with it: it is another one. */
  lay({ cloth: { x, z, turn, towel }, dish }: Laid): void {
    this.dish.rotation.y = dish.turn;
    const { cloth } = this;
    cloth.position.set(CLOTH.at.x + x, 0, CLOTH.at.z + z);
    cloth.rotation.y = turn;
    cloth.geometry.dispose();
    cloth.geometry = clothOver(this.tris, cloth.position, turn, CLOTH, towel);
    const lies = cloth.geometry.getAttribute('position');
    this.clothTop = 0;
    for (let i = 0; i < lies.count; i++) if (Math.abs(lies.getX(i)) < 0.05 && Math.abs(lies.getZ(i)) < 0.05) this.clothTop = Math.max(this.clothTop, lies.getY(i));
    cloth.updateMatrixWorld();
    this.dish.updateMatrixWorld();
  }

  #stud(material: Mesh['material'], r: number, high: number): Mesh {
    const long = high * 1.6;
    const stud = new Mesh(studShape(r, long), material);
    stud.position.y = long / 2 - 0.002;
    return stud;
  }
}

let curled: BufferGeometry | undefined;
/** What a thread that has gone looks like: a curl up and to the left of the head, where whoever leans in sees it, and the way it hangs. A long one can't lean as far. */
export function goneIn(material: Mesh['material'], hole: Object3D, stands: Matrix4, wide: number, long: number): { readonly curl: Mesh; readonly crooked: Quaternion } {
  const [out, away] = [new Vector3(0, 1, 0), new Vector3(0, 1, 0).addScaledVector(RIGHT, -0.7).addScaledVector(AHEAD, -0.5)];
  away.transformDirection(stands.clone().invert()).setY(0).normalize();
  const curl = new Mesh((curled ??= curlShape()), material);
  curl.name = 'curl';
  curl.visible = false;
  curl.position.copy(away).multiplyScalar(wide * 0.8).addScaledVector(out, 0.0008);
  curl.quaternion.setFromUnitVectors(out, away.clone().multiplyScalar(0.8).addScaledVector(out, 0.6).normalize());
  hole.add(curl);
  const degrees = Math.min(GONE.leans, (GONE.leans * GONE.short) / Math.max(1e-4, long));
  return { curl, crooked: new Quaternion().setFromAxisAngle(out.clone().cross(away), -degrees * DEGREE) };
}

/** So far to the player's right, up and ahead, as the world counts. */
export function leanBy([right, up, ahead]: readonly [number, number, number], into: Vector3): Vector3 {
  return into.set(0, up, 0).addScaledVector(DEEP, ahead).addScaledVector(RIGHT, right);
}

/** The way of the handle at an angle: 0 to the player's right, growing anticlockwise as one looks at the bolt. */
export function alongAt(out: Vector3, degrees: number, into = new Vector3()): Vector3 {
  const right = into.copy(RIGHT).addScaledVector(out, -RIGHT.dot(out)).normalize();
  return right.applyQuaternion(new Quaternion().setFromAxisAngle(out, degrees * DEGREE));
}
