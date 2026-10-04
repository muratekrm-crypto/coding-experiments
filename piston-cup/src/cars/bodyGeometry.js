// Procedural loft body: smooth cross-sections swept along z, wheel arches, rounded end caps, atlas UVs.
// Produces (per archetype + detail level, cached) one BufferGeometry with groups:
//   0 = paint (livery atlas UVs), 1 = underbody/wheel wells, 2 = windshield (eye-space UVs)
// plus a `layout` object (shared by all levels) that tells the livery painter where every panel lands in the atlas.
import * as THREE from 'three';
import { P, NP, section, archHeight, getArchetype } from './archetypes.js';
import { catmull, clamp } from './util.js';

// ---------------------------------------------------------------- atlas layout (normalised canvas coords, y down)
export const ATLAS = {
  left: { y0: 0.006, y1: 0.296 },
  right: { y0: 0.306, y1: 0.596 },
  top: { y0: 0.606, y1: 0.856 },
  ends: { y0: 0.866, y1: 0.996 },
  x0: 0.004, x1: 0.996,
  endHalfW: 1.12, endY0: 0.0, endY1: 1.27,
};

// rows per segment (16 segments between the 17 control points)
const SEGS = {
  hi: [2, 1, 2, 3, 5, 6, 2, 2, 2, 3, 1, 5, 1, 2, 4, 4],
  mid: [1, 1, 1, 2, 3, 3, 1, 1, 1, 2, 1, 3, 1, 1, 2, 3],
  lo: [1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 2],
};
const LEVEL = {
  hi: { spacing: 0.07, nArch: 16, capRings: 6, faceRings: 4 },
  mid: { spacing: 0.13, nArch: 10, capRings: 4, faceRings: 3 },
  lo: { spacing: 0.26, nArch: 6, capRings: 2, faceRings: 2 },
};
const DENSE = 60; // dense samples per segment (divisible by every SEGS entry)

function sampleRing(a, z, opts) {
  const pts = Array.from({ length: NP }, () => [0, 0]);
  const info = section(a, z, pts, opts);
  // dense polyline through all control points (centripetal Catmull-Rom with mirrored ghost points)
  const ghost0 = [-pts[1][0], pts[1][1]], ghostN = [-pts[NP - 2][0], pts[NP - 2][1]];
  const P_ = (i) => (i < 0 ? ghost0 : i >= NP ? ghostN : pts[i]);
  const n = (NP - 1) * DENSE + 1;
  const xy = new Float64Array(n * 2), arc = new Float64Array(n);
  const tmp = [0, 0];
  let k = 0;
  for (let s = 0; s < NP - 1; s++) {
    for (let j = 0; j < DENSE; j++, k++) {
      catmull(P_(s - 1), P_(s), P_(s + 1), P_(s + 2), j / DENSE, tmp);
      xy[2 * k] = Math.max(0, tmp[0]); xy[2 * k + 1] = tmp[1];
    }
  }
  xy[2 * k] = pts[NP - 1][0]; xy[2 * k + 1] = pts[NP - 1][1];
  xy[0] = 0; // exact centre line
  for (let i = 1; i < n; i++) arc[i] = arc[i - 1] + Math.hypot(xy[2 * i] - xy[2 * i - 2], xy[2 * i + 1] - xy[2 * i - 1]);
  return { z, xy, arc, pts, info, kind: 'reg', zs: null };
}

