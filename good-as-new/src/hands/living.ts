/**
 * One hand with its arm: everything one sees of it is a single mesh on twenty bones.
 *
 * Whoever moves it says where wrist, elbow and shoulder are (`ArmPose`), what it holds and how far it
 * is closed. The rest it does by itself: fingers that come one after the other and swing a little,
 * a wrist that shares its turning with the arm, a sleeve that gets out of the way, skin that
 * remembers the day. Nothing here moves on twos: hands are the player's own.
 */
import { Bone, BufferAttribute, BufferGeometry, Matrix4, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three';
import type { SceneMaterial } from '../world/render/materials.ts';
import type { Colour } from '../world/render/palette.ts';
import type { ArmPose } from './arm.ts';
import { padsOf } from './closing.ts';
import type { Closed, Pads } from './closing.ts';
import { Wobble, clamp, soft } from './ease.ts';
import type { Grip } from './grips.ts';
import { GRIPS } from './grips.ts';
import type { Model } from './model.ts';
import { FINGERS, Fingers, JOINTS, aimed, flat, jointsOf, lying, threeLying } from './pose.ts';
import type { Finger, Lying, Side } from './pose.ts';
import { Skin, cleanWear, skinSlots } from './skin.ts';
import type { SkinPlace, Wear } from './skin.ts';

/** The little finger is the first to close and the last to let go. In swings per second. */
const LATE: Readonly<Record<Finger, number>> = { little: 5.4, ring: 5, middle: 4.6, index: 4.2, thumb: 3.8 };
/** Each joint lags a little behind the one before it. */
const LAGS = [1, 0.88, 0.78, 0.9] as const;
/**
 * The nearer the sleeve comes to the eye the slimmer it gets, or one would see little else. 1 keeps it
 * as wide on the picture as at the wrist, more makes it narrower towards the eye. Nobody has ever
 * noticed that about their own arm.
 */
const SLIM = 1.3;

export interface Eye {
  readonly at: Vector3;
  readonly ahead: Vector3;
}

export interface LivingOptions {
  skin?: Colour;
  cloth?: Colour;
  /** 0 is what the player sees, 1 a third of the triangles for hands across the room. */
  detail?: 0 | 1;
}

export type PlasterName = `plaster_${Finger}`;

const [v, w, d, side3] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [q, q2] = [new Quaternion(), new Quaternion()];
const X = new Vector3(1, 0, 0);

export class LivingHand {
  readonly side: Side;
  readonly fingers: Fingers;
  /** Points of the skin that touch things, for `closeRound`. */
  readonly pads: Pads;
  readonly mesh: SkinnedMesh;
  readonly wear: Wear = cleanWear();
  /** Which plasters it wears. Call `dress` after a change. */
  readonly plasters = new Set<PlasterName>();
  /** 0 open, 1 closed as far as the grip or the thing in it allows. */
  closed = 0;
  /** 0 to 1: how much it mistrusts what it is reaching for. */
  wary = 0;
  /** 0 to 1: how hard it holds on. The blood leaves the knuckles. Up to 2 when it does more than it can. */
  tight = 0;
  /** Hours since midnight, for the watch. */
  hours = 9.6;
  /** Where the palm is, in the world: what the hand carries hangs on this. */
  readonly palm = new Matrix4();

  readonly #model: Model;
  readonly #detail: 0 | 1;
  readonly #material: SceneMaterial;
  readonly #bones: readonly Bone[];
  readonly #number: ReadonlyMap<string, number>;
  readonly #springs = Array.from({ length: JOINTS }, () => new Wobble());
  readonly #joints = new Float64Array(JOINTS);
  readonly #chains = FINGERS.map(threeLying);
  /** In the space of the hand: where the bone `hand` lies, and in that of the wrist the watch. */
  readonly #handBone: Lying;
  /** How long the upper arm of the sleeve is. */
  readonly #upper: number;
  readonly #dial: readonly (readonly [bone: number, at: Vector3, turned: Quaternion])[];
  readonly #skinColour: Colour;
  readonly #clothColour: Colour;
  #grip: Grip = GRIPS.rest;
  #open: Float64Array;
  #shut: Float64Array;
  /** Whether what it holds stops the fingers. */
  #solid = false;
  #skin!: Skin;
  #blush = '';
  #time = 0;
  #roll = 0;
  #shaking = Infinity;
  readonly #start = new Vector3();
  readonly #away = new Vector3();
  readonly #pace = new Vector3();
  readonly #care = new Wobble();

  constructor(model: Model, side: Side, material: SceneMaterial, { skin = 'skin_2', cloth = 'navy', detail = 0 }: LivingOptions = {}) {
    this.#model = model;
    this.#detail = detail;
    this.side = side;
    this.#material = material;
    this.#skinColour = skin;
    this.#clothColour = cloth;
    this.fingers = new Fingers(model, side);
    material.slots = { ...model.pack.slots, ...skinSlots(skin), cloth_a: cloth };

    const names = model.pack.nodes.map(({ name }) => name).filter((name) => name.startsWith(`bone:${side}_`));
    this.#number = new Map(names.map((name, i) => [name.slice(7), i]));
    this.#bones = names.map((name) => {
      const bone = new Bone();
      bone.name = name;
      // Their places are worked out below, from the wrist outwards. Nothing else may touch them.
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      return bone;
    });
    const rest = names.map((name) => model.node(name).matrixWorld.clone());
    const skeleton = new Skeleton([...this.#bones], rest.map((matrix) => matrix.clone().invert()));
    const frame = (name: string): Lying => {
      const at = lying();
      rest[this.#number.get(name)!]!.decompose(at.at, at.turned, v);
      return at;
    };
    this.#handBone = frame('hand');
    const [upper, fore] = [frame('upper'), frame('fore1')];
    this.#upper = upper.at.distanceTo(fore.at);
    const back = rest[this.#number.get('fore3')!]!.clone().invert();
    this.#dial = ['hour', 'minute', 'second'].flatMap((name) => {
      const bone = this.#number.get(name);
      if (bone === undefined) return [];
      const at = lying();
      rest[bone]!.clone().premultiply(back).decompose(at.at, at.turned, v);
      return [[bone, at.at, at.turned] as const];
    });

    const own = this.#geometryOf(`${side}_skin`, 0);
    const list = this.#jointsOf(`${side}_skin`);
    this.pads = padsOf(own, list, list.map((name) => rest[this.#number.get(name)!]!.clone().invert()));
    this.mesh = new SkinnedMesh(new BufferGeometry(), material);
    this.mesh.name = `${side === 'r' ? 'right' : 'left'} hand mesh`;
    this.mesh.frustumCulled = false;
    this.mesh.bind(skeleton, new Matrix4());
    this.dress();

    this.#open = flat(GRIPS.rest.open);
    this.#shut = flat(GRIPS.rest.shut);
    this.#springs.forEach((spring, i) => { spring.value = this.#open[i]!; });
    this.step(0);
  }

  // --- what it is made of ---------------------------------------------------------------------------------

  #geometryOf(node: string, detail: number): BufferGeometry {
    return this.#model.geometry(node, detail);
  }

  /** The bones that a mesh of the pack counts, without their prefix. */
  #jointsOf(node: string): string[] {
    const { skin } = this.#model.pack.nodes.find(({ name }) => name === node)!;
    return this.#model.pack.skins[skin!]!.joints.map((i) => this.#model.pack.nodes[i]!.name.slice(7));
  }

  /** Puts together what it wears now. Only when a plaster comes or goes. */
  dress(): void {
    const mine = `${this.side}_`;
    const worn = this.#model.pack.nodes.filter(({ name, mesh }) => mesh !== null && name.startsWith(mine))
      .map(({ name }) => name).filter((name) => !name.includes('plaster') || this.plasters.has(name.slice(2) as PlasterName))
      // Across the room nobody sees the lines of a palm.
      .filter((name) => this.#detail === 0 || !name.endsWith('_lines'))
      .sort((a, b) => rank(a) - rank(b));
    const parts = worn.map((name) => ({ geometry: this.#geometryOf(name, this.#detail), joints: this.#jointsOf(name).map((bone) => this.#number.get(bone)!) }));
    const before = this.mesh.geometry;
    this.mesh.geometry = joined(parts);
    before.dispose();
    const [joints, weights, normal] = ['skinIndex', 'skinWeight', 'normal'].map((name) => this.mesh.geometry.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute];
    const names = [...this.#number.keys()];
    const back = new Vector3(0, 0, -1).applyQuaternion(this.#handBone.turned);
    this.#skin = new Skin(this.mesh.geometry, parts.filter((_, i) => rank(worn[i]!) < SKINS.length).map(({ geometry }) => geometry), (i) => {
      let main = 0;
      let tip = 0;
      for (let k = 0; k < 4; k++) {
        if (weights.getComponent(i, k) > weights.getComponent(i, main)) main = k;
        if (names[joints.getComponent(i, k)]!.endsWith('3')) tip += weights.getComponent(i, k);
      }
      const [, finger] = /^([a-z]+)[123]$/.exec(names[joints.getComponent(i, main)]!) ?? [];
      const place = FINGERS.includes(finger as Finger) ? finger as Finger : v.fromBufferAttribute(normal, i).dot(back) > 0 ? 'back' : 'palm';
      return { place: place as SkinPlace, tip: FINGERS.includes(finger as Finger) ? tip : 0 };
    });
    this.#skin.paint(this.wear);
    const sleeve = worn.findIndex((name) => name.endsWith('_sleeve'));
    const first = parts.slice(0, sleeve).reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count, 0);
    const last = first + parts[sleeve]!.geometry.getAttribute('position').count;
    this.cloth = (point) => point >= first && point < last;
  }

  /** Whether a point of the mesh belongs to the sleeve. */
  cloth = (_point: number): boolean => false;

  // --- what it does ----------------------------------------------------------------------------------------

  /** From now on it holds like this; the fingers go there as fingers do. `round` is what `closeRound` found for the thing. */
  hold(grip: Grip, round: Closed | null = null): void {
    this.#grip = grip;
    this.#solid = round !== null;
    this.#open = round?.open ?? flat(grip.open);
    this.#shut = round?.joints ?? flat(grip.shut);
  }

  get grip(): Grip {
    return this.#grip;
  }

  /** At once, for the first frame and for pictures. */
  settle(): void {
    this.#springs.forEach((spring, i) => {
      spring.value = this.#open[i]! + (this.#shut[i]! - this.#open[i]!) * clamp(this.closed, 0, 1);
      spring.velocity = 0;
    });
  }

  /** How far one finger is closed, 0 to 1. */
  curl(finger: Finger): number {
    const [from, to] = jointsOf(finger);
    let [done, whole] = [0, 0];
    for (let i = from; i < to; i++) {
      const way = this.#shut[i]! - this.#open[i]!;
      done += (this.#springs[i]!.value - this.#open[i]!) * way;
      whole += way * way;
    }
    return whole < 1e-9 ? this.closed : done / whole;
  }

  /** Something burnt it: it jumps back by itself, before anybody has decided anything. `from` points away from the heat. */
  flinch(from: Vector3, fingers: readonly Finger[] = ['index', 'middle']): void {
    this.#pace.addScaledVector(from, 1.9 / Math.max(1e-6, from.length()));
    for (const finger of fingers) {
      this.wear.hot[finger] = 1;
      const [first, last] = jointsOf(finger);
      if (finger !== 'thumb') for (let i = first; i < last - 1; i++) this.#springs[i]!.velocity += 900;
    }
  }

  /** Flicks off water, or pain. */
  shake(): void {
    this.#shaking = 0;
  }

  get busy(): boolean {
    return this.#shaking < SHAKE || this.#away.lengthSq() > 1e-6;
  }

  step(dt: number): void {
    this.#time += dt;
    this.#shaking += dt;
    const { cold, hot } = this.wear;
    const care = this.#care.step(dt, this.wary, 3.2, 1);
    // Cold fingers are slow, and they never quite keep still.
    const pace = (1 - 0.45 * cold) * (1 - 0.3 * care);
    const calm = this.#solid ? 0.9 : 0.68;
    const flick = this.#flick();
    for (const finger of FINGERS) {
      const [first, last] = jointsOf(finger);
      for (let i = first; i < last; i++) {
        const j = finger === 'thumb' ? Math.max(0, i - first - 5) : i - first;
        const [open, shut] = [this.#open[i]!, this.#shut[i]!];
        const vector = finger === 'thumb' && i < first + 6;
        let goal = open + (shut - open) * this.closed;
        if (!vector) {
          const free = 1 - clamp(this.closed, 0, 1) * (this.#solid ? 1 : 0.6);
          goal += free * this.#life(i) + this.#shiver(i) * cold * (this.#solid && this.closed > 0.5 ? 0.15 : 1);
          // Before something hot the fingers draw back while the hand still goes on.
          if (j === 0 && finger !== 'thumb') goal -= care * (finger === 'index' ? 4 : 13);
          else if (j < 3) goal += care * (finger === 'index' ? 3 : 12);
          goal += (j < 3 ? flick * (0.35 + 0.25 * j) : 0) + (j < 3 ? (hot[finger] > 0.35 ? (hot[finger] - 0.35) * 14 : 0) : 0);
        }
        const spring = this.#springs[i]!;
        const value = spring.step(dt, goal, LATE[finger] * LAGS[Math.min(3, j)]! * pace, vector ? 1 : calm);
        // Nothing swings on into metal.
        if (this.#solid && this.closed >= 0.98 && !vector && (shut > open ? value > shut : value < shut)) {
          spring.value = shut;
          spring.velocity = Math.min(0, spring.velocity * Math.sign(shut - open)) * Math.sign(shut - open);
        }
        this.#joints[i] = spring.value;
      }
    }
    // Where it was thrown to by a fright, and back again.
    for (const k of ['x', 'y', 'z'] as const) {
      const [a, b] = [this.#away[k], this.#pace[k]];
      const beat = 9;
      const fade = Math.exp(-beat * dt);
      this.#away[k] = (a + (b + beat * a) * dt) * fade;
      this.#pace[k] = (b - beat * (b + beat * a) * dt) * fade;
    }
    for (const finger of FINGERS) hot[finger] *= Math.exp(-dt / 5);
    this.#colour();
    this.#skin.paint(this.wear);
  }

  #colour(): void {
    const burnt = Math.max(...FINGERS.map((finger) => this.wear.hot[finger]));
    const key = `${Math.round(burnt * 20)} ${Math.round(this.wear.cold * 20)} ${Math.round(this.tight * 20)}`;
    if (key !== this.#blush) {
      this.#blush = key;
      const { slots } = this.#model.pack;
      this.#material.slots = { ...slots, ...skinSlots(this.#skinColour, this.wear.cold, burnt, this.tight), cloth_a: this.#clothColour };
    }
    this.#material.grime = { oil: 0, soot: 0, dust: this.wear.dust * 0.5, wet: this.wear.wet };
  }

  /** Degrees. A hand that does nothing breathes, and no two fingers do it together. */
  #life(i: number): number {
    const t = this.#time;
    return 1.5 * Math.sin(t * (0.62 + 0.05 * (i % 5)) + i * 1.7) + 0.7 * Math.sin(t * (1.31 + 0.07 * (i % 3)) + i * 2.9);
  }

  #shiver(i: number): number {
    const t = this.#time;
    return (0.9 * Math.sin(t * 57 + i * 2.1) + 0.6 * Math.sin(t * 71 + i)) * (0.55 + 0.45 * Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1));
  }

  /** Degrees the wrist is thrown up and down by a shake. */
  #flick(): number {
    const t = this.#shaking / SHAKE;
    if (t >= 1) return 0;
    return 34 * Math.sin(t * Math.PI * 2 * 3) * soft(t * 8) * (1 - t) ** 0.8;
  }

  // --- where it is -----------------------------------------------------------------------------------------

  /** `eye` makes the sleeve slimmer the nearer it comes. */
  place({ wrist, hand, elbow, shoulder }: ArmPose, eye: Eye | null = null): void {
    const care = this.#care.value;
    // Held a finger's width off, back a little, as if the hand were asking.
    const turned = new Quaternion().copy(hand).multiply(q.setFromAxisAngle(X, (this.#flick() * -0.9 + care * 7) * (Math.PI / 180)));
    const at = this.#start.copy(wrist).add(this.#away).addScaledVector(v.set(0, 1, 0.35).applyQuaternion(hand), care * 0.012);

    const lie = (name: string, where: Vector3, how: Quaternion, slim = 1) => {
      const bone = this.#number.get(name);
      if (bone !== undefined) this.#bones[bone]!.matrixWorld.compose(where, how, v.set(slim, 1, slim));
    };
    const deep = (p: Vector3) => (eye === null ? 1 : Math.max(0.02, d.copy(p).sub(eye.at).dot(eye.ahead)));
    const first = deep(at);
    const slim = (p: Vector3) => Math.min(1, deep(p) / first) ** SLIM;

    // The arm. Its back faces the upper arm, as an elbow is made, and the hand turns against that.
    const fore = new Vector3().copy(at).sub(elbow);
    const long = Math.max(1e-4, fore.length());
    fore.divideScalar(long);
    const up = new Vector3().copy(shoulder).sub(elbow);
    const high = Math.max(1e-4, up.length());
    up.divideScalar(high);
    const inside = side3.copy(up).addScaledVector(fore, -up.dot(fore));
    if (inside.lengthSq() < 1e-4) inside.set(0, 1, 0).applyQuaternion(hand).addScaledVector(fore, -v.set(0, 1, 0).applyQuaternion(hand).dot(fore));
    inside.normalize();
    const plain = aimed(fore, inside, new Quaternion());
    // How far the back of the hand is turned from there, round the arm.
    w.set(0, 1, 0).applyQuaternion(turned);
    w.addScaledVector(fore, -w.dot(fore));
    if (w.lengthSq() > 1e-4) {
      const roll = Math.atan2(v.copy(inside).cross(w).dot(fore), inside.dot(w));
      // Never the long way round from one frame to the next.
      this.#roll = roll + Math.PI * 2 * Math.round((this.#roll - roll) / (Math.PI * 2));
      if (Math.abs(this.#roll) > Math.PI * 1.35) this.#roll = roll;
    }
    const share = (much: number, into: Quaternion) => into.setFromAxisAngle(fore, this.#roll * much).multiply(plain);
    const along = (t: number) => new Vector3().copy(elbow).addScaledVector(fore, long * t);
    lie('fore1', elbow, plain, slim(elbow));
    lie('fore2', along(0.45), share(0.5, new Quaternion()), slim(along(0.45)));
    const last = share(1, new Quaternion());
    const lower = along(0.8);
    lie('fore3', lower, last);

    // The upper sleeve has a bone at each end, so it can thin out on its way past the eye. However far the arm
    // reaches, it goes on to the shoulder: a sleeve that ends in the picture belongs to a doll.
    const over = aimed(v.copy(up).negate(), w.copy(fore).addScaledVector(up, -fore.dot(up)).lengthSq() > 1e-4 ? w.clone() : inside.clone(), new Quaternion());
    const near = new Vector3().copy(elbow).addScaledVector(up, Math.max(this.#upper, (this.#upper + high) / 2));
    lie('upper', near, over, slim(elbow) * 0.5 + slim(near) * 0.5);
    lie('top', new Vector3().copy(shoulder).addScaledVector(up, 0.10), over, slim(near));

    lie('hand', w.copy(this.#handBone.at).applyQuaternion(turned).add(at), q2.copy(turned).multiply(this.#handBone.turned));
    FINGERS.forEach((finger, f) => {
      const chain = this.#chains[f]!;
      this.fingers.bend(finger, this.#joints, chain);
      chain.forEach((bone, i) => lie(`${finger}${i + 1}`, w.copy(bone.at).applyQuaternion(turned).add(at), q2.copy(turned).multiply(bone.turned)));
    });
    this.#dial.forEach(([bone, where, how], i) => {
      const share_ = [this.hours / 12, this.hours, Math.floor(this.hours * 3600) / 60][i]!;
      const spin = q.setFromAxisAngle(side3.set(0, 0, 1), (share_ % 1) * Math.PI * 2);
      this.#bones[bone]!.matrixWorld.compose(w.copy(where).applyQuaternion(last).add(lower), q2.copy(last).multiply(how).multiply(spin), v.set(1, 1, 1));
    });
    this.palm.compose(at, turned, v.set(1, 1, 1));
    this.mesh.skeleton.update();
  }

  /** Where the `grip:` of a thing has to be for this hand to hold it like that, seen from the palm. */
  seat(grip: Grip = this.#grip, into = new Matrix4()): Matrix4 {
    return seatOf(grip, this.side, into);
  }

  /** The same for a hand that isn't there yet: where it goes for a thing whose `grip:` is at `thing`. */
  reachFor(thing: Matrix4, grip: Grip = this.#grip, into = new Matrix4()): Matrix4 {
    return into.copy(seatOf(grip, this.side, new Matrix4())).invert().premultiply(thing);
  }
}

/** Seconds a shake takes. */
const SHAKE = 0.62;

export function seatOf({ at, out, aim, ended }: Grip, side: Side, into: Matrix4): Matrix4 {
  const mirror = side === 'l' ? -1 : 1;
  // Seen in a mirror a thing would have its ends swapped, so the other hand takes it turned about.
  const about = ended === true ? mirror : 1;
  aimed(new Vector3(out[0] * mirror, out[1], out[2]), new Vector3(aim[0] * mirror, aim[1], aim[2]).multiplyScalar(about), q);
  return into.compose(v.set((at[0] * mirror) / 100, at[1] / 100, at[2] / 100), q, w.set(1, 1, 1));
}

/** What is made of skin comes first, so that its points can be found again. */
const SKINS = ['skin', 'lines'] as const;
const rank = (name: string): number => {
  const i = SKINS.findIndex((skin) => name.endsWith(`_${skin}`));
  return i < 0 ? SKINS.length : i;
};

/** Several meshes of the pack as one, its joints counted anew. */
function joined(parts: readonly { geometry: BufferGeometry; joints: readonly number[] }[]): BufferGeometry {
  const points = parts.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count, 0);
  const corners = parts.reduce((sum, { geometry }) => sum + geometry.index!.count, 0);
  const out = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'mat', 'mask', 'skinIndex', 'skinWeight']) {
    const like = parts[0]!.geometry.getAttribute(name) as BufferAttribute;
    const array = new (like.array.constructor as new (size: number) => Float32Array)(points * like.itemSize);
    let at = 0;
    for (const { geometry, joints } of parts) {
      const from = geometry.getAttribute(name) as BufferAttribute;
      array.set(name === 'skinIndex' ? from.array.map((joint) => joints[joint] ?? 0) : from.array, at);
      at += from.array.length;
    }
    out.setAttribute(name, new BufferAttribute(array, like.itemSize, like.normalized));
  }
  const index = new Uint16Array(corners);
  let [at, first] = [0, 0];
  for (const { geometry } of parts) {
    const from = geometry.index!;
    for (let i = 0; i < from.count; i++) index[at++] = from.getX(i) + first;
    first += geometry.getAttribute('position').count;
  }
  return out.setIndex(new BufferAttribute(index, 1));
}
