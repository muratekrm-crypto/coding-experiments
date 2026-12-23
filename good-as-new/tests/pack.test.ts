/** Reads packs as the game does, and checks that what arrives can be drawn. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { parsePack } from '../src/world/render/pack.ts';
import type { Pack, PackMesh, PackNode } from '../src/world/render/pack.ts';
import { ATTRIBUTES, CRAFT_NAMES, FIRST_SLOT, PALETTE, SLOTS, colourIndex, craftIndex } from '../src/world/render/vertex.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const file = new Uint8Array(read('public/assets/packs/samples.wasm'));
const pack = await parsePack(file);

function node(name: string): PackNode {
  const found = pack.byName.get(name);
  assert.ok(found, `the pack has no node "${name}"`);
  return found;
}

function meshOf(name: string): PackMesh {
  const found = pack.meshes[node(name).mesh ?? -1];
  assert.ok(found, `"${name}" has no mesh`);
  return found;
}

/** Where a node is in the pack, from its own place and those of its parents. */
function world(of: Pack, index: number): Matrix4 {
  const { position, rotation, parent } = of.nodes[index]!;
  const own = new Matrix4().compose(new Vector3(...position), new Quaternion(...rotation), new Vector3(1, 1, 1));
  return parent < 0 ? own : world(of, parent).multiply(own);
}

/** Calls `see` with the corners and corner normals of every triangle. */
function triangles({ attributes, index }: PackMesh, see: (corners: Vector3[], normals: Vector3[]) => void): void {
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i]!, index[i + 1]!, index[i + 2]!];
    see(corners.map((c) => new Vector3().fromArray(attributes.position, c * 3)),
      corners.map((c) => new Vector3().fromArray(attributes.normal, c * 4).normalize()));
  }
}