function buildStations(a, L) {
  const z0 = a.zR + a.capR.rz, z1 = a.zF - a.capF.rz;
  const imp = [];
  const ar = a.arch;
  for (const ax of ar.axles) {
    for (let i = 1; i < L.nArch; i++) {
      const dz = ar.rz * Math.cos((Math.PI * i) / L.nArch);
      imp.push({ z: ax.z + dz, archY: archHeight(a, dz), lip: ax.lip });
    }
    for (const sg of [-1, 1]) {
      imp.push({ z: ax.z + sg * (ar.rz - 0.004), archY: archHeight(a, ar.rz - 0.004), lip: ax.lip });
      imp.push({ z: ax.z + sg * ar.rz, archY: ar.yLow, lip: ax.lip });
      imp.push({ z: ax.z + sg * (ar.rz + 0.005) });
    }
  }
  for (const z of [a.zCowl, a.zHeader, a.zRoofBack, a.zBackBase, z0, z1]) imp.push({ z });
  const inArch = (z) => ar.axles.some((ax) => Math.abs(z - ax.z) < ar.rz + 0.006);
  const list = [...imp];
  const n = Math.max(2, Math.round((z1 - z0) / L.spacing));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    if (inArch(z)) continue;
    if (imp.some((s) => Math.abs(s.z - z) < L.spacing * 0.45)) continue;
    list.push({ z });
  }
  list.sort((p, q) => p.z - q.z);
  const out = [];
  for (const s of list) { if (s.z < z0 - 1e-6 || s.z > z1 + 1e-6) continue; if (out.length && Math.abs(out[out.length - 1].z - s.z) < 0.0008) continue; out.push(s); }
  return out;
}

// End cap rings derived from the last regular ring (rounded edge, then planar face filled to the centre).
function capRings(base, cap, dir, L) {
  const rings = [];
  const n = base.xy.length / 2;
  let ymin = 1e9, ymax = -1e9, xmax = 0;
  for (let i = 0; i < n; i++) { ymin = Math.min(ymin, base.xy[2 * i + 1]); ymax = Math.max(ymax, base.xy[2 * i + 1]); xmax = Math.max(xmax, base.xy[2 * i]); }
  const cy = (ymin + ymax) / 2, hy = (ymax - ymin) / 2;
  const mk = (sx, sy, z, kind, phi) => {
    const xy = new Float64Array(base.xy.length), arc = new Float64Array(n);
    for (let i = 0; i < n; i++) { xy[2 * i] = base.xy[2 * i] * sx; xy[2 * i + 1] = cy + (base.xy[2 * i + 1] - cy) * sy; }
    for (let i = 1; i < n; i++) arc[i] = arc[i - 1] + Math.hypot(xy[2 * i] - xy[2 * i - 2], xy[2 * i + 1] - xy[2 * i - 1]);
    return { z, xy, arc, pts: base.pts, info: base.info, kind, phi };
  };
  for (let k = 1; k <= L.capRings; k++) {
    const phi = (k / L.capRings) * Math.PI / 2;
    const c = 1 - Math.cos(phi);
    rings.push(mk(1 - (cap.rx * c) / xmax, 1 - (cap.ry * c) / hy, base.z + dir * cap.rz * Math.sin(phi), 'cap', phi));
  }
  const sxE = 1 - cap.rx / xmax, syE = 1 - cap.ry / hy;
  for (let k = 1; k <= L.faceRings; k++) {
    const t = 1 - k / L.faceRings;
    rings.push(mk(sxE * t, syE * t, base.z + dir * cap.rz, 'face', Math.PI / 2));
  }
  return rings;
}

