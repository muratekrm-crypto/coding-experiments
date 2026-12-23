/** From a line of text to a shop that this build can go on with. */
import { loadSim } from '../sim/kernel';
import type { WorldState } from '../sim/types';
import { decode } from './codec';
import { fit, type Returned } from './fit';
import type { Header } from './header';
import { lift } from './migrations';

export interface Revived {
  header: Header;
  state: WorldState;
  /** What no longer fits into this build, or null. */
  returned: Returned | null;
}

/** Throws a SaveError if the text is not what was written, and any other error if this build cannot live with it. */
export async function revive(text: string): Promise<Revived> {
  const { header, state: old } = await decode(text);
  const state = lift(old);
  const returned = fit(state);
  // Better here than in front of the player. A copy, because the trial leaves its traces.
  loadSim(JSON.parse(JSON.stringify(state)) as WorldState).tick();
  return { header, state, returned };
}
