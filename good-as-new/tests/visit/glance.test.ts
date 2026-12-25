/** Whoever one talks to is in the picture, and beside a paper, wherever they stand. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import type { Player } from '../../src/world/camera/player.ts';
import { Glance } from '../../src/world/scenes/shop/visit/glance.ts';

const EYE = new Vector3(1.2, 1.6, 0.4);

/** Somebody who stands beside the roof and looks over it. */
function looker() {
  const camera = new PerspectiveCamera(55, 16 / 9, 0.05, 50);
  const rig = { eye: EYE.clone(), yaw: Math.PI / 2, pitch: 0.1, dock: null, way: null, get look() { return { yaw: rig.yaw, pitch: rig.pitch }; }, turn(yaw: number, pitch: number) {
    rig.yaw += yaw;
    rig.pitch += pitch;
    look();
  } };
  const look = (): void => {
    camera.position.copy(EYE);
    camera.rotation.set(rig.pitch, rig.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  };
  look();
  const glance = new Glance({ rig, leave() {} } as unknown as Player, camera);
  const waits = (seconds: number, face: Vector3): void => { for (let t = 0; t < seconds; t += 1 / 60) glance.step(1 / 60, face); };
  return { camera, glance, waits, rig };
}

for (let turn = 0; turn < 360; turn += 40) {
  const face = new Vector3(EYE.x + 2.2 * Math.cos(turn * Math.PI / 180), 1.55, EYE.z + 2.2 * Math.sin(turn * Math.PI / 180));
  test(`somebody at ${turn} degrees is on the side where one would look for him, and stays clear of the paper`, () => {
    const { camera, glance, waits } = looker();
    const side = glance.side(face);
    glance.beside(() => face);
    waits(1.2, face);
    const { x, y, z } = face.clone().project(camera);
    assert.ok(z < 1 && Math.abs(y) < 0.9, 'he is before you');
    assert.equal(x < 0 ? 'left' : 'right', side, `${x}`);
    assert.ok(Math.abs(x) > 0.45 && Math.abs(x) < 0.9, `${x} is beside a paper and not at the edge`);
  });
  test(`and at ${turn} degrees whoever has your hand is right before you`, () => {
    const { camera, glance, waits } = looker();
    glance.at(() => face);
    waits(1.2, face);
    const { x, y } = face.clone().project(camera);
    assert.ok(Math.hypot(x, y) < 0.05, `${x}, ${y}`);
  });
}

/** From the hat to the hands, and how broad a head is: metres from the middle of a face. */
const WHOLE = [[0, 0.24], [0, -0.45], [-0.14, 0], [0.14, 0]] as const;
/** Eyes above the floor and metres away: the beekeeper has bent down all his life, and stands an arm's length from you. */
const SIZES = [[1.3, 0.8], [1.3, 1.1], [1.6, 0.9], [1.6, 2.2], [1.75, 1.3]] as const;

for (const how of ['beside', 'answers', 'brings'] as const) {
  for (const [high, far] of SIZES) {
    for (const turn of [0, 100, 250]) {
      test(`${how}: of somebody ${high} m high, ${far} m away at ${turn} degrees, one sees the whole head and the hands`, () => {
        const { camera, glance, waits } = looker();
        const face = new Vector3(EYE.x + far * Math.cos(turn * Math.PI / 180), high, EYE.z + far * Math.sin(turn * Math.PI / 180));
        glance[how](() => face);
        waits(1.2, face);
        const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        for (const [x, y] of WHOLE) {
          const seen = face.clone().addScaledVector(right, x).setY(high + y).project(camera);
          assert.ok(Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1, `${x}, ${y} is at ${seen.x.toFixed(2)}, ${seen.y.toFixed(2)}`);
        }
      });
    }
  }
}

test('and nobody stares after whoever has paid and goes', () => {
  const { glance, waits, rig } = looker();
  const face = new Vector3(EYE.x, 1.6, EYE.z - 1.2);
  glance.answers(() => face);
  waits(1.2, face);
  face.set(EYE.x + 1.6, 1.6, EYE.z - 1.6);
  waits(1, face);
  const { yaw } = rig;
  assert.ok(yaw < -0.5, 'round you one goes along with them');
  face.set(EYE.x + 4, 1.6, EYE.z + 1);
  waits(1, face);
  assert.equal(rig.yaw, yaw);
});

test('somebody who walks has not come yet', () => {
  const { glance, waits } = looker();
  const face = new Vector3(3, 1.6, 0);
  for (let i = 0; i < 60; i++) {
    face.x -= 1 / 60;
    waits(1 / 60, face);
  }
  assert.equal(glance.stands, false);
  waits(0.7, face);
  assert.equal(glance.stands, true);
});

/** From the bonnet round to the door, at the pace of somebody who has been called. */
const comes = (t: number): Vector3 => new Vector3(0.2 - 1.6 * Math.sin(t), 1.6, 0.4 - 3 * Math.cos(t));

test('one goes along with whoever comes over, and doesn\'t stare at the place where he was', () => {
  const { camera, glance, waits } = looker();
  const face = comes(0);
  glance.at(() => face);
  waits(1, face);
  for (let t = 0; t < 2.6; t += 0.6 / 60) {
    face.copy(comes(t));
    waits(1 / 60, face);
    const { x, z } = face.clone().project(camera);
    assert.ok(z < 1 && Math.abs(x) < 0.8, `after ${t.toFixed(1)} he is at ${x.toFixed(2)}`);
  }
});

test('unless one looks somewhere else, or walks: then nobody turns one\'s head', () => {
  for (const does of ['looks', 'walks'] as const) {
    const { glance, waits, rig } = looker();
    const face = comes(0);
    glance.at(() => face);
    waits(1.2, face);
    if (does === 'looks') rig.turn(0.4, 0);
    else rig.eye.x += 0.2;
    const { yaw } = rig;
    face.copy(comes(2));
    waits(2, face);
    assert.equal(rig.yaw, yaw, does);
  }
});