test('names mean the same numbers as in docs/style.md', () => {
  const style = read('docs/style.md').toString();
  const rows = [...style.matchAll(/^\| (\d+) \| `(\w+)` \|/gm)];
  assert.equal(rows.length, CRAFT_NAMES.length);
  for (const [, index, name] of rows) assert.equal(craftIndex(name!), Number(index), name);

  const section = /^## 3\.[^]*?(?=^## )/m.exec(style)?.[0] ?? '';
  // Written as `name` 2E6A8E, or as `6E2230` (`name`) where a car has a colour of its own.
  const colours = [...section.matchAll(/`(\w+)` ([0-9A-F]{6})\b|`([0-9A-F]{6})` \(`(\w+)`\)/g)]
    .map(([, name, value, ownValue, ownName]) => [name ?? ownName, value ?? ownValue]);
  assert.deepEqual(Object.entries(PALETTE), colours);
  const slots = /Slots 240 to 247[^`]*`([^`]+)`/.exec(section)?.[1]?.split(', ');
  assert.deepEqual([...SLOTS], slots);
  assert.equal(colourIndex('paint_a'), FIRST_SLOT);
  assert.throws(() => colourIndex('mauve'), /mauve/);
});

test('a pack is a WebAssembly module that does nothing', async () => {
  assert.ok(WebAssembly.validate(file));
  assert.deepEqual(WebAssembly.Module.exports(await WebAssembly.compile(file)), []);
});

test('the sample tray has everything on it', () => {
  assert.equal(pack.name, 'samples');
  for (const name of ['tray', 'sign', 'slot:bracket', 'slot:hose', 'belt', 'rag', 'bolt:hex', 'bolt:slot', 'bolt:dome',
    'bolt:allen', 'nut', 'finger', 'bolt:hose.1', 'bolt:hose.2']) meshOf(name);
  for (const name of ['dock:tray', 'grip:bracket', 'patch:hose', 'bone:tip']) assert.equal(node(name).mesh, null);
  assert.equal(node('grip:bracket').parent, pack.nodes.indexOf(node('slot:bracket')));
  assert.equal(node('patch:hose').props.kind, 'tube');
  assert.equal(node('dock:tray').props.fov, 38);
  assert.equal(node('washer.2').mesh, node('washer.1').mesh, 'a copy shares its mesh');
  assert.equal(pack.byName.size, pack.nodes.length, 'every name is there once');
  const drawn = pack.nodes.reduce((sum, { mesh }) => sum + (mesh === null ? 0 : pack.meshes[mesh]!.triangles), 0);
  assert.ok(drawn > 10_000 && drawn < 25_000, `${drawn} triangles`);
});

test('things have their real size and stand on the ground', () => {
  const low = new Vector3(Infinity, Infinity, Infinity);
  const high = low.clone().negate();
  pack.nodes.forEach(({ mesh }, i) => {
    if (mesh === null) return;
    const place = world(pack, i);
    const { attributes: { position } } = pack.meshes[mesh]!;
    for (let p = 0; p < position.length; p += 3) {
      const point = new Vector3().fromArray(position, p).applyMatrix4(place);
      low.min(point);
      high.max(point);
    }
  });
  const near = (is: number, about: number, off: number) => assert.ok(Math.abs(is - about) <= off, `${is} instead of ${about}`);
  near(low.y, 0, 0.002);
  near(high.y, 0.08, 0.02);
  near(high.x - low.x, 0.47, 0.02);
  near(high.z - low.z, 0.4, 0.05);
  const sign = meshOf('sign');
  near(sign.high[0] - sign.low[0], 0.212, 0.003);
});

for (const name of readdirSync(new URL('../public/assets/packs/', import.meta.url)).filter((f) => f.endsWith('.wasm'))) {
  test(`every mesh of ${name} can be drawn as it is`, async () => {
    const { meshes, nodes } = await parsePack(new Uint8Array(read(`public/assets/packs/${name}`)));
    meshes.forEach((mesh, m) => {
      const { attributes, index, points, low, high } = mesh;
      const what = `mesh ${m} (${nodes.find((n) => n.mesh === m)?.name ?? 'a simpler copy'})`;
      for (const [attribute, { size }] of Object.entries(ATTRIBUTES)) {
        const array = attributes[attribute as keyof typeof attributes];
        if (array === undefined) continue;
        assert.equal(array.length, points * size, `${what}: length of ${attribute}`);
        assert.ok(array.every(Number.isFinite), `${what}: ${attribute} has something that is no number`);
      }
      assert.equal(index.length, mesh.triangles * 3, what);
      assert.equal([...index].reduce((most, i) => Math.max(most, i), 0), points - 1, `${what}: every point is used, and no other`);
      for (let i = 0; i < points; i++) {
        const [craft, colour] = attributes.mat.subarray(i * 4);
        assert.ok(craft! < CRAFT_NAMES.length && (colour! < Object.keys(PALETTE).length || colour! >= FIRST_SLOT), what);
        // Without a direction the light on it is no number, and that spreads into everything around it.
        const [x, y, z] = attributes.normal.subarray(i * 4);
        assert.ok(x !== 0 || y !== 0 || z !== 0, `${what}: point ${i} looks nowhere`);
      }
      for (const axis of [0, 1, 2]) assert.ok(low[axis]! <= high[axis]!, what);
    });
  });
}

test('no face looks the wrong way', () => {
  pack.meshes.forEach((mesh, m) => {
    let wrong = 0;
    triangles(mesh, ([a, b, c], normals) => {
      const face = b!.clone().sub(a!).cross(c!.clone().sub(a!));
      // A sliver thinner than the grid the file rounds to has no direction worth checking.
      if (face.length() < 2e-9) return;
      if (normals.every((n) => n.dot(face) <= 0)) wrong++;
    });
    assert.equal(wrong, 0, `mesh ${m} (${pack.nodes.find((n) => n.mesh === m)?.name ?? 'a simpler copy'})`);
  });
});

test('skins hold together', () => {
  const finger = node('finger');
  const skin = pack.skins[finger.skin ?? -1];
  assert.ok(skin);
  const { attributes: { joints, weights }, points } = meshOf('finger');
  assert.ok(joints && weights);
  let shared = 0;
  for (let i = 0; i < points; i++) {
    const pulls: number[] = [...weights.subarray(i * 4, i * 4 + 4)];
    assert.equal(pulls.reduce((a, b) => a + b), 255, `weights of point ${i}`);
    pulls.forEach((pull, k) => assert.ok(pull === 0 || joints[i * 4 + k]! < skin.joints.length));
    if (pulls.filter((pull) => pull > 25).length > 1) shared++;
  }
  assert.ok(shared > points * 0.1, 'joints bend softly instead of breaking');

  // As modelled, every bone has to leave the mesh exactly where it is.
  const place = world(pack, pack.nodes.indexOf(finger));
  skin.joints.forEach((joint, k) => {
    const back = world(pack, joint).multiply(new Matrix4().fromArray(skin.inverse, k * 16));
    back.elements.forEach((value, i) => assert.ok(Math.abs(value - place.elements[i]!) < 1e-5));
  });
  assert.deepEqual([...pack.poses.keys()], ['bent', 'straight']);
  for (const turns of pack.poses.values()) {
    for (const [index, turn] of turns) {
      assert.match(pack.nodes[index]!.name, /^bone:/);
      assert.ok(Math.abs(Math.hypot(...turn) - 1) < 1e-5);
    }
  }
});

test('simpler copies are simpler and keep their materials', () => {
  const full = meshOf('slot:bracket');
  assert.equal(full.lods.length, 2);
  let before = full;
  const kinds = (mesh: PackMesh) => new Set(Array.from({ length: mesh.points }, (_, i) => mesh.attributes.mat[i * 4 + 1]));
  for (const { mesh, error } of full.lods) {
    const copy = pack.meshes[mesh]!;
    assert.ok(copy.triangles < before.triangles * 0.6);
    assert.ok(error > 0 && error < 0.01, `${error} m off`);
    assert.deepEqual(kinds(copy), kinds(full));
    before = copy;
  }
});

test('a broken file says so', async () => {
  await assert.rejects(parsePack(new Uint8Array(read('docs/style.md'))), /not a pack/);
  await assert.rejects(parsePack(file.slice(0, -100)), /bytes long/);
});
