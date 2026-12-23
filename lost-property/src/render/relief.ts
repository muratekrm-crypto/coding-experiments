/**
 * Turns the front of a drawn plate into a body: the silhouette is cut out, the relief lifts it, a skirt closes it down to z = 0.
 * The back is a second mesh of the same kind, turned over. Runs in the worker, next to the drawing.
 *
 * A net of 4 px cells follows the outline exactly; where nothing much happens, 4 × 4 cells are merged into one fan.
 */
export interface ReliefMesh { pos: Float32Array; uv: Float32Array; nor: Float32Array; tu: Float32Array; tv: Float32Array; idx: Uint32Array }

const CELL = 4, BLOCK = 4;

/** H: heights in px, A: rgba with the silhouette in the last byte; both tw × th texels for a plate of w × h px. */
export function reliefMesh(H: Float32Array, A: Uint8Array, tw: number, th: number, w: number, h: number): ReliefMesh {
  const sx = tw / w, sy = th / h, nx = (Math.ceil(w / CELL / BLOCK) + 1) * BLOCK, ny = (Math.ceil(h / CELL / BLOCK) + 1) * BLOCK, ox = (w - nx * CELL) / 2, oy = (h - ny * CELL) / 2, N = nx + 1;
  const alpha = (x: number, y: number) => { const i = Math.floor(x * sx), j = Math.floor(y * sy); return i < 0 || j < 0 || i >= tw || j >= th ? 0 : A[(j * tw + i) * 4 + 3]!; };
  const height = (x: number, y: number) => { const u = Math.max(0, Math.min(tw - 1.001, x * sx - .5)), v = Math.max(0, Math.min(th - 1.001, y * sy - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * tw + i; return (H[o]! * (1 - a) + H[o + 1]! * a) * (1 - b) + (H[o + tw]! * (1 - a) + H[o + tw + 1]! * a) * b; };
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], gx = (i: number) => ox + i * CELL, gy = (j: number) => oy + j * CELL;
  const vert = (x: number, y: number, z: number, n = 0, m = 0) => { pos.push(x, y, z); nor.push(n, m); return pos.length / 3 - 1; };
  const inside = new Uint8Array(N * (ny + 1)), z = new Float32Array(N * (ny + 1)), at = new Int32Array(N * (ny + 1)).fill(-1);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = gx(i), y = gy(j); if (alpha(x, y) >= 128) { inside[j * N + i] = 1; z[j * N + i] = height(x, y); } }
  const corner = (i: number, j: number) => { const k = j * N + i; return at[k]! >= 0 ? at[k]! : (at[k] = vert(gx(i), gy(j), z[k]!)); };

  // Points where the outline crosses the net, found to a fraction of a texel. The height is taken a little way inside, where the edge has its real thickness.
  const cross = new Map<number, number>(), step = .5 / Math.max(sx, sy);
  const between = (i0: number, j0: number, i1: number, j1: number) => {
    const key = (Math.min(j0, j1) * N + Math.min(i0, i1)) * 2 + (j0 === j1 ? 0 : 1), old = cross.get(key); if (old != null) return old;
    const into = inside[j0 * N + i0] ? 1 : -1, [a, b, c, d] = into > 0 ? [i0, j0, i1, j1] : [i1, j1, i0, j0], x0 = gx(a!), y0 = gy(b!), dx = (gx(c!) - x0) / CELL, dy = (gy(d!) - y0) / CELL; let t = 0, was = 255;
    for (; t < CELL; t += step) { const v = alpha(x0 + dx * t, y0 + dy * t); if (v < 128) { t -= step * (128 - v) / Math.max(1, was - v); break; } was = v; }
    t = Math.max(.05, Math.min(CELL - .05, t)); const q = Math.max(0, t - 1.3), id = vert(x0 + dx * t, y0 + dy * t, Math.max(.4, height(x0 + dx * q, y0 + dy * q))); cross.set(key, id); return id;
  };

  const rim: number[] = [], plain = new Uint8Array((nx / BLOCK) * (ny / BLOCK)), bx = nx / BLOCK, by = ny / BLOCK;
  for (let J = 0; J < by; J++) for (let I = 0; I < bx; I++) {
    const i0 = I * BLOCK, j0 = J * BLOCK, q = (i: number, j: number) => (j0 + j) * N + i0 + i, a = z[q(0, 0)]!, b = z[q(BLOCK, 0)]!, c = z[q(0, BLOCK)]!, d = z[q(BLOCK, BLOCK)]!; let ok = 1;
    for (let j = 0; j <= BLOCK && ok; j++) for (let i = 0; i <= BLOCK; i++) { const u = i / BLOCK, v = j / BLOCK; if (!inside[q(i, j)] || Math.abs(z[q(i, j)]! - ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v)) > .7) { ok = 0; break; } }
    plain[J * bx + I] = ok;
  }
  const fine = (I: number, J: number) => I < 0 || J < 0 || I >= bx || J >= by || !plain[J * bx + I];
  for (let J = 0; J < by; J++) for (let I = 0; I < bx; I++) {
    const i0 = I * BLOCK, j0 = J * BLOCK;
    if (plain[J * bx + I]) { // a fan; next to finer blocks it takes over their points, so that no gap opens
      const ring: number[] = [], side = (di: number, dj: number, i: number, j: number, much: boolean) => { for (let k = 0; k < BLOCK; k += much ? 1 : BLOCK) ring.push(corner(i + di * k, j + dj * k)); };
      side(1, 0, i0, j0, fine(I, J - 1)); side(0, 1, i0 + BLOCK, j0, fine(I + 1, J)); side(-1, 0, i0 + BLOCK, j0 + BLOCK, fine(I, J + 1)); side(0, -1, i0, j0 + BLOCK, fine(I - 1, J));
      const m = corner(i0 + BLOCK / 2, j0 + BLOCK / 2); ring.forEach((p, k) => idx.push(m, p, ring[(k + 1) % ring.length]!)); continue;
    }
    for (let j = j0; j < j0 + BLOCK; j++) for (let i = i0; i < i0 + BLOCK; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, on = c.map(([x, y]) => inside[y * N + x]!), n = on[0]! + on[1]! + on[2]! + on[3]!; if (!n) continue;
      if (n === 4) { const [p, q, r, s] = c.map(([x, y]) => corner(x, y)) as [number, number, number, number]; idx.push(p, q, r, p, r, s); continue; }
      const poly: number[] = [], out: boolean[] = [];
      for (let k = 0; k < 4; k++) { const [x, y] = c[k]!, l = (k + 1) % 4, [u, v] = c[l]!; if (on[k]) { poly.push(corner(x, y)); out.push(false); } if (on[k] !== on[l]) { poly.push(between(x, y, u, v)); out.push(!!on[k]); } }
      for (let k = 1; k + 1 < poly.length; k++) idx.push(poly[0]!, poly[k]!, poly[k + 1]!);
      poly.forEach((p, k) => { if (out[k]) rim.push(p, poly[(k + 1) % poly.length]!); });
    }
  }

  // The skirt, with normals that run smoothly around the outline.
  const sum = new Map<number, [number, number]>(); for (let k = 0; k < rim.length; k += 2) { const a = rim[k]!, b = rim[k + 1]!, dx = pos[b * 3]! - pos[a * 3]!, dy = pos[b * 3 + 1]! - pos[a * 3 + 1]!; for (const v of [a, b]) { const s = sum.get(v) ?? [0, 0]; s[0] += dy; s[1] -= dx; sum.set(v, s); } }
  const pair = new Map<number, [number, number]>(), drop = new Map<number, number>(); for (const [v, [x, y]] of sum) { const l = Math.hypot(x, y) || 1, X = pos[v * 3]!, Y = pos[v * 3 + 1]!; const top = pos[v * 3 + 2]!, foot = vert(X, Y, 0, x / l, y / l); drop.set(foot, Math.min(top, 14)); pair.set(v, [vert(X, Y, top, x / l, y / l), foot]); }
  for (let k = 0; k < rim.length; k += 2) { const [a, a0] = pair.get(rim[k]!)!, [b, b0] = pair.get(rim[k + 1]!)!; idx.push(a, a0, b0, a, b0, b); }

  const n = pos.length / 3, P = new Float32Array(pos), uv = new Float32Array(n * 2), no = new Float32Array(n * 3), tu = new Float32Array(n * 3), tv = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3]!, y = P[i * 3 + 1]!, a = nor[i * 2]!, b = nor[i * 2 + 1]!, wall = a || b; P[i * 3] = x - w / 2; P[i * 3 + 1] = y - h / 2;
    // The skirt goes on with what lies just inside the outline, as if the surface were bent over the edge.
    const in_ = wall ? 2.2 + (P[i * 3 + 2] ? 0 : drop.get(i)!) : 0; uv[i * 2] = x - a * in_; uv[i * 2 + 1] = y - b * in_;
    if (wall) { no[i * 3] = a; no[i * 3 + 1] = b; tu.set([b * b, -a * b, a], i * 3); tv.set([-a * b, a * a, b], i * 3); } else { no[i * 3 + 2] = 1; tu[i * 3] = 1; tv[i * 3 + 1] = 1; }
  }
  return { pos: P, uv, nor: no, tu, tv, idx: new Uint32Array(idx) };
}
