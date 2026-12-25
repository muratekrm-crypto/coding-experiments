/** Drops lie on real glass, and what wipes them away stays on it. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Triangle, Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import { glassOf } from '../../src/world/weather/panes.ts';
import { ARMS, BEAT, LONG, SCREEN, wipes } from '../../src/world/weather/wipers.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { look, table } from '../car-view/lab.ts';

const { view } = look();
const cornersOf = (mesh: Mesh): Vector3[] => {
  const at = mesh.geometry.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld));
};

/** The windscreen as triangles over its pane, and how far it bulges at a place there. */
const screen = glassOf(view.root, 'glass_screen')!;
const onPane = cornersOf(screen).map((p) => p.applyMatrix4(SCREEN));
const order = screen.geometry.index!;
const faces = Array.from({ length: order.count / 3 }, (_, i) => new Triangle(...[0, 1, 2].map((k) => onPane[order.getX(3 * i + k)]!) as [Vector3, Vector3, Vector3]));
const [flat, weights] = [new Triangle(), new Vector3()];
function bulge(x: number, y: number): number | null {
  let most: number | null = null;
  for (const face of faces) {
    flat.copy(face);
    for (const corner of [flat.a, flat.b, flat.c]) corner.z = 0;
    if (flat.getBarycoord(new Vector3(x, y, 0), weights) === null || Math.min(...weights.toArray()) < -1e-4) continue;
    most = Math.max(most ?? -9, weights.x * face.a.z + weights.y * face.b.z + weights.z * face.c.z);
  }
  return most;
}

test('the skylight and the windscreen have glass for drops to lie on', async () => {
  const pack = await parsePack(readFileSync(new URL('../../public/assets/packs/shop_building.wasm', import.meta.url)));
  const building = table().of(pack).make();
  for (const [model, name] of [[building, 'skylight-milky'], [view.root, 'glass_screen']] as const) {
    assert.ok(glassOf(model, name)!.geometry.getAttribute('position').count > 20, name);
  }
});

test('both wipers go up and down on the bent glass, not through it and not above it', () => {
  for (const arm of ARMS) {
    const node = view.part(arm.slot)!;
    const blade: Mesh[] = [];
    (view.root.getObjectByName(`is:new:${arm.slot}`) as Object3D).traverse((one) => { if ('geometry' in one) blade.push(one as Mesh); });
    const turns = new Vector3(...arm.at, 0);
    for (let share = 0; share <= 1; share += 0.125) {
      // Seconds after which the arm has gone so far.
      wipes(node, arm, (BEAT * Math.acos(1 - 2 * share)) / (2 * Math.PI));
      node.updateMatrixWorld(true);
      const points = blade.flatMap(cornersOf).map((p) => p.applyMatrix4(SCREEN));
      const over = points.flatMap(({ x, y, z }) => { const glass = bulge(x, y); return glass === null ? [] : [z - glass]; });
      const least = Math.min(...over);
      assert.ok(least > 0 && least < 0.008, `${arm.slot} at ${share}: ${(1000 * least).toFixed(1)} mm over the glass`);
      // Where the drops believe the rubber to be: to the right when it rests, and up from there.
      const [tip] = points.sort((a, b) => b.distanceTo(turns) - a.distanceTo(turns));
      const angle = (2.94 - Math.atan2(turns.y - tip!.y, turns.x - tip!.x)) / 1.71;
      assert.ok(Math.abs(angle - share) < 0.04, `${arm.slot} at ${share}: the drops go at ${angle.toFixed(2)}`);
      assert.ok(Math.abs(Math.hypot(tip!.x - turns.x, tip!.y - turns.y) - LONG) < 0.05);
    }
    const [x, y, z, w] = node.quaternion.toArray();
    wipes(node, arm, null);
    assert.notDeepEqual(node.quaternion.toArray(), [x, y, z, w], 'and they lie down again');
  }
});