// ---------------------------------------------------------------- layout (atlas mapping, LOD independent)
function makeLayout(a, rings) {
  const reg = rings.filter((r) => r.kind === 'reg');
  const zMin = a.zR - 0.01, zMax = a.zF + 0.01;
  const D = P.D * DENSE, E = P.E * DENSE, R0 = P.R0 * DENSE, C = P.C * DENSE;
  let sMin = 0, sMax = 0, wMax = 0;
  for (const r of rings) {
    if (r.kind === 'face') continue;
    sMin = Math.min(sMin, r.arc[D] - r.arc[E]);
    sMax = Math.max(sMax, r.arc[D] - r.arc[R0]);
    wMax = Math.max(wMax, r.arc[C] - r.arc[E]);
  }
  sMin -= 0.03; sMax += 0.03; wMax += 0.03;
  const lay = {
    archetype: a.name, a, zMin, zMax, sMin, sMax, wMax,
    sideX: (z, side) => { const t = (z - zMin) / (zMax - zMin); const u = side === 'left' ? 1 - t : t; return ATLAS.x0 + u * (ATLAS.x1 - ATLAS.x0); },
    sideY: (s, side) => { const R = ATLAS[side]; return R.y0 + ((s - sMin) / (sMax - sMin)) * (R.y1 - R.y0); },
    topX: (z) => ATLAS.x0 + ((z - zMin) / (zMax - zMin)) * (ATLAS.x1 - ATLAS.x0),
    topY: (w) => { const R = ATLAS.top; return (R.y0 + R.y1) / 2 - (w / wMax) * ((R.y1 - R.y0) / 2); },
    endX: (x, end) => { const t = (x + ATLAS.endHalfW) / (2 * ATLAS.endHalfW); return end === 'front' ? 0.004 + t * 0.492 : 0.504 + (1 - t) * 0.492; },
    endY: (y) => { const R = ATLAS.ends; return R.y0 + ((ATLAS.endY1 - y) / (ATLAS.endY1 - ATLAS.endY0)) * (R.y1 - R.y0); },
  };
  // per regular ring: arc positions (side s from deck edge, top w from centre) of each control point
  lay.rings = reg.map((r) => {
    const s = {}, w = {};
    for (const [name, i] of Object.entries(P)) { s[name] = r.arc[D] - r.arc[i * DENSE]; w[name] = r.arc[C] - r.arc[i * DENSE]; }
    const pt = {};
    for (const [name, i] of Object.entries(P)) pt[name] = [r.xy[2 * i * DENSE], r.xy[2 * i * DENSE + 1]];
    return { z: r.z, s, w, pt, info: r.info, arch: r.info.archW > 0 };
  });
  // front/rear outline (planar projection of the last regular ring scaled into the face)
  const outline = (r) => { const o = []; for (let i = 0; i < r.xy.length / 2; i += 6) o.push([r.xy[2 * i], r.xy[2 * i + 1]]); return o; };
  lay.frontOutline = outline(rings.find((r) => r.kind === 'face' && r.z > 0) || reg[reg.length - 1]);
  lay.rearOutline = outline(rings.find((r) => r.kind === 'face' && r.z < 0) || reg[0]);
  lay.frontRing = outline(reg[reg.length - 1]);
  lay.rearRing = outline(reg[0]);
  // interpolate ring data at z
  lay.at = (z) => {
    const R = lay.rings;
    if (z <= R[0].z) return R[0];
    if (z >= R[R.length - 1].z) return R[R.length - 1];
    let lo = 0, hi = R.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].z > z) hi = m; else lo = m; }
    const t = (z - R[lo].z) / (R[hi].z - R[lo].z);
    const A = R[lo], B = R[hi], s = {}, w = {}, pt = {};
    for (const k in A.s) { s[k] = A.s[k] + (B.s[k] - A.s[k]) * t; w[k] = A.w[k] + (B.w[k] - A.w[k]) * t; pt[k] = [A.pt[k][0] + (B.pt[k][0] - A.pt[k][0]) * t, A.pt[k][1] + (B.pt[k][1] - A.pt[k][1]) * t]; }
    return { z, s, w, pt, info: t < 0.5 ? A.info : B.info, arch: A.arch && B.arch };
  };
  return lay;
}

