/** Whoever gets the body of somebody else's car sees nothing of whose it was. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { BufferGeometry, Mesh, Object3D, ShaderMaterial } from 'three';
import type { CarRun } from '../../src/sim/index.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { Views } from '../../src/world/scenes/shop/views.ts';
import { arrive, bring, machine } from '../../tools/sim/lab.ts';
import { frame, spec, table } from '../car-view/lab.ts';
import type { Seen } from '../car-view/lab.ts';

const pack = (name: string) => parsePack(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url)));
const [body, bay, plates] = [await pack('keklik_body'), await pack('keklik_bay'), await pack('plates')];

/** Pictures without the car in them. */
const AWAY = 25;

/** A shop with one body for everybody. */
function shop() {
  const { stage, scene, of } = table();
  return { stage, scene, views: new Views(stage, spec, { body: of(body), bay: of(bay) }, of(plates)) };
}

function shows({ stage, scene, views }: ReturnType<typeof shop>, run: CarRun): Seen {
  const seen = { view: views.take([]), stage, scene };
  seen.view.root.position.y = 0;
  seen.view.sync(run.car);
  views.plate(seen.view, run.car.plate);
  // How finely something is drawn hangs on what one saw before. So everybody looks away for a moment.
  for (let i = 0; i <= AWAY; i++) {
    if (i === 0 || i === AWAY) stage.camera.rotateY(Math.PI);
    stage.camera.updateMatrixWorld();
    frame(seen, run, 0);
  }
  return seen;
}

type Numbers = ArrayLike<number>;

/** Everything there is to see of a car, as numbers: where, in which shape and paint, lit by what, under which plate. */
function all({ view }: Seen): Map<string, Numbers> {
  const seen = new Map<string, Numbers>();
  view.root.updateMatrixWorld(true);
  const look = (object: Object3D, path: string): void => {
    seen.set(`${path} is there`, [object.visible ? 1 : 0]);
    if (!object.visible) return;
    seen.set(`${path} stands`, object.matrixWorld.elements.slice());
    const { geometry, material } = object as Partial<Mesh<BufferGeometry, ShaderMaterial>>;
    // What no triangle uses may be as it likes: a crust that isn't there keeps the shape it had.
    const { index = null, attributes = {}, drawRange } = geometry ?? {};
    const corners = index === null ? null : index.array.slice(0, Number.isFinite(drawRange!.count) ? drawRange!.count : index.count);
    for (const [name, { array, itemSize }] of Object.entries(attributes) as [string, { array: Numbers; itemSize: number }][]) {
      const drawn = corners === null ? Float32Array.from(array) : new Float32Array(corners.length * itemSize);
      corners?.forEach((corner, i) => { for (let k = 0; k < itemSize; k++) drawn[i * itemSize + k] = array[corner * itemSize + k]!; });
      seen.set(`${path} ${name}`, drawn);
    }
    for (const [name, { value }] of Object.entries(material?.uniforms ?? {})) if (typeof value === 'number') seen.set(`${path} ${name}`, [value]);
    object.children.forEach((child, i) => look(child, `${path}/${child.name || i}`));
  };
  look(view.root, '');
  return seen;
}

/** The first thing by which one could tell them apart. */
function differs(one: Map<string, Numbers>, other: Map<string, Numbers>): string | null {
  for (const name of new Set([...one.keys(), ...other.keys()])) {
    const [a, b] = [one.get(name), other.get(name)];
    if (a === undefined || b === undefined || a.length !== b.length) return `${name}: ${a?.length} and ${b?.length}`;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 1e-5) return `${name}[${i}]: ${a[i]} and ${b[i]}`;
  }
  return null;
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
  frame(first, wreck());
  const bad = all(first);
  used.views.back(view);

  const next = machine(arrive(8));
  Object.assign(next.car, { plate: 'AB 210', colour: 'cream' });
  const again = shows(used, next);
  assert.equal(again.view, view, 'it is the same body');
  const now = all(again);
  assert.notEqual(differs(bad, now), null, 'one would have seen the difference');
  assert.equal(differs(now, all(shows(fresh, next))), null);
});
