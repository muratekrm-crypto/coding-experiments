/** How goods get from place to place: at once, one after the other, through no board and through nobody else. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/app';
import { maps } from '../../src/audio/maps';
import { createPlayer } from '../../src/audio/player';
import type { AnyRule, Hit } from '../../src/audio/rules';
import { cartonPacking, slotPacking } from '../../src/data/fitting';
import { furniture, packages, products } from '../../src/data/index';
import type { ProductId } from '../../src/data/types';
import { POUR_PER_SECOND, POURS, REACHES, SWAP, TAKE, TOSS } from '../../src/render/goods/pace';
import { createPose, flyIn, flyOut, overEdges, poseOf, standAt, within } from '../../src/render/goods/pose';
import type { SlotView } from '../../src/render/goods/slots';
import { takenPlaces } from '../../src/shared/packing';
import { frontOf, insideOf } from '../../src/sim/state/shop';
import type { Sim, SimEvent } from '../../src/sim/types';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { openGoods, plainLabels, posesOf } from './workshop';

const FRAME = 1 / 30;
const LEVEL = 1;
const TINS: ProductId = 'vob_garden_peas';
const JARS: ProductId = 'bramble_end_plum_jam';
const BOXES: ProductId = 'millrace_sugar';

/** A shelf that looks to the front, goods in the left slot of its second board, and an open carton of them in the player's hands. */
function shopWith(product: ProductId, { count = 0, pulled = 0, isCarrying = true } = {}) {
  const sim = startPreset('slice', {
    bot: true, shop: { ...bareShop, furniture: [{ kind: 'wall_shelf', x: 3, z: -5.75, rot: 0 }], cartons: [{ product, x: 4, z: -4, open: true }] },
  });
  const piece = Object.values(sim.state.shop.furniture)[0]!;
  const slot = piece.slots[LEVEL]![0]!;
  if (count > 0) Object.assign(slot, { product, count, pulled });
  const carton = Object.values(sim.state.shop.cartons)[0]!;
  if (isCarrying) sim.do({ type: 'carton.take', carton: carton.id });
  const shop = openGoods(sim);
  shop.eye.position.set(3, 1.6, -4.4);
  shop.eye.lookAt(3, 1.1, -5.6);
  shop.show();
  const name = `${piece.id}:${LEVEL}:0`;
  return { shop, slot, name, carton, view: () => shop.goods.slots.get(name) as SlotView };
}

const sizeOf = (product: ProductId) => packages.get(products.get(product).package);

/** Units of a slot in its own frame: x to the right, y above the board, z out of the shelf. */
const own = ({ bunch, place: { front } }: SlotView) => posesOf(bunch).map(({ x, y, z }) => ({ x: x - front.x, y: y - front.y, z: z - front.z }));

/** Nobody is inside a board or the back of the shelf, or inside somebody else. */
function expectRoom(view: SlotView, product: ProductId): void {
  const { d, h } = furniture.get('wall_shelf').levels![LEVEL]!;
  const { w, d: thick, h: high, round } = sizeOf(product);
  const inside = own(view).filter(({ z }) => z - thick / 2 < -0.001);
  for (const { y, z } of inside) {
    expect(y).toBeGreaterThan(-0.0005);
    expect(y + high).toBeLessThan(h);
    expect(z - thick / 2).toBeGreaterThan(-d - 0.004);
  }
  inside.forEach((a, i) => {
    for (const b of inside.slice(i + 1)) {
      if (Math.abs(a.y - b.y) > high * 0.9) continue;
      const between = round ? Math.hypot(a.x - b.x, a.z - b.z) - w : Math.max(Math.abs(a.x - b.x) - w, Math.abs(a.z - b.z) - thick);
      // They push each other: that much may a picture be late.
      expect(between).toBeGreaterThan(-0.012);
    }
  });
}

/** What is heard of these events, and when. */
function hear(sim: Sim, events: readonly SimEvent[]): Hit[] {
  const player = createPlayer(1);
  return events.flatMap((event) => maps.flatMap((map) => (map.events?.[event.type] as AnyRule | undefined)?.(event, { sim } as Ctx, player) ?? []));
}

