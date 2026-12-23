/**
 * What has to be done to an old state so that this build understands it. `migrations[n]` lifts version n to n + 1.
 *
 * When and how to write one: docs/architecture.md, 10. In short: raise STATE_VERSION in src/sim/kernel.ts, add the step
 * here, never touch a step that was published. Types change over time, so a step works on plain data and not on the
 * types of today:
 *
 *   // 1 → 2: every carton knows since when it stands there.
 *   1: ({ shop, clock }) => {
 *     for (const carton of Object.values(shop.cartons)) carton.since = clock.day;
 *   },
 */
import { STATE_VERSION } from '../sim/kernel';
import type { WorldState } from '../sim/types';
import { SaveError, type OldState } from './codec';

/** Data of a build that no longer exists: there is no type for it. */
// oxlint-disable-next-line typescript/no-explicit-any
export type Plain = Record<string, any>;

/** Changes the state in place. The version is raised for it. */
export type Migration = (state: Plain) => void;

export const migrations: Readonly<Record<number, Migration>> = {
  // 1 is what the first published build writes.
};

/** Lifts a state step by step. Fields that nobody knows stay where they are. */
export function lift(state: OldState, steps = migrations, version = STATE_VERSION): WorldState {
  if (state.version > version) throw new SaveError('newer', `The state has version ${state.version}, this build knows ${version}`);
  while (state.version < version) {
    const step = steps[state.version];
    if (!step) throw new Error(`There is no migration from version ${state.version} to ${state.version + 1}`);
    step(state);
    state.version++;
  }
  return state as unknown as WorldState;
}
