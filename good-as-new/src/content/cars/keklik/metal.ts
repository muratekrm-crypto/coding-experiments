/**
 * How sound and drips travel through a Keklik. Nose to -Z, left is the driver's side at -X.
 *
 * Left of the engine: carburettor, distributor, plugs, fuel pump. Right: exhaust. In front: belt,
 * pump with fan, alternator on the left.
 */
import type { CarSpec } from '../../../sim/car/types.ts';

/** `air`: how much of the sound in it leaves for your ears. `zone`: as near as your ears alone can place it. */
export const nodes: CarSpec['nodes'] = {
  rocker: { name: 'rocker cover', zone: 'the top of the engine', at: [0, 0.8, -1.15], air: 0.9 },
  head: { name: 'cylinder head', zone: 'the top of the engine', at: [0, 0.7, -1.15], air: 0.35 },
  block: { name: 'engine block', zone: 'the engine block', at: [0, 0.52, -1.15], air: 0.35 },
  sump: { name: 'sump', zone: 'under the engine', at: [0, 0.28, -1.1], air: 0.7 },
  front: { name: 'timing cover', zone: 'the front of the engine', at: [0, 0.48, -1.42], air: 0.55 },
  belt: { name: 'belt', zone: 'the front of the engine', at: [-0.08, 0.55, -1.5], air: 1 },
  pump: { name: 'water pump', zone: 'the front of the engine', at: [0, 0.64, -1.47], air: 0.6 },
  alternator: { name: 'alternator', zone: 'the front of the engine', at: [-0.24, 0.6, -1.4], air: 0.7 },
  dist: { name: 'distributor', zone: 'the left side of the engine', at: [-0.2, 0.62, -1.2], air: 0.6 },
  plugs: { name: 'plugs', zone: 'the left side of the engine', at: [-0.14, 0.66, -1.15], air: 0.8 },
  carb: { name: 'carburettor', zone: 'the left side of the engine', at: [-0.24, 0.84, -1.1], air: 0.6 },
  manifold: { name: 'exhaust manifold', zone: 'the right side of the engine', at: [0.18, 0.68, -1.12], air: 0.95 },
  starter: { name: 'starter motor', zone: 'low down at the back of the engine', at: [0.2, 0.4, -0.85], air: 0.7 },
  gearbox: { name: 'gearbox', zone: 'under the floor', at: [0, 0.4, -0.55], air: 0.45 },
  radiator: { name: 'radiator', zone: 'the radiator', at: [0, 0.6, -1.72], air: 0.8 },
  hoses: { name: 'top hose', zone: 'the front of the engine', at: [0.05, 0.78, -1.56], air: 0.9 },
  battery: { name: 'battery tray', zone: 'the battery', at: [0.42, 0.7, -0.92], air: 0.7 },
  bulkhead: { name: 'bulkhead', zone: 'the bulkhead', at: [0, 0.8, -0.72], air: 0.5 },
  floor: { name: 'floor', zone: 'under the floor', at: [0, 0.3, 0.3], air: 0.5 },
  pipe: { name: 'exhaust pipe', zone: 'under the floor', at: [0.25, 0.22, 0.4], air: 0.6 },
  tail: { name: 'silencer', zone: 'the exhaust at the back', at: [0.35, 0.24, 1.6], air: 0.9 },
  diff: { name: 'rear axle', zone: 'the rear axle', at: [0, 0.3, 1.2], air: 0.45 },
  hub_fl: { name: 'front left wheel', zone: 'the front left wheel', at: [-0.68, 0.3, -1.2], air: 0.6 },
  hub_fr: { name: 'front right wheel', zone: 'the front right wheel', at: [0.68, 0.3, -1.2], air: 0.6 },
  hub_rl: { name: 'rear left wheel', zone: 'the rear left wheel', at: [-0.68, 0.3, 1.2], air: 0.6 },
  hub_rr: { name: 'rear right wheel', zone: 'the rear right wheel', at: [0.68, 0.3, 1.2], air: 0.6 },
  boot: { name: 'boot', zone: 'the boot', at: [0, 0.6, 1.6], air: 0.6 },
};

