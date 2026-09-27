// Golden Gate Bridge: towers on the real pier positions (Overture/OSM bridge supports), 1280 m main
// span, 343 m side spans, 227 m towers with art-deco portal struts, catenary main cables,
// suspenders every 15.24 m, Warren stiffening truss (fly-under clearance ~67 m), approach viaducts
// following the real carriageway to the Presidio and to Marin, Fort Point arch, pylons.
import * as THREE from 'three';
import { SUPPORTS, ROADS } from './refData.js';
import { LL, Path, toLocalPts } from './path.js';
import { LIGHT_COLORS } from '../city/lightPoints.js';

export const GG_NAME = 'Golden Gate Bridge';
const MAIN = 1280;
const SIDE = 343;
const TOWER_H = 227;
const CABLE_LAT = 13.7;
const PANEL = 7.62;
const TRUSS_D = 7.6;
const ROAD_Y = 75;

/** Bridge frame from the real tower positions. */
export function goldenGateFrame() {
  const S = LL(...SUPPORTS.ggSouthTower);
  const N = LL(...SUPPORTS.ggNorthTower);
  const span = Math.hypot(N.x - S.x, N.z - S.z);
  const u = { x: (N.x - S.x) / span, z: (N.z - S.z) / span };
  const v = { x: -u.z, z: u.x };
  const P = (s, lat, y) => new THREE.Vector3(S.x + u.x * s + v.x * lat, y, S.z + u.z * s + v.z * lat);
  const toFrame = (x, z) => ({ s: (x - S.x) * u.x + (z - S.z) * u.z, lat: (x - S.x) * v.x + (z - S.z) * v.z });
  return { S, N, span, u, v, P, toFrame };
}

/** Road height on the suspended structure (slight camber on the main span). */
export function ggRoadY(s) {
  if (s > 0 && s < MAIN) return ROAD_Y + 2.5 * Math.sin((Math.PI * s) / MAIN);
  return ROAD_Y;
}

/** Main cable height at s (main span parabola, side spans shallow sag). */
export function ggCableY(s) {
  const top = TOWER_H - 2;
  if (s >= 0 && s <= MAIN) {
    const t = (s - MAIN / 2) / (MAIN / 2);
    return 84 + (top - 84) * t * t;
  }
  const t = s < 0 ? -s / SIDE : (s - MAIN) / SIDE; // 0 at tower, 1 at anchorage
  const yA = ROAD_Y + 5;
  return top + (yA - top) * t - 10 * 4 * t * (1 - t);
}

