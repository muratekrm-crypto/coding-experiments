/**
 * For somebody who is a plain `Model` with poses of its own, like Sabri on his stool: his mouths are whole
 * pieces, each on a bone that turns it out of his head or back in. A pose that is only half there would leave
 * all of them half way. So whichever is nearest to its place is the one he has, and the rest are put away.
 */
import { Quaternion } from 'three';
import type { Object3D } from 'three';
import type { Model } from '../render/model.ts';

const CLOSED = 'bone:mouth_closed';
/** Whoever speaks opens his mouth from a good quarter of a pose on: every other one has this start over the shut one, radians. */
const AHEAD = 0.8;

/** From now on, whatever the poses say: settled before every picture, whoever takes it. */
export function oneMouth(model: Model): void {
  const { nodes, poses } = model.mould.pack;
  const mouths = nodes.flatMap(({ name, rotation }, i): { bone: Object3D; here: Quaternion; away: Quaternion; ahead: number }[] => {
    const goal = name.startsWith('bone:mouth_') ? [...poses.values()].find((pose) => pose.has(i))?.get(i) : undefined;
    if (goal === undefined) return [];
    const [first, other] = [new Quaternion(...rotation), new Quaternion(...goal)];
    return [{ bone: model.find(name), here: name === CLOSED ? first : other, away: name === CLOSED ? other : first, ahead: name === CLOSED ? 0 : AHEAD }];
  });
  if (mouths.length === 0) return;
  const far = ({ bone, here, ahead }: (typeof mouths)[number]): number => bone.quaternion.angleTo(here) - ahead;
  const update = model.updateMatrixWorld.bind(model);
  model.updateMatrixWorld = (force) => {
    const now = mouths.reduce((best, one) => (far(one) < far(best) - 1e-3 ? one : best));
    for (const one of mouths) one.bone.quaternion.copy(one === now ? one.here : one.away);
    update(force);
  };
}