// ---------------------------------------------------------------- creased normals + indexing
function finalize(groups) {
  // groups: [{pos:[], uv:[]}] non-indexed triangle soup per material group
  let total = 0; for (const g of groups) total += g.pos.length;
  const pos = new Float32Array(total), uv = new Float32Array((total / 3) * 2);
  let o = 0, ou = 0;
  const ranges = [];
  for (const g of groups) { pos.set(g.pos, o); uv.set(g.uv, ou); ranges.push([o / 3, g.pos.length / 3]); o += g.pos.length; ou += g.uv.length; }
  const nV = total / 3, nT = nV / 3;
  const fn = new Float32Array(nT * 3), fu = new Float32Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    const i = t * 9;
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2];
    const ux = pos[i + 3] - ax, uy = pos[i + 4] - ay, uz = pos[i + 5] - az;
    const vx = pos[i + 6] - ax, vy = pos[i + 7] - ay, vz = pos[i + 8] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    fn[3 * t] = nx; fn[3 * t + 1] = ny; fn[3 * t + 2] = nz;
    const l = Math.hypot(nx, ny, nz) || 1;
    fu[3 * t] = nx / l; fu[3 * t + 1] = ny / l; fu[3 * t + 2] = nz / l;
  }
  const key = (i) => Math.round(pos[3 * i] * 2e4) + ',' + Math.round(pos[3 * i + 1] * 2e4) + ',' + Math.round(pos[3 * i + 2] * 2e4);
  const idOf = new Int32Array(nV); const ids = new Map();
  for (let i = 0; i < nV; i++) { const k = key(i); let id = ids.get(k); if (id === undefined) { id = ids.size; ids.set(k, id); } idOf[i] = id; }
  const cnt = new Int32Array(ids.size + 1);
  for (let i = 0; i < nV; i++) cnt[idOf[i] + 1]++;
  for (let i = 0; i < ids.size; i++) cnt[i + 1] += cnt[i];
  const fill = cnt.slice(), list = new Int32Array(nV);
  for (let i = 0; i < nV; i++) list[fill[idOf[i]]++] = (i / 3) | 0;
  const nrm = new Float32Array(total);
  const creaseCos = Math.cos((52 * Math.PI) / 180);
  for (let i = 0; i < nV; i++) {
    const t = (i / 3) | 0, id = idOf[i];
    let sx = 0, sy = 0, sz = 0;
    for (let j = cnt[id]; j < cnt[id + 1]; j++) {
      const q = list[j];
      if (fu[3 * q] * fu[3 * t] + fu[3 * q + 1] * fu[3 * t + 1] + fu[3 * q + 2] * fu[3 * t + 2] < creaseCos) continue;
      sx += fn[3 * q]; sy += fn[3 * q + 1]; sz += fn[3 * q + 2];
    }
    const l = Math.hypot(sx, sy, sz) || 1;
    nrm[3 * i] = sx / l; nrm[3 * i + 1] = sy / l; nrm[3 * i + 2] = sz / l;
  }
  // index (merge identical vertices)
  const vmap = new Map(); const index = []; const P_ = [], N_ = [], U_ = [];
  const geo = new THREE.BufferGeometry();
  ranges.forEach(([start, count], gi) => {
    const gStart = index.length;
    for (let i = start; i < start + count; i++) {
      const k = idOf[i] + '|' + Math.round(nrm[3 * i] * 500) + ',' + Math.round(nrm[3 * i + 1] * 500) + ',' + Math.round(nrm[3 * i + 2] * 500) + '|' + Math.round(uv[2 * i] * 1e5) + ',' + Math.round(uv[2 * i + 1] * 1e5);
      let v = vmap.get(k);
      if (v === undefined) {
        v = P_.length / 3; vmap.set(k, v);
        P_.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); N_.push(nrm[3 * i], nrm[3 * i + 1], nrm[3 * i + 2]); U_.push(uv[2 * i], uv[2 * i + 1]);
      }
      index.push(v);
    }
    geo.addGroup(gStart, index.length - gStart, gi);
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N_, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2));
  geo.setIndex(P_.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}

// ---------------------------------------------------------------- main builder
const cache = new Map();
const layoutCache = new Map();

export function getBodyLayout(archName) {
  if (!layoutCache.has(archName)) buildBody(archName, 'hi');
  return layoutCache.get(archName);
}

