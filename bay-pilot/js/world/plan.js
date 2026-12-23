// What every building looks like: which front it has, how its ground floor is laid out, its paint,
// its roof. Decided once, when the map data is unpacked, and kept in one number beside the building,
// so the plain box far away and the model near the eye show the same house. No imports: the data
// worker uses this file too.

// the squares of the two texture arrays (tools/build_facades.py)
export const F = { siding: 0, stucco: 1, shingle: 2, boards: 3, plaster: 4, victorian: 5, edwardian: 6, marina: 7, midcent: 8, ground: 9, aptbay: 10, aptbrick: 11, aptmodern: 12, shops: 13, office: 14, school: 15, metal: 16, docks: 17, windows: 18, doors: 19,
  gravel: 31, bitumen: 32, shingles: 33, slates: 34, clay: 35, ribbed: 36, pavers: 37 };
export const LAYERS = 38;
// for each wall square: bays and floors in it, size of one bay and floor in metres, where the first one begins, windows across and up
export const LAY = [[2, 2, 3.4, 2.9, 0, 0, 2, 2], [2, 2, 3.6, 2.9, 0, 0, 2, 2], [2, 2, 3.4, 2.9, 0, 0, 2, 2], [1, 1, 4.06, 4.06, 0, 0, 1, 1], [1, 1, 6, 6, 0, 0, 1, 1], [1, 2, 7.6, 3.2, 0, 0, 3, 2], [1, 2, 7.6, 3.1, 0, 0, 3, 2], [1, 2, 7.6, 3.1, 0, 0, 2, 2], [1, 2, 7.6, 3.1, 0, 0, 2, 2], [2, 4, 7.6, 3, 0, 0, 4, 4],
  [1, 2, 9.2, 3.1, 0, 0, 4, 2], [1, 2, 9, 3.2, 0, 0, 4, 2], [1, 2, 8.4, 3.1, 0, 0, 2, 2], [1, 4, 16, 4, 0, 0, 12, 4], [4, 2, 3, 3.7, 0, 0, 4, 2], [4, 2, 3.2, 4, 0, 0, 4, 2], [1, 1, 9, 9, 0, 0, 1, 1], [1, 1, 16, 8, 0, 0, 8, 1], [4, 4, 2, 2.2, 0, 0, 4, 4], [4, 4, 3, 3, 0, 0, 4, 4],
  [16, 10, 2.45, 3.95, 0, 0, 16, 10], [32, 12, 1.48, 3.95, 0, 0, 32, 24], [14, 8, 2.26, 3.95, 0, 0, 14, 8], [6, 6, 3.7, 3.7, .5, .5, 6, 6], [6, 6, 3.7, 3.7, .5, .5, 6, 6], [6, 6, 3.7, 3.7, .5, .5, 6, 6], [16, 12, 2.7, 3.6, 0, 0, 16, 12], [12, 12, 3.6, 3.6, 0, 0, 12, 12], [16, 8, 1.95, 3.9, 0, 0, 16, 8], [8, 12, 5.1, 3.4, 0, 0, 8, 12], [12, 12, 3.6, 3.6, 0, 0, 12, 12]];

// colours of painted walls, as the light sees them
export const PAINT = [[.70, .69, .65], [.66, .61, .50], [.61, .53, .39], [.52, .50, .46], [.41, .43, .45], [.47, .56, .61], [.32, .43, .52], [.49, .56, .43], [.35, .43, .31], [.65, .51, .37], [.60, .41, .32], [.61, .48, .26], [.68, .59, .35], [.50, .31, .24], [.34, .17, .13], [.33, .29, .25],
  [.17, .20, .24], [.50, .40, .47], [.41, .33, .25], [.57, .55, .50], [.73, .72, .70], [.21, .28, .27], [.54, .60, .61], [.67, .63, .55], [.09, .10, .11], [.39, .33, .24], [.48, .44, .36], [.54, .50, .42], [.63, .59, .52], [.36, .37, .36], [.66, .48, .43], [.29, .24, .19]];
const PALE = [0, 1, 2, 3, 19, 20, 23, 28, 1, 2, 9, 22, 5, 26, 12, 30, 27, 7], STONE = [1, 2, 3, 19, 23, 26, 27, 28], WORKS = [0, 3, 4, 19, 20, 26, 28, 29];
// the wall set of a house: with windows, without
export const SETS = [[0, 3], [1, 4], [2, 34], [11, 4]];
// how far the walls stand above a flat roof, by kind of building
export const RIM = [.25, .55, .7, .8, .9, 1.2, 1.2, .5];

