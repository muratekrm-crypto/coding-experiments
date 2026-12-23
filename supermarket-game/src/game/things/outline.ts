/** The outline around a thing that is a solid: a piece of furniture, a door, the radio. */
import type { Ctx } from '../../app';
import type { GoodsTarget } from '../../render/goods/types';
import type { Solid } from '../../render/solids/solids';
import type { Target, TargetKind, Thing } from '../interact/things';
import { partly } from '../player';

/** The same around goods, tags and cartons, which are drawn together and have no solids of their own. */
export const markGoods = (ctx: Ctx, target: GoodsTarget | null) => partly(ctx).view?.goods?.mark(target);

/** `find` gives the handle, or nothing if there is no model or no picture at all. */
export function outlineOf<K extends TargetKind>(find: (ctx: Ctx, target: Target<K>) => Solid | null | undefined): NonNullable<Thing<K>['mark']> {
  let shown: Solid | null = null;
  return (ctx, target) => {
    const next = target ? (find(ctx, target) ?? null) : null;
    if (next === shown) return;
    shown?.highlight(false);
    next?.highlight(true);
    shown = next;
  };
}
