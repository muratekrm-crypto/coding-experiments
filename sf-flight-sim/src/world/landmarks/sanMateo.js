// San Mateo–Hayward Bridge: steel box-girder high-rise over the shipping channel near the San Mateo
// shore (≈41 m clearance) and the long low concrete trestle to Hayward, on the real carriageways.
import * as THREE from 'three';
import { ROADS } from './refData.js';
import { Path, toLocalPts, smooth01 } from './path.js';
import { side, deckChain, samplePath } from './bridgeKit.js';
import { LIGHT_COLORS } from '../city/lightPoints.js';

export const SM_NAME = 'San Mateo Bridge';

export function buildSanMateo({ kit, obs, lights, ground }) {
  const name = SM_NAME;
  const a = new Path(toLocalPts(ROADS.smA)); // San Mateo -> Hayward
  const bPts = toLocalPts(ROADS.smB).reverse(); // make it run San Mateo -> Hayward too
  const b = new Path(bPts);
  for (const path of [a, b]) {
    // arc length where the bridge leaves the San Mateo shore / reaches Hayward (first/last water)
    let t0 = 0;
    let t1 = path.length;
    for (let t = 0; t < path.length * 0.3; t += 20) {
      const p = path.at(t);
      if (ground(p.x, p.z) < 0.5) {
        t0 = Math.max(0, t - 60);
        break;
      }
    }
    for (let t = path.length; t > path.length * 0.6; t -= 20) {
      const p = path.at(t);
      if (ground(p.x, p.z) < 0.5) {
        t1 = Math.min(path.length, t + 60);
        break;
      }
    }
    const hiA = t0 + 300;
    const crest0 = t0 + 1100;
    const crest1 = t0 + 1900;
    const hiB = t0 + 3300;
    const yOf = (t) => {
      if (t < hiA) return 4 + 3 * smooth01((t - t0) / (hiA - t0));
      if (t < crest0) return 7 + 38 * smooth01((t - hiA) / (crest0 - hiA));
      if (t < crest1) return 45 + 1.5 * Math.sin((Math.PI * (t - crest0)) / (crest1 - crest0));
      if (t < hiB) return 45 - 36 * smooth01((t - crest1) / (hiB - crest1));
      if (t < t1 - 200) return 9;
      return 9 - 5 * smooth01((t - (t1 - 200)) / 200);
    };
    const all = samplePath(path, 20, yOf);
    const samp = all.filter((s) => s.t >= t0 && s.t <= t1);
    const iHiEnd = samp.findIndex((s) => s.t > hiB);
    const hiEnd = iHiEnd < 0 ? samp.length - 1 : iHiEnd;
    deckChain(kit, obs, name, samp, { width: 16, depth: 4.5, key: 'steel', barrier: 'concrete', i0: 0, i1: hiEnd });
    deckChain(kit, obs, name, samp, { width: 16, depth: 1.6, key: 'concrete', i0: hiEnd, i1: samp.length - 1 });
    for (let i = 0; i < samp.length; i++) {
      const sm = samp[i];
      const lat = new THREE.Vector3(-sm.tz, 0, sm.tx);
      const hi = sm.t < hiB;
      const g = Math.min(ground(sm.x, sm.z), sm.y - 3);
      if (hi && i % 5 === 0 && sm.y - g > 6) {
        // high-rise piers: twin concrete columns + cap
        for (const sd of [-1, 1]) {
          const p0 = side(sm, sd * 4.5, g - 2);
          const p1 = side(sm, sd * 4.5, sm.y - 5);
          kit.beam('concrete', p0, p1, 3.2, 4, lat);
          obs.capsule(name, p0, p1, 2.4);
        }
        kit.beam('concrete', side(sm, -7, sm.y - 5.5), side(sm, 7, sm.y - 5.5), 3, 2, null);
      } else if (!hi && i % 2 === 0) {
        // trestle pile bent
        const top = sm.y - 2;
        if (top - g > 1) {
          for (const sd of [-5, 0, 5]) kit.beam('concreteDark', side(sm, sd, g - 1), side(sm, sd, top), 0.9, 0.9, lat);
          kit.beam('concrete', side(sm, -7.5, top), side(sm, 7.5, top), 1.4, 1.2, null);
        }
      }
      if (i % (hi ? 3 : 6) === 0) {
        const p = side(sm, 7.5, sm.y + 7);
        lights.add(p.x, p.y, p.z, hi ? LIGHT_COLORS.led : LIGHT_COLORS.sodium, 2.4, 0);
      }
      if (hi && Math.abs(sm.t - (crest0 + crest1) / 2) < 10) {
        const p = side(sm, 9, sm.y + 3);
        lights.add(p.x, p.y, p.z, LIGHT_COLORS.red, 2, 1, 0.2);
      }
    }
  }
  return {};
}
