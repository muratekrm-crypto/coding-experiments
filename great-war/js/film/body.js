// Continuous sculpted bodies. The clothed figure (torso, neck, arms, legs, feet and every
// garment) is one signed-distance sculpt in the bind pose, meshed with surface nets and
// skinned to the figure's 17 bones with smoothed distance weights. Heads, hands, hats and
// hand props stay rigid attachments on their bones (collars and cuffs hide the joins).
// Runs in the shape workers; returns plain typed arrays.
import * as THREE from "../vendor/three.module.min.js";
import { ellipsoid, capsule, roundBox, sphere, smin, smax } from "./sdf.js";
import { BONES, BONE_INDEX, BIND, jointMatrices } from "./skeleton.js";

// Surface tags → materials (see figures.js)
export const TAGS = ["skin", "coat", "trousers", "boots", "leather", "metal", "collar", "cuff", "shirt", "tie", "puttees", "skirt", "apron", "sash", "epaulette", "pocket", "lapel"];
const T = Object.fromEntries(TAGS.map((t, i) => [t, i]));

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Elliptical frustum along Y (top y0, bottom y1), radii interpolated, rounded rim.
function frustum(cx, cz, y0, y1, rx0, rz0, rx1, rz1, round = 0.01) {
  return (x, y, z) => {
    const t = clamp((y0 - y) / (y0 - y1), 0, 1);
    const rx = rx0 + (rx1 - rx0) * t, rz = rz0 + (rz1 - rz0) * t;
    const ux = (x - cx) / rx, uz = (z - cz) / rz;
    const q = Math.sqrt(ux * ux + uz * uz);
    const ds = (q - 1) * Math.min(rx, rz);
    const dy = Math.max(y - y0, y1 - y);
    const a = ds + round, b = dy + round;
    return (a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : Math.max(a, b)) - round;
  };
}

