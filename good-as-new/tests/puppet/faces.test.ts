/** Eyes that look at something, faces that never stand still, and what a person may cost. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, SkinnedMesh, Triangle, Vector2, Vector3 } from 'three';
import type { BufferAttribute, Mesh } from 'three';
import { LOOKS, dressed } from '../../src/content/people/looks.ts';
import { furred } from '../../src/world/looks/motion/fibres.ts';
import { EXPRESSIONS } from '../../src/world/people/face.ts';
import type { Feeling } from '../../src/world/people/face.ts';
import { FIRSTS } from '../../src/world/people/puppet-firsts.ts';
import { MOUTHS } from '../../src/world/people/puppet-mesh.ts';
import { stranger } from '../../src/world/people/puppet-stranger.ts';
import type { Puppet, PuppetOptions } from '../../src/world/people/puppet.ts';
import { boneAt, packOf, person } from './people.ts';

const POSE = 1 / 12;
const CAST: Readonly<Record<string, PuppetOptions & { pack: string }>> = { ...FIRSTS, stranger: stranger(4) };

/** Degrees between where his right eye points and something. */
function lookOff(puppet: Puppet, at: Vector3): number {
  const way = new Vector3(0, 0, -1).applyQuaternion(puppet.rig.joint('eye_r').world).applyQuaternion(puppet.quaternion);
  return (way.angleTo(at.clone().sub(boneAt(puppet, 'eye_r'))) * 180) / Math.PI;
}

for (const [name, options] of Object.entries(CAST)) {
  test(`${name} looks at what he is told to look at`, async () => {
    const puppet = await person(options);
    for (const at of [new Vector3(0.3, 1.6, -1.5), new Vector3(-1.6, 1.1, -1.4), new Vector3(1.2, 0.8, -1.2)]) {
      puppet.look(at);
      let nearest = Infinity;
      for (let i = 0; i < 40; i++) {
        puppet.pass(POSE);
        if (i < 20) continue;
        nearest = Math.min(nearest, lookOff(puppet, at));
      }
      // Eyes jump about a little; somewhere in between they are exactly on it.
      assert.ok(nearest < 6, `off by ${nearest.toFixed(1)}° at best`);
    }
  });
}

test('no face stands still for longer than four seconds', async () => {
  const puppet = await person(FIRSTS.hayri);
  puppet.look(new Vector3(0, 1.5, -1.5));
  let [still, longest] = [0, 0];
  let last: number[] = [];
  for (let i = 0; i < 12 * 120; i++) {
    puppet.pass(POSE);
    const { lids, brows, stray } = puppet.face.now;
    const now = [...lids, ...brows, ...stray.map((degrees) => degrees / 10)];
    const moved = last.length === 0 || now.some((x, k) => Math.abs(x - (last[k] as number)) > 0.06);
    still = moved ? 0 : still + 1;
    if (moved) last = now;
    longest = Math.max(longest, still);
  }
  assert.ok(longest <= 48, `nothing moved for ${(longest / 12).toFixed(1)} s`);
});

test('eyes stay open for the first second of a new feeling, and a blink is over after two poses', async () => {
  for (const options of Object.values(CAST)) {
    const puppet = await person(options);
    for (const feeling of Object.keys(EXPRESSIONS) as Feeling[]) {
      puppet.feel(feeling);
      const [open] = EXPRESSIONS[feeling].lids;
      let shut = 0;
      for (let i = 0; i < 80; i++) {
        puppet.pass(POSE);
        const blinks = i > 6 && puppet.face.now.lids[0] < open * 0.55;
        assert.ok(!blinks || i >= 12, `${feeling}: a blink after ${i} poses`);
        shut = blinks ? shut + 1 : 0;
        assert.ok(shut <= 2, `${feeling}: eyes shut for ${shut} poses`);
      }
    }
  }
});

