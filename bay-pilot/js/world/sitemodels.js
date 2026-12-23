import { V } from './builder.js';
import { rng, lerp } from '../core/geo.js';

// Models of the port and of what stands along streets and shores. Metres; the origin is on the
// ground (ships and boats: on the water line), +z looks along the heading.

// smooth skin over a grid of points P[i][j]; col(i, j) sets the colour of a panel
function sheet(b, P, col = null, flip = false) {
  const n = P.length, m = P[0].length, N = P.map((r, i) => r.map((q, j) => { const u = V().subVectors(P[Math.min(n - 1, i + 1)][j], P[Math.max(0, i - 1)][j]), v = V().subVectors(r[Math.min(m - 1, j + 1)], r[Math.max(0, j - 1)]), k = u.cross(v); if (flip) k.negate(); return k.lengthSq() > 1e-12 ? k.normalize() : k.set(0, 1, 0); }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { if (col) col(i, j); const a = P[i][j], c = P[i + 1][j], d = P[i + 1][j + 1], e = P[i][j + 1], A = N[i][j], C = N[i + 1][j], D = N[i + 1][j + 1], E = N[i][j + 1]; if (flip) b.tri(a, e, d, A, E, D).tri(a, d, c, A, D, C); else b.tri(a, c, d, A, C, D).tri(a, d, e, A, D, E); }
}
// a hull from stations [z, half width at the deck, at the water, deck height, how far the foot of the bow or stern stands back]
function hull(b, S, bands, depth = -2.5) { // bands: [height, colour] from the deck down
  for (const s of [-1, 1]) {
    const P = S.map(([z, wd, ww, h, back = 0]) => bands.map(([y]) => { const Y = y < 0 ? depth : Math.min(y, 1) * h, t = Math.max(0, Y / h), w = lerp(ww, wd, t ** 1.6) * (Y < 0 ? 0.96 : 1); return V(s * Math.max(w, 0.02), Y, z - Math.sign(z) * back * (1 - t)); }));
    sheet(b, P, (i, j) => b.color(bands[j][1], 0), s < 0);
  }
  const [a, z] = [S[0], S[S.length - 1]]; b.color(bands[0][1], 0); // flat stern
  for (let j = 0; j < bands.length - 1; j++) { const q = k => { const y = bands[k][0], Y = y < 0 ? depth : Math.min(y, 1) * a[3], t = Math.max(0, Y / a[3]); return [lerp(a[2], a[1], t ** 1.6), Y, a[0] - Math.sign(a[0]) * (a[4] || 0) * (1 - t)]; }, [w0, y0, z0] = q(j), [w1, y1, z1] = q(j + 1); b.color(bands[j][1], 0); b.quad(V(-w0, y0, z0), V(w0, y0, z0), V(w1, y1, z1), V(-w1, y1, z1)); } void z;
}
const deckOf = (b, S, dy = 0) => { for (let i = 0; i < S.length - 1; i++) { const [z0, w0, , h0] = S[i], [z1, w1, , h1] = S[i + 1]; b.quad(V(-w0, h0 + dy, z0), V(-w1, h1 + dy, z1), V(w1, h1 + dy, z1), V(w0, h0 + dy, z0)); } };

// ---- container ship; returns the stacks standing on it: x y z heading | colour, code
const BOX = { red: [.30, .035, .028], maroon: [.20, .032, .028], blue: [.030, .085, .22], navy: [.016, .034, .085], green: [.030, .15, .075], orange: [.44, .13, .025], grey: [.24, .25, .26], white: [.52, .52, .50], brown: [.17, .075, .040], teal: [.040, .19, .21], pink: [.55, .06, .20], sky: [.16, .30, .42], yellow: [.50, .34, .05] };
const LINES = [['green', 'green', 'green', 'maroon', 'white', 'grey', 'blue'], ['pink', 'pink', 'red', 'orange', 'white', 'maroon', 'navy'], ['white', 'orange', 'blue', 'grey', 'maroon', 'white'], ['navy', 'blue', 'orange', 'red', 'grey', 'brown', 'sky'], ['yellow', 'white', 'red', 'orange', 'blue', 'grey'], ['white', 'white', 'grey', 'white', 'blue']];
const HULLS = [0x1d4a33, 0x8c1a4e, 0x22303f, 0x18222e, 0x2a2523, 0x3a4c60, 0x141a22];
export function cargoShip(b, L, W, look = 0, seed = 1) {
  const R = rng(seed + 7), H = Math.min(15.5, 7 + L / 40), a = -L / 2, W2 = W / 2, z = t => a + L * t, out = [], big = L > 285;
  const S = [[z(0), W2 * .90, W2 * .30, H, 5], [z(.03), W2 * .97, W2 * .62, H, 3], [z(.08), W2, W2 * .86, H], [z(.16), W2, W2, H], [z(.50), W2, W2, H], [z(.74), W2, W2, H], [z(.82), W2 * .985, W2 * .86, H + .4], [z(.88), W2 * .91, W2 * .60, H + 1.2], [z(.93), W2 * .75, W2 * .34, H + 2.4, 1.5], [z(.965), W2 * .52, W2 * .15, H + 3, 3], [z(.99), W2 * .24, W2 * .05, H + 3.3, 5.5], [z(1), W2 * .05, .1, H + 3.5, 7]];
  const hc = HULLS[look % HULLS.length], red = 0x7a2a22; hull(b, S, [[1, hc], [.72, hc], [.44, hc], [2.0 / H, hc], [1.6 / H, 0xd8d8d4], [1.35 / H, red], [0, red], [-1, red]]);
  b.color(look === 6 ? 0x8e3c2c : 0x5a4038, 2); deckOf(b, S); // bulwark round the bow, bulb
  b.color(hc, 0); for (const s of [-1, 1]) for (let i = 7; i < S.length - 1; i++) { const [z0, w0, , h0] = S[i], [z1, w1, , h1] = S[i + 1]; for (const f of [0, 1]) { const q = [V(s * w0, h0, z0), V(s * w1, h1, z1), V(s * w1, h1 + 1.3, z1), V(s * w0, h0 + 1.3, z0)]; if ((s > 0) !== !!f) b.quad(q[0], q[1], q[2], q[3]); else b.quad(q[3], q[2], q[1], q[0]); } }
  b.color(red, 0); b.loft(Array.from({ length: 6 }, (_, i) => { const t = i / 5, r = 2.6 * Math.sqrt(Math.max(.02, 1 - t * t)); return Array.from({ length: 8 }, (_, k) => V(Math.sin(k * Math.PI / 4) * r * .8, -1.1 + Math.cos(k * Math.PI / 4) * r, z(.945) + t * 8)); }));
  const house = (at, len, decks, w) => { // bridge block with rows of windows, wings and mast
    const y0 = H, h = 2.75; b.color(0xe9e8e2, 0); b.box(0, y0, at, w, decks * h, len); b.color(0x1b2329, 3); for (let i = 0; i < decks - 1; i++) { const y = y0 + i * h + 1.35; b.box(0, y, at + len / 2 + .03, w * .86, .75, .1, 0, 1, false); b.box(0, y, at - len / 2 - .03, w * .8, .75, .1, 0, 1, false); for (const s of [-1, 1]) b.box(s * (w / 2 + .03), y, at, .1, .75, len * .7, 0, 1, false); }
    const t = y0 + decks * h; b.color(0xf0efe9, 0); b.box(0, t, at + len * .16, W + 1.2, .45, len * .42); for (const s of [-1, 1]) b.box(s * (W2 + .55), t + .45, at + len * .16, .12, 1.1, len * .42); b.box(0, t + .45, at + len * .1, w * .82, 2.9, len * .5); b.color(0x10161b, 3); b.box(0, t + 1.35, at + len * .1, w * .83, 1.15, len * .51, 0, 1, false); b.color(0xe9e8e2, 0); b.box(0, t + 3.35, at + len * .1, w * .86, .25, len * .56);
    b.color(0xdcdcd6, 1); b.tube(V(0, t + 3.4, at), V(0, t + 12, at - .6), .35, 6); b.box(0, t + 9.2, at, 4.6, .35, .5); b.box(0, t + 6.6, at + .4, 3.2, .3, .4); for (const s of [-1, 1]) { b.color(0xd2551c, 0); b.box(s * (w / 2 + 1.2), y0 + 5.2, at - len * .1, 2.2, 2.4, 7.4, 0, .84); b.color(0x9a9d9e, 1); b.tube(V(s * (w / 2 + .2), y0 + 8.6, at - len * .3), V(s * (w / 2 + 2.6), y0 + 8, at - len * .3), .14); b.tube(V(s * (w / 2 + .2), y0 + 8.6, at + len * .1), V(s * (w / 2 + 2.6), y0 + 8, at + len * .1), .14); } return t; };
  const funnel = (at, h) => { b.color(0xdedcd4, 0); b.box(0, H, at, W * .42, h * .55, 12); b.color(hc, 0); b.box(0, H + h * .55, at, W * .20, h * .33, 9); b.color(0xe8e6de, 0); b.box(0, H + h * .70, at, W * .204, h * .08, 9.1); b.color(0x15181a, 0); b.box(0, H + h * .88, at, W * .19, h * .05, 8.4); for (const x of [-1.6, 0, 1.6]) b.tube(V(x, H + h * .9, at), V(x, H + h, at - 1), .45, 6); };
  let holes;
  if (look === 6) { house(z(.075), 14, 7, W * .74); funnel(z(.03), 26); holes = []; b.color(0x9b4a34, 2); for (let i = 0; i < 7; i++) b.box(0, H, z(.17 + i * .103), W * .62, 2.1, L * .075); b.color(0x6e2f22, 0); for (let i = 0; i < 7; i++) b.box(0, H + 2.1, z(.17 + i * .103), W * .60, .5, L * .073); b.color(0xc8a23a, 1); for (let i = 0; i < 4; i++) { const q = z(.22 + i * .206); b.tube(V(0, H, q), V(0, H + 17, q), 1.1, 8); b.box(0, H + 15.5, q, 3.4, 3, 3.6); b.tube(V(0, H + 17, q), V(0, H + 20, q + 19), .45, 5); b.tube(V(0, H + 23, q), V(0, H + 20, q + 19), .1, 4); } }
  else if (big) { house(z(.665), 13, 9, W * .70); funnel(z(.235), 33); holes = [[.635, .697], [.205, .262]]; } else { house(z(.17), 15, 9, W * .72); funnel(z(.115), 32); holes = [[.075, .205]]; }
  if (look !== 6) { const pitch = 14.4, P = LINES[look % LINES.length], rows = Math.floor((W - 1.2) / 2.52); let c0 = 0;
    for (let q = z(.035) + 6; q < z(.885) - 6; q += pitch) {
      const t = (q - a) / L; if (holes.some(([u, v]) => q + 6.8 > z(u) && q - 6.8 < z(v))) { c0 = 0; continue; } const w = t > .8 ? 1 - ((t - .8) / .2) ** 2 * .55 : t < .06 ? .94 : 1, n = Math.max(3, Math.floor(rows * w)); b.color(0x54483f, 2); b.box(0, H, q, n * 2.52, 1.5, 12.6);
      const top = 1 + Math.round((big ? 4.6 : 3.9) * (t > .74 ? 1 - (t - .74) * 2.6 : 1) + (R() - .5) * 1.6), base = R() * P.length;
      for (let i = 0; i < n; i++) { const h = Math.max(0, Math.min(6, top - (R() < .22 ? 1 : 0) - (R() < .06 ? 2 : 0))); if (!h) continue; const c = BOX[R() < .72 ? P[Math.floor(base + R() * 2.6) % P.length] : Object.keys(BOX)[Math.floor(R() * 13)]], k = .82 + .3 * R(); out.push((i - (n - 1) / 2) * 2.52, H + 1.5, q, 0, c[0] * k, c[1] * k, c[2] * k, h + R() * .98); }
      if (c0++) { b.color(0x8d9296, 1); const l = n * 2.52, zz = q - pitch / 2; for (const y of [H + 2.4, H + 5, H + 7.6]) b.box(0, y, zz, l, .28, .9); for (let i = 0; i <= 6; i++) b.box((i / 6 - .5) * l, H, zz, .35, 7.8, .5, 0, 1, false); } } }
  b.color(0xe6e4dc, 1); b.tube(V(0, H + 3, z(.955)), V(0, H + 17, z(.95)), .35, 6); b.box(0, H + 12, z(.95), 3, .3, .3); b.color(0x3a3f43, 1); for (const s of [-1, 1]) b.box(s * W2 * .3, H + 2.4, z(.935), 2.2, 1.8, 3.4);
  return new Float32Array(out);
}
// lines from ship to quay; side: +1 when the quay lies to +x
export function moorings(b, L, W, side) { const H = Math.min(15.5, 7 + L / 40); b.color(0x9c9484, 0); for (const [f, g, w] of [[.955, 1.09, .5], [.93, .84, .72], [.04, -.09, .9], [.07, .17, .98]]) b.tube(V(side * W / 2 * w, H, (f - .5) * L), V(side * (W / 2 + 5), 3.6, (g - .5) * L), .055, 4); }

// ---- ship-to-shore gantry crane, +z towards the water
export function shoreCrane(b, down, c1, c2) {
  const G = 15.2, T = 42, A = 72, B = (p, q, w, h) => b.beam(V(...p), V(...q), w, h, V(1, 0, 0)), P = (x, y, z, r = .5, n = 7) => (q) => b.tube(V(x, y, z), V(...q), r, n);
  b.color(0x2a2d30, 1); for (const x of [-9, 9]) for (const z of [-G, G]) { b.box(x, .15, z, 7.4, 1.1, 1.0); for (let i = -3; i <= 3; i += 2) b.lathe(x + i, z, [[.42, .02], [.42, .75]], 8); }
  b.color(c1, 1); for (const x of [-9, 9]) { const X = x * .84; for (const z of [-G, G]) { b.box(x, 1.2, z, 4.6, 1.3, 1.3); B([x, 2.2, z], [X, T, z], 1.7, 1.9); } B([x * .96, 14.5, -G], [x * .96, 14.5, G], 1.5, 2.2); B([X, T, -G], [X, T, G], 1.4, 1.9); P(x * .95, 15.5, -G)([X, T - 1, G * .9]); P(x * .955, 14.4, G)([x * .99, 2.6, G * .15]); }
  for (const z of [-G, G]) { B([-9, 2.6, z], [9, 2.6, z], 1.5, 1.9); B([-7.8, T, z], [7.8, T, z], 1.6, 2.4); } P(-8.3, 25, -G, .38)([8.3, 25, -G]); P(-8.3, 25, -G, .3)([7.7, T, -G]); P(8.3, 25, -G, .3)([-7.7, T, -G]);
  for (const s of [-1, 1]) { P(s * 7.6, T, G, .62)([s * 2.2, A, G - 4]); P(s * 7.6, T, -G, .42)([s * 2.2, A, G - 4]); P(s * 2.2, A, G - 4, .22)([s * 3.4, T + 4, -36]); } B([-3, A, G - 4], [3, A, G - 4], 1.2, 1.6); B([-5, A - 14, G - 2], [5, A - 14, G - 2], .7, .9);
  const hinge = V(0, T + 3.4, G + 3), dir = down ? V(0, .012, 1).normalize() : V(0, .985, .17).normalize(), up = V().crossVectors(dir, V(1, 0, 0)), Q = (x, d, y = 0) => V(x, hinge.y + dir.y * d + up.y * y, hinge.z + dir.z * d + up.z * y);
  b.color(c2, 1); for (const s of [-3.4, 3.4]) { b.beam(V(s, T + 3.4, -38), V(s, T + 3.4, G + 3), 1.2, 2.5); b.beam(Q(s, 0), Q(s, 46), 1.15, 2.4, up); b.beam(Q(s, 46), Q(s, 62), 1.0, 1.7, up); }
  for (let z = -36; z < G; z += 9) b.box(0, T + 3.6, z, 6.4, .7, .7); for (let d = 4; d < 62; d += 8) b.beam(Q(-3.4, d, .3), Q(3.4, d, .3), .7, .7, up); b.beam(Q(-4.2, 62), Q(4.2, 62), 1.3, 1.6, up);
  b.color(c1, 1); for (const s of [-1, 1]) { const pin = V(s * 2.2, A, G - 4); if (down) { b.beam(pin, Q(s * 3.2, 27, 1), .28, .5); b.beam(pin, Q(s * 3.2, 55, 1), .28, .5); } else { b.beam(pin, Q(s * 3.2, 20, 1), .28, .5); b.beam(Q(s * 3.2, 20, 1.4), Q(s * 3.2, 48, 2.6), .28, .5, up); } }
  b.color(0xdfe2e2, 1); b.box(0, T + 4.7, -25, 9.4, 6.2, 17); b.color(0x9aa1a5, 1); b.box(0, T + 10.9, -25, 9.8, .3, 17.4); b.color(0x1b2329, 3); for (const s of [-1, 1]) b.box(s * 4.72, T + 7, -25, .06, 1.1, 12, 0, 1, false); b.color(c2, 1); b.box(0, T + 4.7, -11, 5, 3.4, 6);
  const tz = down ? G + 21 : -4; b.color(0x8a3024, 1); b.box(0, T + 1.2, tz, 6.2, .9, 6.4); b.color(0xe8e8e4, 0); b.box(2.4, T - 2.1, tz + 2.6, 2.3, 2.6, 3.2); b.color(0x11181d, 3); b.box(2.4, T - 1.6, tz + 2.75, 2.36, 1.5, 3.1, 0, 1, false); // trolley, cab, spreader on its ropes
  const sy = down ? 24 : 34; b.color(0xd9a21c, 1); b.box(0, sy, tz, 12.2, .55, .9); b.box(0, sy + .5, tz, 5, .5, 2.2); b.color(0x3a3d40, 1); for (const [x, z] of [[-2.2, -1], [2.2, -1], [2.2, 1], [-2.2, 1]]) b.tube(V(x, sy + .9, tz + z), V(x, T + 1.2, tz + z), .035, 4);
  b.color(0xb9bdbf, 1); for (const s of [-1, 1]) { const x = s * 5.1; b.box(x, T + 2.0, -10, .9, .1, 54); for (const y of [2.6, 3.1]) b.tube(V(x + s * .45, T + y, -37), V(x + s * .45, T + y, G + 2), .035, 4); b.tube(Q(x + s * .3, 0, .4), Q(x + s * .3, 60, .4), .035, 4); }
  for (let i = 0; i < 9; i++) { const y0 = 2 + i * 4.4, f = i & 1 ? 1 : -1; b.beam(V(8.9 - i * .15, y0, -G - 1.8 + f * 1.9), V(8.9 - i * .15, y0 + 4.4, -G - 1.8 - f * 1.9), .9, .16, V(1, 0, 0)); b.tube(V(9.3 - i * .15, y0 + 1, -G - 1.8 + f * 1.9), V(9.3 - i * .15, y0 + 5.4, -G - 1.8 - f * 1.9), .03, 4); }
  b.color(0xf6efdc, 5); for (const z of [-30, -12, 6]) for (const s of [-1, 1]) b.box(s * 4.6, T + 1.7, z, .7, .25, .5, 0, 1, false); if (down) for (const d of [14, 34, 56]) for (const s of [-1, 1]) { const q = Q(s * 4.3, d); b.box(q.x, q.y - 1.5, q.z, .7, .25, .5, 0, 1, false); }
}

// ---- lattice tower for high voltage, 34 m high with 5 m arms; scaled for the other lines
export function pylon(b, near) {
  b.color(0x9fa5a6, 1); const n = near ? 4 : 3, r = near ? .075 : .13, W = y => y < 21 ? lerp(3.3, 1.05, y / 21) : lerp(1.05, .55, (y - 21) / 11), K = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (k, y) => V(K[k & 3][0] * W(y), y, K[k & 3][1] * W(y)), T = (p, q, w = r) => b.tube(p, q, w, n);
  for (let k = 0; k < 4; k++) { T(at(k, 0), at(k, 21), r * 1.7); T(at(k, 21), at(k, 32), r * 1.4); T(at(k, 32), V(0, 34, 0), r); }
  const L = near ? [0, 5.5, 10.4, 14.6, 18.1, 21, 23.4, 25.6, 27.8, 30, 32] : [0, 10.4, 21, 32]; for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < 4; k++) { T(at(k, L[i]), at(k + 1, L[i + 1])); if (near || i < 2) T(at(k + 1, L[i]), at(k, L[i + 1])); if (near && i) T(at(k, L[i]), at(k + 1, L[i])); }
  for (const [y, l] of [[22.6, 4.3], [26.4, 5.1], [30.2, 4.3]]) for (const s of [-1, 1]) { const tip = V(s * l, y, 0); for (const z of [-1, 1]) { T(V(s * W(y), y, z * W(y)), tip); if (near) { T(V(s * W(y + 1.5), y + 1.5, z * W(y + 1.5)), tip); const m = V(s * lerp(W(y), l, .5), y, z * W(y) * .5); T(m, V(s * lerp(W(y + 1.5), l, .5), y + .75, z * W(y + 1.5) * .5)); } else if (z > 0) T(V(s * W(y + 1.5), y + 1.5, 0), tip); }
    if (near) { b.color(0x55606a, 1); T(tip, V(s * l, y - 1.6, 0), .11); b.color(0x9fa5a6, 1); } }
}
// ---- wooden pole, 11 m
export function pole(b) { b.color(0x5a4634, 2); b.tube(V(0, 0, 0), V(0, 11, 0), .16, 6); b.color(0x64503c, 2); b.box(0, 10.0, .16, 2.4, .13, .1); b.box(0, 8.9, .16, 1.7, .12, .1); b.color(0x7d8284, 1); for (const x of [-1.1, -.55, .55, 1.1]) b.tube(V(x, 10.1, .16), V(x, 10.35, .16), .05, 4); b.color(0x8f9596, 1); b.lathe(.42, .0, [[.24, 7.2], [.26, 7.3], [.26, 8.2], [.1, 8.35]], 8); }
// ---- tank of radius 1 and height 1, coloured by the place it stands in; stairs wind up round it
export function tank(b, near) {
  b.tint = true; b.color(0xffffff, 0); b.lathe(0, 0, [[1, -.05], [1, .97]], near ? 32 : 16); b.lathe(0, 0, [[1, .97], [.55, 1.035], [0, 1.07]], near ? 32 : 16); b.tint = false; if (!near) return; b.color(0xb9bcbc, 1);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 1.7, e = (i + 1) / 20 * 1.7, P = (q, r, y) => V(Math.sin(q) * r, y, Math.cos(q) * r); b.tube(P(a, 1.06, i / 20), P(e, 1.06, (i + 1) / 20), .06, 4); b.tube(P(a, 1.06, i / 20 + .09), P(e, 1.06, (i + 1) / 20 + .09), .02, 4); } for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, e = (i + 1) / 24 * 6.2832; b.tube(V(Math.sin(a) * .985, 1.05, Math.cos(a) * .985), V(Math.sin(e) * .985, 1.05, Math.cos(e) * .985), .02, 4); }
}
// ---- water tower: radius 1, height 1
export function waterTower(b) { b.color(0xc9d0d0, 1); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832, e = (k + 1) / 6 * 6.2832, P = (q, r, y) => V(Math.sin(q) * r, y, Math.cos(q) * r); b.tube(P(a, .98, 0), P(a, .86, .72), .18, 5); b.tube(P(a, .92, .36), P(e, .92, .36), .07, 4); b.tube(P(a, .98, 0), P(e, .92, .36), .05, 4); b.tube(P(e, .92, .36), P(a, .86, .7), .05, 4); } b.tube(V(0, 0, 0), V(0, .62, 0), .5, 8); b.color(0xe6e8e4, 0); b.lathe(0, 0, [[.05, .60], [.6, .63], [.92, .70], [1, .76], [1, .90]], 24); b.lathe(0, 0, [[1, .90], [.7, .965], [.15, 1], [0, 1.005]], 24); }
// ---- guyed or self-standing radio mast, 60 m, red and white
export function radioMast(b, near) {
  const n = 12, w = y => lerp(2.2, .5, y / 60), K = [0, 2.094, 4.189], at = (k, y) => V(Math.sin(K[k % 3]) * w(y), y, Math.cos(K[k % 3]) * w(y));
  for (let i = 0; i < n; i++) { b.color(i & 1 ? 0xe6e5e0 : 0xb8371f, 0); const y0 = i * 5, y1 = y0 + 5; for (let k = 0; k < 3; k++) { b.tube(at(k, y0), at(k, y1), .1, near ? 5 : 3); b.tube(at(k, y0), at(k + 1, y1), .045, 3); if (near) { b.tube(at(k + 1, y0), at(k, y1), .045, 3); b.tube(at(k, y0), at(k + 1, y0), .045, 3); } } }
  b.color(0xdadcda, 0); b.tube(V(0, 60, 0), V(0, 66, 0), .08, 4); if (!near) return; for (const [y, a] of [[34, .4], [42, 2.6], [47, 4.4], [51, 1.2]]) { const q = w(y) + .5; b.lathe(Math.sin(a) * q, Math.cos(a) * q, [[.02, y - .7], [.75, y - .5], [.75, y + .5], [.02, y + .7]], 10); } for (let k = 0; k < 6; k++) { const a = k * 1.047; b.box(Math.sin(a) * 1.5, 54, Math.cos(a) * 1.5, .3, 2.2, .18, a); }
}
// ---- mobile phone pole: 28 m with a crown of panels
export function floodMast(b) { b.color(0x9da2a4, 1); b.tube(V(0, 0, 0), V(0, 30, 0), .24, 7); b.lathe(0, 0, [[1.5, 28.9], [1.7, 29.0], [1.7, 29.15], [1.5, 29.2]], 12); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832; b.color(0x55595c, 1); b.box(Math.sin(a) * 1.75, 28.4, Math.cos(a) * 1.75, .62, .5, .4, a); b.color(0xfff4dc, 5); b.box(Math.sin(a) * 1.85, 28.33, Math.cos(a) * 1.85, .5, .1, .34, a); } }
// ---- street lamp; the lamp hangs at the origin's height of 9 m, the pole stands 1.7 m behind it
export function lamp(b) { b.color(0x8b9092, 1); b.tube(V(0, 0, 1.7), V(0, 8.4, 1.7), .085, 6); b.tube(V(0, 8.4, 1.7), V(0, 9.05, 1.1), .06, 5); b.tube(V(0, 9.05, 1.1), V(0, 9.12, .1), .055, 5); b.box(0, 0, 1.7, .34, .5, .34); b.color(0x6d7274, 1); b.box(0, 9.0, 0, .30, .14, .75); b.color(0xfff0d2, 5); b.box(0, 8.96, 0, .22, .05, .55); }
// ---- traffic signal; arm of the given length to +x, heads look to -z
export function signal(b, arm) {
  b.color(0x4b5154, 1); b.tube(V(0, 0, 0), V(0, 5.7, 0), .11, 6); b.tube(V(0, 5.4, 0), V(arm, 5.95, 0), .075, 5); b.box(0, 0, 0, .42, .3, .42); const head = (x, y) => { b.color(0x1c1f1f, 0); b.box(x, y, -.14, .36, 1.08, .24); b.box(x, y - .1, -.02, .62, 1.3, .03); [[.72, 0xff2a14], [.38, 0x5a3c06], [.05, 0x0b3f28]].forEach(([d, c], i) => { b.color(c, i ? 0 : 5); b.box(x, y + d, -.275, .24, .24, .03, 0, 1, false); }); };
  head(arm, 5.15); if (arm > 6) head(arm * .55, 4.95); head(0, 3.0); b.color(0xe8e8e4, 0); b.box(arm * .28, 5.0, -.1, 1.7, .42, .03); b.color(0x2e6b46, 0); b.box(arm * .28, 5.03, -.118, 1.6, .34, .02);
}

