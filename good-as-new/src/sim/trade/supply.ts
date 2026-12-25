/**
 * What the shop puts into somebody's hands who works on a car in it, or can't. The car asks here before
 * anything is done to it (`car/module.ts`). In a shop without a shelf, and wherever else a car is worked
 * on, everything there is lies ready.
 */
import type { Act } from '../car/module.ts';
import type { ClockState } from '../clock.ts';
import type { KindId, MaterialId, PartState } from '../car/types.ts';
import { partOf } from './things.ts';
import type { Thing, ToolId, ToolSpec, Trade, TradeContent, TradeState } from './types.ts';

export interface Shop {
  trade: Trade;
  tools: Record<ToolId, ToolSpec>;
}

/** The shop these hands work in. Null: another one, or a Sunday, or a game that has none. */
export function shopOf({ clock, trade }: ClockState & TradeState, { trade: about }: Partial<TradeContent>): Shop | null {
  return trade === undefined || about === undefined || clock.aside === true ? null : { trade, tools: about.tools };
}

/** Out of the box as well, if somebody really wants to. */
const WITHIN_REACH: readonly Thing['at'][] = ['shelf', 'cloth', 'box'];

/** Which one goes in: the one that was picked, or else the one of that grade that has lain on the shelf longest. */
function pick({ trade: { things } }: Shop, act: Extract<Act, { type: 'part.fit' }>, kind: KindId): Thing | undefined {
  if (act.thing !== undefined) return things.find((one) => one.no === act.thing && one.kind === kind && WITHIN_REACH.includes(one.at));
  return things.find(({ at, kind: is, grade }) => at === 'shelf' && is === kind && grade === (act.grade ?? 'original'));
}

/** What goes into the car, and its number. */
export function fromShelf(shop: Shop, act: Extract<Act, { type: 'part.fit' }>, kind: KindId): { part: PartState; thing: number } | null {
  const thing = pick(shop, act, kind);
  return thing === undefined ? null : { part: partOf(thing), thing: thing.no };
}

/** What an act uses up. */
function uses(act: Act): MaterialId[] {
  if (act.type === 'fluid.stir') return [act.material];
  return act.type === 'patch.put' ? [act.material, ...(act.tie === undefined ? [] : [act.tie])] : [];
}

/** What isn't there and would be needed for it, by its name. */
export function lacks({ trade, tools }: Shop, act: Act): string | null {
  const wants = uses(act);
  const empty = wants.find((one) => (trade.materials[one] ?? 0) < wants.filter((other) => other === one).length);
  if (empty !== undefined || act.type !== 'car.test') return empty ?? null;
  const opened = Object.entries(tools).filter(([, { opens }]) => opens?.includes(act.test.kind));
  return opened.length === 0 || opened.some(([id]) => trade.tools.includes(id)) ? null : opened[0]![0];
}

/** What is left of the minutes it takes, with what hangs on the wall. */
export const quicker = ({ trade, tools }: Shop, { type }: Act): number =>
  trade.tools.reduce((share, id) => share * (tools[id]?.saves?.[type] ?? 1), 1);

/** Whether a bolt says when it is right. */
export const clicks = ({ trade, tools }: Shop): boolean => trade.tools.some((id) => tools[id]?.clicks === true);
