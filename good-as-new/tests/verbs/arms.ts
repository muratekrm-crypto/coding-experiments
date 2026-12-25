/**
 * Whose arms are these? One's own come into the picture from below or through the lower two thirds of its sides, and
 * an elbow one sees isn't above both that and its hand. Anything else looks like somebody who stands at the other side.
 */
import { Matrix4, Vector3, Vector4 } from 'three';
import type { ArmPose } from '../../src/hands/arm.ts';
import { alongAt } from '../../src/hands/bay.ts';
import type { Bolt } from '../../src/hands/bolts.ts';
import type { Lab } from './lab.ts';

export interface Seen {
  readonly x: number;
  readonly y: number;
  readonly deep: number;
}
type Joints = Pick<ArmPose, 'wrist' | 'elbow' | 'shoulder'>;

/** Two thirds up. */
const HIGHEST = 1 / 3;
const inside = ({ x, y, deep }: Seen): boolean => deep > 0.05 && Math.abs(x) < 1 && Math.abs(y) < 1;

/** What is wrong with an arm, in words, or null. A hand nobody sees may be anywhere. */
export function strange({ wrist, elbow, shoulder }: Joints, see: (at: Vector3) => Seen): string | null {
  const [hand, bent] = [see(wrist), see(elbow)];
  for (let i = 0; i <= 160; i++) {
    const at = see(i <= 80 ? shoulder.clone().lerp(elbow, i / 80) : elbow.clone().lerp(wrist, i / 80 - 1));
    if (!inside(at)) continue;
    if (at.y > HIGHEST) return `comes in at ${at.x.toFixed(2)} ${at.y.toFixed(2)}`;
    break;
  }
  return inside(bent) && bent.y > HIGHEST && bent.y > hand.y ? `has its elbow at ${bent.x.toFixed(2)} ${bent.y.toFixed(2)}` : null;
}

/** Pictures in a row somebody has to see something in to notice it: a tenth of a second. A hand that swings a bar in comes round the corner in less. */
const NOTICED = 6;

/** Looks at both arms in every picture from now on, and collects what is wrong with them for longer than a blink. */
export function watchArms(l: Lab): readonly string[] {
  const found: string[] = [];
  const row = { left: 0, right: 0 };
  const see = (at: Vector3): Seen => {
    const deep = -at.clone().applyMatrix4(l.camera.matrixWorldInverse).z;
    const { x, y } = at.clone().project(l.camera);
    return { x, y, deep };
  };
  l.each.push(() => {
    l.camera.updateMatrixWorld();
    for (const limb of Object.values(l.work.limbs)) {
      const what = limb.drawn === null ? null : strange(limb.drawn, see);
      row[limb.side] = what === null ? 0 : row[limb.side] + 1;
      if (row[limb.side] === NOTICED) found.push(`${l.player.rig.dock?.id}, ${limb.side}, ${limb.to}: ${what}`);
    }
  });
  return found;
}

/** Share of the ring on a bolt that no hand and no sleeve is in front of. */
export function ringShown({ camera, work }: Lab, bolt: Bolt): number {
  camera.updateMatrixWorld();
  const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const onScreen = ({ x, y, z }: Vector3): Seen => {
    const at = new Vector4(x, y, z, 1).applyMatrix4(view);
    return { x: at.x / at.w, y: at.y / at.w, deep: at.w };
  };
  const [out, size] = [bolt.out(), bolt.spot.size / 13];
  const ring = Array.from({ length: 32 }, (_, i) => onScreen(
    bolt.ring(0).addScaledVector(out, 0.004 * size).addScaledVector(alongAt(out, i * 11.25), (i % 2 === 0 ? 0.0088 : 0.0112) * size)));
  const hidden = new Set<Seen>();
  const at = new Vector3();
  for (const mesh of Object.values(work.limbs).flatMap(({ meshes }) => meshes)) {
    if (!mesh.visible) continue;
    mesh.updateWorldMatrix(true, true);
    const index = mesh.geometry.index!;
    const points = Array.from({ length: mesh.geometry.getAttribute('position').count }, (_, i) => onScreen(mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld)));
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => points[index.getX(i + k)]!) as [Seen, Seen, Seen];
      if (Math.min(a.deep, b.deep, c.deep) < 0.02) continue;
      const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      for (const point of ring) {
        const toC = ((b.x - a.x) * (point.y - a.y) - (point.x - a.x) * (b.y - a.y)) / area;
        const toB = ((point.x - a.x) * (c.y - a.y) - (c.x - a.x) * (point.y - a.y)) / area;
        if (toB >= 0 && toC >= 0 && toB + toC <= 1 && a.deep * (1 - toB - toC) + b.deep * toB + c.deep * toC < point.deep) hidden.add(point);
      }
    }
  }
  return 1 - hidden.size / ring.length;
}
