/** Hands and goods in the same pictures: what is in both hands never slips out of them, however long a picture takes. */
import { Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { WAITS } from '../../src/game/carry/carry.ts';
import { FLAT, inCage, onArm, tossed } from '../../src/render/goods/cards.ts';
import { PUT, TOSS } from '../../src/render/goods/pace.ts';
import { createPose, poseOf, standAt, within } from '../../src/render/goods/pose.ts';
import { insideOf } from '../../src/sim/state/shop.ts';
import { openGoods } from '../goods/workshop.ts';
import { openHands } from './workshop.mjs';

const ONE = new Vector3(1, 1, 1);
const matrixOf = ({ x, y, z, qx, qy, qz, qw }) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion(qx, qy, qz, qw), ONE);

/** A shop with both of them in it, somebody before a carton on the floor. */
async function openBoth() {
  let goods = null;
  const clock = { now: 0 };
  const eye = new PerspectiveCamera();
  const hands = await openHands({
    isPlain: true,
    others: [{
      id: 'goods',
      event: (ctx, event) => goods?.tell(ctx.sim, event, clock.now, ctx.player.carry.isLanding),
      frame(ctx, dt) {
        clock.now += dt;
        goods?.follow(ctx.sim, clock.now);
      },
    }],
  });
  const { lab } = hands;
  ({ goods } = openGoods(lab.app.ctx.sim, { eye }));
  Object.assign(hands.view, { goods: goods.offer });
  lab.app.ctx.view = hands.view;
  lab.run(0.2);
  const carton = Object.values(lab.state.shop.cartons).find(({ at: { where }, open }) => where === 'floor' && open);
  lab.place(carton.at.x, carton.at.z + 0.85, { x: carton.at.x, y: 0.2, z: carton.at.z });
  lab.run(0.2);

  /** Where the picture has the carton. */
  function placeOfCarton() {
    const { places, lean } = insideOf(carton);
    const [unit, { x, y, z }] = [createPose(), places[0]];
    goods.cartons.placeOf(carton.id, 0, unit);
    return matrixOf(unit).multiply(matrixOf(standAt(createPose(), x, y, z, 0, lean)).invert());
  }
  /** A wrist as the carton sees it. */
  const wristOn = (side) => new Vector3().setFromMatrixPosition(hands.hands.placeOf(side, 'wrist', new Matrix4())).applyMatrix4(placeOfCarton().invert());
  return { ...hands, carton, goods, wristOn, placeOfCarton };
}

describe.each([60, 30, 20])('At %i pictures a second', (fps) => {
  /** Pictures for so long: how far the hands are from where they were on the carton in `rest`, and how far that has moved. */
  function watch({ lab, wristOn, placeOfCarton }, seconds, { rest, each } = {}) {
    let last = new Vector3().setFromMatrixPosition(placeOfCarton());
    return Array.from({ length: Math.floor(seconds * fps + 1e-6) }, (_, i) => {
      each?.();
      lab.frame(1 / fps);
      const at = new Vector3().setFromMatrixPosition(placeOfCarton());
      const moved = at.distanceTo(last);
      last = at;
      const slip = rest ? Math.max(...['right', 'left'].map((side) => wristOn(side).distanceTo(rest[side]))) : 0;
      return { time: (i + 1) / fps, slip, moved };
    });
  }

  /** The carton in the hands, everything at rest. */
  async function openHolding() {
    const both = await openBoth();
    const { lab, carton, wristOn } = both;
    const { x, z, heading } = carton.at;
    const take = () => expect(lab.app.ctx.do({ type: 'carton.take', carton: carton.id }).ok).toBe(true);
    const put = (to = { x, z, heading }) => expect(lab.app.ctx.do({ type: 'carton.put', ...to }).ok).toBe(true);
    take();
    watch(both, 1);
    return { ...both, take, put, rest: { right: wristOn('right'), left: wristOn('left') } };
  }
  const slipOf = (pictures) => Math.max(...pictures.map(({ slip }) => slip));

  it.each([['stands', 0], ['walks and turns', 6]])('hands stay where they have a carton, from the floor and down to it again, of somebody who %s', async (_, turns) => {
    const both = await openHolding();
    const { lab, rest, take, put } = both;
    if (turns) lab.down('KeyD');
    const each = () => lab.move((turns * 60) / fps, 0);
    for (let round = 0; round < 2; round++) {
      put(turns ? { x: both.eye.position.x, z: both.eye.position.z - 0.9, heading: 0.1 } : undefined);
      expect(slipOf(watch(both, PUT, { rest, each }))).toBeLessThan(0.005);
      // And then they let go.
      expect(slipOf(watch(both, 0.4, { rest, each: turns ? undefined : each }))).toBeGreaterThan(0.3);
      take();
      expect(slipOf(watch(both, 0.6, { rest, each }).filter(({ time }) => time >= WAITS))).toBeLessThan(0.005);
    }
  });

  it.each([0.05, 0.1])('one press after %f seconds after the other turns the carton round where it is', async (seconds) => {
    const both = await openHolding();
    const { put, take, rest } = both;
    for (let press = 0; press < 12; press++) {
      if (press % 2) take();
      else put();
      const pictures = watch(both, seconds, { rest });
      expect(slipOf(pictures)).toBeLessThan(0.005);
      // It is never quicker than the quickest way there is, all the way down or up.
      for (const { moved } of pictures) expect(moved).toBeLessThan(18 / fps);
    }
  });
});

