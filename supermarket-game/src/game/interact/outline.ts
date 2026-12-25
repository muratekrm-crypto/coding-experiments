/** The outline of what one points at, in the picture: the words about it stand beside that. */
import type { Ctx } from '../../app';
import type { About } from '../../ui/world/beside';
import type { Aimed } from './aim';
import { keyOf, type AimBox, type Things } from './things';

/** Metres before the eye from which on a corner can be drawn. */
const NEAR = 0.1;
const [corner, seen] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, depth: 0 }];

/** `instead` is the box of something that is not there yet: the carton where it would stand. */
export function outlineOf(ctx: Ctx, things: Things, { target, box }: Aimed, instead: AimBox | null = null): About | null {
  const { project } = ctx.ui.pins;
  const all = things.of(target.kind)?.among?.(ctx, target as never);
  const boxes = all?.boxes ?? (instead ?? box ? [(instead ?? box) as AimBox] : []);
  if (!project || boxes.length === 0) return null;
  const about: About = { key: all?.key ?? keyOf(target), left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, ...(all?.side && { side: all.side }) };
  for (const { x, y, z, halfW, halfH, halfD, heading } of boxes) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    for (let k = 0; k < 8; k++) {
      const [w, h, d] = [k & 1 ? halfW : -halfW, k & 2 ? halfH : -halfH, k & 4 ? halfD : -halfD];
      Object.assign(corner, { x: x + w * cos + d * sin, y: y + h, z: z - w * sin + d * cos });
      project(corner, seen);
      if (seen.depth < NEAR) continue;
      about.left = Math.min(about.left, seen.x);
      about.right = Math.max(about.right, seen.x);
      about.top = Math.min(about.top, seen.y);
      about.bottom = Math.max(about.bottom, seen.y);
    }
  }
  return about.left < about.right ? about : null;
}
