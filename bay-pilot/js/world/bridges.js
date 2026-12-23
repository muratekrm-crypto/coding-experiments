import { Builder, V } from './builder.js';
import { clamp, lerp, smooth } from '../core/geo.js';

// Hand-built Bay Area bridges, placed from surveyed road centre lines and
// published dimensions. Every bridge also reports its deck height so cars,
// street lights and collisions can use it.
const ORANGE = 0xb8452a, ORANGE2 = 0xa23a22, ASPH = 0x46474a, CONC = 0xb9b4a8, STEEL = 0x8e979b;

// frame along a straight axis: s metres along, y up, t metres to the right
const frame = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; const P = (s, y, t = 0) => V(ux * s - uz * t, y, uz * s + ux * t); return { L, ux, uz, P, yaw: Math.atan2(ux, uz), st: (x, z) => [(x - ax) * ux + (z - az) * uz, -(x - ax) * uz + (z - az) * ux] }; };

function goldenGate(S, ground, lights, decks) {
  // main span 1280 m, side spans 343 m, towers 227 m, cables 27.4 m apart
  const cx = -5159, cz = -4412.5, F = frame(cx, cz, cx - 92.2, cz - 995.74), H = 640, E = 983, SE = -1304;
  // the southern approach curves east towards the toll plaza
  const off = s => s < -1117 ? 58.4 * ((s + 1117) / 183) ** 2 : 0, P = (s, y, t = 0) => F.P(s, y, t + off(s)), st = (x, z) => { const q = F.st(x, z); q[1] -= off(q[0]); return q; };
  const yd = s => { const a = Math.abs(s); if (a <= H) return 75 + 5.2 * (1 - (a / H) ** 2); if (s > 0) return 75 - 11 * Math.min(1, (a - H) / 343); if (a <= E) return 75 - 9 * (a - H) / 343; return 66 - 11 * clamp((a - E) / (Math.abs(SE) - E), 0, 1); };
  const yc = s => { const a = Math.abs(s); if (a <= H) return 84.5 + 142 * (a / H) ** 2; const k = (a - H) / 343; return lerp(226.5, s > 0 ? 63 : 65, k) - 41 * k * (1 - k); };
  const b = new Builder(); const seg = (s0, s1, st, f) => { const n = Math.max(1, Math.round(Math.abs(s1 - s0) / st)); for (let i = 0; i < n; i++) f(s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n, i); };
  // deck slab, walkways, rails
  seg(SE, E, 40, (a, c) => {
    const ya = yd(a), yb = yd(c); b.color(ASPH, 2); b.beam(P(a, ya - 0.3), P(c, yb - 0.3), 19, 0.6); b.color(0x8d8a80, 2); for (const t of [-11.7, 11.7]) b.beam(P(a, ya - 0.1, t), P(c, yb - 0.1, t), 4, 0.5);
    b.color(ORANGE, 1); for (const t of [-13.8, 13.8]) { b.beam(P(a, ya + 0.9, t), P(c, yb + 0.9, t), 0.12, 1.3); } for (const t of [-9.6, 9.6]) b.beam(P(a, ya + 0.55, t), P(c, yb + 0.55, t), 0.25, 0.7);
    b.color(0xd8b53c, 0); b.beam(P(a, ya + 0.35, 0), P(c, yb + 0.35, 0), 0.3, 0.8);
  });
  for (const d of [-1, 1]) { const L = []; seg(SE, E, 40, (a, c, i) => { for (const s of i ? [c] : [a, c]) { const q = P(s, yd(s), d * 4.75); L.push([cx + q.x, q.y, cz + q.z]); } }); decks.roads.push({ pts: d < 0 ? L.reverse() : L, hw: 4.7, lanes: 3 }); }
  // stiffening truss
  b.color(ORANGE, 1); const pan = 7.62;
  seg(-E, E, pan, (a, c, i) => { const ya = yd(a) - 0.8, yb = yd(c) - 0.8; for (const t of [-13.7, 13.7]) { b.beam(P(a, ya, t), P(c, yb, t), 0.8, 0.9); b.beam(P(a, ya - 7.6, t), P(c, yb - 7.6, t), 0.8, 0.9); b.beam(P(a, ya, t), P(a, ya - 7.6, t), 0.5, 0.4); if (i & 1) b.beam(P(a, ya - 7.6, t), P(c, yb, t), 0.55, 0.5); else b.beam(P(a, ya, t), P(c, yb - 7.6, t), 0.55, 0.5); } if (i % 2 === 0) { b.beam(P(a, ya - 0.6, -13.7), P(a, ya - 0.6, 13.7), 0.5, 1.4); b.beam(P(a, ya - 7.6, -13.7), P(a, ya - 7.6, 13.7), 0.4, 0.6); b.beam(P(a, ya - 7.6, i % 4 ? 13.7 : -13.7), P(c + pan, yb - 7.6, i % 4 ? -13.7 : 13.7), 0.35, 0.35); } });
  // main cables and hangers
  for (const t of [-13.72, 13.72]) {
    b.color(ORANGE, 1, 1); seg(-H, H, 16, (a, c) => b.tube(P(a, yc(a), t), P(c, yc(c), t), 0.46, 6)); for (const d of [-1, 1]) seg(d * H, d * E, 24, (a, c) => b.tube(P(a, yc(a), t), P(c, yc(c), t), 0.46, 6));
    b.color(ORANGE2, 1); for (let s = -E + 15.24; s < E; s += 15.24) { if (Math.abs(Math.abs(s) - H) < 9) continue; const y = yc(s), d = yd(s); if (y - d < 1.2) continue; for (const o of [-0.35, 0.35]) b.tube(P(s + o, y, t), P(s + o, d - 0.6, t), 0.07, 3); }
  }
  // towers: stepped legs with fluted Art Deco portals
  for (const d of [-1, 1]) {
    const s0 = d * H, box = (s, t, y, w, h, l) => b.box(P(s, 0, t).x, y, P(s, 0, t).z, l, h, w, Math.atan2(-F.uz, F.ux) + 0, 1, false);
    const L = [[10, 72, 10.4, 16.4], [72, 112, 9.4, 14.4], [112, 148, 8.4, 12.4], [148, 184, 7.4, 10.6], [184, 219, 6.4, 8.8]]; b.color(ORANGE, 1, 1);
    for (const t of [-13.72, 13.72]) { for (const [y0, y1, w, l] of L) { box(s0, t, y0, w, y1 - y0, l * 0.72); box(s0, t, y0, w * 0.76, y1 - y0 - 0.8, l); box(s0, t, y0, w * 0.5, y1 - y0 - 1.8, l + 1); } box(s0, t, 219, 5.2, 5, 7.2); box(s0, t, 224, 3.6, 2.8, 5.2); }
    for (const [y, h, l] of [[95, 12, 9.5], [133, 11, 8.6], [170, 10.5, 7.8], [207, 11, 7]]) { box(s0, 0, y, 20, h, l * 0.62); for (let k = -4; k <= 4; k++) box(s0, k * 2.1, y - 0.7 + Math.abs(k) * -0.35, 1.15, h + 1.4 + Math.abs(k) * 0.35, l * 0.8); for (const q of [-1, 1]) box(s0, q * 9.2, y - 3.4, 2.2, 3.6, l * 0.62); }
    b.color(ORANGE, 1); for (const o of [-5, 5]) { for (const [y0, y1] of [[14, 40], [40, 64]]) { b.beam(P(s0 + o, y0, -9), P(s0 + o, y1, 9), 1.7, 1.9, P(1, 0)); b.beam(P(s0 + o, y0, 9), P(s0 + o, y1, -9), 1.7, 1.9, P(1, 0)); } b.beam(P(s0 + o, 40, -9), P(s0 + o, 40, 9), 1.8, 2.4); b.beam(P(s0 + o, 64, -9), P(s0 + o, 64, 9), 2, 3); }
    b.color(CONC, 2); box(s0, 0, -8, 46, 19, 24); box(s0, 0, 11, 40, 2, 20);
    if (d < 0) { b.color(0xcfcabd, 2); const n = 28, R = q => { const a = q / n * 2 * Math.PI; return [27 * Math.cos(a), 47 * Math.sin(a)]; }; for (let i = 0; i < n; i++) { const [a0, c0] = R(i), [a1, c1] = R(i + 1), k = 0.88; b.quad(P(s0 + a0, -3, c0), P(s0 + a1, -3, c1), P(s0 + a1, 4.6, c1), P(s0 + a0, 4.6, c0)); b.quad(P(s0 + a1 * k, -3, c1 * k), P(s0 + a0 * k, -3, c0 * k), P(s0 + a0 * k, 4.6, c0 * k), P(s0 + a1 * k, 4.6, c1 * k)); b.quad(P(s0 + a0, 4.6, c0), P(s0 + a1, 4.6, c1), P(s0 + a1 * k, 4.6, c1 * k), P(s0 + a0 * k, 4.6, c0 * k)); } }
    for (const t of [-13.72, 13.72]) lights.push([cx + P(s0, 0, t).x, 229.5, cz + P(s0, 0, t).z, 1, 0.08, 0.04, 9, 1.5]);
  }
  // concrete pylons, the arch over Fort Point and the approach viaducts
  const py = (s, w, l) => { const g = ground(cx + P(s, 0).x, cz + P(s, 0).z); b.color(0xc4bcab, 2); for (const t of [-15.5, 15.5]) { b.box(P(s, 0, t).x, g - 4, P(s, 0, t).z, l, yd(s) + 11 - g, w, Math.atan2(-F.uz, F.ux), 0.94); b.box(P(s, 0, t).x, yd(s) + 7, P(s, 0, t).z, l * 0.72, 4.5, w * 0.72, Math.atan2(-F.uz, F.ux)); } b.box(P(s, 0).x, g - 4, P(s, 0).z, l * 0.8, yd(s) - 9 - g + 4, 30, Math.atan2(-F.uz, F.ux)); };
  py(-990, 8, 13); py(-1094, 8, 13); py(990, 8, 12);
  b.color(ORANGE, 1); const ya = s => 12 + 40 * (1 - ((s + 1042) / 46) ** 2); for (const t of [-11, 11]) seg(-1088, -996, 7.7, (a, c, i) => { b.beam(P(a, ya(a), t), P(c, ya(c), t), 1.6, 2); b.beam(P(a, ya(a) - 7 + 0 * i, t), P(c, ya(c) - 7, t), 1.2, 1.4); b.beam(P(a, ya(a), t), P(c, ya(c) - 7, t), 0.6, 0.6); b.beam(P(a, ya(a) - 7, t), P(a, yd(a) - 1, t), 0.8, 0.8); });
  for (let s = -1112; s > SE + 10; s -= 19) { const g = ground(cx + P(s, 0).x, cz + P(s, 0).z); if (yd(s) - g < 4) continue; b.color(ORANGE, 1); for (const t of [-10, 10]) b.beam(P(s, g - 1, t), P(s, yd(s) - 1.4, t), 1.4, 1.4, P(1, 0)); b.beam(P(s, yd(s) - 1.6, -13), P(s, yd(s) - 1.6, 13), 1.2, 1.6); }
  b.color(ORANGE, 1); seg(SE, -E, 19, (a, c) => { for (const t of [-9.8, 9.8]) b.beam(P(a, yd(a) - 1.5, t), P(c, yd(c) - 1.5, t), 0.7, 2); });
  // lamp posts
  for (let s = SE + 20; s < E - 10; s += 46) for (const t of [-13, 13]) { const y = yd(s); b.color(ORANGE2, 1); b.tube(P(s, y, t), P(s, y + 8.6, t), 0.11, 4); b.tube(P(s, y + 8.6, t), P(s, y + 9, t - Math.sign(t) * 1.8), 0.08, 3); const q = P(s, y + 8.9, t - Math.sign(t) * 1.8); lights.push([cx + q.x, q.y, cz + q.z, 1, 0.62, 0.26, 0.55, 0]); }
  S.add(b, cx, 0, cz, { far: 60000 });
  decks.push({ kind: 'gg', test: (x, z) => { const [s, t] = st(x, z); return s > SE && s < E && Math.abs(t) < 14.6 ? yd(s) : null; }, solid: (x, y, z) => {
    const [s, t] = st(x, z), a = Math.abs(t); if (s < SE || s > E + 20 || a > 24) return false; const d = yd(s); if (a < 14.8 && y < d + 1.4 && y > d - 9) return true;
    const q = Math.abs(Math.abs(s) - H); if (q < 8.6 && y < 228) { if (Math.abs(a - 13.72) < 5) return true; if (a < 13 && q < 4.5 && ((y > 94 && y < 108) || (y > 132 && y < 145) || (y > 169 && y < 182) || (y > 206 && y < 219) || (y < 66))) return true; }
    return Math.abs(a - 13.72) < 0.8 && (Math.abs(y - yc(s)) < 1.2 || (y < yc(s) && y > d && Math.abs(((s + E) / 15.24 % 1) - 0) < 0.03)); } });
  return { F, yd, cx, cz };
}

