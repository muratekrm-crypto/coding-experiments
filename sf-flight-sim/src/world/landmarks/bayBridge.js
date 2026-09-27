// San Francisco–Oakland Bay Bridge.
//  West span: two double-deck suspension bridges (Rincon Hill → central anchorage → Yerba Buena
//  Island), grey X-braced towers (~160 m) on the real pier positions, the "Bay Lights" LED
//  sculpture on the north-side vertical cables, SF approach viaduct, YBI tunnel portals.
//  East span: YBI viaducts, the white single-tower self-anchored suspension span (160 m) and the
//  twin concrete skyway to Oakland, following the real carriageways.
import * as THREE from 'three';
import { SUPPORTS, ROADS } from './refData.js';
import { LL, Path, toLocalPts, smooth01 } from './path.js';
import { frameBetween, frame, side, deckChain, samplePath, parabola, UPV } from './bridgeKit.js';
import { LIGHT_COLORS } from '../city/lightPoints.js';

export const BB_NAME = 'Bay Bridge';
const TOWER_H = 160;
const CL = 10.5; // cable / truss plane lateral offset (m)
const TRUSS = 10.5; // double-deck truss depth below the upper roadway

export function buildBayBridge({ kit, obs, lights, ground }) {
  const name = BB_NAME;
  const A = LL(...SUPPORTS.bbSfAnchorage);
  const Bq = LL(...SUPPORTS.bbYbiAnchorage);
  const F = frameBetween(A, Bq);
  const { P, U, V } = F;
  const sOf = (k) => {
    const p = LL(...SUPPORTS[k]);
    return F.toFrame(p.x, p.z).s;
  };
  const sW6 = sOf('bbW6');
  const sW5 = sOf('bbW5');
  const sCA = sOf('bbCenterAnchorage');
  const sW3 = sOf('bbW3');
  const sW2 = sOf('bbW2');
  const sYA = sOf('bbYbiAnchorage');
  const sApp = F.toFrame(LL(...ROADS.bbWestA[0]).x, LL(...ROADS.bbWestA[0]).z).s; // approach start (Rincon Hill)
  const sPortalW = F.toFrame(LL(...ROADS.bbTunnel[0]).x, LL(...ROADS.bbTunnel[0]).z).s;

  // upper roadway profile (westbound on top, eastbound on the lower deck)
  const arch = (s, a, b, h) => (s > a && s < b ? h * Math.sin((Math.PI * (s - a)) / (b - a)) : 0);
  const gApp = Math.max(ground(P(sApp, 0, 0).x, P(sApp, 0, 0).z), 0);
  const yWest = (s) => {
    if (s < 0) return gApp + 10 + (56 - gApp - 10) * smooth01((s - sApp) / -sApp);
    return 56 + (62 - 56) * (s / sYA) + arch(s, sW6, sW5, 6) + arch(s, sW3, sW2, 6);
  };

  const fbox = (key, s, lat, y, sLat, sY, sLong, solid = true) => {
    const c = P(s, lat, y);
    kit.basisBox(key, c, V, UPV, U, sLat, sY, sLong);
    if (solid) obs.obox(name, c, V, UPV, U, sLat / 2, sY / 2, sLong / 2);
  };

  // ------------------------------------------------------------------ west span deck (double-deck truss)
  const step = 10;
  for (let s = sApp; s < sPortalW - 0.1; s += step) {
    const s2 = Math.min(s + step, sPortalW);
    const y1 = yWest(s);
    const y2 = yWest(s2);
    const suspended = s >= 0;
    const depth = suspended ? TRUSS : 8;
    // upper and lower road slabs
    kit.beam('asphalt', P(s, 0, y1 - 0.3), P(s2, 0, y2 - 0.3), 2 * CL, 0.6, V);
    kit.beam('asphalt', P(s, 0, y1 - 8.8), P(s2, 0, y2 - 8.8), 2 * CL, 0.6, V);
    for (const sd of [-1, 1]) {
      kit.beam('steel', P(s, sd * CL, y1 + 0.4), P(s2, sd * CL, y2 + 0.4), 0.9, 1.0, V);
      kit.beam('steel', P(s, sd * CL, y1 - depth), P(s2, sd * CL, y2 - depth), 0.9, 1.2, V);
      kit.beam('steel', P(s, sd * CL, y1 - 8.3), P(s2, sd * CL, y2 - 8.3), 0.5, 0.8, V);
    }
    const ca = P(s, 0, y1 + 1.5 - (depth + 2) / 2);
    const cb = P(s2, 0, y2 + 1.5 - (depth + 2) / 2);
    obs.beam(name, ca, cb, 2 * CL + 2, depth + 2);
  }
  // truss web (suspended part) — verticals + alternating diagonals every panel
  const panel = 10.2;
  for (let k = 0, s = 0; s < sPortalW - panel; k++, s += panel) {
    const y1 = yWest(s);
    const y2 = yWest(s + panel);
    for (const sd of [-1, 1]) {
      kit.beam('steel', P(s, sd * CL, y1 - TRUSS), P(s, sd * CL, y1 + 0.4), 0.5, 0.6, V);
      const up = k % 2 === 0;
      kit.beam('steel', P(s, sd * CL, up ? y1 - TRUSS : y1 + 0.4), P(s + panel, sd * CL, up ? y2 + 0.4 : y2 - TRUSS), 0.4, 0.5, V);
    }
    kit.beam('steelDark', P(s, -CL, y1 - TRUSS + 0.3), P(s, CL, y1 - TRUSS + 0.3), 0.5, 0.9, U);
  }
  // SF approach piers (concrete bents)
  for (let s = sApp + 20; s < -8; s += 42) {
    const p = P(s, 0, 0);
    const g = Math.max(ground(p.x, p.z), 0);
    const y = yWest(s) - 8.8;
    if (y - g < 4) continue;
    for (const sd of [-1, 1]) {
      const a = P(s, sd * 7, g - 1);
      const b = P(s, sd * 7, y);
      kit.beam('concrete', a, b, 2.6, 2.6, U);
      obs.capsule(name, a, b, 1.8);
    }
    fbox('concrete', s, 0, y - 0.8, 2 * CL + 3, 1.6, 3, false);
  }

  // ------------------------------------------------------------------ anchorages
  {
    const g = Math.max(ground(A.x, A.z), 0);
    fbox('concrete', -12, 0, (g - 3 + yWest(0) + 4) / 2, 34, yWest(0) + 4 - (g - 3), 36);
    fbox('concrete', -12, 0, yWest(0) + 6, 26, 4, 28, false);
  }
  const caTop = 92;
  fbox('concrete', sCA, 0, (caTop - 8) / 2, 38, caTop + 8, 58);
  fbox('concrete', sCA, 0, caTop + 3, 30, 6, 46);
  fbox('concreteDark', sCA, 0, 3, 48, 10, 70, false);
  {
    const p = P(sYA, 0, 0);
    const g = ground(p.x, p.z);
    fbox('concrete', sYA - 6, 0, (Math.min(g, 0) - 2 + yWest(sYA) + 4) / 2, 32, yWest(sYA) + 6 - Math.min(g, 0), 20);
  }
  lights.add(P(sCA, 0, caTop + 7).x, caTop + 7, P(sCA, 0, caTop + 7).z, LIGHT_COLORS.red, 2, 1, 0.3);

  // ------------------------------------------------------------------ towers (X-braced steel)
  for (const s0 of [sW6, sW5, sW3, sW2]) {
    fbox('concrete', s0, 0, 3, 36, 16, 24);
    const yDeck = yWest(s0);
    const legs = [
      [11, 60, 7.0, 10],
      [60, 105, 6.2, 9],
      [105, 140, 5.5, 8],
      [140, TOWER_H - 2, 5.0, 7],
    ];
    for (const sd of [-1, 1]) {
      for (const [y0, y1, dt, dl] of legs) {
        fbox('steel', s0, sd * CL, (y0 + y1) / 2, dt, y1 - y0, dl);
        fbox('steelDark', s0, sd * (CL + dt / 2), (y0 + y1) / 2, 0.4, y1 - y0 - 1, dl * 0.5, false);
      }
      fbox('steel', s0, sd * CL, TOWER_H - 0.5, 5.5, 3, 8.5);
      const top = P(s0, sd * CL, TOWER_H + 1.5);
      lights.add(top.x, top.y, top.z, LIGHT_COLORS.red, 2.2, 1, 0.6);
    }
    // struts and X panels between the legs
    const levels = [12, yDeck - TRUSS - 1, yDeck + 3, 100, 128, TOWER_H - 4];
    for (let i = 0; i < levels.length; i++) {
      const y = levels[i];
      fbox('steel', s0, 0, y, 2 * CL - 4, 2.4, 5);
      if (i < levels.length - 1 && i !== 1) {
        const yb = levels[i + 1];
        for (const d of [-1, 1]) {
          const a = P(s0, d * (CL - 3), y + 1);
          const b = P(s0, -d * (CL - 3), yb - 1);
          kit.beam('steel', a, b, 1.2, 1.6, U);
          obs.capsule(name, a, b, 1.2);
        }
      }
    }
  }

  // ------------------------------------------------------------------ cables, suspenders, Bay Lights
  const cableTop = TOWER_H + 0.5;
  const segs = [
    { a: 0, b: sW6, ya: yWest(0) + 3, yb: cableTop, low: null },
    { a: sW6, b: sW5, ya: cableTop, yb: cableTop, low: yWest((sW6 + sW5) / 2) + 3 },
    { a: sW5, b: sCA - 22, ya: cableTop, yb: caTop, low: null },
    { a: sCA + 22, b: sW3, ya: caTop, yb: cableTop, low: null },
    { a: sW3, b: sW2, ya: cableTop, yb: cableTop, low: yWest((sW3 + sW2) / 2) + 3 },
    { a: sW2, b: sYA, ya: cableTop, yb: yWest(sYA) + 3, low: null },
  ];
  const cableY = (sg, s) => {
    if (sg.low != null) return parabola(sg.a, sg.b, sg.ya, sg.yb, sg.low)(s);
    const t = (s - sg.a) / (sg.b - sg.a);
    return sg.ya + (sg.yb - sg.ya) * t - 7 * 4 * t * (1 - t);
  };
  const bayTotal = sYA;
  for (const sd of [-1, 1]) {
    const lat = sd * CL;
    for (const sg of segs) {
      const pts = [];
      const n = Math.max(4, Math.round((sg.b - sg.a) / 18));
      for (let i = 0; i <= n; i++) {
        const s = sg.a + ((sg.b - sg.a) * i) / n;
        pts.push(P(s, lat, cableY(sg, s)));
      }
      kit.tube('steel', pts, 0.6, 6);
      obs.polyline(name, pts, 0.7);
      for (let s = sg.a + 15; s < sg.b - 6; s += 15.2) {
        const yc = cableY(sg, s);
        const yd = yWest(s) + 0.9;
        if (yc - yd < 1) continue;
        const bot = P(s, lat, yd);
        const top = P(s, lat, yc - 0.3);
        kit.beam('steel', bot, top, 0.25, 0.25, U);
        obs.capsule(name, bot, top, 0.3);
        if (sd < 0) {
          // The Bay Lights: LEDs along the north-side vertical cables
          const phase = s / bayTotal;
          for (let y = yd + 1.5; y < yc - 0.5; y += 2.4) {
            const p = P(s, lat - 0.4, y);
            lights.add(p.x, p.y, p.z, LIGHT_COLORS.bay, 0.9, 2, phase);
          }
        }
      }
    }
  }
  // deck lamps
  for (let s = sApp; s < sPortalW; s += 45) {
    for (const sd of [-1, 1]) {
      const p = P(s, sd * (CL - 1.5), yWest(s) + 8);
      lights.add(p.x, p.y, p.z, LIGHT_COLORS.led, 2.6, 0);
    }
  }

  // ------------------------------------------------------------------ YBI tunnel portals
  const portal = (pt, dir) => {
    const f = frame(pt, dir);
    const yU = yWest(sPortalW);
    const c = (lat, y, sl, sy, sz) => {
      const cc = f.P(0, lat, y);
      kit.basisBox('concrete', cc, f.V, UPV, f.U, sl, sy, sz);
    };
    c(0, yU - 3, 34, 28, 3);
    c(0, yU + 12.5, 38, 3, 4);
    obs.obox(name, f.P(0, 0, yU - 3), f.V, UPV, f.U, 17, 14, 1.5);
    for (const y of [yU + 3.3, yU - 5.5]) {
      const cc = f.P(-0.25 * Math.sign(1), 0, y);
      kit.basisBox('black', cc, f.V, UPV, f.U, 19, 6.4, 3.3);
    }
  };
  {
    const w0 = LL(...ROADS.bbTunnel[0]);
    const w1 = LL(...ROADS.bbTunnel[1]);
    const L = Math.hypot(w1.x - w0.x, w1.z - w0.z);
    const dir = { x: (w1.x - w0.x) / L, z: (w1.z - w0.z) / L };
    portal(w0, dir);
    portal(w1, { x: -dir.x, z: -dir.z });
  }

  // ------------------------------------------------------------------ east span
  const eastbound = new Path([...toLocalPts(ROADS.bbYbiEastA), ...toLocalPts(ROADS.bbEastA).slice(1)]);
  const wbPts = toLocalPts(ROADS.bbEastB);
  wbPts.push(LL(37.810711, -122.364471)); // westbound YBI viaduct end (upper tunnel portal)
  const westbound = new Path(wbPts);
  const T = LL(...SUPPORTS.bbSasTower);
  const yPortal = yWest(sPortalW);
  const eastProfile = (path, fromYbi, yStart) => {
    const tT = path.project(T.x, T.z);
    const tT0 = fromYbi ? tT : path.length - tT; // distance from the YBI end
    return {
      tT,
      y: (t) => {
        const d = fromYbi ? t : path.length - t; // distance from YBI
        const L = path.length;
        if (d < tT0 - 400) return yStart + (50 - yStart) * smooth01(d / Math.max(1, tT0 - 400));
        if (d < tT0 + 260) return 50;
        if (d < L - 420) return 50 - (50 - 11) * ((d - tT0 - 260) / (L - 420 - tT0 - 260));
        return 11 - 7 * smooth01((d - (L - 420)) / 420);
      },
    };
  };
  const eb = eastProfile(eastbound, true, yPortal - 8.8);
  const wb = eastProfile(westbound, false, yPortal);
  const sampE = samplePath(eastbound, 12, (t) => eb.y(t));
  const sampW = samplePath(westbound, 12, (t) => wb.y(t));
  const isSas = (t, prof, fromYbi, L) => {
    const d = fromYbi ? t : L - t;
    const tT0 = fromYbi ? prof.tT : L - prof.tT;
    return d > tT0 - 400 && d < tT0 + 190;
  };
  for (const [samp, prof, fromYbi, path] of [
    [sampE, eb, true, eastbound],
    [sampW, wb, false, westbound],
  ]) {
    // split into SAS (white steel box) and skyway (concrete) runs
    let i0 = 0;
    for (let i = 1; i <= samp.length; i++) {
      const cur = i < samp.length ? isSas(samp[i].t, prof, fromYbi, path.length) : null;
      const prev = isSas(samp[i0].t, prof, fromYbi, path.length);
      if (i === samp.length || cur !== prev) {
        deckChain(kit, obs, name, samp, { width: 24, depth: prev ? 5.5 : 6.5, key: prev ? 'white' : 'concrete', barrier: prev ? 'white' : 'concrete', i0, i1: i - 1 < samp.length - 1 ? i : samp.length - 1 });
        i0 = i;
      }
    }
    // skyway / viaduct piers + lamps
    for (let i = 0; i < samp.length; i++) {
      const sm = samp[i];
      const d = fromYbi ? sm.t : path.length - sm.t;
      const tT0 = fromYbi ? prof.tT : path.length - prof.tT;
      if (i % 4 === 0) {
        for (const sd of [-1, 1]) {
          const p = side(sm, sd * 11, sm.y + 7.5);
          lights.add(p.x, p.y, p.z, LIGHT_COLORS.led, 2.6, 0);
        }
      }
      if (Math.abs(d - (tT0 - 385)) < 6 || Math.abs(d - (tT0 + 180)) < 6) {
        // W2 / E2 piers of the SAS
        const g = Math.min(ground(sm.x, sm.z), 0);
        const a = new THREE.Vector3(sm.x, g - 2, sm.z);
        const b = new THREE.Vector3(sm.x, sm.y - 6, sm.z);
        kit.beam('concrete', a, b, 26, 10, new THREE.Vector3(-sm.tz, 0, sm.tx));
        obs.capsule(name, a, b, 6);
        continue;
      }
      if (d > tT0 + 190 && i % 13 === 0) {
        const g = Math.min(ground(sm.x, sm.z), sm.y - 7);
        const a = new THREE.Vector3(sm.x, g - 2, sm.z);
        const b = new THREE.Vector3(sm.x, sm.y - 6.5, sm.z);
        if (b.y - a.y < 2) continue;
        kit.beam('concrete', a, b, 9, 6, new THREE.Vector3(-sm.tz, 0, sm.tx));
        obs.capsule(name, a, b, 4.5);
      } else if (d < tT0 - 400 && i % 5 === 0) {
        // YBI viaduct columns
        const g = ground(sm.x, sm.z);
        if (sm.y - 6 - g > 3) {
          const a = new THREE.Vector3(sm.x, g - 1, sm.z);
          const b = new THREE.Vector3(sm.x, sm.y - 6, sm.z);
          kit.beam('concrete', a, b, 6, 4, new THREE.Vector3(-sm.tz, 0, sm.tx));
          obs.capsule(name, a, b, 3);
        }
      }
    }
  }

  // SAS tower + cable: straight local frame along the SAS, centred between the two decks
  {
    const tE = eastbound.project(T.x, T.z);
    const pe = eastbound.at(tE);
    const tW = westbound.project(T.x, T.z);
    const pw = westbound.at(tW);
    const mid = { x: (pe.x + pw.x) / 2, z: (pe.z + pw.z) / 2 };
    const Fs = frame(mid, { x: pe.tx, z: pe.tz });
    const halfGap = Math.hypot(pe.x - pw.x, pe.z - pw.z) / 2; // deck centre offset
    const inner = halfGap - 12.5;
    const yD = 50;
    const top = TOWER_H;
    // pier
    kit.basisBox('concrete', Fs.P(0, 0, 2), Fs.V, UPV, Fs.U, 2 * inner - 1, 16, 26);
    obs.obox(name, Fs.P(0, 0, 2), Fs.V, UPV, Fs.U, inner - 0.5, 8, 13);
    // four legs with shear links
    const legLat = Math.min(4.5, inner - 3);
    for (const a of [-5.5, 5.5]) {
      for (const l of [-legLat, legLat]) {
        const p0 = Fs.P(a, l, 10);
        const p1 = Fs.P(a * 0.8, l * 0.8, top);
        kit.beam('white', p0, p1, 4.2, 4.2, Fs.V);
        obs.capsule(name, p0, p1, 2.6);
      }
    }
    for (let y = 18; y < top - 4; y += 11) {
      const f = (y - 10) / (top - 10);
      const k = 1 - 0.2 * f;
      kit.basisBox('white', Fs.P(0, 0, y), Fs.V, UPV, Fs.U, 2 * legLat * k, 1.2, 1.5);
      kit.basisBox('white', Fs.P(0, 0, y + 5), Fs.V, UPV, Fs.U, 1.5, 1.2, 11 * k);
    }
    kit.basisBox('white', Fs.P(0, 0, top + 1.5), Fs.V, UPV, Fs.U, 2 * legLat * 0.8 + 4, 3, 13);
    for (const l of [-1, 1]) {
      const p = Fs.P(0, l * 3, top + 3.5);
      lights.add(p.x, p.y, p.z, LIGHT_COLORS.red, 2.2, 1, 0.8);
    }
    // self-anchored cable: two inclined planes (deck inner edges -> single saddle)
    const sW = -385;
    const sE = 180;
    const yTop = top + 1;
    // main span: parabola through the W2 saddle (yD + 12), low point ~ yD + 5, tower saddle
    const yA = yD + 12;
    const t0 = 1 / (1 + Math.sqrt((yTop - yD - 5) / (yA - yD - 5)));
    const aa = (yA - yD - 5) / (t0 * t0);
    const cab = (s) => {
      if (s <= 0) {
        const t = (s - sW) / -sW; // 0 at W2, 1 at the tower
        return yD + 5 + aa * (t - t0) * (t - t0);
      }
      const t = s / sE;
      return yTop + (yD + 3 - yTop) * t - 6 * 4 * t * (1 - t);
    };
    const latAt = (s, sgn) => {
      const y = cab(s);
      const f = Math.min(1, Math.max(0, (y - yD) / (yTop - yD)));
      return sgn * (inner - 0.8 + (1.5 - inner + 0.8) * f);
    };
    for (const sgn of [-1, 1]) {
      const pts = [];
      for (let s = sW; s <= sE + 0.1; s += 12) pts.push(Fs.P(s, latAt(s, sgn), cab(s)));
      kit.tube('white', pts, 0.7, 6);
      obs.polyline(name, pts, 0.8);
      for (let s = sW + 10; s < sE - 5; s += 10) {
        if (Math.abs(s) < 6) continue;
        const tp = Fs.P(s, latAt(s, sgn), cab(s) - 0.4);
        const bt = Fs.P(s, sgn * (inner - 0.8), yD + 0.8);
        if (tp.y - bt.y < 1) continue;
        kit.beam('white', bt, tp, 0.25, 0.25, null);
        obs.capsule(name, bt, tp, 0.3);
      }
    }
  }
  return {};
}
