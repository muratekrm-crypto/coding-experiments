/**
 * The hem of a coat hangs beside a resting arm, and a pack that weighs its points by distance pins
 * some of them to that arm: stretch it, and the hem flies up like a sail. Points that are farther
 * from the arm than any sleeve is wide go back to the hips.
 */
import { Line3, Vector3 } from 'three';
import type { BufferAttribute, SkinnedMesh } from 'three';
import type { Model } from '../../render/model.ts';

/** Metres. No sleeve is wider than this round its bone. */
const SLEEVE = 0.095;

export function freeHem(model: Model, mesh: SkinnedMesh): void {
  const { bones } = mesh.skeleton;
  const hips = bones.findIndex(({ name }) => name === 'bone:hips');
  if (hips < 0) return;
  const { nodes } = model.mould.pack;
  const places = model.mould.places();
  const at = (name: string) => new Vector3().setFromMatrixPosition(places[nodes.findIndex((node) => node.name === name)]!);
  const [joints, pulls, points] = ['skinIndex', 'skinWeight', 'position'].map((name) => mesh.geometry.getAttribute(name) as BufferAttribute) as [BufferAttribute, BufferAttribute, BufferAttribute];
  const [p, near] = [new Vector3(), new Vector3()];
  for (const side of ['l', 'r']) {
    if (!bones.some(({ name }) => name === `bone:fore_${side}`)) continue;
    const [shoulder, elbow, wrist] = [at(`bone:arm_${side}`), at(`bone:fore_${side}`), at(`bone:hand_${side}`)];
    const arm = [new Line3(shoulder, elbow), new Line3(elbow, wrist)];
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i);
      if (arm.some((bone) => bone.closestPointToPoint(p, true, near).distanceTo(p) < SLEEVE)) continue;
      for (let k = 0; k < 4; k++) {
        const { name } = bones[joints.getComponent(i, k)]!;
        if (pulls.getComponent(i, k) > 0 && (name === `bone:arm_${side}` || name === `bone:fore_${side}`)) joints.setComponent(i, k, hips);
      }
    }
  }
  joints.needsUpdate = true;
}