export function buildBody(archName, level = 'hi') {
  const ck = archName + ':' + level;
  if (cache.has(ck)) return cache.get(ck);
  if (level !== 'hi' && !layoutCache.has(archName)) buildBody(archName, 'hi');
  const a = getArchetype(archName);
  const L = LEVEL[level];
  const segs = SEGS[level];
  const stations = buildStations(a, L);
  const reg = stations.map((s) => sampleRing(a, s.z, s.archY !== undefined ? { archY: s.archY, lip: s.lip } : {}));
  const rear = capRings(reg[0], a.capR, -1, L).reverse();
  const front = capRings(reg[reg.length - 1], a.capF, 1, L);
  const rings = [...rear, ...reg, ...front];
  if (!layoutCache.has(archName)) layoutCache.set(archName, makeLayout(a, rings));
  const lay = layoutCache.get(archName);

  // rows (dense indices) for this level
  const rows = [], rowOfP = {};
  for (let s = 0; s < NP - 1; s++) {
    rowOfP[s] = rows.length;
    for (let j = 0; j < segs[s]; j++) rows.push(s * DENSE + (j * DENSE) / segs[s]);
  }
  rowOfP[NP - 1] = rows.length; rows.push((NP - 1) * DENSE);
  const NR = rows.length;
  const rE = rowOfP[P.E], rE1 = rowOfP[P.E1], rR0 = rowOfP[P.R0];
  // windshield eye coordinates: arc along the centre line from the cowl
  const wsY = new Map(); let H = 0;
  {
    const ws = reg.filter((r) => r.z <= a.zCowl + 1e-6 && r.z >= a.zHeader - 1e-6).sort((p, q) => q.z - p.z);
    let acc = 0;
    for (let i = 0; i < ws.length; i++) {
      if (i > 0) { const A = ws[i - 1], B = ws[i]; const ia = A.xy.length - 2; acc += Math.hypot(A.z - B.z, A.xy[ia + 1] - B.xy[ia + 1]); }
      wsY.set(ws[i], acc);
    }
    H = acc;
  }
  let wsHalfW = 0, wsN = 0;
  for (const [r] of wsY) { wsHalfW += r.arc[(NP - 1) * DENSE] - r.arc[P.E1 * DENSE]; wsN++; }
  wsHalfW /= Math.max(1, wsN);

  const G = [{ pos: [], uv: [] }, { pos: [], uv: [] }];
  const Dd = P.D * DENSE, Cd = (NP - 1) * DENSE;
  // vertex position + uv for (ring, row index, side) in a given region
  const vert = (ring, ri, side, region) => {
    const d = rows[ri];
    let x = ring.xy[2 * d], y = ring.xy[2 * d + 1];
    const z = ring.z;
    if (side === 'right') x = -x;
    let u = 0, v = 0;
    if (region === 'side') { u = lay.sideX(z, side); v = lay.sideY(ring.arc[Dd] - ring.arc[d], side); }
    else if (region === 'top') { const w = (ring.arc[Cd] - ring.arc[d]) * (side === 'right' ? -1 : 1); u = lay.topX(z); v = lay.topY(w); }
    else if (region === 'front' || region === 'rear') { u = lay.endX(x, region); v = lay.endY(y); }
    else if (region === 'under') { return [x, y, z, 0.3 + x * 0.05 + z * 0.02, 0.0016]; }
    else if (region === 'ws') {
      const hw = ring.arc[Cd] - ring.arc[P.E1 * DENSE];
      const w = (ring.arc[Cd] - ring.arc[d]) * (side === 'right' ? -1 : 1);
      u = w / Math.max(0.05, hw); v = (wsY.get(ring) || 0) / Math.max(0.05, H);
      return [x, y, z, 3 + u, v]; // u in [2,4] flags the windshield (eye space) for the paint shader
    }
    return [x, y, z, u, 1 - v];
  };
  const pushTri = (g, a_, b_, c_) => {
    const ux = b_[0] - a_[0], uy = b_[1] - a_[1], uz = b_[2] - a_[2], vx = c_[0] - a_[0], vy = c_[1] - a_[1], vz = c_[2] - a_[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-14) return;
    for (const p of [a_, b_, c_]) { G[g].pos.push(p[0], p[1], p[2]); G[g].uv.push(p[3], p[4]); }
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1];
    const endKind = (r) => (r.kind === 'face' || (r.kind === 'cap' && r.phi > Math.PI / 4 + 1e-6) ? (r.z > 0 ? 'front' : 'rear') : null);
    const eA = endKind(A), eB = endKind(B);
    const end = eA && eB ? eA : null;
    const isWs = A.kind === 'reg' && B.kind === 'reg' && Math.min(A.z, B.z) >= a.zHeader - 1e-6 && Math.max(A.z, B.z) <= a.zCowl + 1e-6;
    for (let ri = 0; ri < NR - 1; ri++) {
      let region, g = 0;
      if (ri < rR0 && !end) { region = 'under'; g = 0; }
      else if (end) region = end;
      else if (ri < rE) region = 'side';
      else if (isWs && ri >= rE1) { region = 'ws'; g = 0; }
      else region = 'top';
      for (const side of ['left', 'right']) {
        const a0 = vert(A, ri, side, region), a1 = vert(A, ri + 1, side, region);
        const b0 = vert(B, ri, side, region), b1 = vert(B, ri + 1, side, region);
        // outward winding: left half (x>0) with ring order rear->front and rows bottom->top
        if (side === 'left') { pushTri(g, a0, a1, b1); pushTri(g, a0, b1, b0); }
        else { pushTri(g, a0, b1, a1); pushTri(g, a0, b0, b1); }
      }
    }
  }
  if (a.spoiler) addSpoiler(a, reg, lay, G[0], level);
  const geo = finalize(G);
  geo.userData = { level, archetype: archName, triangles: geo.index.count / 3, wsHalfW, wsH: H };
  const res = { geometry: geo, layout: lay, wsHalfW, wsH: H };
  cache.set(ck, res);
  return res;
}

