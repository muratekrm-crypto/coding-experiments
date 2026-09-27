// Landmark descriptors: id, names, list info, obstacle shapes, traffic paths and a (heavy)
// build() for the visuals. Descriptors are cheap to create; build() runs progressively.
import * as THREE from 'three';
import { NAMES } from './refData.js';
import { goldenGateGeometry, goldenGateShapes, goldenGatePaths, buildGoldenGate, goldenGateInfo } from './goldenGate.js';
import {
  bayBridgeGeometry,
  bayBridgeShapes,
  bayBridgeEastShapes,
  bayBridgePaths,
  buildBayBridgeWest,
  buildBayBridgeEast,
  bayBridgeInfo,
  bayBridgeEastInfo,
} from './bayBridge.js';
import {
  sanMateoGeometry,
  sanMateoShapes,
  buildSanMateo,
  richmondGeometry,
  richmondShapes,
  buildRichmond,
  dumbartonGeometry,
  dumbartonShapes,
  buildDumbarton,
  otherBridgePaths,
  bridgeInfo,
} from './otherBridges.js';
import {
  salesforce,
  transamerica,
  coit,
  sutro,
  cityHall,
  ferryBuilding,
  palaceOfFineArts,
  oraclePark,
  chaseCenter,
  mtDavidsonCross,
  fortPoint,
  alcatraz,
} from './buildings.js';
import { cranePlacements, craneShapes, buildCranes } from './cranes.js';
import { groundAt } from './lib/frame.js';

/**
 * @typedef {object} LandmarkDescriptor
 * @property {string} id
 * @property {{tr:string,en:string}} name
 * @property {{x:number,y:number,z:number,height:number}} info
 * @property {import('./lib/collide.js').ShapeSet} [shapes]
 * @property {object} [paths]  bridgePaths entries
 * @property {(mats:object, lights:object, ctx:object)=>object} [build]
 * @property {(p:THREE.Vector3)=>number} distanceTo
 */

function descriptor(id, info, extra) {
  const c = new THREE.Vector3(info.x, info.y + info.height * 0.3, info.z);
  return { id, name: NAMES[id], info, distanceTo: (p) => p.distanceTo(c), ...extra };
}

/** @returns {LandmarkDescriptor[]} */
export function createLandmarkDescriptors(ctx) {
  const out = [];
  // each group is independent: a failure is logged and the rest still load
  const safe = (label, fn) => {
    try {
      fn();
    } catch (err) {
      console.error(`[landmarks] could not set up ${label}`, err);
    }
  };

  safe('Golden Gate Bridge', () => {
    const gg = goldenGateGeometry(ctx);
    out.push(
      descriptor('goldenGate', goldenGateInfo(gg), {
        shapes: goldenGateShapes(gg),
        paths: { goldenGate: goldenGatePaths(gg) },
        geometry: gg,
        build: (mats, lights) => buildGoldenGate(gg, mats, lights, ctx),
      }),
    );
  });

  // Bay Bridge: west crossing (+ YBI portals, Bay Lights) and east span (SAS + skyway)
  safe('Bay Bridge', () => {
    const bb = bayBridgeGeometry(ctx);
    const bbPaths = bayBridgePaths(bb);
    out.push(
      descriptor('bayBridge', bayBridgeInfo(bb), {
        shapes: bayBridgeShapes(bb),
        paths: { bayBridgeWest: bbPaths.bayBridgeWest },
        geometry: bb,
        build: (mats, lights) => buildBayBridgeWest(bb, mats, lights, ctx),
      }),
      descriptor('bayBridgeEast', bayBridgeEastInfo(bb), {
        shapes: bayBridgeEastShapes(bb),
        paths: { bayBridgeEast: bbPaths.bayBridgeEast },
        geometry: bb,
        build: (mats, lights) => buildBayBridgeEast(bb, mats, lights, ctx),
      }),
    );
  });

  // San Mateo–Hayward, Richmond–San Rafael, Dumbarton
  safe('other bridges', () => {
    const sm = sanMateoGeometry();
    const rsr = richmondGeometry();
    const dum = dumbartonGeometry();
    const op = otherBridgePaths(sm, rsr, dum);
    out.push(
      descriptor('sanMateo', bridgeInfo(sm.eb, sm.roadY, 1500), {
        shapes: sanMateoShapes(sm),
        paths: { sanMateo: op.sanMateo },
        build: (mats, lights) => buildSanMateo(sm, mats, lights, ctx),
      }),
      descriptor('richmond', bridgeInfo(rsr.path, rsr.upper, rsr.humps[0].c), {
        shapes: richmondShapes(rsr),
        paths: { richmond: op.richmond },
        build: (mats, lights) => buildRichmond(rsr, mats, lights, ctx),
      }),
      descriptor('dumbarton', bridgeInfo(dum.path, dum.roadY, dum.peak), {
        shapes: dumbartonShapes(dum),
        paths: { dumbarton: op.dumbarton },
        build: (mats, lights) => buildDumbarton(dum, mats, lights, ctx),
      }),
    );
  });

  // towers and buildings
  const simple = {
    salesforce,
    transamerica,
    coit,
    sutro,
    cityHall,
    ferryBuilding,
    palaceOfFineArts,
    oraclePark,
    chaseCenter,
    mtDavidsonCross,
    fortPoint,
    alcatraz,
  };
  for (const [id, factory] of Object.entries(simple)) {
    safe(id, () => {
      const part = factory(ctx);
      out.push(descriptor(id, part.info, { shapes: part.shapes, build: part.build }));
    });
  }

  // Port of Oakland cranes
  safe('Port of Oakland cranes', () => {
    const cranes = cranePlacements();
    for (const c of cranes) c.y = Math.max(groundAt(ctx, c.x, c.z, 3.5), 2.5);
    let cx = 0;
    let cz = 0;
    for (const c of cranes) {
      cx += c.x / cranes.length;
      cz += c.z / cranes.length;
    }
    out.push(
      descriptor(
        'oaklandCranes',
        { x: cx, y: 3.5, z: cz, height: 110 },
        { shapes: craneShapes(cranes), build: (mats, lights) => buildCranes(cranes, mats, lights), cranes },
      ),
    );
  });

  return out;
}
