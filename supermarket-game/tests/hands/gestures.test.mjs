/** What `ctx.view.hands` promises to those who build on it: docs/architecture.md 7.13. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { products } from '../../src/data/index.ts';
import * as pace from '../../src/render/goods/pace.ts';
import { MOMENTS } from '../../src/render/hands/timing.ts';
import { openHands } from './workshop.mjs';

const FRAME = 1 / 60;
const TIN = products.all.find(({ package: id }) => id === 'tin_400' || id.startsWith('tin')).id;
const ACTIONS = Object.keys(MOMENTS);
/** Seconds after which a thing lies in the hand as it should, wherever it came from. */
const JOINED = 0.09;

let shop;
beforeEach(async () => {
  shop = await openHands();
});

/** Something that notes where it is put. */
function createThing({ x, y, z }) {
  const at = new Vector3(x, y, z);
  return { at, moves: 0, moveTo(place) { at.setFromMatrixPosition(place); this.moves++; } };
}

/** Some hands are drawn a little nearer to the eye than what they touch, see Goal.depth. */
function gapSeen({ eye: { position } }, at, target) {
  const line = new Vector3().subVectors(target, position);
  return at.clone().sub(position).distanceTo(line.setLength(at.distanceTo(position)));
}

describe('The clock', () => {
  it('is the same for hands and goods', () => {
    const { pour, sweep, pick, place, put, store, drop } = MOMENTS;
    const close = (milliseconds, seconds) => expect(Math.abs(milliseconds / 1000 - seconds)).toBeLessThan(0.001);
    close(pour.grips, pace.DIPS);
    close(pour.lands, pace.DIPS + pace.LANDS);
    close(sweep.grips, pace.REACHES);
    close(sweep.lands, pace.REACHES + pace.TAKE);
    close(pick.grips, pace.REACHES);
    close(place.lands, pace.LANDS);
    close(put.lands, pace.PUT);
    close(store.lands, pace.STORE);
    close(drop.lands, pace.TOSS);
  });

  it('tells every moment in time and in order, even if other work has begun by then', () => {
    const { lab, hands, ahead } = shop;
    const target = ahead(0.1, -0.2, 0.6);
    for (const action of ACTIONS) {
      const told = [];
      let now = 0;
      hands.play(action, { target, to: ahead(-0.1, -0.2, 0.6), at: (moment) => told.push([moment, now]) });
      lab.run(0.05, () => (now += FRAME));
      hands.play(action === 'wave' ? 'point' : 'wave');
      lab.run(0.45, () => (now += FRAME));
      expect(told.map(([moment]) => moment), action).toEqual(Object.entries(MOMENTS[action]).toSorted((a, b) => a[1] - b[1]).map(([moment]) => moment));
      for (const [moment, seconds] of told) expect(Math.abs(seconds + FRAME - MOMENTS[action][moment] / 1000), `${action} ${moment}`).toBeLessThan(1.1 * FRAME);
    }
  });
});

describe('A gesture', () => {
  it('has the hand at the thing when it touches it, however far it had to come', () => {
    const { lab, hands, ahead } = shop;
    const parts = { press: 'index', coin: 'pinch', note: 'pinch', tear: 'pinch', tap: 'index' };
    for (const [action, socket] of Object.entries(parts)) {
      for (const [right, up, far] of [[0.1, -0.2, 0.5], [-0.3, -0.35, 0.6], [0.35, -0.05, 0.6]]) {
        const target = ahead(right, up, far);
        let gap = Infinity;
        const [first] = Object.keys(MOMENTS[action]);
        hands.play(action, { target, at: (moment) => {
          if (moment === first) gap = gapSeen(shop, new Vector3().setFromMatrixPosition(hands.placeOf('right', socket, new Matrix4())), target);
        } });
        // In small steps: a hand that has gripped goes on at once.
        for (let i = 0; i < 60; i++) lab.frame(1 / 480);
        expect(gap, `${action} at ${right} ${up} ${far}`).toBeLessThan(0.005);
        lab.run(1.2);
      }
    }
  });

  it('ends below the picture: a hand never vanishes while one sees it', () => {
    const { lab, hands, limbs, shown, eye, ahead } = shop;
    for (const action of ACTIONS) {
      const playing = hands.play(action, { target: ahead(0.1, -0.2, 0.6), to: ahead(-0.1, -0.2, 0.6) });
      lab.run(1);
      playing.stop();
      lab.run(1.2, () => {
        for (const side of ['right', 'left']) {
          if (shown[side]) continue;
          // The highest a finger can be over the wrist.
          const { x, y, z } = limbs[side].wrist;
          expect(new Vector3(x, y + 0.03, z).applyMatrix4(eye.projectionMatrix).y, `${action} ${side}`).toBeLessThan(-1);
        }
      });
      expect(shown, action).toEqual({ right: false, left: false });
    }
  });

  it('stops for a refusal: nothing more is told, and the thing stays where the hand let go', () => {
    const { lab, hands, ahead } = shop;
    const target = ahead(0.2, -0.25, 0.6);
    const thing = createThing(target);
    const told = [];
    const playing = hands.play('scan', { target, over: ahead(0, -0.25, 0.6), to: ahead(-0.2, -0.4, 0.6), product: TIN, thing, at: (moment) => told.push(moment) });
    lab.run(0.15);
    expect(told).toEqual(['grips']);
    playing.stop();
    expect(playing.isOn).toBe(false);
    const { x, y, z } = thing.at;
    lab.run(0.5);
    expect(told).toEqual(['grips']);
    expect(thing.at).toMatchObject({ x, y, z });
    expect(hands.doing('right')).toBeNull();
  });
});

