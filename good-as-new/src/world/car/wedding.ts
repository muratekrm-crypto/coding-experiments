/**
 * A car on its way from a wedding: the ribbon, the bows, the cards over its plates, and the five tins behind it.
 *
 *     const wedding = new Wedding(view.root, await models.load('keklik_wedding'), await models.load('keklik_body'));
 *     stage.join(wedding.model);               // for light and shadow, and then back to the car it is tied to
 *     view.root.add(wedding.model);
 *     wedding.onClank = (tin, hard, at) => …;
 *     wedding.update(dt);                      // every frame, after the car
 *
 * All of it is one piece on bones, so it is drawn in one go. What is tied to a part goes where that part goes: the
 * ribbon opens with the bonnet, and leaves with it. The tins hang on strings of their own. They lie on the road while
 * the car stands, are dragged and jump when it rolls, and knock against each other. Each can be cut off (`cut`), taken
 * (`hold`, `take`) and pushed by a cat (`paw`).
 */
import { Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import type { Object3D, SkinnedMesh } from 'three';
import type { Model, Mould } from '../render/model.ts';

/** What the pack says on its one piece. */
interface Props {
  /** A bone, and the node of the car it goes along with. */
  readonly on: Readonly<Record<string, string>>;
  readonly knots: number;
  readonly tins: readonly { readonly name: string; readonly at: readonly [number, number, number]; readonly long: number; readonly r: number; readonly tall: number; readonly yaw: number }[];
}

export type TinState = 'tied' | 'cut' | 'gone';

/** A place that keeps its own pace, as ropes have been done since there have been games. */
interface Point {
  readonly at: Vector3;
  readonly was: Vector3;
}

interface Tin {
  readonly name: string;
  readonly r: number;
  readonly tall: number;
  readonly long: number;
  /** The side of it that comes to lie on top, as it was modelled. */
  readonly face: Vector3;
  /** Where its string is tied, on the car as it was modelled. */
  readonly tied: Vector3;
  /** From the loop on the bumper down to the tin, which hangs on the last one. */
  readonly string: readonly Point[];
  /** The other end of the tin. */
  readonly foot: Point;
  readonly bones: readonly Object3D[];
  readonly rests: readonly Matrix4[];
  /** How the tin is turned, from how it was modelled. */
  readonly turn: Quaternion;
  state: TinState;
  /** Metres it has been dragged since it last hit something in the road, and how far the next one is. */
  dragged: number;
  next: number;
  /** Seconds since one last heard it. */
  quiet: number;
}

const STEP = 1 / 120;
const ROUNDS = 10;
const GRAVITY = 9.81;
/** Tin on asphalt: how much of a fall it gives back, and how hard the road holds it. */
const BOUNCE = 0.34;
const ROUGH = 0.55;
/** The share of its way back onto its flat side that a tin goes in a second. */
const RIGHTS = 7;
const UP = new Vector3(0, 1, 0);
/** Further than this in one frame, and somebody has put the car somewhere else. */
const FAR = 1.5;
/** Slower than this, metres in a second, for half a second: it lies. */
const SLOW = 0.02;
const RESTS = 0.5;
/** Knocks one can't hear, metres in a second. */
const SOFT = 0.12;

export class Wedding {
  /** In the space of the car. Its colours are its own. */
  readonly model: Model;
  /** A tin has hit the road or another tin: which one, how fast in metres in a second, and where in the world. */
  onClank: ((tin: number, hard: number, at: Vector3) => void) | null = null;
  readonly #root: Object3D;
  readonly #mesh: SkinnedMesh;
  readonly #followers: readonly { readonly bone: Object3D; readonly rest: Matrix4; readonly node: Object3D; readonly back: Matrix4 }[];
  readonly #bumper: { readonly node: Object3D; readonly back: Matrix4 };
  readonly #tins: readonly Tin[];
  readonly #hands = new Map<number, Vector3>();
  readonly #place = new Matrix4();
  #owed = 0;
  #still = 0;
  #lies = false;
  #seed = 7;

  /** `body` is the pack of the car itself: it knows where everything is while the car is shut. */
  constructor(root: Object3D, mould: Mould, body: Mould) {
    this.#root = root;
    this.model = mould.make();
    root.add(this.model);
    this.#mesh = this.model.meshOf('wedding') as unknown as SkinnedMesh;
    const { on, tins } = this.model.props('wedding') as unknown as Props;
    const places = mould.places();
    const rests = new Map(mould.pack.nodes.map(({ name }, i) => [name, places[i] as Matrix4]));
    const shut = shutPlaces(body);
    const nodeOf = (name: string): { node: Object3D; back: Matrix4 } => {
      const node = root.getObjectByName(name);
      const place = shut.get(name);
      if (node === undefined || place === undefined) throw new Error(`There is no "${name}" on this car to tie a ribbon to`);
      return { node, back: place.clone().invert() };
    };
    this.#followers = Object.entries(on).map(([bone, name]) => ({ bone: this.model.find(`bone:${bone}`), rest: rests.get(`bone:${bone}`) as Matrix4, ...nodeOf(name) }));
    this.#bumper = nodeOf(on.bumper as string);
    const point = (): Point => ({ at: new Vector3(), was: new Vector3() });
    this.#tins = tins.map(({ name, at, long, r, tall, yaw }, i) => {
      const names = this.model.mould.pack.nodes.map((node) => node.name).filter((node) => node.startsWith(`bone:tie_${i}_`) || node === `bone:tin_${i}`);
      return {
        name, r, tall, long, face: new Vector3(0, 0, 1).applyAxisAngle(UP, (yaw * Math.PI) / 180), tied: new Vector3(...at), string: names.slice(1).map(point), foot: point(),
        bones: names.map((node) => this.model.find(node)), rests: names.map((node) => rests.get(node) as Matrix4), turn: new Quaternion(),
        state: 'tied', dragged: 0, next: 0.1, quiet: 1,
      };
    });
  }

  // ---- What one can do to them

  get tins(): readonly { readonly name: string; readonly state: TinState }[] {
    return this.#tins;
  }

  /** The middle of a tin, in the world: for a hand, a pair of scissors, a cat. */
  at(tin: number, out = new Vector3()): Vector3 {
    const one = this.#tin(tin);
    return out.copy(last(one).at).add(one.foot.at).multiplyScalar(0.5);
  }

  /** Where its string is tied. */
  loop(tin: number, out = new Vector3()): Vector3 {
    return out.copy(this.#tin(tin).tied).applyMatrix4(this.#placeOf(this.#bumper));
  }

  /** Through with the string. It falls and stays where it falls, although the car goes. */
  cut(tin: number): void {
    const one = this.#tin(tin);
    if (one.state === 'tied') one.state = 'cut';
    this.#still = 0;
  }

  /** By its string, at this place in the world; `null` lets go. */
  hold(tin: number, at: Vector3 | null): void {
    if (at === null) this.#hands.delete(tin);
    else this.#hands.set(tin, (this.#hands.get(tin) ?? new Vector3()).copy(at));
    this.#still = 0;
  }

  /** Somebody has it now, in a bag or on a shelf. */
  take(tin: number): void {
    this.#tin(tin).state = 'gone';
    this.#hands.delete(tin);
  }

  /** A push, metres in a second. */
  paw(tin: number, push: Vector3): void {
    const { foot } = this.#tin(tin);
    foot.was.addScaledVector(push, -STEP);
    this.#still = 0;
  }

  save(): TinState[] {
    return this.#tins.map(({ state }) => state);
  }

  /** What has been cut off lies below where it was tied: nobody will have learnt it by heart. */
  load(states: readonly TinState[]): void {
    this.#tins.forEach((tin, i) => { tin.state = states[i] ?? 'tied'; });
    this.#lies = false;
  }

  #tin(i: number): Tin {
    const tin = this.#tins[i];
    if (tin === undefined) throw new Error(`There are ${this.#tins.length} tins, and none of them is number ${i}`);
    return tin;
  }

  // ---- Time

  /** `dt` in seconds. `ground`: how high the road is, in the world. */
  update(dt: number, ground = this.#root.getWorldPosition(v1).y): void {
    this.#root.updateWorldMatrix(true, true);
    const back = this.#place.copy(this.#root.matrixWorld).invert();
    for (const { bone, rest, ...tied } of this.#followers) put(bone, m2.multiplyMatrices(back, this.#placeOf(tied)).multiply(rest));
    const from = this.#tins.map(({ tied }) => tied.clone().applyMatrix4(this.#placeOf(this.#bumper)));
    const jumped = this.#tins.some(({ state, string }, i) => state === 'tied' && (string[0] as Point).at.distanceTo(from[i] as Vector3) > FAR);
    if (!this.#lies || jumped) this.#settle(from, ground);
    else if (this.#goes(from)) {
      this.#owed = Math.min(this.#owed + dt, 0.1);
      const steps = Math.floor(this.#owed / STEP);
      const began = this.#tins.map(({ string }) => (string[0] as Point).at.clone());
      for (let i = 1; i <= steps; i++) this.#step(from.map((at, k) => v2.lerpVectors(began[k] as Vector3, at, i / steps).clone()), ground, 0.9995);
      this.#owed -= steps * STEP;
    }
    this.#write(back);
  }

  #placeOf({ node, back }: { node: Object3D; back: Matrix4 }): Matrix4 {
    return m1.multiplyMatrices(node.matrixWorld, back);
  }

  /** Nobody works out tins that lie on the road behind a car that stands. */
  #goes(from: readonly Vector3[]): boolean {
    if (this.#hands.size > 0 || this.#tins.some(({ state, string }, i) => state === 'tied' && (string[0] as Point).at.distanceToSquared(from[i] as Vector3) > 1e-7)) this.#still = 0;
    return this.#still < RESTS;
  }

  /** Straight down from the bumper, and then until they lie. */
  #settle(from: readonly Vector3[], ground: number): void {
    this.#tins.forEach(({ string, foot, long, tall, state, turn }, i) => {
      const top = from[i] as Vector3;
      const loose = state === 'tied' ? 0 : Math.max(0, top.y - ground - 0.02);
      string.forEach(({ at, was }, k) => was.copy(at.copy(top).setY(top.y - loose * 0.9 - (long * k) / (string.length - 1))));
      foot.was.copy(foot.at.copy(last({ string }).at).add(v1.set(0.012 * (i - 2), -tall, 0.07)));
      turn.identity();
    });
    this.#lies = true;
    this.#still = 0;
    const heard = this.onClank;
    this.onClank = null;
    for (let i = 0; i < 260; i++) this.#step(from, ground, 0.985);
    this.onClank = heard;
  }

  #step(from: readonly Vector3[], ground: number, keeps: number): void {
    let fastest = 0;
    this.#tins.forEach((tin, i) => {
      if (tin.state === 'gone') return;
      const points = [...tin.string, tin.foot];
      points.forEach(({ at, was }, k) => {
        v1.copy(at).sub(was);
        was.copy(at);
        at.addScaledVector(v1, k < tin.string.length - 1 ? keeps * 0.996 : keeps);
        at.y -= GRAVITY * STEP * STEP;
      });
      const first = tin.string[0] as Point;
      const hand = this.#hands.get(i);
      const pin = hand ?? (tin.state === 'tied' ? from[i] as Vector3 : null);
      const each = tin.long / (tin.string.length - 1);
      for (let round = 0; round < ROUNDS; round++) {
        if (pin !== null) first.at.copy(pin);
        // Light string, heavy tin: the tin hardly notices what the string wants, until it is tight.
        for (let k = 1; k < tin.string.length; k++) pull(tin.string[k - 1] as Point, tin.string[k] as Point, each, k === 1 && pin !== null ? 0 : k === tin.string.length - 1 ? 0.85 : 0.5, false);
        pull(last(tin), tin.foot, tin.tall, 0.5, true);
      }
      for (const { at, was } of tin.string.slice(1, -1)) if (at.y < ground + 0.003) this.#rubs(at, was, ground + 0.003);
      this.#lands(tin, i, ground);
    });
    this.#knock();
    for (const { state, string, foot } of this.#tins) {
      if (state === 'gone') continue;
      for (const { at, was } of [last({ string }), foot]) fastest = Math.max(fastest, at.distanceTo(was) / STEP);
    }
    this.#still = fastest < SLOW ? this.#still + STEP : 0;
    for (const tin of this.#tins) tin.quiet += STEP;
  }

  /** String on asphalt: it drags. */
  #rubs(at: Vector3, was: Vector3, floor: number): void {
    was.y = at.y = floor;
    was.x += (at.x - was.x) * 0.12;
    was.z += (at.z - was.z) * 0.12;
  }

  /** Both ends of a tin on the road, on its rim or on its side. Whatever sticks out of the road makes it jump. */
  #lands(tin: Tin, i: number, ground: number): void {
    const [top, { foot }] = [last(tin), tin];
    const upright = (top.at.y - foot.at.y) / tin.tall;
    const low = tin.r * Math.sqrt(Math.max(0, 1 - upright * upright));
    const lies = low > tin.r * 0.8;
    for (const end of [top, foot]) {
      const deep = ground + low + (end === top ? 0.004 : 0) - end.at.y;
      if (deep <= 0) continue;
      const [dx, dy, dz] = [end.at.x - end.was.x, end.at.y - end.was.y, end.at.z - end.was.z];
      const [falls, slides] = [-dy / STEP, Math.hypot(dx, dz)];
      end.at.y += deep;
      end.was.y = end.at.y + (falls > 0.18 ? dy * BOUNCE : 0);
      const holds = Math.min(1, (ROUGH * (deep + GRAVITY * STEP * STEP)) / Math.max(slides, 1e-9));
      end.was.x += dx * holds;
      end.was.z += dz * holds;
      if (falls > SOFT * 2) this.#clank(tin, i, falls, end.at);
      tin.dragged += slides * 0.5;
      const fast = slides / STEP;
      if (tin.dragged > tin.next && fast > 0.25) {
        // A pebble, a joint, the edge of a drain cover.
        const kick = Math.min(1.5, fast * (0.18 + 0.34 * this.#luck()));
        end.was.y -= kick * STEP;
        end.was.x += (this.#luck() - 0.5) * kick * 0.9 * STEP;
        tin.dragged = 0;
        tin.next = 0.07 + 0.32 * this.#luck();
        this.#clank(tin, i, kick * 1.3, end.at);
      }
    }
    if (!lies || foot.at.y > ground + low + 0.01) return;
    // It rolls round itself as far as it goes sideways.
    v1.copy(foot.at).sub(top.at).normalize();
    v2.set(0, 1, 0).cross(v1);
    const goes = v3.copy(foot.at).sub(foot.was).dot(v2);
    tin.turn.premultiply(q1.setFromAxisAngle(v1, goes / tin.r));
    // But not for long: a lid that is bent back stops it, or a flat side, and it rocks back onto that. So its label is on top.
    const [face, above] = [v4.copy(tin.face).applyQuaternion(tin.turn), v5.crossVectors(v1, v2)];
    tin.turn.premultiply(q1.setFromAxisAngle(v1, Math.atan2(face.dot(v2), face.dot(above)) * RIGHTS * STEP));
  }

  /** Tins against tins: three balls in each of them are enough for that. */
  #knock(): void {
    for (let i = 0; i < this.#tins.length; i++) {
      for (let j = i + 1; j < this.#tins.length; j++) {
        const [a, b] = [this.#tins[i] as Tin, this.#tins[j] as Tin];
        if (a.state === 'gone' || b.state === 'gone' || last(a).at.distanceTo(last(b).at) > a.tall + b.tall + a.r + b.r) continue;
        for (const s of [0, 0.5, 1]) {
          for (const t of [0, 0.5, 1]) {
            v1.lerpVectors(last(a).at, a.foot.at, s);
            v2.lerpVectors(last(b).at, b.foot.at, t);
            const far = v3.copy(v2).sub(v1).length();
            const near = (a.r + b.r) * 0.94 - far;
            if (near <= 0 || far < 1e-5) continue;
            v3.divideScalar(far);
            const speed = (v4.lerpVectors(speedOf(last(a), v5), speedOf(a.foot, v6), s).dot(v3) - v4.lerpVectors(speedOf(last(b), v5), speedOf(b.foot, v6), t).dot(v3)) / STEP;
            for (const [tin, share, way] of [[a, s, -0.5], [b, t, 0.5]] as const) {
              last(tin).at.addScaledVector(v3, near * way * (1 - share));
              tin.foot.at.addScaledVector(v3, near * way * share);
            }
            if (speed > SOFT) this.#clank(a, i, speed, v1);
          }
        }
      }
    }
  }

  #clank(tin: Tin, i: number, hard: number, at: Vector3): void {
    if (tin.quiet < 0.035) return;
    tin.quiet = 0;
    this.onClank?.(i, hard, at);
  }

  /** The same road for everybody who loads the same game. */
  #luck(): number {
    this.#seed = (this.#seed * 48271) % 2147483647;
    return this.#seed / 2147483647;
  }

  // ---- The picture

  #write(back: Matrix4): void {
    const box = { low: new Vector3(Infinity, Infinity, Infinity), high: new Vector3(-Infinity, -Infinity, -Infinity) };
    for (const tin of this.#tins) {
      const { bones, rests, string, foot, turn, state } = tin;
      if (state === 'gone') {
        for (const bone of bones) bone.scale.setScalar(0);
        continue;
      }
      string.forEach(({ at }, k) => {
        put(bones[k] as Object3D, m2.copy(back).multiply(m1.makeTranslation(at)).multiply(rested(rests[k] as Matrix4)));
        box.low.min(at);
        box.high.max(at);
      });
      // From how it lay to how it lies, the shortest way: what it has rolled stays in `turn`.
      const axis = v1.copy(foot.at).sub(last(tin).at).normalize();
      turn.premultiply(q1.setFromUnitVectors(v2.set(0, -1, 0).applyQuaternion(turn), axis)).normalize();
      put(bones.at(-1) as Object3D, m2.copy(back).multiply(m1.makeRotationFromQuaternion(turn).setPosition(last(tin).at)).multiply(rested(rests.at(-1) as Matrix4)));
    }
    // It reaches from the beak to the last tin, wherever that lies.
    const sphere = this.#mesh.boundingSphere ??= new Sphere();
    sphere.center.set(0, 0.7, 0);
    sphere.radius = 2.4;
    if (box.low.x === Infinity) return;
    for (const at of [box.low, box.high]) sphere.radius = Math.max(sphere.radius, at.applyMatrix4(back).distanceTo(sphere.center) + 0.3);
  }

  dispose(): void {
    this.model.removeFromParent();
    this.model.dispose();
  }
}

