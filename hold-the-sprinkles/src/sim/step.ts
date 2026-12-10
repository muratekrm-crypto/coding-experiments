// One fixed tick of the simulation (60 Hz), and the discrete commands that
// change it between ticks. The state changes only through step() and
// applyCommand(), so a seed plus a command log always reaches the same state.

import { findItem } from '../content/catalog.ts';
import { buy, checkCredit } from './catalog.ts';
import { updateCrew } from './crew.ts';
import { recordActivity } from './history.ts';
import { hookupInlet, updateHopper, updatePour } from './inlets.ts';
import { pickup, place, type PlaceKind } from './place.ts';
import { movePlayer } from './player.ts';
import { type InputFrame, type Sim } from './state.ts';
import { selectTool, updateAim, useTool } from './tools.ts';

export { refreshDerived } from './catalog.ts';

export type Command =
  | { t: 'tool'; tool: number }
  | { t: 'buy'; item: string }
  | { t: 'place'; kind: PlaceKind; u: number; v: number }
  | { t: 'pickup'; kind: PlaceKind; index: number };

export function applyCommand(sim: Sim, cmd: Command): boolean {
  switch (cmd.t) {
    case 'tool':
      return selectTool(sim, cmd.tool);
    case 'buy':
      return buy(sim, findItem(cmd.item));
    case 'place':
      return place(sim, cmd.kind, cmd.u, cmd.v);
    case 'pickup':
      return pickup(sim, cmd.kind, cmd.index);
    default:
      return false;
  }
}

export function step(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  if (sim.ev.length > 8192) sim.ev.length = 0; // nobody is listening; do not grow without bound
  movePlayer(sim, inp);
  sim.hooked = hookupInlet(sim);
  updateAim(sim, inp);
  useTool(sim, inp);
  updatePour(sim, inp);
  updateHopper(sim);
  updateCrew(sim);
  checkCredit(sim);
  recordActivity(sim);
  s.p.prevButtons = inp.buttons;
  s.tick++;
}
