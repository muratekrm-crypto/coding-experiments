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
import { TOWEL, clothShape, curlShape, dishShape, studShape } from './things.ts';
import type { Towel } from './things.ts';
import { Heights } from './heights.ts';
import { Tris } from './tris.ts';

/** What gives way under a load as one. */
export type Mount = 'engine' | 'radiator';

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
}

export interface Spot {
  /** Name of the bolt in the pack and in the machine. */
  readonly id: string;
  readonly size: number;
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

export const EYE = { at: [0, 1.34, -2.08], to: [-0.1, 0.68, -1.6], fov: 46 } as const;
/** Where the player looks and where their right goes in the world, seen from the front of the car. */
export const AHEAD = new Vector3(...EYE.to).sub(new Vector3(...EYE.at)).normalize();
export const RIGHT = AHEAD.clone().cross(new Vector3(0, 1, 0)).normalize();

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
  readonly object: Mesh;
  readonly nut: boolean;
  readonly head: number;
  readonly wide: number;
  /** Length of the shank. */
  readonly long: number;
  readonly thick: number;
  /** What is seen of a thread that has gone: a curl of metal beside the head, which it holds up on that side. */
  readonly curl: Mesh;
  readonly crooked: Quaternion;
}

/** Something on rubber: leans under a load and rings when it goes. */
class Mounted {
  readonly object = new Object3D();
  /** What it does by itself, on top of that: a running engine. Metres, and how far it rolls about the crank. */
  readonly shake = new Vector3();
  roll = 0;
  readonly #rest: Vector3;
  readonly #swing = [new Wobble(), new Wobble(), new Wobble()] as const;
  readonly #beat: readonly [number, number];
  readonly #give: number;

  constructor(name: Mount, rest: Vector3) {
    this.object.name = name;
    this.#rest = rest.clone();
    this.object.position.copy(rest);
    this.#beat = SWING[name];
    this.#give = GIVE[name];
  }

  /** `push` is a direction as long as the load. */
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

  get moved(): number {
    return this.#swing.reduce((sum, { value }) => sum + Math.abs(value), 0);
  }
}

