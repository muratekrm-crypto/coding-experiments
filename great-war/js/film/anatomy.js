// SDF-sculpted anatomy: heads, hair, facial hair, torsos, hands, boots.
// All shapes are cached by their parameters; units are metres.
import { ellipsoid, capsule, chain, roundBox, sphere, smin, smax, U, Sub, meshData, toGeometry, mirrorX } from "./sdf.js";
import { smoothstep, lerp } from "./util.js";
import { buildBody } from "./body.js";

// Geometry cache shared by the main thread; filled synchronously or by the shape worker.
const cache = new Map();
export const shapeCache = cache;
// Builders register "spec" functions returning [sdf, bounds, step]; mesh() is swapped for meshData in workers.
let MESH = (f, b, st) => toGeometry(meshData(f, b, st));
export function useRawMeshes() { MESH = (f, b, st) => meshData(f, b, st); RAW = true; }
const mesh = (f, b, st) => MESH(f, b, st);
let KEY_ONLY = false;
const memo = (key, fn) => { if (KEY_ONLY) return key; if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
export function shapeKeyOf(kind, args) { return kind + ":" + JSON.stringify(args); }

// Face parameters (defaults = average adult male)
export const FACE = { jaw: 1, chin: 1, brow: 1, cheek: 1, nose: 1, noseW: 1, hook: 0, lips: 1, sock: 1, long: 1, width: 1, fem: 0, age: 0, fat: 0, ears: 1 };

// ---- the head's form: three drawn outlines (front, side and top views) intersected and rounded
// smooth closed outline through control points (Catmull-Rom), as a flat [u0, v0, u1, v1, …] list
function smoothLoop(ctrl, per = 5) {
  const n = ctrl.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      for (let c = 0; c < 2; c++) out.push(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3));
    }
  }
  return out;
}
// signed distance to a closed polygon (negative inside)
function polySD(pts) {
  const n = pts.length / 2;
  return (u, v) => {
    let d = Infinity, sgn = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = pts[j * 2], ay = pts[j * 2 + 1], ex = pts[i * 2] - ax, ey = pts[i * 2 + 1] - ay;
      const wx = u - ax, wy = v - ay;
      const h = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      const dx = wx - ex * h, dy = wy - ey * h;
      const dd = dx * dx + dy * dy;
      if (dd < d) d = dd;
      const c1 = v >= ay, c2 = v < ay + ey, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sgn = -sgn;
    }
    return sgn * Math.sqrt(d);
  };
}
// a half outline (x >= 0, listed from the axis round to the axis) mirrored into a whole one
const mirrorLoop = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];

// Outlines of an average man in head space (metres; eye level y = 0, face toward +z).
// Side view (z, y): forehead, brow, the face plane (the nose is added separately), lips, chin,
// under the jaw, the nape and round the back of the skull.
const PROFILE = [[-0.005, 0.118], [0.035, 0.111], [0.062, 0.094], [0.078, 0.071], [0.086, 0.049], [0.0905, 0.031],
  [0.0925, 0.02], [0.0885, 0.0085], [0.0868, -0.002], [0.0878, -0.016], [0.0905, -0.031], [0.0945, -0.043],
  [0.0962, -0.0505], [0.0942, -0.0565], [0.0948, -0.0625], [0.0885, -0.0745], [0.0905, -0.09], [0.0912, -0.102],
  [0.0845, -0.1155], [0.0705, -0.1235], [0.0455, -0.121], [0.02, -0.1125], [-0.005, -0.099], [-0.026, -0.091],
  [-0.05, -0.086], [-0.08, -0.061], [-0.1, -0.035], [-0.1135, 0.0], [-0.1165, 0.03], [-0.111, 0.066], [-0.091, 0.094], [-0.05, 0.1125]];
// Front view, right half (x, y): crown, the widest part above the ears, temple, cheekbone, jaw angle, chin.
const FRONT = [[0.0, 0.118], [0.03, 0.1155], [0.052, 0.1045], [0.068, 0.0855], [0.0765, 0.061], [0.0785, 0.04],
  [0.0765, 0.02], [0.0722, 0.004], [0.0722, -0.01], [0.0702, -0.03], [0.0655, -0.05], [0.0585, -0.07],
  [0.05, -0.088], [0.038, -0.105], [0.022, -0.118], [0.008, -0.124], [0.0, -0.1245]];