// a whole-number hash that gives the same answer here and on the graphics card
export const mix32 = x => { x = Math.imul(x ^ x >>> 16, 0x45d9f3b); x = Math.imul(x ^ x >>> 16, 0x45d9f3b); return (x ^ x >>> 16) >>> 0; };
const pick = (t, v) => { for (let i = 0; i < t.length; i += 2) if ((v -= t[i]) < 0) return t[i + 1]; return t[t.length - 1]; };
const stream = s => { let r = s >>> 0; return () => (r = mix32(r + 0x9e3779b9 | 0)) / 4294967296; };

// what a building of style st and height h wears: front, ground floor, paint, wall set
function dress(st, h, area, R, x) {
  let A = 0, G = 15, S = 1, P = PALE[R() * PALE.length | 0];
  if (st === 0) { S = pick([.42, 0, .42, 1, .16, 2], R()); G = [0, 3, 5, 7][R() * 4 | 0]; A = S; if (R() < .3) P = R() * 32 | 0; if (P === 24) P = 15; }
  else if (st === 1) {   // the rows of the Sunset and the south are stucco, the old streets have bay windows
    A = pick(x < -3900 ? [.55, 7, .30, 8, .15, 6] : [.34, 5, .28, 6, .24, 7, .14, 8], R()); G = pick([.24, 0, .16, 1, .18, 3, .10, 4, .14, 5, .12, 6, .05, 7, .01, 2], R()); S = A === 5 ? 0 : 1; if (R() < .36) P = R() * 32 | 0; if (P === 24) P = 16;
  } else if (st === 2) { A = h > 21 ? pick([.45, 12, .25, 11, .3, 30], R()) : pick([.34, 10, .16, 6, .2, 12, .16, 11, .14, 1], R()); G = R() < .24 ? 8 + (R() * 4 | 0) : pick([.4, 1, .3, 4, .3, 6], R()); P = R() < .75 ? STONE[R() * 8 | 0] : R() * 24 | 0; if (A === 11) S = 3; }
  else if (st === 3) { A = h < 6.4 ? 4 : pick([.34, 14, .26, 15, .22, 4, .18, 11], R()); G = area < 2500 && R() < .8 ? 8 + (R() * 4 | 0) : 15; if (G === 15 && A === 4) A = R() < .5 ? 15 : 14; P = R() < .7 ? STONE[R() * 8 | 0] : R() * 32 | 0; if (A === 11) S = 3; }
  else if (st === 4) { A = R() < .5 ? 16 : 4; G = 14; P = R() < .85 ? WORKS[R() * 8 | 0] : R() * 32 | 0; }
  else if (st === 5) { A = h < 34 ? pick([.3, 14, .14, 11, .14, 23, .14, 25, .14, 30, .14, 24], R()) : pick([.16, 23, .13, 24, .13, 25, .14, 26, .12, 27, .1, 28, .1, 29, .12, 30], R()); G = 8 + (R() * 4 | 0); P = STONE[R() * 8 | 0]; if (A === 11) S = 3; }
  else { A = 20 + (R() * 3 | 0); P = 4; }
  return [A, G, P, S];
}
// Well-known places where the general rules would dress a building wrongly: x0, z0, x1, z1, rule.
// A rule answers null (nothing special), 0 (leave it out: a landmark model stands there) or
// { st, roof, h (metres, where the survey caught the bridge above), w: [front, ground floor, paint, wall set] }.
const LADY = [23, 22, 7, 9, 5, 2, 30], of = (L, r) => L[Math.min(L.length - 1, r * L.length | 0)];
const RULE = {
  out: () => 0,
  rock: (st, h, area, r) => ({ st: 3, w: [area > 2200 ? 15 : r < .5 ? 14 : 15, 15, of([23, 28, 19, 27], r), 1] }),          // Alcatraz: pale concrete with rows of windows
  ferry: () => ({ st: 3, w: [15, 15, 20, 1] }),                                                                              // grey stone
  air: (st, h, area, r) => h > 30 && area < 9000 ? null : st === 4 || area > 9000 && h > 28 ? { st: 4, w: [16, 14, of([20, 22, 0, 3], r), 1] } : { st: 3, w: [area < 1200 ? (r < .5 ? 14 : 4) : r < .8 ? 22 : 20, 15, of([20, 22, 3, 0, 29], r * 7 % 1), 1] }, // terminals and hangars
  barge: () => ({ st: 3, h: 9, w: [14, 15, 29, 1] }),                                                                         // the fire boats' floating station
  lady: (st, h, area, r, x, z) => ({ st: 1, roof: 1, w: [5, 1, LADY[Math.max(0, Math.min(6, (z - 388) / 7.2 | 0))], 0] }),   // the seven sisters on Alamo Square
};
const BOOK = [[3172, 18199, 3200, 18227, 'out'], [-513, -508, -437, -432, 'out'], [2313, -1726, 2337, -1702, 'out'], [-690, -5500, 90, -4900, 'rock'], [2240, -1840, 2500, -1640, 'ferry'], [2060, 16400, 5400, 19500, 'air'], [17300, 6600, 19300, 8300, 'air'], [17700, 4300, 19300, 5700, 'air'], [-1131, 388, -1114, 440, 'lady'], [2815, -1165, 2843, -1137, 'barge']];
export function book(st, x, z, h, area) { for (const [a, b, c, d, k] of BOOK) if (x >= a && x <= c && z >= b && z <= d) return RULE[k](st, h, area, mix32(Math.imul(Math.round(x), 19349663) ^ Math.imul(Math.round(z), 83492791)) / 4294967296, x, z); return null; }
// box: front 5 bits, ground floor 4, paint 5, wall set 2, roof cover 3, pitch 3, mirrored 1, trim 2, street above the foot of the walls 4 (0.3 m), chance 3
export function planBox(st, seed, x, z, w, d, h, roof, lift = 0, own = null) {
  const R = stream(mix32(Math.imul(seed + 1, 73856093) ^ Math.imul(Math.round(x * 4), 19349663) ^ Math.imul(Math.round(z * 4), 83492791))), rule = dress(st, h, w * d, R, x), [A, G, P, S] = own || rule;
  const cover = roof ? (R() < .72 ? 2 : 3) : st === 4 ? (R() < .55 ? 5 : R() < .5 ? 7 : 1) : pick([.4, 0, .35, 1, .25, 7], R());
  return (A | G << 5 | P << 9 | S << 14 | cover << 16 | (R() * 8 | 0) << 19 | (R() * 2 | 0) << 22 | (R() * 4 | 0) << 23 | Math.max(0, Math.min(15, Math.round(lift / 0.3))) << 25 | (R() * 8 | 0) << 29) >>> 0;
}
// wall of an irregular building: the same first 16 bits, trim 2, its place along the outline 5, courtyard 1, style 3, chance 5
export function planPoly(st, seed, x, z, h, area, own = null) { const R = stream(mix32(Math.imul(seed + 7, 73856093) ^ Math.imul(Math.round(x * 4), 19349663) ^ Math.imul(Math.round(z * 4), 83492791))), rule = dress(st, h, area, R, x), [A, G, P, S] = own || rule; return (A | G << 5 | P << 9 | S << 14 | (R() * 4 | 0) << 16 | st << 24 | (R() * 32 | 0) << 27) >>> 0; }
// how high a pitched roof rises over half the width of the house
export const pitch = k => .32 + .05 * (k >>> 19 & 7), lift = k => (k >>> 25 & 15) * .3;
// how the picture k fits a wall of W by H metres: bays and floors are whole; answers the scale and the start
export function fit(k, W, H, ox = 0, oy = 0) { const L = LAY[k], n = Math.max(1, Math.floor(W / L[2] + .5)), m = Math.max(1, Math.floor(H / L[3] + .5)); return { su: n / W / L[0], sv: m / H / L[1], ou: (ox + L[4]) / L[0], ov: (oy + L[5]) / L[1], n, m }; }

const v3 = c => `vec3(${c.map(v => v.toFixed(2)).join(',')})`, v4 = c => `vec4(${c.map(v => v.toFixed(3)).join(',')})`;
export const PLAN_GLSL = /* glsl */`
const vec3 PAINT[32]=vec3[32](${PAINT.map(v3).join(',')});
const vec4 LAY[31]=vec4[31](${LAY.map(l => v4(l.slice(0, 4))).join(',')});
const vec4 LAP[31]=vec4[31](${LAY.map(l => v4(l.slice(4))).join(',')});
const float RIM[8]=float[8](${RIM.map(v => v.toFixed(2)).join(',')});
uint mix32(uint x){ x=(x^(x>>16))*0x45d9f3bu; x=(x^(x>>16))*0x45d9f3bu; return x^(x>>16); }
float rnd(uint x){ return float(mix32(x)&65535u)/65535.; }
`;
