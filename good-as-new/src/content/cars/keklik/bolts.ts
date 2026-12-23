/** Everything that holds a Keklik together. The models use the same names (`bolt:<id>`). */
import type { BoltSpec } from '../../../sim/car/types.ts';

type Head = BoltSpec['head'];

const one = (id: string, holds: string | string[], head: Head, size: number, nm: number): Record<string, BoltSpec> => {
  const all = typeof holds === 'string' ? [holds] : holds;
  return { [id]: { slot: all[0]!, holds: all, head, size, nm } };
};

/** `count` of them, numbered from 1. */
const many = (count: number, id: string, holds: string | string[], head: Head, size: number, nm: number) =>
  Object.assign({}, ...Array.from({ length: count }, (_, i) => one(`${id}_${i + 1}`, holds, head, size, nm))) as
  Record<string, BoltSpec>;

const bay: Record<string, BoltSpec> = {
  ...many(2, 'battery_strap', 'battery', 'nut', 10, 8),
  ...one('clamp_pos_nut', 'clamp_pos', 'nut', 10, 8),
  ...one('clamp_neg_nut', 'clamp_neg', 'nut', 10, 8),
  ...one('earth_engine', 'earth_strap', 'bolt', 13, 22),
  ...one('earth_body', 'earth_strap', 'bolt', 13, 22),
  // The arm is slotted: with these two loose the alternator swings, and the belt goes slack or tight.
  ...one('alt_pivot', 'alternator', 'bolt', 17, 45),
  ...one('alt_arm', 'alternator', 'nut', 13, 22),
  ...many(3, 'starter_bolt', 'starter', 'bolt', 17, 45),
  ...many(2, 'fuse_box_screw', 'fuse_box', 'screw', 0, 2),
  ...one('horn_bolt', 'horn', 'bolt', 13, 15),

  ...many(2, 'coil_nut', 'coil', 'nut', 10, 8),
  ...one('dist_clamp', 'dist_body', 'bolt', 13, 18),
  ...many(2, 'dist_clip', 'dist_cap', 'clip', 0, 1),
  ...one('points_screw', 'points', 'screw', 0, 3),
  ...one('plug_1_thread', 'plug_1', 'self', 21, 25),
  ...one('plug_2_thread', 'plug_2', 'self', 21, 25),
  ...one('plug_3_thread', 'plug_3', 'self', 21, 25),
  ...one('plug_4_thread', 'plug_4', 'self', 21, 25),

  ...one('air_lid_wing', 'air_lid', 'hand', 0, 3),
  ...many(3, 'air_box_nut', 'air_box', 'nut', 10, 8),
  ...many(2, 'carb_nut', 'carb', 'nut', 13, 20),
  ...many(2, 'fuel_pump_nut', 'fuel_pump', 'nut', 13, 20),
  ...many(2, 'fuel_clip', 'fuel_hose', 'clip', 7, 2),
  ...many(4, 'intake_nut', 'intake', 'nut', 13, 22),

  ...one('oil_cap_thread', 'oil_cap', 'hand', 0, 3),
  ...many(4, 'cover_nut', ['rocker_cover', 'rocker_gasket'], 'nut', 10, 6),
  ...Object.assign({}, ...Array.from({ length: 8 }, (_, i) =>
    one(`tappet_${i + 1}_nut`, `tappet_${i + 1}`, 'nut', 13, 20))) as Record<string, BoltSpec>,
  ...many(10, 'head_bolt', ['head', 'head_gasket'], 'bolt', 17, 75),
  ...one('oil_filter_thread', 'oil_filter', 'self', 0, 15),
  ...many(12, 'sump_bolt', 'sump', 'bolt', 10, 10),
  ...one('drain_plug_thread', 'drain_plug', 'self', 19, 40),
  ...many(2, 'mount_l_bolt', 'mount_l', 'bolt', 17, 50),
  ...many(2, 'mount_r_bolt', 'mount_r', 'bolt', 17, 50),

  ...many(3, 'shield_screw', 'heat_shield', 'bolt', 10, 8),
  // Counted from the front, like the cylinders. 1 and 6 sit at the ends, where they work loose first.
  ...many(6, 'manifold_nut', ['manifold', 'manifold_gasket'], 'nut', 13, 25),
  ...many(3, 'downpipe_nut', 'downpipe', 'nut', 15, 35),

  ...one('rad_cap_thread', 'rad_cap', 'hand', 0, 3),
  ...many(4, 'radiator_bolt', 'radiator', 'bolt', 10, 10),
  ...many(2, 'hose_top_clip', 'hose_top', 'clip', 7, 3),
  ...many(2, 'hose_bottom_clip', 'hose_bottom', 'clip', 7, 3),
  ...many(2, 'hose_heater_clip', 'hose_heater', 'clip', 7, 3),
  ...many(2, 'housing_bolt', ['thermostat_housing', 'thermostat'], 'bolt', 13, 20),
  ...many(4, 'pump_bolt', 'water_pump', 'bolt', 13, 22),
  ...many(4, 'fan_bolt', 'fan', 'bolt', 10, 10),

  ...many(2, 'brake_master_nut', 'brake_master', 'nut', 13, 22),
  ...one('washer_screw', 'washer_bottle', 'screw', 0, 2),
};

