/**
 * Everybody does everything there is. Feet that carry somebody stay where they are, knees bend one
 * way, and no hand goes through the tin of a car.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, Vector3 } from 'three';
import type { BufferAttribute } from 'three';
import type { Person } from '../../src/world/people/act.ts';
import { CLIPS } from '../../src/world/people/clips/index.ts';
import type { ClipName } from '../../src/world/people/clips/index.ts';
import { EXPRESSIONS } from '../../src/world/people/face.ts';
import type { Feeling } from '../../src/world/people/face.ts';
import { ahead } from '../../src/world/people/puppet-moves.ts';
import type { Puppet } from '../../src/world/people/puppet.ts';
import { SIDES } from '../../src/world/people/puppet-rig.ts';
import type { Side } from '../../src/world/people/puppet-rig.ts';
import { boneAt } from '../puppet/people.ts';
import { Corner, EVERYBODY, THREE, begins } from './cast.ts';

/** Seconds that a clip is watched for, if nine are not enough. */
const LONG: Readonly<Partial<Record<ClipName, number>>> = { gets_in: 26, tries: 40, pushes: 14, calendar: 24, minds: 24, nods_off: 20, laces: 22, tyre: 16 };

const inBox = ({ x, y, z }: Vector3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): number => Math.min(x - x0, x1 - x, y - y0, y1 - y, z - z0, z1 - z);
/** Metres that a point is inside the tin of the Keklik, its bonnet up. In the cabin and over the engine there is air. */
function inTin(p: Vector3): number {
  if (inBox(p, -0.6, 0.6, 0.45, 2, -1.88, -0.72) > 0 || inBox(p, -0.84, 0.84, 0.27, 1.42, -0.6, 1.4) > 0) return 0;
  // The roof is round at its edges.
  const roof = 1.43 + Math.min(0.045, (0.62 - Math.abs(p.x)) * 0.4);
  return Math.max(0, inBox(p, -0.74, 0.74, 0.35, 0.86, -1.95, 2.02), inBox(p, -0.62, 0.62, 1.3, roof, -0.3, 1.2));
}

/** A point as the open door has it: how far along from the hinge, how high, and how far inside. */
function atDoor(p: Vector3, { doorNow }: Corner): Vector3 {
  const [x, z] = [p.x + 0.822, p.z + 0.553];
  const turned = (-62 * doorNow * Math.PI) / 180;
  const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
  return new Vector3(x * sin + z * cos, p.y, x * cos - z * sin);
}

/** Metres that hair and the brim of a cap give way under a roof. */
const SOFT = 0.035;
/** How deep a point is in the edge of the roof above the window, or in the roof itself. */
const inRoof = ({ x, y, z }: Vector3): number => {
  if (z < -0.3 || z > 0.55 || y > 1.6) return 0;
  return Math.max(0, x > -0.57 && x < 0.57 ? y - 1.46 : Math.min(x + 0.67, -0.57 - x, y - 1.365, 1.45 - y));
};
/** Some points of the head with its hair, as the bone of the head has them. */
function skullOf({ mesh, rig }: Puppet): () => Vector3[] {
  const [points, neck, { bone, rest }] = [mesh.geometry.getAttribute('position'), rig.joint('neck').rest.at.y, rig.joint('head')];
  const skull: Vector3[] = [];
  for (let i = 0; i < points.count; i += 60) if (points.getY(i) > neck + 0.1) skull.push(new Vector3().fromBufferAttribute(points as BufferAttribute, i).sub(rest.at));
  return () => skull.map((p) => p.clone().applyMatrix4(bone.matrixWorld));
}

