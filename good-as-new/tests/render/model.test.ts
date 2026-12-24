/** What a pack looks like once it hangs in the scene: normals, masks, colours, bones, merged parts. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Matrix4, Mesh, PerspectiveCamera, Raycaster, Scene, SkinnedMesh, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { docksOf } from '../../src/world/camera/docks.ts';
import { Book, SCHEME_ROW } from '../../src/world/render/book.ts';
import { Materials } from '../../src/world/render/materials.ts';
import { mergeStill } from '../../src/world/render/merge.ts';
import { Models, Seams } from '../../src/world/render/model.ts';
import type { Model } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Pack, PackMesh, PackNode } from '../../src/world/render/pack.ts';
import { FIRST_SLOT, colourIndex } from '../../src/world/render/palette.ts';
import { QUALITY } from '../../src/world/render/quality.ts';
import { sharedUniforms } from '../../src/world/render/shared.ts';
import { Thrower } from '../../src/world/render/thrower.ts';

const book = new Book();
const materials = new Materials(book, sharedUniforms(book), QUALITY.high);
const models = new Models(materials, book);
const samples = models.of(await parsePack(new Uint8Array(readFileSync(new URL('../../public/assets/packs/samples.wasm', import.meta.url)))));

const near = (is: number, about: number, off: number, what = '') => assert.ok(Math.abs(is - about) <= off, `${what} ${is} instead of ${about}`);

/** A ball made of rings, coarser with every step. Its paint is the slot `paint_a`. */
function ball(radius: number, rings: number, at: readonly [number, number, number] = [0, 0, 0]): PackMesh {
  const [position, normal, uv, mat, mask, uv1, index]: number[][] = [[], [], [], [], [], [], []];
  const round = rings * 2;
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= round; i++) {
      const [a, b] = [(i / round) * 2 * Math.PI, (j / rings) * Math.PI];
      const n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      position!.push(...n.map((c, k) => c * radius + (at[k] as number)));
      normal!.push(...n.map((c) => Math.round(c * 127)), 0);
      uv!.push(i / round, j / rings);
      uv1!.push((i / round) * 65535, (j / rings) * 65535);
      mat!.push(1, FIRST_SLOT, 128, 0);
      mask!.push(255, 51, 102, 0);
      if (i === round || j === rings) continue;
      const o = j * (round + 1) + i;
      index!.push(o, o + 1, o + round + 1, o + 1, o + round + 2, o + round + 1);
    }
  }
  return {
    points: position!.length / 3, triangles: index!.length / 3, index: new Uint16Array(index!), lods: [],
    attributes: {
      position: new Float32Array(position!), normal: new Int8Array(normal!), uv: new Float32Array(uv!), uv1: new Uint16Array(uv1!),
      mat: new Uint8Array(mat!), mask: new Uint8Array(mask!),
    },
    low: [at[0] - radius, at[1] - radius, at[2] - radius], high: [at[0] + radius, at[1] + radius, at[2] + radius],
  };
}

const node = (name: string, parent = -1, more: Partial<PackNode> = {}): PackNode => ({
  name, parent, position: [0, 0, 0], rotation: [0, 0, 0, 1], mesh: null, draw: 'set', skin: null, props: {}, ...more,
});

function packOf(nodes: PackNode[], meshes: PackMesh[]): Pack {
  return { name: 'test', nodes, meshes, skins: [], poses: new Map(), slots: { paint_a: 'mustard' }, byName: new Map(nodes.map((n) => [n.name, n])) };
}

/** Two balls on a box that has a lid with a ball of its own. */
const chest = () => packOf([
  node('box', -1, { position: [0, 1, 0], mesh: 0 }),
  node('slot:knob', 0, { position: [1, 0, 0], mesh: 0 }),
  node('door:lid', 0, { position: [0, 0, 2], props: { axis: [1, 0, 0], open: 60 } }),
  node('lid', 2, { mesh: 0 }),
  node('lid_handle', 3, { position: [0, 0.5, 0], mesh: 0 }),
  node('pane', 0, { mesh: 0, draw: 'glass', props: { tint: 0.4 } }),
], [ball(0.2, 8)]);

