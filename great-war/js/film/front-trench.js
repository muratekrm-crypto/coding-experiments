// Trench construction: layout (crenellated bays and traverses, zig-zag, winding), cut
// terrain with parapet and parados, explicit revetted walls, fire steps, duckboards,
// water, dugouts with gas curtains, and the dressing of a lived-in line.
// Coordinates: the line runs along X, the enemy is toward -Z, ground level ~0.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { box, tube, cached } from "./figures.js";
import { M } from "./props.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, noise1, DEG } from "./util.js";
import { FM, Bucket, instances, mat4, xf, mergeGeos, paintGeo, quadFacing, earthTexture, signTexture as signTextureCached, sandbagGeo, plankGeo, beamGeo, stakeGeo, corrugatedGeo, hurdleGeo, duckboardGeo, clodGeo, stillWaterMaterial } from "./front-kit.js";
import { rifleKit, ladderKit, periscopeKit, brazierKit, ammoKit, bombBoxKit, tinKit, jarKit, shovelKit, pickKit, stretcherKit, gongKit, loopholeKit, kitInstances, kitObject, brazierGlow, signBoard, PMAT } from "./front-props.js";

// Construction styles. revet: weighted revetment kinds for wall panels.
export const TRENCH_STYLES = {
  british: {
    floorW: 1.2, depth: 1.5, parapet: 0.76, parapetEarth: 0.2, parados: 0.5, stepH: 0.7, stepD: 0.55, batter: 0.16,
    revet: [["planks", 3], ["bags", 3], ["iron", 2], ["wattle", 1]], stepFace: ["planks", "bags"], duck: true, dugout: "british",
    layout: "crenel", bay: 9, trav: 4.6, back: 3.4, gap: 75, wood: 0x847a68, bagCols: [0x9a8c70, 0x867a60, 0xa49678, 0x76694f, 0x8e8066, 0x6c6048],
    signs: ["FIRE BAY 4", "OXFORD ST.", "TO SUPPORT\nLINE", "DANGER\nSNIPER", "C COY H.Q."],
  },
  french: {
    floorW: 1.15, depth: 1.5, parapet: 0.74, parapetEarth: 0.2, parados: 0.45, stepH: 0.68, stepD: 0.55, batter: 0.2,
    revet: [["wattle", 4], ["bags", 2], ["planks", 1], ["iron", 1]], stepFace: ["wattle", "bags"], duck: true, dugout: "british",
    layout: "crenel", bay: 8, trav: 4.4, back: 3.2, gap: 70, wood: 0x827866, bagCols: [0x969078, 0x827c66, 0xa09a82, 0x74705c],
    signs: ["BOYAU 12", "P.C. DU\nCOMMANDANT", "TRANCHÉE\nDES SAULES", "ABRI 3"],
  },
  german: {
    floorW: 1.3, depth: 1.85, parapet: 0.7, parapetEarth: 0.2, parados: 0.55, stepH: 1.0, stepD: 0.62, batter: 0.1,
    revet: [["timber", 6], ["wattle", 2], ["bags", 1], ["concrete", 1.5]], stepFace: ["timber"], duck: true, dugout: "german",
    layout: "crenel", bay: 10, trav: 4.8, back: 3.6, gap: 75, wood: 0x7a6e5c, bagCols: [0x8c8878, 0x7c7a6a, 0x969282, 0x6e6c5e],
    signs: ["GRABEN 7", "UNTERSTAND 12", "ACHTUNG!\nSCHARFSCHÜTZEN", "ZUM K.T.K."], concrete: true,
  },
  gallipoli: {
    floorW: 0.95, depth: 1.45, parapet: 0.55, parapetEarth: 0.14, parados: 0.3, stepH: 0.6, stepD: 0.45, batter: 0.08,
    revet: [["earth", 7], ["bags", 1]], stepFace: ["earth"], duck: false, dugout: "gallipoli",
    layout: "winding", bay: 6, gap: 22, wood: 0x8a7c64, bagCols: [0x9c8c6a, 0x887a5c, 0xa69674, 0x928260], dry: true, cover: 0.3, rough: 0.12,
    signs: [],
  },
};
export function trenchStyle(s) {
  const key = s.style || ({ ottoman: "gallipoli", german: "german", austrian: "german", french: "french", italian: "french", belgian: "french" }[s.army]) || (s.front === "gallipoli" ? "gallipoli" : "british");
  const st = { ...(TRENCH_STYLES[key] || TRENCH_STYLES.british), key };
  if (s.front === "gallipoli" && key !== "gallipoli") Object.assign(st, { ...TRENCH_STYLES.gallipoli, bagCols: st.bagCols, key: "gallipoli" });
  return st;
}

// ------------------------------------------------------------------ layout
export function trenchPath(st, s, r) {
  if (s.path) return { pts: s.path.map((p) => [p[0], p[1]]), bays: null };
  const len = s.length ?? 64;
  const layout = s.layout || st.layout;
  const bay = s.bay ?? st.bay;
  const pts = [], bays = new Set();
  if (layout === "straight") { pts.push([-len / 2, 0], [len / 2, 0]); bays.add(0); return { pts, bays }; }
  if (layout === "crenel") {
    const trav = s.traverse ?? st.trav, back = s.back ?? st.back, P = bay + trav;
    const k0 = Math.floor(-len / 2 / P), k1 = Math.ceil(len / 2 / P);
    for (let k = k0; k <= k1; k++) {
      const x0 = k * P - bay / 2, x1 = k * P + bay / 2;
      if (!pts.length) pts.push([x0, 0]);
      bays.add(pts.length - 1);
      pts.push([x1, 0]);
      if (k < k1) pts.push([x1, back], [x1 + trav, back], [x1 + trav, 0]);
    }
    return { pts, bays };
  }
  // zigzag / winding: the segment through the origin runs along X
  const seg = layout === "winding" ? 4.2 : bay * 0.8;
  const right = [[bay / 2, 0]], left = [[-bay / 2, 0]];
  for (const [arr, sgn] of [[right, 1], [left, -1]]) {
    let a = 0, x = arr[0][0], z = 0, i = 0;
    while (Math.abs(x) < len / 2) {
      if (layout === "winding") a = clamp(a + (r() - 0.5) * 1.1 - z * 0.04, -0.75, 0.75);
      else a = (i % 2 ? -1 : 1) * 0.62;
      const L = layout === "winding" ? seg * (0.7 + r() * 0.6) : seg;
      x += Math.cos(a) * L * sgn; z += Math.sin(a) * L;
      arr.push([x, z]); i++;
    }
  }
  pts.push(...left.reverse(), ...right);
  return { pts, bays: null };
}

// segment records
function segments(pts, bays) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const d = [dx / len, dz / len], n = [-d[1], d[0]];
    const bay = bays ? bays.has(i) : Math.abs(d[0]) > 0.62;
    segs.push({ i, a, b, d, n, len, bay, front: n[1] < 0 ? 1 : -1 });
  }
  return segs;
}
// Offset polyline (per-segment offsets, sigma +1 = left normal side). Returns join points [x,z].
function offsetLine(segs, sigma, off) {
  const out = [];
  for (let i = 0; i <= segs.length; i++) {
    const s0 = segs[i - 1], s1 = segs[i];
    if (!s0) { const o = off(s1) * sigma; out.push([s1.a[0] + s1.n[0] * o, s1.a[1] + s1.n[1] * o]); continue; }
    if (!s1) { const o = off(s0) * sigma; out.push([s0.b[0] + s0.n[0] * o, s0.b[1] + s0.n[1] * o]); continue; }
    const o0 = off(s0) * sigma, o1 = off(s1) * sigma;
    const p0 = [s0.a[0] + s0.n[0] * o0, s0.a[1] + s0.n[1] * o0], p1 = [s1.a[0] + s1.n[0] * o1, s1.a[1] + s1.n[1] * o1];
    const cr = s0.d[0] * s1.d[1] - s0.d[1] * s1.d[0];
    if (Math.abs(cr) < 1e-3) { const q = [s0.b[0] + s0.n[0] * o0, s0.b[1] + s0.n[1] * o0]; out.push([(q[0] + p1[0]) / 2, (q[1] + p1[1]) / 2]); continue; }
    const t = ((p1[0] - p0[0]) * s1.d[1] - (p1[1] - p0[1]) * s1.d[0]) / cr;
    out.push([p0[0] + s0.d[0] * t, p0[1] + s0.d[1] * t]);
  }
  return out;
}
function pointInPoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function segDist(x, z, a, b) {
  const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1;
  const h = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / L2);
  return Math.hypot(x - a[0] - vx * h, z - a[1] - vz * h);
}

