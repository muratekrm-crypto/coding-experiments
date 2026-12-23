/** What our house needs from outside itself: roofs that keep the sun out. The street is made in street/. */
import type { Span } from '../../shared/grid';
import type { Shell } from './front';
import type { Paint } from './mesh';

/** Everything that keeps the sun out of the house but the walls between our rooms: roofs, and what stands above them. */
export function coverRoofs({ casters }: Shell, open: readonly { x: Span; z: Span }[], ceiling: number): void {
  const plain: Paint = { material: 'plaster' };
  casters.face({ axis: 1, sign: 1, at: ceiling + 0.05, x: [-0.5, 21.5], z: [-22, 0.5], paint: plain, holes: open.map(({ x, z }) => ({ x, z })) });
  casters.face({ axis: 1, sign: 1, at: ceiling + 0.05, x: [-8, -0.5], z: [-22, 0.5], paint: plain });
  casters.face({ axis: 2, sign: 1, at: 0.5, x: [-8, -0.5], y: [0, ceiling + 0.05], paint: plain });
}
