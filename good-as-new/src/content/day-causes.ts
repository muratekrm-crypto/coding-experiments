/**
 * What is broken on the cars of the twenty days. The plan calls it by a name of its own, because only
 * files like this one know causes by theirs.
 */
import type { CauseId } from '../sim/car/types.ts';
import type { Plan } from '../sim/day/types.ts';

export const WRONG = {
  slackBelt: ['belt_slack'],
  weakCap: ['cap_weak'],
  splitHose: ['hose_split'],
  crackedLead: ['lead_cracked'],
  bootOnRoller: ['boot_roller'],
  manifold: ['manifold_leak'],
  sootyPlug: ['plug_fouled'],
  falseAir: ['vacuum_leak'],
  points: ['points_worn'],
  dampCap: ['cap_tracked'],
  driveShaft: ['cv_worn'],
  fan: ['fan_worn'],
  brakes: ['brake_leak'],
  silencer: ['silencer_hole'],
  damper: ['damper_dead'],
  joint: ['joint_worn'],
  looseNuts: ['nuts_loose'],
  dirtyClamp: ['clamp_dirty'],
  starter: ['starter_worn'],
  earth: ['earth_strap'],
  choke: ['choke_stuck'],
  clutch: ['clutch_worn'],
  brakesAndPads: ['brake_leak', 'pads_worn'],
  alternator: ['alt_dead'],
  allAtOnce: ['rocker_gasket', 'fuel_filter', 'loose_tin', 'mount_broken'],
  headGasket: ['head_gasket'],
  pieceInABag: ['pump_diaphragm', 'big_end'],
  thermostat: ['thermostat_stuck'],
  valve: ['valve_burnt'],
  looseTin: ['loose_tin'],
  oneRing: ['ring'],
  /** What everybody hears, and what nobody has asked about. */
  tinsOverHose: ['tins_tied', 'hose_begun'],
} as const satisfies Record<string, readonly CauseId[]>;

/** What strangers come with. Some of it costs nothing to put right, and that gets around. */
export const passing: readonly CauseId[] = [
  'belt_slack', 'lead_cracked', 'plug_fouled', 'clamp_dirty', 'alt_bearing', 'pump_bearing', 'cap_weak', 'hose_split', 'tappet_loose', 'manifold_leak',
  'points_worn', 'vacuum_leak', 'hanger_broken', 'boot_roller', 'loose_tin', 'tool_left',
];

/**
 * Some faults nobody can build yet. This says what to break until then, and as soon as a cause of that
 * name exists the day is as it was meant to be. The first one is as near as it gets to the price of what it stands for.
 */
export const instead: Plan['instead'] = {
  // What costs nothing to put right.
  boot_roller: ['clamp_dirty'], earth_strap: ['clamp_dirty', 'lead_cracked'],
  choke_stuck: ['plug_fouled', 'clamp_dirty'], nuts_loose: ['tappet_loose', 'clamp_dirty'], loose_tin: ['tappet_loose', 'manifold_leak'],
  // What hisses, ticks or stumbles.
  vacuum_leak: ['plug_fouled', 'manifold_leak'], silencer_hole: ['manifold_leak'], points_worn: ['plug_fouled', 'lead_cracked'],
  cap_tracked: ['lead_cracked', 'plug_fouled'], valve_burnt: ['manifold_leak', 'lead_cracked'], fuel_filter: ['plug_fouled', 'lead_cracked'],
  pump_diaphragm: ['plug_fouled', 'lead_cracked'], rocker_gasket: ['tappet_loose', 'manifold_leak'], ring: ['tappet_loose'],
  cv_worn: ['tappet_loose', 'manifold_leak'],
  // What growls and hums.
  fan_worn: ['pump_bearing', 'alt_bearing'], damper_dead: ['alt_bearing', 'belt_slack'], joint_worn: ['pump_bearing', 'alt_bearing'],
  clutch_worn: ['pump_bearing', 'alt_bearing'], alt_dead: ['alt_bearing', 'belt_slack'], mount_broken: ['belt_slack', 'alt_bearing'],
  big_end: ['tappet_loose', 'pump_bearing'], starter_worn: ['alt_bearing', 'clamp_dirty'],
  // What leaves you standing.
  brake_leak: ['hose_split', 'cap_weak'], pads_worn: ['cap_weak', 'belt_slack'], head_gasket: ['pump_bearing', 'hose_split'],
  thermostat_stuck: ['cap_weak', 'hose_split'],
};