// ------------------------------------------------------------------ the trench
// Returns { plan, surf(x,z) (uncut ground incl. mounds), cutAt(x,z) -> floor or null, inTrench(x,z), walkY(x,z),
//           build(group, env) -> dressing record }.
export function trenchPlan(s, st, ground0) {
  const r = rng((s.seed ?? 3) * 7 + 1);
  const { pts, bays } = trenchPath(st, s, r);
  const segs = segments(pts, bays);
  const wf = (s.width ?? st.floorW) / 2;
  const stepD = st.stepD, stepH = s.stepH ?? st.stepH, bat = st.batter;
  const depth = s.depth ?? st.depth;
  const bottomOff = (sg, side) => (sg.bay && side === sg.front ? wf + stepD : wf);
  // floor level along the path: ground0 at the path points minus depth, smoothed
  const yAt = pts.map((p) => ground0(p[0], p[1]) - depth);
  for (const sg of segs) { sg.y0 = yAt[sg.i]; sg.y1 = yAt[sg.i + 1]; }
  const lines = {};
  for (const side of [1, -1]) {
    lines[side] = {
      bot: offsetLine(segs, side, (sg) => bottomOff(sg, side)),
      top: offsetLine(segs, side, (sg) => bottomOff(sg, side) + bat),
      cut: offsetLine(segs, side, (sg) => bottomOff(sg, side) + bat + 0.1),
      lip: offsetLine(segs, side, (sg) => bottomOff(sg, side) + bat + 0.55),
      riser: offsetLine(segs, side, () => wf),
    };
  }
  const poly = (k) => [...lines[1][k], ...lines[-1][k].slice().reverse()];
  const cutPoly = poly("cut"), topPoly = poly("top"), botPoly = poly("bot");
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const bbox = [Math.min(...xs) - 2, Math.min(...zs) - 2.5, Math.max(...xs) + 2, Math.max(...zs) + 2.5];
  const inBox = (x, z) => x > bbox[0] && x < bbox[2] && z > bbox[1] && z < bbox[3];
  // nearest segment
  const nearest = (x, z) => {
    let best = null, bd = 1e9, bu = 0, bv = 0;
    for (const sg of segs) {
      const px = x - sg.a[0], pz = z - sg.a[1];
      const u = px * sg.d[0] + pz * sg.d[1], v = px * sg.n[0] + pz * sg.n[1];
      const dd = Math.hypot(u - clamp(u, 0, sg.len), v);
      if (dd < bd) { bd = dd; best = sg; bu = u; bv = v; }
    }
    return { sg: best, u: bu, v: bv, d: bd };
  };
  const floorAt = (sg, u) => lerp(sg.y0, sg.y1, clamp(u / sg.len));
  // mound profiles: parapet in front, parados behind
  const P = { earth: st.parapetEarth, total: s.parapet ?? st.parapet, slope: 4.2 };
  const R = { earth: 0.12, total: st.parados, slope: 3.2 };
  const bank = P.total - 0.1;   // earth banked behind the bags stays below the bag crest
  const parapetH = (d) => d < 0.5 ? P.earth : d < 1.15 ? lerp(P.earth, bank, smoothstep(0.5, 1.15, d)) : bank * (1 - smoothstep(1.15, P.slope, d)) * (1 + 0.06 * Math.sin(d * 3) * smoothstep(1.4, 2.2, d));
  const paradosH = (d) => d < 0.35 ? R.earth : d < 0.95 ? lerp(R.earth, R.total, smoothstep(0.35, 0.95, d)) : R.total * (1 - smoothstep(0.95, R.slope, d));
  // distance to the top-edge polygon and front/back classification (ray toward +Z crosses the trench)
  // edges of the top polygon bucketed along X (the mound only reaches ~5 m from the line)
  const BK = 3, MARGIN = 5.5, buckets = new Map();
  for (let i = 0, j = topPoly.length - 1; i < topPoly.length; j = i++) {
    const a = topPoly[j], b = topPoly[i];
    const k0 = Math.floor((Math.min(a[0], b[0]) - MARGIN) / BK), k1 = Math.floor((Math.max(a[0], b[0]) + MARGIN) / BK);
    for (let k = k0; k <= k1; k++) { if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push([a, b]); }
  }
  let memoK = NaN, memoV = null;
  const moundInfo = (x, z) => {
    if (x < bbox[0] - 5 || x > bbox[2] + 5 || z < bbox[1] - 5 || z > bbox[3] + 5) return null;
    const key = x * 131071.3 + z;
    if (key === memoK) return memoV;
    const list = buckets.get(Math.floor(x / BK));
    let d = 1e9, cross = 0;
    if (list) for (const [a, b] of list) {
      d = Math.min(d, segDist(x, z, a, b));
      // ray from (x,z) toward +Z: does edge a-b cross x at z' > z ?
      if ((a[0] > x) !== (b[0] > x)) { const zz = a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); if (zz > z) cross++; }
    }
    memoK = key; memoV = { d, front: cross > 0 };
    return memoV;
  };
  const mound = (x, z) => {
    const mi = moundInfo(x, z);
    if (!mi) return [0, 0];
    const h = mi.front ? parapetH(mi.d) : paradosH(mi.d);
    const n = noise2(x * 0.7, z * 0.7) * 0.04 * (mi.d > 1.3 && mi.d < 3 ? 1 : 0);
    return [h + n, mi.d < 4.5 ? (mi.front ? 1 : 0.7) * (1 - smoothstep(1.5, 4.5, mi.d)) : 0];
  };
  // dugouts: hero bay (nearest bay to heroX) and the next; rear wall (British/French) or front wall (German)
  const dugouts = [];
  const heroX = s.heroX ?? 0;
  if (s.dugouts !== false) {
    const nd = typeof s.dugouts === "number" ? s.dugouts : 2;
    const bayList = segs.filter((sg) => sg.bay).sort((a, b) => Math.abs((a.a[0] + a.b[0]) / 2 - heroX) + Math.abs(a.a[1]) - Math.abs((b.a[0] + b.b[0]) / 2 - heroX) - Math.abs(b.a[1]));
    for (let k = 0; k < nd && k < bayList.length; k++) {
      const sg = bayList[k];
      const german = st.dugout === "german";
      const side = german ? sg.front : -sg.front;
      const u = sg.len * (k === 0 ? (s.dugoutAt ?? 0.72) : 0.3);
      const dg = { sg, side, u, german, w: german ? 0.95 : 0.9, h: german ? 1.4 : 1.6, gallipoli: st.dugout === "gallipoli", depthIn: 3.2, drop: 2.2 };
      const B0 = lines[side].bot[sg.i];
      dg.wallU = u + (sg.a[0] - B0[0]) * sg.d[0] + (sg.a[1] - B0[1]) * sg.d[1];
      const out = [sg.n[0] * side, sg.n[1] * side];
      const c = [B0[0] + sg.d[0] * dg.wallU, B0[1] + sg.d[1] * dg.wallU];
      const P2 = (a, b) => [c[0] + sg.d[0] * a + out[0] * b, c[1] + sg.d[1] * a + out[1] * b];
      const hw = dg.w / 2 + 0.25;
      dg.foot = [P2(-hw, 0.08), P2(hw, 0.08), P2(hw, dg.depthIn + 0.3), P2(-hw, dg.depthIn + 0.3)];
      dg.cap = [P2(-hw - 0.3, bat + 0.02), P2(hw + 0.3, bat + 0.02), P2(hw + 0.3, dg.depthIn + 0.6), P2(-hw - 0.3, dg.depthIn + 0.6)];
      dg.floorY = lerp(sg.y0, sg.y1, clamp(u / sg.len));
      dugouts.push(dg);
    }
  }
  const inDugout = (x, z) => { for (const dg of dugouts) if (pointInPoly(x, z, dg.foot)) return dg; return null; };
  const inTrench = (x, z) => inBox(x, z) && pointInPoly(x, z, cutPoly);
  const inFloor = (x, z) => inBox(x, z) && pointInPoly(x, z, botPoly);
  const plan = { segs, pts, lines, wf, stepD, stepH, bat, depth, P, R, bbox, nearest, floorAt, inTrench, inFloor, mound, moundInfo, st, r, dugouts, inDugout };
  return plan;
}

// Terrain height near the trench: cut inside, mounds outside. base(x,z) = ground incl. craters.
export function trenchHeight(plan, base) {
  return (x, z) => {
    if (plan.inTrench(x, z)) { const q = plan.nearest(x, z); return plan.floorAt(q.sg, q.u) - 0.45; }
    const dg = plan.dugouts.length ? plan.inDugout(x, z) : null;
    if (dg) return dg.floorY - dg.drop - 0.8;      // carved for the stairwell (capped from above)
    return base(x, z) + plan.mound(x, z)[0];
  };
}

// Walkable surface: duckboards, fire steps, floor; terrain elsewhere.
export function walkFn(plan, terrainAt, o = {}) {
  const duck = o.duck;
  return (x, z) => {
    if (plan.inFloor(x, z)) {
      const q = plan.nearest(x, z);
      const y = plan.floorAt(q.sg, q.u);
      const vf = q.v * q.sg.front;
      if (q.sg.bay && vf > plan.wf - 0.02) return y + plan.stepH;
      if (duck && Math.abs(q.v) < 0.3) return y + 0.1;
      return y + 0.02;
    }
    return terrainAt(x, z);
  };
}

