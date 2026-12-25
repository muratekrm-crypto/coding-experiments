/**
 * Somebody down the street. From fifteen metres nobody sees a finger move: there a person is one still
 * mesh, picked out of eight that were moulded from himself, so he keeps his walk and his outline and
 * costs no bones. They are made the first time somebody sees him from there.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import type { SkinnedMesh } from 'three';
import type { SceneMaterial } from '../render/materials.ts';

/** Metres. Back again a little nearer, so that nobody flickers on the line. */
export const FAR_FROM = 15;
export const NEAR_AGAIN = 13.5;
/** Six through two steps, one standing and one sitting. */
export const FAR_POSES = ['step 0', 'step 1', 'step 2', 'step 3', 'step 4', 'step 5', 'stand', 'sit'] as const;
export type FarPose = (typeof FAR_POSES)[number];

/** What a skinned mesh looks like right now, as a mesh without bones. The corners are shared. */
export function moulded(mesh: SkinnedMesh<BufferGeometry, SceneMaterial>): BufferGeometry {
  const from = mesh.geometry;
  const [position, normal] = [from.getAttribute('position'), from.getAttribute('normal')];
  const out = new BufferGeometry();
  const places = new Float32Array(position.count * 3);
  const ways = new Int8Array(position.count * 4);
  const [p, n] = [new Vector3(), new Vector3()];
  mesh.skeleton.update();
  for (let i = 0; i < position.count; i++) {
    mesh.applyBoneTransform(i, p.fromBufferAttribute(position, i));
    // A normal goes along as the end of a short needle.
    n.fromBufferAttribute(normal, i).multiplyScalar(0.01).add(q.fromBufferAttribute(position, i));
    mesh.applyBoneTransform(i, n);
    n.sub(p).normalize();
    p.toArray(places, i * 3);
    ways.set([n.x * 127, n.y * 127, n.z * 127, 0], i * 4);
  }
  out.setAttribute('position', new BufferAttribute(places, 3));
  out.setAttribute('normal', new BufferAttribute(ways, 4, true));
  for (const name of ['uv', 'mat', 'mask']) out.setAttribute(name, from.getAttribute(name));
  out.setIndex(from.index);
  return out;
}
const q = new Vector3();

/** Two such meshes as one: from the other end of the street nobody sees through tulle. */
export function together(a: BufferGeometry, b: BufferGeometry): BufferGeometry {
  const out = new BufferGeometry();
  const count = a.getAttribute('position').count;
  for (const name of ['position', 'normal', 'uv', 'mat', 'mask']) {
    const [one, two] = [a.getAttribute(name), b.getAttribute(name)] as [BufferAttribute, BufferAttribute];
    const Kind = one.array.constructor as new (length: number) => Float32Array;
    const array = new Kind(one.array.length + two.array.length);
    array.set(one.array);
    array.set(two.array, one.array.length);
    out.setAttribute(name, new BufferAttribute(array, one.itemSize, one.normalized));
  }
  out.setIndex([...(a.index as BufferAttribute).array, ...Array.from((b.index as BufferAttribute).array, (corner) => corner + count)]);
  return out;
}

export class Far {
  readonly mesh: Mesh<BufferGeometry, SceneMaterial>;
  readonly #poses: Readonly<Record<FarPose, BufferGeometry>>;

  /** `take` puts him into a pose and gives what he looks like in it. */
  constructor(mesh: SkinnedMesh<BufferGeometry, SceneMaterial>, material: SceneMaterial, take: (pose: FarPose) => BufferGeometry) {
    this.#poses = Object.fromEntries(FAR_POSES.map((pose) => [pose, take(pose)])) as Record<FarPose, BufferGeometry>;
    this.mesh = new Mesh(this.#poses.stand, material);
    this.mesh.name = `${mesh.name} from afar`;
    // Whatever he does, he does it near his feet.
    for (const geometry of Object.values(this.#poses)) geometry.boundingSphere = mesh.boundingSphere;
  }

  show(pose: FarPose): void {
    this.mesh.geometry = this.#poses[pose];
  }

  dispose(): void {
    for (const geometry of Object.values(this.#poses)) geometry.dispose();
  }
}
