/**
 * What systems can draw over the plan to show their work: routes, attention, dirt, … One line each.
 * `?plan=routes,dirt` shows those two.
 */
import type { Derived, WorldState } from '../../sim/types';
import type { Rect } from '../../shared/grid';
import { looksLayer, pathsLayer } from './day';
import { gazeLayer } from './looking';
import type { Pen } from './pen';
import { moneyLayer, stockLayer } from './shop';
import { feetLayer, gridLayer, queuesLayer, routesLayer } from './walking';

export interface PlanLayer {
  /** Its name in the address. */
  id: string;
  /** Drawn over the people instead of under them. */
  over?: boolean;
  draw(pen: Pen, state: WorldState, derived: Derived): void;
  /** Gives a painter that draws over every slot of the shelves seen from the front. */
  front?(state: WorldState, derived: Derived): (pen: Pen, slot: FrontSlot) => void;
  /** Lines beside the plan, below a heading, which is the first one: how to read it, and what it adds up to. */
  notes?(state: WorldState, derived: Derived): string[];
}

export interface FrontSlot {
  id: string;
  /** From its board up to the label below the next one. Heights are upwards, that is with a negative z. */
  area: Rect;
}

export const layers: PlanLayer[] = [
  stockLayer,
  moneyLayer,
  gridLayer,
  queuesLayer,
  routesLayer,
  feetLayer,
  pathsLayer,
  looksLayer,
  gazeLayer,
];