// Transform helper: world point → bone-local (rotation + translation only).
function toLocal(m) {
  const e = new THREE.Matrix4().copy(m).invert().elements;
  return (x, y, z, out) => {
    out[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
    out[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    out[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    return out;
  };
}

// Distance from a point to a segment.
function segDist(x, y, z, a, b) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Normalised look → the body parameters that change the sculpt (used as the cache key).
export function bodyKey(s = {}) {
  const tall = !!s.tallBoots;
  return {
    b: +(s.build ?? 1).toFixed(2),
    fem: s.sex === "f" ? 1 : 0,
    belly: +(s.belly ?? 0).toFixed(2),
    skirt: s.skirt ?? "tunic",
    collar: s.collar ?? "low",
    belt: !!s.belt,
    strap: !!s.strap,
    bandolier: !!s.bandolier,
    buttons: s.buttons ?? (["tunic", "greatcoat", "jacket", "frock", "longcoat"].includes(s.skirt ?? "tunic") ? "single" : "none"),
    pockets: s.pockets ?? ((s.skirt ?? "tunic") === "tunic" && s.sex !== "f"),
    epaulettes: !!s.epaulettes,
    breeches: !!s.breeches || tall,
    tallBoots: tall,
    puttees: !!s.puttees,
    shirt: !!(s.shirtFront || s.tie),
    tie: !!s.tie,
    apron: !!s.apron,
    sash: !!s.sash,
    cuff: !!s.cuff,
    lapels: s.lapels ?? ["frock", "jacket", "longcoat"].includes(s.skirt),
  };
}

// Build the sculpt. Returns { sdf, classify, bounds, segs }.
function sculpt(p) {
  const M = jointMatrices(BIND);
  const J = {};
  for (const n of BONES) J[n] = new THREE.Vector3().setFromMatrixPosition(M[n]).toArray();
  const loc = {};
  for (const n of BONES) loc[n] = toLocal(M[n]);
  const b = p.b, fem = p.fem;
  const sw = 1 - 0.13 * fem;               // shoulder width
  const hw = 1 + 0.1 * fem;                // hip width
  const tc = 0.009;                        // cloth thickness over the body
  const hipsY = J.hips[1], spineY = J.spine[1], chestY = J.chest[1], neckY = J.neck[1];

  // --- torso (world space: the torso bones are unrotated in the bind pose)
  const rib = ellipsoid([0, chestY + 0.085, 0.0], [0.142 * b * sw, 0.165, 0.1 * (0.9 + 0.1 * b)]);
  const pecs = ellipsoid([0, chestY + 0.14, 0.035], [0.13 * b * sw, 0.07, 0.07]);
  const traps = capsule([-0.125 * sw, chestY + 0.19, -0.02], [0.125 * sw, chestY + 0.19, -0.02], 0.048);
  const scap = ellipsoid([0, chestY + 0.14, -0.045], [0.13 * sw, 0.09, 0.06]);
  const abd = ellipsoid([0, spineY + 0.09, 0.004], [0.133 * b * (1 - 0.1 * fem), 0.15, 0.094 * (0.9 + 0.1 * b)]);
  const bel = ellipsoid([0, spineY + 0.06, 0.04], [0.125 * b, 0.11, 0.095]);
  const pel = ellipsoid([0, hipsY - 0.0, -0.005], [0.152 * b * hw, 0.115, 0.1]);
  const glute = (sx) => ellipsoid([0.062 * sx * hw, hipsY - 0.05, -0.05], [0.075 * hw, 0.085, 0.066]);
  const gL = glute(1), gR = glute(-1);
  const bust = fem ? [ellipsoid([0.056, chestY + 0.1, 0.075], [0.056, 0.052, 0.048]), ellipsoid([-0.056, chestY + 0.1, 0.075], [0.056, 0.052, 0.048])] : [];
  const torso = (x, y, z) => {
    let d = smin(rib(x, y, z), pecs(x, y, z), 0.05);
    d = smin(d, traps(x, y, z), 0.06);
    d = smin(d, scap(x, y, z), 0.05);
    d = smin(d, abd(x, y, z), 0.07);
    if (p.belly > 0) d = smin(d, bel(x, y, z) + 0.035 * (1 - p.belly), 0.06);
    d = smin(d, pel(x, y, z), 0.07);
    d = smin(d, smin(gL(x, y, z), gR(x, y, z), 0.02), 0.04);
    for (const bs of bust) d = smin(d, bs(x, y, z), 0.03);
    return d;
  };
  // the neck tapers up to the skull base, set back under it: the jaw and the back of the skull
  // stand clear of it (the head adds its own nape)
  const neck = capsule([0, neckY - 0.03, -0.012], [0, neckY + 0.088, 0.002], 0.06 - 0.01 * fem, 0.051 - 0.008 * fem);

  // --- limbs (bone-local: the limb runs down -Y from its joint)
  const L = [0, 0, 0];
  const side = (s) => {
    const X = s > 0 ? "L" : "R";
    const upper = capsule([0, 0.0, 0], [0, -0.285, 0], 0.044 * b, 0.037 * b);
    const delt = ellipsoid([0.008 * s, -0.04, -0.004], [0.05 * b, 0.07, 0.052 * b]);
    const bic = ellipsoid([0, -0.14, 0.01], [0.039 * b, 0.08, 0.04 * b]);
    const fore = capsule([0, 0.0, 0], [0, -0.245, 0], 0.039 * b, 0.029 * b);
    const foreM = ellipsoid([0, -0.06, 0.006], [0.041 * b, 0.08, 0.037 * b]);
    const thighR = (p.breeches ? 0.092 : 0.083) * b * hw;
    const thigh = capsule([0, 0.0, 0], [0, -0.43, 0], thighR, 0.056 * b);
    const quad = ellipsoid([0.004 * s, -0.17, 0.018], [0.072 * b * hw, 0.15, 0.066 * b]);
    const flare = p.breeches ? ellipsoid([0.036 * s, -0.15, 0.0], [0.085 * b, 0.12, 0.075 * b]) : null;
    const calf = capsule([0, 0.0, 0], [0, -0.405, 0], 0.053 * b, 0.037 * b);
    const calfM = ellipsoid([0, -0.13, -0.02], [0.052 * b, 0.105, 0.054 * b]);
    const foot = roundBox([0, -0.042, 0.05], [0.043, 0.03, 0.118], 0.028);
    const toe = ellipsoid([0, -0.047, 0.13], [0.044, 0.032, 0.052]);
    const heel = roundBox([0, -0.062, -0.042], [0.039, 0.01, 0.032], 0.006);
    const jp = (n) => J[n + X];
    const toeW = new THREE.Vector3(0, -0.04, 0.17).applyMatrix4(M["an" + X]).toArray();
    return {
      X,
      bArm: [jp("sh"), jp("wr"), 0.1], bLeg: [jp("hip"), jp("kn"), 0.15], bCalf: [jp("kn"), toeW, 0.13],
      arm: (x, y, z) => {
        const q = loc["sh" + X](x, y, z, L);
        let d = smin(upper(q[0], q[1], q[2]), delt(q[0], q[1], q[2]), 0.03);
        d = smin(d, bic(q[0], q[1], q[2]), 0.03);
        return d;
      },
      fore: (x, y, z) => {
        const q = loc["el" + X](x, y, z, L);
        return smin(fore(q[0], q[1], q[2]), foreM(q[0], q[1], q[2]), 0.03);
      },
      thigh: (x, y, z) => {
        const q = loc["hip" + X](x, y, z, L);
        let d = smin(thigh(q[0], q[1], q[2]), quad(q[0], q[1], q[2]), 0.04);
        if (flare) d = smin(d, flare(q[0], q[1], q[2]), 0.05);
        return d;
      },
      calf: (x, y, z) => {
        const q = loc["kn" + X](x, y, z, L);
        return smin(calf(q[0], q[1], q[2]), calfM(q[0], q[1], q[2]), 0.03);
      },
      foot: (x, y, z) => {
        const q = loc["an" + X](x, y, z, L);
        let d = smin(foot(q[0], q[1], q[2]), toe(q[0], q[1], q[2]), 0.02);
        d = smin(d, heel(q[0], q[1], q[2]), 0.008);
        d = smax(d, -0.07 - q[1], 0.004);
        return d;
      },
    };
  };
  const SL = side(1), SR = side(-1);

  // --- garments
  const skirts = {
    tunic: [0.07, -0.2, 0.158, 0.118, 0.182, 0.138],
    jacket: [0.07, -0.13, 0.155, 0.116, 0.172, 0.13],
    greatcoat: [0.07, -0.62, 0.16, 0.12, 0.25, 0.2],
    longcoat: [0.07, -0.78, 0.16, 0.12, 0.27, 0.22],
    frock: [0.07, -0.5, 0.158, 0.118, 0.205, 0.16],
    dress: [0.12, -0.88, 0.14, 0.11, 0.34, 0.3],
    robe: [0.12, -0.88, 0.15, 0.12, 0.32, 0.28],
  };
  const sk = skirts[p.skirt];
  const skirt = sk ? frustum(0, -0.004, hipsY + sk[0], hipsY + sk[1], sk[2] * b * hw, sk[3] * b, sk[4] * b * hw, sk[5] * b, 0.012) : null;
  // front opening of coats that button down to the hem: a shallow notch keeps the edge readable
  const skirtLen = sk ? -sk[1] : 0;
  const beltY = spineY + 0.015;
  const collarTop = { none: -1, low: neckY + 0.05, high: neckY + 0.075, wing: neckY + 0.07 }[p.collar] ?? neckY + 0.05;

  // Torso surface points (for buttons, pockets, straps): march in along a ray to the clothed surface.
  const clothedTorso = (x, y, z) => torso(x, y, z) - tc;
  const surf = (x, y, dir = 1) => {
    let lo = 0, hi = 0.35 * dir;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (clothedTorso(x, y, mid) < 0) lo = mid; else hi = mid; }
    return lo;
  };
  const buttons = [];
  if (p.buttons !== "none") {
    const cols = p.buttons === "double" ? [-0.055, 0.055] : [0];
    const top = p.skirt === "greatcoat" || p.skirt === "longcoat" ? chestY + 0.19 : chestY + 0.2;
    for (const bx of cols) for (let i = 0; i < 5; i++) {
      const by = top - i * 0.062;
      if (by < beltY + 0.03 && p.belt) continue;
      buttons.push(sphere([bx, by, surf(bx, by) + 0.002], 0.0078));
    }
    if (sk && skirtLen > 0.3) for (let i = 0; i < 3; i++) { const by = hipsY - 0.05 - i * 0.09; for (const bx of cols) buttons.push(sphere([bx, by, surf(bx * 1.1, by) + 0.012 + i * 0.006], 0.0078)); }
  }
  const pockets = [];
  if (p.pockets) {
    for (const s of [1, -1]) {
      const cx = 0.072 * s * sw, cy = chestY + 0.125;
      const cz = surf(cx, cy + 0.04);
      pockets.push({
        box: (tor, x, y, z) => smax(tor - tc - 0.008, Math.max(Math.abs(x - cx) - 0.045, Math.abs(y - cy) - 0.056, 0.02 - z), 0.0025),
        flap: (tor, x, y, z) => smax(tor - tc - 0.012, Math.max(Math.abs(x - cx) - 0.049, Math.abs(y - (cy + 0.043)) - 0.016, 0.02 - z), 0.002),
        btn: sphere([cx, cy + 0.036, cz + 0.011], 0.0058),
      });
    }
  }
  const beltBand = (tor, y) => smax(tor - tc - 0.011, Math.abs(y - beltY) - 0.024, 0.004);
  const buckle = p.belt ? roundBox([0, beltY, surf(0, beltY) + 0.018], [0.03, 0.026, 0.008], 0.004) : null;
  // shoulder strap (Sam Browne) and bandolier: chains of points on the chest surface
  const chainOn = (pts, r) => {
    const cps = pts.map(([x, y]) => [x, y, surf(x, y) + 0.004]);
    const back = pts.map(([x, y]) => [x * 0.9, y, surf(x * 0.9, y, -1) - 0.004]).reverse();
    const segs = [];
    const all = [...cps, ...back];
    for (let i = 0; i < all.length - 1; i++) segs.push(capsule(all[i], all[i + 1], r, r));
    return (x, y, z) => { let d = Infinity; for (const s of segs) d = Math.min(d, s(x, y, z)); return d; };
  };
  const strap = p.strap ? chainOn([[-0.11, beltY + 0.02], [-0.07, chestY + 0.05], [-0.02, chestY + 0.14], [0.05, chestY + 0.21], [0.11, chestY + 0.245]], 0.014) : null;
  const bando = p.bandolier ? chainOn([[0.12, beltY - 0.01], [0.07, chestY + 0.04], [0.0, chestY + 0.13], [-0.06, chestY + 0.2], [-0.12, chestY + 0.25]], 0.02) : null;
  const sash = p.sash ? chainOn([[0.13, beltY - 0.02], [0.06, chestY + 0.06], [-0.02, chestY + 0.15], [-0.09, chestY + 0.22], [-0.13, chestY + 0.25]], 0.024) : null;

  // V opening of civilian coats (shirt front) and lapel ridges
  const vTop = chestY + 0.26, vBot = chestY + (p.skirt === "frock" ? 0.06 : 0.1);
  const inV = (x, y, z) => z > 0.03 && y < vTop && y > vBot && Math.abs(x) < 0.075 * (y - vBot) / (vTop - vBot) + 0.004;
  const lapelL = p.lapels ? capsule([0.004, vBot, surf(0.004, vBot) + 0.003], [0.08, vTop - 0.01, surf(0.08, vTop - 0.01) + 0.003], 0.007) : null;
  const lapelR = p.lapels ? capsule([-0.004, vBot, surf(-0.004, vBot) + 0.003], [-0.08, vTop - 0.01, surf(-0.08, vTop - 0.01) + 0.003], 0.007) : null;
  const tie = p.tie ? roundBox([0, chestY + 0.19, surf(0, chestY + 0.19) + 0.004], [0.017, 0.065, 0.006], 0.004) : null;
  const apron = p.apron ? (tor, x, y, z) => smax(tor - tc - 0.006, Math.max(-z + 0.02, y - (chestY + 0.18), hipsY - 0.35 - y, Math.abs(x) - 0.15), 0.006) : null;
  const epau = roundBox([0.0, 0.052, -0.004], [0.03, 0.006, 0.062], 0.004);
  const apronSkirt = p.apron && sk ? frustum(0, 0.0, hipsY + 0.06, hipsY + sk[1] + 0.05, sk[2] * b * hw + 0.008, sk[3] * b + 0.008, sk[4] * b * hw + 0.008, sk[5] * b + 0.008, 0.01) : null;

  // --- the whole figure
  const limbs = [SL, SR];
  function parts(x, y, z) {
    const r = {};
    r.torso = torso(x, y, z) - tc;
    r.neck = neck(x, y, z) - (p.collar === "none" ? 0 : 0.002);
    for (const S of limbs) {
      r["arm" + S.X] = S.arm(x, y, z) - tc;
      r["fore" + S.X] = S.fore(x, y, z) - tc;
      r["thigh" + S.X] = S.thigh(x, y, z) - tc;
      r["calf" + S.X] = S.calf(x, y, z) - tc * 0.8;
      r["foot" + S.X] = S.foot(x, y, z) - 0.004;
    }
    return r;
  }

  function sdf(x, y, z) {
    // quick reject far from the figure
    const tor = torso(x, y, z);
    let d = tor - tc;
    if (d > 1.3) return d;
    d = smin(d, neck(x, y, z), 0.035);
    for (const S of limbs) {
      if (segDist(x, y, z, S.bArm[0], S.bArm[1]) - S.bArm[2] < d + 0.05) {
        const a = S.arm(x, y, z) - tc, f = S.fore(x, y, z) - tc;
        d = smin(d, smin(a, f, 0.03), 0.045);
        const q = loc["el" + S.X](x, y, z, L);
        d = Math.min(d, smax(f - 0.005, Math.abs(q[1] + 0.225) - 0.022, 0.003));
        if (p.epaulettes) {
          const q2 = loc["sh" + S.X](x, y, z, L);
          d = Math.min(d, epau(q2[0], q2[1], q2[2]));
        }
      }
      const nearThigh = segDist(x, y, z, S.bLeg[0], S.bLeg[1]) - S.bLeg[2] < d + 0.06;
      const nearCalf = segDist(x, y, z, S.bCalf[0], S.bCalf[1]) - S.bCalf[2] < d + 0.06;
      if (!nearThigh && !nearCalf) continue;
      const th = nearThigh ? S.thigh(x, y, z) - tc : 1, ca = S.calf(x, y, z) - tc * 0.8, ft = nearCalf ? S.foot(x, y, z) - 0.004 : 1;
      d = smin(d, smin(smin(th, ca, 0.035), ft, 0.03), 0.05);
      if (!nearCalf) continue;
      if (p.tallBoots) {
        const q = loc["kn" + S.X](x, y, z, L);
        d = smin(d, smax(ca - 0.011, Math.max(q[1] + 0.1 - 0.0, -0.4 - q[1]), 0.006), 0.004);
      } else if (p.puttees) {
        const q = loc["kn" + S.X](x, y, z, L);
        d = smin(d, smax(ca - 0.006, Math.max(q[1] + 0.13, -0.37 - q[1]), 0.006), 0.004);
      }
    }
    if (skirt) {
      const s = skirt(x, y, z) - (p.skirt === "dress" || p.skirt === "robe" ? 0 : tc);
      d = smin(d, s, 0.02);
      if (apronSkirt) d = smin(d, apronSkirt(x, y, z), 0.004);
    }
    if (p.collar !== "none") {
      const c = smax(neck(x, y, z) - 0.012 - (p.skirt === "greatcoat" ? 0.012 : 0), Math.max(y - collarTop, neckY - 0.035 - y), 0.004);
      d = smin(d, c, 0.006);
    }
    if (p.belt) { d = smin(d, beltBand(tor, y), 0.003); if (buckle) d = Math.min(d, buckle(x, y, z)); }
    for (const pk of pockets) { d = Math.min(d, pk.box(tor, x, y, z)); d = Math.min(d, pk.flap(tor, x, y, z)); d = Math.min(d, pk.btn(x, y, z)); }
    for (const bt of buttons) d = Math.min(d, bt(x, y, z));
    if (strap) d = smin(d, strap(x, y, z), 0.004);
    if (bando) d = smin(d, bando(x, y, z), 0.004);
    if (sash) d = smin(d, sash(x, y, z), 0.004);
    if (lapelL) d = smin(d, smin(lapelL(x, y, z), lapelR(x, y, z), 0.002), 0.003);
    if (tie) d = Math.min(d, tie(x, y, z));
    if (apron) d = smin(d, apron(tor, x, y, z), 0.003);
    return d;
  }

  // Which garment/material a surface point belongs to, and which part (for skin weights).
  function classify(x, y, z) {
    const r = parts(x, y, z);
    const tor = r.torso + tc;
    let best = "torso", bd = r.torso;
    for (const k in r) if (r[k] < bd) { bd = r[k]; best = k; }
    let tag = T.coat;
    if (best === "neck") tag = T.skin;
    else if (best.startsWith("thigh") || best.startsWith("calf")) tag = T.trousers;
    else if (best.startsWith("foot")) tag = T.boots;
    const eps = 0.0025;
    const near = (dd) => dd <= bd + eps;
    // garments, most specific last
    if (skirt) { const s = skirt(x, y, z) - (p.skirt === "dress" || p.skirt === "robe" ? 0 : tc); if (s <= bd + 0.004) { tag = T.skirt; best = "skirt"; bd = Math.min(bd, s); } }
    for (const S of limbs) {
      const q = loc["el" + S.X](x, y, z, [0, 0, 0]);
      if (best === "fore" + S.X && q[1] < -0.2) tag = T.cuff;
      if (p.tallBoots && best === "calf" + S.X) { const q2 = loc["kn" + S.X](x, y, z, [0, 0, 0]); if (q2[1] < -0.09) tag = T.boots; }
      if (p.puttees && best === "calf" + S.X) { const q2 = loc["kn" + S.X](x, y, z, [0, 0, 0]); if (q2[1] < -0.12) tag = T.puttees; }
      if (p.epaulettes) { const q3 = loc["sh" + S.X](x, y, z, [0, 0, 0]); if (epau(q3[0], q3[1], q3[2]) < 0.004) { tag = T.epaulette; best = "arm" + S.X; } }
    }
    if (p.collar !== "none") {
      const c = smax(neck(x, y, z) - 0.012 - (p.skirt === "greatcoat" ? 0.012 : 0), Math.max(y - collarTop, neckY - 0.035 - y), 0.004);
      if (c <= bd + eps) { tag = p.collar === "wing" ? T.shirt : T.collar; best = "neck"; }
    }
    if (inV(x, y, z) && (best === "torso") && p.shirt) tag = T.shirt;
    if (p.belt && beltBand(tor, y) <= bd + eps) tag = T.leather;
    if (buckle && buckle(x, y, z) < 0.004) tag = T.metal;
    for (const pk of pockets) { if (pk.box(tor, x, y, z) <= bd + eps || pk.flap(tor, x, y, z) <= bd + eps) tag = T.pocket; if (pk.btn(x, y, z) < 0.003) tag = T.metal; }
    for (const bt of buttons) if (bt(x, y, z) < 0.003) tag = T.metal;
    if (strap && strap(x, y, z) <= bd + eps) tag = T.leather;
    if (bando && bando(x, y, z) <= bd + eps) tag = T.leather;
    if (sash && sash(x, y, z) <= bd + eps) tag = T.sash;
    if (lapelL && Math.min(lapelL(x, y, z), lapelR(x, y, z)) <= bd + eps) tag = T.lapel;
    if (tie && tie(x, y, z) < 0.004) tag = T.tie;
    if (apron && (apron(tor, x, y, z) <= bd + eps)) tag = T.apron;
    if (apronSkirt && apronSkirt(x, y, z) <= bd + 0.004 && z > 0.02) tag = T.apron;
    return { tag, part: best };
  }

  // bone segments for skin weights (bind pose, world)
  const P3 = (v) => [v[0], v[1], v[2]];
  const along = (n, l) => new THREE.Vector3(0, -l, 0).applyMatrix4(M[n]).toArray();
  const segs = {
    hips: [[0, hipsY - 0.07, 0], [0, hipsY + 0.05, 0]],
    spine: [[0, spineY + 0.02, 0], [0, spineY + 0.17, 0]],
    chest: [[0, chestY + 0.05, 0], [0, chestY + 0.22, 0]],
    neck: [[0, neckY, 0], [0, neckY + 0.07, 0.005]],
    head: [[0, neckY + 0.1, 0.01], [0, neckY + 0.25, 0.01]],
  };
  for (const X of ["L", "R"]) {
    segs["sh" + X] = [P3(J["sh" + X]), P3(J["el" + X])];
    segs["el" + X] = [P3(J["el" + X]), P3(J["wr" + X])];
    segs["wr" + X] = [P3(J["wr" + X]), along("wr" + X, 0.1)];
    segs["hip" + X] = [P3(J["hip" + X]), P3(J["kn" + X])];
    segs["kn" + X] = [P3(J["kn" + X]), P3(J["an" + X])];
    segs["an" + X] = [P3(J["an" + X]), new THREE.Vector3(0, -0.04, 0.15).applyMatrix4(M["an" + X]).toArray()];
  }
  const legCap = { tunic: 0.55, jacket: 0.6, frock: 0.3, greatcoat: 0.3, longcoat: 0.25, dress: 0.12, robe: 0.15 }[p.skirt] ?? 0.5;
  // allowed bones per part, with influence factors
  const allow = (part) => {
    const X = part.slice(-1);
    if (part === "torso") return { hips: 1, spine: 1, chest: 1, neck: 0.4, shL: 0.18, shR: 0.18, hipL: 0.12, hipR: 0.12 };
    if (part === "neck") return { chest: 1, neck: 1, head: 0.6 };
    if (part === "skirt") return { hips: 1, spine: 0.4, hipL: legCap, hipR: legCap, knL: legCap * 0.3, knR: legCap * 0.3 };
    if (part.startsWith("arm")) return { chest: 0.5, ["sh" + X]: 1, ["el" + X]: 1 };
    if (part.startsWith("fore")) return { ["sh" + X]: 1, ["el" + X]: 1, ["wr" + X]: 0.6 };
    if (part.startsWith("thigh")) return { hips: 0.8, spine: 0.2, ["hip" + X]: 1, ["kn" + X]: 1 };
    if (part.startsWith("calf")) return { ["hip" + X]: 1, ["kn" + X]: 1, ["an" + X]: 0.7 };
    if (part.startsWith("foot")) return { ["kn" + X]: 0.5, ["an" + X]: 1 };
    return { hips: 1, spine: 1, chest: 1 };
  };

  // bounds of the sculpt in the bind pose
  const bounds = [[-0.72, -0.02, -0.34], [0.72, neckY + 0.2, 0.36]];
  return { sdf, classify, segs, allow, bounds };
}

// Narrow-band surface nets: coarse field first, exact samples only near the surface.
function meshField(f, bounds, step) {
  const [b0, b1] = bounds;
  const nx = Math.ceil((b1[0] - b0[0]) / step) + 1, ny = Math.ceil((b1[1] - b0[1]) / step) + 1, nz = Math.ceil((b1[2] - b0[2]) / step) + 1;
  const C = 4;
  const cx = Math.ceil((nx - 1) / C) + 1, cy = Math.ceil((ny - 1) / C) + 1, cz = Math.ceil((nz - 1) / C) + 1;
  const coarse = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++)
    coarse[i + cx * (j + cy * k)] = f(b0[0] + i * C * step, b0[1] + j * C * step, b0[2] + k * C * step);
  const field = new Float32Array(nx * ny * nz);
  const band = C * step * 1.3;
  for (let k = 0; k < nz; k++) {
    const kc = Math.min(cz - 2, Math.floor(k / C)), tk = k / C - kc;
    for (let j = 0; j < ny; j++) {
      const jc = Math.min(cy - 2, Math.floor(j / C)), tj = j / C - jc;
      for (let i = 0; i < nx; i++) {
        const ic = Math.min(cx - 2, Math.floor(i / C)), ti = i / C - ic;
        const c = (a, b, cc) => coarse[a + cx * (b + cy * cc)];
        const c000 = c(ic, jc, kc), c100 = c(ic + 1, jc, kc), c010 = c(ic, jc + 1, kc), c110 = c(ic + 1, jc + 1, kc);
        const c001 = c(ic, jc, kc + 1), c101 = c(ic + 1, jc, kc + 1), c011 = c(ic, jc + 1, kc + 1), c111 = c(ic + 1, jc + 1, kc + 1);
        const mn = Math.min(Math.abs(c000), Math.abs(c100), Math.abs(c010), Math.abs(c110), Math.abs(c001), Math.abs(c101), Math.abs(c011), Math.abs(c111));
        const idx = i + nx * (j + ny * k);
        if (mn > band) {
          const x0 = c000 + (c100 - c000) * ti, x1 = c010 + (c110 - c010) * ti, x2 = c001 + (c101 - c001) * ti, x3 = c011 + (c111 - c011) * ti;
          const y0 = x0 + (x1 - x0) * tj, y1 = x2 + (x3 - x2) * tj;
          field[idx] = y0 + (y1 - y0) * tk;
        } else field[idx] = f(b0[0] + i * step, b0[1] + j * step, b0[2] + k * step);
      }
    }
  }
  return { field, nx, ny, nz };
}

function surfaceNets(f, bounds, step) {
  const { field, nx, ny, nz } = meshField(f, bounds, step);
  const b0 = bounds[0];
  const id = (i, j, k) => i + nx * (j + ny * k);
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const pos = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const val = field[id(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; v[c] = val; if (val < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      const va = v[a], vb = v[b];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t; sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t; sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    cellVert[cid(i, j, k)] = pos.length / 3;
    pos.push(b0[0] + (i + sx / n) * step, b0[1] + (j + sy / n) * step, b0[2] + (k + sz / n) * step);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const inside = field[id(i, j, k)] < 0;
    if ((field[id(i + 1, j, k)] < 0) !== inside) quad(cellVert[cid(i, j - 1, k - 1)], cellVert[cid(i, j, k - 1)], cellVert[cid(i, j, k)], cellVert[cid(i, j - 1, k)], !inside);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)] < 0;
    if ((field[id(i, j + 1, k)] < 0) !== inside) quad(cellVert[cid(i - 1, j, k - 1)], cellVert[cid(i - 1, j, k)], cellVert[cid(i, j, k)], cellVert[cid(i, j, k - 1)], !inside);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)] < 0;
    if ((field[id(i, j, k + 1)] < 0) !== inside) quad(cellVert[cid(i - 1, j - 1, k)], cellVert[cid(i, j - 1, k)], cellVert[cid(i, j, k)], cellVert[cid(i - 1, j, k)], !inside);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx), field, nx, ny, nz };
}

