/**
 * The Keklik ("Partridge") by Lodos Motor: the boxy family saloon everybody's father had. A pushrod
 * four of 1.3 litres stands lengthways in front, the rear wheels drive. One belt turns alternator,
 * water pump and fan.
 */
import type { CarSpec, CylinderSpec } from '../../../sim/car/types.ts';
import { bolts } from './bolts.ts';
import { links, nodes, regions } from './metal.ts';
import { slots } from './slots.ts';

/** Cylinder 1 is at the belt end. Outlet valves are 1, 4, 5 and 8, so two and two sit side by side. */
const cylinder = (n: number, fires: number, inlet: number, outlet: number, nuts: string[]): CylinderSpec => ({
  fires,
  plug: `plug_${n}`,
  lead: `lead_${n}`,
  inlet: `tappet_${inlet}`,
  outlet: `tappet_${outlet}`,
  inletValve: `valve_${inlet}`,
  outletValve: `valve_${outlet}`,
  nuts,
});

export const keklik: CarSpec = {
  id: 'keklik',
  name: 'Keklik',
  slots,
  bolts,
  nodes,
  links,
  regions,
  fluids: {
    coolant: { filler: 'rad_cap', litres: 5.5 },
    oil: { filler: 'oil_cap', litres: 4 },
    fuel: { filler: 'tank', litres: 38 },
    brake: { filler: 'brake_master', litres: 0.5 },
  },
  engine: {
    // Firing order 1-3-4-2.
    cylinders: [
      cylinder(1, 0, 2, 1, ['manifold_nut_1', 'manifold_nut_2']),
      cylinder(2, 1.5, 3, 4, ['manifold_nut_2', 'manifold_nut_3']),
      cylinder(3, 0.5, 6, 5, ['manifold_nut_4', 'manifold_nut_5']),
      cylinder(4, 1, 7, 8, ['manifold_nut_5', 'manifold_nut_6']),
    ],
    block: 'block',
    head: 'head',
    headGasket: 'head_gasket',
    cover: 'rocker_cover',
    sump: 'sump',
    oilPump: { relief: 4.2, perThousand: 1.7 },
    litres: 1.3,
    throat: 110,
    work: 430,
    squeeze: 105,
    inertia: 0.14,
    drag: { rub: 9.5, speed: 2.4, thick: 7 },
    idle: 0.0178,
    sparkPath: ['coil', 'coil_lead', 'points', 'dist_body', 'rotor', 'dist_cap'],
    fuelPath: ['tank', 'fuel_pump', 'fuel_hose', 'fuel_filter'],
    carb: 'carb',
    choke: 'choke_cable',
    throttle: 'throttle_cable',
    filter: 'air_filter',
    intake: 'intake',
    vacuum: 'vac_pipe',
    leaksInto: 4,
    points: 'points',
    timing: 'dist_body',
  },
  belt: {
    slot: 'belt',
    arm: 'alternator',
    radius: 0.065,
    right: 300,
    drives: [
      { slot: 'alternator', ratio: 1.9, inertia: 0.0025, bears: 860 },
      { slot: 'water_pump', ratio: 1.14, inertia: 0.012, bears: 560 },
    ],
  },
  cooling: {
    cap: 'rad_cap',
    opens: 0.9,
    radiator: 'radiator',
    hoses: ['hose_top', 'hose_bottom', 'hose_heater'],
    thermostat: 'thermostat',
    housing: 'thermostat_housing',
    pump: 'water_pump',
    fan: { slot: 'fan', drive: 'belt' },
    core: { still: 38, wind: 260 },
  },
  electric: {
    battery: 'battery',
    holds: 45,
    clamps: ['clamp_pos', 'clamp_neg'],
    strap: 'earth_strap',
    starter: 'starter',
    alternator: 'alternator',
    gives: 35,
    takes: { ignition: 4, lights: 11, magnet: 12 },
  },
  exhaust: {
    manifold: 'manifold', gasket: 'manifold_gasket', silencer: 'silencer', tail: 'tail',
    hangers: [{ slot: 'hanger_1', carries: 0.25 }, { slot: 'hanger_2', carries: 0.4 }, { slot: 'hanger_3', carries: 0.35 }],
    mass: 14, room: { up: 0.0135, along: 0.032 }, meets: 'floor',
  },
  road: {
    mass: 960,
    gears: [15.4, 9.3, 6.1, 4.1],
    wheel: 0.28,
    drag: 0.8,
    clutch: 'clutch',
    carries: 160,
    // Soft springs, thin tyres, and a live axle that is heavier than what stands in front.
    ride: {
      front: { mass: 75, spring: 27_000, damper: 1800 },
      rear: { mass: 110, spring: 29_000, damper: 1800 },
      tyres: 340_000,
      base: 2.42, high: 0.53,
      leans: 25_000, sways: 1450, arm: 0.42, inertia: 320,
      circle: 4.6,
    },
  },
  tins: [
    { slot: 'heat_shield', by: 'engine', beats: 2, rings: 68, holds: 40 },
    { slot: 'plate_front', by: 'engine', beats: 2, rings: 84, holds: 40 },
    { slot: 'plate_rear', by: 'engine', beats: 2, rings: 56, holds: 36 },
    // Four clips ring it at every turn of the wheel.
    ...['fl', 'fr', 'rl', 'rr'].map((corner) => ({ slot: `trim_${corner}`, by: 'wheel', beats: 4, rings: 26, holds: 20 }) as const),
  ],
};