test('whoever listens has opener eyes than whoever is calm, a shut mouth, and comes nearer', async () => {
  for (const [name, options] of Object.entries(CAST)) {
    const puppet = await person(options);
    puppet.look(new Vector3(0, 1.5, -1.5));
    const [calm, listening] = (['calm', 'listening'] as const).map((feeling) => {
      puppet.feel(feeling);
      for (let i = 0; i < 12; i++) puppet.pass(POSE);
      const lid = puppet.rig.joint('lid_r').turn;
      return { lid: 2 * Math.atan2(lid.x, lid.w) * (180 / Math.PI), near: -boneAt(puppet, 'head').z };
    }) as [{ lid: number; near: number }, { lid: number; near: number }];
    assert.ok(listening.lid > calm.lid + 5, `${name}: ${(listening.lid - calm.lid).toFixed(1)}° more`);
    assert.ok(listening.near > calm.near + 0.05, `${name}: ${((listening.near - calm.near) * 100).toFixed(1)} cm nearer`);
  }
  assert.ok(EXPRESSIONS.listening.mouth === 'tucked' && EXPRESSIONS.calm.mouth === 'closed');
});

test('no brow slides over a pupil, whatever somebody feels', async () => {
  for (const [name, options] of Object.entries(CAST)) {
    const puppet = await person(options);
    const { nodes } = await packOf(options.pack);
    const { ball, eyes } = nodes.find((node) => /^(\w+\.)?head$/.test(node.name) && (options.wears?.(node.name) ?? true))?.props as { ball: number; eyes: number[] };
    puppet.look(new Vector3(0, 1.5, -1.5));
    for (const feeling of Object.keys(EXPRESSIONS) as Feeling[]) {
      puppet.feel(feeling);
      for (let i = 0; i < 30; i++) puppet.pass(POSE);
      for (const [k, side] of (['r', 'l'] as const).entries()) {
        const { edge } = nodes.find((node) => node.name.endsWith(`brow.${side}`) && (options.wears?.(node.name) ?? true))?.props as { edge: number[] };
        const { rest, turn } = puppet.rig.joint(`brow_${side}`);
        for (let i = 0; i < edge.length; i += 4) {
          const still = new Vector3().fromArray(edge, i);
          const at = still.clone().sub(rest.at).applyQuaternion(turn).add(rest.at).lerp(still, 1 - (edge[i + 3] as number));
          const [x, y] = [at.x - (eyes[k * 3] as number), at.y - (eyes[k * 3 + 1] as number)];
          assert.ok(Math.abs(x) > ball * 0.45 || y > ball * 0.5, `${name}, ${feeling}: ${side} brow ${(y * 1000).toFixed(0)} mm above the middle of the eye`);
        }
      }
    }
  }
});

test('eleven mouths, each of them there and different, and only one is drawn', async () => {
  for (const { pack } of Object.values(FIRSTS)) {
    const { nodes } = await packOf(pack);
    for (const mouth of MOUTHS) assert.ok(nodes.some(({ name }) => name === `mouth.${mouth}`), `${pack} has no mouth "${mouth}"`);
  }
  const puppet = await person(FIRSTS.fikret);
  const seen = new Set<string>();
  for (const mouth of MOUTHS) {
    puppet.mouth(mouth);
    puppet.pass(POSE);
    const index = puppet.mesh.geometry.index?.array as Uint16Array;
    seen.add(index.slice(-3000).join());
  }
  assert.equal(seen.size, MOUTHS.length);
});

test('a person who talks to you costs at most 22,000 triangles and 6 calls, one down the street 1,500 and one', async () => {
  const camera = new PerspectiveCamera(40, 16 / 9, 0.05, 100);
  const all = { ...FIRSTS, 'the bride after your hand': { ...LOOKS.bride, wears: dressed({ black: ['r'] }) }, ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`stranger ${i}`, stranger(i, { season: (['summer', 'autumn', 'winter'] as const)[i % 3] as 'summer' })])) };
  for (const [name, options] of Object.entries(all)) {
    const puppet = await person(options);
    const drawn = (): Mesh[] => {
      const found: Mesh[] = [];
      puppet.traverseVisible((child) => {
        if ((child as Mesh).isMesh) found.push(child as Mesh);
      });
      return found;
    };
    camera.position.set(0, 1.5, -1.6);
    puppet.refine(camera, 1080, 'high');
    // Who wears cloth to the floor may bring more of it, and tulle is drawn after everything else.
    const gown = puppet.drapes.has('skirt');
    assert.ok(puppet.triangles <= (gown ? 30_000 : 22_000), `${name} has ${puppet.triangles} triangles`);
    assert.ok(drawn().length <= (gown ? 6 : 5), `${name} takes ${drawn().length} calls, and wool wants one more`);
    camera.position.set(0, 1.7, -20);
    puppet.refine(camera, 1080, 'high');
    assert.ok(puppet.afar);
    assert.ok(puppet.triangles <= (gown ? 1_700 : 1_500), `${name} has ${puppet.triangles} triangles down the street`);
    assert.equal(drawn().length, 1);
    assert.ok(!(drawn()[0] instanceof SkinnedMesh), 'and no bones');
  }
});