// Build a sculpted, tagged, skin-weighted body. lod 1 = hero (7 mm), 2 = crowd (14 mm), 3-4 = crowd
// (24/34 mm), 5 = distant crowd (45 mm).
export function buildBody(key, lod = 1) {
  const P = globalThis.PROF || {};
  let tm = Date.now();
  const lap = (k) => { const t = Date.now(); P[k] = t - tm; tm = t; };
  const S = sculpt(key);
  lap("sculpt");
  const step = lod >= 5 ? 0.045 : lod >= 4 ? 0.034 : lod >= 3 ? 0.024 : lod >= 2 ? 0.014 : 0.0072;
  const { pos, idx, field, nx, ny, nz } = surfaceNets(S.sdf, S.bounds, step);
  lap("nets");
  const n = pos.length / 3;
  // normals: central differences of the sampled field, trilinearly interpolated
  const nor = new Float32Array(pos.length);
  const b0 = S.bounds[0];
  const F = (i, j, k) => field[Math.min(nx - 1, Math.max(0, i)) + nx * (Math.min(ny - 1, Math.max(0, j)) + ny * Math.min(nz - 1, Math.max(0, k)))];
  const grad = (i, j, k, out) => { out[0] = F(i + 1, j, k) - F(i - 1, j, k); out[1] = F(i, j + 1, k) - F(i, j - 1, k); out[2] = F(i, j, k + 1) - F(i, j, k - 1); };
  const gA = [0, 0, 0];
  for (let v = 0; v < n; v++) {
    const fx = (pos[v * 3] - b0[0]) / step, fy = (pos[v * 3 + 1] - b0[1]) / step, fz = (pos[v * 3 + 2] - b0[2]) / step;
    const i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
    const tx = fx - i0, ty = fy - j0, tz = fz - k0;
    let gx = 0, gy = 0, gz = 0;
    for (let c = 0; c < 8; c++) {
      const di = c & 1, dj = (c >> 1) & 1, dk = (c >> 2) & 1;
      const w = (di ? tx : 1 - tx) * (dj ? ty : 1 - ty) * (dk ? tz : 1 - tz);
      grad(i0 + di, j0 + dj, k0 + dk, gA);
      gx += gA[0] * w; gy += gA[1] * w; gz += gA[2] * w;
    }
    const l = Math.hypot(gx, gy, gz) || 1;
    nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * nor[a] + cy * nor[a + 1] + cz * nor[a + 2] < 0) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
  }
  lap("normals");
  // tags and raw skin weights
  const NB = BONES.length;
  const W = new Float32Array(n * NB);
  const tag = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const c = S.classify(x, y, z);
    tag[i] = c.tag;
    const al = S.allow(c.part);
    let sum = 0;
    for (const bn in al) {
      const sg = S.segs[bn];
      const d = segDist(x, y, z, sg[0], sg[1]) + 0.012;
      const w = al[bn] / (d * d * d * d);
      W[i * NB + BONE_INDEX[bn]] = w; sum += w;
    }
    for (let j = 0; j < NB; j++) W[i * NB + j] /= sum || 1;
  }
  lap("classify");
  // smooth the weights over the surface
  const start = new Int32Array(n + 1);
  for (let t = 0; t < idx.length; t++) start[idx[t] + 1] += 2;
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const adj = new Int32Array(start[n]);
  const fill = start.slice(0, n);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    adj[fill[a]++] = b; adj[fill[a]++] = c; adj[fill[b]++] = a; adj[fill[b]++] = c; adj[fill[c]++] = a; adj[fill[c]++] = b;
  }
  const W2 = new Float32Array(W.length);
  for (let it = 0; it < (lod >= 2 ? 2 : 4); it++) {
    for (let i = 0; i < n; i++) {
      const s0 = start[i], s1 = start[i + 1];
      const cnt = s1 - s0;
      for (let j = 0; j < NB; j++) {
        let acc = 0;
        for (let q = s0; q < s1; q++) acc += W[adj[q] * NB + j];
        W2[i * NB + j] = W[i * NB + j] * 0.5 + (cnt ? (acc / cnt) * 0.5 : W[i * NB + j] * 0.5);
      }
    }
    W.set(W2);
  }
  // top four influences
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  const bi = [0, 0, 0, 0], bw = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    bi.fill(0); bw.fill(0);
    for (let j = 0; j < NB; j++) {
      const w = W[i * NB + j];
      if (w <= bw[3]) continue;
      let q = 3;
      while (q > 0 && w > bw[q - 1]) { bw[q] = bw[q - 1]; bi[q] = bi[q - 1]; q--; }
      bw[q] = w; bi[q] = j;
    }
    const s = bw[0] + bw[1] + bw[2] + bw[3] || 1;
    for (let q = 0; q < 4; q++) { skinIndex[i * 4 + q] = bi[q]; skinWeight[i * 4 + q] = bw[q] / s; }
  }
  lap("weights");
  // group triangles by tag (majority of their three vertices)
  const triTag = new Uint8Array(idx.length / 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = tag[idx[t]], b = tag[idx[t + 1]], c = tag[idx[t + 2]];
    triTag[t / 3] = a === b || a === c ? a : b === c ? b : a;
  }
  const order = [...triTag.keys()].sort((a, b) => triTag[a] - triTag[b]);
  const sorted = new Uint32Array(idx.length);
  const groups = [];
  for (let q = 0; q < order.length; q++) {
    const t = order[q];
    sorted[q * 3] = idx[t * 3]; sorted[q * 3 + 1] = idx[t * 3 + 1]; sorted[q * 3 + 2] = idx[t * 3 + 2];
    const tg = triTag[t];
    if (!groups.length || groups[groups.length - 1][0] !== tg) groups.push([tg, q * 3, 0]);
    groups[groups.length - 1][2] += 3;
  }
  return { pos, nor, idx: sorted, skinIndex, skinWeight, groups: new Int32Array(groups.flat()) };
}
