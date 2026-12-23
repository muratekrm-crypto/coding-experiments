// Decodes the packed road network (worker side) and derives street lamps, a
// night-glow map and driving paths from it.
export const GLOW = { x: -24576, z: -24576, size: 57344, n: 1024 };
export function decodeRoads(u8, ground, share = 1) {
  const dv = new DataView(u8.buffer, u8.byteOffset), n = dv.getUint32(0, true); let p = 4, px = 0, pz = 0;
  const vi = () => { let v = 0, s = 0, b; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); v >>>= 0; return v & 1 ? -((v + 1) >>> 1) : v >>> 1; };
  const C = 8192, cells = new Map(), glow = new Float32Array(GLOW.n * GLOW.n), drive = []; let seed = 7; const R = () => { seed = Math.imul(seed ^ (seed >>> 15), 1 | seed); seed = (seed + Math.imul(seed ^ (seed >>> 7), 61 | seed)) ^ seed; return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296; };
  const gap = [58, 52, 44, 44, 46, 52], half = [13, 10, 8, 7, 6, 5];
  for (let i = 0; i < n; i++) {
    const f = u8[p++], cls = f & 7, k = vi(), pts = []; let x = px, z = pz; for (let j = 0; j < k; j++) { x += vi(); z += vi(); pts.push(x / 2, z / 2); if (!j) { px = x; pz = z; } }
    const bridge = f & 16, link = f & 32; if (cls < 5 && !(bridge && 0)) drive.push({ f, pts });
    if (bridge) continue; let run = R() * gap[cls], side = 1; const w = link ? 5 : f & 8 ? half[cls] * 0.9 : half[cls];
    for (let j = 0; j + 3 < pts.length; j += 2) {
      const ax = pts[j], az = pts[j + 1], dx = pts[j + 2] - ax, dz = pts[j + 3] - az, L = Math.hypot(dx, dz) || 1e-6; let s = run;
      for (; s < L; s += gap[cls]) { const t = s / L, lx = ax + dx * t - dz / L * w * side, lz = az + dz * t + dx / L * w * side; side = -side; const cx = Math.floor(lx / C), cz = Math.floor(lz / C), key = cx + ',' + cz; let c = cells.get(key); if (!c) cells.set(key, c = []); c.push([lx, lz, Math.atan2(-dz * -side, dx * -side)]);
        const gx = (lx - GLOW.x) / GLOW.size * GLOW.n - 0.5, gz = (lz - GLOW.z) / GLOW.size * GLOW.n - 0.5, ix = Math.floor(gx), iz = Math.floor(gz), u = gx - ix, v = gz - iz; if (ix >= 0 && iz >= 0 && ix < GLOW.n - 1 && iz < GLOW.n - 1) { const o = iz * GLOW.n + ix, e = cls < 2 ? 1.5 : 1; glow[o] += e * (1 - u) * (1 - v); glow[o + 1] += e * u * (1 - v); glow[o + GLOW.n] += e * (1 - u) * v; glow[o + GLOW.n + 1] += e * u * v; } }
      run = s - L;
    }
  }
  const out = [], transfer = [];
  for (const [key, list] of cells) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const m = Math.ceil(list.length * share), pos = new Float32Array(m * 3), dir = new Float32Array(m); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < m; i++) { const [x, z, a] = list[i]; dir[i] = a; pos[i * 3] = x; pos[i * 3 + 1] = Math.max(ground(x, z), 0) + 9; pos[i * 3 + 2] = z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } out.push({ pos, dir, box: [x0, z0, x1, z1] }); transfer.push(pos.buffer, dir.buffer);
  }
  const g8 = new Uint8Array(GLOW.n * GLOW.n); for (let i = 0; i < g8.length; i++) g8[i] = Math.min(255, glow[i] * 21);
  // flat driving paths: [flag, count, x, y, z, ...] keeps the transfer cheap
  let len = 0; for (const d of drive) len += 2 + d.pts.length / 2 * 3; const paths = new Float32Array(len); let o = 0; for (const d of drive) { paths[o++] = d.f; paths[o++] = d.pts.length / 2; for (let j = 0; j < d.pts.length; j += 2) { paths[o++] = d.pts[j]; paths[o++] = d.f & 16 ? -1 : ground(d.pts[j], d.pts[j + 1]); paths[o++] = d.pts[j + 1]; } }
  transfer.push(g8.buffer, paths.buffer); return { cells: out, glow: g8, paths, transfer };
}
