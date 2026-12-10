// One fixed tick of the simulation (60 Hz), and the discrete commands that
// change it between ticks. The state changes only through step() and
// applyCommand(), so a seed plus a command log always reaches the same state.

import { findItem } from '../content/catalog.ts';
import { perkIndex } from '../content/perks.ts';
import { buy, checkCredit } from './catalog.ts';
import { creditAway } from './away.ts';
import { updateChains } from './candy.ts';
import { assignBot, syncBots, updateCrew } from './crew.ts';
import { recordActivity } from './history.ts';
import { hookupInlet, updateHopper, updatePour } from './inlets.ts';
import { move, pickup, place, type PlaceKind } from './place.ts';
import { setPerk } from './perks.ts';
import { movePlayer } from './player.ts';
import { checkMilestones } from './stars.ts';
import { type InputFrame, type Sim } from './state.ts';
import { selectTool, updateAim, useTool } from './tools.ts';
import { rideTube, rideZip, travelling, updateTravel } from './travel.ts';

export { refreshDerived } from './catalog.ts';

export type Command =
  | { t: 'tool'; tool: number }
  | { t: 'buy'; item: string }
  | { t: 'place'; kind: PlaceKind; u: number; v: number }
  | { t: 'pickup'; kind: PlaceKind; index: number }
  | { t: 'move'; kind: PlaceKind; index: number; u: number; v: number }
  | { t: 'assign'; bot: number; block: number }
  | { t: 'tube'; to: number }
  | { t: 'zip' }
  /** Take a perk (on) or put it back for its stars (off), at the Pass. */
  | { t: 'perk'; id: string; on: boolean }
  /** The page was hidden or closed for `ticks` (measured by the app): the crew work on. */
  | { t: 'away'; ticks: number };

export function applyCommand(sim: Sim, cmd: Command): boolean {
  switch (cmd.t) {
    case 'tool':
      // tools are not changed on the way
      if (travelling(sim)) {
        sim.ev.push({ t: 'refused', why: 'travelling' });
        return false;
      }
      return selectTool(sim, cmd.tool);
    case 'buy': {
      const ok = buy(sim, findItem(cmd.item));
      if (ok) syncBots(sim);
      return ok;
    }
    case 'place':
      return place(sim, cmd.kind, cmd.u, cmd.v);
    case 'pickup':
      return pickup(sim, cmd.kind, cmd.index);
    case 'move':
      return move(sim, cmd.kind, cmd.index, cmd.u, cmd.v);
    case 'assign':
      return assignBot(sim, cmd.bot, cmd.block);
    case 'tube':
      return rideTube(sim, cmd.to);
    case 'zip':
      return rideZip(sim);
    case 'perk':
      return setPerk(sim, perkIndex(cmd.id), cmd.on);
    case 'away': {
      const ok = creditAway(sim, cmd.ticks);
      checkMilestones(sim);
      return ok;
    }
    default:
      return false;
  }
}

export function step(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  if (sim.ev.length > 8192) sim.ev.length = 0; // nobody is listening; do not grow without bound
  if (travelling(sim)) {
    // in a tube or on the zipline: the player does nothing, the crew work on
    sim.hooked = -1;
    sim.aim.ok = false;
    sim.aim.n = 0;
    updateTravel(sim);
  } else {
    movePlayer(sim, inp);
    sim.hooked = hookupInlet(sim);
    updateAim(sim, inp);
    useTool(sim, inp);
    updatePour(sim, inp);
    updateHopper(sim);
  }
  updateCrew(sim);
  updateChains(sim);
  checkCredit(sim);
  checkMilestones(sim);
  recordActivity(sim);
  s.p.prevButtons = inp.buttons;
  s.tick++;
}
