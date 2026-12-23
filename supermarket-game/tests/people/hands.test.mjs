/** Hands at a shelf: they are there in time, take the unit where it stands, keep out of the boards, and put it into the basket. */
import { Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { BASKET } from '../../src/render/people/contents';
import { takenPlaces } from '../../src/shared/packing';
import { frontOf, unitAt } from '../../src/sim/state/shop';
import { standAt, tillSpecOf } from '../../src/sim/state/tills';
import { startPreset } from '../../src/test/presets';
import { follow, FPS } from './troupe.mjs';

const LEVELS = [0, 1, 2, 3, 4];
/** Metres from the front of the shelf at which people stop. */
const AWAY = 0.45;

const middle = (matrix, height = 0) => new Vector3(0, height, 0).applyMatrix4(matrix);

/** Somebody with a basket takes the first unit of a slot, the way the minds have it. */
function take(look, level, aside) {
  const sim = startPreset('slice', { bot: true });
  const { shop, bodies } = sim.state;
  for (const id of Object.keys(bodies)) delete bodies[id];
  const piece = Object.values(shop.furniture).find(({ kind }) => kind === 'wall_shelf');
  const slot = `${piece.id}:${level}:0`;
  const { product, pulled, count } = piece.slots[level][0];
  const front = frontOf(piece, level, 0);
  const packing = slotPacking(piece.kind, level, product);
  const unit = unitAt(front, packing.places[takenPlaces(packing, pulled, count)[0]]);
  const turn = (front.rot * Math.PI) / 2;
  const out = new Vector3(Math.sin(turn), 0, Math.cos(turn));
  const [x, z] = [unit.x + out.x * AWAY + Math.cos(turn) * aside, unit.z + out.z * AWAY - Math.sin(turn) * aside];
  const { id } = sim.do({ type: 'body.place', body: { look, x, z, heading: Math.atan2(unit.x - x, unit.z - z), hands: { left: { kind: 'basket', goods: [] }, right: null } } });
  const play = follow(sim);
  play.advance(1);

  const body = bodies[id];
  const seconds = unit.y > 1.5 ? 0.9 : unit.y < 0.6 ? 1.2 : 0.7;
  const ends = sim.state.tick + Math.round(seconds * 10);
  body.gesture = { kind: 'reach', start: sim.state.tick, duration: Math.round(seconds * 10), target: { x: unit.x, y: unit.y, z: unit.z } };
  const found = { missed: 9, fastest: 0, jump: 0, inBoards: 0, inBasket: null, sunk: 0 };
  let [last, lastItem, isTaken] = [null, null, false];
  play.advance(seconds + 2, (actor) => {
    if (!isTaken && sim.state.tick >= ends) {
      isTaken = true;
      expect(sim.do({ type: 'slot.take', slot, by: id, into: 'basket' }).ok).toBe(true);
      body.gesture = { kind: 'put', start: sim.state.tick, duration: unit.y < 0.6 ? 10 : 6, target: null };
    }
    const hand = middle(actor.hands.right);
    if (last) found.fastest = Math.max(found.fastest, hand.distanceTo(last) * 60);
    last = hand;
    const errand = actor.hands.errands[0];
    if (errand && errand.kind === 'take' && Math.abs(actor.time - errand.at) < 0.009) found.missed = Math.min(found.missed, hand.distanceTo(errand.grip));
    // In front of the shelf, but at another height than the unit: there are boards.
    if (Math.abs(hand.y - unit.y - 0.07) > 0.2) found.inBoards = Math.max(found.inBoards, -hand.clone().sub(new Vector3(unit.x, 0, unit.z)).dot(out));
    const [item] = actor.hands.load.items;
    if (item) {
      const now = middle(item.place, item.size.h / 2);
      if (lastItem) found.jump = Math.max(found.jump, now.distanceTo(lastItem) * 60);
      else expect(now.distanceTo(new Vector3(unit.x, unit.y + item.size.h / 2, unit.z))).toBeLessThan(0.03);
      lastItem = now;
      found.inBasket = now.clone().applyMatrix4(actor.hands.basket.clone().invert());
    }
    found.sunk = Math.min(found.sunk, middle(actor.hands.basket).y);
  });
  return found;
}

describe.each(['fenwick', 'halloran'])('%s at a shelf', (look) => {
  const all = [];
  beforeAll(() => {
    for (const level of LEVELS) for (const aside of [0, 0.3, -0.3]) all.push(take(look, level, aside));
  });

  it('has the hand on the unit when the simulation says so, on all boards and from both sides', () => {
    for (const { missed } of all) expect(missed).toBeLessThan(0.008);
  });

  it('moves the hand no faster than people do, and the unit with it', () => {
    for (const { fastest, jump } of all) {
      expect(fastest).toBeLessThan(6.5);
      expect(jump).toBeLessThan(7);
    }
  });

  it('keeps the hand out of the boards', () => {
    for (const { inBoards } of all) expect(inBoards).toBeLessThan(0.02);
  });

  it('leaves the unit in the basket, and the basket above the floor', () => {
    for (const { inBasket: { x, y, z }, sunk } of all) {
      expect(Math.abs(x)).toBeLessThan(BASKET.w / 2);
      expect(Math.abs(z)).toBeLessThan(BASKET.d / 2);
      expect(y).toBeGreaterThan(0.01);
      expect(y).toBeLessThan(BASKET.h);
      expect(sunk).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('a basket', () => {
  it('comes from its stack to the arm without a jump, and goes back the same way', () => {
    const sim = startPreset('slice', { bot: true });
    for (const id of Object.keys(sim.state.bodies)) delete sim.state.bodies[id];
    const { id } = sim.do({ type: 'body.place', body: { look: 'fenwick', x: 3, z: 2, heading: 0 } });
    const play = follow(sim);
    play.advance(1);
    const actor = play.actors.get(id);
    const stack = new Matrix4().setPosition(3.5, 0.5, 2.05);
    const way = (isBack) => {
      const places = [];
      sim.state.bodies[id].hands.left = isBack ? null : { kind: 'basket', goods: [] };
      actor.bringBasket(stack, isBack);
      play.advance(0.9, () => {
        if (actor.hasBasketOn) places.push({ basket: middle(actor.hands.basket), hand: middle(actor.hands.left) });
      });
      return places;
    };
    for (const places of [way(false), way(true).toReversed()]) {
      expect(places[0].basket.distanceTo(new Vector3(3.5, 0.5, 2.05))).toBeLessThan(0.03);
      for (let k = 1; k < places.length; k++) expect(places[k].basket.distanceTo(places[k - 1].basket) * 60).toBeLessThan(4);
    }
    const [there] = way(false).slice(-1);
    // On the arm: under the hand, and close to it.
    expect(there.hand.y - there.basket.y).toBeGreaterThan(0.2);
    expect(Math.hypot(there.hand.x - there.basket.x, there.hand.z - there.basket.z)).toBeLessThan(0.3);
  });
});

describe.each(['fenwick', 'halloran'])('%s at a counter', (look) => {
  /** Somebody stands with a basket in front of a place `far` metres away and `aside`, and does this there, so many times. */
  function serve(kind, { far, aside = 0, ticks, times = 1 }) {
    const sim = startPreset('slice', { bot: true });
    const { bodies } = sim.state;
    for (const id of Object.keys(bodies)) delete bodies[id];
    const goods = Array.from({ length: 6 }, () => ({ product: 'osk_garden_peas', best: null }));
    const [x, z] = [3, 1.5];
    const { id } = sim.do({ type: 'body.place', body: { look, x, z, heading: Math.PI, hands: { left: { kind: 'basket', goods }, right: null } } });
    const play = follow(sim);
    play.advance(1.5);
    const target = { x: x + aside, y: 0.93, z: z - far };
    const found = { missed: [], bends: [], farthest: 0 };
    for (let k = 0; k < times; k++) {
      if (kind === 'put') bodies[id].hands.left.goods.shift();
      bodies[id].gesture = { kind, start: sim.state.tick, duration: ticks, target };
      let missed = 9;
      play.advance(ticks / 10, ({ hands, time, attention }) => {
        const errand = hands.errands.at(-1);
        if (errand && Math.abs(time - errand.at) < 0.03) missed = Math.min(missed, middle(hands.right).distanceTo(errand.grip));
        if (k > 0) found.bends.push(hands.over);
        const { x: hx, z: hz } = middle(hands.right);
        // Radians from straight ahead, for a hand that is stretched out.
        if (Math.hypot(hx - x, hz - z) > 0.45) found.farthest = Math.max(found.farthest, Math.abs(Math.atan2(hx - x, z - hz)));
        expect(attention.headPitch).toBeGreaterThan(-1.4);
      });
      found.missed.push(missed);
    }
    play.advance(1.5);
    found.after = play.actors.get(id).hands.over;
    return found;
  }

  it('has the coins on the tray in time, in half a second or in two', () => {
    for (const ticks of [5, 12, 24]) for (const aside of [0, 0.3]) expect(serve('pay', { far: 0.7, aside, ticks }).missed[0]).toBeLessThan(0.012);
  });

  it('leans over it for what is a metre away, and stays there until all of it is out of the basket', () => {
    const { missed, bends, after } = serve('put', { far: 0.92, ticks: 6, times: 5 });
    for (const one of missed) expect(one).toBeLessThan(0.01);
    expect(Math.min(...bends)).toBeGreaterThan(0.95);
    expect(after).toBe(0);
  });

  it('does not go for what lies behind, but lays it down beside', () => {
    const { missed, farthest } = serve('put', { far: -0.5, aside: 0.9, ticks: 8, times: 3 });
    for (const one of missed) expect(one).toBeLessThan(0.03);
    // Never behind the back.
    expect(farthest).toBeLessThan(1.75);
  });
});

describe.each(['fenwick', 'halloran'].flatMap((look) => ['customer', 'queue'].map((point) => [look, point])))("%s at Dot's counter, at the point `%s`", (look, point) => {
  const found = { missed: [], stands: [], inWood: 0, fastest: 0 };
  let counter = null;
  beforeAll(() => {
    const sim = startPreset('slice', { bot: true });
    const { bodies, shop } = sim.state;
    for (const id of Object.keys(bodies)) delete bodies[id];
    counter = Object.values(shop.furniture).find(({ kind }) => kind === 'dots_counter');
    const edge = counter.z + 0.5;
    const top = tillSpecOf(counter).belt.y;
    const come = (at, goods) => {
      const post = standAt(counter, at);
      return sim.do({ type: 'body.place', body: { look, x: post.x, z: post.z, heading: Math.PI, hands: { left: { kind: 'basket', goods }, right: null } } }).id;
    };
    const goods = (count) => Array.from({ length: count }, () => ({ product: 'osk_garden_peas', best: null }));
    const first = point === 'queue' ? come('customer', goods(1)) : null;
    const id = come(point, goods(8));
    const play = follow(sim);
    play.advance(1);
    for (const by of [first, id]) if (by !== null) expect(sim.do({ type: 'till.join', till: counter.id, by }).ok).toBe(true);
    let last = null;
    play.advance(6, ({ hands, time }, _matrices, who) => {
      if (who !== id) return;
      const hand = middle(hands.right);
      if (last) found.fastest = Math.max(found.fastest, hand.distanceTo(last) * FPS);
      last = hand;
      if (hand.z < edge) found.inWood = Math.max(found.inWood, top - hand.y);
      if (hands.rest.part === 1) found.stands.push(middle(hands.basket));
      const errand = hands.errands.at(-1);
      const { gesture } = bodies[id];
      if (errand?.kind !== 'give' || gesture?.kind !== 'put' || Math.abs(time - errand.at) > 0.009) return;
      const places = [gesture.target, ...(gesture.others ?? [])];
      const held = errand.items.filter(({ item }) => item.by === 'right');
      if (held.length === places.length) found.missed.push(...held.map(({ item }, i) => middle(item.place).distanceTo(new Vector3(places[i].x, places[i].y, places[i].z))));
    });
  });

  it('puts two and three things at once where the simulation has them', () => {
    expect(found.missed.length).toBeGreaterThanOrEqual(5);
    for (const one of found.missed) expect(one).toBeLessThan(0.03);
  });

  it('has the basket on the edge of the counter meanwhile, and not in the hand', () => {
    const { x, y, z } = tillSpecOf(counter).baskets[point];
    expect(found.stands.length).toBeGreaterThan(60);
    for (const place of found.stands) expect(place.distanceTo(new Vector3(counter.x + x, y, counter.z + z))).toBeLessThan(0.01);
  });

  it('lifts the hand over the edge and never reaches through the wood', () => {
    expect(found.inWood).toBeLessThan(0.03);
    expect(found.fastest).toBeLessThan(10);
  });
});
