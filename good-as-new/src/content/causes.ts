/**
 * Ways for a car to be broken. A cause damages parts, a little differently each time, and leaves
 * what the damage has left behind by then; or it puts something where it doesn't belong. That is all it does. It doesn't know what it sounds or
 * smells like, and nobody else knows its name: signs come from the machine running with these parts.
 */
import type { BoltId, CarState, Cause, Grime, PartState, RegionId, SlotId, ThingId, Who } from '../sim/car/types.ts';
import type { Rng } from '../sim/rng.ts';

function part(car: CarState, slot: SlotId): PartState {
  const found = car.parts[slot];
  if (found === undefined) throw new Error(`${car.model} has no ${slot}`);
  return found;
}

function slacken(car: CarState, id: BoltId, turn: number): void {
  const bolt = car.bolts[id];
  if (bolt === undefined) throw new Error(`${car.model} has no ${id}`);
  bolt.turn = Math.min(bolt.turn, turn);
}

function soil(car: CarState, region: RegionId, what: keyof Grime, much: number): void {
  const at = car.grime[region];
  if (at === undefined) throw new Error(`${car.model} has no region ${region}`);
  at[what] = Math.max(at[what], much);
}

/** A number that goes with the weather: one at so many degrees, another at so many, a straight line between and flat outside. */
function byWeather({ heat: { ambient } }: CarState, [cold, least]: readonly [number, number], [warm, most]: readonly [number, number]): number {
  return least + (most - least) * Math.min(1, Math.max(0, (ambient - cold) / (warm - cold)));
}

/** Puts something down somewhere, a hand's breadth this way or that. */
function leave(car: CarState, roll: Rng, what: ThingId, where: RegionId, whose: Who | null): void {
  const at: [number, number, number] = [roll.range(-0.04, 0.04), roll.range(-0.04, 0.04), 0];
  car.strangers.push({ what, where, whose, at, goes: [0, 0, 0], knock: 0 });
}

/** The inlet valves, from the first cylinder to the last. */
const INLETS = [2, 3, 6, 7];

