/**
 * Loose hair on everything woollen. Seen against the light it is what tells a puppet's coat from a
 * picture of a coat, and no picture can do it, because it stands out from the outline.
 *
 * It grows by itself on every mesh that has the right crafts, keeps to the bones of its mesh, and
 * is one more call. From a few metres away nobody sees it: hide it there.
 */
import { BufferAttribute, BufferGeometry, SkinnedMesh, Vector3 } from 'three';
import type { Mesh } from 'three';
import type { SceneMaterial } from '../../render/materials.ts';
import { craftIndex } from '../../render/vertex.ts';
import type { CraftName } from '../../render/vertex.ts';
import { luck } from './twos.ts';

/** Hairs per square metre, their length and width in metres, and how far they lean over, 0..1. */
const WOOL: Partial<Record<CraftName, readonly [many: number, long: number, wide: number, lean: number]>> = {
  knit: [3200, 0.021, 0.0016, 0.75],
  // Longer or darker than this they are thorns on a cap.
  felt: [11000, 0.009, 0.0009, 0.95],
  hair: [7000, 0.021, 0.0019, 0.9],
  weave: [1300, 0.014, 0.0015, 0.7],
  rope: [16000, 0.012, 0.0011, 0.6],
};

const BY_INDEX = new Map(Object.entries(WOOL).map(([name, numbers]) => [craftIndex(name), numbers]));

/** The hair for one geometry, or null if nothing on it is woollen. `than` is for something that is scaled afterwards. */
export function fibres(geometry: BufferGeometry, seed = 1, than = { many: 1, long: 1 }): BufferGeometry | null {
  const read = (name: string) => geometry.getAttribute(name) as BufferAttribute;
  const [position, normal, uv, mat, mask] = [read('position'), read('normal'), read('uv'), read('mat'), read('mask')];
  const skins = geometry.hasAttribute('skinIndex') ? [read('skinIndex'), read('skinWeight')] as const : null;
  const index = geometry.index as BufferAttribute;
  const out = { position: [] as number[], normal: [] as number[], uv: [] as number[], mat: [] as number[], mask: [] as number[], bones: [] as number[], pulls: [] as number[], index: [] as number[] };
  const [a, b, c, n, side, way, p] = Array.from({ length: 7 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  let owed = 0;
  let count = 0;
  for (let t = 0; t < index.count; t += 3) {
    const corners = [index.getX(t), index.getX(t + 1), index.getX(t + 2)] as const;
    const wool = BY_INDEX.get(mat.getX(corners[0]));
    if (wool === undefined) continue;
    const [many, long, wide, lean] = [wool[0] * than.many, wool[1] * than.long, wool[2] * than.long, wool[3]];
    a.fromBufferAttribute(position, corners[0]);
    b.fromBufferAttribute(position, corners[1]);
    c.fromBufferAttribute(position, corners[2]);
    owed += side.subVectors(b, a).cross(way.subVectors(c, a)).length() * 0.5 * many;
    for (; owed >= 1; owed--) {
      const r = (k: number) => luck(count * 7 + k, seed);
      let [u, v] = [r(0), r(1)];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      // What a point is made of comes from the nearest corner, where it is from all three.
      const near = corners[u > 0.5 ? 1 : v > 0.5 ? 2 : 0] as number;
      const mix = (from: BufferAttribute, to: Vector3) => to.set(0, 0, 0)
        .addScaledVector(p.fromBufferAttribute(from, corners[0]), 1 - u - v)
        .addScaledVector(p.fromBufferAttribute(from, corners[1]), u)
        .addScaledVector(p.fromBufferAttribute(from, corners[2]), v);
      mix(normal, n).normalize();
      side.set(r(2) - 0.5, r(3) - 0.5, r(4) - 0.5).cross(n).normalize();
      const start = mix(position, new Vector3());
      const length = long * (0.45 + 1.1 * r(5) ** 2);
      const flat = new Vector3().crossVectors(side, n);
      const first = out.position.length / 3;
      for (let k = 0; k < 3; k++) {
        // Bent over like a hook: up first, then along the cloth.
        const s = k / 2;
        way.copy(start).addScaledVector(n, length * s * (1 - lean * 0.62 * s) - 0.05 * long).addScaledVector(flat, length * lean * s * s);
        for (const edge of k < 2 ? [-1, 1] : [0]) {
          p.copy(way).addScaledVector(side, edge * wide * (0.5 - 0.15 * k));
          out.position.push(p.x, p.y, p.z);
          out.normal.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127), 0);
          out.uv.push(uv.getX(near) + r(6) * 0.2, uv.getY(near) + r(6) * 0.13);
          out.mat.push(mat.getX(near), mat.getY(near), mat.getZ(near), mat.getW(near));
          out.mask.push(Math.round(mask.getX(near) * 170), 0, Math.round(mask.getZ(near) * 255), 0);
          if (skins !== null) {
            for (let j = 0; j < 4; j++) {
              out.bones.push(skins[0].getComponent(near, j));
              out.pulls.push(Math.round(skins[1].getComponent(near, j) * 255));
            }
          }
        }
      }
      // Both sides, because which one is seen is pure chance.
      for (const [i, j, k] of [[0, 1, 2], [1, 3, 2], [2, 3, 4]] as const) {
        out.index.push(first + i, first + j, first + k, first + i, first + k, first + j);
      }
      count++;
    }
  }
  if (count === 0) return null;
  const grown = new BufferGeometry();
  grown.setAttribute('position', new BufferAttribute(new Float32Array(out.position), 3));
  grown.setAttribute('normal', new BufferAttribute(new Int8Array(out.normal), 4, true));
  grown.setAttribute('uv', new BufferAttribute(new Float32Array(out.uv), 2));
  grown.setAttribute('mat', new BufferAttribute(new Uint8Array(out.mat), 4));
  grown.setAttribute('mask', new BufferAttribute(new Uint8Array(out.mask), 4, true));
  if (skins !== null) {
    grown.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(out.bones), 4));
    grown.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(out.pulls), 4, true));
  }
  grown.setIndex(out.index);
  grown.boundingSphere = geometry.boundingSphere;
  return grown;
}

/** Lets wool grow on a skinned mesh, in the colours the mesh has, `nap` times as long as usual. Returns null if there is nothing woollen. */
export function furred(mesh: SkinnedMesh<BufferGeometry, SceneMaterial>, seed: number, nap = 1): Mesh | null {
  const grown = fibres(mesh.geometry, seed, { many: 1, long: nap });
  if (grown === null) return null;
  const hair = new SkinnedMesh(grown, mesh.material);
  hair.bind(mesh.skeleton, mesh.bindMatrix);
  hair.boundingSphere = mesh.boundingSphere;
  hair.raycast = () => {};
  mesh.add(hair);
  return hair;
}
