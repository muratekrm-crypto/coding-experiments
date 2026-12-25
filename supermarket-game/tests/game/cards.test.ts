/** Flat cartons under the arm: where one sees them. src/game/carry/carry.ts */
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLAT } from '../../src/render/goods/cards';
import { fieldIn } from '../../src/shared/field';
import { startLab, type Lab } from './lab';

const EIGHT = FLAT.d * 8;

/** The parts of the picture, −1 to 1, in which points of all the eight are seen. */
function seen(lab: Lab, aspect: number): Vector3[] {
  const { eye, pose, carry } = lab.player;
  const camera = new PerspectiveCamera(fieldIn(58, aspect), aspect, 0.05, 50);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(pose.pitch, pose.heading + Math.PI, 0, 'YXZ');
  camera.updateMatrixWorld();
  const { cards } = carry;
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

async function carrying(withCarton: boolean): Promise<Lab> {
  const lab = await startLab();
  const { shop, player: { hands } } = lab.state;
  lab.place(6.5, -2.2, { x: 6.5, y: 1.62, z: -6 });
  hands.left = { kind: 'cards', count: 8 };
  if (withCarton) {
    const carton = Object.values(shop.cartons).find(({ at }) => at.where !== 'hands');
    if (!carton) throw new Error('No carton');
    carton.at = { where: 'hands', by: 0 };
    hands.right = { kind: 'carton', carton: carton.id };
  }
  lab.run(1);
  return lab;
}

/** Turns the head there and waits until everything is at rest. */
function look(lab: Lab, degrees: number): void {
  const { x, z, heading } = lab.player.pose;
  const far = Math.cos((degrees * Math.PI) / 180);
  lab.lookAt(x + Math.sin(heading) * far, lab.player.eye.y + Math.sin((degrees * Math.PI) / 180), z + Math.cos(heading) * far);
  lab.run(0.6);
}

describe('eight flat cartons under the arm', () => {
  it.each([750 / 800, 1280 / 720, 2560 / 1080])('beside a carton in both hands they are a corner at the lower left at most: %f', async (aspect) => {
    const lab = await carrying(true);
    // An upright window shows more of what is below, and so the corner a little earlier and higher.
    const clear = aspect < 1 ? [60, 0, -30] : [60, 0, -30, -50];
    for (const degrees of [60, 0, -30, -50, -62]) {
      look(lab, degrees);
      const points = seen(lab, aspect);
      if (clear.includes(degrees)) expect(points, `${degrees}°`).toEqual([]);
      for (const { x, y } of points) {
        expect(x).toBeLessThan(-0.15);
        expect(y).toBeLessThan(aspect < 1 ? -0.55 : -0.7);
      }
    }
  });

  it('alone they are seen by whoever looks down for them', async () => {
    const lab = await carrying(false);
    look(lab, 0);
    expect(seen(lab, 16 / 9)).toEqual([]);
    look(lab, -45);
    expect(seen(lab, 16 / 9).length).toBeGreaterThan(20);
  });

  it('they go from one place to the other without a jump, and never through the floor', async () => {
    const lab = await carrying(true);
    const { hands } = lab.state.player;
    const lowest = () => (lab.player.carry.cards?.y ?? 0) - (FLAT.h / 2) * Math.sin(lab.player.carry.cards?.pitch ?? 0);
    for (const isCrouched of [false, true]) {
      if (isCrouched) lab.down('KeyC');
      for (const carton of [hands.right, null, hands.right]) {
        hands.right = carton;
        let last = { ...lab.player.carry.cards };
        for (let i = 0; i < 40; i++) {
          lab.frame(1 / 60);
          const now = { ...lab.player.carry.cards };
          expect(Math.hypot((now.x ?? 0) - (last.x ?? 0), (now.y ?? 0) - (last.y ?? 0), (now.z ?? 0) - (last.z ?? 0))).toBeLessThan(0.12);
          expect(lowest()).toBeGreaterThan(0);
          last = now;
        }
      }
    }
  });
});
