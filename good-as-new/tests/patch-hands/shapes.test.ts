/** Everything that can be put anywhere, by anybody, at any age: it has to be a mesh, a small one, and there in time. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BufferGeometry } from 'three';
import { materials } from '../../src/content/materials.ts';
import { ageOf, FRESH } from '../../src/world/car/patches/age.ts';
import { somebodys } from '../../src/world/car/patches/handwork.ts';
import { restOf, shapeOf } from '../../src/world/car/patches/shape.ts';
import { Patches } from '../../src/world/car/patches.ts';
import { look, spec } from '../car-view/lab.ts';

const SPENT = { heat: 0, pressure: 0, water: 0, petrol: 0, oil: 0, shaking: 0 };
const MOST = 2000;
const seen = look();
const patches = new Patches(seen.stage, seen.view, spec, 'car');
seen.scene.updateMatrixWorld();

const SLOTS = ['hose_top', 'hose_bottom', 'hose_heater', 'fuel_hose', 'lead_2', 'vac_pipe', 'coil', 'radiator', 'rad_cap', 'rocker_gasket', 'belt', 'mount_l', 'throttle_cable', 'clamp_pos', 'downpipe', 'carb', 'water_pump', 'oil_cap', 'earth_strap'];

const faulty = (geometry: BufferGeometry): string[] => {
  const position = geometry.getAttribute('position');
  const faults: string[] = [];
  if (geometry.index!.count === 0) faults.push('nothing');
  if (geometry.index!.count / 3 > MOST) faults.push(`${geometry.index!.count / 3} triangles`);
  if (!position.array.every(Number.isFinite)) faults.push('a corner nowhere');
  if (geometry.boundingSphere!.radius > 0.45) faults.push(`${geometry.boundingSphere!.radius} m large`);
  return faults;
};

test('a patch is a small mesh for everything, everywhere, at every age', () => {
  const faults: string[] = [];
  for (const slot of SLOTS) for (const { place } of patches.spots(slot)) for (const stuff of Object.keys(materials)) for (const care of [0.2, 0.95]) {
    const work = somebodys({ stuff, place, care, name: slot });
    const where = patches.bed(slot, place, work.way)!;
    for (const [life, by] of [[1, 'heat'], [0.3, 'water'], [0, 'pressure'], [0, 'heat'], [0, 'shaking']] as const) {
      const age = life === 1 ? FRESH : ageOf({ life, spent: { ...SPENT, [by]: 1 - life }, hours: 40, clean: 0.6 }, 1);
      for (const fault of faulty(shapeOf(work, where, { age }))) faults.push(`${stuff} ${place} of ${slot}, care ${care}, life ${life} ${by}: ${fault}`);
    }
    const rest = restOf(work, where, FRESH);
    if (rest.index!.count / 3 > 1000) faults.push(`what stays of ${stuff} ${place} ${slot}: ${rest.index!.count / 3}`);
  }
  assert.deepEqual(faults, []);
});

test('the same work gives the same mesh, and other work another one', () => {
  const where = patches.bed('hose_top', 'tube', 'wrap')!;
  const made = (care: number, name: string) => [...shapeOf(somebodys({ stuff: 'tape', place: 'tube', care, name }), where, { age: FRESH }).getAttribute('position').array];
  assert.deepEqual(made(0.6, 'a'), made(0.6, 'a'));
  assert.notDeepEqual(made(0.6, 'a'), made(0.6, 'b'));
});