/** Every triangle of a mesh has to face the way its corners' normals do. */
function facesOutward(geometry: BufferGeometry): void {
  const [p, n, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.index!];
  for (let i = 0; i < index.count; i += 3) {
    const at = [0, 1, 2].map((k) => index.getX(i + k));
    const [a, b, c] = at.map((k) => new Vector3().fromBufferAttribute(p, k)) as [Vector3, Vector3, Vector3];
    const face = b.sub(a).cross(c.sub(a));
    if (face.length() < 1e-7) continue;
    const mean = at.reduce((sum, k) => sum.add(new Vector3().fromBufferAttribute(n, k)), new Vector3());
    assert.ok(face.dot(mean) > 0, `triangle ${i / 3}`);
  }
}

test('a ball arrives as it was made: normals, masks, light coordinates, slots', () => {
  const ballModel = models.of(packOf([node('ball', -1, { mesh: 0 })], [ball(0.5, 12)])).make();
  const { geometry } = ballModel.meshOf('ball')!;
  const read = (name: string) => geometry.getAttribute(name);
  for (let i = 0; i < read('position').count; i++) {
    const [p, n] = [new Vector3().fromBufferAttribute(read('position'), i), new Vector3().fromBufferAttribute(read('normal'), i)];
    assert.ok(p.normalize().dot(n.normalize()) > 0.9999);
  }
  facesOutward(geometry);
  near(read('mask').getY(0), 0.2, 1e-6, 'bare');
  near(read('uv1').getX(12), 0.5, 1e-4, 'uv1');
  assert.equal(read('mat').getY(0), FIRST_SLOT, 'not normalised');
  near(geometry.boundingSphere!.center.length(), 0, 1e-6);
});

test('a mirrored part shows its outside', () => {
  const [part] = models.of(packOf([node('ball', -1, { mesh: 0 })], [ball(0.5, 12, [1, 0, 0])])).still(() => true, new Matrix4().makeScale(-1, 1, 1));
  const merged = mergeStill([part!], book);
  facesOutward(merged);
  merged.computeBoundingBox();
  near(merged.boundingBox!.max.x, -0.5, 1e-6);
});

test('the tree has the names of the pack', () => {
  const tray = samples.make();
  for (const { name } of samples.pack.nodes) assert.equal(tray.find(name).name, name);
  assert.equal(tray.find('bone:tip').parent?.name.startsWith('bone:'), true);
  assert.throws(() => tray.find('slot:nothing'), /slot:nothing/);
  const mesh = tray.meshOf('slot:hose')!;
  assert.equal(tray.nameOf(mesh), 'slot:hose');
});

test('docks look where the pack says', () => {
  const tray = samples.make();
  tray.position.set(3, 0, 1);
  const [dock] = docksOf(tray);
  const { props, position } = samples.pack.byName.get('dock:tray')!;
  assert.equal(dock!.id, 'tray');
  near(new Vector3(...dock!.at).distanceTo(new Vector3(...dock!.to)), props.distance as number, 1e-5);
  near(dock!.at[0], position[0] + 3, 1e-6);
  assert.equal(dock!.fov, 38);
});

test('copies share geometry and have their own colours and dirt', () => {
  const mould = models.of(chest());
  const [plain, same, red] = [mould.make(), mould.make(), mould.make({ slots: { paint_a: 'red' } })];
  const materialOf = (model: Model) => model.meshOf('box')!.material;
  assert.equal(plain.meshOf('box')!.geometry, red.meshOf('box')!.geometry);
  assert.equal(materialOf(plain), materialOf(same), 'nobody pays for a material that is not needed');
  assert.notEqual(materialOf(plain), materialOf(red));
  const colour = (model: Model) => {
    const scheme = materialOf(model).uniforms.uScheme!.value as number;
    return [...book.data.subarray(((SCHEME_ROW + Math.floor(scheme / 32)) * 256 + (scheme % 32) * 8) * 4).slice(0, 3)];
  };
  assert.deepEqual(colour(plain), book.colour(colourIndex('mustard')).map(Math.fround), 'as the pack says');
  assert.deepEqual(colour(red), book.colour(colourIndex('red')).map(Math.fround));
  same.grime = { oil: 0.5 };
  assert.notEqual(materialOf(plain), materialOf(same));
  assert.equal(materialOf(same).uniforms.uGrime!.value.x, 0.5);
  assert.equal(materialOf(plain).uniforms.uGrime!.value.x, 0);
  assert.deepEqual(colour(same), colour(plain));
  const before = materials.count;
  same.dispose();
  assert.ok(materials.count < before);
});

