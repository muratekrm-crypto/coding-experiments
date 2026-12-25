/** Flat cartons under the arm: which parts of them one sees. */
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import type { Player } from '../../src/game/player';
import { FLAT } from '../../src/render/goods/cards';
import { fieldIn } from '../../src/shared/field';

const EIGHT = FLAT.d * 8;

/** The parts of the picture, −1 to 1, in which points of all the eight are seen, in a window that is so much wider than high. */
export function seenOfCards({ eye, pose, carry: { cards } }: Pick<Player, 'eye' | 'pose' | 'carry'>, aspect: number): Vector3[] {
  const camera = new PerspectiveCamera(fieldIn(58, aspect), aspect, 0.05, 50);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(pose.pitch, pose.heading + Math.PI, 0, 'YXZ');
  camera.updateMatrixWorld();
  if (!cards) throw new Error('No cardboard');
  const place = new Matrix4().makeRotationFromEuler(camera.rotation.clone().set(cards.pitch, cards.heading, cards.roll, 'YXZ')).setPosition(cards.x, cards.y, cards.z);
  const points: Vector3[] = [];
  for (let x = 0; x <= 12; x++) for (const y of [0, 0.5, 1]) for (let z = 0; z <= 12; z++) {
    const point = new Vector3((x / 12 - 0.5) * FLAT.w, y * EIGHT, (z / 12 - 0.5) * FLAT.h).applyMatrix4(place);
    if (point.clone().applyMatrix4(camera.matrixWorldInverse).z > -0.05) continue;
    point.project(camera);
    if (Math.abs(point.x) < 1 && Math.abs(point.y) < 1) points.push(point);
  }
  return points;
}