describe('pouring', () => {
  it.each([[TINS, 0], [TINS, 7], [JARS, 3], [BOXES, 0], [BOXES, 5]])('%s, with %i that stand there already', (product, count) => {
    const { shop, slot, name, carton, view } = shopWith(product, { count });
    const before = carton.count;
    const events = shop.do({ type: 'slot.pour', slot: name });
    const poured = slot.count - count;
    expect(poured).toBeGreaterThan(4);
    const ticks = hear(shop.sim, events).filter(({ sound }) => sound.startsWith('pour_')).map(({ delay = 0 }) => delay);
    expect(ticks).toHaveLength(poured);

    const start = shop.now;
    const { h } = sizeOf(product);
    const standing = () => own(view()).filter(({ y, z }) => z < 0.001 && Math.abs(y - Math.round(y / h) * h) < 0.0004).length;
    shop.show(FRAME);
    // In the very next picture all of them belong to the slot, but they still lie in the carton: a hand is on its way there.
    const flying = () => own(view()).filter(({ z }) => z > 0.02).length;
    expect(own(view())).toHaveLength(slot.count);
    expect(flying()).toBe(poured);
    while (shop.now - start < (ticks.at(-1) as number) + 0.4) {
      shop.show(FRAME);
      expectRoom(view(), product);
      const now = shop.now - start;
      // Each touches the board within a picture of its tick.
      expect(standing() - count).toBeGreaterThanOrEqual(ticks.filter((tick) => tick < now - FRAME).length);
      expect(standing() - count).toBeLessThanOrEqual(ticks.filter((tick) => tick < now + FRAME).length);
    }
    expect(standing()).toBe(slot.count);
    expect(carton.count).toBe(before - poured);
    expect(shop.goods.counts.carton).toBe(carton.count);
  });

  it('one at a time, as long as the key is held, pushes nobody through the back', () => {
    const { shop, slot, name, view } = shopWith(TINS);
    for (let i = 0; i < 12; i++) {
      shop.do({ type: 'slot.pour', slot: name, count: 1 });
      for (let frame = 0; frame < 30 / POUR_PER_SECOND; frame++) {
        shop.show(FRAME);
        expectRoom(view(), TINS);
      }
    }
    shop.rest(1);
    expect(slot.count).toBe(12);
    expect(own(view())).toHaveLength(12);
  });
});

describe('out of a carton and into it', () => {
  // To the lowest board, to one of the same height and to the highest; close to the shelf and further away.
  const ways = [TINS, JARS, BOXES].flatMap((product) => [0, 1, 3].flatMap((level) => [0.14, 0.4].map((far) => [product, level, far] as const)));

  it.each(ways)('%s, board %i, %d m from the shelf: over the edge, never through a side', (product, level, far) => {
    const { shop, carton } = shopWith(product);
    const piece = Object.values(shop.sim.state.shop.furniture)[0]!;
    const { kind } = piece;
    const slot = piece.slots[level]![0]!;
    const name = `${piece.id}:${level}:0`;
    const { w, h, d } = insideOf(carton);
    const size = sizeOf(product);
    const { x, z } = frontOf(piece, level, 0);
    const at = { x, y: 0.62, z: z + far + d / 2 };
    shop.offer.hold(new Matrix4().makeRotationY(Math.PI).setPosition(at.x, at.y, at.z));
    shop.show();

    /** By how much a unit is in one of the four sides of the carton. */
    const inSide = (unit: { x: number; y: number; z: number }) => {
      if (unit.y > at.y + h - 0.001 || unit.y + size.h < at.y) return 0;
      const [left, front] = [Math.abs(unit.x - at.x), Math.abs(unit.z - at.z)];
      const isIn = left + size.w / 2 < w / 2 + 0.001 && front + size.d / 2 < d / 2 + 0.001;
      return isIn ? 0 : Math.min(w / 2 - left + size.w / 2, d / 2 - front + size.d / 2);
    };
    const everybody = () => shop.goods.crowd.bunches.flatMap((bunch) => posesOf(bunch));
    const watch = () => {
      let worst = 0;
      for (let t = 0; t < 1.4; t += 1 / 240) {
        shop.show(1 / 240);
        for (const unit of everybody()) worst = Math.max(worst, inSide(unit));
      }
      return worst;
    };
    expect(kind).toBe('wall_shelf');
    const before = carton.count;
    shop.do({ type: 'slot.pour', slot: name });
    expect(slot.count).toBeGreaterThan(2);
    expect(watch()).toBeLessThan(0.002);
    shop.do({ type: 'slot.sweep', slot: name });
    expect(carton.count).toBe(before);
    expect(watch()).toBeLessThan(0.002);
  });
});