test('glass and solid things get different materials', () => {
  const model = models.of(chest()).make();
  assert.equal(model.meshOf('box')!.material.kind, 'set');
  assert.equal(model.meshOf('pane')!.material.kind, 'glass');
  assert.equal(model.meshOf('pane')!.material.uniforms.uGlass!.value, 0.4);
});

/** Where the bones take the points of a skinned node. */
function bent(model: Model, name: string): Vector3[] {
  model.updateMatrixWorld(true);
  const mesh = model.meshOf(name);
  assert.ok(mesh instanceof SkinnedMesh);
  return Array.from({ length: mesh.geometry.getAttribute('position').count }, (_, i) => (
    mesh.localToWorld(mesh.getVertexPosition(i, new Vector3()))));
}

test('a finger bends like a finger', () => {
  const tray = samples.make();
  const mesh = tray.meshOf('finger')!;
  const still = bent(tray, 'finger');
  const at = mesh.geometry.getAttribute('position');
  still.forEach((p, i) => assert.ok(p.distanceTo(mesh.localToWorld(new Vector3().fromBufferAttribute(at, i))) < 1e-5, 'as modelled'));

  const move = (weights: Record<string, number>) => {
    for (const [name, weight] of Object.entries(weights)) tray.pose(name, weight);
    return bent(tray, 'finger').map((p, i) => p.distanceTo(still[i]!));
  };
  const whole = move({ bent: 1 });
  const most = Math.max(...whole);
  assert.ok(most > 0.01 && most < 0.2, `the tip moves ${most} m`);
  assert.ok(Math.min(...whole) < most * 0.05, 'and the root hardly');
  // Exactly the turns that the pack holds.
  for (const [index, [x, y, z, w]] of samples.pack.poses.get('bent')!) {
    const { quaternion } = tray.find(samples.pack.nodes[index]!.name);
    near(Math.abs(quaternion.x * x + quaternion.y * y + quaternion.z * z + quaternion.w * w), 1, 1e-6);
  }
  const half = move({ bent: 0.5 });
  assert.ok(Math.max(...half) > most * 0.3 && Math.max(...half) < most * 0.8);
  move({ bent: 0 }).forEach((d) => assert.ok(d < 1e-6, 'and back'));
  assert.throws(() => tray.pose('fist'), /only bent, straight/);
});

test('two copies bend apart', () => {
  const [a, b] = [samples.make(), samples.make()];
  const before = bent(b, 'finger');
  a.pose('bent');
  bent(b, 'finger').forEach((p, i) => assert.ok(p.distanceTo(before[i]!) < 1e-9));
});

const shown = (root: Object3D): Mesh[] => {
  const found: Mesh[] = [];
  const look = (o: Object3D) => {
    if (!o.visible) return;
    if (o instanceof Mesh) found.push(o);
    o.children.forEach(look);
  };
  look(root);
  return found;
};

test('a bundle draws the same with fewer calls', () => {
  const model = models.of(chest()).make();
  const triangles = model.triangles;
  assert.equal(shown(model).length, 5);
  model.bundle();
  assert.equal(shown(model).length, 3, 'box with knob, lid with handle, glass');
  assert.equal(model.triangles, triangles);
  const lid = shown(model.find('door:lid')).at(0)!;
  lid.geometry.computeBoundingBox();
  near(lid.geometry.boundingBox!.max.y, 0.7, 1e-5, 'handle above the hinge');
  assert.equal(lid.geometry.getAttribute('mat').getY(0), FIRST_SLOT, 'can still be painted');
  model.slots = { paint_a: 'red' };
  assert.equal(new Set(shown(model).filter((m) => m !== model.meshOf('pane')).map(({ material }) => material)).size, 1);
});