// ---- moored boats, 10 m long and 3.3 m wide
export function motorBoat(b, near) {
  const S = near ? [[-5, 1.5, 1.3, 1.0], [-3, 1.62, 1.45, 1.0], [0, 1.65, 1.42, 1.12], [2, 1.5, 1.1, 1.3], [3.6, 1.05, .6, 1.5, .4], [4.6, .5, .18, 1.62, .9], [5.1, .04, .04, 1.7, 1.3]] : [[-5, 1.5, 1.3, 1.0], [1, 1.62, 1.3, 1.2], [5.1, .04, .04, 1.7, 1.3]]; b.tint = true; hull(b, S, near ? [[1, 0xffffff], [.45, 0xffffff], [.12, 0xffffff], [-1, 0xffffff]] : [[1, 0xffffff], [-1, 0xffffff]], -.3); b.tint = false;
  b.color(0xe9e6dc, 0); deckOf(b, S, -.02); b.color(0xf7f6f2, 0); b.box(0, 1.05, .35, 2.5, .95, 4.6, 0, .86); b.color(0x12181c, 3); b.box(0, 1.35, .5, 2.42, .5, 4.7, 0, .93, false); b.color(0xf4f3ee, 0); b.box(0, 1.98, -.1, 2.2, .16, 3.6); if (!near) return; b.box(0, 2.14, -.5, 1.9, .55, 2.2, 0, .9); b.color(0x12181c, 3); b.box(0, 2.6, .55, 1.7, .4, .06, 0, .9, false); b.color(0x2c4f7c, 0); b.box(0, 3.5, -.6, 1.9, .06, 2.1); b.color(0xc8cacb, 1); for (const [x, z] of [[-.9, -1.5], [.9, -1.5], [-.9, .3], [.9, .3]]) b.tube(V(x, 2.6, z), V(x, 3.5, z), .025, 4); b.tube(V(-1.0, 1.95, 2.9), V(0, 2.25, 4.9), .02, 4); b.tube(V(1.0, 1.95, 2.9), V(0, 2.25, 4.9), .02, 4); b.color(0x8a6a48, 0); b.box(0, .85, -4.1, 2.5, .08, 1.7); }
