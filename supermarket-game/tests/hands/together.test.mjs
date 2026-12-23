/** Hands and goods in the same pictures: what is in both hands never slips out of them, however long a picture takes. */
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { WAITS } from '../../src/game/carry/carry.ts';
import { PUT } from '../../src/render/goods/pace.ts';
import { createPose, standAt } from '../../src/render/goods/pose.ts';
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
  return { ...hands, carton, goods, wristOn };
}

describe.each([60, 30, 20])('At %i pictures a second', (fps) => {
  it('hands stay where they have a carton, from the floor and down to it again', async () => {
    const { lab, carton, wristOn } = await openBoth();
    const { x, z, heading } = carton.at;
    const watch = (seconds) => Array.from({ length: Math.floor(seconds * fps + 1e-6) }, (_, i) => {
      lab.frame(1 / fps);
      return { time: (i + 1) / fps, right: wristOn('right'), left: wristOn('left') };
    });
    const { ctx } = lab.app;
    ctx.do({ type: 'carton.take', carton: carton.id });
    const taken = watch(1);
    ctx.do({ type: 'carton.put', x, z, heading });
    const down = watch(PUT);
    const rest = taken.at(-1);
    const held = [...taken.filter(({ time }) => time >= WAITS), ...down];
    expect(held.length).toBeGreaterThan(fps);
    for (const side of ['right', 'left']) expect(Math.max(...held.map((one) => one[side].distanceTo(rest[side])))).toBeLessThan(0.005);
    // And then they let go.
    expect(watch(0.5).at(-1).right.distanceTo(rest.right)).toBeGreaterThan(0.3);
  });
});