/** Direct neighbours. How much gets from anywhere to anywhere else is worked out from these. */
export const links: CarSpec['links'] = [
  ['rocker', 'head', 0.75],
  ['head', 'block', 0.7],
  ['block', 'sump', 0.72],
  ['block', 'front', 0.75],
  ['front', 'pump', 0.72],
  // One cast bracket carries both, which has sold many an alternator that was perfectly all right.
  ['pump', 'alternator', 0.55],
  ['front', 'alternator', 0.6],
  // Rubber hands on little, but a squeal gets into everything it runs over.
  ['belt', 'front', 0.2],
  ['belt', 'pump', 0.25],
  ['belt', 'alternator', 0.25],
  ['block', 'dist', 0.6],
  ['head', 'plugs', 0.8],
  ['head', 'carb', 0.45],
  ['head', 'manifold', 0.55],
  ['block', 'starter', 0.6],
  ['starter', 'gearbox', 0.6],
  ['block', 'gearbox', 0.65],
  ['pump', 'hoses', 0.15],
  ['radiator', 'hoses', 0.25],
  ['radiator', 'bulkhead', 0.15],
  ['battery', 'bulkhead', 0.4],
  ['block', 'floor', 0.16],
  ['gearbox', 'floor', 0.25],
  ['bulkhead', 'floor', 0.5],
  ['manifold', 'pipe', 0.45],
  ['pipe', 'tail', 0.6],
  ['pipe', 'floor', 0.2],
  ['tail', 'floor', 0.2],
  ['gearbox', 'diff', 0.35],
  ['diff', 'hub_rl', 0.6],
  ['diff', 'hub_rr', 0.6],
  ['diff', 'floor', 0.2],
  ['hub_fl', 'floor', 0.35],
  ['hub_fr', 'floor', 0.35],
  ['hub_rl', 'floor', 0.3],
  ['hub_rr', 'floor', 0.3],
  ['boot', 'floor', 0.5],
];

/**
 * The wind of the fan carries drips backwards, so the lowest wet spot is never where it starts. What
 * has been left lying under the bonnet goes the other way: whoever brakes sends it to the belt.
 */
export const regions: CarSpec['regions'] = {
  filler: { where: 'round the radiator filler', below: 'radiator' },
  radiator: { where: 'on the radiator', below: null },
  hose_top: { where: 'at the front of the engine, high up', below: 'pump' },
  pump: { where: 'round the water pump', below: 'block' },
  hose_bottom: { where: 'along the bottom hose', below: null },
  belt: {
    where: 'behind the belt', below: null,
    shelf: { node: 'front', wide: 0.3, long: 0.1, shakes: 1.5, soft: 0, turns: 'fan' },
  },
  alternator: { where: 'on the alternator', below: null },
  rocker: { where: 'on the rocker cover', below: 'block' },
  plugs: { where: 'between the leads and plugs', below: 'left' },
  carb: { where: 'round the carburettor', below: 'left' },
  left: {
    where: 'down the left side of the engine', below: 'sump',
    shelf: { node: 'block', wide: 0.12, long: 0.5, shakes: 1.5, soft: 0.1, edge: { to: 'belt', over: 1.1 }, nook: true },
  },
  manifold: { where: 'on the exhaust side of the engine', below: 'sump' },
  block: { where: 'down the engine block', below: 'sump' },
  sump: { where: 'under the sump', below: null },
  battery: {
    where: 'round the battery', below: null,
    shelf: { node: 'battery', wide: 0.1, long: 0.24, shakes: 1.9, soft: 0, edge: { to: 'belt', over: 1.4 } },
  },
  bulkhead: {
    where: 'on the bulkhead', below: 'gearbox',
    shelf: { node: 'bulkhead', wide: 0.9, long: 0.16, shakes: 1.8, soft: 0, edge: { to: 'left', over: 1.5 } },
  },
  gearbox: { where: 'under the gearbox', below: null },
  pipe: { where: 'on the exhaust pipe', below: null },
  tail: { where: 'on the silencer', below: null },
  prop: { where: 'in the propshaft tunnel', below: null },
  rear: { where: 'on the rear axle', below: null },
  tank: { where: 'on the fuel tank', below: null },
  hub_fl: { where: 'inside the front left wheel', below: null },
  hub_fr: { where: 'inside the front right wheel', below: null },
  hub_rl: { where: 'inside the rear left wheel', below: null },
  hub_rr: { where: 'inside the rear right wheel', below: null },
  cabin: { where: 'in the cabin', below: null, shelf: { node: 'floor', wide: 1.1, long: 0.6, shakes: 1, soft: 0.9, nook: true } },
  boot: { where: 'in the boot', below: null, shelf: { node: 'boot', wide: 1.1, long: 0.7, shakes: 1, soft: 0.5 } },
  body: { where: 'on the bodywork', below: null },
};