// Top view, right half (x, z), at eye level and at the mouth: the face's front plane, the turn of
// the cheeks, the back of the skull; lower down the dental arch makes the front rounder.
const TOP_UP = [[0.0, 0.099], [0.02, 0.097], [0.037, 0.0915], [0.052, 0.0795], [0.064, 0.0595], [0.073, 0.0335],
  [0.0782, 0.0], [0.078, -0.035], [0.0705, -0.0705], [0.0525, -0.0985], [0.027, -0.1145], [0.0, -0.1185]];
const TOP_LOW = [[0.0, 0.101], [0.018, 0.0975], [0.032, 0.0885], [0.045, 0.0725], [0.055, 0.0525], [0.062, 0.0305],
  [0.065, 0.0], [0.064, -0.035], [0.058, -0.0705], [0.045, -0.0985], [0.025, -0.1145], [0.0, -0.1185]];

// The head's form for given face parameters (no nose, eyes, lips or ears), as an SDF.
function headForm(f) {
  const W = f.width, L = f.long, fem = f.fem || 0;
  const jaw = f.jaw * (1 - 0.08 * fem), chinK = f.chin;
  // lengthen or shorten the face below the eyes; push the chin forward or back
  const prof = PROFILE.map(([z, y]) => {
    let zz = z, yy = y < 0 ? y * L : y;
    if (y < -0.085 && z > 0.03) zz += 0.005 * (chinK - 1);
    if (y > 0.0 && y < 0.04 && z > 0.07) zz += 0.004 * (f.brow - 1) * (1 - 0.6 * fem);
    return [zz, yy];
  });
  // widen or narrow the head; the jaw and cheekbones follow their own parameters
  const fat = f.fat || 0;
  const front = mirrorLoop(FRONT.map(([x, y]) => {
    const jawK = 1 + (jaw - 1) * smoothstep(-0.04, -0.075, y) * (1 - smoothstep(-0.105, -0.124, y) * 0.5);
    const cheekK = 1 + 0.06 * (f.cheek - 1) * (1 - Math.min(1, Math.abs(y + 0.012) / 0.03));
    // fat fills the cheeks and jaw: widest at the mouth, the chin rounder
    const fatK = 1 + fat * 0.16 * smoothstep(0.0, -0.05, y) * (1 - 0.5 * smoothstep(-0.1, -0.124, y));
    return [x * W * jawK * cheekK * fatK, y < 0 ? y * L : y];
  }));
  const topU = mirrorLoop(TOP_UP.map(([x, z]) => [x * W * (1 + fat * 0.05), z]));
  const topL = mirrorLoop(TOP_LOW.map(([x, z]) => [x * W * (1 + (jaw - 1) * 0.6) * (1 + fat * 0.14), z + (z > 0 ? fat * 0.004 : 0)]));
  const sProf = polySD(smoothLoop(prof)), sFront = polySD(smoothLoop(front)), sUp = polySD(smoothLoop(topU)), sLow = polySD(smoothLoop(topL));
  return (x, y, z) => {
    const a = sFront(x, y), b = sProf(z, y);
    const t = smoothstep(-0.012 * L, -0.055 * L, y);
    const c = t <= 0 ? sUp(x, z) : t >= 1 ? sLow(x, z) : sUp(x, z) * (1 - t) + sLow(x, z) * t;
    return smax(smax(a, b, 0.05), c, 0.034);
  };
}

// The skull's outer form, for the hair laid over it.
function skullSDF(W) { return headForm({ ...FACE, width: W }); }