describe('changing places', () => {
  it.each([[TINS, 17, JARS, 12], [BOXES, 9, TINS, 20], [JARS, 14, null, 0]] as const)('%s (%i) with %s (%i), and nobody goes through anybody or through a board', (one, many, other, few) => {
    const { shop, slot, name } = shopWith(one, { count: many, isCarrying: false });
    const piece = shop.sim.state.shop.furniture[Number(name.split(':')[0])]!;
    const below = piece.slots[LEVEL + 1]![0]!;
    Object.assign(below, { product: other, count: few });
    shop.show();
    const second = `${piece.id}:${LEVEL + 1}:0`;
    const levels = furniture.get('wall_shelf').levels!;
    const events = shop.do({ type: 'slot.swap', a: name, b: second });
    expect(hear(shop.sim, events).map(({ delay }) => delay)).toEqual(other ? [0, SWAP] : [0]);
    const views = [name, second].map((id) => shop.goods.slots.get(id)!);
    const front = views[0]!.place.front;
    const everybody = () => views.flatMap((view) => (view.product ? posesOf(view.bunch).map(({ x, y, z }) => ({ x, y, z, size: sizeOf(view.product!) })) : []));
    let before = everybody();
    for (let t = 0; t < 0.8; t += FRAME) {
      shop.show(FRAME);
      const all = everybody();
      expect(all).toHaveLength(many + few);
      all.forEach((a, i) => {
        // The shelf looks along z. In it, everybody stands or moves between two boards.
        if (a.z - a.size.d / 2 < front.z - 0.001) {
          expect(levels.some(({ y, h }) => a.y > y - 0.001 && a.y + a.size.h < y + h + 0.001)).toBe(true);
        }
        for (const b of all.slice(i + 1)) {
          if (a.y + a.size.h * 0.9 < b.y || b.y + b.size.h * 0.9 < a.y || Math.min(a.z, b.z) > front.z) continue;
          expect(Math.max(Math.abs(a.x - b.x) - (a.size.w + b.size.w) / 2, Math.abs(a.z - b.z) - (a.size.d + b.size.d) / 2)).toBeGreaterThan(-0.02);
        }
      });
      // Nobody jumps. Their order may change when they come to rest.
      for (const a of all) expect(Math.min(...before.filter(({ size }) => size === a.size).map((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)))).toBeLessThan(0.3);
      before = all;
    }
    expect([slot.count, below.count]).toEqual([few, many]);
  });
});

