// Time away (docs/SPEC.md, "Pacing" and "Time away"). While the page is hidden
// or closed the crew keep working and the player's own tools stop. The app
// measures the absence on the wall clock and sends it as one command, so a
// replay of the command log reaches the same state on every machine.
//
// Here the absence is credited a second of crew time at a step (crew work is a
// rate, so the step changes only rounding), for at most awayMinutes, and it
// stops early once a second passes in which no crew took anything and none has
// work left in reach: an absence is never charged to the shift clock for time
// in which nothing happened. Every second credited moves the shift clock on,
// so stepping away is never a faster way to finish than staying.

import { checkCredit } from './catalog.ts';
import { crewHasWork, crewWork } from './crew.ts';
import { updateEndgame } from './endgame.ts';
import { passTicks } from './history.ts';
import { DT, SRC_ANTS, SRC_BOTS, SRC_FLIES_PARKED, SRC_POSTS, type AwayEnd, type Sim, type SimEvent } from './state.ts';

/** Ticks of crew time in one step of an absence (a second). */
export const AWAY_STEP = 60;

/** The most crew time one absence is credited with, in ticks. */
export function awayCapTicks(sim: Sim): number {
  return Math.max(0, Math.round(sim.d.awayMinutes * 3600));
}

/** Crew sources, in the order the receipt lists them: the swarm parked on its flag is crew and works on too. */
export const CREW_SRC = [SRC_ANTS, SRC_BOTS, SRC_POSTS, SRC_FLIES_PARKED] as const;

/** What happened meanwhile that is told on its own, beside the receipt: the player would have been told of it at once. */
const NEWS: ReadonlySet<SimEvent['t']> = new Set(['zoneDone', 'cert', 'findMarked', 'lastCall', 'lastOne'] as const);

/**
 * Credit an absence of `ticks` (measured by the app, 60 to the second): the
 * crew work on for that long, at most awayCapTicks, and stop early when they
 * run out of work. Pushes one 'away' event with the receipt; zones finished,
 * certificates issued on credit, finds marked and Last Call begun meanwhile are
 * reported as usual, the rest of the chatter (tiles, bot assignments) is folded
 * into the receipt.
 */
export function creditAway(sim: Sim, ticks: number): boolean {
  const s = sim.s;
  if (!Number.isSafeInteger(ticks) || ticks <= 0) {
    sim.ev.push({ t: 'refused', why: 'unknown' });
    return false;
  }
  const want = Math.min(ticks, awayCapTicks(sim));
  const removed0 = CREW_SRC.map((src) => s.removedBy[src]);
  const value0 = CREW_SRC.map((src) => s.valueBy[src]);
  const debt0 = s.debt;
  const tiles0 = s.tilesDone;
  const keep = sim.ev.length;
  const kept: SimEvent[] = [];
  let done = 0;
  let end: AwayEnd = want < ticks ? 'cap' : 'back';
  while (done < want) {
    const c = Math.min(want - done, AWAY_STEP - (s.tick % AWAY_STEP));
    const n = crewWork(sim, c * DT, true);
    checkCredit(sim);
    // Last Call begins on the step it comes due, as in play: from then on the crew find their own ground
    updateEndgame(sim);
    for (let i = keep; i < sim.ev.length; i++) {
      const e = sim.ev[i];
      if (NEWS.has(e.t)) kept.push(e);
    }
    sim.ev.length = keep;
    if (n === 0 && !crewHasWork(sim)) {
      end = 'idle';
      break;
    }
    passTicks(sim, c);
    done += c;
  }
  s.awayTicks += done;
  const zones: number[] = [];
  const credit: number[] = [];
  // a certificate issued on credit meanwhile is debt taken on and paid off within the same absence
  let borrowed = 0;
  for (const e of kept) {
    if (e.t === 'zoneDone') zones.push(e.zone);
    else if (e.t === 'cert' && e.credit) {
      credit.push(e.zone);
      borrowed += e.mc;
    }
    sim.ev.push(e);
  }
  sim.ev.push({
    t: 'away',
    asked: ticks,
    ticks: done,
    end,
    removed: CREW_SRC.map((src, k) => s.removedBy[src] - removed0[k]),
    mc: CREW_SRC.map((src, k) => s.valueBy[src] - value0[k]),
    repaid: debt0 + borrowed - s.debt,
    tiles: s.tilesDone - tiles0,
    zones,
    credit,
  });
  return done > 0;
}