// Head SDF in head space: origin at eye level, centre of skull; face toward +Z.
export function headSDF(p) {
  const f = { ...FACE, ...p };
  const W = f.width, L = f.long;
  const fem = f.fem;
  const form = headForm(f);
  const zyg = mirrorX(ellipsoid([0.051 * W, -0.01, 0.054], [0.018 * f.cheek, 0.012, 0.02]));
  // the soft cheek below the cheekbone, so the face's side turns smoothly instead of hollowing
  const cheekPad = mirrorX(ellipsoid([0.044 * W, -0.046 * L, 0.056], [0.021 * (1 + 0.4 * (f.fat || 0)), 0.03 * L, 0.026]));
  const brow = capsule([-0.036 * W, 0.024, 0.0835], [0.036 * W, 0.024, 0.0835], 0.0078 * f.brow * (1 - 0.6 * fem));
  // the nose: a wedge from the bridge to a rounded tip about 2 cm in front of its base
  const nl = f.nose, nw = f.noseW;
  const tipZ = 0.1135 + 0.007 * (nl - 1);
  const noseBridge = capsule([0, 0.017, 0.087], [0, -0.016 * L, tipZ - 0.006 + f.hook * 0.003], 0.0052 * nw, 0.0072 * nw);
  const noseBody = ellipsoid([0, -0.013 * L, 0.0945], [0.0105 * nw, 0.02 * L, 0.0115]);
  const noseHook = capsule([0, 0.004, 0.094 + f.hook * 0.008], [0, -0.016 * L, tipZ - 0.006], 0.006 * nw);
  const noseTip = sphere([0, -0.0215 * L, tipZ - 0.008], 0.0086 * nw);
  const alae = mirrorX(ellipsoid([0.0118 * nw, -0.0275 * L, 0.0945 + 0.003 * nl], [0.0074 * nw, 0.0064, 0.0078]));
  const upperLip = ellipsoid([0, -0.0505 * L, 0.0935], [0.0195, 0.0062 * f.lips, 0.0078]);
  const lowerLip = ellipsoid([0, -0.0628 * L, 0.0915], [0.0168, 0.0068 * f.lips * (1 + 0.2 * fem), 0.0078]);
  // ears: a thin shell tilted back and standing out at its back edge, hollowed into a bowl
  const ek = f.ears;
  const earShell = ellipsoid([0, 0, 0], [0.0052, 0.0295 * ek, 0.0172 * ek]);
  const earBowl = ellipsoid([0, 0, 0], [0.0042, 0.0195 * ek, 0.0105 * ek]);
  const earTilt = 0.26, earFlare = 0.36;
  const ears = (x, y, z) => {
    const ax = Math.abs(x) - 0.0752 * W, ly = y + 0.008, lz = z + 0.015;
    if (ax > 0.04 || ax < -0.03 || Math.abs(ly) > 0.05 || Math.abs(lz) > 0.045) return 0.02;
    const ty = ly * Math.cos(earTilt) - lz * Math.sin(earTilt), tz = ly * Math.sin(earTilt) + lz * Math.cos(earTilt);
    const ux = ax * Math.cos(earFlare) + tz * Math.sin(earFlare), uz = -ax * Math.sin(earFlare) + tz * Math.cos(earFlare);
    return smax(earShell(ux - 0.0035, ty, uz), -earBowl(ux - 0.0085, ty + 0.002, uz - 0.0015), 0.0025);
  };
  const sockets = mirrorX(sphere([0.031 * W, 0.012, 0.0965], 0.0152 * f.sock));
  const eyes = mirrorX(sphere([0.031 * W, 0.0105, 0.0738], 0.0122));
  const lids = mirrorX(ellipsoid([0.031 * W, 0.0178, 0.0788], [0.0146, 0.0052, 0.0088]));
  const lowLids = mirrorX(ellipsoid([0.031 * W, 0.003, 0.0798], [0.0128, 0.0032, 0.0072]));
  const mouthLine = ellipsoid([0, -0.0565 * L, 0.097], [0.0195, 0.0021, 0.012]);
  const outer = ellipsoid([0, -0.004, 0.0], [0.1 * W, 0.135, 0.14]);
  const inner = ellipsoid([0, 0.01, -0.016], [0.05 * W, 0.06, 0.07]);
  const jowl = mirrorX(ellipsoid([0.042 * W, -0.078 * L, 0.05], [0.018, 0.02, 0.018]));
  const dewlap = ellipsoid([0, -0.118 * L, 0.035], [0.042 * W, 0.022, 0.04]);
  return (x, y, z) => {
    const bo = outer(x, y, z);
    if (bo > 0.018) return bo;
    if (inner(x, y, z) < -0.012) return -0.012;
    let d = form(x, y, z);
    d = smin(d, zyg(x, y, z), 0.018);
    d = smin(d, cheekPad(x, y, z), 0.03);
    d = smin(d, brow(x, y, z), 0.014);
    d = smax(d, -sockets(x, y, z), 0.014);
    d = smin(d, eyes(x, y, z), 0.003);
    d = smin(d, lids(x, y, z), 0.004);
    d = smin(d, lowLids(x, y, z), 0.003);
    d = smin(d, noseBody(x, y, z), 0.012);
    d = smin(d, noseBridge(x, y, z), 0.008);
    if (f.hook) d = smin(d, noseHook(x, y, z), 0.008);
    d = smin(d, noseTip(x, y, z), 0.006);
    d = smin(d, alae(x, y, z), 0.006);
    d = smin(d, upperLip(x, y, z), 0.006);
    d = smin(d, lowerLip(x, y, z), 0.006);
    d = smax(d, -mouthLine(x, y, z), 0.003);
    d = smin(d, ears(x, y, z), 0.005);
    if (f.age > 0 || f.fat > 0) d = smin(d, jowl(x, y, z) + 0.004 * (1 - Math.max(f.age, f.fat)), 0.02);
    if (f.fat > 0) d = smin(d, dewlap(x, y, z) + 0.012 * (1 - f.fat), 0.03);
    return d;
  };
}

