/** Valves and tappets: the play between them, what it sounds like, and what too little of it burns. */
import { clamp, line } from '../../num.ts';
import { mend, within } from '../patch.ts';
import { held, part } from '../run.ts';
import type { CarRun } from '../run.ts';
import type { SlotId } from '../types.ts';
import { lashOf } from './breath.ts';
import { oilFilm } from './oil.ts';
import { sound } from './system.ts';
import type { System } from './system.ts';

/** Millimetres of play that are right on a warm engine. */
const RIGHT = 0.3;

/** 0 quiet, 1 as loud as a tappet gets. */
function clatter(run: CarRun, slot: SlotId): number {
  const tappet = part(run, slot);
  if (!tappet.fitted) return 0;
  const dry = 0.35 * (1 - oilFilm(run));
  const play = tappet.adjust + dry - RIGHT;
  if (play <= 0) return 0;
  return clamp(play / 0.5) ** 0.8 * (1 - 0.85 * within(run, 'oil', 'hush')) * (1 - 0.9 * mend(run, slot, 'hush'));
}

export const valves: System = {
  name: 'valves',

  slow(run, dt) {
    const { live, car } = run;
    if (live.mean.rpm < 200) return;
    const hours = dt / 3600;
    for (const { inlet, outlet, inletValve, outletValve, spec } of run.cylinders) {
      for (const [tappet, valve, slot, hot] of [
        [inlet, inletValve, spec.inlet, false], [outlet, outletValve, spec.outlet, true],
      ] as const) {
        // A valve sheds its heat while it is shut. One that never quite shuts burns at the edge.
        const ajar = line(lashOf(run, tappet, hot), 0.03, -0.2);
        if (ajar > 0) valve.damage = clamp(valve.damage + (hot ? 0.012 : 0.003) * ajar * line(car.heat.exhaust, 200, 600) * hours);
        // A lock nut that isn't tight lets the screw creep back.
        const creeps = 1 - held(run, slot);
        if (creeps > 0.4) tappet.adjust = Math.min(1.2, tappet.adjust + 0.0015 * creeps * hours);
        tappet.adjust = Math.min(1.2, tappet.adjust + 0.00006 * hours * (live.mean.rpm / 3000));
      }
    }
  },

  show(run, out) {
    const { live, spec } = run;
    out.engine.lash = run.cylinders.flatMap(({ spec: { inlet, outlet } }) => [clatter(run, inlet), clatter(run, outlet)]);
    if (live.rpm < 60) return;
    const { node } = spec.slots[spec.engine.cover]!;
    const beat = { sync: 'cam', hz: live.rpm / 120 } as const;
    const open = part(run, spec.engine.cover).fitted ? 1 : 1.3;
    // All eight together, as a healthy engine has it: a sewing machine next door.
    sound(out, {
      ...beat, id: 'valves', kind: 'tick', at: node, phase: 0, rate: 8, hz: beat.hz * 8, loud: 0.05 * open, bright: 0.6, rough: 0.2,
    });
    run.cylinders.forEach(({ spec: one }, i) => {
      for (const [slot, shuts, k] of [[one.inlet, 1.45, 0], [one.outlet, 1.05, 1]] as const) {
        const loud = out.engine.lash[i * 2 + k]!;
        if (loud < 0.04) continue;
        sound(out, {
          ...beat, id: slot, kind: 'tick', at: node, phase: ((one.fires + shuts) % 2) / 2, rate: 1,
          loud: open * loud * (0.55 + 0.25 * line(live.rpm, 700, 3000)), bright: 0.8, rough: 0.1,
        });
      }
    });
  },
};