describe('In a hurry', () => {
  it('scans in less time, moments and all, and never faster than twice as fast', () => {
    const { lab, hands, ahead } = shop;
    for (const [quick, share] of [[0.6, 0.6], [0.1, 0.5], [3, 1]]) {
      const order = { target: ahead(0.25, -0.25, 0.6), over: ahead(0.05, -0.25, 0.6), to: ahead(-0.2, -0.4, 0.6) };
      const thing = createThing(order.target);
      const told = [];
      let time = 0;
      hands.play('scan', { ...order, product: TIN, thing, quick, at: () => told.push(time) });
      for (let i = 0; i < 60; i++) {
        time += FRAME;
        lab.frame(FRAME);
      }
      Object.values(MOMENTS.scan).forEach((moment, i) => expect(Math.abs(told[i] - (moment / 1000) * share), `${quick}`).toBeLessThan(FRAME + 1e-6));
      expect(thing.at.distanceTo(order.to)).toBeLessThan(0.002);
    }
  });
});

describe('The open hand', () => {
  it('stays in the picture as long as change is counted into it, and goes when it has been given', () => {
    const { lab, hands, shown, ahead } = shop;
    const palm = () => new Vector3().setFromMatrixPosition(hands.placeOf('left', 'palm', new Matrix4()));
    hands.offer(true);
    lab.run(0.5);
    const first = palm();
    hands.play('coin', { target: ahead(0.2, -0.3, 0.6) });
    lab.run(10);
    expect(shown.left).toBe(true);
    expect(palm().distanceTo(first)).toBeLessThan(0.001);
    hands.offer(false);
    hands.play('give', { to: ahead(-0.1, -0.2, 0.8) });
    lab.run(2);
    expect(shown.left).toBe(false);
  });
});