const HEAD_BOUNDS = [[-0.1, -0.15, -0.125], [0.1, 0.13, 0.14]];

export function headGeometry(p = {}) {
  const key = "head" + JSON.stringify(p);
  return memo(key, () => mesh(headSDF(p), HEAD_BOUNDS, 0.0036 * (p.lod || 1)));
}

// Hair styles: short, parted, crew, swept, bald (fringe), receding, long (updo), bun, none
export function hairGeometry(style, p = {}) {
  if (!style || style === "none") return null;
  const key = "hair" + style + JSON.stringify(p);
  return memo(key, () => {
    const f = { ...FACE, ...p };
    const W = f.width;
    const top = { crew: 0.0035, short: 0.006, parted: 0.0072, swept: 0.0078, receding: 0.0055, bald: 0.0035, long: 0.014, bun: 0.01 }[style] ?? 0.007;
    const skull = skullSDF(W);
    const front = style === "receding" ? 0.085 : style === "bald" ? 0.2 : 0.066;
    const extra = [];
    const under = p.under;   // the hat's seat (head space y): hair is cut off above it
    if (style === "swept" && under == null) extra.push(ellipsoid([0, 0.097, 0.024], [0.052, 0.027, 0.066]));
    if (style === "long" && under == null) extra.push(ellipsoid([0, 0.1, -0.005], [0.086, 0.048, 0.1]), ellipsoid([0, 0.045, -0.088], [0.07, 0.07, 0.045]));
    if (style === "bun") extra.push(ellipsoid([0, 0.07, -0.108], [0.04, 0.036, 0.032]));
    const part = capsule([0.028, 0.125, 0.1], [0.032, 0.125, -0.05], 0.0032);
    const outer = ellipsoid([0, 0.03, -0.01], [0.1 * W, 0.13, 0.13]);
    return mesh((x, y, z) => {
      const bo = outer(x, y, z);
      if (bo > 0.02) return bo;
      const zf = smoothstep(-0.07, 0.085, z);
      // the hairline: higher at the temples, a little lower at the middle of the forehead
      const ax0 = Math.abs(x);
      const temple = smoothstep(0.012, 0.038, ax0) * (1 - smoothstep(0.05, 0.07, ax0)) * zf;
      let line = lerp(-0.068, front, zf) + temple * (style === "receding" ? 0.022 : 0.009) - (1 - smoothstep(0.0, 0.016, ax0)) * zf * 0.003;
      const earZone = smoothstep(0.05, 0.068, Math.abs(x)) * smoothstep(0.065, 0.0, Math.abs(z - 0.0));
      line = Math.max(line, lerp(line, 0.028, earZone));
      // thickness grows from the hairline up to the crown; thin at the sides
      const up = smoothstep(line, line + 0.03, y);
      const crown = smoothstep(0.0, 0.08, y);
      const t = 0.0008 + up * (0.0035 + (top - 0.0025) * crown);
      let d = skull(x, y, z) - t;
      for (const e of extra) d = smin(d, e(x, y, z), 0.025);
      d = smax(d, line - y, 0.004);
      if (style === "bald") d = smax(d, y - (z < 0 ? 0.045 : 0.012), 0.012);
      if (style === "parted") d = smax(d, -part(x, y, z), 0.003);
      if (under != null) d = smax(d, y - (under + 0.012), 0.004);
      return d;
    }, [[-0.1, -0.1, -0.14], [0.1, 0.16, 0.14]], 0.0036 * (p.lod || 1));
  });
}