export class Bay {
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
      const one = new Mesh(mergeStill(parts, book), material);
      one.name = name;
      return one;
    };

    const bolts = new Set(SPOTS.map(({ id }) => `bolt:${id}`));
    const mounted = { engine: bay.node('engine'), radiator: bay.node('slot:radiator') } as const;
    const turns = new Set(bay.pack.nodes.filter(({ props }) => props.spins === 'z').map(({ name }) => name));
    const skip = (name: string) => bolts.has(name) || turns.has(name) || name === 'slot:alternator' || name === 'slot:belt';
    const rest = bay.pack.nodes.filter(({ parent }) => parent < 0).map(({ name }) => name).filter((name) => name !== 'engine' && name !== 'slot:radiator');

    this.mounts = { engine: new Mounted('engine', mounted.engine.position), radiator: new Mounted('radiator', mounted.radiator.position) };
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
    this.alternatorShape = mergeStill(bay.parts(bay.below('slot:alternator', (name) => bolts.has(name)), alternator), book);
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
      const frame = home === this.alternator ? alternator : mounted[spot.mount];
      new Matrix4().multiplyMatrices(frame.matrixWorld.clone().invert(), node.matrixWorld).decompose(hole.position, hole.quaternion, new Vector3());
      home.add(hole);
      const nut = min.y > -0.002;
      if (nut) hole.add(this.#stud(own, max.x * 0.5, max.y));
      const object = new Mesh(geometry, own);
      object.name = spot.id;
      stage.join(object);
      const [wide, long] = [(max.x - min.x) / 2, Math.max(0, -min.y)];
      return { spot, hole, object, nut, head: max.y, wide, long, thick: spot.size * 0.00031, ...this.#gone(own, hole, node.matrixWorld, wide, long) };
    });
    this.tris = new Tris([...solid, ...car]);
    for (const { object } of Object.values(this.mounts)) stage.join(object);

    this.dish = new Mesh(dishShape(), own);
    this.dish.name = 'dish';
    this.dish.position.set(DISH_AT.x, this.#highest(DISH_AT.x, DISH_AT.z, DISH_RADIUS) + 0.0018, DISH_AT.z);
    stage.join(this.dish);
    this.heights = new Heights([this.tris, new Tris(bay.parts(bay.below('slot:alternator'), null))], this.dish.position);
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
    cloth.geometry = this.#cloth(cloth.position, turn, towel);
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

  /** Up and to the left of the head, where whoever leans in sees it. A long one can't lean as far. */
  #gone(material: Mesh['material'], hole: Object3D, stands: Matrix4, wide: number, long: number): { readonly curl: Mesh; readonly crooked: Quaternion } {
    const [out, away] = [new Vector3(0, 1, 0), new Vector3(0, 1, 0).addScaledVector(RIGHT, -0.7).addScaledVector(AHEAD, -0.5)];
    away.transformDirection(stands.clone().invert()).setY(0).normalize();
    const curl = new Mesh(curlShape(), material);
    curl.name = 'curl';
    curl.visible = false;
    curl.position.copy(away).multiplyScalar(wide * 0.8).addScaledVector(out, 0.0008);
    curl.quaternion.setFromUnitVectors(out, away.clone().multiplyScalar(0.8).addScaledVector(out, 0.6).normalize());
    hole.add(curl);
    const degrees = Math.min(GONE.leans, (GONE.leans * GONE.short) / Math.max(1e-4, long));
    return { curl, crooked: new Quaternion().setFromAxisAngle(out.clone().cross(away), -degrees * DEGREE) };
  }

  /** The highest point of still metal in a round patch. */
  #highest(x: number, z: number, r: number): number {
    let most = 0;
    for (let i = -r; i <= r; i += 0.004) for (let j = -r; j <= r; j += 0.004) {
      if (Math.hypot(i, j) > r) continue;
      const hit = this.tris.cast(new Vector3(x + i, 1, z + j), new Vector3(0, -1, 0), 0.4);
      if (hit !== null) most = Math.max(most, 1 - hit);
    }
    return most;
  }

  /** The cloth lies on whatever is under it, but bridges the gaps. */
  #cloth(middle: Vector3, turn: number, towel: Towel): BufferGeometry {
    const known = new Map<string, number>();
    const [across, along] = [Math.cos(turn), Math.sin(turn)];
    const at = (x: number, z: number): number => {
      const [i, j] = [Math.round(x / 0.012), Math.round(z / 0.012)];
      let high = known.get(`${i} ${j}`);
      if (high === undefined) {
        const [a, b] = [i * 0.012, j * 0.012];
        known.set(`${i} ${j}`, (high = Math.max(0.797, this.#highest(middle.x + a * across + b * along, middle.z - a * along + b * across, 0.012))));
      }
      return high;
    };
    return clothShape(CLOTH.wide, CLOTH.deep, (x, z) => {
      let sum = 0;
      let much = 0;
      // Towards the higher ones, as cloth hangs from what it touches.
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const high = at(x + i * 0.012, z + j * 0.012);
        const pull = Math.exp((high - 0.8) * 250);
        sum += high * pull;
        much += pull;
      }
      return sum / much;
    }, towel);
  }
}

/** So far to the player's right, up and ahead, as the world counts. */
export function leanBy([right, up, ahead]: readonly [number, number, number], into: Vector3): Vector3 {
  return into.set(0, up, ahead).addScaledVector(RIGHT, right);
}

/** The way of the handle at an angle: 0 to the player's right, growing anticlockwise as one looks at the bolt. */
export function alongAt(out: Vector3, degrees: number, into = new Vector3()): Vector3 {
  const right = into.copy(RIGHT).addScaledVector(out, -RIGHT.dot(out)).normalize();
  return right.applyQuaternion(new Quaternion().setFromAxisAngle(out, degrees * DEGREE));
}