const last = ({ string }: { string: readonly Point[] }): Point => string.at(-1) as Point;
const speedOf = ({ at, was }: Point, out: Vector3): Vector3 => out.copy(at).sub(was);

/** Two points as far apart as they belong. A string only pulls, tin does both. `share`: how much of it the first one does. */
function pull(a: Point, b: Point, long: number, share: number, stiff: boolean): void {
  const now = v7.copy(b.at).sub(a.at).length();
  if (now < 1e-6 || (!stiff && now <= long)) return;
  v7.multiplyScalar((now - long) / now);
  a.at.addScaledVector(v7, share);
  b.at.addScaledVector(v7, share - 1);
}

/** How a bone lies about the place it is at. */
const rested = (rest: Matrix4): Matrix4 => m3.copy(rest).setPosition(0, 0, 0);

function put(bone: Object3D, place: Matrix4): void {
  place.decompose(bone.position, bone.quaternion, bone.scale);
}

/** Where every node of a car is while all its doors are shut; a pack is modelled with some of them open. */
function shutPlaces({ pack }: Mould): Map<string, Matrix4> {
  const places: Matrix4[] = [];
  for (const { name, position, rotation, parent } of pack.nodes) {
    const own = new Matrix4().compose(new Vector3(...position), name.startsWith('door:') ? new Quaternion() : new Quaternion(...rotation), new Vector3(1, 1, 1));
    places.push(parent < 0 ? own : own.premultiply(places[parent] as Matrix4));
  }
  return new Map(pack.nodes.map(({ name }, i) => [name, places[i] as Matrix4]));
}

const [m1, m2, m3] = [new Matrix4(), new Matrix4(), new Matrix4()];
const q1 = new Quaternion();
const [v1, v2, v3, v4, v5, v6, v7] = Array.from({ length: 7 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