describe('A thing', () => {
  const lay = ({ ahead }) => ({ target: ahead(0.25, -0.25, 0.6), over: ahead(0.05, -0.25, 0.6), to: ahead(-0.2, -0.4, 0.6) });

  it('waits for the hand, goes with it, and is where it belongs at the end', () => {
    const { lab, hands } = shop;
    for (const action of ['scan', 'coin', 'note', 'card', 'tear', 'carry', 'gather', 'stamp']) {
      const order = lay(shop);
      const thing = createThing(order.target);
      let isHeld = false;
      const last = Object.keys(MOMENTS[action]).at(-1);
      let end = Infinity;
      hands.play(action, { ...order, product: action === 'scan' ? TIN : undefined, thing, at(moment) {
        if (moment === 'grips') isHeld = true;
        if (moment === last) end = thing.at.distanceTo(order.to);
      } });
      lab.run(1, () => {
        if (!isHeld) expect(thing.moves, action).toBe(0);
      });
      expect(end, action).toBeLessThan(0.012);
      expect(thing.at.distanceTo(order.to), action).toBeLessThan(0.012);
    }
  });

  it('comes from as far as one can reach, and gets there, without a jump', () => {
    const { lab, hands, ahead } = shop;
    for (const action of ['scan', 'coin', 'card', 'tear', 'carry', 'gather']) {
      const order = { target: ahead(0.4, -0.45, 1), over: ahead(0.05, -0.25, 0.6), to: ahead(-0.35, -0.4, 1) };
      const thing = createThing(order.target);
      const before = thing.at.clone();
      let most = 0;
      hands.play(action, { ...order, product: action === 'scan' ? TIN : undefined, thing });
      for (let i = 0; i < 240; i++) {
        lab.frame(1 / 240);
        most = Math.max(most, thing.at.distanceTo(before) * 240);
        before.copy(thing.at);
      }
      expect(thing.at.distanceTo(order.to), action).toBeLessThan(0.002);
      // Metres per second: most of a metre in an eighth of a second, and what comes to the hand at the same time.
      expect(most, action).toBeLessThan(18);
    }
  });

  it('gets there in time and without a jump if the hand has to do something else meanwhile', () => {
    const { lab, hands } = shop;
    for (const seconds of [0.1, 0.15, 0.2, 0.25, 0.3, 0.35]) {
      const order = lay(shop);
      const thing = createThing(order.target);
      let end = Infinity;
      hands.play('scan', { ...order, product: TIN, thing, at: (moment) => moment === 'lands' && (end = thing.at.distanceTo(order.to)) });
      const before = thing.at.clone();
      const each = () => {
        expect(thing.at.distanceTo(before)).toBeLessThan(0.12);
        before.copy(thing.at);
      };
      lab.run(seconds, each);
      hands.play('press', { target: order.over });
      lab.run(0.5, each);
      expect(end, `after ${seconds}`).toBeLessThan(0.02);
      expect(thing.at.distanceTo(order.to)).toBeLessThan(0.002);
    }
  });

  it('that moves by itself, such as a lever, takes the hand along there and back', () => {
    const { lab, hands, ahead } = shop;
    const rest = ahead(-0.05, -0.25, 0.7);
    const knob = new Vector3(rest.x, rest.y, rest.z);
    const palm = new Matrix4();
    let [isHeld, most, way] = [false, 0, 0];
    hands.play('pull', { target: () => knob, moves: (share) => knob.set(rest.x + 0.2 * share, rest.y, rest.z), at: (moment) => (isHeld = moment === 'grips' || isHeld) });
    // Until the lever is back: grips, over, and as long back again.
    lab.run((2 * MOMENTS.pull.lands - MOMENTS.pull.grips) / 1000 - 0.02, () => {
      way = Math.max(way, knob.distanceTo(rest));
      if (isHeld) most = Math.max(most, gapSeen(shop, new Vector3().setFromMatrixPosition(hands.placeOf('right', 'palm', palm)), knob));
    });
    expect(way).toBeGreaterThan(0.19);
    expect(most).toBeLessThan(0.02);
  });

  it('that moves by itself goes the rest of its way if the hand is called away, without a jump', () => {
    const { lab, hands, ahead } = shop;
    for (const [action, end] of [['pull', 0], ['shut', 1]]) {
      for (const seconds of [0.12, 0.17]) {
        const shares = [];
        hands.play(action, { target: ahead(0, -0.25, 0.7), moves: (share) => shares.push(share) });
        lab.run(seconds);
        hands.play('press', { target: ahead(0.2, -0.2, 0.7) });
        lab.run(0.4);
        const before = shares.at(-1);
        expect(before, action).toBeCloseTo(end, 5);
        expect(Math.max(...shares.slice(1).map((share, i) => Math.abs(share - shares[i]))), action).toBeLessThan(0.3);
        lab.run(1.5);
        expect(shares.at(-1), action).toBe(before);
      }
    }
  });

  it('that hangs from the hand swings a little and is set down upright, its front where it should look', () => {
    const { lab, hands, ahead } = shop;
    const target = { ...ahead(0.1, -0.5, 0.6), heading: 0.3 };
    // Out of a well, onto the counter around it.
    const to = { ...ahead(-0.35, -0.2, 0.8), heading: 1.2 };
    const [up, front, fist] = [new Vector3(), new Vector3(), new Matrix4()];
    let [lean, off, aside] = [0, 0, 0];
    const bag = {
      moveTo(place) {
        up.setFromMatrixColumn(place, 1);
        front.setFromMatrixColumn(place, 2);
        lean = Math.max(lean, up.angleTo(new Vector3(0, 1, 0)));
        bag.at.setFromMatrixPosition(place);
        if (bag.at.y < to.y) aside = Math.max(aside, Math.min(Math.hypot(bag.at.x - target.x, bag.at.z - target.z), Math.hypot(bag.at.x - to.x, bag.at.z - to.z)));
      },
      at: new Vector3(),
    };
    hands.play('carry', { target, to, thing: bag });
    lab.run(MOMENTS.carry.grips / 1000 + JOINED);
    lab.run((MOMENTS.carry.lands - MOMENTS.carry.grips) / 1000 - 2 * JOINED, () => {
      off = Math.max(off, new Vector3().setFromMatrixPosition(hands.placeOf('right', 'palm', fist)).distanceTo(bag.at));
    });
    expect(off).toBeLessThan(0.03);
    expect(lean).toBeGreaterThan(0.1);
    expect(lean).toBeLessThan(0.45);
    lab.run(0.3);
    expect(bag.at.distanceTo(new Vector3(to.x, to.y, to.z))).toBeLessThan(0.002);
    // As long as it is lower than the counter it is in its well.
    expect(aside).toBeLessThan(0.02);
    expect(up.y).toBeCloseTo(1, 4);
    expect(Math.atan2(front.x, front.z)).toBeCloseTo(1.2, 2);
  });

  it('that stamps is on the paper at the hit and stands again where it was', () => {
    const { lab, hands, ahead } = shop;
    const [target, over] = [ahead(0.25, -0.35, 0.6), ahead(-0.1, -0.35, 0.65)];
    const thing = createThing(target);
    let hit = Infinity;
    hands.play('stamp', { target, over, thing, at: (moment) => moment === 'hits' && (hit = thing.at.distanceTo(over)) });
    lab.run(0.7);
    expect(hit).toBeLessThan(0.004);
    expect(thing.at.distanceTo(target)).toBeLessThan(0.001);
  });

  it('stays in the palm through all gestures until somebody takes it out', () => {
    const { lab, hands, ahead } = shop;
    const coin = createThing(ahead(0.2, -0.3, 0.6));
    let take;
    hands.play('coin', { target: coin.at.clone(), thing: coin, at: (moment) => moment === 'lands' && (take = hands.keep(coin, 'left', 'palm')) });
    lab.run(0.4);
    hands.play('give', { to: ahead(-0.1, -0.2, 0.8) });
    const palm = () => new Vector3().setFromMatrixPosition(hands.placeOf('left', 'palm', new Matrix4()));
    lab.run(0.15, () => expect(coin.at.distanceTo(palm())).toBeLessThan(1e-6));
    take();
    const { x, y, z } = coin.at;
    lab.run(0.5);
    expect(coin.at).toMatchObject({ x, y, z });
    expect(palm().distanceTo(coin.at)).toBeGreaterThan(0.1);
  });

  it('a note goes from hand to hand without a jump, and then lies as it should', () => {
    const { lab, hands, ahead } = shop;
    const [last, turn] = [new Matrix4(), new Quaternion()];
    let [turned, moved, most] = [0, 0, 0];
    const note = {
      moveTo(place) {
        moved = Math.max(moved, new Vector3().setFromMatrixPosition(place).distanceTo(new Vector3().setFromMatrixPosition(last)));
        turned = turn.setFromRotationMatrix(place).angleTo(new Quaternion().setFromRotationMatrix(last));
        most = Math.max(most, turned);
        last.copy(place);
      },
    };
    const target = ahead(0.05, -0.35, 0.8);
    last.setPosition(target.x, target.y, target.z);
    const lies = new Matrix4().makeRotationX(Math.PI).setPosition(0.01, -0.026, -0.012);
    hands.offer(true);
    lab.run(0.6);
    hands.play('note', {
      target, thing: note,
      at(moment) {
        if (moment !== 'lands') return;
        moved = most = 0;
        hands.keep(note, 'left', 'palm', lies);
      },
    });
    lab.run(0.7);
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(0.02);
    expect(most).toBeLessThan(0.6);
    const goal = hands.placeOf('left', 'palm', new Matrix4()).multiply(lies);
    last.elements.forEach((value, n) => expect(value).toBeCloseTo(goal.elements[n], 5));
  });
});