export function sailBoat(b, near) {
  const S = near ? [[-5, 1.05, .6, 1.0, .5], [-3, 1.45, 1.2, .98], [-.5, 1.65, 1.42, 1.0], [2, 1.3, .98, 1.1], [3.8, .68, .4, 1.22, .3], [5, .04, .04, 1.32, 1.1]] : [[-5, 1.05, .6, 1.0, .5], [-.5, 1.65, 1.42, 1.0], [5, .04, .04, 1.32, 1.1]]; b.tint = true; hull(b, S, near ? [[1, 0xffffff], [.4, 0xffffff], [.1, 0xffffff], [-1, 0xffffff]] : [[1, 0xffffff], [-1, 0xffffff]], -.3); b.tint = false; b.color(0xe6e1d4, 0); deckOf(b, S, -.02);
  b.color(0xf5f4ef, 0); b.box(0, 1.0, .5, 1.75, .42, 3.8, 0, .8); b.color(0x2a4a78, 0); b.tube(V(0, 2.25, .8), V(0, 2.3, -3.4), .17, near ? 6 : 4); b.color(0xc4c8ca, 1); b.tube(V(0, 1, 1.1), V(0, 13.6, 1.1), .075, near ? 5 : 3); if (!near) return; b.color(0x14191c, 3); for (const s of [-1, 1]) b.box(s * .83, 1.12, .5, .04, .17, 2.8, 0, 1, false); b.color(0x9a9fa2, 1); b.tube(V(0, 13.5, 1.1), V(0, 1.35, 4.9), .014, 3); b.tube(V(0, 13.5, 1.1), V(0, 1.1, -4.9), .014, 3); for (const s of [-1, 1]) { b.tube(V(s * 1.45, 1.05, .9), V(s * .75, 7.6, 1.1), .012, 3); b.tube(V(s * .75, 7.6, 1.1), V(0, 13, 1.1), .012, 3); b.tube(V(0, 7.6, 1.1), V(s * .75, 7.6, 1.1), .03, 3); } b.color(0x6f5134, 0); b.box(0, .8, -3.2, 1.7, .06, 2.4); }