// Moustache and beard, merged into one mesh.
export function facialHairGeometry(mo = "none", beard = "none", p = {}) {
  if ((mo === "none" || !mo) && (beard === "none" || !beard)) return null;
  const key = `fh${mo}|${beard}|${JSON.stringify(p)}`;
  return memo(key, () => {
    const f = { ...FACE, ...p };
    const L = f.long;
    const parts = [];
    const y0 = -0.041 * L, z0 = 0.098;
    const M = {
      kaiser: () => mirrorX(chain([[0, y0, z0], [0.02, y0 - 0.004, z0 - 0.003], [0.037, y0 + 0.002, z0 - 0.013], [0.047, y0 + 0.022, z0 - 0.024], [0.045, y0 + 0.034, z0 - 0.03]], [0.0062, 0.006, 0.0042, 0.0026, 0.0014])),
      upturned: () => mirrorX(chain([[0, y0, z0], [0.02, y0 - 0.003, z0 - 0.003], [0.034, y0 + 0.004, z0 - 0.012], [0.04, y0 + 0.016, z0 - 0.02]], [0.0055, 0.005, 0.0033, 0.0016])),
      walrus: () => mirrorX(chain([[0, y0 + 0.002, z0 + 0.002], [0.02, y0 - 0.005, z0 - 0.002], [0.033, y0 - 0.02, z0 - 0.01], [0.036, y0 - 0.03, z0 - 0.014]], [0.011, 0.011, 0.009, 0.006])),
      handlebar: () => mirrorX(chain([[0, y0, z0], [0.025, y0 - 0.002, z0 - 0.004], [0.048, y0 + 0.004, z0 - 0.018], [0.058, y0 + 0.014, z0 - 0.026], [0.054, y0 + 0.02, z0 - 0.028]], [0.006, 0.006, 0.0045, 0.003, 0.002])),
      full: () => mirrorX(chain([[0, y0, z0 + 0.001], [0.019, y0 - 0.006, z0 - 0.003], [0.03, y0 - 0.014, z0 - 0.01]], [0.008, 0.0075, 0.005])),
      thin: () => mirrorX(chain([[0, y0, z0], [0.02, y0 - 0.004, z0 - 0.004], [0.028, y0 - 0.008, z0 - 0.009]], [0.0035, 0.003, 0.002])),
      toothbrush: () => roundBox([0, y0, z0 - 0.001], [0.012, 0.0055, 0.004], 0.002),
      chevron: () => mirrorX(chain([[0, y0 + 0.002, z0 + 0.002], [0.022, y0 - 0.007, z0 - 0.002], [0.032, y0 - 0.016, z0 - 0.008]], [0.009, 0.009, 0.006])),
    };
    if (mo && mo !== "none" && M[mo]) parts.push(M[mo]());
    if (beard && beard !== "none") {
      const head = headSDF(p);
      if (beard === "whiskers") {
        // Franz Joseph style: mutton chops joined to the moustache, chin shaved
        parts.push(mirrorX(chain([[0.071, 0.006, -0.006], [0.07, -0.04, 0.018], [0.058, -0.085, 0.04], [0.034, -0.062 * L, 0.078], [0.02, -0.046 * L, 0.092]], [0.014, 0.024, 0.028, 0.016, 0.009])));
      } else {
        const t = { full: 0.01, short: 0.006, long: 0.013, goatee: 0.0075, stubble: 0.0025 }[beard] ?? 0.009;
        const mouth = ellipsoid([0, -0.057 * L, 0.095], [0.02, 0.012, 0.03]);
        // a goatee narrows to a point below the chin; full beards round off under it
        const tip = beard === "goatee" ? ellipsoid([0, -0.127 * L, 0.076], [0.0105, 0.012, 0.0105]) : null;
        parts.push((x, y, z) => {
          const hd = head(x, y, z);
          if (hd > 0.04) return hd;
          const ax = Math.abs(x);
          const topLine = lerp(-0.052 * L, -0.008, smoothstep(0.022, 0.07, ax));
          // thinner toward its edges, so the beard grows out of the face instead of sitting on it
          let tt = t * (0.35 + 0.65 * smoothstep(topLine + 0.002, topLine - 0.016, y));
          if (beard === "goatee") {
            const w = lerp(0.025, 0.009, smoothstep(-0.07 * L, -0.13 * L, y));
            tt *= 0.3 + 0.7 * (1 - smoothstep(0.4 * w, w, ax));
          }
          let d = hd - tt;
          d = smax(d, y - topLine, 0.008);
          d = smax(d, -0.03 - z, 0.012);
          d = smax(d, -mouth(x, y, z), 0.004);
          if (beard === "goatee") d = smax(d, ax - lerp(0.025, 0.009, smoothstep(-0.07 * L, -0.13 * L, y)), 0.006);
          if (tip) d = smin(d, tip(x, y, z), 0.012);
          if (beard === "long") d = smin(d, ellipsoid([0, -0.135, 0.07], [0.042, 0.055, 0.032])(x, y, z), 0.02);
          return d;
        });
      }
    }
    return mesh((x, y, z) => { let d = Infinity; for (const f2 of parts) d = smin(d, f2(x, y, z), 0.008); return d; }, [[-0.1, -0.19, -0.06], [0.1, 0.02, 0.14]], 0.003 * (p.lod || 1));
  });
}

