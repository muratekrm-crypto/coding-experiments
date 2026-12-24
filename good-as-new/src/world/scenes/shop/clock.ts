/** The clock over the desk shows what time it is in the game. */
import { Quaternion, Vector3 } from 'three';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

const FACE = new Vector3(0, 1, 0);

export function clock({ room: { small }, hour }: Shop): Part {
  const turning = new Quaternion();
  const hands = ([['clock-hour', 12], ['clock-minute', 1]] as const).map(([name, hours]) => {
    const node = small.find(name);
    return { node, hours, noon: node.quaternion.clone() };
  });
  let shown = NaN;
  return {
    view() {
      if (hour.shown === shown) return;
      shown = hour.shown;
      for (const { node, hours, noon } of hands) node.quaternion.copy(noon).multiply(turning.setFromAxisAngle(FACE, (-Math.PI * 2 * (shown / 60)) / hours));
    },
  };
}
