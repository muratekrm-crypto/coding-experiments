// One fixed tick of the simulation (60 Hz), and the discrete commands that
// change it between ticks. The state changes only through step() and
// applyCommand(), so a seed plus a command log always reaches the same state.

import { updatePour } from './inlets.ts';
import { movePlayer } from './player.ts';
import { refreshValues } from './removal.ts';
import { type InputFrame, type Sim } from './state.ts';
import { selectTool, updateAim, useTool } from './tools.ts';

export type Command = { t: 'tool'; tool: number };

export function applyCommand(sim: Sim, cmd: Command): boolean {
  switch (cmd.t) {
    case 'tool':
      return selectTool(sim, cmd.tool);
    default:
      return false;
  }
}

/** Bring the derived records up to date after a load or a purchase. */
export function refreshDerived(sim: Sim): void {
  refreshValues(sim);
}

export function step(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  if (sim.ev.length > 8192) sim.ev.length = 0; // nobody is listening; do not grow without bound
  movePlayer(sim, inp);
  updateAim(sim, inp);
  useTool(sim, inp);
  updatePour(sim, inp);
  s.p.prevButtons = inp.buttons;
  s.tick++;
}