interface Seen {
  /** Metres that a head is in the roof of the car. */
  roof: number;
  slid: number;
  back: number;
  tin: number;
  /** How often a hand, an elbow or a head has gone through a door, or through its glass. */
  doors: number;
}
function watch(person: Person, corner: Corner, poses: number): Seen {
  const seen: Seen = { slid: 0, back: 0, tin: 0, doors: 0, roof: 0 };
  const skull = skullOf(person.puppet);
  const sides = new Map<string, Vector3>();
  const carries: Record<Side, Vector3 | null> = { r: null, l: null };
  const { puppet } = person;
  for (let i = 0; i < poses; i++) {
    corner.pass();
    for (const side of SIDES) {
      const foot = puppet.moves.feet[side];
      const [hip, knee, ankle, ball] = (['thigh', 'shin', 'foot', 'toe'] as const).map((name) => boneAt(puppet, `${name}_${side}`)) as [Vector3, Vector3, Vector3, Vector3];
      assert.ok(Number.isFinite(ball.x + knee.y + hip.z), `${person.name} is nowhere while he does ${person.doing.join()}`);
      seen.back = Math.max(seen.back, -knee.clone().sub(hip.clone().add(ankle).multiplyScalar(0.5)).dot(ahead(foot.yaw)));
      // Toes stay where they are, however high the heel is. Feet below a chair carry nobody.
      const was = carries[side];
      if (!foot.planted || foot.pitch < 0 || puppet.moves.seated > 0.05) carries[side] = null;
      else if (was === null) carries[side] = ball;
      else seen.slid = Math.max(seen.slid, Math.hypot(ball.x - was.x, ball.z - was.z));
      for (const bone of ['hand', 'index2', 'middle2']) seen.tin = Math.max(seen.tin, inTin(boneAt(puppet, `${bone}_${side}`)));
      for (const bone of [`hand_${side}`, `fore_${side}`, 'head']) {
        const [before, now] = [sides.get(bone), atDoor(boneAt(puppet, bone), corner)];
        sides.set(bone, now);
        if (before === undefined || Math.sign(before.z) === Math.sign(now.z)) continue;
        // A sleeve may lie against the glass, but nothing goes on to the other side.
        if (bone.startsWith('fore') && Math.min(Math.abs(before.z), Math.abs(now.z)) < 0.035) continue;
        const { x, y } = before.clone().add(now).multiplyScalar(0.5);
        if (x > 0.04 && x < 0.72 && y > 0.35 && y < 0.92 + 0.4 * Math.min(1, x / 0.3) * (1 - corner.window)) seen.doors++;
      }
      // An arm that hangs out of the window goes over the edge of the door, not through it.
      const arm = ([`arm_${side}`, `fore_${side}`, `hand_${side}`] as const).map((bone) => atDoor(boneAt(puppet, bone), corner)) as [Vector3, Vector3, Vector3];
      for (const [a, b] of [[arm[0], arm[1]], [arm[1], arm[2]]] as const) {
        if (Math.sign(a.z) === Math.sign(b.z)) continue;
        const { x, y } = a.clone().lerp(b, a.z / (a.z - b.z));
        if (x > 0.04 && x < 0.72 && y > 0.35 && y < 0.92) seen.doors++;
      }
    }
    if (puppet.moves.seated > 0.3) for (const p of skull()) seen.roof = Math.max(seen.roof, inRoof(p));
  }
  return seen;
}

for (const name of EVERYBODY) {
  test(`${name} does everything there is: no foot slides, no hand goes through the car`, async () => {
    const wrong: string[] = [];
    for (const clip of Object.keys(CLIPS) as ClipName[]) {
      const corner = await Corner.open();
      const person = await corner.comes(name);
      // Who waves has wound the glass down first.
      if (clip === 'waves_out') corner.window = 1;
      begins(person, clip);
      const { slid, back, tin, doors, roof } = watch(person, corner, (LONG[clip] ?? 9) * 12);
      if (slid > 0.005) wrong.push(`${clip}: a foot slides ${(slid * 1000).toFixed(1)} mm`);
      if (back > 0.02) wrong.push(`${clip}: a knee bends backwards by ${(back * 1000).toFixed(0)} mm`);
      if (tin > 0.025) wrong.push(`${clip}: a hand is ${(tin * 100).toFixed(1)} cm deep in the car`);
      if (doors > 0) wrong.push(`${clip}: a hand goes through the door ${doors} times`);
      if (roof > SOFT) wrong.push(`${clip}: a head is ${(roof * 100).toFixed(1)} cm in the roof`);
      if (clip === 'gets_out' && person.puppet.moves.sits) wrong.push('gets_out: he still sits');
      person.dispose();
    }
    assert.deepEqual(wrong, []);
  });
}