export const causes: Record<string, Cause> = {
  /** Stretched and polished, and nobody has moved the alternator since it was new. What it has lost lies around it. */
  belt_slack(car, roll) {
    const belt = part(car, 'belt');
    belt.wear = roll.range(0.52, 0.535);
    belt.damage = Math.max(belt.damage, roll.range(0, 0.15));
    part(car, 'alternator').adjust = roll.range(0.96, 0.975);
    for (const region of ['belt', 'alternator']) soil(car, region, 'soot', roll.range(0.25, 0.5));
  },

  /** The grease has gone out of its front bearing, and sits in a ring around it. */
  alt_bearing(car, roll) {
    const alternator = part(car, 'alternator');
    alternator.damage = roll.range(0.55, 0.85);
    alternator.dirt = roll.range(0.5, 0.8);
  },

  /** Bearing and seal go together: one ruins the other. */
  pump_bearing(car, roll) {
    const pump = part(car, 'water_pump');
    pump.damage = roll.range(0.55, 0.8);
    pump.wear = roll.range(0.6, 0.85);
  },

  /** Green fur between clamp and pole, and a nut that was never done up. */
  clamp_dirty(car, roll) {
    const which = roll.chance(0.7) ? 'clamp_pos' : 'clamp_neg';
    const clamp = part(car, which);
    clamp.dirt = roll.range(0.92, 1);
    clamp.adjust = roll.chance(0.2) ? 0.04 : roll.range(0.2, 0.3);
    slacken(car, `${which}_nut`, roll.range(0.15, 0.3));
  },

  /**
   * One plug so full of soot that the current takes the easy way. Half the time that is all. Otherwise
   * something has made it so and goes on doing it: a choke that stays out, and then the other three
   * aren't far behind, or a guide that lets oil past the valve.
   */
  plug_fouled(car, roll) {
    const n = roll.int(4);
    const plug = part(car, `plug_${n + 1}`);
    plug.dirt = roll.range(0.88, 1);
    // Nobody comes on the first day.
    plug.baked = 1;
    plug.wear = Math.max(plug.wear, roll.range(0.2, 0.5));
    const why = roll.next();
    if (why < 0.5) return;
    if (why < 0.75) {
      part(car, 'choke_cable').dirt = roll.range(0.9, 1);
      for (let other = 1; other <= 4; other++) part(car, `plug_${other}`).dirt = Math.max(part(car, `plug_${other}`).dirt, roll.range(0.25, 0.38));
    } else part(car, `valve_${INLETS[n]!}`).wear = roll.range(0.86, 0.95);
  },

  /** A lead that was bent round a hot corner once too often. */
  lead_cracked(car, roll) {
    const lead = part(car, `lead_${1 + roll.int(4)}`);
    lead.damage = roll.range(0.72, 0.84);
    lead.wear = Math.max(lead.wear, roll.range(0.4, 0.7));
  },

  /** The oldest hose opens along its bend. */
  hose_split(car, roll) {
    const hose = part(car, roll.pick(['hose_top', 'hose_top', 'hose_bottom', 'hose_heater']));
    hose.damage = roll.range(0.32, 0.45);
    hose.wear = Math.max(hose.wear, roll.range(0.6, 0.8));
  },

  /**
   * A crack along the bend of the bottom hose, no longer than a fingernail, and it drips. Cold rubber is stiff, and
   * the same crack stands open wider in it.
   */
  hose_begun(car, roll) {
    const hose = part(car, 'hose_bottom');
    hose.damage = Math.max(hose.damage, byWeather(car, [19.5, 0.18], [25, 0.13]) + 0.0008 * roll.wobble());
    hose.wear = Math.max(hose.wear, roll.range(0.55, 0.65));
    soil(car, 'hose_bottom', 'wet', roll.range(0.4, 0.55));
    soil(car, 'hose_bottom', 'crust', roll.range(0.2, 0.3));
  },

  /** The rubber in the cap has gone. The hoses are as old as the cap, but nobody knows that yet. */
  cap_weak(car, roll) {
    const cap = part(car, 'rad_cap');
    cap.damage = roll.range(0.88, 1);
    cap.wear = Math.max(cap.wear, 0.7);
    for (const hose of ['hose_top', 'hose_bottom', 'hose_heater']) {
      part(car, hose).wear = Math.max(part(car, hose).wear, roll.range(0.5, 0.7));
    }
    const oldest = part(car, roll.pick(['hose_top', 'hose_bottom', 'hose_heater']));
    oldest.wear = roll.range(0.9, 0.95);
  },

  /** An end nut has gone and the gasket has burnt beside it. */
  manifold_leak(car, roll) {
    const front = roll.chance(0.5);
    const gasket = part(car, 'manifold_gasket');
    gasket.damage = roll.range(0.5, 0.75);
    gasket.adjust = front ? 1 : 4;
    const nut = front ? 'manifold_nut_1' : 'manifold_nut_6';
    slacken(car, nut, 0);
    if (roll.chance(0.5)) car.bolts[nut]!.missing = true;
    soil(car, 'manifold', 'soot', roll.range(0.3, 0.6));
  },

  /** Burnt faces, and a gap that has closed as the heel wore down. All four plugs have the same soot from it. */
  points_worn(car, roll) {
    const points = part(car, 'points');
    points.wear = roll.range(0.74, 0.84);
    points.adjust = roll.range(0.245, 0.275);
    const soot = roll.range(0.38, 0.42);
    for (let n = 1; n <= 4; n++) part(car, `plug_${n}`).dirt = soot + roll.range(0, 0.02);
  },

  /** The rubber has gone hard and opened at the end where it bends down to the manifold. */
  vacuum_leak(car, roll) {
    const pipe = part(car, 'vac_pipe');
    pipe.damage = roll.range(0.33, 0.44);
    pipe.wear = Math.max(pipe.wear, roll.range(0.7, 0.9));
  },

  /** One of three has torn, and the others have the whole weight. */
  hanger_broken(car, roll) {
    const [gone, others] = roll.chance(0.6) ? ['hanger_2', ['hanger_1', 'hanger_3']] : ['hanger_3', ['hanger_1', 'hanger_2']];
    Object.assign(part(car, gone), { damage: 1, wear: roll.range(0.7, 0.95) });
    for (const other of others) {
      const own = part(car, other);
      Object.assign(own, { damage: Math.max(own.damage, roll.range(0.02, 0.1)), wear: Math.max(own.wear, roll.range(0.45, 0.65)) });
    }
  },

  /** Shopping that never got to the kitchen. */
  boot_roller(car, roll) {
    leave(car, roll, roll.pick(['bottle', 'melon', 'marble', 'tin_can']), 'boot', car.owner);
  },

  /** Somebody's cousins, a ball of string, and an hour in which nobody was looking. */
  tins_tied(car, roll) {
    leave(car, roll, 'tins', 'tail', 'cousins');
  },

  /** The screws of a shield or a plate have shaken loose, or the clips of a wheel trim have lost their grip. */
  loose_tin(car, roll) {
    if (roll.chance(0.25)) {
      part(car, roll.pick(['trim_fl', 'trim_fr', 'trim_rl', 'trim_rr'])).damage = roll.range(0.7, 0.85);
      return;
    }
    const [screws, count] = roll.pick([['shield_screw', 3], ['shield_screw', 3], ['plate_front_screw', 2], ['plate_rear_screw', 2]] as const);
    for (let n = 1; n <= count; n++) slacken(car, `${screws}_${n}`, roll.range(0.1, 0.3));
  },

  /** Whoever worked on it last has one tool less than before. */
  tool_left(car, roll) {
    leave(car, roll, roll.pick(['spanner', 'spanner', 'screwdriver', 'bolt']), roll.pick(['bulkhead', 'bulkhead', 'battery']), roll.pick(['cengiz', 'cengiz', null]));
  },

  /** A lock nut that let go, and a screw that turned back. */
  tappet_loose(car, roll) {
    const n = 1 + roll.int(8);
    part(car, `tappet_${n}`).adjust = roll.range(0.62, 0.85);
    slacken(car, `tappet_${n}_nut`, roll.range(0.3, 0.5));
  },
};
