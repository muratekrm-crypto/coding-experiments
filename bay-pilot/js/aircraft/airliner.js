import { Builder, V } from '../world/builder.js';

// A generic 37 m twin-jet for the gates and the traffic pattern. Nose along +z.
export function airliner(livery = 0, gear = true) {
  const b = new Builder(), L = [[0x1f3f77, 0xd8dde2], [0x23262b, 0xc23a2e], [0x0f6a8c, 0xe9b949], [0x7a1f2b, 0xe6e2da]][livery % 4], ring = (z, r, y = 0, n = 18, sx = 1) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * Math.PI; return V(Math.sin(a) * r * sx, y + Math.cos(a) * r, z); }), Y = 3.6;
  const F = [[18.8, 0.05, -0.55], [18.4, 0.5, -0.5], [17.6, 0.95, -0.38], [16.5, 1.38, -0.22], [15, 1.74, -0.08], [13, 1.93, 0], [10, 1.98, 0], [-6, 1.98, 0], [-10, 1.8, 0.16], [-13.5, 1.3, 0.56], [-16.4, 0.7, 0.98], [-18.4, 0.22, 1.3]];
  const R = F.map(([z, r, y]) => ring(z, r, Y + y)); b.color(0xf2f3f4, 1); b.loft(R, true, (q, i, k) => { const a = (k + 0.5) / 18; q.color(a > 0.36 && a < 0.64 ? 0xaeb4ba : i > 7 ? L[0] : 0xf2f3f4, 1); });
  b.color(0x16191d, 3); for (const s of [-1, 1]) for (let z = -9; z < 13.2; z += 1.02) { const x = s * 1.965, y = Y + 0.42; const q = [V(x, y - 0.17, z - 0.13 * s), V(x, y - 0.17, z + 0.13 * s), V(x * 0.988, y + 0.2, z + 0.13 * s), V(x * 0.988, y + 0.2, z - 0.13 * s)]; b.quad(q[1], q[0], q[3], q[2]); }
  for (const s of [-1, 1]) { b.quad(V(s * 0.08, Y + 0.62, 17.05), V(s * 0.92, Y + 0.5, 16.5), V(s * 0.8, Y + 1.12, 15.7), V(s * 0.08, Y + 1.24, 15.95)); b.quad(V(s * 0.98, Y + 0.46, 16.35), V(s * 1.5, Y + 0.44, 15.3), V(s * 1.32, Y + 1, 14.95), V(s * 0.9, Y + 1.08, 15.65)); }
  const U = V(0, 1, 0), D = V(0, 0, -1); b.color(0xc9ced3, 1);
  for (const s of [-1, 1]) {
    const S = (x, y, z, c, t) => ({ le: V(s * x, y, z), chord: c, t, dir: D, up: U }); const a = S(1.2, Y - 1.15, 4.6, 7.4, 0.14), m = S(5.6, Y - 0.75, 1.9, 4.6, 0.12), t = S(16.4, Y + 0.45, -4.6, 1.6, 0.1), w = S(17.1, Y + 2.7, -6.2, 0.7, 0.08); b.wing(a, m); b.wing(m, t); b.color(L[0], 1); b.wing(t, w); b.color(0xc9ced3, 1);
    b.wing(S(0.4, Y + 1, -14, 3.6, 0.1), S(6.2, Y + 1.5, -17, 1.4, 0.09));
    const ex = s * 5.7, ey = Y - 1.95, E = [[6.2, 0.92], [5.9, 1.08], [4.4, 1.12], [2.6, 0.98], [1.6, 0.72]].map(([z, r]) => ring(z, r, ey, 16).map(q => q.setX(q.x + ex))); b.color(L[1], 1); b.loft(E, false); b.color(0x1a1c1f, 1); const fan = ring(5.95, 0.93, ey, 16).map(q => q.setX(q.x + ex)); for (let k = 0; k < 16; k++) b.tri(V(ex, ey, 5.7), fan[(k + 1) % 16], fan[k]); b.color(0x55585c, 1); b.loft([ring(1.7, 0.6, ey, 12), ring(0.2, 0.22, ey, 12)].map(r => r.map(q => q.setX(q.x + ex)))); b.color(0xc9ced3, 1); b.beam(V(ex, ey + 1.3, 3.6), V(ex, ey + 1.2, 0.8), 0.35, 0.7);
  }
  b.color(L[0], 1); b.wing({ le: V(0, Y + 1.6, -10.2), chord: 6, t: 0.1, dir: D, up: V(1, 0, 0), cam: 0 }, { le: V(0, Y + 7.9, -15.8), chord: 2.3, t: 0.09, dir: D, up: V(1, 0, 0), cam: 0 });
  if (gear) { b.color(0x1b1c1e, 2); for (const [x, z, r] of [[-2.8, -1, 0.56], [2.8, -1, 0.56], [0, 13.4, 0.36]]) for (const o of [-0.32, 0.32]) { const a = ring(0, r, 0, 12).map(q => V(x + o - 0.13, q.x + r, q.y + z)), c = ring(0, r, 0, 12).map(q => V(x + o + 0.13, q.x + r, q.y + z)); b.loft([a, c]); } b.color(0x9a9da1, 1); for (const [x, z] of [[-2.8, -1], [2.8, -1], [0, 13.4]]) b.beam(V(x, 0.5, z), V(x, Y - 1.2, z), 0.22, 0.22, V(0, 0, 1)); }
  return b;
}