/** The least that `uv` changes on any triangle of a mesh one can see, for every metre of its longest side. */
function leastGrain(mesh: Mesh): number {
  const { geometry } = mesh;
  const [at, uv, index] = [geometry.getAttribute('position'), geometry.getAttribute('uv'), geometry.index] as [BufferAttribute, BufferAttribute, BufferAttribute];
  const places = [new Vector3(), new Vector3(), new Vector3()] as const;
  const triangle = new Triangle(...places);
  let least = Infinity;
  for (let t = 0; t < index.count; t += 3) {
    const corners = places.map((place, k) => {
      place.fromBufferAttribute(at, index.getX(t + k));
      return new Vector2().fromBufferAttribute(uv, index.getX(t + k));
    }) as [Vector2, Vector2, Vector2];
    if (triangle.getArea() < 1e-9) continue;
    const sides = [[0, 1], [1, 2], [2, 0]] as const;
    const changes = Math.max(...sides.map(([i, j]) => corners[i].distanceTo(corners[j])));
    least = Math.min(least, changes / Math.max(...sides.map(([i, j]) => places[i].distanceTo(places[j]))));
  }
  return least;
}

test('all hair has a grain, or it glitters, and none is drawn where it is finer than the picture', async () => {
  for (const [name, first] of Object.entries(FIRSTS)) {
    let wool: Mesh | null = null;
    const somebody = await person({ ...first, fuzz: (mesh, seed) => (wool = furred(mesh, seed)) });
    assert.ok(wool !== null, `${name} wears no wool`);
    assert.ok(leastGrain(wool) > 0.01, `a hair of ${name} has no direction`);
    assert.ok(leastGrain(somebody.mesh) > 1e-4, `something on ${name} has no direction`);
    const shades = (wool as Mesh).geometry.getAttribute('mask');
    for (let i = 0; i < shades.count; i++) assert.ok(shades.getX(i) > 0.7, `a hair of ${name} is black in the light`);
    const eye = new PerspectiveCamera(50);
    const seen = (far: number) => {
      eye.position.set(0, 1.5, far);
      somebody.refine(eye, 1080, 'high');
      return (wool as unknown as Mesh).visible;
    };
    assert.deepEqual([seen(1), seen(7)], [true, false], `the wool of ${name} from one metre and from seven`);
  }
});

test('from afar somebody still walks, and keeps his height', async () => {
  const puppet = await person(FIRSTS.zeyno);
  puppet.walk([new Vector3(0, 0, -6)]);
  puppet.afar = true;
  const seen = new Set<unknown>();
  for (let i = 0; i < 40; i++) {
    puppet.pass(POSE);
    puppet.traverseVisible((child) => {
      if (!(child as Mesh).isMesh) return;
      const { geometry } = child as Mesh;
      seen.add(geometry);
      geometry.computeBoundingBox();
      assert.ok(Math.abs((geometry.boundingBox?.min.y ?? 1)) < 0.05, 'the feet are on the ground');
      assert.ok(Math.abs((geometry.boundingBox?.max.y ?? 0) - puppet.tall) < 0.16);
    });
  }
  assert.ok(seen.size >= 6, `only ${seen.size} different pictures`);
  assert.ok(puppet.position.z < -1.5);
});