describe('taking', () => {
  it('brings the unit into the hand that asks for it, out of the shelf first', () => {
    const { shop, slot, name } = shopWith(TINS, { count: 10, isCarrying: false });
    const { front } = shop.goods.slots.get(name)!.place;
    const before = posesOf(shop.goods.slots.get(name)!.bunch);
    shop.do({ type: 'slot.take', slot: name, count: 1, into: 'hand' });
    const unit = shop.offer.unit(TINS, 'hand');
    const palm = new Matrix4().makeTranslation(3.2, 1.2, -4.7);
    unit.moveTo(palm);
    const bunch = shop.goods.crowd.bunches.at(-1);
    const way = [posesOf(bunch)[0]!];
    for (let t = 0; t < REACHES + TAKE + 2 * FRAME; t += FRAME) {
      shop.show(FRAME);
      unit.moveTo(palm);
      way.push(posesOf(bunch)[0]!);
    }
    const [from, to] = [way[1]!, way.at(-1)!];
    expect(before.some(({ x, y, z }) => Math.hypot(x - from.x, y - from.y, z - from.z) < 0.4)).toBe(true);
    expect([to.x, to.y, to.z].map((value) => Math.round(value * 1000) / 1000)).toEqual([3.2, 1.2, -4.7]);
    // It takes several pictures, and none of them leaves out half of the way.
    const steps = way.slice(2).map(({ x, y, z }, i) => Math.hypot(x - way[i + 1]!.x, y - way[i + 1]!.y, z - way[i + 1]!.z));
    expect(Math.max(...steps)).toBeLessThan(steps.reduce((sum, step) => sum + step, 0) / 2);
    expect(way.every(({ z }) => z > front.z - 0.1)).toBe(true);
    expect(shop.goods.counts).toMatchObject({ shelf: slot.count, hand: 1 });
    unit.remove();
    shop.show(FRAME);
    expect(shop.goods.counts.hand).toBe(0);
  });

  it('leaves the unit to a hand that fetches it: it is where the hand says, from the first picture on', () => {
    const { shop, name } = shopWith(TINS, { count: 10, isCarrying: false });
    shop.do({ type: 'slot.take', slot: name, count: 1, into: 'hand' });
    const unit = shop.offer.unit(TINS, 'hand', true);
    const bunch = shop.goods.crowd.bunches.at(-1);
    for (let i = 0; i < 20; i++) {
      unit.moveTo(new Matrix4().makeTranslation(3.2 - 0.03 * i, 1.2, -4.7));
      shop.show(FRAME);
      const { x, y, z } = posesOf(bunch)[0]!;
      expect([x, y, z].map((value) => Math.round(value * 1000) / 1000)).toEqual([Math.round((3.2 - 0.03 * i) * 1000) / 1000, 1.2, -4.7]);
    }
  });

  it('goes to where the hand must be if nobody asks, and nothing stays in the air', () => {
    const { shop, name } = shopWith(TINS, { count: 10, isCarrying: false });
    const { bunches } = shop.kept();
    const by = shop.sim.state.nextId;
    shop.do({ type: 'body.place', body: { role: 'staff', x: 3, z: -4.8, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
    shop.do({ type: 'slot.take', slot: name, count: 3, into: 'basket', by });
    shop.show(FRAME);
    expect(shop.goods.hands.flying).toBe(3);
    shop.rest(1);
    expect(shop.goods.hands.flying).toBe(0);
    expect(shop.kept().bunches).toBe(bunches);
  });
});

/** A product for each package that fits on this board. */
const packed = [...new Map(products.all.filter(({ id }) => {
  try {
    return slotPacking('wall_shelf', LEVEL, id).capacity > 0;
  } catch {
    return false;
  }
}).map(({ id, package: kind }) => [kind, id])).values()];

describe('cardboard', () => {
  it('goes from under the arm into the cage and does not jump there', () => {
    const shop = openGoods(startPreset('slice'));
    const { state } = shop.sim;
    for (const id in state.shop.cartons) delete state.shop.cartons[id];
    const cage = Object.values(state.shop.furniture).find(({ kind }) => kind === 'cardboard_cage')!;
    shop.do({ type: 'player.pose', x: cage.x, z: cage.z + 1, heading: Math.PI, pitch: 0, crouched: false });
    // Wide enough to see one's own hip.
    Object.assign(shop.eye, { fov: 160 }).updateProjectionMatrix();
    shop.eye.position.set(cage.x, 1.62, cage.z + 1);
    shop.eye.rotation.x = -0.9;
    state.player.hands.left = { kind: 'cards', count: 3 };
    state.shop.cages[cage.id] = 2;
    shop.rest(0.2);
    const [first, all] = [shop.drawn('cartons'), () => shop.drawn('cartons').toSorted((a, b) => a.z - b.z)];
    expect(first).toHaveLength(5);
    shop.do({ type: 'cards.drop', piece: cage.id });
    let before = first;
    let most = 0;
    for (let t = 0; t < TOSS + 3 * FRAME; t += FRAME) {
      shop.show(FRAME);
      const now = all();
      expect(now).toHaveLength(5);
      expect(shop.goods.counts.cards).toBe(5);
      for (const a of now) most = Math.max(most, Math.min(...before.map((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z))));
      before = now;
    }
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThan(0.18);
    // One behind the other, a thickness apart.
    const { z } = all()[0]!;
    all().forEach((one, i) => expect(Math.abs(one.z - z - i * 0.0105)).toBeLessThan(0.008));
  });
});

describe('flat ones under the arm', () => {
  it('are gone while the eyes are somewhere else, and the same ones are back afterwards', () => {
    const { shop } = shopWith(TINS, { isCarrying: false });
    for (const id in shop.sim.state.shop.cartons) delete shop.sim.state.shop.cartons[id];
    shop.sim.state.player.hands.left = { kind: 'cards', count: 3 };
    const draw = (arm: Matrix4 | false) => {
      shop.offer.hold(null, arm);
      shop.show();
      return shop.drawn('cartons');
    };
    const arm = new Matrix4().makeTranslation(3, 1, -5.2);
    const before = draw(arm);
    expect(before).toHaveLength(3);
    expect(draw(false)).toEqual([]);
    expect(draw(arm)).toEqual(before);
  });
});

describe('eight flat ones and one more', () => {
  it('fall together, and nothing is left under the arm or jumps', () => {
    const { shop, carton } = shopWith(TINS);
    const { sim } = shop;
    const { hands } = sim.state.player;
    Object.assign(sim.state.shop.cartons[carton.id]!, { count: 0, batches: [] });
    hands.left = { kind: 'cards', count: 8 };
    const arm = new Matrix4().makeTranslation(3, 0.7, -4.2);
    const chest = new Matrix4().makeTranslation(3, 1.1, -4.7);
    const draw = (inHands: Matrix4 | null) => {
      shop.offer.hold(inHands, arm);
      shop.show(1 / 60);
    };
    for (let i = 0; i < 4; i++) draw(chest);
    // One press: what the hands do with it in src/game/carry/carry.ts.
    shop.do({ type: 'cards.drop' });
    shop.do({ type: 'carton.flatten' });
    shop.do({ type: 'cards.drop' });
    let before = shop.drawn('cartons');
    let lying = before;
    let farthest = 0;
    for (let i = 0; i < 180; i++) {
      draw(null);
      const now = shop.drawn('cartons');
      // Whatever is farther from the eyes is drawn later, so each is compared with the nearest one of the picture before.
      if (now.length === before.length) for (const { x, y, z } of now) farthest = Math.max(farthest, Math.min(...before.map((last) => Math.hypot(x - last.x, y - last.y, z - last.z))));
      before = now;
      if (i === 60) lying = now;
    }
    expect(hands).toMatchObject({ left: null, right: null });
    // Thrown, 8 metres a second at the most, and never from one place to another.
    expect(farthest).toBeLessThan(8 / 60);
    // They lie on the ground for a moment, all nine, and then they are gone.
    expect(lying).toHaveLength(9);
    expect(before).toEqual([]);
    for (const { y } of lying) expect(y).toBeLessThan(0.2);
  });
});

describe('on the way out', () => {
  it.each(packed)('%s goes through no board, into a carton that is higher than the one above', (product) => {
    const { shop, slot, name, carton, view } = shopWith(product, { count: slotPacking('wall_shelf', LEVEL, product).capacity });
    carton.count = 0;
    shop.show();
    const { front } = view().place;
    const { d, h } = sizeOf(product);
    const board = furniture.get('wall_shelf').levels![LEVEL]!.h!;
    const there = new Set(shop.goods.crowd.bunches);
    const before = slot.count;
    shop.do({ type: 'slot.sweep', slot: name });
    expect(slot.count).toBeLessThan(before);
    let [seen, highest] = [0, 0];
    for (let t = 0; t < 1; t += 1 / 120) {
      shop.show(1 / 120);
      for (const { y, z } of shop.goods.crowd.bunches.filter((bunch) => !there.has(bunch)).flatMap(posesOf)) {
        highest = Math.max(highest, y - front.y);
        if (z - d / 2 > front.z) continue;
        seen++;
        expect(y).toBeGreaterThan(front.y - 0.0005);
        expect(y + h).toBeLessThan(front.y + board);
      }
    }
    expect(seen).toBeGreaterThan(20);
    expect(highest).toBeGreaterThan(board);
  });
});

describe('facing up', () => {
  it('slides everybody forward in a wave, and ends where the state is', () => {
    const packing = slotPacking('wall_shelf', LEVEL, BOXES);
    const { shop, slot, name, view } = shopWith(BOXES, { count: packing.capacity - 9, pulled: 7, isCarrying: false });
    const places = () => takenPlaces(packing, slot.pulled, slot.count).map((place) => packing.places[place]!);
    const nearest = () => own(view()).map((one) => Math.min(...places().map((place) => Math.hypot(place.x - one.x, place.y - one.y, place.z - one.z))));
    shop.do({ type: 'slot.face', slot: name });
    expect(slot.pulled).toBe(0);
    let last = own(view()).reduce((sum, { z }) => sum + z, 0) / view().bunch!.count;
    for (let i = 0; i < 20; i++) {
      shop.show(FRAME);
      expectRoom(view(), BOXES);
      const middle = own(view()).reduce((sum, { z }) => sum + z, 0) / view().bunch!.count;
      if (view().until > 0 && i > 0 && own(view()).length === slot.count) expect(middle).toBeGreaterThan(last - 0.02);
      last = middle;
    }
    shop.rest(1);
    expect(Math.max(...nearest())).toBeLessThan(0.0035);
  });
});

describe('too much at once', () => {
  it('ends where the state is, whatever is done while everything moves', () => {
    const { shop, slot, name, view } = shopWith(TINS, { count: 12 });
    for (let i = 0; i < 12; i++) {
      for (const command of [{ type: 'slot.pour', slot: name }, { type: 'slot.face', slot: name }, { type: 'slot.sweep', slot: name, count: 9 }, { type: 'slot.pour', slot: name, count: 2 }] as const) {
        shop.sim.do(command);
        shop.hear();
        if (i % 3 === 0) shop.show(FRAME);
        expect(shop.goods.counts.shelf <= 60).toBe(true);
      }
      shop.show(FRAME);
      expect(shop.goods.counts.shelf).toBe(slot.count);
    }
    shop.rest(2);
    expect(own(view()).every(({ z }) => z < 0)).toBe(true);
    expect(view().stands).toHaveLength(slot.count);
    expect(shop.goods.hands.flying).toBe(0);
  });

  it('takes no longer: everything stands two seconds after a full row was poured', () => {
    const { shop, name, view } = shopWith(BOXES);
    shop.do({ type: 'slot.pour', slot: name });
    shop.show(FRAME);
    expect(view().until - shop.now).toBeLessThan(POURS + view().stands.length / POUR_PER_SECOND + 0.3);
  });

  it('is not shown at all where movement is reduced', () => {
    const { shop, slot, name, view } = shopWith(TINS);
    shop.goods.setCalm(true);
    shop.do({ type: 'slot.pour', slot: name });
    shop.show(FRAME);
    expect(view().until).toBe(0);
    expect(own(view()).every(({ z }) => z < 0)).toBe(true);
    expect(shop.goods.counts.shelf).toBe(slot.count);
  });
});

describe('the walls of a carton', () => {
  it.each([0, -0.17, 0.12])('are not in the way of goods, leaning by %f', (lean) => {
    const box = poseOf(new Matrix4().makeRotationFromEuler(new Euler(lean, 0.7, 0.03, 'YXZ')).setPosition(1, 0.9, -2).elements, createPose());
    const back = new Matrix4().compose(new Vector3(box.x, box.y, box.z), new Quaternion(box.qx, box.qy, box.qz, box.qw), new Vector3(1, 1, 1)).invert();
    const board = standAt(createPose(), 1.3, 1.1, -2.9, 0);
    const [from, now, at] = [createPose(), createPose(), new Vector3()];
    for (const product of [TINS, JARS, BOXES]) {
      const packing = cartonPacking(product);
      for (const { x, y, z } of packing.places) {
        within(box, standAt(createPose(), x, y, z, 0, packing.lean), from);
        const over = overEdges(box, packing);
        for (let t = 0; t <= 1; t += 0.02) {
          for (const fly of [() => flyIn(from, board, t, 1, 0.1, 0, 1, now, over), () => flyOut(board, from, t, 0.1, 0, 1, now, over)]) {
            const { x: nx, y: ny, z: nz } = fly();
            at.set(nx, ny, nz).applyMatrix4(back);
            const isInside = at.y < packing.h && Math.abs(at.x) < packing.w / 2 + 0.05 && Math.abs(at.z) < packing.d / 2 + 0.05;
            // There it only goes up and down.
            if (isInside) expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(0.004);
          }
        }
      }
    }
  });
});

describe('a shop that has just been opened', () => {
  it('is not shown before everything has its label, the goods in the arms of people too', () => {
    const waits = { isSettled: false };
    const labels = plainLabels();
    const shop = openGoods(startPreset('slice'), { labels: Object.defineProperty(labels, 'isSettled', { get: () => waits.isSettled }) });
    for (let i = 0; i < 5; i++) shop.show();
    expect(shop.offer.isPrinted).toBe(false);
    waits.isSettled = true;
    shop.show();
    expect(shop.offer.isPrinted).toBe(true);
    // A new product in the middle of the day keeps nobody waiting.
    waits.isSettled = false;
    shop.show();
    expect(shop.offer.isPrinted).toBe(true);
    // Another game: even when all is there, one picture passes in which people ask for what they carry.
    shop.goods.reset();
    waits.isSettled = true;
    shop.show();
    expect(shop.offer.isPrinted).toBe(false);
    shop.show();
    expect(shop.offer.isPrinted).toBe(true);
  });
});
