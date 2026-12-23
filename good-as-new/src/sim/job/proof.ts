/**
 * Something you put in their hand. How much it does depends on three things: whether it has to do
 * with what you claim, what there is to see on this car, and who is looking.
 */
import { byRod } from '../car/observe/ears.ts';
import { hold, live, running } from '../car/observe/trials.ts';
import { signals } from '../car/machine/index.ts';
import { slotSpec } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import { clamp } from '../num.ts';
import { TUNE } from '../people/tune.ts';
import type { Character, Proof } from '../people/types.ts';
import type { Job } from './types.ts';

/** From -1, it has backfired, to 1. */
export function strengthOf(what: Proof, who: Character, job: Job, run: CarRun): number {
  const { claim } = job;
  if (what === 'box') {
    // Whoever knows cars can tell that this never came off a Keklik.
    return who.cars >= TUNE.proof.knows ? -0.6 : clamp(0.7 * who.believes.box * (1 - 0.5 * who.cars));
  }
  if (claim === null || claim.slot === null) return 0;
  return clamp(there(what, claim.slot, job, run) * who.believes[what]);
}

/** What there really is to see, to hear or to feel. */
function there(what: Exclude<Proof, 'box'>, slot: string, job: Job, run: CarRun): number {
  switch (what) {
    case 'part': {
      // It has to be in your hand: the one that came off, or the one that lies on the cloth.
      const off = job.removed[slot] ?? (run.car.parts[slot]!.fitted ? undefined : job.before.bad[slot] ?? { bad: 0 });
      return off === undefined ? 0.05 : 0.2 + 0.8 * off.bad;
    }
    case 'rag': {
      const { region } = slotSpec(run, slot);
      const at = run.car.grime[region]!;
      return clamp(0.1 + 1.1 * Math.max(at.wet, at.oil, at.crust));
    }
    case 'strip': case 'rod': {
      const copy = running(run);
      live(copy, 1);
      const { node } = slotSpec(run, slot);
      const idle = byRod(copy, signals(copy), node);
      hold(copy, 2500, 0.6);
      const loud = Math.max(0, ...[...idle, ...byRod(copy, signals(copy), node)].map((heard) => heard.loud));
      return copy.live.running ? clamp(0.12 + 0.9 * loud) : 0.05;
    }
  }
}
