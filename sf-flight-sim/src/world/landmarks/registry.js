// Landmark registry: one definition per hero object.
//
// def = {
//   id, name {tr, en}, label (English, crash messages), x, z, y? (base height; default ground),
//   height (m above its base), kind, radius (m, rough horizontal extent),
//   lod { near, mid, max }   camera distances (m) for the near / mid tiers and the far cut-off,
//   build(kit)               generator yielding between parts; returns { base, farOnly?, mid?, near?,
//                            lights?, leds?, origin [x, y, z] }  (Mesher tiers + LightSet)
//   obstacles(set, kit)      registers collision primitives (world coordinates)
//   bridgePath?              { key, get() -> { lanes, speedKmh, lanesPerDirection, laneWidth } }
//   decks?()                 drivable deck surfaces [{ path, halfW, median?, dy }] (lane checks/tests)
//   flyUnder?                { x, z, heading, maxY, … } gate under a bridge span
//   hidden?                  true -> not listed in ctx.landmarks.list (e.g. a sub-part)
// }
//
// Dimensions are published figures; positions come from refData.js (baked from Overture).

import { buildGoldenGate, goldenGateObstacles, goldenGateLanes, goldenGateSpec, goldenGateFlyUnder, goldenGateDecks } from './goldenGate.js';
import { BAY_BRIDGE_DEFS } from './bayBridge.js';
import { BRIDGE_DEFS } from './bridges.js';
import { TOWER_DEFS } from './towers.js';
import { SITE_DEFS } from './sites.js';
import { CRANE_DEFS } from './cranes.js';
import { GG_REF } from './refData.js';

const ggSpec = goldenGateSpec(GG_REF);

/** @type {object[]} */
export const LANDMARKS = [
  {
    id: 'golden-gate',
    name: { tr: 'Golden Gate Köprüsü', en: 'Golden Gate Bridge' },
    label: 'Golden Gate Bridge',
    kind: 'bridge',
    x: Math.round((ggSpec.S.x + ggSpec.N.x) / 2),
    z: Math.round((ggSpec.S.z + ggSpec.N.z) / 2),
    y: 0,
    height: 227.4,
    radius: 1500,
    lod: { near: 2200, mid: 9000, max: 90000 },
    build: (kit) => buildGoldenGate(kit, ggSpec),
    obstacles: (set, kit) => goldenGateObstacles(set, ggSpec, kit),
    bridgePath: { key: 'goldenGate', get: () => goldenGateLanes(ggSpec) },
    decks: () => goldenGateDecks(ggSpec),
    flyUnder: goldenGateFlyUnder(ggSpec),
  },
  ...BAY_BRIDGE_DEFS,
  ...BRIDGE_DEFS,
  ...TOWER_DEFS,
  ...SITE_DEFS,
  ...CRANE_DEFS,
];
