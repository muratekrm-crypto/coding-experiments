/**
 * What the view leaves out because something stands before it must really be out of sight. A small
 * picture made of nothing but numbers of parts tells: everything that throws a shadow is drawn into
 * it, and whoever has a pixel there has to be among the parts that are drawn in the game.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3, Vector4 } from 'three';
import type { BufferAttribute, SkinnedMesh } from 'three';
import { arrive, machine } from '../../tools/sim/lab.ts';
import { frame, look } from './lab.ts';

const [WIDE, HIGH] = [320, 200];
/** Pixels a part may have although it is left out: the edges here are those of the coarser copies. */
const FEW = 6;

const seen = look();
const run = machine(arrive(3));
const batches = seen.view.root.children.filter(({ name }) => name.endsWith(' shade')).map((shade) => ({
  shade: shade as SkinnedMesh, drawn: seen.view.root.children.find(({ name }) => name === shade.name.replace(' shade', '')) as SkinnedMesh,
}));

/** Numbers of the parts whose triangles are in a mesh now. */
function partsOf({ geometry }: SkinnedMesh): Set<number> {
  const [index, whose] = [geometry.index as BufferAttribute, geometry.getAttribute('skinIndex')];
  const parts = new Set<number>();
  for (let k = 0; k < geometry.drawRange.count; k += 3) parts.add(whose.getX(index.getX(k)));
  return parts;
}

/** How many pixels each part has, by batch and number. */
function pixels(): Map<string, number> {
  const { camera } = seen.stage;
  const depth = new Float32Array(WIDE * HIGH).fill(Infinity);
  const who = new Int32Array(WIDE * HIGH).fill(-1);
  const toScreen = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const corners = [0, 1, 2].map(() => new Vector4());
  const place = new Matrix4();
  batches.forEach(({ shade }, b) => {
    const { geometry, skeleton, visible } = shade;
    if (!visible) return;
    skeleton.update();
    const [index, position, whose] = [geometry.index as BufferAttribute, geometry.getAttribute('position'), geometry.getAttribute('skinIndex')];
    const p = new Vector3();
    for (let k = 0; k < geometry.drawRange.count; k += 3) {
      const part = whose.getX(index.getX(k));
      place.fromArray(skeleton.boneMatrices as Float32Array, part * 16);
      corners.forEach((corner, c) => {
        p.fromBufferAttribute(position, index.getX(k + c)).applyMatrix4(place);
        corner.set(p.x, p.y, p.z, 1).applyMatrix4(toScreen);
      });
      if (corners.some(({ w }) => w < 0.03)) continue;
      const [a, o, c] = corners.map(({ x, y, z, w }) => ({ x: (x / w + 1) * WIDE / 2, y: (1 - y / w) * HIGH / 2, z: z / w })) as [Dot, Dot, Dot];
      fill(a, o, c, (at, z) => {
        if (z >= (depth[at] as number)) return;
        depth[at] = z;
        who[at] = b * 1000 + part;
      });
    }
  });
  const all = new Map<string, number>();
  for (const one of who) if (one >= 0) all.set(`${Math.floor(one / 1000)}:${one % 1000}`, (all.get(`${Math.floor(one / 1000)}:${one % 1000}`) ?? 0) + 1);
  return all;
}

interface Dot { x: number; y: number; z: number }
function fill(a: Dot, b: Dot, c: Dot, put: (at: number, z: number) => void): void {
  const size = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.abs(size) < 1e-9) return;
  const [x0, x1] = [Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) - 0.5)), Math.min(WIDE - 1, Math.floor(Math.max(a.x, b.x, c.x) - 0.5))];
  const [y0, y1] = [Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 0.5)), Math.min(HIGH - 1, Math.floor(Math.max(a.y, b.y, c.y) - 0.5))];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const [px, py] = [x + 0.5, y + 0.5];
      const u = ((px - a.x) * (c.y - a.y) - (py - a.y) * (c.x - a.x)) / size;
      const v = ((b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x)) / size;
      if (u >= 0 && v >= 0 && u + v <= 1) put(y * WIDE + x, a.z + u * (b.z - a.z) + v * (c.z - a.z));
    }
  }
}

test('nothing is left out that an eye could see, wherever it is', () => {
  const { stage: { camera }, view } = seen;
  view.sync(run.car);
  const eyes: [from: [number, number, number], to: [number, number, number]][] = [];
  // Round the car at three heights, and leaning in over the engine from all sides.
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * 2 * Math.PI;
    for (const y of [0.5, 1.2, 1.8]) eyes.push([[2.4 * Math.sin(angle), y, 3.6 * Math.cos(angle)], [0, 0.7, 0]]);
    eyes.push([[1.05 * Math.sin(angle), 1.35, -1.35 + 0.75 * Math.cos(angle)], [0.1 * Math.cos(angle), 0.6, -1.25]]);
  }
  // From the pit and from the driver's seat.
  eyes.push([[0.1, -0.9, -1.8], [0, 0.5, -1.1]], [[-0.4, -0.7, 0.4], [0.2, 0.5, -1.2]], [[-0.34, 1.22, 0.1], [-0.25, 0.92, -0.7]]);
  for (const bonnet of [1, 0]) {
    view.open('bonnet', bonnet, true);
    for (const [from, to] of eyes) {
      camera.position.set(...from);
      camera.lookAt(...to);
      camera.updateMatrixWorld();
      frame(seen, run, 0);
      const drawn = batches.map(({ drawn: mesh }) => partsOf(mesh));
      for (const [key, many] of pixels()) {
        const [batch, part] = key.split(':').map(Number) as [number, number];
        assert.ok(many <= FEW || drawn[batch]?.has(part), `${batches[batch]?.drawn.name} part ${part} has ${many} pixels, seen from ${from.map((c) => c.toFixed(2)).join(' ')}, bonnet ${bonnet}`);
      }
    }
  }
});
