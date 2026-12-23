/** What people see: one factor after the other as the design promises them, and what hides one thing from another. */
import { describe, expect, it } from 'vitest';
import { height as heightRules } from '../../src/data/attention';
import { kinds } from '../../src/data/kinds';
import type { FurnitureKind, StartCarton, StartPiece } from '../../src/data/types';
import { loadSim } from '../../src/sim/kernel';
import { lightAt, lightsNow } from '../../src/sim/look/light';
import { heightFactor, lookRound, nearFactor, type Eyes } from '../../src/sim/look/look';
import { shelvesOf } from '../../src/sim/look/shelves';
import { factorsOf } from '../../src/sim/look/why';
import type { Command, Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { cartonOf, must } from './shop-helpers';
import { shopWith } from './nav-helpers';

const TEA = 'fennimore_breakfast_tea';
const COFFEE = 'brasko_ground_coffee';
const PEAS = 'vob_garden_peas';
const FISH = 'tidewell_tuna_chunks';
const CRISPS = 'crackle_and_daughters_salted_crisps';
const PASTA = 'ridolina_macaroni';

/** Somebody of middling height who looks at the fourth board first. */
const GROWN_UP: Eyes = { y: 1.6, best: 1.35 };

/** The first piece in these shops has the number 3: a tall shelf at the back wall, seen from the front. */
const wall = (goods: StartPiece['goods'], more: Partial<StartPiece> = {}): StartPiece => ({ kind: 'wall_shelf', x: 2.5, z: -5.75, ...more, goods: goods ?? {} });
const lamp = (x: number, z: number): StartPiece => ({ kind: 'pendant_lamp', x, z });

/** The factors of one slot; it has to have something in it. */
function factors(sim: Sim, slot: string, eyes = GROWN_UP) {
  const shelf = shelvesOf(sim).byId.get(slot);
  const found = shelf && factorsOf(sim, shelf, eyes);
  if (!found) throw new Error(`Nothing stands in ${slot}`);
  return found;
}

/** What somebody sees who stands here and faces this way: how much each slot draws the eye. */
function seen(sim: Sim, x: number, z: number, heading: number, eyes = GROWN_UP): Record<string, number> {
  const all: Record<string, number> = {};
  lookRound(sim, { x, z, heading }, eyes, (shelf, face, draw) => {
    if (face) all[shelf.place.id] = draw;
  });
  return all;
}

const inOrder = (values: number[]) => values.every((value, i) => i === 0 || value > (values[i - 1] as number));

describe('height', () => {
  const boards = [0.14, 0.52, 0.9, 1.28, 1.66].map((y) => y + heightRules.goods);
  const onBoards = (eyes: Eyes) => {
    const all = boards.map((y) => heightFactor(y, eyes));
    for (const one of all) expect(one).toBeGreaterThanOrEqual(0.35);
    for (const one of all) expect(one).toBeLessThanOrEqual(1);
    return all;
  };
  const best = (all: number[]) => all.indexOf(Math.max(...all));

  it('grown-ups see best what stands on the fourth board, short ones on the third, and hardly anybody what stands on the floor', () => {
    const all = kinds.all.filter(({ id }) => id !== 'schoolchild').map(({ height, looksDown }) => {
      const y = (height[0] + height[1]) / 2 - 0.12;
      return onBoards({ y, best: y - looksDown });
    });
    for (const one of all) expect([2, 3]).toContain(best(one));
    const mean = boards.map((_, i) => all.reduce((sum, one) => sum + one[i]!, 0) / all.length);
    expect(best(mean)).toBe(3);
    expect(mean[0]).toBeLessThan(0.5);
    expect(mean[4]).toBeLessThan(mean[2]!);
  });

  it('children see best what stands on the floor, and so do those in a pram', () => {
    const child = kinds.get('schoolchild');
    const inPram = kinds.get('parent').child!;
    const y = (child.height[0] + child.height[1]) / 2 - 0.12;
    for (const eyes of [{ y, best: y - child.looksDown }, { y: inPram.eye, best: inPram.eye - inPram.looksDown }]) {
      expect(best(onBoards(eyes))).toBe(0);
      expect(heightFactor(boards[3]!, eyes)).toBeLessThan(0.45);
    }
  });
});

it('facings: more packages side by side are easier to see, also across two shelves, but not without end', () => {
  const next = wall({ '3:0': [TEA, 4], '3:1': [TEA, 4] }, { x: 3.5 });
  const one = shopWith([wall({ '3:1': [TEA, 1] })]);
  const slot = shopWith([wall({ '3:1': [TEA, 4] })]);
  const two = shopWith([wall({ '3:0': [TEA, 4], '3:1': [TEA, 4] })]);
  const four = shopWith([wall({ '3:0': [TEA, 4], '3:1': [TEA, 4] }), next]);
  const all = [one, slot, two, four].map((sim) => factors(sim, '3:3:1').facings);
  expect(inOrder(all)).toBe(true);
  expect(all[0]).toBe(0.5);
  expect(all[3]).toBeLessThanOrEqual(1.6);
  // Something else between them makes two of one.
  const parted = shopWith([wall({ '3:0': [TEA, 4], '3:1': [COFFEE, 4] }), next]);
  expect(factors(parted, '3:3:0').facings).toBe(factors(slot, '3:3:1').facings);
});

it('order: gaps, goods that have moved to the back, and the last few of them look sad; facing up helps', () => {
  const sim = shopWith([wall({ '1:0': [PEAS, 36], '2:0': [PEAS, 6], '3:0': [PEAS, 6, 20], '3:1': [PEAS, 1] })]);
  const order = (slot: string) => factors(sim, slot).order;
  expect(order('3:1:0')).toBe(1);
  expect(inOrder([order('3:3:1'), order('3:2:0'), order('3:1:0')])).toBe(true);
  expect(order('3:3:0')).toBeLessThan(order('3:2:0'));
  for (const slot of ['3:3:0', '3:3:1']) expect(order(slot)).toBeGreaterThanOrEqual(0.3);
  must(sim, { type: 'slot.face', slot: '3:3:0' });
  expect(order('3:3:0')).toBeCloseTo(order('3:2:0'));
});

it('display: the end of an aisle counts more than its long side', () => {
  const goods = { '2:0': [TEA, 4] } satisfies StartPiece['goods'];
  const sim = shopWith([{ kind: 'low_aisle_shelf', x: 2.5, z: -3, rot: 1, goods }, { kind: 'aisle_end', x: 2.5, z: -2.25, goods }]);
  expect([factors(sim, '3:2:0').display, factors(sim, '4:2:0').display]).toEqual([1, 1.6]);
});

it('company: among their own kind goods are easy to find, among strangers they are not', () => {
  const among = (...others: string[]) => factors(shopWith([wall({ '3:0': [TEA, 4], ...Object.fromEntries(others.map((product, i) => [`${i}:0`, [product, 4]])) })]), '3:3:0').clear;
  expect(among()).toBe(1);
  // Coffee is looked for in the same place; and biscuits go with it.
  expect(among(COFFEE, 'dunkerby_butter_biscuits')).toBe(1);
  const [some, more] = [among(FISH), among(FISH, CRISPS, PASTA)];
  expect(inOrder([more, some, 1])).toBe(true);
  expect(more).toBeGreaterThanOrEqual(0.5);
});

it('near and straight ahead beats far and sideways', () => {
  const all = [nearFactor(4.5, 0.5, 0.1), nearFactor(3, 0.8, 0.5), nearFactor(1.5, 1, 1), nearFactor(0.5, 1, 1)];
  expect(inOrder(all)).toBe(true);
  expect(nearFactor(2, 1, 1)).toBeGreaterThan(nearFactor(2, 0.7, 1));
  expect(nearFactor(2, 1, 1)).toBeGreaterThan(nearFactor(2, 1, 0.3));
  for (const one of all) expect(one).toBeGreaterThanOrEqual(0.25);
  for (const one of all) expect(one).toBeLessThanOrEqual(1);
});

describe('light', () => {
  const goods = wall({ '3:0': [TEA, 4], '3:1': [TEA, 4] }, { x: 0.5 });
  const light = (sim: Sim) => factors(sim, '3:3:0').light;

  it('a lamp over the shelf draws eyes, one far away does not, and one that is off least of all', () => {
    const [above, near, far, none] = [[lamp(0.75, -5.25)], [lamp(2.25, -4.25)], [lamp(6.25, -2.25)], []].map((lamps) => light(shopWith([goods, ...lamps])));
    expect(above).toBeGreaterThan(1.1);
    expect(above).toBeLessThanOrEqual(1.25);
    expect(near).toBeLessThan(above!);
    expect(near).toBeGreaterThan(far!);
    expect(far).toBe(none);
    expect(none).toBeLessThan(0.6);
    expect(none).toBeGreaterThanOrEqual(0.4);

    const sim = shopWith([goods, lamp(0.75, -5.25)]);
    must(sim, { type: 'furniture.switch', piece: 4, on: false });
    expect(light(sim)).toBe(none);
  });

  it('a tall shelf stands in the light of a lamp behind it; a low one does not', () => {
    const between = (kind: FurnitureKind) => light(shopWith([goods, lamp(0.75, -2.25), { kind, x: 0.5, z: -4, rot: 0 }]));
    const open = light(shopWith([goods, lamp(0.75, -2.25)]));
    expect(between('low_aisle_shelf')).toBe(open);
    expect(between('wall_shelf')).toBeLessThan(open);
  });

  it('comes through the window by day, and not at night', () => {
    const sim = shopWith();
    const at = (hour: number, x: number, z: number) => {
      sim.state.clock.time = hour * 3600;
      return lightAt(sim, { x, z });
    };
    expect(at(12, 2.5, -0.75)).toBeGreaterThan(0.7);
    expect(at(12, 2.5, -5)).toBeLessThan(0.45);
    expect(at(22, 2.5, -0.75)).toBeLessThan(0.15);
  });
});

describe('what stands in the way', () => {
  const back = wall({ '0:0': [TEA, 4], '1:0': [TEA, 4], '2:0': [TEA, 4], '3:0': [TEA, 4], '4:0': [TEA, 4] });
  const levels = (sim: Sim, z = -2.5) => Object.keys(seen(sim, 2.5, z, Math.PI)).map((slot) => Number(slot.split(':')[1])).toSorted();
  const between = (kind: FurnitureKind, more: Partial<StartPiece> = {}, cartons: StartCarton[] = []) => levels(shopWith([back, { kind, x: 2.5, z: -3.75, ...more }], cartons));

  it('a tall shelf hides what is behind it, a low one only what stands low', () => {
    expect(levels(shopWith([back]))).toEqual([0, 1, 2, 3, 4]);
    expect(between('wall_shelf')).toEqual([]);
    const over = between('low_aisle_shelf');
    expect(over).toContain(4);
    expect(over).not.toContain(0);
  });

  it('a stack of cartons hides as much as a shelf', () => {
    const stack = Array.from({ length: 5 }, (_, i): StartCarton => ({ product: PEAS, x: 2.5, z: -3.6, y: i * 0.282 }));
    expect(levels(shopWith([back]), -3)).toContain(0);
    const behind = levels(shopWith([back], stack), -3);
    expect(behind).toContain(4);
    expect(behind).not.toContain(0);
  });

  it('nobody sees through walls, behind their back, too far to the side, or further than four and a half metres', () => {
    const sim = shopWith([back]);
    expect(Object.keys(seen(sim, 2.5, -3, Math.PI))).toHaveLength(5);
    expect(Object.keys(seen(sim, 2.5, -3, 0))).toEqual([]);
    expect(Object.keys(seen(sim, 2.5, -3, Math.PI + (50 * Math.PI) / 180))).toHaveLength(5);
    expect(Object.keys(seen(sim, 2.5, -3, Math.PI + (75 * Math.PI) / 180))).toEqual([]);
    expect(Object.keys(seen(sim, 2.5, -0.5, Math.PI))).toEqual([]);
    // From the back room, and from the side on which there is only wood.
    expect(Object.keys(seen(sim, 2.5, -7.5, 0))).toEqual([]);
  });
});

it('every factor keeps to the range that the design gives it, in the largest shop there is', () => {
  const sim = startPreset('full_shop', { bot: true });
  const ranges = { height: [0.35, 1], facings: [0.5, 1.6], light: [0.4, 1.25], order: [0.3, 1], display: [1, 2], clear: [0.5, 1] } as const;
  let many = 0;
  for (const shelf of shelvesOf(sim).all) {
    const found = factorsOf(sim, shelf, GROWN_UP);
    if (!found) continue;
    many++;
    for (const [name, [least, most]] of Object.entries(ranges)) {
      const value = found[name as keyof typeof ranges];
      expect(value >= least && value <= most, `${name} of ${shelf.place.id} is ${value}`).toBe(true);
    }
  }
  expect(many).toBeGreaterThan(500);
});

it('what is kept from one look to the next never goes stale', () => {
  const sim = startPreset('week2', { bot: true, visitors: 0 });
  const [first, second] = shelvesOf(sim).all.filter(({ place }) => (sim.state.shop.furniture[place.piece]?.slots[place.level]?.[place.index]?.count ?? 0) > 6);
  const lampId = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'pendant_lamp')!.id;
  const low = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'aisle_end')!;
  const look = (one: Sim) =>
    JSON.stringify([
      ...[0, 1.5, 3, 4.5].flatMap((heading) => [[2.5, -1.5], [1.2, -3], [4, -4.5]].map(([x = 0, z = 0]) => seen(one, x, z, heading))),
      shelvesOf(one).all.map((shelf) => lightsNow(one)(shelf)), [1, 3, 5].map((x) => lightAt(one, { x, z: -2 })),
    ]);
  const changes: (Command | (() => void))[] = [
    { type: 'slot.take', slot: first!.place.id },
    { type: 'goods.discard', what: 'all' },
    { type: 'slot.face', slot: first!.place.id },
    { type: 'slot.sweep', slot: first!.place.id, count: 5 },
    { type: 'goods.discard', what: 'all' },
    { type: 'slot.swap', a: first!.place.id, b: second!.place.id },
    { type: 'furniture.switch', piece: lampId, on: false },
    () => (sim.state.clock.time = 20 * 3600),
    { type: 'carton.take', carton: cartonOf(sim, PEAS).id },
    { type: 'carton.put', x: 3.6, z: -2.2, heading: 0 },
    { type: 'furniture.move', piece: low.id, x: low.x - 0.5, z: low.z, rot: low.rot },
    { type: 'furniture.sell', piece: lampId },
  ];
  const before = new Set([look(sim)]);
  for (const change of changes) {
    if (typeof change === 'function') change();
    else must(sim, change);
    const now = look(sim);
    expect(now, JSON.stringify(change)).toBe(look(loadSim(JSON.parse(JSON.stringify(sim.state)))));
    before.add(now);
  }
  // At least every other one of them can be seen from there, or there would be nothing to go stale.
  expect(before.size).toBeGreaterThanOrEqual(6);
});
