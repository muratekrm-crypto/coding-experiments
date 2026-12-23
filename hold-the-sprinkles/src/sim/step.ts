// One fixed tick of the simulation (60 Hz), and the discrete commands that
// change it between ticks. The state changes only through step() and
// applyCommand(), so a seed plus a command log always reaches the same state.

import { findItem } from '../content/catalog.ts';
import { perkIndex } from '../content/perks.ts';
import { checkAchievements } from './achieve.ts';
import { buy, checkCredit } from './catalog.ts';
import { creditAway } from './away.ts';
import { takeFind, updateFinds } from './finds.ts';
import { forkHeld, updateFork } from './fork.ts';
import { updateChains } from './candy.ts';
import { countAhead } from './colours.ts';
import { ringBell, rideHome, updateEndgame } from './endgame.ts';
import { updateFan } from './fan.ts';
import { assignBot, syncBots, updateCrew } from './crew.ts';
import { recordActivity, sampleProgress } from './history.ts';
import { hookupInlet, updateHopper, updatePour } from './inlets.ts';
import { updateMoments } from './moments.ts';
import { move, pickup, place, type PlaceKind } from './place.ts';
import { setPerk } from './perks.ts';
import { movePlayer } from './player.ts';
import { updateParty } from './party.ts';
import { checkMilestones } from './stars.ts';
import { swapTicket, updateTickets } from './tickets.ts';
import { BTN_USE, type InputFrame, type Sim } from './state.ts';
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
  /** Pick up find `find` (FINDS order), lying uncovered within reach. */
  | { t: 'takeFind'; find: number }
  /** Swap the ticket at `slot` on the rail for the next one in the deck (free once a minute). */
  | { t: 'swapTicket'; slot: number }
  /** The page was hidden or closed for `ticks` (measured by the app): the crew work on. */
  | { t: 'away'; ticks: number }
  /** With only the protected sprinkle left: the free tube ride back to the Pass. */
  | { t: 'home' }
  /** Ring the service bell at the Pass (on a clean donut, the ending). */
  | { t: 'bell' };

/**
 * Apply one command from the player. A command that did something is followed
 * by the same bookkeeping as a tick: the Staff Party Fund, and any achievement
 * the change has earned.
 */
export function applyCommand(sim: Sim, cmd: Command): boolean {
  const ok = command(sim, cmd);
  if (ok) {
    updateParty(sim);
    checkAchievements(sim);
  }
  return ok;
}

function command(sim: Sim, cmd: Command): boolean {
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
    case 'takeFind':
      return takeFind(sim, cmd.find);
    case 'swapTicket':
      return swapTicket(sim, cmd.slot);
    case 'away': {
      const ok = creditAway(sim, cmd.ticks);
      updateEndgame(sim);
      checkMilestones(sim);
      return ok;
    }
    case 'home':
      return rideHome(sim);
    case 'bell':
      return ringBell(sim);
    default:
      return false;
  }
}

const _hands: InputFrame = { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: 0, buttons: 0 };

/** The input with the use button let go. */
function withoutUse(inp: InputFrame): InputFrame {
  _hands.mf = inp.mf;
  _hands.ms = inp.ms;
  _hands.yaw = inp.yaw;
  _hands.aimYaw = inp.aimYaw;
  _hands.aimPitch = inp.aimPitch;
  _hands.buttons = inp.buttons & ~BTN_USE;
  return _hands;
}

export function step(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  if (sim.ev.length > 8192) sim.ev.length = 0; // nobody is listening; do not grow without bound
  if (travelling(sim)) {
    // in a tube or on the zipline: the player does nothing, the crew work on
    sim.hooked = -1;
    sim.aim.ok = false;
    sim.aim.n = 0;
    updateFork(sim, false);
    updateFan(sim, null);
    updateTravel(sim);
  } else {
    // while the fork is held the hand tools are put away; the Glazier's deck
    // works whenever it is driven (tools.ts), so it drives on with the fork out
    const fork = forkHeld(sim, inp);
    const hands = fork ? withoutUse(inp) : inp;
    movePlayer(sim, hands);
    sim.hooked = hookupInlet(sim);
    updateAim(sim, hands);
    useTool(sim, hands);
    updateFan(sim, hands);
    updatePour(sim, inp);
    updateHopper(sim);
    updateFork(sim, fork);
  }
  updateCrew(sim);
  updateChains(sim);
  updateFinds(sim);
  updateTickets(sim);
  updateMoments(sim);
  updateEndgame(sim);
  checkCredit(sim);
  checkMilestones(sim);
  updateParty(sim);
  checkAchievements(sim);
  recordActivity(sim);
  countAhead(sim);
  s.p.prevButtons = inp.buttons;
  s.tick++;
  sampleProgress(sim);
}