export function buildGoldenGate({ kit, obs, lights, ground }) {
  const F = goldenGateFrame();
  const { P } = F;
  const U = new THREE.Vector3(F.u.x, 0, F.u.z);
  const V = new THREE.Vector3(F.v.x, 0, F.v.z);
  const Y = new THREE.Vector3(0, 1, 0);
  const O = 'ggOrange';
  const name = GG_NAME;

  // box in bridge frame: centre (s, lat, y), sizes along lateral/vertical/longitudinal
  const fbox = (key, s, lat, y, sLat, sY, sLong, solid = true) => {
    const c = P(s, lat, y);
    kit.basisBox(key, c, V, Y, U, sLat, sY, sLong);
    if (solid) obs.obox(name, c, V, Y, U, sLat / 2, sY / 2, sLong / 2);
  };

  // ---------------------------------------------------------------- towers
  for (const s0 of [0, MAIN]) {
    const baseY = 13;
    // concrete pier + fender
    fbox('concrete', s0, 0, (baseY - 12) / 2, 50, baseY + 12, 32);
    if (s0 === 0) {
      // south tower fender ring (open water pier)
      for (const d of [-28, 28]) fbox('concrete', s0 + d, 0, 2, 70, 8, 5);
      for (const side of [-1, 1]) fbox('concrete', s0, side * 35, 2, 5, 8, 56);
    }
    const segs = [
      [baseY, 70, 16.5, 10.2],
      [70, 116, 14.6, 9.4],
      [116, 156, 12.8, 8.6],
      [156, 192, 11.2, 7.8],
      [192, TOWER_H - 4, 9.8, 7.2],
    ];
    for (const side of [-1, 1]) {
      const lat = side * CABLE_LAT;
      for (const [y0, y1, dl, dt] of segs) {
        fbox(O, s0, lat, (y0 + y1) / 2, dt, y1 - y0, dl);
        // art-deco vertical ribs on the outer faces
        for (const r of [-0.28, 0.28]) {
          fbox(O, s0 + r * dl, lat + side * (dt / 2 + 0.35), (y0 + y1) / 2, 0.7, y1 - y0 - 2, 1.4, false);
        }
        // setback cap at the top of each segment
        fbox(O, s0, lat, y1 - 0.8, dt + 1.2, 1.6, dl + 1.2, false);
      }
      // stepped top + cable saddle housing
      fbox(O, s0, lat, TOWER_H - 3, 6.2, 4, 8.4);
      fbox(O, s0, lat, TOWER_H - 0.4, 3.6, 1.6, 6.0);
      lights.add(P(s0, lat, TOWER_H + 1).x, TOWER_H + 1, P(s0, lat, TOWER_H + 1).z, LIGHT_COLORS.red, 2.2, 1, 0.1);
      lights.add(P(s0, lat, 150).x, 150, P(s0, lat, 150).z, LIGHT_COLORS.red, 1.6, 5);
    }
    // portal struts above the deck (with recessed panels) + crown
    const struts = [
      [104, 9],
      [140, 8.5],
      [174, 8],
      [208, 8],
    ];
    const inner = 2 * CABLE_LAT - 8;
    for (const [y, h] of struts) {
      fbox(O, s0, 0, y, inner + 4, h, 6.6);
      fbox('ggDark', s0, 0, y, inner - 3, h - 3, 7.2, false);
      for (const r of [-0.25, 0, 0.25]) fbox(O, s0, r * inner, y, 0.9, h - 3.2, 7.6, false);
    }
    fbox(O, s0, 0, TOWER_H - 7, inner + 4, 8, 7.2);
    // X bracing below the deck
    for (const d of [-1, 1]) {
      const a = P(s0, -CABLE_LAT + 3, baseY + 2);
      const b = P(s0, CABLE_LAT - 3, 64);
      if (d > 0) {
        a.copy(P(s0, CABLE_LAT - 3, baseY + 2));
        b.copy(P(s0, -CABLE_LAT + 3, 64));
      }
      kit.beam(O, a, b, 2.2, 4.5, U);
      obs.capsule(name, a, b, 2.2);
    }
    fbox(O, s0, 0, 65, inner + 4, 3, 5);
  }

  // ---------------------------------------------------------------- alignment incl. approaches
  const road = toLocalPts(ROADS.ggA);
  const straightA = -483;
  const straightB = MAIN + 537;
  const pts = [];
  for (const p of road) {
    const f = F.toFrame(p.x, p.z);
    if (f.s < straightA - 5) pts.push({ x: p.x, z: p.z });
  }
  for (let s = straightA; s <= straightB; s += 20) {
    const p = P(s, 0, 0);
    pts.push({ x: p.x, z: p.z });
  }
  for (const p of road) {
    const f = F.toFrame(p.x, p.z);
    if (f.s > straightB + 5) pts.push({ x: p.x, z: p.z });
  }
  const path = new Path(pts);
  const tA = path.project(P(-SIDE, 0, 0).x, P(-SIDE, 0, 0).z); // SF anchorage/pylon
  const tB = path.project(P(MAIN + SIDE, 0, 0).x, P(MAIN + SIDE, 0, 0).z);
  const sOf = (t) => {
    const p = path.at(t);
    return F.toFrame(p.x, p.z).s;
  };
  // deck profile: suspended part from ggRoadY, approaches descend at <= 4% until meeting the ground
  const step = 10;
  const samples = [];
  for (let t = 0; t <= path.length + 0.01; t += step) {
    const p = path.at(Math.min(t, path.length));
    const g = ground(p.x, p.z);
    let y;
    if (t >= tA && t <= tB) y = ggRoadY(sOf(t));
    else {
      const d = t < tA ? tA - t : t - tB;
      y = ROAD_Y - 0.04 * d;
    }
    samples.push({ t, x: p.x, z: p.z, tx: p.tx, tz: p.tz, y, g });
  }
  // clip the approaches where the road reaches grade
  let iStart = 0;
  let iEnd = samples.length - 1;
  for (let i = 0; i < samples.length && samples[i].t < tA; i++) if (samples[i].y <= samples[i].g + 1.5) iStart = i + 1;
  for (let i = samples.length - 1; i >= 0 && samples[i].t > tB; i--) if (samples[i].y <= samples[i].g + 1.5) iEnd = i - 1;

  // ---------------------------------------------------------------- deck
  const lat3 = (sm, lat, y) => new THREE.Vector3(sm.x - sm.tz * lat, y, sm.z + sm.tx * lat);
  for (let i = iStart; i < iEnd; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const tm = (a.t + b.t) / 2;
    const suspended = tm >= tA && tm <= tB;
    const latH = new THREE.Vector3(-(a.tz + b.tz) / 2, 0, (a.tx + b.tx) / 2).normalize();
    // road slab
    const ra = new THREE.Vector3(a.x, a.y - 0.3, a.z);
    const rb = new THREE.Vector3(b.x, b.y - 0.3, b.z);
    kit.beam('asphalt', ra, rb, 27.2, 0.6, latH);
    for (const side of [-1, 1]) {
      // chords (suspended truss) or plate girders (approaches)
      const la = lat3(a, side * CABLE_LAT, 0);
      const lb = lat3(b, side * CABLE_LAT, 0);
      if (suspended) {
        kit.beam(O, la.clone().setY(a.y + 0.3), lb.clone().setY(b.y + 0.3), 0.9, 1.1, latH);
        kit.beam(O, la.clone().setY(a.y - TRUSS_D), lb.clone().setY(b.y - TRUSS_D), 0.9, 1.1, latH);
      } else {
        kit.beam(O, la.clone().setY(a.y - 2.2), lb.clone().setY(b.y - 2.2), 0.8, 4.0, latH);
      }
      // railing
      const ea = lat3(a, side * 14.6, a.y + 0.7);
      const eb = lat3(b, side * 14.6, b.y + 0.7);
      kit.beam(O, ea, eb, 0.18, 1.3, latH);
    }
    // collision: whole deck section
    const depth = suspended ? TRUSS_D + 0.6 : 4.2;
    const ca = new THREE.Vector3(a.x, a.y + 1.5 - (depth + 1.5) / 2, a.z);
    const cb = new THREE.Vector3(b.x, b.y + 1.5 - (depth + 1.5) / 2, b.z);
    obs.beam(name, ca, cb, 31, depth + 1.5);
  }
  // truss web + floor beams + lateral bracing along the suspended part
  const nPanels = Math.floor((MAIN + 2 * SIDE) / PANEL);
  for (let k = 0; k <= nPanels; k++) {
    const s = -SIDE + k * PANEL;
    const y = ggRoadY(s);
    const s2 = s + PANEL;
    const y2 = ggRoadY(s2);
    for (const side of [-1, 1]) {
      const lat = side * CABLE_LAT;
      kit.beam(O, P(s, lat, y - TRUSS_D), P(s, lat, y + 0.3), 0.45, 0.6, V);
      if (k < nPanels) {
        const up = k % 2 === 0;
        kit.beam(O, P(s, lat, up ? y - TRUSS_D : y + 0.3), P(s2, lat, up ? y2 + 0.3 : y2 - TRUSS_D), 0.4, 0.5, V);
      }
    }
    // floor beam under the deck + lateral X bracing every other panel
    kit.beam(O, P(s, -CABLE_LAT, y - TRUSS_D + 0.5), P(s, CABLE_LAT, y - TRUSS_D + 0.5), 0.6, 1.2, U);
    kit.beam('ggDark', P(s, -CABLE_LAT, y - 1.2), P(s, CABLE_LAT, y - 1.2), 0.5, 1.6, U);
    if (k % 2 === 0 && k + 2 <= nPanels) {
      const s3 = s + 2 * PANEL;
      const y3 = ggRoadY(s3);
      kit.beam(O, P(s, -CABLE_LAT, y - TRUSS_D + 0.2), P(s3, CABLE_LAT, y3 - TRUSS_D + 0.2), 0.35, 0.35, Y);
      kit.beam(O, P(s, CABLE_LAT, y - TRUSS_D + 0.2), P(s3, -CABLE_LAT, y3 - TRUSS_D + 0.2), 0.35, 0.35, Y);
    }
  }
  // approach piers (steel bents) where the deck is high above the ground
  for (let i = iStart; i <= iEnd; i += 5) {
    const sm = samples[i];
    if (sm.t >= tA - 5 && sm.t <= tB + 5) continue;
    const g = Math.max(sm.g, -2);
    if (sm.y - g < 6) continue;
    const latH = new THREE.Vector3(-sm.tz, 0, sm.tx);
    const tan = new THREE.Vector3(sm.tx, 0, sm.tz);
    for (const side of [-1, 1]) {
      const a = lat3(sm, side * 10, g - 2);
      const b = lat3(sm, side * 10, sm.y - 4);
      kit.beam(O, a, b, 2.4, 3.2, latH);
      obs.capsule(name, a, b, 2);
    }
    kit.basisBox(O, lat3(sm, 0, sm.y - 4.5), latH, Y, tan, 24, 2, 3);
    // cross bracing on tall bents
    if (sm.y - g > 25) {
      kit.beam(O, lat3(sm, -10, g + 3), lat3(sm, 10, sm.y - 7), 0.8, 0.8, tan);
      kit.beam(O, lat3(sm, 10, g + 3), lat3(sm, -10, sm.y - 7), 0.8, 0.8, tan);
    }
  }

  // ---------------------------------------------------------------- pylons / anchorages + Fort Point arch
  const pylon = (s) => {
    const sm = path.at(path.project(P(s, 0, 0).x, P(s, 0, 0).z));
    const g = Math.max(ground(sm.x, sm.z), 0);
    const y = ggRoadY(s);
    for (const side of [-1, 1]) {
      fbox('concrete', s, side * 19, (g - 2 + y + 14) / 2, 9, y + 14 - (g - 2), 22);
      fbox('concrete', s, side * 19, y + 16, 6, 4, 16, false);
    }
    fbox('concrete', s, 0, (g - 2 + y - 8) / 2, 30, Math.max(2, y - 8 - (g - 2)), 20);
  };
  pylon(-SIDE);
  pylon(-SIDE - 100);
  pylon(MAIN + SIDE);
  {
    // Fort Point arch: steel arch between the two SF pylons, springing low, deck posts above
    const s0 = -SIDE - 8;
    const s1 = -SIDE - 92;
    const gA = Math.max(ground(P(s0, 0, 0).x, P(s0, 0, 0).z), 2);
    const gB = Math.max(ground(P(s1, 0, 0).x, P(s1, 0, 0).z), 2);
    const spring = Math.max(gA, gB) + 4;
    const crown = ROAD_Y - TRUSS_D - 1;
    for (const side of [-1, 1]) {
      const lat = side * 9;
      let prev = null;
      for (let k = 0; k <= 12; k++) {
        const f = k / 12;
        const s = s0 + (s1 - s0) * f;
        const y = spring + (crown - spring) * (1 - (2 * f - 1) ** 2);
        const p = P(s, lat, y);
        if (prev) {
          kit.beam(O, prev, p, 1.6, 3.0, V);
          obs.capsule(name, prev, p, 1.8);
        }
        if (k % 2 === 0 && k > 0 && k < 12) kit.beam(O, p, P(s, lat, ROAD_Y - 3), 0.7, 0.9, V);
        prev = p;
      }
    }
  }

  // ---------------------------------------------------------------- main cables + suspenders
  for (const side of [-1, 1]) {
    const lat = side * CABLE_LAT;
    const cable = [];
    for (let s = -SIDE; s <= MAIN + SIDE + 0.1; s += 16) cable.push(P(s, lat, ggCableY(s)));
    // make sure the tower saddles are exact vertices
    cable.push(P(0, lat, ggCableY(0)), P(MAIN, lat, ggCableY(MAIN)));
    cable.sort((a, b) => F.toFrame(a.x, a.z).s - F.toFrame(b.x, b.z).s);
    kit.tube(O, cable, 0.62, 8);
    obs.polyline(name, cable, 0.7);
    const spacing = 15.24;
    const hang = [];
    for (let s = spacing; s < MAIN - 1; s += spacing) hang.push(s);
    for (let s = -spacing; s > -SIDE + 6; s -= spacing) hang.push(s);
    for (let s = MAIN + spacing; s < MAIN + SIDE - 6; s += spacing) hang.push(s);
    for (const s of hang) {
      const top = P(s, lat, ggCableY(s) - 0.4);
      const bot = P(s, lat, ggRoadY(s) + 0.4);
      if (top.y - bot.y < 0.5) continue;
      kit.beam(O, bot, top, 0.28, 0.28, U);
      kit.beam(O, bot.clone().addScaledVector(U, 0.5), top.clone().addScaledVector(U, 0.5), 0.28, 0.28, U);
      obs.capsule(name, bot, top, 0.35);
    }
  }

  // ---------------------------------------------------------------- lamps
  for (let i = iStart; i <= iEnd; i += 5) {
    const sm = samples[i];
    for (const side of [-1, 1]) {
      const p = lat3(sm, side * 12.8, sm.y + 9.5);
      lights.add(p.x, p.y, p.z, LIGHT_COLORS.sodium, 3.2, 0);
      kit.beam('ggOrange', lat3(sm, side * 13.2, sm.y + 0.2), lat3(sm, side * 13.2, sm.y + 9.6), 0.25, 0.25, null);
    }
  }
  return { frame: F, path, samples };
}
