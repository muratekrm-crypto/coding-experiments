/** What `ctx.view.hands` promises to those who build on it: docs/architecture.md 7.13. */
import { Matrix4, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { products } from '../../src/data/index.ts';
import * as pace from '../../src/render/goods/pace.ts';
import { MOMENTS } from '../../src/render/hands/timing.ts';
import { openHands } from './workshop.mjs';

const FRAME = 1 / 60;
const TIN = products.all.find(({ package: id }) => id === 'tin_400' || id.startsWith('tin')).id;
const ACTIONS = Object.keys(MOMENTS);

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
    const { pour, sweep, pick, place, put, store } = MOMENTS;
    const close = (milliseconds, seconds) => expect(Math.abs(milliseconds / 1000 - seconds)).toBeLessThan(0.001);
    close(pour.grips, pace.DIPS);
    close(pour.lands, pace.DIPS + pace.LANDS);
    close(sweep.grips, pace.REACHES);
    close(sweep.lands, pace.REACHES + pace.TAKE);
    close(pick.grips, pace.REACHES);
    close(place.lands, pace.LANDS);
    close(put.lands, pace.PUT);
    close(store.lands, pace.STORE);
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

describe('A thing', () => {
  const lay = ({ ahead }) => ({ target: ahead(0.25, -0.25, 0.6), over: ahead(0.05, -0.25, 0.6), to: ahead(-0.2, -0.4, 0.6) });

  it('waits for the hand, goes with it, and is where it belongs at the end', () => {
    const { lab, hands } = shop;
    for (const action of ['scan', 'coin', 'note', 'card', 'tear']) {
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
});