// ------------------------------------------------------------------ geometry
// Earth wall panel between bottom edge B0-B1 and top edge T0-T1, with an outward lip to L0-L1.
function wallGeo(B0, B1, T0, T1, L0, L1, yb0, yb1, yt0, yt1, yl0, yl1, o) {
  const len = Math.hypot(B1[0] - B0[0], B1[1] - B0[1]);
  const H = Math.max(yt0 - yb0, yt1 - yb1);
  const nu = Math.max(2, Math.round(len / 0.22)), nv = Math.max(3, Math.round(H / 0.12));
  const rows = nv + 2;
  const pos = [], idx = [], uvs = [];
  const inx = o.inward[0], inz = o.inward[1];
  const holes = o.holes || [];
  const U0 = o.u0 ?? 0;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    let x, y, z;
    if (j <= nv) {
      const v = j / nv;
      const bx = lerp(B0[0], B1[0], u), bz = lerp(B0[1], B1[1], u), tx = lerp(T0[0], T1[0], u), tz = lerp(T0[1], T1[1], u);
      x = lerp(bx, tx, v); z = lerp(bz, tz, v);
      y = lerp(lerp(yb0, yb1, u), lerp(yt0, yt1, u), v);
      // earthy relief, fixed at the panel edges so corners stay closed
      const edge = Math.min(u, 1 - u) * len;
      const k = smoothstep(0, 0.35, edge) * smoothstep(0, 0.12, Math.min(v, 1 - v) * H);
      const q = x * 1.7 + z * 1.3;
      const strata = y / 0.31 + fbm2(q * 0.4, 3.3, 2) * 0.8;
      const ledge = smoothstep(0.72, 0.95, strata - Math.floor(strata)) * 0.9;
      const n = (fbm2(q * 1.4, y * 1.6, 3) + noise2(q * 6, y * 5) * 0.35 + Math.max(0, noise2(q * 3.1, y * 11)) * 0.5 - ledge) * (o.rough ?? 0.04) * k;
      x += inx * n; z += inz * n;
    } else {
      const v = j === nv + 1 ? 0.45 : 1;
      const tx = lerp(T0[0], T1[0], u), tz = lerp(T0[1], T1[1], u), lx = lerp(L0[0], L1[0], u), lz = lerp(L0[1], L1[1], u);
      x = lerp(tx, lx, v); z = lerp(tz, lz, v);
      y = lerp(lerp(yt0, yt1, u), lerp(yl0, yl1, u), v) + (j === nv + 1 ? 0.03 : 0);
    }
    pos.push(x, y, z);
    uvs.push((U0 + u * len) / 2.2, (j <= nv ? (j / nv) * H : H + (j - nv) * 0.3) / 2.2);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < nu; i++) {
    const uc = ((i + 0.5) / nu) * len, vc = j < nv ? ((j + 0.5) / nv) * H : 99;
    if (holes.some((h) => uc > h[0] && uc < h[1] && vc > h[2] && vc < h[3])) continue;
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (o.flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (o.color != null) {
    // damp dark foot, soil strata, patches of lighter spoil, a lighter lip at the top
    const base = new THREE.Color(o.color), c = new THREE.Color();
    const col = new Float32Array(pos.length);
    const yb = Math.min(yb0, yb1), H2 = Math.max(0.5, H);
    for (let k = 0; k < pos.length / 3; k++) {
      const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
      const hv = (y - yb) / H2;
      const q = x * 0.8 + z * 0.6;
      let f = 0.55 + 0.45 * smoothstep(0.0, 0.35, hv);
      f *= 0.84 + 0.2 * Math.sin(y * (o.chalk ? 9 : 13) + fbm2(q * 0.7, y * 0.5, 2) * 4);
      f *= 0.8 + 0.4 * (fbm2(q * 0.9 + 5, y * 1.3, 3) + 0.5);
      if (hv > 1.02) f *= 1.08;
      c.copy(base).multiplyScalar(f);
      if (o.chalk && Math.sin(y * 7 + q * 0.3) > 0.93) c.multiplyScalar(0.55);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  return g;
}
// Flat-ish strip between two edges (floor), grid with gentle ruts.
function floorGeo(A0, A1, C0, C1, y0, y1, o = {}) {
  const len = Math.max(Math.hypot(A1[0] - A0[0], A1[1] - A0[1]), Math.hypot(C1[0] - C0[0], C1[1] - C0[1]));
  const nu = Math.max(2, Math.round(len / 0.2)), nv = 6;
  const pos = [], idx = [], uvs = [];
  const wid = Math.hypot(C0[0] - A0[0], C0[1] - A0[1]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    const x = lerp(lerp(A0[0], A1[0], u), lerp(C0[0], C1[0], u), v), z = lerp(lerp(A0[1], A1[1], u), lerp(C0[1], C1[1], u), v);
    uvs.push(x / 2.4 + z * 0.13, z / 2.4 - x * 0.07 + v * wid / 2.4);
    const rut = (fbm2(x * 0.9, z * 0.9, 3) * 0.1 + noise2(x * 4, z * 4) * 0.02) * (o.rough ?? 1) - 0.03 * Math.sin(v * Math.PI) ** 2;
    pos.push(x, lerp(y0, y1, u) + rut, z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (o.flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function quadGeo(pa, pb, pc, pd) {
  // two triangles a-b-c, a-c-d (points [x,y,z])
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...pa, ...pb, ...pc, ...pa, ...pc, ...pd], 3));
  g.computeVertexNormals();
  return g;
}
const yawTo = (vx, vz) => Math.atan2(vx, vz);          // rotate local +Z onto (vx, vz)
const yawAlong = (tx, tz) => Math.atan2(-tz, tx);        // rotate local +X onto (tx, tz)

// ------------------------------------------------------------------ build
// env: { surf(x,z), terrainAt(x,z), soil, night, time, weather, water (0..1), snow, dress (0..1), heroX }
export function buildTrench(plan, s, env) {
  const { segs, lines, wf, stepD, stepH, bat, st } = plan;
  const r = rng((s.seed ?? 3) * 13 + 5);
  const group = new THREE.Group();
  const B = new Bucket();
  const earthKind = env.soil.chalk ? "chalk" : env.soil.key === "gallipoli" || env.soil.key === "desert" ? "gallipoli" : "clay";
  const wallMat = M("fr-wallvc-" + earthKind, { color: 0xffffff, vertexColors: true, map: earthTexture(earthKind), roughness: 0.95, hatch: 1.3, paint: 0.25 });
  const floorMat = FM.mud(env.floorColor);
  const stepMat = FM.wallEarth(env.stepColor ?? env.wallColor);
  const heroX = env.heroX ?? 0;
  const dressR = s.dressRange ?? 26;
  const near = (x, z) => Math.abs(x - heroX) < dressR && Math.abs(z) < 12;
  const lod = (x) => (Math.abs(x - heroX) < 18 ? 0 : 1);
  const bags = [[], []], bagV = [[[], [], []], [[], [], []]], beamsC = [], planks = [], stakes = [], sheets = [], hurdles = [], boards = [], beams = [], stones = [], ducks = [[], []];
  const bagCols = st.bagCols;
  const bagC = (hv = 1) => {
    let c = new THREE.Color(bagCols[Math.floor(r() * bagCols.length)]);
    c.multiplyScalar(0.78 + 0.22 * r());
    if (r() < 0.18) c.lerp(new THREE.Color(0x5a4e3e), 0.45);        // mud-caked
    c.multiplyScalar(0.72 + 0.28 * clamp(hv));                          // wetter and dirtier low down
    if (env.snow) c.lerp(new THREE.Color(0xd8dce0), 0.15);
    if (env.wet) c.multiplyScalar(0.85);
    return c.getHex();
  };
  const W = (sg, side) => (sg.bay && side === sg.front ? wf + stepD : wf);
  const rec = { dugouts: [], ladders: [], periscopes: [], bays: [], lights: [], updates: [] };
  const hero = segs.reduce((b, sg) => (sg.bay && (!b || Math.abs((sg.a[0] + sg.b[0]) / 2 - heroX) + Math.abs(sg.a[1]) < Math.abs((b.a[0] + b.b[0]) / 2 - heroX) + Math.abs(b.a[1])) ? sg : b), null);
  rec.hero = hero;
  // which wall faces the parapet (front earth) — sampled just outside the wall
  const outsideFront = (x, z) => { const mi = plan.moundInfo(x, z); return mi ? mi.front : false; };
  const revetPick = () => { const tot = st.revet.reduce((a, b) => a + b[1], 0); let k = r() * tot; for (const [n, w] of st.revet) { if ((k -= w) <= 0) return n; } return st.revet[0][0]; };
  const dugoutSpecs = plan.dugouts;
  // overhead cover (Gallipoli): a few bays roofed with logs and sandbags, never the hero bay
  const covered = new Set();
  if (st.cover && s.cover !== false) for (const sg of segs) if (sg !== hero && sg.len > 2.5 && r() < (s.cover ?? st.cover)) covered.add(sg);
  // ---------------------------------------------------------------- walls
  for (const sg of segs) {
    for (const side of [1, -1]) {
      const L = lines[side];
      const B0 = L.bot[sg.i], B1 = L.bot[sg.i + 1], T0 = L.top[sg.i], T1 = L.top[sg.i + 1], L0 = L.lip[sg.i], L1 = L.lip[sg.i + 1];
      const inward = [-sg.n[0] * side, -sg.n[1] * side];
      const yb0 = plan.floorAt(sg, 0) - 0.08, yb1 = plan.floorAt(sg, sg.len) - 0.08;
      const yt0 = env.surf(T0[0], T0[1]), yt1 = env.surf(T1[0], T1[1]);
      const yl0 = env.surf(L0[0], L0[1]) - 0.07, yl1 = env.surf(L1[0], L1[1]) - 0.07;
      const holes = [];
      for (const dg of dugoutSpecs) if (dg.sg === sg && dg.side === side) {
        // the door is cut in the wall at along-distance (measured from the bottom join)
        holes.push([dg.wallU - dg.w / 2 - 0.05, dg.wallU + dg.w / 2 + 0.05, -1, dg.h + 0.06]);
      }
      const wg = wallGeo(B0, B1, T0, T1, L0, L1, yb0, yb1, yt0, yt1, yl0, yl1, { inward, holes, rough: st.rough ?? 0.04, flip: side === -1, color: env.wallColor, chalk: !!env.soil.chalk });
      B.addRaw(wallMat, wg);
      // ---------------- revetment
      const wlen = Math.hypot(B1[0] - B0[0], B1[1] - B0[1]);
      const t = [(B1[0] - B0[0]) / wlen, (B1[1] - B0[1]) / wlen];
      const front = outsideFront(lerp(T0[0], T1[0], 0.5) - inward[0] * 0.8, lerp(T0[1], T1[1], 0.5) - inward[1] * 0.8);
      const isNear = near((B0[0] + B1[0]) / 2, (B0[1] + B1[1]) / 2);
      const Hw = (u) => lerp(yt0, yt1, u / wlen) - lerp(yb0, yb1, u / wlen);
      const baseY = (u) => lerp(yb0, yb1, u / wlen) + 0.08;
      // a point on the (battered) wall face at along u and height h above the floor
      const wallP = (u, h, out = 0) => {
        const k = h / Math.max(0.5, Hw(u)) * bat;
        const x = B0[0] + t[0] * u - inward[0] * k + inward[0] * out, z = B0[1] + t[1] * u - inward[1] * k + inward[1] * out;
        return [x, baseY(u) + h, z];
      };
      const yaw = yawTo(inward[0], inward[1]);
      const pitch = -Math.atan2(bat, Math.max(0.5, (Hw(0) + Hw(wlen)) / 2));
      // the part of the wall above the fire step (bay fronts) starts higher
      const stepHere = sg.bay && side === sg.front;
      const h0 = 0;
      // split into sub-panels of different construction
      let u0 = 0.12;
      let kind = s.revet || revetPick();
      while (u0 < wlen - 0.15) {
        const plen = Math.min(wlen - 0.12 - u0, 2.5 + r() * 3.5);
        const u1 = u0 + plen;
        if (!s.revet && r() < 0.45) kind = revetPick();
        const skip = (u) => dugoutSpecs.some((dg) => dg.sg === sg && dg.side === side && Math.abs(u - dg.wallU) < dg.w / 2 + 0.25);
        const lodK = lod((B0[0] + B1[0]) / 2);
        if (kind === "planks") {
          for (let h = h0 + 0.1; h < Hw(u0) - 0.05; h += 0.205) {
            let u = u0 + r() * 0.3;
            while (u < u1) {
              const pl = Math.min(u1 - u, 1.2 + r() * 1.3);
              if (pl > 0.3 && !skip(u + pl / 2)) {
                const p = wallP(u + pl / 2, h, 0.02);
                planks.push({ p, r: [yaw + (r() - 0.5) * 0.02, pitch + (r() - 0.5) * 0.04, (r() - 0.5) * 0.03], s: [pl, 1, 1], c: woodC(r, st.wood) });
              }
              u += pl + 0.01;
            }
          }
          for (let u = u0 + 0.1; u < u1; u += 1.1 + r() * 0.4) if (!skip(u)) { const p = wallP(u, 0, 0.07); stakes.push({ p: [p[0], p[1] - 0.1, p[2]], r: [r() * 6, pitch + (r() - 0.5) * 0.06, (r() - 0.5) * 0.06], s: [1, Hw(u) + 0.22, 1] }); }
        } else if (kind === "bags") {
          const ch = 0.128;
          for (let c = 0, h = 0.07; h < Hw(u0) - 0.04; c++, h += ch) {
            const header = c % 2 === 0;
            const pitchU = header ? 0.285 : 0.5;
            for (let u = u0 + (header ? 0.14 : 0.25) + (c % 4 === 1 ? 0.12 : 0); u < u1 - 0.08; u += pitchU) {
              if (skip(u)) continue;
              const p = wallP(u, h, header ? -0.2 : -0.1);
              const y2 = header ? yaw + Math.PI / 2 * (r() < 0.5 ? 1 : -1) : yaw;
              bags[lodK].push({ p, r: [y2 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.08 + (header ? 0 : pitch), (r() - 0.5) * 0.08], s: [0.95 + r() * 0.12, 0.9 + r() * 0.2, 0.95 + r() * 0.1], c: bagC(h / 1.2) });
            }
          }
        } else if (kind === "iron") {
          for (let u = u0 + 0.33; u < u1 - 0.2; u += 0.6) {
            if (skip(u)) continue;
            const hh = Math.min(1.83, Hw(u) + 0.05);
            const p = wallP(u, hh / 2 + 0.02, 0.03);
            sheets.push({ p, r: [yaw + (r() - 0.5) * 0.04, pitch + (r() - 0.5) * 0.05, Math.PI / 2 + (r() - 0.5) * 0.03], s: [hh / 1.83, 1, 1], c: r() < 0.4 ? 0x8e6c52 : r() < 0.5 ? 0x86827a : 0x74706a });
            if (Hw(u) > 1.95) { const p2 = wallP(u, hh + 0.2, 0.03); planks.push({ p: p2, r: [yaw, pitch, 0], s: [0.62, 1, 1], c: woodC(r, st.wood) }); }
          }
          for (let u = u0 + 0.05; u < u1; u += 1.2) if (!skip(u)) { const p = wallP(u, 0, 0.08); stakes.push({ p: [p[0], p[1] - 0.1, p[2]], r: [r() * 6, pitch, (r() - 0.5) * 0.05], s: [1, Hw(u) + 0.2, 1] }); }
        } else if (kind === "wattle") {
          for (let u = u0 + 1.0; u < u1 + 0.2; u += 2.0) {
            if (skip(u)) continue;
            const p = wallP(Math.min(u, u1 - 0.2), 0.0, 0.03);
            const sy = Math.min(1.25, (Hw(u) + 0.1) / 1.3);
            hurdles.push({ p: [p[0], p[1] - 0.04, p[2]], r: [yaw + (r() - 0.5) * 0.03, pitch, (r() - 0.5) * 0.02], s: [1, sy, 1], v: Math.floor(r() * 2) });
            if (Hw(u) > 1.7) { const p2 = wallP(Math.min(u, u1 - 0.2), 1.3 * sy - 0.05, 0.03); hurdles.push({ p: p2, r: [yaw, pitch, 0], s: [1, (Hw(u) - 1.3 * sy + 0.15) / 1.3, 1], v: 1 }); }
          }
        } else if (kind === "timber") {
          for (let u = u0 + 0.11; u < u1 - 0.05; u += 0.215) {
            if (skip(u)) continue;
            const hh = Hw(u) + 0.04;
            const p = wallP(u, hh / 2, 0.025);
            boards.push({ p, r: [yaw + (r() - 0.5) * 0.01, pitch, Math.PI / 2 + (r() - 0.5) * 0.015], s: [hh, 1.05, 1.4], c: woodC(r, st.wood) });
          }
          for (const hk of [0.35, Math.max(0.9, Hw(u0) - 0.35)]) {
            const pa = wallP((u0 + u1) / 2, hk, 0.09);
            beams.push({ p: pa, r: [yaw, pitch, 0], s: [u1 - u0, 0.12, 0.1], c: woodC(r, st.wood, 0.8) });
          }
          for (let u = u0 + 0.2; u < u1; u += 1.6) if (!skip(u)) { const p = wallP(u, Hw(u) / 2, 0.16); beams.push({ p, r: [yaw, pitch, 0], s: [0.14, Hw(u) + 0.1, 0.12], c: woodC(r, st.wood, 0.75) }); }
        } else if (kind === "concrete") {
          // cast concrete wall with shuttering marks, a plinth and weep holes
          const um = (u0 + u1) / 2, hh = Math.max(0.6, Hw(um) - 0.12);
          const p = wallP(um, hh / 2, 0.1);
          beamsC.push({ p, r: [yaw, pitch, 0], s: [u1 - u0 - 0.04, hh, 0.2] });
          const pl = wallP(um, 0.12, 0.16);
          beamsC.push({ p: pl, r: [yaw, 0, 0], s: [u1 - u0 - 0.04, 0.24, 0.12] });
        } else if (kind === "earth") {
          if (isNear) for (let k = 0; k < plen * 4; k++) {
            const u = u0 + r() * plen, h = 0.1 + r() * (Hw(u) - 0.2);
            const sz = 0.025 + r() * r() * 0.07;
            const p = wallP(u, h, -sz * 0.45);
            stones.push({ p, r: [r() * 6, r() * 6, r() * 6], s: [sz * 1.4, sz, sz * 1.1], c: r() < 0.5 ? 0x8a8272 : r() < 0.5 ? 0x6e675a : 0x7e7464 });
          }
        }
        u0 = u1;
      }
      // ---------------- sandbags on top: parapet courses (front earth) or a parados course
      const courses = front ? Math.max(0, Math.ceil((plan.P.total - plan.P.earth) / 0.122)) : (st.key === "gallipoli" ? 0 : 1);
      const lodK = lod((T0[0] + T1[0]) / 2);
      for (let c = 0; c < courses; c++) {
        const header = c % 2 === 1;
        const pitchU = header ? 0.285 : 0.5;
        const topC = c === courses - 1;
        for (let u = 0.05 + (header ? 0.14 : 0.25) + (c % 4 === 2 ? 0.12 : 0); u < wlen - 0.05; u += pitchU) {
          if (topC && r() < 0.12) continue;
          const tu = u / wlen;
          const px = lerp(T0[0], T1[0], tu) - inward[0] * (0.05 + c * 0.018 + (header ? 0.22 : 0.12)), pz = lerp(T0[1], T1[1], tu) - inward[1] * (0.05 + c * 0.018 + (header ? 0.22 : 0.12));
          const y = lerp(yt0, yt1, tu) + 0.06 + c * 0.122;
          const yw = header ? yaw + Math.PI / 2 * (r() < 0.5 ? 1 : -1) : yaw;
          const jit = topC ? 0.25 : 0.1;
          const col = env.snow && topC ? 0xd4d8dc : bagC();
          bags[lodK].push({ p: [px, y, pz], r: [yw + (r() - 0.5) * jit, (r() - 0.5) * jit * 0.6, (r() - 0.5) * jit * 0.6], s: [0.95 + r() * 0.12, 0.9 + r() * 0.2, 0.95 + r() * 0.1], c: col });
        }
      }
      sg["top" + side] = { T0, T1, yt0, yt1, inward, front, wlen, yaw, pitch, B0, B1, wallP, Hw, t };
    }
    // ---------------- floor strip and water
    const Lb = lines[1].bot, Rb = lines[-1].bot;
    const y0 = plan.floorAt(sg, 0), y1 = plan.floorAt(sg, sg.len);
    B.addRaw(floorMat, floorGeo(Lb[sg.i], Lb[sg.i + 1], Rb[sg.i], Rb[sg.i + 1], y0, y1, { rough: st.dry ? 0.6 : 1, flip: true }));
    if (env.water > 0) {
      const lvl = -0.075 + env.water * 0.2;
      const wq = quadFacing([Lb[sg.i][0], y0 + lvl, Lb[sg.i][1]], [Rb[sg.i][0], y0 + lvl, Rb[sg.i][1]], [Rb[sg.i + 1][0], y1 + lvl, Rb[sg.i + 1][1]], [Lb[sg.i + 1][0], y1 + lvl, Lb[sg.i + 1][1]], [0, 1, 0]);
      rec.waterGeos = rec.waterGeos || [];
      rec.waterGeos.push(wq);
    }
    // ---------------- fire step
    if (sg.bay) {
      const side = sg.front;
      const Rs = lines[side].riser, Bk = lines[side].bot;
      let segsU = [[0, 1]];
      const rLen = Math.hypot(Rs[sg.i + 1][0] - Rs[sg.i][0], Rs[sg.i + 1][1] - Rs[sg.i][1]);
      const offR = (sg.a[0] - Rs[sg.i][0]) * sg.d[0] + (sg.a[1] - Rs[sg.i][1]) * sg.d[1];
      for (const dg of dugoutSpecs) if (dg.sg === sg && dg.side === side) { const a = (dg.u + offR - dg.w / 2 - 0.12) / rLen, b = (dg.u + offR + dg.w / 2 + 0.12) / rLen; segsU = [[0, a], [b, 1]]; }
      const inwardS = [-sg.n[0] * side, 0, -sg.n[1] * side];
      for (const [ua, ub] of segsU) {
        const Ra = lerpP(Rs[sg.i], Rs[sg.i + 1], ua), Rb2 = lerpP(Rs[sg.i], Rs[sg.i + 1], ub), Ka = lerpP(Bk[sg.i], Bk[sg.i + 1], ua), Kb = lerpP(Bk[sg.i], Bk[sg.i + 1], ub);
        const ya = plan.floorAt(sg, ua * sg.len), yb = plan.floorAt(sg, ub * sg.len);
        const sh = stepH;
        B.addRaw(stepMat, quadFacing([Ra[0], ya + sh, Ra[1]], [Rb2[0], yb + sh, Rb2[1]], [Kb[0], yb + sh, Kb[1]], [Ka[0], ya + sh, Ka[1]], [0, 1, 0]));
        B.addRaw(stepMat, quadFacing([Ra[0], ya - 0.1, Ra[1]], [Rb2[0], yb - 0.1, Rb2[1]], [Rb2[0], yb + sh, Rb2[1]], [Ra[0], ya + sh, Ra[1]], inwardS));
        // end caps where the step stops at a dugout
        const dA = [-sg.d[0], 0, -sg.d[1]], dB = [sg.d[0], 0, sg.d[1]];
        if (ua > 0.001) B.addRaw(stepMat, quadFacing([Ra[0], ya - 0.1, Ra[1]], [Ra[0], ya + sh, Ra[1]], [Ka[0], ya + sh, Ka[1]], [Ka[0], ya - 0.1, Ka[1]], dA));
        if (ub < 0.999) B.addRaw(stepMat, quadFacing([Rb2[0], yb - 0.1, Rb2[1]], [Rb2[0], yb + sh, Rb2[1]], [Kb[0], yb + sh, Kb[1]], [Kb[0], yb - 0.1, Kb[1]], dB));
        // facing
        const fx = s.stepFace || st.stepFace[Math.floor(r() * st.stepFace.length)];
        const L2 = Math.hypot(Rb2[0] - Ra[0], Rb2[1] - Ra[1]);
        if (L2 < 0.3) continue;
        const tt = [(Rb2[0] - Ra[0]) / L2, (Rb2[1] - Ra[1]) / L2];
        const inward = [-sg.n[0] * side, -sg.n[1] * side];
        const yawI = yawTo(inward[0], inward[1]);
        if (fx === "planks" || fx === "timber") {
          const thick = fx === "timber" ? 1.6 : 1;
          for (let h = 0.1; h < sh; h += 0.205) for (let u = 0; u < L2 - 0.2;) {
            const pl = Math.min(L2 - u, 1.4 + r() * 1.2);
            planks.push({ p: [Ra[0] + tt[0] * (u + pl / 2) + inward[0] * 0.02, lerp(ya, yb, (u + pl / 2) / L2) + h, Ra[1] + tt[1] * (u + pl / 2) + inward[1] * 0.02], r: [yawI, 0, (r() - 0.5) * 0.02], s: [pl, 1, thick], c: woodC(r, st.wood) });
            u += pl + 0.01;
          }
          // step top boards
          for (let k = 0; k < 2; k++) for (let u = 0; u < L2 - 0.2;) {
            const pl = Math.min(L2 - u, 1.6 + r());
            const off = 0.14 + k * 0.25;
            planks.push({ p: [Ra[0] + tt[0] * (u + pl / 2) - inward[0] * off, lerp(ya, yb, (u + pl / 2) / L2) + sh + 0.016, Ra[1] + tt[1] * (u + pl / 2) - inward[1] * off], r: [yawI, Math.PI / 2, (r() - 0.5) * 0.02], s: [pl, 1.2, thick], c: woodC(r, st.wood, 0.9) });
            u += pl + 0.02;
          }
          for (let u = 0.3; u < L2; u += 1.5) stakes.push({ p: [Ra[0] + tt[0] * u + inward[0] * 0.06, lerp(ya, yb, u / L2) - 0.1, Ra[1] + tt[1] * u + inward[1] * 0.06], r: [r() * 6, 0, 0], s: [1, sh + 0.12, 1] });
        } else if (fx === "bags") {
          for (let c = 0, h = 0.07; h < sh; c++, h += 0.128) {
            const header = c % 2 === 0;
            for (let u = header ? 0.14 : 0.25; u < L2 - 0.1; u += header ? 0.285 : 0.5) {
              const yw = header ? yawI + Math.PI / 2 * (r() < 0.5 ? 1 : -1) : yawI;
              bags[lod(Ra[0] + tt[0] * u)].push({ p: [Ra[0] + tt[0] * u - inward[0] * (header ? 0.2 : 0.1), lerp(ya, yb, u / L2) + h, Ra[1] + tt[1] * u - inward[1] * (header ? 0.2 : 0.1)], r: [yw + (r() - 0.5) * 0.1, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08], s: [0.95 + r() * 0.1, 0.95 + r() * 0.12, 1], c: bagC() });
            }
          }
        } else if (fx === "wattle") {
          for (let u = 1.0; u < L2 + 0.4; u += 2.0) hurdles.push({ p: [Ra[0] + tt[0] * Math.min(u, L2 - 0.3) + inward[0] * 0.03, lerp(ya, yb, u / L2) - 0.04, Ra[1] + tt[1] * Math.min(u, L2 - 0.3) + inward[1] * 0.03], r: [yawI, 0, 0], s: [1, (sh + 0.08) / 1.3, 1], v: 0 });
        }
      }
    }
    // ---------------- duckboards
    if ((s.duckboards ?? st.duck) !== false && st.duck !== false) {
      const L2 = sg.len - 0.7;
      const yawD = yawAlong(sg.d[0], sg.d[1]);
      for (let u = 0.35 + 0.92; u < sg.len - 0.3; u += 1.86) {
        const x = sg.a[0] + sg.d[0] * u, z = sg.a[1] + sg.d[1] * u;
        const sunk = r() < 0.15;
        const y = plan.floorAt(sg, u) - 0.02 - (sunk ? 0.05 : 0) + (r() - 0.5) * 0.02;
        ducks[r() < 0.12 ? 1 : 0].push({ p: [x + sg.n[0] * (r() - 0.5) * 0.06, y, z + sg.n[1] * (r() - 0.5) * 0.06], r: [yawD + (r() - 0.5) * 0.04, (r() - 0.5) * 0.05, (r() - 0.5) * 0.06], s: [Math.min(1, (sg.len - u + 0.6) / 1.83), 1, 1], c: woodC(r, 0x867a66) });
      }
    }
    if (sg.bay) rec.bays.push(sg);
  }
  // ---------------------------------------------------------------- end caps at both ends of the line
  for (const end of [0, segs.length]) {
    const Lb = lines[1].bot[end], Rb = lines[-1].bot[end], Lt = lines[1].top[end], Rt = lines[-1].top[end];
    const sg = segs[Math.min(end, segs.length - 1)];
    const yF = end === 0 ? sg.y0 : sg.y1;
    const dir = end === 0 ? [sg.d[0], 0, sg.d[1]] : [-sg.d[0], 0, -sg.d[1]];
    B.addRaw(stepMat, quadFacing([Lb[0], yF - 0.1, Lb[1]], [Rb[0], yF - 0.1, Rb[1]], [Rt[0], env.surf(Rt[0], Rt[1]), Rt[1]], [Lt[0], env.surf(Lt[0], Lt[1]), Lt[1]], dir));
  }
  // ---------------------------------------------------------------- dugouts
  for (const dg of dugoutSpecs) {
    buildDugout(group, B, dg, plan, env, r, rec);
    // earth cap closing the carved terrain above the stairwell
    const [c0, c1, c2, c3] = dg.cap, N = 10, pos = [], col = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N;
      const x = lerp(lerp(c0[0], c1[0], u), lerp(c3[0], c2[0], u), v), z = lerp(lerp(c0[1], c1[1], u), lerp(c3[1], c2[1], u), v);
      const rim = i === 0 || j === 0 || i === N || j === N;
      const y = env.surf(x, z) + (rim ? -0.04 : 0.006);
      pos.push(x, y, z);
      const c = env.paint ? env.paint(x, y, z, 0, 1, 0) : [0.3, 0.26, 0.2];
      col.push(c[0], c[1], c[2]);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    cg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    cg.setIndex(idx);
    cg.computeVertexNormals();
    if (cg.attributes.normal.getY(0) < 0) { const ia = cg.index.array; for (let k = 0; k < ia.length; k += 3) { const t = ia[k + 1]; ia[k + 1] = ia[k + 2]; ia[k + 2] = t; } cg.computeVertexNormals(); }
    const cm = new THREE.Mesh(cg, FM.earth()); cm.receiveShadow = true; cm.castShadow = false;
    group.add(cm);
  }
  // ---------------------------------------------------------------- overhead cover
  for (const sg of covered) {
    const Lt = lines[1].top, Rt = lines[-1].top;
    const n = Math.floor(sg.len / 0.24);
    const logs = [];
    for (let k = 1; k < n - 1; k++) {
      const u = k / n;
      const a = lerpP(Lt[sg.i], Lt[sg.i + 1], u), b = lerpP(Rt[sg.i], Rt[sg.i + 1], u);
      const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, span = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.9;
      const y = Math.max(env.surf(a[0], a[1]), env.surf(b[0], b[1])) + 0.06;
      logs.push({ p: [cx, y, cz], r: [yawTo(sg.d[0], sg.d[1]), 0, Math.PI / 2 + (r() - 0.5) * 0.05], s: [1 + (r() - 0.5) * 0.2, span, 1 + (r() - 0.5) * 0.2], c: woodC(r, 0x8a7458) });
      if (k % 2 === 0) for (const off of [-0.3, 0.3]) bags[0].push({ p: [cx + sg.n[0] * off, y + 0.16, cz + sg.n[1] * off], r: [yawAlong(sg.d[0], sg.d[1]) + (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.1], s: 1, c: bagC() });
    }
    const lm = instances(cached("fk:log", () => new THREE.CylinderGeometry(0.1, 0.11, 1, 7)), FM.stake(0x7a6650), logs);
    if (lm) group.add(lm);
  }
  // ---------------------------------------------------------------- instanced revetment
  const add = (o) => { if (o) group.add(o); };
  for (const lodK of [0, 1]) {
    bags[lodK].forEach((b, i) => bagV[lodK][i % 3].push(b));
    for (let v = 0; v < 3; v++) add(instances(sandbagGeo(lodK, v), FM.bag(), bagV[lodK][v]));
  }
  add(instances(plankGeo(), FM.plank(0xffffff), planks));
  add(instances(stakeGeo(), FM.stake(0x6a5640), stakes));
  add(instances(corrugatedGeo(), M("fr-corr", { color: 0xffffff, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide, hatch: 1.1, paint: 0.4, lineW: 0.55 }), sheets));
  for (const v of [0, 1]) add(instances(hurdleGeo(v), FM.wattle(0x7a664a), hurdles.filter((h) => h.v === v)));
  add(instances(plankGeo(), FM.timber(0xffffff), boards));
  add(instances(beamGeo(), FM.timber(0xffffff), beams));
  add(instances(beamGeo(), concreteMat(), beamsC));
  // German concrete MG post set into the first traverse beside the hero bay
  if (st.concrete && s.concrete !== false && hero) {
    const nxt = segs[hero.i + 1], nxt2 = segs[hero.i + 2];
    if (nxt && nxt2 && !nxt.bay) {
      const cx = (nxt.a[0] + nxt2.b[0]) / 2, cz = Math.min(nxt.a[1], nxt2.a[1]) - 0.2;
      const pb = concretePost();
      pb.position.set(cx + 0.2, env.surf(cx, cz) - 0.95, cz);
      group.add(pb);
      rec.concretePost = [cx, env.surf(cx, cz) + 0.6, cz];
    }
  }
  add(instances(clodGeo(1), M("fr-stones", { color: 0xffffff, roughness: 0.9, hatch: 1.2, flat: true }), stones, { cast: false }));
  add(instances(duckboardGeo(0), FM.plank(0xffffff), ducks[0]));
  add(instances(duckboardGeo(1), FM.plank(0xffffff), ducks[1]));
  if (rec.waterGeos) {
    const wm = new THREE.Mesh(mergeGeos(rec.waterGeos), env.waterMat);
    wm.receiveShadow = false;
    group.add(wm);
  }
  B.build(group);
  rec.group = group;
  return rec;
}
function woodC(r, base, k = 1) {
  const c = new THREE.Color(base).multiplyScalar(k * (0.75 + r() * 0.45));
  return c.getHex();
}
function lerpP(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }

// Dugout entrance: timber frame, stairs down into the dark, gas curtain, sandbags; a warm glow at night.
function buildDugout(group, B, dg, plan, env, r, rec) {
  const sg = dg.sg, side = dg.side;
  const L = plan.lines[side];
  const B0 = L.bot[sg.i], B1 = L.bot[sg.i + 1];
  const wlen = Math.hypot(B1[0] - B0[0], B1[1] - B0[1]);
  const t = [(B1[0] - B0[0]) / wlen, (B1[1] - B0[1]) / wlen];
  const inward = [-sg.n[0] * side, -sg.n[1] * side];
  const out = [-inward[0], -inward[1]];
  const yF = plan.floorAt(sg, dg.u);
  const c0 = [B0[0] + t[0] * dg.wallU, B0[1] + t[1] * dg.wallU];
  const w = dg.w, h = dg.h;
  const yaw = yawTo(inward[0], inward[1]);
  const P = (a, b, y) => [c0[0] + t[0] * a + out[0] * b, y, c0[1] + t[1] * a + out[1] * b];   // a along wall, b into the ground
  const wood = FM.timber(dg.german ? 0x4a3a28 : 0x5a4632);
  const dark = M("fr-dugout-dark", { color: 0x241c14, roughness: 1, hatch: 1.4, pattern: "planks", patScale: 4 });
  const depthIn = dg.depthIn, drop = dg.drop;
  // stairwell: side walls, ceiling, steps, back wall
  const tt3 = [t[0], 0, t[1]], out3 = [out[0], 0, out[1]];
  const sideW = (a, dir) => quadFacing(P(a, -0.05, yF - drop - 0.2), P(a, depthIn, yF - drop - 0.2), P(a, depthIn, yF + h - drop), P(a, -0.05, yF + h + 0.02), dir);
  B.addRaw(dark, sideW(-w / 2, tt3)); B.addRaw(dark, sideW(w / 2, [-t[0], 0, -t[1]]));
  B.addRaw(dark, quadFacing(P(-w / 2, -0.05, yF + h + 0.02), P(-w / 2, depthIn, yF + h - drop), P(w / 2, depthIn, yF + h - drop), P(w / 2, -0.05, yF + h + 0.02), [0, -1, 0]));
  B.addRaw(M("fr-void", { color: 0x050404, roughness: 1, ink: 1 }), quadFacing(P(-w / 2, depthIn, yF - drop - 0.2), P(w / 2, depthIn, yF - drop - 0.2), P(w / 2, depthIn, yF + h - drop), P(-w / 2, depthIn, yF + h - drop), [-out[0], 0, -out[1]]));
  const nSteps = 9;
  for (let k = 0; k < nSteps; k++) {
    const b = 0.25 + k * (depthIn - 0.3) / nSteps, y = yF - (k + 1) * (drop / nSteps);
    const g = new THREE.BoxGeometry(w - 0.04, 0.05, (depthIn - 0.3) / nSteps + 0.02);
    B.add(wood, g, P(0, b, y + 0.0), [yaw, 0, 0], 1);
    B.add(dark, new THREE.BoxGeometry(w - 0.04, drop / nSteps, 0.03), P(0, b - (depthIn - 0.3) / nSteps / 2, y + drop / nSteps / 2), [yaw, 0, 0], 1);
  }
  // floor lip at the door
  B.add(dark, new THREE.BoxGeometry(w, 0.1, 0.3), P(0, 0.12, yF - 0.05), [yaw, 0, 0], 1);
  if (dg.german && plan.st.concrete) {
    // concrete portal: thick cheeks and a heavy lintel slab
    const cm = concreteMat();
    for (const a of [-w / 2 - 0.2, w / 2 + 0.2]) B.add(cm, new THREE.BoxGeometry(0.4, h + 0.35, 0.45), P(a, 0.1, yF + (h + 0.35) / 2 - 0.05), [yaw, 0, 0], 1);
    B.add(cm, new THREE.BoxGeometry(w + 1.0, 0.36, 0.5), P(0, 0.1, yF + h + 0.18), [yaw, 0, 0], 1);
  }
  // timber frames: two sets
  for (const b of [0.0, 0.55]) {
    const yb = yF - b * drop / depthIn * 0.4;
    for (const a of [-w / 2 - 0.09, w / 2 + 0.09]) B.add(wood, new THREE.BoxGeometry(0.18, h + 0.2, 0.16), P(a, b, yb + (h + 0.2) / 2 - 0.1), [yaw, 0, 0], 1);
    B.add(wood, new THREE.BoxGeometry(w + 0.5, 0.18, 0.2), P(0, b, yb + h + 0.09), [yaw, 0, 0], 1);
  }
  // a painted board over the door
  if (!dg.gallipoli) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.03), FM.plank(0x6a5238));
    const sp = P(0.1, -0.14, yF + h + 0.02);
    sb.position.set(sp[0], sp[1], sp[2]); sb.rotation.y = yaw; group.add(sb);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13), M("fr-sign-dug" + (dg.german ? "g" : "b"), { color: 0xffffff, map: signTextureCached(dg.german ? "UNTERSTAND 4" : "D. 2"), roughness: 0.9 }));
    const fp = P(0.1, -0.157, yF + h + 0.02);
    face.position.set(fp[0], fp[1], fp[2]); face.rotation.y = yaw; group.add(face);
  }
  // sandbags over the lintel and flanking
  const bagItems = [];
  for (let c = 0; c < 3; c++) for (let k = -2; k <= 2; k++) bagItems.push({ p: P(k * 0.5 + (c % 2) * 0.25, -0.12, yF + h + 0.26 + c * 0.13), r: [yaw + Math.PI / 2 + (r() - 0.5) * 0.1, (r() - 0.5) * 0.06, (r() - 0.5) * 0.08], s: 1, c: plan.st.bagCols[Math.floor(r() * plan.st.bagCols.length)] });
  const bi = instances(sandbagGeo(0), FM.bag(), bagItems);
  if (bi) group.add(bi);
  // gas curtain: army blanket nailed to the lintel, drawn aside or rolled up
  const rolled = dg.german ? false : r() < 0.35;
  const blanketM = M("fr-blanket-d", { color: 0x4c463a, roughness: 1, side: THREE.DoubleSide, hatch: 1.3, lineW: 0.8 });
  if (rolled) {
    B.add(blanketM, new THREE.CylinderGeometry(0.09, 0.09, w + 0.1, 10), P(0, -0.12, yF + h - 0.08), [yaw, 0, Math.PI / 2], 1);
  } else {
    const cw = w * (dg.german ? 0.55 : 0.5), chh = h - 0.02;
    const g = new THREE.PlaneGeometry(cw, chh, 16, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const k = (chh / 2 - y) / chh; p.setZ(i, Math.sin(x * 34 + k * 2) * 0.035 * (0.3 + k) + 0.06 * k); p.setX(i, x * (1 - 0.35 * (1 - k) * (x > 0 ? 1 : 0.2))); }
    g.computeVertexNormals();
    const ax = -w / 2 + cw / 2 - 0.02;
    B.add(blanketM, g, P(ax, -0.1, yF + chh / 2), [yaw, 0, 0], 1);
    // a stripe near the hem
    B.add(M("fr-blanket-stripe", { color: 0x2a2620, roughness: 1, side: THREE.DoubleSide }), new THREE.PlaneGeometry(cw, 0.06), P(ax, -0.125, yF + 0.28), [yaw, 0, 0], 1);
  }
  // warm light deep inside (candle / lamp) at night or dusk
  if (env.night || env.dusk) {
    // candle / lamp light from below: a warm glow climbing the stairs, spilling out past the curtain
    const k = env.night ? 1 : 0.5;
    const lp = P(0.1, 1.2, yF - 0.75);
    const light = new THREE.PointLight(0xffa04a, 4.5 * k, 5.5, 1.5);
    light.position.set(lp[0], lp[1], lp[2]);
    group.add(light);
    const gl = new THREE.Mesh(cached("fk:dugglow", () => { const g = new THREE.PlaneGeometry(1, 1, 1, 8); const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) { const v = g.attributes.position.getY(i) + 0.5; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = (1 - v) * (1 - v); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g; }),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9440).multiplyScalar(1.6 * k), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    gl.scale.set(w * 0.96, h * 0.98, 1);
    const gp = P(0, 0.6, yF + h * 0.45);
    gl.position.set(gp[0], gp[1], gp[2]); gl.rotation.y = yaw; gl.layers.set(1);
    group.add(gl);
    rec.lights.push(light);
  }
  rec.dugouts.push({ at: P(0, 0.2, yF + 1.0), yaw, sg, side });
}
function flipIf(g, f) {
  if (!f) return;
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const a = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = a; }
  g.computeVertexNormals();
}