test('the owners turn their own key: quiet, chirps and screams, and nothing goes through anything', async () => {
  const wrong: string[] = [];
  for (const name of EVERYBODY) {
    for (const noise of ['quiet', 'chirps', 'screams'] as const) {
      const corner = await Corner.open();
      const person = await corner.comes(name);
      person.place(new Vector3(-1.6, 0, 1.6), 0);
      person.ears.noise = noise;
      person.do('tries');
      const { slid, tin, doors, roof } = watch(person, corner, 46 * 12);
      if (person.puppet.moves.sits && SIDES.some((side) => boneAt(person.puppet, `toe_${side}`).y < 0.28)) wrong.push(`${name}: his shoes go through the floor of the car`);
      if (slid > 0.005 || tin > 0.025 || doors > 0 || roof > SOFT) wrong.push(`${name}, ${noise}: ${(slid * 1000).toFixed(1)} mm, ${(tin * 100).toFixed(1)} cm, ${doors} times through the door, ${(roof * 100).toFixed(1)} cm in the roof`);
      const told = corner.heard.filter(({ what }) => what === 'key').map(({ much }) => much);
      // Nobody bears a scream for long, except the one who can't hear it. A quiet car nobody turns off.
      assert.equal(told[0], 2, `${name} never turned the key`);
      assert.deepEqual(told.slice(1), noise === 'screams' && name !== 'sabri' ? [0] : [], `${name}, ${noise}`);
      person.dispose();
    }
  }
  assert.deepEqual(wrong, []);
});

test('everybody walks the way he feels: angry people arrive long before sad ones, and no foot slides', async () => {
  const paces = new Map<string, number>();
  for (const name of EVERYBODY) {
    for (const feeling of Object.keys(EXPRESSIONS) as Feeling[]) {
      const corner = await Corner.open();
      const person = await corner.comes(name);
      person.place(new Vector3(-1.45, 0, 3.4), 0);
      person.feel(feeling);
      watch(person, corner, 24);
      person.do('goes', { at: [-1.45, 0, -2.4] });
      const { slid, back } = watch(person, corner, 40);
      assert.ok(slid < 0.005 && back < 0.02, `${name}, ${feeling}: slides ${(slid * 1000).toFixed(1)} mm, a knee ${(back * 1000).toFixed(0)} mm the wrong way`);
      paces.set(`${name} ${feeling}`, 3.4 - person.puppet.position.z);
      person.dispose();
    }
    const pace = (feeling: Feeling): number => paces.get(`${name} ${feeling}`) as number;
    assert.ok(pace('furious') > pace('calm') * 1.2 && pace('calm') > pace('hurt') * 1.2, `${name}: ${[...paces].filter(([who]) => who.startsWith(name)).map(([who, far]) => `${who} ${far.toFixed(2)}`).join(', ')}`);
  }
});

