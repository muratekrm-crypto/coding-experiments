/**
 * Everybody pays, and is watched from the seat of the player while they do: their face stays up and in the picture, no arm
 * is before it, and hands are where they have something to do.
 */
import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { describeOnce } from '../lib/once.mjs';
import { faceOf } from './faces.mjs';
import { NEEDS, openTill, pack, PRACTISED, SEVEN } from './shop.mjs';

/** Radians that a face may look past the eyes opposite, downwards: for whoever pays, and for whoever unpacks a basket. */
const DOWN = { pays: 25, unpacks: 28 };
/** Shares of a face, chin to brows, behind an arm. The smallest child, who reaches up for a counter as high as its chin, comes to 0.044. */
const COVERED = { pays: 0.02, unpacks: 0.05 };
/** Metres from the palm to where the hand goes, at the nearest. A child stands on its toes and pushes the coins the rest of the way. */
const NEAR = { pay: 0.07, sign: 0.08, receive: 0.03, child: 0.36 };
/** Two or three weeks' shopping for some, a bar of chocolate for others. */
const WAYS = { adult: ['round', 'card'], schoolchild: ['small'] };

const { meta: { people } } = pack('people');
const everybody = Object.entries(people).filter(([, { height, kind }]) => height > 1 && kind !== 'pram').flatMap(([look, { kind, height }]) => (WAYS[kind] ?? WAYS.adult).map((way) => [look, way, { kind, height }]));

/** The worst of each step, from the first thing on the belt to the way out. */
async function watch(look, way, { height }) {
  const shop = await openTill({ people: true, fps: 30 });
  const id = shop.visitor(SEVEN.slice(0, 3), { way }, 'customer', { look, height, eye: height - 0.12 });
  const steps = new Map();
  const [matrix, palm] = [new Matrix4(), new Vector3()];
  const { frame } = shop;
  let pictures = 0;
  shop.frame = (dt) => {
    frame(dt);
    const body = shop.state.bodies[id];
    if (!body || pictures++ % 2) return;
    const face = faceOf(id, shop.eye);
    if (!face) return;
    const { gesture } = body;
    const name = `${shop.stage() ?? 'paid'} ${gesture?.kind ?? ''}`.trim();
    const worst = steps.get(name) ?? { name, isPaying: shop.stage() !== 'goods', does: gesture?.kind, down: 0, covered: 0, inside: 1, hand: Infinity };
    steps.set(name, worst);
    worst.down = Math.max(worst.down, (face.down * 180) / Math.PI);
    worst.covered = Math.max(worst.covered, face.covered);
    worst.inside = Math.min(worst.inside, face.inside);
    if (gesture?.target && shop.app.ctx.view.people.socket(id, 'grip_r', matrix)) worst.hand = Math.min(worst.hand, palm.setFromMatrixPosition(matrix).distanceTo(gesture.target));
  };
  shop.serve(PRACTISED);
  shop.run(1);
  return [...steps.values()];
}

describeOnce('a face over the counter', [...NEEDS, 'src/render/people'], () => {
  it.each(everybody)('of %s, who pays %s, is not hidden by an arm and does not look into the counter', async (look, way, person) => {
    const steps = await watch(look, way, person);
    expect(steps.filter(({ isPaying }) => isPaying).length).toBeGreaterThan(3);
    for (const { name, isPaying, does, down, covered, inside, hand } of steps) {
      const what = isPaying ? 'pays' : 'unpacks';
      expect(down, name).toBeLessThan(DOWN[what]);
      expect(covered, name).toBeLessThan(COVERED[what]);
      expect(inside, name).toBeGreaterThan(0);
      if (isPaying && NEAR[does]) expect(hand, name).toBeLessThan(person.kind === 'schoolchild' ? NEAR.child : NEAR[does]);
    }
  });
});
