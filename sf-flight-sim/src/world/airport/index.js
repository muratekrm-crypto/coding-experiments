// SFO airport system — Agent F. Runways/taxiways/aprons with FAA-accurate procedural markings
// and lighting, control tower, windsocks, parked airliners. See docs/agents/F.md for the full
// write-up. Data: engine.data.airport (ARCHITECTURE.md §7); falls back to a no-op system if
// the data pipeline didn't produce it.

import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { dirOfHeading } from '../../core/geo.js';
import { rectPoly2D } from './util.js';
import { buildPavement } from './pavement.js';
import { buildMarkings } from './markings.js';
import { createLightBuilder, buildAirfieldLights } from './lights.js';
import { buildStructures } from './structures.js';

const DEFAULT_ELEV = 3.0;

function prepareRunways(data) {
  const out = [];
  for (const rw of data.runways || []) {
    if (!rw.ends || rw.ends.length < 2) continue;
    const [e0, e1] = rw.ends;
    const A = new THREE.Vector3(e0.x, e0.y ?? DEFAULT_ELEV, e0.z);
    const B = new THREE.Vector3(e1.x, e1.y ?? DEFAULT_ELEV, e1.z);
    const length = Math.hypot(B.x - A.x, B.z - A.z) || rw.length || 1000;
    const dir = { x: (B.x - A.x) / length, z: (B.z - A.z) / length };
    const width = rw.width || 61;
    const elev = (A.y + B.y) / 2;
    const mkEnd = (e) => {
      const d = dirOfHeading(e.heading);
      const pos = new THREE.Vector3(e.x, e.y ?? DEFAULT_ELEV, e.z);
      const disp = e.displaced || 0;
      return { ident: e.ident, pos, dir: d, displaced: disp, thresholdPos: new THREE.Vector3(pos.x + d.x * disp, pos.y, pos.z + d.z * disp) };
    };
    out.push({ name: rw.name, width, length, elev, A, B, dir, ends: [mkEnd(e0), mkEnd(e1)], poly2D: rectPoly2D(A.x, A.z, B.x, B.z, width) });
  }
  return out;
}

function prepareTaxiways(data) {
  const out = [];
  for (const tw of data.taxiways || []) {
    const pts = tw.pts || [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
      if (Math.hypot(bx - ax, bz - az) < 0.5) continue;
      out.push({ ax, az, bx, bz, y: ((ay ?? DEFAULT_ELEV) + (by ?? DEFAULT_ELEV)) / 2, width: tw.width || 23 });
    }
  }
  return out;
}

function disposeObject(root) {
  root.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) for (const m of Array.isArray(n.material) ? n.material : [n.material]) { m.map?.dispose?.(); m.dispose(); }
  });
}

function cyclicGaussian(phase, center, width) {
  let d = Math.abs(phase - center); d = Math.min(d, 1 - d);
  return Math.exp(-(d * d) / (2 * width * width));
}

export async function create(engine, { onProgress } = {}) {
  const progress = (f, l) => onProgress?.(f, l);
  const data = engine.data?.airport;
  if (!data || !data.runways || !data.runways.length) {
    console.warn('[airport] no airport data in engine.data — module inactive');
    progress(1);
    return { name: 'airport', order: ORDER.WORLD, update() {}, dispose() {} };
  }

  try {
    const runways = prepareRunways(data);
    const twSegs = prepareTaxiways(data);
    progress(0.1, 'airport geometry');

    const { asphaltMesh, apronMesh } = buildPavement(engine, runways, twSegs, data.aprons || []);
    progress(0.4, 'airport pavement');
    const { paintMesh, glyphMesh } = buildMarkings(engine, runways, twSegs);
    progress(0.6, 'airport markings');

    const lb = createLightBuilder();
    const { flashers } = buildAirfieldLights(lb, runways, twSegs);
    const structures = buildStructures(engine, data, lb, runways[0]?.elev ?? DEFAULT_ELEV);
    const lights = lb.build();
    progress(0.85, 'airport lights');

    const group = new THREE.Group(); group.name = 'airport';
    group.add(asphaltMesh);
    if (apronMesh) group.add(apronMesh);
    group.add(paintMesh);
    if (glyphMesh) group.add(glyphMesh);
    group.add(structures.group);
    group.add(lights.mesh);
    engine.scene.add(group);

    for (const rw of runways) engine.world.addSurface({ name: rw.name, type: 'runway', polygon: rw.poly2D, height: rw.elev, friction: 0.9 });
    for (const s of twSegs) engine.world.addSurface({ name: 'taxiway', type: 'taxiway', polygon: rectPoly2D(s.ax, s.az, s.bx, s.bz, s.width), height: s.y, friction: 0.85 });
    for (const ap of data.aprons || []) if (ap.poly?.length >= 3) engine.world.addSurface({ name: 'apron', type: 'apron', polygon: ap.poly, height: ap.y ?? DEFAULT_ELEV, friction: 0.85 });

    const BEACON_PERIOD = 5.0;
    function update(dt, t) {
      lights.uVisibility.value = engine.env?.weather?.visibility ?? 60000;
      const headT = (t * 1.05) % 1; // far->near sweep, ~1/s
      for (const f of flashers) {
        const d = Math.abs((1 - headT) - f.stationT);
        lights.intensity[f.idx] = lights.base[f.idx] + 50 * Math.exp(-(d * d) / (2 * 0.05 * 0.05));
      }
      if (structures.beaconWhiteIdx >= 0) {
        const ph = (t / BEACON_PERIOD) % 1;
        lights.intensity[structures.beaconWhiteIdx] = lights.base[structures.beaconWhiteIdx] + 55 * cyclicGaussian(ph, 0.0, 0.045);
        lights.intensity[structures.beaconGreenIdx] = lights.base[structures.beaconGreenIdx] + 55 * cyclicGaussian(ph, 0.5, 0.045);
      }
      lights.intAttr.needsUpdate = true;
      structures.update(dt, t);
    }

    progress(1, 'airport');
    return {
      name: 'airport',
      order: ORDER.WORLD,
      group,
      runways,
      update,
      dispose() { engine.scene.remove(group); disposeObject(group); },
    };
  } catch (err) {
    console.warn('[airport] build failed — module inactive', err);
    progress(1);
    return { name: 'airport', order: ORDER.WORLD, update() {}, dispose() {} };
  }
}
