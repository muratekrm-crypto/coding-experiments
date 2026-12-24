/** Models that bring coarser copies of their parts: whatever bends a part has to bend all of them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D, Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { Batch, copiesOf } from '../../src/world/car/batch.ts';
import type { Piece } from '../../src/world/car/batch.ts';
import { Hose } from '../../src/world/car/shape.ts';
import { Spinner } from '../../src/world/car/spin.ts';
import { Tube } from '../../src/world/car/tube.ts';
import { bring } from '../../tools/sim/lab.ts';
import { apart, copies, frame, look, picture, table } from './lab.ts';

/** A part of the car, alone, with a coarser copy or two. */
function withCopies(slot: string) {
  const { view } = look();
  const mesh = view.part(slot)?.children.find((child: Object3D): child is Mesh<BufferGeometry> => 'geometry' in child);
  assert.ok(mesh !== undefined);
  const { geometry } = mesh;
  const levels = [{ geometry, error: 0 }, ...copies(geometry)];
  assert.ok(levels.length > 1, `${slot} has no copies to test with`);
  const { stage } = table();
  const at = new Object3D();
  const batch = new Batch('one', [{ name: slot, levels, at }], stage.materials.set(), stage.book, () => null);
  const piece = batch.pieces[0] as Piece;
  const position = batch.geometry.getAttribute('position');
  const index = (batch.geometry.index as BufferAttribute).array;
  const corners = () => piece.spans.map(({ from, count }) => Array.from(index.subarray(from, from + count), (i) => new Vector3().fromBufferAttribute(position, i)));
  return { geometry, batch, piece, at, corners, materials: stage.materials };
}

test('an empty hose hangs and a full one swells in every copy', () => {
  const { geometry, batch, piece, corners } = withCopies('hose_top');
  const hose = new Hose(batch, piece, copiesOf(batch, piece), Tube.of(geometry, new Vector3()));
  const sound = { tight: 0, empty: 0, perished: 0, crust: 0 };
  hose.show(sound);
  const before = corners();
  for (const now of [{ ...sound, empty: 1 }, { ...sound, tight: 1, perished: 1 }]) {
    hose.show(now);
    /** How far the corner that goes farthest goes, in millimetres. */
    const far = corners().map((copy, level) => 1000 * Math.max(...copy.map((at, i) => at.distanceTo((before[level] as Vector3[])[i] as Vector3))));
    const [finest] = far as [number];
    assert.ok(finest > 1.5, `the finest moves only ${finest} mm`);
    for (const one of far) assert.ok(Math.abs(one - finest) < 0.25 * finest, `${JSON.stringify(now)}: the copies move ${far.join(', ')} mm`);
  }
});

test('a fast fan has no blade left in any copy, down to its root, and gets all of them back', () => {
  const { batch, piece, at, corners, materials } = withCopies('fan');
  const spinner = new Spinner(at, new Vector3(0, 0, 1), batch, piece, materials);
  const { veil } = spinner;
  assert.ok(veil !== null);
  const [mat, index] = [batch.geometry.getAttribute('mat'), batch.geometry.index as BufferAttribute];
  const tin = veil.geometry.getAttribute('mat');
  /** Square metres of the blades' tin that are drawn, copy by copy. */
  const blades = () => corners().map((copy, level) => {
    let area = 0;
    for (let c = 0; c < copy.length; c += 3) {
      const i = index.getX((piece.spans[level] as { from: number }).from + c);
      if (mat.getX(i) !== tin.getX(0) || mat.getY(i) !== tin.getY(0)) continue;
      const [a, b, d] = copy.slice(c, c + 3) as [Vector3, Vector3, Vector3];
      area += b.clone().sub(a).cross(d.clone().sub(a)).length() / 2;
    }
    return area;
  });
  const still = blades();
  for (const area of still) assert.ok(area > 0.02, `only ${area} square metres of blades`);
  // Whatever speed it comes from: either blades or their veil, never the two through each other.
  for (const speed of [0, 3, 5, 6, 25, 6, 5, 4, 0.5]) {
    spinner.show(3, speed, null, null);
    blades().forEach((area, level) => assert.ok(Math.abs(area - (veil.visible ? 0 : (still[level] as number))) < 1e-9, `copy ${level} shows ${area} square metres at ${speed} turns a second`));
    if (speed === 25 || speed === 0.5) assert.equal(veil.visible, speed === 25);
  }
  assert.ok(Math.max(...corners().flat().map(({ x, y }) => Math.hypot(x, y))) > 0.1);
});

test('a car whose models bring copies stands and runs like one whose models do not', () => {
  const [plain, rich] = [look(), look([], true)];
  for (const cause of ['hose_split', 'plug_fouled', 'cap_weak']) {
    const run = bring(cause, 3);
    for (const seen of [plain, rich]) {
      seen.view.sync(run.car);
      frame(seen, run, 0);
    }
    assert.deepEqual(apart(picture(plain), picture(rich)), { most: 0, who: '' });
    rich.scene.traverse((one) => {
      if (!/ set$/.test(one.name)) return;
      const { array } = (one as Mesh<BufferGeometry>).geometry.getAttribute('position') as BufferAttribute;
      assert.ok(array.every(Number.isFinite), `${one.name} has corners that are nowhere`);
    });
  }
});