// ---- body parts (bone-local coordinates, see figures.js JOINTS) ------------
export function chestGeometry(b = 1, fem = 0, depth = 1) {
  return memo(`chest${b}|${fem}|${depth}`, () => {
    const sw = 1 - 0.14 * fem;
    const rib = ellipsoid([0, 0.08, 0.0], [0.142 * b * sw, 0.165, 0.098 * depth * (0.9 + 0.1 * b)]);
    const pecs = mirrorX(ellipsoid([0.06 * sw, 0.14, 0.045], [0.068 * sw, 0.05, 0.05]));
    const traps = mirrorX(capsule([0.0, 0.255, -0.015], [0.165 * sw, 0.2, -0.012], 0.05));
    const delts = mirrorX(ellipsoid([0.182 * sw, 0.182, -0.008], [0.058 * b, 0.062, 0.062 * b]));
    const scap = mirrorX(ellipsoid([0.07, 0.14, -0.055], [0.07, 0.08, 0.04]));
    const neck = capsule([0, 0.21, -0.012], [0, 0.3, -0.004], 0.054);
    const bust = fem ? mirrorX(ellipsoid([0.055, 0.1, 0.07], [0.055, 0.05, 0.045])) : null;
    return mesh((x, y, z) => {
      let d = smin(rib(x, y, z), pecs(x, y, z), 0.04);
      d = smin(d, traps(x, y, z), 0.05);
      d = smin(d, delts(x, y, z), 0.04);
      d = smin(d, scap(x, y, z), 0.04);
      d = smin(d, neck(x, y, z), 0.03);
      if (bust) d = smin(d, bust(x, y, z), 0.03);
      d = smax(d, -0.07 - y, 0.02);   // open at the waist (joins the abdomen)
      d = smax(d, y - 0.33, 0.01);
      return d;
    }, [[-0.27, -0.1, -0.15], [0.27, 0.34, 0.16]], 0.009);
  });
}

export function abdomenGeometry(b = 1, fem = 0, belly = 0) {
  return memo(`abd${b}|${fem}|${belly}`, () => {
    const ab = ellipsoid([0, 0.1, 0.0], [0.132 * b * (1 - 0.08 * fem), 0.15, 0.092 * (0.9 + 0.1 * b)]);
    const bel = ellipsoid([0, 0.07, 0.035], [0.12 * b, 0.1, 0.09]);
    return mesh((x, y, z) => {
      let d = ab(x, y, z);
      if (belly > 0) d = smin(d, bel(x, y, z) + 0.03 * (1 - belly), 0.05);
      d = smax(d, -y - 0.02, 0.01);
      d = smax(d, y - 0.26, 0.01);
      return d;
    }, [[-0.22, -0.05, -0.14], [0.22, 0.28, 0.16]], 0.009);
  });
}

