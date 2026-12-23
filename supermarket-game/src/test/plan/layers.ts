/**
 * What systems can draw over the plan to show their work: routes, attention, dirt, … One line each.
 * `?plan=routes,dirt` shows those two.
 */
import type { Derived, WorldState } from '../../sim/types';
import type { Pen } from './pen';
import { moneyLayer, stockLayer } from './shop';
import { feetLayer, gridLayer, queuesLayer, routesLayer } from './walking';

export interface PlanLayer {
  /** Its name in the address. */
  id: string;
  /** Drawn over the people instead of under them. */
  over?: boolean;
  draw(pen: Pen, state: WorldState, derived: Derived): void;
}

export const layers: PlanLayer[] = [
  stockLayer,
  moneyLayer,
  gridLayer,
  queuesLayer,
  routesLayer,
  feetLayer,
];
