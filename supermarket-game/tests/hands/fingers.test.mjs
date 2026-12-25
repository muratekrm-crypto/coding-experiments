/** Skeleton, fingers and movement: that hands touch what they hold, never sink into it, and never jump. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { packages } from '../../src/data/index.ts';
import { createGrabs } from '../../src/render/hands/grab.ts';
import { bodyInHand, distanceTo } from '../../src/render/hands/grip.ts';
import { FINGERS } from '../../src/render/hands/pack.ts';
import { shapeOf } from '../../src/render/hands/shape.ts';
import { MOMENTS } from '../../src/render/hands/timing.ts';
import { openHands, pack, rigOf } from './workshop.mjs';

const rad = MathUtils.degToRad;
const turned = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, 'ZXY'));

describe('The model', () => {
  it('keeps to its budget: both arms in 9,000 triangles', () => {
    expect((pack.meta.arms.right.i[1] + pack.meta.arms.left.i[1]) / 3).toBeLessThanOrEqual(9000);
  });

  it('bends in the game exactly as in the workshop', () => {
    const rig = rigOf();
    const { joints, at } = pack.meta.rig;
    const [shoulder, elbow] = ['upper', 'fore'].map((name) => new Vector3(...at[joints.indexOf(name)]));
    const wristAt = new Vector3(...at[joints.indexOf('hand')]).sub(elbow);
    for (const proof of JSON.parse(readFileSync(join(import.meta.dirname, '../art/hands.json'), 'utf8'))) {
      const [down, side, roll] = proof.wrist.map(rad);
      const fore = turned(rad(proof.elbow), 0, 0);
      const hand = fore.clone().multiply(turned(0, 0, roll)).multiply(turned(-down, 0, 0)).multiply(turned(0, -side, 0));
      rig.pose({ shoulder, upper: new Quaternion(), elbow, fore, roll, wrist: wristAt.clone().applyQuaternion(fore).add(elbow), hand }, shapeOf(proof.shape));
      const most = Math.max(...proof.matrices.flat().map((value, i) => Math.abs(value - rig.matrices[i])));
      expect(most).toBeLessThan(2e-4);
    }
  });
});

describe('Fingers', () => {
  it('touch every package there is and do not sink in', () => {
    const rig = rigOf();
    const grabs = createGrabs(rig);
    const at = new Vector3();
    for (const { id, w, h, d, round } of packages.all) {
      const thing = { w, h, d, round };
      const { hand, shape: bent } = grabs.around(thing);
      const [wrist, turn] = [new Vector3(), new Quaternion()];
      hand.decompose(wrist, turn, new Vector3());
      const distance = distanceTo(bodyInHand({ at: new Vector3(0, h / 2, 0), turn: new Quaternion(), half: new Vector3(w / 2, h / 2, thing.round ? w / 2 : d / 2), isRound: thing.round }, wrist, turn));
      const gaps = FINGERS.map((finger) => {
        rig.bend(finger, bent);
        return Math.min(...[0, 1, 2].flatMap((bone) => rig.pads[finger][bone].map((pad) => distance(rig.placeOf(finger, bone, pad, at)))));
      });
      const said = `${id}: ${gaps.map((gap) => (gap * 1000).toFixed(1))} mm`;
      expect(Math.min(...gaps), said).toBeGreaterThan(-0.0025);
      expect(Math.max(...gaps), said).toBeLessThan(0.005);
    }
  });
});

describe('Movement', () => {
  function takeCarton(lab) {
    const { id, at } = Object.values(lab.state.shop.cartons).find(({ at: { where } }) => where === 'floor');
    lab.place(at.x, at.z + 0.8);
    expect(lab.app.ctx.do({ type: 'carton.take', carton: id }).ok).toBe(true);
    lab.run(1);
  }

  /** Numbers that are the same with every run. */
  function* dice(seed) {
    for (let x = seed; ; ) yield (x = (x * 48271) % 2147483647) / 2147483647;
  }

  it.each([['empty hands', false], ['a carton in them', true]])('never jumps, however quickly one thing follows another: %s', async (_, isHolding) => {
    const { lab, hands, limbs, ahead } = await openHands();
    if (isHolding) takeCarton(lab);
    const roll = dice(7);
    const next = () => roll.next().value;
    // `stroke` has a test of its own in tests/cat: another number of actions would be another row of dice, and the limits belong to this one.
    const actions = Object.keys(MOMENTS).filter((action) => action !== 'stroke');
    const before = { right: null, left: null };
    let [far, wide, slowest] = [0, 0, 0];
    for (let press = 0; press < 400; press++) {
      const spot = () => ahead(-0.25 + 0.5 * next(), -0.4 + 0.4 * next(), 0.45 + 0.3 * next());
      hands.play(actions[Math.floor(next() * actions.length)], { target: spot(), to: spot(), over: spot(), way: next() < 0.5 ? 1 : -1 });
      for (let i = Math.ceil(next() * 14); i > 0; i--) {
        lab.frame();
        for (const side of ['right', 'left']) {
          const { wrist, hand, shape } = limbs[side];
          const last = before[side];
          if (last) {
            far = Math.max(far, last.wrist.distanceTo(wrist));
            wide = Math.max(wide, last.hand.angleTo(hand));
            slowest = Math.max(slowest, ...shape.map((angle, k) => Math.abs(angle - last.shape[k])));
          }
          before[side] = { wrist: wrist.clone(), hand: hand.clone(), shape: shape.slice() };
          for (const value of [...wrist.toArray(), ...hand.toArray(), ...shape]) if (!Number.isFinite(value)) throw new Error('Not a number');
        }
      }
    }
    // In one picture: half a metre in 80 ms where it is quickest, and what a wrist and a finger can do.
    // A carton hangs low when it is heavy, so from there it is further up to those of these places that are at eye level.
    expect(far).toBeLessThan(isHolding ? 0.32 : 0.3);
    expect(MathUtils.radToDeg(wide)).toBeLessThan(75);
    expect(slowest).toBeLessThan(75);
  });

  it('with a carton at eye level the wrists stay nearly straight, and the forearms come up behind it', async () => {
    const { lab, arms } = await openHands();
    takeCarton(lab);
    const { eye } = lab.player;
    for (const up of [10, 30, 50]) {
      lab.lookAt(eye.x, eye.y + 3 * Math.sin(MathUtils.degToRad(up)), eye.z - 3 * Math.cos(MathUtils.degToRad(up)));
      lab.run(1);
      for (const { wrist, elbow, hand } of Object.values(arms)) {
        const arm = elbow.clone().sub(wrist).normalize();
        // The hand lies along −z, so a straight wrist has its arm along +z.
        expect(MathUtils.radToDeg(new Vector3(0, 0, 1).applyQuaternion(hand).angleTo(arm))).toBeLessThan(35);
      }
    }
  });

  it('takes next to no time to work out', async () => {
    const { lab, hands, ahead } = await openHands();
    const times = [];
    for (let i = 0; i < 40; i++) {
      hands.play(i % 2 ? 'scan' : 'coin', { target: ahead(0.2, -0.3, 0.6), to: ahead(-0.2, -0.3, 0.6) });
      lab.run(0.25, () => times.push(hands.script));
    }
    // 0.3 ms is allowed in the page; here others may be at work on the same processor.
    expect(times.toSorted((a, b) => a - b)[Math.floor(times.length / 2)]).toBeLessThan(0.3);
  });
});
