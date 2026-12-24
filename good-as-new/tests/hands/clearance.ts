/** Counts where hand, sleeve and spanner go through metal, as they are drawn in this frame. */
import { Mesh, Object3D, Vector3 } from 'three';
import { Tris } from '../../src/hands/tris.ts';
import type { rig } from './rig.ts';

type Rig = Awaited<ReturnType<typeof rig>>;

export interface Clash {
  readonly hand: number;
  /** The hand in the alternator, which it has to touch to hold it. */
  readonly part: number;
  readonly sleeve: number;
  readonly spanner: number;
}

const edges = new Map<Mesh, readonly (readonly [number, number])[]>();

function edgesOf(mesh: Mesh): readonly (readonly [number, number])[] {
  let own = edges.get(mesh);
  if (own === undefined) {
    const index = mesh.geometry.index!;
    const seen = new Map<number, readonly [number, number]>();
    for (let i = 0; i < index.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
      const [x, y] = [index.getX(i + a), index.getX(i + b)].sort((p, q) => p - q) as [number, number];
      seen.set(x * 65536 + y, [x, y]);
    }
    edges.set(mesh, (own = [...seen.values()]));
  }
  return own;
}

export function count(mesh: Mesh, solids: readonly Tris[], keep: (at: Vector3) => boolean): number {
  mesh.updateWorldMatrix(true, false);
  const at = Array.from({ length: mesh.geometry.getAttribute('position').count }, (_, i) => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
  return edgesOf(mesh).filter(([a, b]) => keep(at[a]!) && solids.some((solid) => solid.crosses(at[a]!, at[b]!))).length;
}

/** The alternator as it lies there now, which is metal like the rest. */
function alternator({ hands: { bay } }: Rig): Tris {
  bay.alternatorMesh.updateWorldMatrix(true, false);
  return new Tris([{ geometry: bay.alternatorMesh.geometry, matrix: bay.alternatorMesh.matrixWorld }] as never);
}

/** `near`: metres around the ring within which the spanner may touch, because that is what it's for. */
export function clash(r: Rig, near = 0.03): Clash {
  const { scene, hands: { bay, work } } = r;
  scene.updateMatrixWorld(true);
  const part = [alternator(r)];
  const car = [bay.tris];
  const solids = [...car, ...part];
  const [hand, sleeve, upper] = ['hand mesh', 'sleeve mesh', 'upper sleeve mesh'].map((name) => work.limb.hand.meshes.find((one) => one.name === name)!) as [Mesh, Mesh, Mesh];
  const all = () => true;
  let spanner = 0;
  if (work.size !== null) {
    const { object } = work.limb.spanners.get(work.size)!;
    object.traverse((one: Object3D) => { if (one instanceof Mesh) spanner += count(one, solids, (at) => at.distanceTo(work.limb.carried.at) > near); });
  }
  return {
    hand: count(hand, car, all),
    part: count(hand, part, all),
    sleeve: count(sleeve, solids, all) + count(upper, solids, all),
    spanner,
  };
}