test('a model comes new, unlit and undressed, and stays so when it is bundled', () => {
  const pack = chest();
  const states = ['is:new:knob', 'is:worn:knob', 'is:broken:knob', 'glow:knob', 'wear:taxi'].map((name) => node(name, 1, { mesh: 0 }));
  const model = models.of(packOf([...pack.nodes, ...states], [...pack.meshes])).make();
  const seen = () => states.map(({ name }) => name).filter((name) => model.meshOf(name)!.visible);
  assert.deepEqual(seen(), ['is:new:knob']);
  const { triangles } = model;
  model.bundle();
  assert.equal(model.triangles, triangles);
  model.meshOf('glow:knob')!.visible = true;
  assert.deepEqual(seen(), ['glow:knob'], 'what is hidden isn’t in the bundle and can be shown at any time');
});

test('a part taken out of a bundle is drawn once, and can be put back', () => {
  const model = models.of(chest()).make();
  model.bundle();
  const bundle = shown(model).find((mesh) => mesh.name.endsWith('bundle') && mesh.parent === model)!;
  const drawn = () => bundle.geometry.drawRange.count;
  const all = drawn();
  model.free('slot:knob').position.x = 4;
  assert.ok(model.meshOf('slot:knob')!.visible);
  assert.equal(drawn(), all / 2);
  model.settle('slot:knob');
  assert.equal(drawn(), all);
  assert.ok(!model.meshOf('slot:knob')!.visible);
});

test('a bundled part can still be hit', () => {
  const model = models.of(chest()).make();
  model.bundle();
  const scene = new Scene();
  scene.add(model);
  scene.updateMatrixWorld();
  const [hit] = new Raycaster(new Vector3(1, 1, 5), new Vector3(0, 0, -1)).intersectObject(model, true);
  assert.equal(model.nameOf(hit!.object), 'slot:knob');
});

test('what is far away is drawn simpler', () => {
  const [fine, coarse] = [ball(0.2, 16), ball(0.2, 6)];
  const pack = packOf([node('ball', -1, { mesh: 0 })], [{ ...fine, lods: [{ mesh: 1, error: 0.01 }] }, coarse]);
  const model = models.of(pack).make();
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 100);
  const count = (away: number, quality: 'low' | 'high') => {
    camera.position.set(0, 0, away);
    model.updateMatrixWorld();
    model.refine(camera, 1080, quality);
    return model.triangles;
  };
  assert.equal(count(1, 'high'), fine.triangles);
  assert.equal(count(30, 'high'), coarse.triangles);
  assert.equal(count(6, 'high'), fine.triangles);
  assert.equal(count(6, 'low'), coarse.triangles, 'low quality is content earlier');
});

test('every part of a bundle is only as fine as it has to be, and so is its shadow', () => {
  const [fine, coarse] = [ball(0.1, 16), ball(0.1, 6)];
  const pack = packOf(
    [node('near', -1, { mesh: 0 }), node('far', -1, { mesh: 2, position: [0, 0, -20] })],
    [{ ...fine, lods: [{ mesh: 1, error: 0.002 }] }, coarse, { ...fine, lods: [{ mesh: 1, error: 0.008 }] }],
  );
  const model = models.of(pack).make();
  model.bundle();
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 100);
  const count = (z: number) => {
    camera.position.set(0, 0, z);
    model.updateMatrixWorld();
    model.refine(camera, 1080, 'high');
    return model.triangles;
  };
  const one = fine.triangles + coarse.triangles;
  assert.equal(count(0.3), one, 'the near one is too close');
  assert.equal(count(5), coarse.triangles * 2);
  assert.equal(count(-19.5), one, 'and from the other side it is the other one');
  const bundle = shown(model).find(({ name }) => name.endsWith('bundle'))!;
  const thrower = bundle.children.find((child) => child instanceof Thrower) as Thrower;
  const thrown = () => thrower.geometry.drawRange.count / 3;
  thrower.suit('high');
  assert.equal(thrown(), one, 'its map shows 3 mm');
  model.free('near');
  assert.equal(thrown(), fine.triangles, 'what is taken out throws a shadow of its own');
  model.settle('near');
  thrower.suit('low');
  assert.equal(thrown(), one);
});