// Rear deck spoiler blade (part of the paint group; its back face maps to the spoiler artwork strip of the rear region).
function addSpoiler(a, reg, lay, G, level) {
  const sp = a.spoiler;
  const zs = a.zR + a.capR.rz + 0.012;
  let ring = reg[0]; for (const r of reg) if (Math.abs(r.z - zs) < Math.abs(ring.z - zs)) ring = r;
  const D = P.D * DENSE, C = (NP - 1) * DENSE;
  const yAt = (x) => { // deck height at |x| from the dense ring (rows D..C)
    x = Math.abs(x);
    for (let i = D; i < C; i++) { const x0 = ring.xy[2 * i], x1 = ring.xy[2 * i + 2]; if ((x0 - x) * (x1 - x) <= 0 && x0 !== x1) { const t = (x - x0) / (x1 - x0); return ring.xy[2 * i + 1] + (ring.xy[2 * i + 3] - ring.xy[2 * i + 1]) * t; } }
    return ring.xy[2 * C + 1];
  };
  const X = ring.xy[2 * D] - sp.inset;
  const n = level === 'lo' ? 3 : level === 'mid' ? 6 : 12;
  const ca = Math.cos(sp.ang), sa = Math.sin(sp.ang), th = 0.007;
  const up = [0, sa, -ca], nr = [0, ca, sa];
  const pt = (x, t, side) => { const yb = yAt(x) - 0.006; const o = side * th / 2; return [x + 0, yb + up[1] * sp.h * t + nr[1] * o, ring.z + up[2] * sp.h * t + nr[2] * o]; };
  const uvB = (x, t) => [lay.endX(x, 'rear'), 1 - lay.endY(1.02 + 0.17 * t)];
  const uvF = (x, t) => [lay.endX(x, 'rear'), 1 - lay.endY(1.215 + 0.03 * t)];
  const push = (p, u) => { G.pos.push(p[0], p[1], p[2]); G.uv.push(u[0], u[1]); };
  const quad = (a_, b_, c_, d_, ua, ub, uc, ud) => { push(a_, ua); push(b_, ub); push(c_, uc); push(a_, ua); push(c_, uc); push(d_, ud); };
  for (let i = 0; i < n; i++) {
    const x0 = -X + (2 * X * i) / n, x1 = -X + (2 * X * (i + 1)) / n;
    // front face (normal ~ +nr): order so that the winding faces forward/up
    quad(pt(x0, 0, 1), pt(x1, 0, 1), pt(x1, 1, 1), pt(x0, 1, 1), uvF(x0, 0), uvF(x1, 0), uvF(x1, 1), uvF(x0, 1));
    // back face
    quad(pt(x1, 0, -1), pt(x0, 0, -1), pt(x0, 1, -1), pt(x1, 1, -1), uvB(x1, 0), uvB(x0, 0), uvB(x0, 1), uvB(x1, 1));
    // top edge
    quad(pt(x0, 1, 1), pt(x1, 1, 1), pt(x1, 1, -1), pt(x0, 1, -1), uvF(x0, 1), uvF(x1, 1), uvF(x1, 1), uvF(x0, 1));
  }
  for (const sx of [-1, 1]) {
    const x = sx * X;
    const q = [pt(x, 0, 1), pt(x, 1, 1), pt(x, 1, -1), pt(x, 0, -1)];
    const u = uvF(x, 0.5);
    if (sx > 0) quad(q[0], q[3], q[2], q[1], u, u, u, u); else quad(q[0], q[1], q[2], q[3], u, u, u, u);
  }
}
