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
export const FACE = { jaw: 1, chin: 1, brow: 1, cheek: 1, nose: 1, noseW: 1, hook: 0, lips: 1, sock: 1, long: 1, width: 1, fem: 0, age: 0 };

// Head SDF in head space: origin at eye level, centre of skull; face toward +Z.
export function headSDF(p) {
  const f = { ...FACE, ...p };
  const W = f.width, L = f.long;
  const fem = f.fem;
  const cranium = ellipsoid([0, 0.022, -0.012], [0.073 * W, 0.092, 0.097]);
  const faceMass = ellipsoid([0, -0.032 * L, 0.028], [0.067 * W, 0.076 * L, 0.07]);
  const jawW = 0.057 * f.jaw * W * (1 - 0.1 * fem);
  const jawL = capsule([jawW, -0.07 * L, -0.014], [0.014, -0.105 * L, 0.066], 0.018 - 0.003 * fem);
  const jawR = capsule([-jawW, -0.07 * L, -0.014], [-0.014, -0.105 * L, 0.066], 0.018 - 0.003 * fem);
  const chin = ellipsoid([0, -0.105 * L, 0.074 + 0.004 * (f.chin - 1)], [0.022 * f.chin, 0.019 * L, 0.016 * f.chin]);
  const cheeks = mirrorX(ellipsoid([0.048 * W, -0.012, 0.056], [0.023 * f.cheek, 0.016, 0.021 * f.cheek]));
  const brow = capsule([-0.041 * W, 0.03, 0.083], [0.041 * W, 0.03, 0.083], 0.0105 * f.brow * (1 - 0.6 * fem));
  const nl = f.nose, nw = f.noseW;
  const tipZ = 0.094 + 0.026 * nl;
  const noseBridge = capsule([0, 0.024, 0.09], [0, -0.02 * L, tipZ + f.hook * 0.004], 0.0068 * nw, 0.0098 * nw);
  const noseHook = capsule([0, 0.004, 0.096 + f.hook * 0.01], [0, -0.02 * L, tipZ], 0.0072 * nw);
  const nostrils = ellipsoid([0, -0.028 * L, 0.093 + 0.01 * nl], [0.0165 * nw, 0.0085, 0.012]);
  const upperLip = ellipsoid([0, -0.05 * L, 0.086], [0.022, 0.0095 * f.lips, 0.011]);
  const lowerLip = ellipsoid([0, -0.063 * L, 0.083], [0.019, 0.0085 * f.lips * (1 + 0.2 * fem), 0.0105]);
  const ears = mirrorX(ellipsoid([0.075 * W, -0.002, -0.012], [0.011, 0.029, 0.019]));
  const sockets = mirrorX(sphere([0.031 * W, 0.011, 0.095], 0.0165 * f.sock));
  const eyes = mirrorX(sphere([0.031 * W, 0.0105, 0.0745], 0.0122));
  const lids = mirrorX(ellipsoid([0.031 * W, 0.0182, 0.0795], [0.0146, 0.0048, 0.0088]));
  const lowLids = mirrorX(ellipsoid([0.031 * W, 0.0025, 0.08], [0.0125, 0.003, 0.0072]));
  const mouthLine = ellipsoid([0, -0.0565 * L, 0.096], [0.02, 0.0022, 0.013]);
  const outer = ellipsoid([0, -0.012, 0.01], [0.092 * W, 0.132 * L, 0.128]);
  const inner = ellipsoid([0, 0.005, -0.01], [0.05 * W, 0.068, 0.07]);
  const jowl = mirrorX(ellipsoid([0.044, -0.07, 0.05], [0.022, 0.024, 0.02]));
  return (x, y, z) => {
    const bo = outer(x, y, z);
    if (bo > 0.018) return bo;
    if (inner(x, y, z) < -0.012) return -0.012;
    let d = smin(cranium(x, y, z), faceMass(x, y, z), 0.03);
    d = smin(d, jawL(x, y, z), 0.028);
    d = smin(d, jawR(x, y, z), 0.028);
    d = smin(d, chin(x, y, z), 0.02);
    d = smin(d, cheeks(x, y, z), 0.022);
    d = smin(d, brow(x, y, z), 0.016);
    d = smax(d, -sockets(x, y, z), 0.016);
    d = smin(d, eyes(x, y, z), 0.003);
    d = smin(d, lids(x, y, z), 0.004);
    d = smin(d, lowLids(x, y, z), 0.003);
    d = smin(d, noseBridge(x, y, z), 0.01);
    if (f.hook) d = smin(d, noseHook(x, y, z), 0.008);
    d = smin(d, nostrils(x, y, z), 0.008);
    d = smin(d, upperLip(x, y, z), 0.008);
    d = smin(d, lowerLip(x, y, z), 0.008);
    d = smax(d, -mouthLine(x, y, z), 0.003);
    d = smin(d, ears(x, y, z), 0.01);
    if (f.age > 0) d = smin(d, jowl(x, y, z) + 0.004 * (1 - f.age), 0.02);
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
    const top = { crew: 0.0035, short: 0.006, parted: 0.0075, swept: 0.0095, receding: 0.0055, bald: 0.0035, long: 0.014, bun: 0.01 }[style] ?? 0.007;
    const skull = ellipsoid([0, 0.022, -0.012], [0.073 * W, 0.092, 0.097]);
    const front = style === "receding" ? 0.085 : style === "bald" ? 0.2 : 0.066;
    const extra = [];
    if (style === "swept") extra.push(ellipsoid([0, 0.095, 0.03], [0.062, 0.03, 0.07]));
    if (style === "long") extra.push(ellipsoid([0, 0.1, -0.005], [0.086, 0.048, 0.1]), ellipsoid([0, 0.045, -0.088], [0.07, 0.07, 0.045]));
    if (style === "bun") extra.push(ellipsoid([0, 0.07, -0.108], [0.04, 0.036, 0.032]));
    const part = capsule([0.028, 0.125, 0.1], [0.032, 0.125, -0.05], 0.0032);
    const outer = ellipsoid([0, 0.03, -0.01], [0.1 * W, 0.13, 0.13]);
    return mesh((x, y, z) => {
      const bo = outer(x, y, z);
      if (bo > 0.02) return bo;
      const zf = smoothstep(-0.07, 0.085, z);
      let line = lerp(-0.068, front, zf);
      const earZone = smoothstep(0.05, 0.068, Math.abs(x)) * smoothstep(0.065, 0.0, Math.abs(z - 0.0));
      line = Math.max(line, lerp(line, 0.028, earZone));
      // thickness grows from the hairline up to the crown; thin at the sides
      const up = smoothstep(line, line + 0.03, y);
      const crown = smoothstep(0.0, 0.08, y);
      const t = 0.0018 + up * (0.0025 + (top - 0.0025) * crown);
      let d = skull(x, y, z) - t;
      for (const e of extra) d = smin(d, e(x, y, z), 0.025);
      d = smax(d, line - y, 0.004);
      if (style === "bald") d = smax(d, y - (z < 0 ? 0.045 : 0.012), 0.012);
      if (style === "parted") d = smax(d, -part(x, y, z), 0.003);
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
        const t = { full: 0.01, short: 0.006, long: 0.013, goatee: 0.008, stubble: 0.0025 }[beard] ?? 0.009;
        const mouth = ellipsoid([0, -0.057 * L, 0.095], [0.02, 0.012, 0.03]);
        parts.push((x, y, z) => {
          const hd = head(x, y, z);
          if (hd > 0.04) return hd;
          let d = hd - t;
          const ax = Math.abs(x);
          const topLine = lerp(-0.052 * L, -0.008, smoothstep(0.022, 0.07, ax));
          d = smax(d, y - topLine, 0.008);
          d = smax(d, -0.03 - z, 0.012);
          d = smax(d, -mouth(x, y, z), 0.004);
          if (beard === "goatee") d = smax(d, ax - 0.024, 0.008);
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
