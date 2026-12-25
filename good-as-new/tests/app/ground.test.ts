/** Somebody who tries every step there is in No. 14: where they get to, where they don't, and whether their head is ever in a thing. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Triangle, Vector3 } from 'three';
import { SHOP, STREET } from '../../src/content/places/shop.ts';
import { Floor } from '../../src/world/camera/floor.ts';
import { Mould } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { Ground, carAt } from '../../src/world/shop/ground.ts';

/** Metres of a step, as wide as somebody is, as high, and where their eyes are. */
const [STEP, WIDE, TALL, EYES] = [0.1, 0.25, 1.72, 1.61];
/** The camera sees nothing that is nearer. */
const NEAR = 0.1;
type Here = readonly [x: number, z: number, above: 0 | 1];

const moulds = await Promise.all(['shop_building', 'shop_things', 'shop_small'].map(async (name) => {
  const file = new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url);
  return new Mould(await parsePack(new Uint8Array(readFileSync(file))), { set: () => ({}) } as never, {} as never, () => null);
}));

function wander(ground: Ground) {
  const floors = ground.plans.map((plan) => new Floor(plan));
  const key = (x: number, z: number, above: number): string => `${Math.round(x / STEP)},${Math.round(z / STEP)},${above}`;
  const start: Here = [0.6, 4, 0];
  const been = new Map<string, Here>([[key(...start), start]]);
  const queue = [start];
  for (let here = queue.pop(); here !== undefined; here = queue.pop()) {
    const [x, z, above] = here;
    const floor = floors[above]!;
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]] as const) {
      const body = { x, z, vx: 0, vz: 0 };
      for (let i = 0; i < 4; i++) floor.move(body, dx / 4, dz / 4, 1, { radius: WIDE, feet: floor.height(body.x, body.z), tall: TALL });
      if (Math.hypot(body.x - x - dx, body.z - z - dz) > STEP * 0.3) continue;
      const y = floor.height(body.x, body.z);
      const next: Here = [x + dx, z + dz, y > 1 ? 1 : 0];
      if (been.has(key(...next))) continue;
      been.set(key(...next), next);
      queue.push(next);
    }
  }
  const all = [...been.values()];
  return {
    all, floors,
    gets: (x: number, z: number, above: 0 | 1 = 0): boolean => all.some(([a, b, c]) => c === above && Math.hypot(a - x, b - z) < 0.12),
  };
}

const CORNERS: readonly (readonly [string, number, number, (0 | 1)?])[] = [
  ['the bench', 1.9, -2.2], ['the stool', 1.5, 0.2], ['the desk', 1.5, -6.6], ['the stove', -1.1, -5.9], ['the foot of the stairs', -2.1, -3],
  ['the loft', 1, -5.9, 1], ['the bottom of the pit', 0, 0.5], ['the Turna\'s nose', -4.4, -1], ['its far side', -5.7, 1.5], ['the apron', 2, 8.3], ['the wall outside', -5, 6],
];

test('one gets to every corner, and nowhere through a wall', () => {
  const { all, gets } = wander(new Ground(moulds));
  for (const [what, x, z, above] of CORNERS) assert.ok(gets(x, z, above), `one gets to ${what}`);
  const [left, right, back] = SHOP.bay;
  for (const [x, z] of all) {
    const inside = x > SHOP.dark[0] && x < right && z > back && z < SHOP.bay[3] + 0.3 && (x > left || z > SHOP.dark[2]);
    const outside = x > STREET.apron[0] && x < STREET.apron[1] && z >= SHOP.bay[3] && z < STREET.drain;
    assert.ok(inside || outside, `${x.toFixed(2)}, ${z.toFixed(2)} is in a wall`);
  }
});

test('a car in the bay leaves room all the way round it', () => {
  const ground = new Ground(moulds);
  ground.gate('car', carAt(0, 0, 0));
  const { gets } = wander(ground);
  for (const [what, x, z, above] of CORNERS) if (!what.includes('pit')) assert.ok(gets(x, z, above), `one gets to ${what}`);
  for (const [x, z] of [[-1.3, 0], [1.3, -1], [0, -2.5], [0, 2.7]] as const) assert.ok(gets(x, z), `one gets to ${x}, ${z}`);
  assert.ok(!gets(0.7, 0), 'and not into it');
});

test('no head is in a thing', () => {
  const { all, floors } = wander(new Ground(moulds));
  const eyes = all.map(([x, z, above]) => new Vector3(x, floors[above]!.height(x, z) + EYES, z));
  const cell = (p: { x: number; y: number; z: number }): string => [p.x, p.y, p.z].map((v) => Math.floor(v * 4)).join();
  const near = new Map<string, Vector3[]>();
  for (const eye of eyes) near.set(cell(eye), [...(near.get(cell(eye)) ?? []), eye]);
  const found = new Set<string>();
  const [triangle, nearest] = [new Triangle(), new Vector3()];
  for (const mould of moulds) {
    const places = mould.places();
    mould.pack.nodes.forEach(({ mesh, skin, name }, i) => {
      // Doors have a floor plan of their own as soon as they move.
      if (mesh === null || skin !== null || /door|chain/.test(name)) return;
      const { attributes: { position }, index } = mould.mesh(mesh);
      const corner = (k: number): Vector3 => new Vector3().fromArray(position!, index[k]! * 3).applyMatrix4(places[i]!);
      for (let k = 0; k < index.length; k += 3) {
        triangle.set(corner(k), corner(k + 1), corner(k + 2));
        const { a, b, c } = triangle;
        const [low, high] = [a.clone().min(b).min(c).subScalar(NEAR), a.clone().max(b).max(c).addScalar(NEAR)].map((p) => p.multiplyScalar(4).floor()) as [Vector3, Vector3];
        for (let x = low.x; x <= high.x; x++) for (let y = low.y; y <= high.y; y++) for (let z = low.z; z <= high.z; z++) {
          for (const eye of near.get(`${x},${y},${z}`) ?? []) {
            if (triangle.closestPointToPoint(eye, nearest).distanceTo(eye) < NEAR) found.add(`${name} at ${eye.toArray().map((v) => v.toFixed(2)).join(', ')}`);
          }
        }
      }
    });
  }
  assert.deepEqual([...found].slice(0, 8), []);
});
