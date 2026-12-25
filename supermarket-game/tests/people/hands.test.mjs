/** Hands at a shelf: they are there in time, take the unit where it stands, keep out of the boards, and put it into the basket. */
import { Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { BAG, BASKET } from '../../src/render/people/contents';
import { counterAt } from '../../src/render/people/things';
import { takenPlaces } from '../../src/shared/packing';
import { frontOf, unitAt } from '../../src/sim/state/shop';
import { standAt, tillSpecOf, visitOf } from '../../src/sim/state/tills';
import { nextMove } from '../../src/sim/till/clerk';
import { startPreset } from '../../src/test/presets';
import { cast, follow, FPS, placeOf } from './troupe.mjs';

const LEVELS = [0, 1, 2, 3, 4];
/** Metres from the front of the shelf at which people stop. */
const AWAY = 0.45;
const KNEE = cast.rig.joints.indexOf('calf_l');
const [ELBOW, SHOULDER] = ['lowerarm_r', 'upperarm_r'].map((name) => cast.rig.joints.indexOf(name));
const FINGERS = cast.rig.joints.indexOf('fingers_02_r');
/** On the hand, for a finger that points. */
const FINGERTIPS = new Vector3(...cast.rig.at[FINGERS]).add(new Vector3(-0.02, -0.032, 0.012));

const middle = (matrix, height = 0) => new Vector3(0, height, 0).applyMatrix4(matrix);

/** Where the tips of open fingers are, on a hand that may only just get there. */
const tipsOf = (hand) => new Vector3(0, -0.075, 0).applyMatrix4(hand);
/** Metres from a point to a unit that stands there. */
function besides(point, unit, { w, h, d }, turn) {
  const { x, y, z } = point.clone().sub(new Vector3(unit.x, unit.y + h / 2, unit.z)).applyAxisAngle(new Vector3(0, 1, 0), -turn);
  return Math.hypot(Math.max(0, Math.abs(x) - w / 2), Math.max(0, Math.abs(y) - h / 2), Math.max(0, Math.abs(z) - d / 2));
}

/** Somebody with a basket takes the first unit of a slot, the way the minds have it. */
function take(look, level, aside) {
  const sim = startPreset('slice', { bot: true, visitors: 0 });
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
    if (errand && errand.kind === 'take' && Math.abs(actor.time - errand.at) < 0.009) found.missed = Math.min(found.missed, errand.tips > 0 ? besides(tipsOf(actor.hands.right), unit, errand.size, turn) : hand.distanceTo(errand.grip));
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

it.each([['child_satchel', 3], ['child_plaits', 3], ['child_sister', 4]])('%s hops for board %i, and has the hand on the unit', (look, level) => {
  const { missed, fastest, jump } = take(look, level, 0);
  expect(missed).toBeLessThan(0.02);
  expect(Math.max(fastest, jump)).toBeLessThan(7);
});

// A hop of more than half a metre is what the smallest child would need for the last centimetres.
it.each(Object.keys(cast.people))('%s touches what is on the top board and on the lowest one, without a hand in the boards', (look) => {
  for (const level of [0, LEVELS.length - 1]) {
    for (const aside of [0, 0.3, -0.3]) {
      const { missed, inBoards } = take(look, level, aside);
      expect(missed, `board ${level}, ${aside} m aside`).toBeLessThan(level > 0 && look === 'child_plaits' ? 0.1 : 0.02);
      expect(inBoards).toBeLessThan(0.02);
    }
  }
});

describe.each(['fenwick', 'halloran', 'commuter_case', 'parent_jumper'])('%s at a shelf', (look) => {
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
  /** Somebody walks past a stack that stands `aside` of their way, more to the left if it is above 0. */
  const pass = (look, aside, isBack) => {
    const sim = startPreset('slice', { bot: true, visitors: 0 });
    for (const id of Object.keys(sim.state.bodies)) delete sim.state.bodies[id];
    const [x, z] = [-3, 7];
    const { id } = sim.do({ type: 'body.place', body: { look, x, z, heading: Math.PI / 2, hands: { left: isBack ? { kind: 'basket', goods: [] } : null, right: null } } });
    const play = follow(sim);
    play.advance(0.5);
    sim.do({ type: 'body.walk', id, goal: { to: 'point', x: x + 4, z } });
    const stack = new Matrix4().setPosition(x + 1.6, 0.5, z - aside);
    const stands = middle(stack);
    const actor = play.actors.get(id);
    const [seen, hands] = [[], []];
    let isAsked = false;
    play.advance(4, () => {
      const { hands: { basket, left, right }, hasBasketOn } = actor;
      if (!isAsked && Math.hypot(actor.drawn.x - stands.x, actor.drawn.z - stands.z) < 1.3) {
        isAsked = true;
        if (!isBack) sim.state.bodies[id].hands.left = { kind: 'basket', goods: [] };
        actor.bringBasket(stack, isBack);
      }
      const handles = middle(basket, 0.3285);
      if (hasBasketOn) seen.push({ at: middle(basket), held: Math.min(handles.distanceTo(middle(left)), handles.distanceTo(middle(right))) });
      hands.push([middle(left), middle(right)]);
    });
    return { seen: isBack ? seen.toReversed() : seen, hands, stands, there: seen.length > 0 && !isBack ? { basket: seen.at(-1).at, hand: hands.at(-1)[0] } : null };
  };

  it.each(['halloran', 'fenwick', 'pensioner_bag', 'child_satchel'].flatMap((look) => [[look, 0.7], [look, -0.7]]))('comes from its stack onto the arm in a hand, and goes back in one (%s, %f m to the left)', (look, aside) => {
    for (const isBack of [false, true]) {
      const { seen, hands, stands, there } = pass(look, aside, isBack);
      expect(seen[0].at.distanceTo(stands)).toBeLessThan(0.04);
      for (let k = 1; k < seen.length; k++) expect(seen[k].at.distanceTo(seen[k - 1].at) * 60, `picture ${k}`).toBeLessThan(6);
      for (let k = 1; k < hands.length; k++) for (const i of [0, 1]) expect(hands[k][i].distanceTo(hands[k - 1][i]) * 60, `hand ${i}, picture ${k}`).toBeLessThan(7.5);
      // Out of the stack or into it: a step of the hand; from there on to the arm it has the handles.
      expect(seen.findIndex(({ held }) => held < 0.03)).toBeLessThan(12);
      for (const { held } of seen.slice(12)) expect(held).toBeLessThan(0.3);
      if (!there) continue;
      expect(there.hand.y - there.basket.y).toBeGreaterThan(0.2);
      expect(Math.hypot(there.hand.x - there.basket.x, there.hand.z - there.basket.z)).toBeLessThan(0.3);
    }
  });
});

describe.each(['fenwick', 'halloran'])('%s at a counter', (look) => {
  /** Somebody stands with a basket in front of a place `far` metres away and `aside`, and does this there, so many times. */
  function serve(kind, { far, aside = 0, ticks, times = 1 }) {
    const sim = startPreset('slice', { bot: true, visitors: 0 });
    const { bodies } = sim.state;
    for (const id of Object.keys(bodies)) delete bodies[id];
    const goods = Array.from({ length: 6 }, () => ({ product: 'vob_garden_peas', best: null }));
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
  const found = { missed: [], fronts: [], stands: [], inWood: 0, fastest: 0 };
  let counter = null;
  beforeAll(() => {
    const sim = startPreset('slice', { bot: true, visitors: 0 });
    const { bodies, shop } = sim.state;
    for (const id of Object.keys(bodies)) delete bodies[id];
    counter = Object.values(shop.furniture).find(({ kind }) => kind === 'dots_counter');
    const edge = counter.z + 0.5;
    const top = tillSpecOf(counter).belt.y;
    const come = (at, goods) => {
      const post = standAt(counter, at);
      return sim.do({ type: 'body.place', body: { look, x: post.x, z: post.z, heading: Math.PI, hands: { left: { kind: 'basket', goods }, right: null } } }).id;
    };
    const goods = (count) => Array.from({ length: count }, () => ({ product: 'vob_garden_peas', best: null }));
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
      for (const { item } of held) found.fronts.push(new Vector3(0, 0, 1).transformDirection(item.place).z);
      if (held.length === places.length) found.missed.push(...held.map(({ item }, i) => middle(item.place).distanceTo(new Vector3(places[i].x, places[i].y, places[i].z))));
    });
  });

  it('puts two and three things at once where the simulation has them, and those for the far lane as near as an arm goes', () => {
    expect(found.missed.length).toBeGreaterThanOrEqual(5);
    expect(found.missed.filter((one) => one < 0.03).length).toBeGreaterThanOrEqual(3);
    // From there they are pushed: nobody lies down on the counter for them.
    for (const one of found.missed) expect(one).toBeLessThan(0.2);
  });

  it('shows their fronts to whoever serves', () => {
    // The other side of this counter is towards -z.
    for (const front of found.fronts) expect(front).toBeLessThan(-0.99);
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

describe.each(['fenwick', 'halloran'])('%s, who has paid', (look) => {
  const found = { goes: [], hangs: 0, hand: 0, bag: 0, knee: 9, shape: '', seen: 0 };
  beforeAll(() => {
    const sim = startPreset('slice', { bot: true, visitors: 0 });
    const { bodies, shop, tills } = sim.state;
    for (const id of Object.keys(bodies)) delete bodies[id];
    const counter = Object.values(shop.furniture).find(({ kind }) => kind === 'dots_counter');
    const till = tills[counter.id];
    const [operator, post] = ['operator', 'customer'].map((point) => standAt(counter, point));
    sim.do({ type: 'player.pose', ...operator, heading: 0, pitch: 0, crouched: false });
    sim.do({ type: 'till.enter', till: till.id });
    const goods = ['vob_garden_peas', 'bramble_end_plum_jam', 'fennimore_breakfast_tea', 'vob_chopped_tomatoes'].map((product) => ({ product, best: null, sticker: null, slot: null }));
    const { id } = sim.do({ type: 'body.place', body: { look, x: post.x, z: post.z, heading: Math.PI, hands: { left: { kind: 'basket', goods }, right: null } } });
    sim.do({ type: 'till.join', till: till.id, by: id, payer: { patience: 60, way: 'round' } });
    let play = null;
    const serve = () => {
      const move = sim.state.tick % 6 === 0 ? nextMove(sim.state, till) : null;
      if (move) sim.do(move);
      sim.tick();
      for (const { type } of sim.drain()) {
        // As src/render/people/module.ts has it.
        if (type === 'till.paid') {
          const { x, y, z, turn } = counterAt(sim.state, bodies[id]).basket;
          play.actors.get(id).bringBag(new Matrix4().makeRotationY(turn).setPosition(x, y, z), (visitOf(sim.state, id).visit.busy - sim.state.tick - 1) / 10);
        }
        if (type === 'till.done') sim.do({ type: 'body.walk', id, goal: { to: 'away' } });
      }
    };
    play = follow({ state: sim.state, tick: serve });
    let [last, wasBag, wasOn] = [null, null, 0];
    play.advance(14, (actor, matrices, who) => {
      if (who !== id) return;
      const { hands } = actor;
      const [hand, vessel] = [middle(hands.left), middle(hands.basket)];
      if (last) found.hand = Math.max(found.hand, hand.distanceTo(last) * FPS);
      last = hand;
      if (actor.hasBasketOn) wasOn = vessel.y;
      else if (found.goes.length === 0) found.goes.push(wasOn);
      if (!actor.hasBagOn) return;
      if (wasBag) found.bag = Math.max(found.bag, vessel.distanceTo(wasBag) * FPS);
      wasBag = vessel;
      found.hangs = Math.max(found.hangs, middle(hands.basket, 0.3534).distanceTo(hand));
      const knee = placeOf(actor, matrices, KNEE, new Vector3(...cast.rig.at[KNEE])).applyMatrix4(hands.basket.clone().invert());
      if (Math.abs(knee.x) < BAG.w / 2 && knee.y > 0 && knee.y < BAG.h) found.knee = Math.min(found.knee, Math.abs(knee.z) - BAG.d / 2);
      found.shape = hands.load.shape;
      found.seen = hands.load.items.filter(({ by, lying }) => by === 'basket' && lying).length;
    });
  });

  it('has the empty basket below the edge of the counter before it is gone', () => {
    expect(found.goes[0]).toBeLessThan(0.92 - 0.33);
  });

  it('takes the bag by its cords and never lets go of them', () => {
    expect(found.seen).toBe(4);
    expect(found.shape).not.toBe('shopping_bag');
    expect(found.hangs).toBeLessThan(0.02);
    expect(found.hand).toBeLessThan(6);
    expect(found.bag).toBeLessThan(6);
  });

  it('does not walk with a knee in it', () => {
    expect(found.knee).toBeGreaterThan(0.05);
  });
});

describe.each(['fenwick', 'halloran'])('%s, who is served', (look) => {
  /** Does this at the counter, `late` seconds after a tick, and what `see` says about the last picture before that and every one of it. */
  function act(kind, seconds, at, see, then = null, late = 0) {
    const sim = startPreset('slice', { bot: true, visitors: 0 });
    const { bodies, shop } = sim.state;
    for (const id of Object.keys(bodies)) delete bodies[id];
    const counter = Object.values(shop.furniture).find((piece) => piece.kind === 'dots_counter');
    const post = standAt(counter, 'customer');
    const { id } = sim.do({ type: 'body.place', body: { look, x: post.x, z: post.z, heading: Math.PI, hands: { left: null, right: null } } });
    const play = follow(sim);
    play.advance(1 + late);
    const target = new Vector3(counter.x + at[0], at[1], counter.z + at[2]);
    const start = sim.state.tick / 10;
    const all = [];
    const note = (actor, matrices) => all.push({ time: actor.time - start, ...see(actor, target, matrices) });
    play.advance(1 / FPS, note);
    // After a gesture without an end, another one.
    for (const [one, long] of then ? [[kind, null], then] : [[kind, seconds]]) {
      bodies[id].gesture = one && { kind: one, start: sim.state.tick, duration: long === null ? null : long * 10, target: ['nod', 'shake'].includes(one) ? null : { x: target.x, y: target.y, z: target.z } };
      play.advance(long === null ? seconds : long + 0.8, note);
    }
    return { all, post };
  }
  const fastest = (all) => Math.max(...all.slice(1).map(({ hand }, k) => hand.distanceTo(all[k].hand) * FPS));

  it('writes on the paper with the point of the pen', () => {
    // The point of `counter_pen`, art/till/tools.py.
    const { all } = act('sign', 0.8, [0.1, 0.95, 0.12], ({ hands }, target) => ({ hand: middle(hands.right), point: new Vector3(0, 0.0063, 0.087).applyMatrix4(hands.pen).sub(target) }));
    const writes = all.filter(({ time }) => time > 0.32 && time < 0.8);
    for (const { point: { x, y, z } } of writes) {
      expect(Math.abs(x)).toBeLessThan(0.045);
      expect(Math.abs(z)).toBeLessThan(0.02);
      expect(y).toBeGreaterThan(-0.001);
      expect(y).toBeLessThan(0.007);
    }
    expect(writes.filter(({ point }) => point.y < 0.001).length / writes.length).toBeGreaterThan(0.75);
    const [xs, zs] = ['x', 'z'].map((axis) => writes.map(({ point }) => point[axis]));
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.045);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.006);
    expect(fastest(all)).toBeLessThan(9);
  });

  it('takes what is held out, and has the hand in the pocket at the end', () => {
    const { all, post } = act('receive', 0.9, [0.05, 1.08, 0.2], ({ hands }, target) => ({ hand: middle(hands.right), missed: middle(hands.right).distanceTo(target) }));
    const there = all.filter(({ time }) => Math.abs(time - 0.405) < 0.03);
    for (const { missed } of there) expect(missed).toBeLessThan(0.02);
    const { hand } = all.findLast(({ time }) => time < 0.95);
    expect(Math.hypot(hand.x - post.x, hand.z - post.z)).toBeLessThan(0.3);
    expect(hand.y).toBeLessThan(1);
    expect(fastest(all)).toBeLessThan(9);
  });

  it('pays with the elbow down, and then has the hand below the top of the counter', () => {
    const { all } = act('pay', 0.8, [0.235, 0.93, 0.165], (actor, target, matrices) => ({
      hand: middle(actor.hands.right),
      high: placeOf(actor, matrices, ELBOW, new Vector3(...cast.rig.at[ELBOW])).y - placeOf(actor, matrices, SHOULDER, new Vector3(...cast.rig.at[SHOULDER])).y,
    }));
    expect(Math.max(...all.map(({ high }) => high))).toBeLessThan(-0.06);
    expect(all.at(-1).hand.y).toBeLessThan(0.85);
    expect(fastest(all)).toBeLessThan(9);
  });

  it.each([['pay', 0.8], ['receive', 0.9], ['sign', 0.8]])('sets out from where the hand is when a click between two ticks makes them do it (%s)', (kind, seconds) => {
    const { all } = act(kind, seconds, [0.2, 0.95, 0.16], ({ hands }) => ({ hand: middle(hands.right) }), null, 4 / FPS);
    expect(all[1].hand.distanceTo(all[0].hand) * FPS).toBeLessThan(3);
    expect(fastest(all)).toBeLessThan(9);
  });

  it('nods, twice, and smiles', () => {
    const head = cast.rig.joints.indexOf('head');
    const crown = new Vector3(...cast.rig.at[head]).add(new Vector3(0, 0, 0.2));
    const { all } = act('nod', 1.1, [0, 0, 0], (actor, _target, matrices) => ({ face: actor.face.mouth, low: placeOf(actor, matrices, head, crown).y }));
    const deeps = all.filter(({ low }, k) => k > 0 && k < all.length - 1 && low < all[k - 1].low && low <= all[k + 1].low && low < all[0].low - 0.02);
    expect(deeps.length).toBeGreaterThanOrEqual(2);
    expect(all.filter(({ face }) => face === 'smile').length).toBeGreaterThan(0.8 * FPS);
  });

  it('holds out the open hand until there is something in it, and does not come twice', () => {
    const see = ({ hands }, target) => ({ hand: middle(hands.right), missed: middle(hands.right).distanceTo(target) });
    const { all, post } = act('receive', 1.5, [0.05, 1.08, 0.2], see, ['receive', 0.9]);
    for (const { missed } of all.filter(({ time }) => time > 0.45 && time < 1.9)) expect(missed).toBeLessThan(0.012);
    const { hand } = all.findLast(({ time }) => time < 2.45);
    expect(Math.hypot(hand.x - post.x, hand.z - post.z)).toBeLessThan(0.3);
    expect(fastest(all)).toBeLessThan(9);
  });

  it('takes the hand back when nothing comes', () => {
    const { all, post } = act('receive', 1.5, [0.05, 1.08, 0.2], ({ hands }) => ({ hand: middle(hands.right) }), [null, 0]);
    const { hand } = all.at(-1);
    // Beside the leg, not in the pocket.
    expect(hand.y).toBeLessThan(0.85);
    expect(Math.abs(hand.x - post.x)).toBeGreaterThan(0.12);
    expect(fastest(all)).toBeLessThan(9);
  });

  it('points with the fingers over a thing, for as long as nothing else begins', () => {
    const { all } = act('point', 2, [-0.05, 0.93, 0.05], (actor, target, matrices) => ({ hand: middle(actor.hands.right), tips: placeOf(actor, matrices, FINGERS, FINGERTIPS).sub(target) }), [null, 0]);
    for (const { tips } of all.filter(({ time }) => time > 0.4 && time < 2)) {
      expect(Math.hypot(tips.x, tips.z)).toBeLessThan(0.03);
      expect(tips.y).toBeGreaterThan(0.03);
      expect(tips.y).toBeLessThan(0.11);
    }
    expect(all.at(-1).tips.y).toBeLessThan(0);
    expect(fastest(all)).toBeLessThan(9);
  });

  it('shakes the head twice with drawn brows, and the eyes stay where they were', () => {
    const { all } = act('shake', 0.9, [0, 0, 0], ({ shaken, face }) => ({ shaken, frown: face.frown }));
    const turns = all.filter(({ shaken }, k) => k > 0 && k < all.length - 1 && Math.abs(shaken) > 0.05 && Math.sign(shaken - all[k - 1].shaken) !== Math.sign(all[k + 1].shaken - shaken));
    expect(turns.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...all.map(({ frown }) => frown))).toBeGreaterThan(0.1);
    expect(all.at(-1).shaken).toBe(0);
  });
});