// ------------------------------------------------------------------ dressing of the bays
// rifles on the fire step, periscopes, ladders, braziers, boxes, tins, tools, signs, telephone wire.
export function dressTrench(rec, plan, s, env) {
  const { segs, lines, wf, stepD, stepH, st } = plan;
  const r = rng((s.seed ?? 3) * 31 + 9);
  const group = new THREE.Group();
  const heroX = env.heroX ?? 0;
  const dress = s.dress ?? 1;
  const rifles = [], rifles2 = [], ladders = [], scopes = [], boxes = [], bombs = [], tins = [], jars = [], shovels = [], picks = [], stretchers = [], gongs = [], loops = [];
  const bays = segs.filter((sg) => sg.bay).sort((a, b) => Math.abs((a.a[0] + a.b[0]) / 2 - heroX) - Math.abs((b.a[0] + b.b[0]) / 2 - heroX));
  const nearBays = bays.slice(0, 4);
  const anchors = {};
  nearBays.forEach((sg, bi) => {
    const side = sg.front;
    const inward = [-sg.n[0] * side, -sg.n[1] * side];
    const yawIn = yawTo(inward[0], inward[1]);
    const ptAt = (u, v) => [sg.a[0] + sg.d[0] * u + sg.n[0] * v, sg.a[1] + sg.d[1] * u + sg.n[1] * v];
    const vf = (x) => x * side;           // offset toward the front
    const dugHere = rec.dugouts.filter((d) => d.sg === sg && d.side === side);
    const free = (u, w = 0.5) => !dugHere.some((d) => Math.abs(((d.at[0] - sg.a[0]) * sg.d[0] + (d.at[2] - sg.a[1]) * sg.d[1]) - u) < w + 0.6);
    const yS = (u) => plan.floorAt(sg, u) + stepH;
    const wallFront = wf + stepD;
    // rifles leaning on the parapet, butts on the fire step
    if (s.rifles !== false) {
      const n = bi === 0 ? 4 : 3;
      for (let k = 0; k < n; k++) {
        const u = sg.len * (0.12 + (k + r() * 0.8) * 0.76 / n);
        if (!free(u)) continue;
        const [x, z] = ptAt(u, vf(wf + 0.18));
        const lean = 0.2 + r() * 0.12;
        (r() < 0.75 ? rifles : rifles2).push({ p: [x, yS(u) + 0.01, z], r: [yawIn + Math.PI + (r() - 0.5) * 0.5, lean, (r() - 0.5) * 0.15], s: 1 });
      }
    }
    // periscope in the hero bay
    if (bi === 0 && s.periscopes !== false) {
      const u = sg.len * 0.3;
      const [x, z] = ptAt(u, vf(wallFront - 0.12));
      const y = yS(u);
      scopes.push({ p: [x, y, z], r: [yawIn + Math.PI, 0.03, 0], s: 1 });
      anchors.periscope = [x, y + 1.75, z];
    }
    // ladders for going over the top
    const nl = s.ladders === true ? 3 : typeof s.ladders === "number" ? s.ladders : 0;
    if (nl > 0) {
      for (let k = 0; k < nl; k++) {
        const u = sg.len * ((k + 0.5) / nl) + (r() - 0.5) * 0.6;
        if (!free(u)) continue;
        const [x, z] = ptAt(u, vf(wf + 0.1));
        const y = yS(u);
        ladders.push({ p: [x, y, z], r: [yawIn + Math.PI, 0.44 + (r() - 0.5) * 0.05, (r() - 0.5) * 0.04], s: 1 });
        if (bi === 0 && k === 0) anchors.ladder = [x, y + 1.6, z];
      }
    }
    // loophole plates in the parapet bags
    if (dress > 0.5 && st.key !== "gallipoli") for (let k = 0; k < (bi === 0 ? 2 : 1); k++) {
      const u = sg.len * (0.15 + r() * 0.7);
      if (!free(u)) continue;
      const [x, z] = ptAt(u, vf(wallFront + plan.bat + 0.02));
      const y = env.surf(x, z) + 0.2;
      loops.push({ p: [x, y, z], r: [yawIn + (r() - 0.5) * 0.1, -0.1, 0], s: 1 });
    }
    // clutter on the fire step and along the back wall
    if (dress > 0) {
      const nC = Math.round((bi === 0 ? 5 : 3) * dress);
      for (let k = 0; k < nC; k++) {
        const u = sg.len * (0.08 + r() * 0.84);
        if (!free(u, 0.4)) continue;
        const kind = r();
        if (kind < 0.35) { const [x, z] = ptAt(u, vf(wf + 0.25)); boxes.push({ p: [x, yS(u), z], r: [yawIn + (r() - 0.5) * 0.4, 0, 0], s: 1 }); if (r() < 0.4) boxes.push({ p: [x + sg.d[0] * 0.05, yS(u) + 0.2, z + sg.d[1] * 0.05], r: [yawIn + (r() - 0.5) * 0.6, 0, 0], s: 1 }); }
        else if (kind < 0.5) { const [x, z] = ptAt(u, vf(wf + 0.3)); bombs.push({ p: [x, yS(u), z], r: [yawIn + (r() - 0.5) * 0.3, 0, 0], s: 1 }); }
        else if (kind < 0.68) { const [x, z] = ptAt(u, vf(-wf + 0.15)); tins.push({ p: [x, plan.floorAt(sg, u) + 0.02, z], r: [yawIn + r() * 0.8, 0, 0], s: 1 }); if (r() < 0.5) tins.push({ p: [x + sg.d[0] * 0.28, plan.floorAt(sg, u) + 0.02, z + sg.d[1] * 0.28], r: [yawIn + r(), 0, 0], s: 1 }); }
        else if (kind < 0.75) { const [x, z] = ptAt(u, vf(-wf + 0.18)); jars.push({ p: [x, plan.floorAt(sg, u) + 0.02, z], r: [r() * 6, 0, 0], s: 1 }); }
        else if (kind < 0.88) { const [x, z] = ptAt(u, vf(-wf + 0.12)); (r() < 0.6 ? shovels : picks).push({ p: [x, plan.floorAt(sg, u) + 0.02, z], r: [yawIn + (r() - 0.5) * 0.4, 0.25, (r() - 0.5) * 0.3], s: 1 }); }
        else if (bi > 0) { const [x, z] = ptAt(u, vf(-wf + 0.2)); stretchers.push({ p: [x, plan.floorAt(sg, u) + 0.02, z], r: [yawIn, 0.2, 0], s: 1 }); }
      }
    }
    // gas gong at the end of the hero bay
    if (bi === 0 && s.gong !== false && st.key !== "gallipoli") {
      const u = sg.len - 0.6;
      const [x, z] = ptAt(u, vf(-wf + 0.08));
      gongs.push({ p: [x, plan.floorAt(sg, u), z], r: [yawIn + Math.PI / 2, 0, 0], s: 1 });
    }
    // brazier (lit at night / dusk)
    if ((bi === 1 || (bi === 0 && s.brazier)) && s.brazier !== false && dress > 0.3) {
      const u = bi === 0 ? sg.len * 0.55 : sg.len * 0.5;
      const [x, z] = ptAt(u, vf(-wf + 0.35));
      const y = plan.floorAt(sg, u) + 0.06;
      const bz = kitObject(brazierKit());
      bz.position.set(x, y, z);
      group.add(bz);
      if (env.night || env.dusk || s.brazier === "lit") {
        const gl = brazierGlow({ power: env.night ? 11 : 4, range: 9, seed: bi });
        gl.object.position.set(x, y, z);
        group.add(gl.object);
        rec.updates.push(gl.update);
        rec.lights.push(gl.light);
        env.fx.push({ type: "smoke", at: [x, y + 0.6, z], n: 24, life: 6, rise: 1.0, spread: 0.35, size0: 40, size1: 260, opacity: 0.35, color0: 0x3a3632, color1: 0x8a8682, wind: 0.25 });
      }
    }
    // signboard at the traverse corner
    if (bi < 2 && st.signs.length && dress > 0.4) {
      const u = bi === 0 ? 0.35 : sg.len - 0.35;
      const [x, z] = ptAt(u, vf(-wf + 0.1));
      const sb = signBoard(st.signs[(bi + (s.seed ?? 0)) % st.signs.length], { w: 0.62 });
      sb.position.set(x, plan.floorAt(sg, u), z);
      sb.rotation.y = yawIn + Math.PI + (r() - 0.5) * 0.3;
      group.add(sb);
    }
    const mid = ptAt(sg.len / 2, 0);
    anchors["bay" + bi] = [mid[0], plan.floorAt(sg, sg.len / 2) + 1.7, mid[1]];
  });
  // telephone wire along the back wall of the near bays, pinned under the parados
  if (dress > 0.3 && st.key !== "gallipoli") {
    for (const sg of nearBays.slice(0, 3)) {
      const side = -sg.front;
      const pts = [];
      const n = Math.max(3, Math.round(sg.len / 1.4));
      for (let k = 0; k <= n; k++) {
        const u = (k / n) * sg.len;
        const v = (wf + 0.035) * side;
        const y = plan.floorAt(sg, u) + plan.depth - 0.28 - (k % 2 ? 0.14 : 0);
        pts.push([sg.a[0] + sg.d[0] * u + sg.n[0] * v, y, sg.a[1] + sg.d[1] * u + sg.n[1] * v]);
      }
      const m = new THREE.Mesh(tube(pts, 0.007, 4), M("fr-cable", { color: 0x1a1816, roughness: 0.6, lineW: 0.5 }));
      group.add(m);
    }
  }
  const add = (k, items) => { if (items.length) group.add(kitInstances(k, items)); };
  add(rifleKit(true), rifles); add(rifleKit(false), rifles2); add(ladderKit(2.7), ladders); add(periscopeKit(), scopes);
  add(ammoKit(), boxes); add(bombBoxKit(), bombs); add(tinKit(), tins); add(jarKit(), jars); add(shovelKit(), shovels); add(pickKit(), picks);
  add(stretcherKit(), stretchers); add(gongKit(), gongs); add(loopholeKit(), loops);
  return { group, anchors };
}