function bayWest(S, ground, lights, decks) {
  // two end-to-end suspension bridges with a shared centre anchorage, double deck
  const ax = 2781.6, az = -924.4, F = frame(ax, az, 4643.4, -3113.6), P = F.P, T = [354, 1058, 1815.5, 2519], C = 1436.7, L = F.L, b = new Builder(), S0 = -267;
  const yd = s => s < 0 ? lerp(56, 45, Math.min(1, s / S0)) : s < 354 ? lerp(56, 64, s / 354) : s < 2519 ? 64 + 5 * Math.sin(Math.PI * clamp((s - 354) / 2165, 0, 1)) : lerp(64, 57, (s - 2519) / (L - 2519));
  const yc = s => { const sp = [[0, 354, 57, 158], [354, 1058, 158, 158], [1058, C, 158, 74], [C, 1815.5, 74, 158], [1815.5, 2519, 158, 158], [2519, L, 158, 60]]; for (const [a, c, h0, h1] of sp) if (s >= a - 0.01 && s <= c + 0.01) { const k = (s - a) / (c - a), sag = h0 === h1 ? 78 : 78 * ((c - a) / 704) ** 2; return lerp(h0, h1, k) - 4 * sag * k * (1 - k); } return 0; };
  const seg = (s0, s1, st, f) => { const n = Math.max(1, Math.round((s1 - s0) / st)); for (let i = 0; i < n; i++) f(s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n, i); };
  seg(S0, L + 30, 36, (a, c) => { const y0 = yd(a), y1 = yd(c); b.color(ASPH, 2); b.beam(P(a, y0 - 0.4), P(c, y1 - 0.4), 19.5, 0.8); b.beam(P(a, y0 - 7.6), P(c, y1 - 7.6), 19.5, 0.8); b.color(STEEL, 1); for (const t of [-9.9, 9.9]) { b.beam(P(a, y0 + 0.5, t), P(c, y1 + 0.5, t), 0.25, 1); b.beam(P(a, y0 - 6.7, t), P(c, y1 - 6.7, t), 0.25, 1); } });
  for (const e of [0, -7.2]) { const R = []; seg(S0, L + 30, 36, (a, c, i) => { for (const s of i ? [c] : [a, c]) { const q = P(s, yd(s) + e); R.push([ax + q.x, q.y, az + q.z]); } }); decks.roads.push({ pts: e ? R : R.reverse(), hw: 9.5, lanes: 5 }); }
  b.color(STEEL, 1); seg(0, L, 9.2, (a, c, i) => { const y0 = yd(a), y1 = yd(c); for (const t of [-10, 10]) { b.beam(P(a, y0 - 0.7, t), P(c, y1 - 0.7, t), 0.7, 0.8); b.beam(P(a, y0 - 8.6, t), P(c, y1 - 8.6, t), 0.7, 0.8); b.beam(P(a, y0 - 0.7, t), P(a, y0 - 8.6, t), 0.45, 0.4); b.beam(P(a, y0 - (i & 1 ? 8.6 : 0.7), t), P(c, y1 - (i & 1 ? 0.7 : 8.6), t), 0.5, 0.5); } });
  for (const t of [-10, 10]) { b.color(STEEL, 1); seg(0, L, 17.6, (a, c) => b.tube(P(a, yc(a), t), P(c, yc(c), t), 0.37, 6)); for (let s = 18; s < L; s += 18) { if (T.some(q => Math.abs(q - s) < 9) || Math.abs(s - C) < 24) continue; if (yc(s) > yd(s) + 1.5) b.tube(P(s, yc(s), t), P(s, yd(s) - 0.8, t), 0.075, 3); }
    // necklace of lamps along the cables
    for (let s = 6; s < L; s += 9.1) lights.push([ax + P(s, 0, t).x, yc(s) + 1, az + P(s, 0, t).z, 1, 0.93, 0.8, 0.16, 0]); }
  const yaw = Math.atan2(-F.uz, F.ux);
  for (const s of T) {
    b.color(CONC, 2); b.box(P(s, 0).x, -8, P(s, 0).z, 24, 20, 42, yaw, 0.92); b.color(STEEL, 1); const lt = y => 12.6 - 2.6 * (y - 12) / 148;
    for (const t of [-1, 1]) for (let y = 12; y < 158; y += 24.4) b.beam(P(s, y, t * lt(y)), P(s, Math.min(159, y + 24.4), t * lt(y + 24.4)), 4.4 - y * 0.008, 6.6 - y * 0.018, P(1, 0));
    for (const o of [-2.4, 2.4]) for (const [y0, y1] of [[14, 34], [34, 53], [72, 100], [100, 128], [128, 155]]) { b.beam(P(s + o, y0, -lt(y0)), P(s + o, y1, lt(y1)), 0.9, 1.3, P(1, 0)); b.beam(P(s + o, y0, lt(y0)), P(s + o, y1, -lt(y1)), 0.9, 1.3, P(1, 0)); b.beam(P(s + o, y1, -lt(y1)), P(s + o, y1, lt(y1)), 1, 1.5); }
    for (const t of [-10, 10]) { b.box(P(s, 0, t).x, 158, P(s, 0, t).z, 7, 4, 4.6, yaw); lights.push([ax + P(s, 0, t).x, 164, az + P(s, 0, t).z, 1, 0.08, 0.04, 9, 1.5]); }
  }
  b.color(CONC, 2); b.box(P(C, 0).x, -8, P(C, 0).z, 58, 68, 29, yaw, 0.86); b.box(P(C, 0).x, 60, P(C, 0).z, 22, 13, 24, yaw, 0.9);
  b.box(P(0, 0).x, 0, P(0, 0).z, 12, 60, 23, yaw, 0.9); b.box(P(L + 12, 0).x, 6, P(L + 12, 0).z, 40, 58, 30, yaw, 0.92);
  for (let s = -40; s > S0; s -= 44) { const g = ground(ax + P(s, 0).x, az + P(s, 0).z); for (const t of [-10.9, 10.9]) b.beam(P(s, g - 1, t), P(s, yd(s) - 0.4, t), 2, 2.4, P(1, 0)); b.beam(P(s, yd(s) - 9, -10.9), P(s, yd(s) - 9, 10.9), 2, 1.8); b.beam(P(s, yd(s) - 1.6, -10.9), P(s, yd(s) - 1.6, 10.9), 1.6, 1.6); }
  for (let s = S0 + 10; s < L; s += 50) for (const t of [-9.7, 9.7]) { b.color(STEEL, 1); b.tube(P(s, yd(s), t), P(s, yd(s) + 9, t), 0.1, 3); lights.push([ax + P(s, 0, t).x, yd(s) + 9, az + P(s, 0, t).z, 1, 0.78, 0.5, 0.5, 0]); }
  S.add(b, ax, 0, az, { far: 60000 });
  // over Rincon Hill the decks part: the upper one runs on to the skyway, the lower one comes up from the street
  viaduct(S, lights, decks, [[2608.6, -720.9], [2578, -688], [2534, -647], [2480, -606.6]], { kind: 'bw', w: 19.6, depth: 1.7, step: 15, y: k => lerp(45, 38, k), ground, span: () => 2e9, lamp: 60, far: 14000, lane: [{ t: 0, hw: 9.5, lanes: 5 }], portal: 38 });
  viaduct(S, lights, decks, [[2525, -635], [2553, -661], [2580, -690], [2608.6, -720.9]], { kind: 'bw', w: 19.6, depth: 1.4, step: 15, y: k => lerp(32, 37.8, k), ground, span: () => 36, pw: 1.7, twin: true, far: 14000, lane: [{ t: 0, hw: 9.5, lanes: 5 }] });
  decks.push({ kind: 'bw', test: (x, z) => { const [s, t] = F.st(x, z); return s > S0 && s < L + 40 && Math.abs(t) < 17 ? yd(s) : null; }, solid: (x, y, z) => { const [s, t] = F.st(x, z), a = Math.abs(t); if (s < S0 || s > L + 30 || a > 30) return false; const d = yd(s); if (a < 10.6 && y < d + 1.2 && y > d - 9.4) return true; if (Math.abs(s - C) < 30 && a < 15 && y < 73) return true; if (y < 163 && T.some(q => Math.abs(q - s) < 4)) { if (Math.abs(a - 11) < 3.6) return true; if (a < 11 && (y < 54 || y > 153 || (y > 72 && y < 156 && Math.abs(((y - 72) / 28 % 1) - (t + 11) / 22) < 0.07))) return true; } return s > 0 && s < L && Math.abs(a - 10) < 0.8 && Math.abs(y - yc(s)) < 1; } });
}

