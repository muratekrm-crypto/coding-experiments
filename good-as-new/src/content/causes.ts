/**
 * Ways for a car to be broken. A cause damages parts, a little differently each time, and leaves
 * what the damage has left behind by then. That is all it does. It doesn't know what it sounds or
 * smells like, and nobody else knows its name: signs come from the machine running with these parts.
 */
import type { BoltId, CarState, Cause, Grime, PartState, RegionId, SlotId } from '../sim/car/types.ts';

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

  /** One plug so full of soot that the current takes the easy way. */
  plug_fouled(car, roll) {
    const plug = part(car, `plug_${1 + roll.int(4)}`);
    plug.dirt = roll.range(0.88, 1);
    plug.wear = Math.max(plug.wear, roll.range(0.2, 0.5));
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

  /** A lock nut that let go, and a screw that turned back. */
  tappet_loose(car, roll) {
    const n = 1 + roll.int(8);
    part(car, `tappet_${n}`).adjust = roll.range(0.62, 0.85);
    slacken(car, `tappet_${n}_nut`, roll.range(0.3, 0.5));
  },
};
