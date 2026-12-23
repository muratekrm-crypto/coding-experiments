// Unpacks data/site.png (data worker): what stands around besides houses, trees and streets.
// Containers, cranes and ships of the port, piers and quays, power lines, tanks, masts, signals, moored boats.
export const O = -24576, CELL = 1024, CN = 56, DECK = 4096, STACK = 512;
export const KIND = { tower: 0, pole: 1, tank: 2, water: 3, mast: 4, flood: 5, signal: 6 };
const lin = k => k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4;
const RING = Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)]);

// sorts records of m numbers into the squares of a grid; returns the records and where each square starts
function sorted(rec, m, cell, n, at) {
  const k = rec.length / m, c = new Uint32Array(k), start = new Uint32Array(n * n + 1), out = new Float32Array(rec.length), q = v => Math.max(0, Math.min(n - 1, Math.floor((v - O) / cell)));
  for (let i = 0; i < k; i++) { const [x, z] = at(rec, i * m); c[i] = q(z) * n + q(x); start[c[i] + 1]++; } for (let i = 0; i < n * n; i++) start[i + 1] += start[i];
  const w = start.slice(); for (let i = 0; i < k; i++) out.set(rec.subarray ? rec.subarray(i * m, i * m + m) : rec.slice(i * m, i * m + m), w[c[i]]++ * m); return { data: out, start };
}

