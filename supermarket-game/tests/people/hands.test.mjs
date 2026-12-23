/** Hands at a shelf: they are there in time, take the unit where it stands, keep out of the boards, and put it into the basket. */
import { Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { BASKET } from '../../src/render/people/contents';
import { takenPlaces } from '../../src/shared/packing';
import { frontOf, unitAt } from '../../src/sim/state/shop';
import { startPreset } from '../../src/test/presets';
import { follow } from './troupe.mjs';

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