// ------------------------------------------------------------------ German concrete
function concreteMat() {
  return M("fr-concrete-sh", { color: 0x9a968c, map: earthTexture("chalk"), roughness: 0.95, pattern: "planks", patScale: 1.2, hatch: 1.1, paint: 0.3, lineW: 1.1 });
}
// A squat concrete machine-gun post: thick box with chamfered roof and a firing slit toward -Z.
function concretePost() {
  const g = new THREE.Group();
  const geo = cached("fr-cpost", () => {
    const b = new THREE.BoxGeometry(2.6, 1.9, 2.3, 8, 4, 8);
    const p = b.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const top = (y + 0.95) / 1.9;
      const k = 1 - 0.12 * top;
      p.setXYZ(i, x * k + noise2(y * 3, z * 3) * 0.02, y + (top > 0.9 ? 0.06 * (1 - Math.abs(x) / 1.3) : 0), z * k + noise2(x * 3, y * 3) * 0.02);
    }
    b.computeVertexNormals();
    return b;
  });
  const body = new THREE.Mesh(geo, concreteMat());
  body.position.y = 0.95; body.castShadow = body.receiveShadow = true;
  g.add(body);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.12), M("fr-void", { color: 0x050404, roughness: 1, ink: 1 }));
  slit.position.set(0, 1.45, -1.12); g.add(slit);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.28), FM.steel(0x3a3834));
  hood.position.set(0, 1.56, -1.2); g.add(hood);
  return g;
}