export function pelvisGeometry(b = 1, fem = 0) {
  return memo(`pelvis${b}|${fem}`, () => {
    const pel = ellipsoid([0, 0.02, -0.005], [0.15 * b * (1 + 0.1 * fem), 0.11, 0.098]);
    const glutes = mirrorX(ellipsoid([0.062, -0.025, -0.045], [0.07, 0.075, 0.062]));
    const thighs = mirrorX(capsule([0.095, -0.03, 0.0], [0.1, -0.12, 0.004], 0.078 * b));
    return mesh((x, y, z) => {
      let d = smin(pel(x, y, z), glutes(x, y, z), 0.04);
      d = smin(d, thighs(x, y, z), 0.04);
      d = smax(d, -0.13 - y, 0.01);
      return d;
    }, [[-0.24, -0.16, -0.16], [0.24, 0.16, 0.14]], 0.009);
  });
}

// Relaxed hand for the LEFT side, wrist at origin, fingers toward -Y, palm facing -X (the thigh).
export function handGeometry(glove = false, lod = 1) {
  return memo(`hand${glove}${lod > 1 ? "l" + lod : ""}`, () => {
    const g = glove ? 1.08 : 1;
    const palm = roundBox([0, -0.045, 0.004], [0.013 * g, 0.042, 0.037 * g], 0.011);
    const fingers = capsule([0.0, -0.08, 0.02], [-0.006, -0.12, 0.012], 0.013 * g, 0.011 * g);
    const fingers2 = capsule([0.0, -0.08, -0.012], [-0.008, -0.118, -0.008], 0.013 * g, 0.011 * g);
    const thumb = capsule([-0.004, -0.028, 0.03], [-0.014, -0.068, 0.046], 0.011 * g, 0.009 * g);
    const wrist = capsule([0, 0.01, 0.0], [0, -0.02, 0.0], 0.03 * g);
    return mesh((x, y, z) => {
      let d = smin(palm(x, y, z), fingers(x, y, z), 0.012);
      d = smin(d, fingers2(x, y, z), 0.012);
      d = smin(d, thumb(x, y, z), 0.012);
      d = smin(d, (x2 => wrist(x2, y, z))(x), 0.012);
      return d;
    }, [[-0.05, -0.15, -0.05], [0.05, 0.04, 0.08]], 0.0035 * lod);
  });
}

// Boot: ankle at origin, toe toward +Z.
export function bootGeometry(tall = false) {
  return memo(`boot${tall}`, () => {
    const foot = roundBox([0, -0.045, 0.045], [0.045, 0.035, 0.125], 0.03);
    const toe = ellipsoid([0, -0.05, 0.13], [0.045, 0.034, 0.05]);
    const heel = roundBox([0, -0.07, -0.045], [0.04, 0.012, 0.035], 0.008);
    const shaft = capsule([0, -0.02, 0], [0, tall ? 0.3 : 0.1, -0.004], 0.052, tall ? 0.058 : 0.05);
    return mesh((x, y, z) => {
      let d = smin(foot(x, y, z), toe(x, y, z), 0.02);
      d = smin(d, heel(x, y, z), 0.01);
      d = smin(d, shaft(x, y, z), 0.03);
      d = smax(d, -0.083 - y, 0.004);
      return d;
    }, [[-0.08, -0.1, -0.1], [0.08, tall ? 0.37 : 0.16, 0.2]], 0.006);
  });
}

// Continuous sculpted, skinned body (see body.js); key = bodyKey(look).
export function bodyGeometry(key, lod = 1) {
  return memo("body" + lod + JSON.stringify(key), () => { const d = buildBody(key, lod); return RAW ? d : toGeometry(d); });
}
let RAW = false;
export function useRawBodies() { RAW = true; }

// ---- worker support ----------------------------------------------------------
const API = { headGeometry, hairGeometry, facialHairGeometry, chestGeometry, abdomenGeometry, pelvisGeometry, handGeometry, bootGeometry, bodyGeometry };
export function keyFor(fn, args) {
  KEY_ONLY = true;
  try { const k = API[fn](...args); return typeof k === "string" ? k : null; } finally { KEY_ONLY = false; }
}
export function buildRaw(fn, args) { return API[fn](...args); }
export function injectShape(key, data) { if (!cache.has(key)) cache.set(key, toGeometry(data)); }
