/**
 * Pointing: every part of the car can be meant from somewhere, by its own name, as soon as nothing lies over it. A
 * finger over a broken one is a finger over a whole one.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D, Ray, Vector3 } from 'three';
import { cars } from '../../src/content/cars/index.ts';
import { STANDS } from '../../src/hands/verbs/places.ts';
import type { SlotId } from '../../src/sim/index.ts';
import { Pointing } from '../../src/world/scenes/shop/visit/pointing.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Things } from '../../src/world/shop/things.ts';
import { arrived, lab } from '../verbs/lab.ts';

/** Where eyes can be: round the car, down in the pit, and over the engine. */
const ROUND = [[1.75, -3.1], [0.1, -3.1], [-1.75, -3.1], [1.75, -1.25], [1.7, 0], [1.7, 1.25], [1.6, 2.8], [0.8, 3.2], [-0.8, 3.2], [-1.7, 1.25], [-1.7, 0], [-1.75, -1.25]] as const;
const PIT = [-1.3, -0.7, 0, 0.7, 1.4, 2.1, 2.6];
const EYES = [ROUND.map(([x, z]) => new Vector3(x, 1.6, z)), PIT.map((z) => new Vector3(0, -0.15, z)), STANDS.map(({ eye: { at } }) => new Vector3(...at))];
/** On how many places of a part a finger tries it, spread over all of it, and from how many eyes of each kind. */
const [PLACES, FROM] = [16, 3];
/** Those of each kind that are nearest. From the pit nobody sees a wiper, however near it is. */
const near = (at: Vector3, most: number): Vector3[] => EYES.flatMap((all) => all.toSorted((a, b) => a.distanceTo(at) - b.distanceTo(at)).slice(0, most));
/** Of each of its pieces so many are known. */
const KNOWN = 24;

const { slots } = cars.cars['keklik']!;
const l = await lab({ own: true });
const pointing = new Pointing({
  things: new Things(), room: { small: { find: () => new Object3D() } }, hands: { verbs: l.verbs, get on() { return { view: l.view }; } },
} as unknown as Shop, () => {});
const from = (eye: Vector3, at: Vector3): Ray => new Ray(eye.clone(), at.clone().sub(eye).normalize());

/** Some places on every part a model shows, from its own metal. */
const places = new Map<SlotId, Vector3[]>();
for (const mould of [l.models.body, l.models.bay]) {
  const model = mould.make();
  model.updateMatrixWorld(true);
  model.traverse((mesh) => {
    const at = (mesh as Partial<{ geometry: { getAttribute(name: string): Parameters<Vector3['fromBufferAttribute']>[0] } }>).geometry?.getAttribute('position');
    const { slot } = l.view.whose(mesh);
    if (slot === null || at === undefined) return;
    const all = places.get(slot) ?? [];
    places.set(slot, all);
    for (let i = 0; i < KNOWN; i++) all.push(new Vector3().fromBufferAttribute(at, Math.floor((i / KNOWN) * at.count)).applyMatrix4(mesh.matrixWorld));
  });
}

/** The valves are inside the head and come off with it, so on the car nobody ever sees them. Nothing that brings anybody here is a valve. */
for (const slot of [...places.keys()].filter((name) => name.startsWith('valve_'))) places.delete(slot);
for (const [slot, all] of places) places.set(slot, Array.from({ length: PLACES }, (_, i) => all[Math.floor((i / PLACES) * all.length)]!));

/** Somebody stands up from the car, and these parts are off it. */
function without(off: ReadonlySet<SlotId>, game = arrived()): void {
  for (const slot of off) game.state.cars['car']!.parts[slot]!.fitted = false;
  l.begin(game, 'bay_front', 0);
  l.player.leave();
  l.step(1);
  assert.equal(l.verbs.work.here, false, 'nobody leans in any more');
}

function meant(slot: SlotId): boolean {
  const all = places.get(slot)!;
  return near(all[0]!, FROM).some((eye) => all.some((place) => pointing.under(from(eye, place)) === slot));
}

/** All that lies over it, and over that. */
function over(slot: SlotId, all = new Set<SlotId>()): ReadonlySet<SlotId> {
  for (const lid of [...slots[slot]!.under, ...slots[slot]!.behind]) if (!all.has(lid)) over(lid, all.add(lid));
  return all;
}

test('Every part of the car can be meant by its own name', () => {
  assert.ok(places.size > 80, 'the models know most of the parts');
  const deep = (slot: SlotId): number => Math.max(0, ...[...slots[slot]!.under, ...slots[slot]!.behind].map((lid) => deep(lid) + 1));
  const lost: SlotId[] = [];
  for (let down = 0; ; down++) {
    const layer = [...places.keys()].filter((slot) => deep(slot) === down);
    if (layer.length === 0) break;
    without(new Set(layer.flatMap((slot) => [...over(slot)])));
    lost.push(...layer.filter((slot) => !meant(slot)));
  }
  assert.deepEqual(lost, [], 'nothing is left over that nobody can point at');
});

test('A finger over a broken one is a finger over a whole one', () => {
  const rays = [...places.values()].flatMap((all) => near(all[0]!, 1).map((eye) => from(eye, all[0]!)));
  const names = (): (SlotId | null)[] => rays.map((ray) => pointing.under(ray));
  without(new Set());
  const whole = names();
  assert.ok(whole.filter((slot) => slot !== null).length > 40);
  for (const cause of ['belt_slack', 'points_worn']) {
    without(new Set(), arrived(cause));
    assert.deepEqual(names(), whole, cause);
  }
});