test('parts are picked for merging by what they hang on', () => {
  const parts = models.of(chest()).still((name, above) => name !== 'box' && !above.includes('door:lid'), new Matrix4().makeTranslation(0, 0, 7));
  assert.deepEqual(parts.map(({ name }) => name), ['slot:knob']);
  assert.deepEqual(new Vector3().setFromMatrixPosition(parts[0]!.matrix).toArray(), [1, 1, 7]);
  assert.equal(mergeStill(parts, book).getAttribute('mat').getY(0), colourIndex('mustard'));
  assert.throws(() => samples.still(), /finger/);
});

/** Seams as the baker writes them: a ball cut open along one point, and a wall seen from the front. */
const seams = () => new Seams('hall', packOf([
  node('test/box', -1, { position: [0, 1, 0], mesh: 0, props: { points: 153, triangles: 256, span: [0.4, 0.4, 0.4] } }),
  node('test/slot:knob', -1, { position: [1, 1, 0], props: { points: 153, triangles: 256, span: [0.4, 0.4, 0.4], flat: [0, 0, 0.5, 0.25, 0, 0.1, 0, 0] } }),
], [{
  points: 4, triangles: 1, index: new Uint16Array([0, 1, 3]), lods: [], low: [0, 0, 0], high: [152, 0, 0],
  attributes: {
    position: new Float32Array([5, 0, 0, 9, 0, 0, 9, 0, 0, 152, 0, 0]), uv1: new Uint16Array([0, 0, 65535, 0, 0, 65535, 13107, 26214]),
    normal: new Int8Array(16), uv: new Float32Array(8), mat: new Uint8Array(16), mask: new Uint8Array(16),
  },
}]));

test('lit parts get their place in the lightmap, the rest stays as it is', () => {
  const parts = models.of(chest()).still();
  const { lit, rest } = seams().sort(parts);
  assert.deepEqual([lit, rest].map((list) => list.map(({ name }) => name)), [['box', 'slot:knob'], ['lid', 'lid_handle']]);
  const [box, knob] = lit.map(({ geometry }) => geometry) as [BufferGeometry, BufferGeometry];
  const before = parts[0]!.geometry;
  // Point 9 lies on a seam and is there twice, once for each of its places.
  [5, 9, 9, 152].forEach((source, i) => {
    for (const [name, columns] of [['position', 3], ['normal', 4], ['mat', 4], ['mask', 4]] as const) {
      for (let c = 0; c < columns; c++) assert.equal(box.getAttribute(name).getComponent(i, c), before.getAttribute(name).getComponent(source, c), `${name} of point ${i}`);
    }
  });
  near(box.getAttribute('uv1').getX(3), 0.2, 1e-4);
  near(box.getAttribute('uv1').getY(3), 0.4, 1e-4);
  // On a wall the place in the world decides.
  const p = knob.getAttribute('position');
  near(knob.getAttribute('uv1').getX(40), p.getZ(40) * 0.5 + 0.25, 1e-6);
  near(knob.getAttribute('uv1').getY(40), (p.getY(40) + 1) * 0.1, 1e-6);
  assert.ok(mergeStill(lit, book).hasAttribute('uv1'));
});

test('light that is older than its pack says so', () => {
  const pack = chest();
  const changed = packOf([...pack.nodes], [ball(0.2, 9)]);
  assert.throws(() => seams().sort(models.of(changed).still()), /light of hall was baked before test got another box.*light\/hall\.py/);
  assert.throws(() => seams().sort(models.of(packOf([...pack.nodes], [ball(0.21, 8)])).still()), /another box/);
  // The same thing elsewhere is simply not in the lightmap.
  assert.equal(seams().sort(models.of(pack).still(undefined, new Matrix4().makeTranslation(3, 0, 0))).lit.length, 0);
});
