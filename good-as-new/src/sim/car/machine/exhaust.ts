/**
 * The hot side. A gap at a port puffs at every second mark, sooty and warm; as the iron heats up it
 * grows into the gap and the noise goes away, which has fooled more people than any other.
 */
import { clamp, line, toward } from '../../num.ts';
import { roll } from '../../rng.ts';
import { mend } from '../patch.ts';
import { grip, part, slotSpec } from '../run.ts';
import type { CarRun, Cylinder } from '../run.ts';
import { sound } from './system.ts';
import { drinks } from './breath.ts';
import type { System } from './system.ts';

/** °C between which cast iron closes most of the gaps it has. */
const STARTS = 70;
const CLOSED = 235;
/** How much of a gap that is. */
const GROWS = 0.75;

/** How wide a cylinder's port blows right now: 0 tight, 1 there is no gasket left. */
export function blows(run: CarRun, cylinder: Cylinder): number {
  const { manifold, gasket } = run.spec.exhaust;
  const own = part(run, gasket);
  if (!part(run, manifold).fitted) return 1;
  const burnt = !own.fitted ? 0.8 : own.adjust === cylinder.n ? own.damage : 0;
  let loosest = 1;
  for (const nut of cylinder.nuts) loosest = Math.min(loosest, grip(nut));
  const open = clamp(burnt * (0.6 + 0.4 * (1 - loosest)) + 0.25 * Math.max(0, 0.5 - loosest));
  const grows = GROWS * line(run.car.heat.exhaust, STARTS, CLOSED);
  return Math.max(0, open - grows) * (1 - mend(run, gasket, 'seal'));
}

/** Holes further back, where all four breathe out together. */
function holes(run: CarRun): number {
  const { silencer, manifold } = run.spec.exhaust;
  let open = 0;
  for (const slot of [silencer, manifold]) {
    const own = part(run, slot);
    open = Math.max(open, own.fitted ? own.damage * (1 - mend(run, slot, 'seal')) : 1);
  }
  return open;
}

/** Petrol that waits in a hot pipe goes off sooner or later. Called at every step of the live engine. */
export function goesOff(run: CarRun, dt: number): void {
  const { live, car } = run;
  live.pop = toward(live.pop, 0, dt, 0.12);
  live.unburnt = toward(live.unburnt, 0, dt, 0.8);
  const ready = line(live.unburnt, 500, 2500) * line(car.heat.exhaust, 180, 420);
  if (ready <= 0 || roll(live, 'dice') > ready * 3 * dt) return;
  live.pop = clamp(live.unburnt / 2500);
  live.unburnt = 0;
}

export const exhaust: System = {
  name: 'exhaust',

  slow(run, dt) {
    const { car, live, spec } = run;
    const { mean } = live;
    const gas = 0.35 * mean.fuel;
    // Petrol that didn't burn inside burns out here, once it is hot enough for that.
    const late = 0.8 * mean.raw * line(car.heat.exhaust, 170, 330);
    const goal = car.heat.ambient + (900 * gas) / (gas + 8500) + (300 * late) / (late + 12_000) + 0.25 * (car.heat.engine - car.heat.ambient);
    car.heat.exhaust = toward(car.heat.exhaust, goal, dt, mean.rpm > 100 ? 110 : 380);

    const hours = dt / 3600;
    const { gasket, silencer } = spec.exhaust;
    // A silencer is made for smoke, not for fire.
    const box = part(run, silencer);
    box.damage = clamp(box.damage + 2e-6 * late * hours);
    const { region } = slotSpec(run, gasket);
    let widest = 0;
    for (const cylinder of run.cylinders) widest = Math.max(widest, blows(run, cylinder));
    if (widest > 0 && mean.rpm > 200) {
      car.grime[region]!.soot = clamp(car.grime[region]!.soot + 15 * widest * mean.fill * hours);
      // Hot gas eats its way on. A sound joint doesn't let it start.
      part(run, gasket).damage = clamp(part(run, gasket).damage + 0.004 * widest * hours);
    }
  },

  show(run, out) {
    const { live, car, spec } = run;
    const { mean } = live;
    out.engine.gap = run.cylinders.map((cylinder) => blows(run, cylinder));
    out.engine.hole = holes(run);
    if (live.pop > 0.05) {
      sound(out, {
        id: 'pop', kind: 'pop', at: spec.exhaust.tail, sync: 'event', phase: 0, rate: 0, hz: 0,
        loud: live.pop, bright: 0.4, rough: 0.6,
      });
    }
    if (live.rpm < 60) return;
    const { node } = slotSpec(run, spec.exhaust.gasket);
    run.cylinders.forEach(({ n, now, spec: { fires } }, i) => {
      const gap = out.engine.gap[i]!;
      // A dead cylinder still puffs, but there is nothing behind it.
      const puff = gap * (0.3 + 1.2 * now.fill) * (0.35 + 0.65 * clamp(now.push));
      sound(out, {
        id: `blow_${n}`, kind: 'tick', at: node, sync: 'cam', phase: ((fires + 0.42) % 2) / 2, rate: 1, hz: live.rpm / 120,
        loud: 1.5 * puff, bright: 0.4, rough: 0.75,
      });
    });

    const breath = clamp(out.rpm / 900);
    const damp = line(car.heat.exhaust, 150, 60) * line(car.heat.ambient, 24, 2);
    const wetRaw = clamp((mean.raw + 0.5 * mean.drips) / 9000) * line(car.heat.exhaust, 260, 90);
    out.smoke.white = clamp(0.7 * damp + 0.7 * wetRaw) * breath;
    out.smoke.black = clamp(line(mean.mixture, 1.25, 2.1) + 0.25 * line(mean.raw, 3000, 14_000) * line(car.heat.exhaust, 150, 300)) * breath;
    // Oil past a guide is sucked in, so it comes when the throttle is shut and is gone uphill.
    const drunk = run.cylinders.reduce((most, one) => Math.max(most, drinks(one)), 0) * line(live.manifold, 0.75, 0.4);
    out.smoke.blue = Math.max(line(part(run, spec.engine.block).wear, 0.75, 1), 0.6 * drunk) * breath;
  },
};