// polyline helper: resample a path to even steps with tangents
function path(pts, step = 30) { const o = []; let L = 0; const D = [0]; for (let i = 1; i < pts.length; i++) D.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const n = Math.max(2, Math.round(L / step) + 1); for (let k = 0, i = 0; k < n; k++) { const s = L * k / (n - 1); while (i < pts.length - 2 && D[i + 1] < s) i++; const f = (s - D[i]) / Math.max(1e-6, D[i + 1] - D[i]); o.push([lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f), s]); } for (let k = 0; k < n; k++) { const a = o[Math.max(0, k - 1)], c = o[Math.min(n - 1, k + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; o[k].push((c[0] - a[0]) / l, (c[1] - a[1]) / l); } o.L = L; return o; }

function viaduct(S, lights, decks, pts, o) {
  const p = path(pts, o.step || 30), ox = p[p.length >> 1][0], oz = p[p.length >> 1][1], b = new Builder(), y = p.map(q => o.y(q[2] / p.L, q[2], q[0], q[1])), at = (i, dy, t) => V(p[i][0] - ox - p[i][4] * t, y[i] + dy, p[i][1] - oz + p[i][3] * t), w = o.w / 2, dp = o.depth || 2;
  for (let i = 0; i < p.length - 1; i++) {
    const j = i + 1; b.color(o.road || ASPH, 2); b.quad(at(i, 0, -w), at(i, 0, w), at(j, 0, w), at(j, 0, -w)); b.color(o.col || CONC, o.mat ?? 2); const iw = w * (o.inset ?? 0.55);
    b.quad(at(i, 0, w), at(i, -0.8, w), at(j, -0.8, w), at(j, 0, w)); b.quad(at(i, -0.8, -w), at(i, 0, -w), at(j, 0, -w), at(j, -0.8, -w)); b.quad(at(i, -0.8, w), at(i, -dp, iw), at(j, -dp, iw), at(j, -0.8, w)); b.quad(at(i, -dp, -iw), at(i, -0.8, -w), at(j, -0.8, -w), at(j, -dp, -iw)); b.quad(at(i, -dp, iw), at(i, -dp, -iw), at(j, -dp, -iw), at(j, -dp, iw));
    for (const t of [-w, w]) b.beam(at(i, 0.45, t), at(j, 0.45, t), 0.3, 0.9); if (o.median) b.beam(at(i, 0.45, 0), at(j, 0.45, 0), 0.5, 0.9);
    if (o.truss) { b.color(o.col, 1); for (const t of [-w, w]) { b.beam(at(i, 1, t), at(j, 1, t), 0.7, 0.8); b.beam(at(i, -o.truss, t), at(j, -o.truss, t), 0.7, 0.8); b.beam(at(i, i & 1 ? 1 : -o.truss, t), at(j, i & 1 ? -o.truss : 1, t), 0.6, 0.6); b.beam(at(i, 1, t), at(i, -o.truss, t), 0.45, 0.45); } b.color(ASPH, 2); b.beam(at(i, -o.truss + 0.5, 0), at(j, -o.truss + 0.5, 0), o.w - 1, 0.7); }
    if (o.hump) { const h0 = o.hump(p[i][2] / p.L), h1 = o.hump(p[j][2] / p.L); if (h0 > 0 || h1 > 0) { b.color(o.col, 1); for (const t of [-w, w]) { b.beam(at(i, 1 + h0, t), at(j, 1 + h1, t), 1, 1.1); b.beam(at(i, 1, t), at(i, 1 + h0, t), 0.6, 0.6); b.beam(at(i, 1 + (i & 1 ? h0 : 0), t), at(j, 1 + (i & 1 ? 0 : h1), t), 0.6, 0.6); } if (i % 2 === 0 && h0 > 6) b.beam(at(i, 1 + h0, -w), at(i, 1 + h0, w), 0.8, 1); } }
  }
  b.color(o.pierCol || CONC, 2); let last = -1e9; for (let i = 0; i < p.length; i++) { const sp = o.span(p[i][2] / p.L); if (p[i][2] - last < sp) continue; last = p[i][2]; const g = o.ground(p[i][0], p[i][1]), top = y[i] - (o.truss || dp); if (top - g < 1.5) continue; const yaw = Math.atan2(p[i][3], p[i][4]); if (o.twin) for (const t of [-w * 0.6, w * 0.6]) b.box(at(i, 0, t).x, g - 6, at(i, 0, t).z, o.pw * 1.1, top - g + 6, o.pw, yaw, 0.96, false); else b.box(at(i, 0, 0).x, g - 6, at(i, 0, 0).z, w * (o.pierW || 0.8), top - g + 6, o.pw, yaw, 1.12, false); }
  if (o.lamp) for (let i = 0; i < p.length; i += Math.max(1, Math.round(o.lamp / (o.step || 30)))) { const t = o.median ? 0 : (i & 1 ? w : -w), q = at(i, 9.5, t); b.color(STEEL, 1); b.tube(at(i, 0, t), q, 0.1, 3); lights.push([ox + q.x, q.y, oz + q.z, 1, 0.8, 0.52, 0.5, 0]); }
  for (const l of o.lane || []) { const L = p.map((q, i) => { const v = at(i, l.dy || 0, l.t); return [ox + v.x, v.y, oz + v.z]; }); decks.roads.push({ pts: l.back ? L.reverse() : L, hw: l.hw, lanes: l.lanes }); }
  if (o.portal) { b.color(CONC, 2); for (let i = 1, s = 0; i < p.length; i++) { s += p[i][2] - p[i - 1][2]; if (s < o.portal) continue; s = 0; const g = o.ground(p[i][0], p[i][1]), yaw = Math.atan2(p[i][3], p[i][4]); if (y[i] - g < 3) continue; for (const t of [-w - 1.3, w + 1.3]) b.box(at(i, 0, t).x, g - 3, at(i, 0, t).z, 1.7, y[i] - g + 3, 2, yaw); b.beam(at(i, -dp - 0.7, -w - 1.3), at(i, -dp - 0.7, w + 1.3), 1.7, 1.6); } }
  S.add(b, ox, 0, oz, { far: o.far || 30000 });
  // coarse grid of path points for deck height queries
  const cell = 200, G = new Map(); p.forEach((q, i) => { const k = `${Math.floor(q[0] / cell)},${Math.floor(q[1] / cell)}`; if (!G.has(k)) G.set(k, []); G.get(k).push(i); });
  const near = (x, z) => { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); let bi = -1, bd = 1e9; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const i of G.get(`${cx + a},${cz + c}`) || []) { const d = (p[i][0] - x) ** 2 + (p[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
  decks.push({ kind: o.kind, box: [Math.min(...p.map(q => q[0])) - 30, Math.min(...p.map(q => q[1])) - 30, Math.max(...p.map(q => q[0])) + 30, Math.max(...p.map(q => q[1])) + 30], test(x, z) { if (x < this.box[0] || z < this.box[1] || x > this.box[2] || z > this.box[3]) return null; const i = near(x, z); if (i < 0) return null; const dx = x - p[i][0], dz = z - p[i][1], s = dx * p[i][3] + dz * p[i][4], t = -dx * p[i][4] + dz * p[i][3]; if (Math.abs(t) > w + 4 || Math.abs(s) > 40) return null; const j = clamp(i + (s > 0 ? 1 : -1), 0, p.length - 1); return lerp(y[i], y[j], Math.min(1, Math.abs(s) / 30)); },
    solid(x, yy, z) { const d = this.test(x, z); if (d === null) return false; const i = near(x, z), t = Math.abs(-(x - p[i][0]) * p[i][4] + (z - p[i][1]) * p[i][3]); const h = o.hump ? o.hump(p[i][2] / p.L) : 0; return t < w + 0.6 && ((yy < d + 1.2 && yy > d - (o.truss || dp) - 1) || (h > 0 && t > w - 1.5 && yy < d + h + 1 && yy > d)); } });
}

function bayEast(S, ground, lights, decks, br) {
  // self-anchored suspension span with a single white tower, then the skyway
  const E = br.filter(q => q[0] === 'bay' && q[3].some(p => p[0] > 5500)).map(q => q[3][0][0] < q[3][q[3].length - 1][0] ? q[3] : q[3].slice().reverse()); if (E.length < 2) return; const W = 0xe4e3de;
  const y = (k, s) => s < 760 ? 58 - s * 0.006 : lerp(53.5, 5.5, smooth(0, 1, clamp((s - 760) / 2350, 0, 1)));
  const mean = q => q.reduce((a, p) => a + p[1], 0) / q.length, north = mean(E[0]) < mean(E[1]) ? E[0] : E[1];
  for (const pts of E) viaduct(S, lights, decks, pts, { lane: [{ t: 0, hw: 12.6, lanes: 5, back: pts === north }], kind: 'be', w: 26, depth: 6, inset: 0.45, col: W, pierCol: W, y, ground, span: k => k < 0.13 ? 900 : k < 0.8 ? 158 : 70, pw: 5, pierW: 0.9, lamp: 60, far: 45000 });
  const cx = 5417, cz = -3914, F = frame(cx, cz, cx + 0.93, cz - 0.367), P = F.P, b = new Builder(); b.color(W, 0, 1); const lt = q => 4.4 - 2.4 * q;
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let k = 0; k < 8; k++) { const y0 = 4 + 156 * k / 8, y1 = 4 + 156 * (k + 1) / 8; b.beam(P(a * lt(k / 8) * 0.8, y0, c * lt(k / 8)), P(a * lt((k + 1) / 8) * 0.8, y1, c * lt((k + 1) / 8)), 3.4 - k * 0.12, 3.4 - k * 0.12, P(1, 0)); }
  for (let q = 60; q < 156; q += 6) { const k = (q - 4) / 156; b.box(0, q, 0, lt(k) * 2, 1.6, lt(k) * 2, F.yaw); } b.box(0, 158, 0, 7, 5, 9, F.yaw); b.color(CONC, 2); b.box(0, -6, 0, 26, 11, 26, F.yaw);
  const cable = (s1, h1, t1, n) => { for (const d of [-1, 1]) { let p = P(0, 160, d * 1.5); for (let i = 1; i <= n; i++) { const k = i / n, q = P(s1 * k, lerp(160, h1, k) - 46 * (s1 / 385) ** 2 * 4 * k * (1 - k) * 0.6, lerp(1.5, t1, Math.pow(k, 0.55)) * d); b.color(W, 0, 1); b.tube(p, q, 0.42, 6); if (i > 1 && q.y > 60 && i < n) { b.tube(q, V(q.x, 56, q.z), 0.07, 3); } lights.push([cx + q.x, q.y + 0.8, cz + q.z, 1, 0.95, 0.85, 0.16, 0]); p = q; } } };
  cable(385, 57, 41, 26); cable(-180, 58, 41, 14); lights.push([cx, 165, cz, 1, 0.08, 0.04, 9, 1.5]); S.add(b, cx, 0, cz, { far: 50000 });
}

export function buildBridges(engine, S, lights, list, ground) {
  const decks = []; decks.roads = []; const gg = goldenGate(S, ground, lights, decks); bayWest(S, ground, lights, decks); bayEast(S, ground, lights, decks, list);
  const mid = (a, c) => { const p = path(a, 60), q = path(c, 60); if (Math.hypot(p[0][0] - q[0][0], p[0][1] - q[0][1]) > Math.hypot(p[0][0] - q[q.length - 1][0], p[0][1] - q[q.length - 1][1])) q.reverse(); return p.map((u, i) => { const v = q[Math.round(i / (p.length - 1) * (q.length - 1))]; return [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; }); };
  const get = k => list.filter(q => q[0] === k).map(q => q[3]); const [sm1, sm2] = get('smh'), [r1, r2] = get('rsr'), [d1, d2] = get('dum');
  // San Mateo: long trestle, then the high steel span over the ship channel
  if (sm2) viaduct(S, lights, decks, mid(sm1, sm2), { lane: [{ t: 6.7, hw: 6.4, lanes: 3 }, { t: -6.7, hw: 6.4, lanes: 3, back: true }], kind: 'sm', w: 27, depth: 2.6, step: 45, y: k => 7.5 + 38 * smooth(0.55, 0.76, k) * smooth(1.0, 0.86, k), ground, span: k => k < 0.6 ? 27 : k > 0.74 && k < 0.84 ? 200 : 88, pw: 3, median: true, lamp: 180, far: 32000 });
  // Richmond–San Rafael: the double-deck "roller coaster" truss
  if (r2) viaduct(S, lights, decks, mid(r1, r2), { lane: [{ t: 0, hw: 6.2, lanes: 2 }, { t: 0, dy: -8.15, hw: 5.9, lanes: 2, back: true }], kind: 'rs', w: 13, depth: 1, step: 24, truss: 9, col: 0x7b8582, mat: 1, y: k => 17 + 46 * Math.max(smooth(0.2, 0.36, k) * smooth(0.52, 0.42, k), smooth(0.48, 0.6, k) * smooth(0.8, 0.66, k)) + 6 * Math.sin(Math.PI * k), hump: k => { const h = c => { const d = Math.abs(k - c) * 6500; return d < 326 ? 9 + 15 * Math.max(Math.exp(-(((d - 163) / 46) ** 2)), 0) : 0; }; return Math.max(h(0.39), h(0.63)); }, ground, span: k => (k > 0.33 && k < 0.45) || (k > 0.57 && k < 0.69) ? 326 : 92, pw: 6, twin: true, lamp: 240, far: 32000 });
  if (d2) viaduct(S, lights, decks, mid(d1, d2), { lane: [{ t: 6.5, hw: 6.1, lanes: 3 }, { t: -6.5, hw: 6.1, lanes: 3, back: true }], kind: 'du', w: 26, depth: 3, step: 40, y: k => 8 + 21 * smooth(0.12, 0.42, k) * smooth(0.95, 0.62, k), ground, span: () => 60, pw: 3, lamp: 160, far: 22000 });
  return { decks, gg, roads: decks.roads, deck(x, z) { for (const d of decks) { if (d.box && (x < d.box[0] || z < d.box[1] || x > d.box[2] || z > d.box[3])) continue; const y = d.test(x, z); if (y !== null) return y; } return null; }, hit(x, y, z) { if (y > 235) return false; for (const d of decks) if ((!d.box || (x > d.box[0] && z > d.box[1] && x < d.box[2] && z < d.box[3])) && d.solid(x, y, z)) return d.kind; return false; } };
}
