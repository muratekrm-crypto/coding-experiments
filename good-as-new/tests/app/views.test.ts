/** Whoever gets the body of somebody else's car sees nothing of whose it was. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Mesh, Object3D, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { CarRun } from '../../src/sim/index.ts';
import { plateParts } from '../../src/world/car/plate.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { bare } from '../../src/world/scenes/shop/plates.ts';
import { Views } from '../../src/world/scenes/shop/views.ts';
import { arrive, bring, machine } from '../../tools/sim/lab.ts';
import { frame, spec, table } from '../car-view/lab.ts';
import type { Seen } from '../car-view/lab.ts';
import { all, differs, settle } from './alike.ts';

const pack = (name: string) => parsePack(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url)));
const [body, bay, cabin, plates] = [await pack('keklik_body'), await pack('keklik_bay'), await pack('keklik_cabin'), await pack('plates')];

/** A shop with one body for everybody. */
function shop() {
  const { stage, scene, of } = table();
  return { stage, scene, of, views: new Views(stage, spec, { body: of(bare(body, plates)), bay: of(bay), cabin: of(cabin) }, of(plates)) };
}

function shows({ stage, scene, views }: ReturnType<typeof shop>, run: CarRun): Seen {
  const seen = { view: views.take([]), stage, scene };
  seen.view.root.position.y = 0;
  seen.view.sync(run.car);
  views.plate(seen.view, run.car.plate);
  settle(seen, run);
  return seen;
}

/** Somebody's car after some bad years, with the bonnet up, a wheel off, half of its bolts gone, and three people in it. */
function wreck(): CarRun {
  const run = bring(null, 5, 'fikret', 40);
  const { car } = run;
  Object.assign(car, { plate: 'T 0077', colour: 'yellow' });
  for (const part of Object.values(car.parts)) Object.assign(part, { wear: 0.9, damage: 0.9, dirt: 1 });
  Object.assign(car.grime, grimy(car.grime));
  Object.values(car.bolts).forEach((bolt, i) => { if (i % 2 === 0) Object.assign(bolt, { turn: 0, missing: true }); });
  for (const slot of ['belt', 'rad_cap', 'wheel_fl']) car.parts[slot]!.fitted = false;
  return run;
}

/** Whatever is a share becomes a whole. */
const grimy = (what: unknown): unknown => (typeof what === 'number' ? 1 : typeof what === 'object' && what !== null ? Object.fromEntries(Object.entries(what).map(([name, one]) => [name, grimy(one)])) : what);

test('a body that has had another owner looks like a new one', () => {
  const [used, fresh] = [shop(), shop()];
  const first = shows(used, wreck());
  const { view } = first;
  for (const door of view.doors) view.open(door, 1, true);
  view.light('brake', 1);
  view.light('turn_l', 1);
  view.light('radio', 1);
  view.move('steering', 0.2);
  view.move('key', 1);
  frame(first, wreck());
  // One bolt lies on a cloth, a driver sits in it, and somebody has forgotten a string of beads.
  view.take('alt_arm');
  const driver = new Object3D().add(new Object3D());
  view.root.getObjectByName('sprung')!.add(driver);
  view.root.getObjectByName('door:bonnet')!.add(new Object3D());
  const bad = all(view);
  used.views.back(view);
  assert.equal(driver.children.length, 1, 'whoever gets out of it stays in one piece');

  const next = machine(arrive(8));
  Object.assign(next.car, { plate: 'AB 210', colour: 'cream' });
  const again = shows(used, next);
  assert.equal(again.view, view, 'it is the same body');
  const now = all(view);
  assert.notEqual(differs(bad, now), null, 'one would have seen the difference');
  assert.equal(differs(now, all(shows(fresh, next).view)), null);
});

/** Every corner of what is drawn on a plate, seen from its middle. */
function corners(geometries: readonly { readonly geometry: BufferGeometry; readonly matrix?: Mesh['matrix'] }[]): string[] {
  const seen = new Set<string>();
  for (const { geometry, matrix } of geometries) {
    const at = geometry.getAttribute('position');
    for (const i of geometry.index!.array) {
      const p = new Vector3().fromBufferAttribute(at, i);
      if (matrix !== undefined) p.applyMatrix4(matrix);
      seen.add(p.toArray().map((x) => (Math.round(x * 2000) / 2000 + 0).toFixed(4)).join(' '));
    }
  }
  return [...seen].sort();
}

test('one after the other gets the same body, and on each plate stands one number, their own', () => {
  const one = shop();
  const press = one.of(plates);
  const shape = (name: string): BufferGeometry => press.geometry(plates.nodes.find((node) => node.name === name)!.mesh!);
  for (const plate of ['82 AB 210', '82 T 0077', '82 AR 355']) {
    const run = machine(arrive(8));
    run.car.plate = plate;
    const { view } = shows(one, run);
    for (const slot of ['plate_front', 'plate_rear']) {
      const hung = view.part(slot)!.children.filter((child): child is Mesh<BufferGeometry> => child instanceof Mesh);
      assert.deepEqual(corners([view.twin(slot), ...hung]), corners(plateParts(shape, plate)), `${plate}, ${slot}`);
    }
    one.views.back(view);
  }
});