it('The left hand lies on the outermost of the flat cartons, whatever its owner does', async () => {
  const { lab, hands } = await openHands();
  const palm = new Matrix4();
  for (const count of [1, 3, 6]) {
    lab.state.player.hands.left = { kind: 'cards', count };
    lab.run(0.6);
    lab.down('KeyW');
    for (let i = 0; i < 60; i++) {
      lab.move(i < 30 ? 8 : -8, i < 30 ? 6 : -4);
      lab.frame(1 / 60);
      const { x, y, z, heading, pitch, roll } = lab.app.ctx.player.carry.held;
      const on = new Matrix4().makeRotationFromEuler(new Euler(pitch, heading, roll, 'YXZ')).setPosition(x, y, z).invert();
      const at = new Vector3().setFromMatrixPosition(hands.placeOf('left', 'palm', palm)).applyMatrix4(on);
      expect(Math.abs(at.y - count * FLAT.d), `${count} at ${i}`).toBeLessThan(0.005);
      expect(Math.abs(at.x)).toBeLessThan(FLAT.w / 2 - 0.08);
      // The thumb goes over the upper edge.
      expect(Math.abs(at.z)).toBeLessThan(FLAT.h / 2 - 0.04);
    }
    lab.up('KeyW');
  }
});

it('The hand goes with the cardboard from under the arm into the cage', async () => {
  const { lab, hands, view, eye } = await openHands({ isPlain: true });
  const cage = Object.values(lab.state.shop.furniture).find(({ kind }) => kind === 'cardboard_cage');
  view.furniture.get = () => ({ socket: (_, into) => into.identity().setPosition(cage.x, 0.2, cage.z - 0.2) });
  lab.place(cage.x, cage.z + 1, { x: cage.x, y: 0.8, z: cage.z });
  lab.state.player.hands.left = { kind: 'cards', count: 3 };
  lab.run(0.5);
  const { x, y, z, heading, pitch, roll } = lab.app.ctx.player.carry.held;
  const arm = poseOf(new Matrix4().makeRotationFromEuler(new Euler(pitch, heading, roll, 'YXZ')).setPosition(x, y, z).elements, createPose());
  const from = within(arm, onArm(2, createPose()), createPose());
  lab.app.ctx.do({ type: 'cards.drop', piece: cage.id });
  const to = within(standAt(createPose(), cage.x, 0.2, cage.z - 0.2, 0), inCage(2, createPose()), createPose());
  const palm = new Matrix4();
  for (let t = 1 / 60; t < TOSS; t += 1 / 60) {
    lab.frame(1 / 60);
    // As the eye sees it: further away than an arm is long it is on the line of sight.
    const at = new Vector3().setFromMatrixPosition(hands.placeOf('left', 'palm', palm)).sub(eye.position);
    const card = matrixOf(tossed(from, to, t / TOSS, createPose()));
    const [origin, way, back] = [eye.position.clone().applyMatrix4(card.clone().invert()), at.transformDirection(card.clone().invert()), new Vector3()];
    back.copy(origin).addScaledVector(way, -origin.y / way.y);
    expect(Math.abs(back.x), `${t}`).toBeLessThan(FLAT.w / 2);
    expect(Math.abs(back.z), `${t}`).toBeLessThan(FLAT.h / 2);
  }
});
