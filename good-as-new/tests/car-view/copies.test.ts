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

test('a fast fan pulls the blades in on every copy, and lets all of them out again', () => {
  const { batch, piece, at, corners, materials } = withCopies('fan');
  const spinner = new Spinner(at, new Vector3(0, 0, 1), batch, piece, materials);
  const widest = () => corners().map((copy) => Math.max(...copy.map(({ x, y }) => Math.hypot(x, y))));
  const still = widest();
  spinner.show(3, 25, null, null);
  const fast = widest();
  fast.forEach((r, level) => assert.ok(r < 0.5 * (still[level] as number), `copy ${level} still sticks out ${r} m of ${still[level]}`));
  spinner.show(3, 0.5, null, null);
  widest().forEach((r, level) => assert.ok(Math.abs(r - (still[level] as number)) < 1e-6));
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