export function decodeSite(u8, ground) {
  const b = u8.slice().buffer, D = new DataView(b), S = []; let p = 4 + D.getUint32(0, true) * 4; for (let i = 0; i < D.getUint32(0, true); i++) { S.push(p); p += D.getUint32(4 + i * 4, true); }
  const u16 = o => D.getUint16(o, true), u32 = o => D.getUint32(o, true), out = { transfer: [] }, keep = a => { out.transfer.push(a.buffer); return a; };

  // containers, one record per stack: x y z heading | colour of the top one, levels + 8 if short + a number of its own 0-1
  { const n = u32(S[0]), R = new Float32Array(n * 8); for (let i = 0, q = S[0] + 4; i < n; i++, q += 8) { const x = 6144 + u16(q) / 4, z = -5632 + u16(q + 2) / 4, c = u16(q + 6); R.set([x, Math.max(ground(x, z), 1.5) - 0.05, z, D.getUint8(q + 4) * Math.PI / 256, lin((c >> 11) / 31) * 0.72, lin((c >> 5 & 63) / 63) * 0.72, lin((c & 31) / 31) * 0.72, D.getUint8(q + 5) + (Math.imul(i + 1, 2654435761) >>> 12 & 1023) / 1024 * 0.98], i * 8); }
    const g = sorted(R, 8, STACK, CN * 2, (r, o) => [r[o], r[o + 2]]), chunks = []; for (let i = 0; i < CN * CN * 4; i++) { const a = g.start[i], e = g.start[i + 1]; if (e > a) chunks.push(a, e - a, O + (i % (CN * 2) + 0.5) * STACK, O + (Math.floor(i / (CN * 2)) + 0.5) * STACK); } out.stacks = { data: keep(g.data), chunks }; }

  out.cranes = Array.from(new Float32Array(b, S[1] + 4, u32(S[1]) * 4)); out.ships = Array.from(new Float32Array(b, S[2] + 4, u32(S[2]) * 6));

  // single things: x y z heading | height, radius or arm, colour, kind
  { const n = u32(S[3]), R = new Float32Array(n * 8); for (let i = 0, q = S[3] + 4; i < n; i++, q += 8) { const x = O + u16(q), z = O + u16(q + 2), k = D.getUint8(q + 4), a = D.getUint8(q + 5), h = D.getUint8(q + 6), r = D.getUint8(q + 7), tank = k === 2 || k === 3; R.set([x, ground(x, z), z, tank ? (i * 2.4) % 6.283 : k < 2 ? a * Math.PI / 256 : a * Math.PI / 128, tank ? h / 4 : k === 6 ? 1 : h, tank ? r / 4 : k === 6 ? r / 8 : r, tank ? a : i % 7, k], i * 8); }
    const g = sorted(R, 8, CELL, CN, (r, o) => [r[o], r[o + 2]]); out.things = { data: keep(g.data), start: keep(g.start) }; }

  // wires: spans between two supports: x y z of the foot, height, half the arm as a vector; twice; then the class of the line
  { const n = u32(S[4]), L = []; let q = S[4] + 4;
    for (let i = 0; i < n; i++) { const m = u16(q), hv = u16(q + 2), P = []; q += 4; for (let j = 0; j < m; j++, q += 6) { const x = O + u16(q), z = O + u16(q + 2); P.push([x, ground(x, z), z, D.getUint8(q + 4), D.getUint8(q + 5) / 16]); }
      const E = P.map((v, j) => { const a = P[Math.max(0, j - 1)], c = P[Math.min(m - 1, j + 1)], u = j ? Math.hypot(v[0] - a[0], v[2] - a[2]) || 1 : 1, w = j < m - 1 ? Math.hypot(c[0] - v[0], c[2] - v[2]) || 1 : 1, dx = (v[0] - a[0]) / u + (c[0] - v[0]) / w, dz = (v[2] - a[2]) / u + (c[2] - v[2]) / w, l = Math.hypot(dx, dz) || 1; return [v[0], v[1], v[2], v[3], -dz / l * v[4], dx / l * v[4]]; });
      for (let j = 0; j < m - 1; j++) { const l = Math.hypot(E[j + 1][0] - E[j][0], E[j + 1][2] - E[j][2]); if (l > 4 && l < 1500) L.push(...E[j], ...E[j + 1], hv); } }
    const g = sorted(L, 13, CELL, CN, (r, o) => [(r[o] + r[o + 6]) / 2, (r[o + 2] + r[o + 8]) / 2]); out.spans = { data: keep(g.data), start: keep(g.start) }; }

  // moored boats: x z heading length width colour
  { const n = u32(S[6]), R = new Float32Array(n * 6); for (let i = 0, q = S[6] + 4; i < n; i++, q += 12) R.set([O + u32(q) / 4, O + u32(q + 4) / 4, D.getUint8(q + 8) * Math.PI / 128, D.getUint8(q + 9) / 8, D.getUint8(q + 10) / 32, D.getUint8(q + 11)], i * 6); const g = sorted(R, 6, CELL, CN, (r, o) => [r[o], r[o + 1]]); out.boats = { data: keep(g.data), start: keep(g.start) }; }

  // decks over the water, one mesh per 4096 m square. Position; normal and kind; metres along the edge and below the top
  { const n = u32(S[5]), cells = new Map(), lip = (x, z) => { let h = ground(x, z); for (const [s, c] of RING) h = Math.max(h, ground(x + s * 12, z + c * 12)); return h; }; let q = S[5] + 4;
    for (let i = 0; i < n; i++) {
      const kind = D.getUint8(q), nr = D.getUint8(q + 1), ox = D.getFloat32(q + 4, true), oz = D.getFloat32(q + 8, true), nv = u16(q + 12), nt = u16(q + 14); q += 16; const ring = []; for (let r = 0; r < nr; r++, q += 2) ring.push(u16(q)); q = (q + 3) & ~3;
      const X = [], Z = [], Y = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < nv; j++, q += 4) { const x = ox + u16(q) / 8, z = oz + u16(q + 2) / 8; X.push(x); Z.push(z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const T = q; q += nt * 6; q = (q + 3) & ~3;
      let top = 0; if (kind === 0 || kind === 1) { for (let j = 0; j < nv; j++) top = Math.max(top, ground(X[j], Z[j])); top = Math.max(kind ? 2.7 : 3.1, Math.min(6, top + 0.15)); } else if (kind === 2) top = 0.5; else if (kind === 3) top = 2.1;
      for (let j = 0; j < nv; j++) Y.push(kind === 4 ? Math.max(1.6, Math.min(5, lip(X[j], Z[j]) + 0.08)) : top);
      const cx = Math.floor(((x0 + x1) / 2 - O) / DECK), cz = Math.floor(((z0 + z1) / 2 - O) / DECK), key = cx + ',' + cz; let c = cells.get(key); if (!c) cells.set(key, c = { x: O + (cx + 0.5) * DECK, z: O + (cz + 0.5) * DECK, p: [], n: [], s: [], i: [] });
      const v = (x, y, z, nx, ny, nz, s, d) => { c.p.push(x - c.x, y, z - c.z); c.n.push(nx * 127, ny * 127, nz * 127, kind); c.s.push(s, d); return c.p.length / 3 - 1; };
      const base = c.p.length / 3; for (let j = 0; j < nv; j++) v(X[j], Y[j], Z[j], 0, 1, 0, 0, 0);
      for (let t = 0; t < nt; t++) { const a = u16(T + t * 6), d = u16(T + t * 6 + 2), e = u16(T + t * 6 + 4); if ((Z[d] - Z[a]) * (X[e] - X[a]) - (X[d] - X[a]) * (Z[e] - Z[a]) >= 0) c.i.push(base + a, base + d, base + e); else c.i.push(base + a, base + e, base + d); }
      let s0 = 0; for (const m of ring) { // outlines run so that the outside is on the right
        let s = 0; const out3 = kind === 3 ? 3.2 : 0; const N = Array.from({ length: m }, (_, j) => { const a = s0 + j, e = s0 + (j + 1) % m, dx = X[e] - X[a], dz = Z[e] - Z[a], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l, l]; });
        for (let j = 0; j < m; j++) { const a = s0 + j, e = s0 + (j + 1) % m, [nx, nz, l] = N[j]; if (l < 0.02) continue; const bot = kind === 2 ? -0.4 : -1.5, w = (k, h) => { const u = N[(k - s0 + m - 1) % m], g = N[k - s0], q = 1 / Math.max(0.5, 1 + u[0] * g[0] + u[1] * g[1]); return [X[k] + (u[0] + g[0]) * q * h, Z[k] + (u[1] + g[1]) * q * h]; }, A = w(a, out3), E = w(e, out3), ny = kind === 3 ? 0.66 : 0, f = kind === 3 ? 0.75 : 1;
          const a0 = v(X[a], Y[a], Z[a], nx * f, ny, nz * f, s, 0), e0 = v(X[e], Y[e], Z[e], nx * f, ny, nz * f, s + l, 0), a1 = v(A[0], bot, A[1], nx * f, ny, nz * f, s, Y[a] - bot), e1 = v(E[0], bot, E[1], nx * f, ny, nz * f, s + l, Y[e] - bot); c.i.push(a0, e0, e1, a0, e1, a1); s += l; }
        s0 += m; }
    }
    out.decks = [...cells.values()].map(c => { let r = 0; for (let i = 0; i < c.p.length; i += 3) r = Math.max(r, Math.hypot(c.p[i], c.p[i + 2])); return { x: c.x, z: c.z, r, p: keep(new Float32Array(c.p)), n: keep(new Int8Array(c.n)), s: keep(new Float32Array(c.s)), i: keep(new Uint32Array(c.i)) }; }); }
  return out;
}
