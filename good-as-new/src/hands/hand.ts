/**
 * The hand one sees: the model on the bones of `arm.ts`, fingers that have a life of their own, and
 * the rest of the sleeve up to a shoulder nobody looks at.
 */
import { BufferAttribute, BufferGeometry, CubicBezierCurve3, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { Stage } from '../world/render/stage.ts';
import type { ArmPose } from './arm.ts';
import { AHEAD, EYE } from './bay.ts';
import { Wobble } from './ease.ts';
import type { Model } from './model.ts';

const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
export type Finger = (typeof FINGERS)[number];
/** How far each of them is closed. */
export type Fingers = Readonly<Record<Finger, number>>;
/** The little finger is the first to close and the last to let go. */
const LATE: Readonly<Record<Finger, number>> = { little: 9, ring: 8, middle: 7, index: 6, thumb: 5.5 };

interface Joint {
  readonly bone: Object3D;
  readonly open: Quaternion;
  readonly closed: Quaternion;
  readonly press: Quaternion;
}

const AROUND = 20;
const RINGS = 16;
/** Middle of the model's sleeve at the cuff and at the elbow, seen from the wrist. */
const CUFF = new Vector3(0.008, -0.012, 0.125);
const SLEEVE = new Vector3(0.016, -0.0157, 0.27);

const NOSE = new Vector3(...EYE.at);
/**
 * The nearer the sleeve comes to the eye the slimmer it gets, or one would see little else. 1 keeps
 * it as wide on the picture as it is at the cuff, more makes it narrower towards the eye. Nobody has
 * ever noticed that about their own arm.
 */
const SLIM = 1.25;

export class Hand {
  readonly #model: Model;
  readonly #joints = new Map<Finger, Joint[]>();
  readonly #curl = new Map<Finger, Wobble>();
  readonly #fore = { at: new Vector3(), turned: new Quaternion() };
  readonly #hand = new Quaternion();
  readonly #sleeve: BufferAttribute;
  /** The sleeve as it was made. */
  readonly #cloth: BufferAttribute;
  readonly #upper: Mesh;
  /** What has to be in the scene for it to be seen, and what of that is drawn. */
  readonly objects: readonly Object3D[];
  readonly meshes: readonly Mesh[];
  /** The pressing finger is stretched this much. */
  pointing = 0;

  constructor(model: Model, stage: Stage) {
    this.#model = model;
    const material = stage.materials.set({ slots: model.pack.slots });
    const all = { set: material, decal: material, glass: material, liquid: material };
    const [open, closed, press] = [model.turns('open'), model.turns('grip'), model.turns('press')];
    // The spanner of the pack is replaced by one that bends.
    const drawn = model.dress(['hand', 'plaster', 'sleeve'], all);
    for (const finger of FINGERS) {
      this.#joints.set(finger, [1, 2, 3].map((n) => {
        const bone = model.node(`bone:${finger}${n}`);
        const turn = (from: Map<Object3D, Quaternion>) => from.get(bone) ?? bone.quaternion.clone();
        return { bone, open: turn(open), closed: turn(closed), press: turn(press) };
      }));
      const curl = new Wobble();
      curl.value = 1;
      this.#curl.set(finger, curl);
    }
    const fore = model.node('bone:forearm');
    fore.matrixWorld.decompose(this.#fore.at, this.#fore.turned, new Vector3());
    this.#hand.copy(this.#fore.turned).multiply(model.node('bone:hand').quaternion);
    const own = model.geometry('sleeve');
    this.#cloth = own.getAttribute('position') as BufferAttribute;
    this.#sleeve = this.#cloth.clone();
    own.setAttribute('position', this.#sleeve);
    this.#upper = new Mesh(sleeve(model.geometry('sleeve')), material);
    this.#upper.name = 'upper sleeve mesh';
    this.#upper.frustumCulled = false;
    this.objects = [...['bone:forearm', 'hand', 'plaster', 'sleeve'].map((name) => model.node(name)), this.#upper];
    this.meshes = [...drawn, this.#upper];
  }

  /** `closed` 0 to 1 and a little beyond. 1 is a fist round a handle, or each finger where it touches what the hand is `round`. */
  fingers(dt: number, closed: number, round: Fingers | null = null): void {
    const turn = new Quaternion();
    for (const finger of FINGERS) {
      const goal = round === null ? closed : closed * round[finger];
      const much = this.#curl.get(finger)!.step(dt, goal, LATE[finger], 0.72);
      for (const { bone, open, closed: shut, press } of this.#joints.get(finger)!) {
        bone.quaternion.slerpQuaternions(open, shut, much);
        if (this.pointing > 0) bone.quaternion.slerp(turn.copy(press), this.pointing);
      }
    }
  }

  curl(finger: Finger): number {
    return this.#curl.get(finger)!.value;
  }

  place(pose: ArmPose): void {
    const { wrist, hand, elbow, shoulder } = pose;
    const fore = this.#model.node('bone:forearm');
    const straight = new Vector3(0, 0, 1).applyQuaternion(hand);
    const way = elbow.clone().sub(wrist).normalize();
    const bent = new Quaternion().setFromUnitVectors(straight, way).multiply(hand);
    fore.quaternion.copy(bent).multiply(this.#fore.turned);
    fore.position.copy(this.#fore.at).applyQuaternion(bent).add(wrist);
    this.#model.node('bone:hand').quaternion.copy(fore.quaternion).invert().multiply(hand).multiply(this.#hand);
    const cuff = CUFF.clone().applyQuaternion(bent).add(wrist);
    this.#drawSleeve(cuff, SLEEVE.clone().applyQuaternion(bent).add(wrist));
    this.#drawUpper(elbow, shoulder, bent, cuff);
  }

  #drawSleeve(cuff: Vector3, end: Vector3): void {
    const middle = new Vector3();
    const [from, to] = [depth(cuff), depth(end)];
    for (let i = 0; i < this.#cloth.count; i++) {
      const [x, y, z] = [this.#cloth.getX(i), this.#cloth.getY(i), this.#cloth.getZ(i)];
      const t = Math.max(0, (z - CUFF.z) / (SLEEVE.z - CUFF.z));
      middle.lerpVectors(CUFF, SLEEVE, t);
      const slim = slimAt(from + (to - from) * t, from);
      this.#sleeve.setXY(i, middle.x + (x - middle.x) * slim, middle.y + (y - middle.y) * slim);
    }
    this.#sleeve.needsUpdate = true;
  }

  /**
   * The rest of the sleeve, from inside the end of the model's own to the shoulder. It bends in one
   * long curve: a sharp elbow so near the eye would be all one looks at.
   */
  #drawUpper(elbow: Vector3, shoulder: Vector3, bent: Quaternion, cuff: Vector3): void {
    const position = this.#upper.geometry.getAttribute('position') as BufferAttribute;
    const normal = this.#upper.geometry.getAttribute('normal') as BufferAttribute;
    const way = new Vector3(0, 0, 1).applyQuaternion(bent);
    const from = SLEEVE.clone().applyQuaternion(bent).addScaledVector(way, -0.27 - 0.045).add(elbow);
    const far = from.distanceTo(shoulder);
    const curve = new CubicBezierCurve3(from, from.clone().addScaledVector(way, far * 0.45), shoulder.clone().lerp(from, 0.3), shoulder);
    const side = new Vector3(1, 0, 0).applyQuaternion(bent);
    const [out, n] = [new Vector3(), new Vector3()];
    const first = depth(cuff);
    for (let ring = 0; ring < RINGS; ring++) {
      const t = ring / (RINGS - 1);
      const at = curve.getPoint(t);
      const along = curve.getTangent(t);
      const slim = slimAt(depth(at), first);
      side.addScaledVector(along, -side.dot(along)).normalize();
      out.copy(along).cross(side);
      for (let i = 0; i <= AROUND; i++) {
        const a = (i / AROUND) * Math.PI * 2;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a));
        const k = ring * (AROUND + 1) + i;
        // Folds run round the arm where it bends, and flatten towards the shoulder.
        const wide = slim * (0.0655 - 0.006 * t + 0.0022 * Math.sin(ring * 1.9 + Math.sin(a) * 1.4) + 0.0016 * Math.sin(a * 3 + ring));
        position.setXYZ(k, at.x + n.x * wide, at.y + n.y * wide, at.z + n.z * wide);
        normal.setXYZ(k, n.x, n.y, n.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
}

/** Metres in front of the eye. */
function depth(at: Vector3): number {
  return at.dot(AHEAD) - NOSE.dot(AHEAD);
}

function slimAt(deep: number, first: number): number {
  return Math.min(1, Math.max(0.02, deep) / Math.max(0.02, first)) ** SLIM;
}

/** A tube with the cloth of the sleeve it continues. Its shape comes with every frame. */
function sleeve(like: BufferGeometry): BufferGeometry {
  const count = RINGS * (AROUND + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array(count * 4), 4, true));
  const uv = new Float32Array(count * 2);
  const mat = new Uint8Array(count * 4);
  const mask = new Uint8Array(count * 4);
  const from = like.getAttribute('mat');
  for (let i = 0; i < count; i++) {
    uv.set([(i % (AROUND + 1)) * 0.028, Math.floor(i / (AROUND + 1)) * 0.045], i * 2);
    mat.set([from.getX(0), from.getY(0), from.getZ(0), from.getW(0)], i * 4);
    mask.set([190, 0, 70, 0], i * 4);
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
  const index: number[] = [];
  for (let ring = 0; ring < RINGS - 1; ring++) {
    for (let i = 0; i < AROUND; i++) {
      const [a, b] = [ring * (AROUND + 1) + i, (ring + 1) * (AROUND + 1) + i];
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return geometry.setIndex(index);
}