test('whoever is called away from his tea or his seeds has empty hands to answer with', async () => {
  const wrong: string[] = [];
  for (const [name, clip] of [['sabri', 'tea_watched'], ['sabri', 'drinks'], ['sabri', 'chalk'], ['fikret', 'seeds'], ['hayri', 'notebook']] as const) {
    for (let poses = 6; poses < 110; poses += 8) {
      const corner = await Corner.open();
      const person = await corner.comes(name);
      begins(person, clip);
      const before = [person.things.in('r'), person.things.in('l')];
      for (let i = 0; i < poses; i++) corner.pass();
      person.do('signs', { how: 'wait' });
      corner.pass();
      for (const [i, side] of (['r', 'l'] as const).entries()) {
        const holds = person.things.in(side);
        if (holds !== null && !before.includes(holds)) wrong.push(`${name} ${clip} after ${poses} poses: ${holds} in his ${side} hand (${before[i] ?? 'nothing'} before)`);
      }
      person.dispose();
    }
  }
  assert.deepEqual(wrong, []);
});

test('whoever pulls the door shut from inside, or pushes it open, has no fingers in its tin', async () => {
  const wrong: string[] = [];
  for (const name of EVERYBODY) {
    for (const clip of ['gets_in', 'gets_out'] as const) {
      const corner = await Corner.open();
      const person = await corner.comes(name);
      const { puppet } = person;
      begins(person, clip);
      let near = 1;
      for (let i = 0; i < 26 * 12; i++) {
        corner.pass();
        if (puppet.moves.seated < 0.9) continue;
        for (const bone of ['index2_l', 'middle2_l']) {
          const { x, y, z } = atDoor(boneAt(puppet, bone), corner);
          if (x > 0.04 && x < 0.72 && y > 0.35 && y < 0.86) near = Math.min(near, z);
        }
      }
      // The skin of the door is two centimetres from the plane that `atDoor` measures from.
      if (near < 0.035) wrong.push(`${name} ${clip}: ${((0.035 - near) * 100).toFixed(1)} cm`);
      person.dispose();
    }
  }
  assert.deepEqual(wrong, []);
});

test('whoever misses his watch looks for it where one sits: a finger on the bare wrist, before the belly', async () => {
  for (const name of EVERYBODY) {
    const corner = await Corner.open();
    const person = await corner.comes(name);
    person.place(new Vector3(0, 0, 3), 0);
    for (let i = 0; i < 20; i++) corner.pass();
    person.do('no_watch');
    let near = Infinity;
    for (let i = 0; i < 60; i++) {
      corner.pass();
      const [right, left, hips] = ['hand_r', 'hand_l', 'hips'].map((bone) => boneAt(person.puppet, bone)) as [Vector3, Vector3, Vector3];
      // Behind a back they are close to each other all day.
      if (hips.z - Math.max(right.z, left.z) > 0.1) near = Math.min(near, right.distanceTo(left));
    }
    assert.ok(near < 0.2, `${name}: before him his hands only come within ${(near * 100).toFixed(0)} cm of each other`);
  }
});

test('a glass of tea stands on its foot when he puts it down, the wide end up', async () => {
  for (const name of THREE) {
    const corner = await Corner.open();
    const { puppet, things } = await corner.comes(name);
    // Far from him, so that nothing else is there.
    things.leave('tea', new Vector3(3, 0, 3));
    const [foot, rim] = [new Box3(), new Box3()];
    const p = new Vector3();
    const room = puppet.parent ?? puppet;
    room.updateMatrixWorld(true);
    room.traverse((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const at = mesh.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++) if (p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).distanceTo(new Vector3(3, 0, 3)) < 0.2) (p.y > 0.09 ? rim : foot).expandByPoint(p);
    });
    const wide = (box: Box3): number => box.max.x - box.min.x;
    assert.ok(Math.abs(foot.min.y) < 0.002 && rim.max.y > 0.095 && rim.max.y < 0.12, `${name}: from ${foot.min.y.toFixed(3)} to ${rim.max.y.toFixed(3)} m`);
    assert.ok(wide(rim) > 0.05 && wide(rim) < 0.07 && Math.abs(rim.max.x + rim.min.x - 6) < 0.01, `${name}: a rim ${wide(rim).toFixed(3)} m wide`);
  }
});
