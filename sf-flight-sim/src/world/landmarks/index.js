// Landmarks system: hand-built procedural models of the Bay Area icons at their real positions
// (Golden Gate Bridge, Bay Bridge west + east spans, San Mateo–Hayward Bridge, Salesforce Tower,
// Transamerica Pyramid, Coit Tower, Sutro Tower, Ferry Building, Alcatraz, Palace of Fine Arts,
// Oracle Park). Geometry is merged per material per landmark; every solid part is also a collision
// primitive (ctx.world obstacle provider); aviation/deck/Bay Lights are glowing point sprites.
import * as THREE from 'three';
import { Kit, createLandmarkMaterials } from './kit.js';
import { ObstacleSet } from './obstacles.js';
import { LightPoints, updateLightUniforms } from '../city/lightPoints.js';
import { getNightFactor, updateFacadeUniforms } from '../city/material.js';
import { buildGoldenGate } from './goldenGate.js';
import { buildBayBridge } from './bayBridge.js';
import { buildSanMateo } from './sanMateo.js';
import { buildSalesforce, buildTransamerica, buildCoit, buildSutro } from './towers.js';
import { buildFerryBuilding, buildAlcatraz, buildPalaceOfFineArts, buildOraclePark } from './waterfront.js';

export { LANDMARK_EXCLUSIONS, LANDMARK_EXCLUDE_NAMES } from './exclusions.js';

/** [name, builder] — each builder receives { kit, obs, lights, ground, mats, name }. */
export const LANDMARKS = [
  ['Golden Gate Bridge', buildGoldenGate],
  ['Bay Bridge', buildBayBridge],
  ['San Mateo Bridge', buildSanMateo],
  ['Salesforce Tower', buildSalesforce],
  ['Transamerica Pyramid', buildTransamerica],
  ['Coit Tower', buildCoit],
  ['Sutro Tower', buildSutro],
  ['Ferry Building', buildFerryBuilding],
  ['Alcatraz', buildAlcatraz],
  ['Palace of Fine Arts', buildPalaceOfFineArts],
  ['Oracle Park', buildOraclePark],
];

export async function init(ctx, opts = {}) {
  const mats = createLandmarkMaterials();
  const obs = new ObstacleSet(60);
  const lights = new LightPoints();
  const terrain = ctx.world.terrain;
  const ground = (x, z) => {
    const h = terrain ? terrain.getHeight(x, z) : 0;
    return Number.isFinite(h) ? h : 0;
  };
  const root = new THREE.Group();
  root.name = 'landmarks';
  ctx.scene.add(root);
  const only = opts.only ? new Set(opts.only) : null;
  const info = [];
  const shadows = ctx.settings?.quality !== 'low';
  for (const [name, build] of LANDMARKS) {
    if (only && !only.has(name)) continue;
    const kit = new Kit();
    try {
      const t0 = performance.now();
      const res = build({ kit, obs, lights, ground, mats, name });
      const tris = kit.tris;
      const group = kit.build(mats, { name, castShadow: shadows });
      root.add(group);
      info.push({ name, meshes: group.children.length, tris: Math.round(tris), ms: Math.round(performance.now() - t0), ...(res?.info ?? {}) });
    } catch (err) {
      console.error(`[landmarks] ${name} failed`, err);
    }
  }
  obs.finalize();
  const removeObstacle = ctx.world.addObstacle({ name: 'landmarks', test: (x, y, z, r) => obs.test(x, y, z, r) });
  const points = lights.build('landmark-lights');
  root.add(points);

  const glowMats = Object.values(mats).filter((m) => m.userData.glow > 0);
  let lastNight = -1;
  return {
    update(dt, c) {
      const night = getNightFactor(c);
      updateLightUniforms(c, night);
      updateFacadeUniforms(c, night);
      if (Math.abs(night - lastNight) > 0.004) {
        lastNight = night;
        for (const m of glowMats) m.emissive.copy(m.color).multiplyScalar(m.userData.glow * night);
      }
    },
    info,
    obstacles: obs,
    lights: lights.count,
    dispose() {
      removeObstacle();
      ctx.scene.remove(root);
    },
  };
}