const under: Record<string, BoltSpec> = {
  ...many(6, 'clutch_bolt', 'clutch', 'bolt', 13, 25),
  ...many(6, 'gearbox_bolt', 'gearbox', 'bolt', 17, 55),
  ...many(4, 'prop_bolt', 'propshaft', 'bolt', 13, 35),
  ...many(2, 'uj_front_ring', 'uj_front', 'clip', 0, 1),
  ...many(2, 'uj_rear_ring', 'uj_rear', 'clip', 0, 1),
  ...many(6, 'diff_bolt', 'diff', 'bolt', 13, 30),
  ...one('mid_clamp', 'exhaust_mid', 'nut', 13, 25),
  ...one('silencer_clamp', 'silencer', 'nut', 13, 25),
  ...one('tail_clamp', 'tailpipe', 'nut', 13, 25),
  ...many(4, 'tank_bolt', 'tank', 'bolt', 13, 22),
};

function corner(at: 'fl' | 'fr' | 'rl' | 'rr'): Record<string, BoltSpec> {
  const front = at === 'fl' || at === 'fr';
  return {
    ...many(4, `wheel_${at}_nut`, `wheel_${at}`, 'nut', 19, 80),
    ...(front ? {
      ...many(2, `pads_${at}_pin`, `pads_${at}`, 'clip', 0, 1),
      ...many(2, `caliper_${at}_bolt`, `caliper_${at}`, 'bolt', 17, 60),
      ...many(2, `disc_${at}_screw`, `disc_${at}`, 'screw', 0, 8),
      ...many(3, `ball_joint_${at}_nut`, `ball_joint_${at}`, 'nut', 17, 50),
      ...one(`track_rod_${at}_nut`, `track_rod_${at}`, 'nut', 19, 45),
    } : {
      ...many(2, `drum_${at}_screw`, `drum_${at}`, 'screw', 0, 8),
      ...many(2, `cylinder_${at}_bolt`, `cylinder_${at}`, 'bolt', 10, 10),
      ...many(2, `spring_${at}_clamp`, `spring_${at}`, 'nut', 17, 45),
    }),
    ...many(2, `brake_hose_${at}_union`, `brake_hose_${at}`, 'nut', 11, 15),
    ...one(`hub_${at}_nut`, `bearing_${at}`, 'nut', 27, 120),
    ...many(2, `damper_${at}_bolt`, `damper_${at}`, 'bolt', 17, 50),
  };
}

const body: Record<string, BoltSpec> = {
  ...many(4, 'bonnet_bolt', 'bonnet', 'bolt', 13, 20),
  ...many(4, 'boot_lid_bolt', 'boot_lid', 'bolt', 13, 20),
  ...many(4, 'door_fl_bolt', 'door_fl', 'bolt', 13, 25),
  ...many(4, 'door_fr_bolt', 'door_fr', 'bolt', 13, 25),
  ...many(4, 'door_rl_bolt', 'door_rl', 'bolt', 13, 25),
  ...many(4, 'door_rr_bolt', 'door_rr', 'bolt', 13, 25),
  ...many(4, 'seat_driver_bolt', 'seat_driver', 'bolt', 13, 25),
  ...many(4, 'seat_passenger_bolt', 'seat_passenger', 'bolt', 13, 25),
  ...many(2, 'seat_rear_bolt', 'seat_rear', 'bolt', 13, 20),
  ...many(2, 'plate_front_screw', 'plate_front', 'screw', 0, 2),
  ...many(2, 'plate_rear_screw', 'plate_rear', 'screw', 0, 2),
  ...many(3, 'lamp_fl_screw', 'lamp_fl', 'screw', 0, 2),
  ...many(3, 'lamp_fr_screw', 'lamp_fr', 'screw', 0, 2),
  ...many(2, 'lamp_rl_screw', 'lamp_rl', 'screw', 0, 2),
  ...many(2, 'lamp_rr_screw', 'lamp_rr', 'screw', 0, 2),
  ...one('wiper_l_nut', 'wiper_l', 'nut', 10, 10),
  ...one('wiper_r_nut', 'wiper_r', 'nut', 10, 10),
  ...one('spare_wing', 'spare', 'hand', 0, 5),
  ...one('jack_wing', 'jack', 'hand', 0, 3),
};

export const bolts: Record<string, BoltSpec> = {
  ...bay, ...under, ...corner('fl'), ...corner('fr'), ...corner('rl'), ...corner('rr'), ...body,
};
