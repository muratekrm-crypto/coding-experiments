// Bridges, emitted into a Batch in local coordinates: the bridge runs along +X from x = 0 to x = length,
// deck surface at y = deckY, centred on z = 0. Also PROPS.bridge.
//
// PROPS.bridge options:
//   kind      latin (Sarajevo's Latin Bridge: four stone arches with round "eyes" over the piers)
//             | stone (generic multi-arch stone bridge) | truss (iron railway truss bridge on stone piers,
//             e.g. the Sava bridge Belgrade–Zemun) | ironarch (cast-iron arch spans: Westminster, Nikolaevsky)
//             | wooden (timber trestle: Petrovsky bridge) | pontoon (floating bridge: Galata)
//   spans     number of spans   span  span length (m)   width  deck width   deckY  deck height above water
//   waterY    water / river-bed level (default -deckY)  color  stone / iron colour
//   rails     true for a railway deck (truss default)    lamps  lamp posts along the parapet (ironarch)
//   at [x,z], face (deg), centred: true centres the bridge on its origin (default true for the prop)
import * as THREE from "../vendor/three.module.min.js";
import { PROPS, place } from "./props.js";
import { rng, lerp } from "./util.js";
import { Batch, SKIP, col, shade, archRingGeo } from "./urban-kit.js";
import { addLamp } from "./architecture.js";

const IRON = 0x2c3032;

// side elevation of an arched stone bridge extruded across its width
export function addStoneBridge(B, o = {}) {
  const spans = o.arches || (o.kind === "latin" ? [{ s: 7.2, r: 3.3 }, { s: 8.6, r: 3.9 }, { s: 8.6, r: 3.9 }, { s: 7.2, r: 3.3 }] : Array.from({ length: o.spans ?? 5 }, () => ({ s: o.span ?? 14, r: (o.span ?? 14) * 0.36 })));
  const pier = o.pier ?? (o.kind === "latin" ? 3.2 : 3.4);
  const abut = o.abutment ?? 4;
  const deckY = o.deckY ?? 6.5, bed = o.waterY ?? -1.5, W = o.width ?? (o.kind === "latin" ? 4.6 : 9);
  const c = col(o.color ?? (o.kind === "latin" ? 0xb8ac94 : 0xa89c86));
  let L = abut * 2 + spans.reduce((a, s) => a + s.s, 0) + pier * (spans.length - 1);
  const hump = o.hump ?? (o.kind === "latin" ? 1.1 : 0.4);
  const deckAt = (x) => deckY + hump * Math.sin(Math.PI * Math.min(1, Math.max(0, x / L)));
  // outline: the bottom edge rises into each arch; the deck line runs back over the top
  const springY = o.springY ?? bed + 1.2;
  const shape = new THREE.Shape();
  shape.moveTo(0, bed);
  let x = abut;
  const piers = [];
  spans.forEach((sp, i) => {
    const R = (sp.r * sp.r + (sp.s / 2) ** 2) / (2 * sp.r), cy = springY + sp.r - R;
    const a0 = Math.atan2(springY - cy, sp.s / 2), a1 = Math.PI - a0;
    shape.lineTo(x, bed);
    shape.lineTo(x, springY);
    for (let k = 1; k < 16; k++) { const a = a1 + ((a0 - a1) * k) / 16; shape.lineTo(x + sp.s / 2 + Math.cos(a) * R, cy + Math.sin(a) * R); }
    shape.lineTo(x + sp.s, springY);
    shape.lineTo(x + sp.s, bed);
    sp.x = x; sp.R = R; sp.cy = cy;
    x += sp.s;
    if (i < spans.length - 1) { piers.push(x + pier / 2); x += pier; }
  });
  shape.lineTo(L, bed);
  const N = 40;
  for (let i = N; i >= 0; i--) { const xx = (L * i) / N; shape.lineTo(xx, deckAt(xx) - 0.25); }
  shape.lineTo(0, bed);
  if (o.kind === "latin" || o.eyes) for (const px of piers) {
    const e = new THREE.Path(), er = o.eyeR ?? 1.05, ey = springY + 3.1;
    for (let k = 0; k <= 20; k++) { const a = (k / 20) * Math.PI * 2; if (k === 0) e.moveTo(px + Math.cos(a) * er, ey + Math.sin(a) * er); else e.lineTo(px + Math.cos(a) * er, ey + Math.sin(a) * er); }
    shape.holes.push(e);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -W / 2);
  g.computeVertexNormals();
  B.geom(o.role ?? "ashlar", g, c);
  // voussoir rings on both faces, cutwaters on the piers, parapets and a string course
  for (const sp of spans) for (const s of [-1, 1]) {
    B.save(); B.translate(sp.x + sp.s / 2, springY, s * (W / 2 + 0.001)); if (s < 0) B.rotateY(Math.PI);
    B.geom("rustic", archRingGeo(+sp.s.toFixed(3), +sp.r.toFixed(3), 0.55, 0.08, 14), shade(c, 1.05));
    B.restore();
  }
  for (const px of piers) for (const s of [-1, 1]) {
    B.save(); B.translate(px, bed, s * W / 2); if (s < 0) B.rotateY(Math.PI);
    B.prismX("ashlar", [[0, 0], [0, pier * 0.9], [springY - bed + 1.2, 0]].map(([y, z]) => [y, z]), -pier / 2, pier / 2, shade(c, 0.95), 3);
    B.restore();
  }
  // parapets as continuous strips following the humped deck (outer face, inner face, coping), and a string course
  const pc = shade(c, 1.02), cc = shade(c, 1.1);
  for (const s of [-1, 1]) {
    const zo = s * (W / 2 + 0.02), zi = s * (W / 2 - 0.45), zs = s * (W / 2 + 0.12);
    for (let i = 0; i < N; i++) {
      const xa = (L * i) / N, xb = (L * (i + 1)) / N, ya = deckAt(xa), yb = deckAt(xb);
      B.quadFacing("ashlar", [xa, ya - 0.45, zs], [xb, yb - 0.45, zs], [xb, yb - 0.2, zs], [xa, ya - 0.2, zs], [0, 0, s], cc);
      B.quadFacing("ashlar", [xa, ya - 0.2, zs], [xb, yb - 0.2, zs], [xb, yb - 0.2, zo], [xa, ya - 0.2, zo], [0, 1, 0], cc);
      B.quadFacing("ashlar", [xa, ya - 0.45, zs], [xb, yb - 0.45, zs], [xb, yb - 0.45, zo], [xa, ya - 0.45, zo], [0, -1, 0], shade(c, 0.8));
      B.quadFacing(o.role ?? "ashlar", [xa, ya - 0.2, zo], [xb, yb - 0.2, zo], [xb, yb + 0.85, zo], [xa, ya + 0.85, zo], [0, 0, s], pc);
      B.quadFacing(o.role ?? "ashlar", [xa, ya - 0.25, zi], [xb, yb - 0.25, zi], [xb, yb + 0.85, zi], [xa, ya + 0.85, zi], [0, 0, -s], shade(pc, 0.95));
      B.quadFacing("trim", [xa, ya + 0.85, zo + s * 0.05], [xb, yb + 0.85, zo + s * 0.05], [xb, yb + 0.85, zi - s * 0.05], [xa, ya + 0.85, zi - s * 0.05], [0, 1, 0], cc);
    }
    for (const xe of [0, L]) B.quadFacing(o.role ?? "ashlar", [xe, deckAt(xe) - 0.25, zo], [xe, deckAt(xe) - 0.25, zi], [xe, deckAt(xe) + 0.85, zi], [xe, deckAt(xe) + 0.85, zo], [xe === 0 ? -1 : 1, 0, 0], pc);
  }
  // cobbled deck
  for (let i = 0; i < N; i++) { const xa = (L * i) / N, xb = (L * (i + 1)) / N; B.quad("cobble", [xa, deckAt(xa) - 0.24, W / 2 - 0.4], [xb, deckAt(xb) - 0.24, W / 2 - 0.4], [xb, deckAt(xb) - 0.24, -W / 2 + 0.4], [xa, deckAt(xa) - 0.24, -W / 2 + 0.4], shade(0x6e6a60, 1)); }
  return { L, deckAt, W };
}

// Iron railway truss bridge on stone piers (lattice girders with curved top chords, portals, bracing)
export function addTrussBridge(B, o = {}) {
  const n = o.spans ?? 5, S = o.span ?? 80, W = o.width ?? 6.2, deckY = o.deckY ?? 12, bed = o.waterY ?? -2;
  const H = o.trussH ?? S / 7.5, iron = col(o.color ?? IRON), stone = col(o.stone ?? 0x8a8274);
  const curved = o.chord !== "straight";
  const pierW = o.pierW ?? 5;
  let x = 0;
  const L = n * S + (n + 1) * pierW;
  // piers with cutwaters and abutments
  for (let i = 0; i <= n; i++) {
    const px = x + pierW / 2;
    const isEnd = i === 0 || i === n;
    B.boxMM("rustic", px - pierW / 2, bed - 3, -W / 2 - 1.2, px + pierW / 2, deckY - 0.9, W / 2 + 1.2, stone, SKIP.ny);
    B.boxMM("trim", px - pierW / 2 - 0.3, deckY - 1.2, -W / 2 - 1.5, px + pierW / 2 + 0.3, deckY - 0.7, W / 2 + 1.5, shade(stone, 1.1), 0);
    if (!isEnd) for (const s of [-1, 1]) { B.save(); B.translate(px, bed - 3, s * (W / 2 + 1.2)); if (s < 0) B.rotateY(Math.PI); B.prismX("rustic", [[0, 0], [0, pierW * 0.7], [deckY - bed - 1, 0]], -pierW / 2, pierW / 2, shade(stone, 0.95), 3); B.restore(); }
    if (isEnd && o.towers !== false) for (const s of [-1, 1]) { B.boxMM("rustic", px - pierW / 2, deckY - 1, s * (W / 2 + 0.3) - 0.9, px + pierW / 2, deckY + 5.5, s * (W / 2 + 0.3) + 0.9, stone, 0); B.boxMM("trim", px - pierW / 2 - 0.2, deckY + 5.5, s * (W / 2 + 0.3) - 1.1, px + pierW / 2 + 0.2, deckY + 6.1, s * (W / 2 + 0.3) + 1.1, shade(stone, 1.1), 0); }
    x += pierW;
    if (i < n) {
      // one span: two trusses
      const x0 = x, x1 = x + S;
      const panels = o.panels ?? 12;
      const topY = (u) => deckY + (curved ? H * (0.55 + 0.45 * Math.sin(Math.PI * u)) : H);
      for (const s of [-1, 1]) {
        const z = s * W / 2;
        for (let k = 0; k < panels; k++) {
          const ua = k / panels, ub = (k + 1) / panels;
          const xa = lerp(x0, x1, ua), xb = lerp(x0, x1, ub);
          B.beam("iron", [xa, deckY, z], [xb, deckY, z], 0.55, iron, 0.45);
          B.beam("iron", [xa, topY(ua), z], [xb, topY(ub), z], 0.6, iron, 0.5);
          B.beam("iron", [xa, deckY, z], [xa, topY(ua), z], 0.3, iron, 0.3);
          // lattice: two crossing diagonals per panel
          B.beam("iron", [xa, deckY, z], [xb, topY(ub), z], 0.18, iron, 0.14);
          B.beam("iron", [xb, deckY, z], [xa, topY(ua), z], 0.18, iron, 0.14);
        }
        B.beam("iron", [x1, deckY, z], [x1, topY(1), z], 0.3, iron, 0.3);
      }
      // top lateral bracing and cross frames
      for (let k = 0; k <= panels; k++) {
        const u = k / panels, xx = lerp(x0, x1, u), ty = topY(u);
        B.beam("iron", [xx, ty, -W / 2], [xx, ty, W / 2], 0.22, iron, 0.22);
        if (k < panels && ty > deckY + 5.5) { const ub = (k + 1) / panels, xb = lerp(x0, x1, ub); B.beam("iron", [xx, ty, -W / 2], [xb, topY(ub), W / 2], 0.1, iron); B.beam("iron", [xx, ty, W / 2], [xb, topY(ub), -W / 2], 0.1, iron); }
        B.beam("iron", [xx, deckY - 0.4, -W / 2], [xx, deckY - 0.4, W / 2], 0.3, iron, 0.5);
      }
      // portal frames at both ends
      for (const xe of [x0, x1]) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI, b = ((k + 1) / 6) * Math.PI; B.beam("iron", [xe, deckY + 4.8 + Math.sin(a) * 1.0, -Math.cos(a) * W / 2], [xe, deckY + 4.8 + Math.sin(b) * 1.0, -Math.cos(b) * W / 2], 0.25, iron, 0.4); }
      x = x1;
    }
  }
  // deck: stringers, sleepers, rails, footway with a railing
  B.boxMM("iron", 0, deckY - 0.5, -W / 2 + 0.4, L, deckY - 0.1, W / 2 - 0.4, shade(iron, 1.1), 0);
  for (let xx = 0.3; xx < L; xx += 0.7) B.box("wood", xx, deckY + 0.02, 0, 0.24, 0.14, 2.6, shade(0x3a3026, 1), 0);
  for (const s of [-1, 1]) B.boxMM("iron", 0, deckY + 0.09, s * 0.72 - 0.035, L, deckY + 0.24, s * 0.72 + 0.035, col(0x4a4c4c), 0);
  if (o.rails !== false) for (const s of [-1, 1]) B.boxMM("wood", 0, deckY - 0.05, s * (W / 2 - 1.2) - 0.6, L, deckY + 0.02, s * (W / 2 - 1.2) + 0.6, shade(0x4a3e30, 1), 0);
  return { L, W, deckY };
}

// Cast-iron segmental arch spans on granite piers (Westminster Bridge, Nikolaevsky Bridge)
export function addIronArchBridge(B, o = {}) {
  const n = o.spans ?? 7, S = o.span ?? 36, W = o.width ?? 24, deckY = o.deckY ?? 8, bed = o.waterY ?? -2;
  const rise = o.rise ?? S * 0.16, pierW = o.pierW ?? 5;
  const iron = col(o.color ?? 0x3a4038), stone = col(o.stone ?? 0x8a847a);
  let x = 0;
  const L = n * S + (n + 1) * pierW;
  const lampsOut = [];
  for (let i = 0; i <= n; i++) {
    const px = x + pierW / 2;
    B.boxMM("rustic", px - pierW / 2, bed - 3, -W / 2 - 0.5, px + pierW / 2, deckY - 0.4, W / 2 + 0.5, stone, SKIP.ny);
    if (i > 0 && i < n) for (const s of [-1, 1]) { B.save(); B.translate(px, bed - 3, s * (W / 2 + 0.5)); if (s < 0) B.rotateY(Math.PI); B.prismX("rustic", [[0, 0], [0, pierW * 0.6], [deckY - bed - 2, 0]], -pierW / 2, pierW / 2, shade(stone, 0.95), 3); B.restore(); }
    x += pierW;
    if (i < n) {
      const x0 = x, x1 = x + S, springY = deckY - rise - 1.4;
      const R = (rise * rise + (S / 2) ** 2) / (2 * rise), cy = springY + rise - R, cx = (x0 + x1) / 2;
      const a0 = Math.asin((S / 2) / R);
      const ribs = Math.max(3, Math.round(W / 4.5));
      for (let rI = 0; rI < ribs; rI++) {
        const z = -W / 2 + 0.6 + ((W - 1.2) * rI) / (ribs - 1);
        const outer = rI === 0 || rI === ribs - 1;
        for (let k = 0; k < 16; k++) {
          const a = -a0 + (2 * a0 * k) / 16, b = -a0 + (2 * a0 * (k + 1)) / 16;
          B.beam("iron", [cx + Math.sin(a) * R, cy + Math.cos(a) * R, z], [cx + Math.sin(b) * R, cy + Math.cos(b) * R, z], outer ? 0.7 : 0.5, iron, outer ? 0.35 : 0.4);
          // spandrel posts on the outer ribs
          if (outer && k % 2 === 0) { const xx = cx + Math.sin(a) * R, yy = cy + Math.cos(a) * R; if (deckY - 0.6 - yy > 0.3) B.beam("iron", [xx, yy, z], [xx, deckY - 0.6, z], 0.18, iron, 0.18); }
        }
      }
      // spandrel rings (decorative circles) on the outer faces
      for (const s of [-1, 1]) for (const u of [0.18, 0.82]) { const xx = lerp(x0, x1, u); B.save(); B.translate(xx, deckY - 1.5, s * (W / 2 - 0.3)); B.geom("iron", new THREE.TorusGeometry(0.7, 0.08, 4, 14), iron); B.restore(); }
      x = x1;
    }
  }
  B.boxMM("iron", 0, deckY - 0.7, -W / 2, L, deckY - 0.2, W / 2, shade(iron, 1.05), 0);
  B.boxMM("setts", 0, deckY - 0.2, -W / 2 + 3, L, deckY, W / 2 - 3, shade(0x6a665e, 1), 0);
  for (const s of [-1, 1]) {
    B.boxMM("flags", 0, deckY - 0.2, s > 0 ? W / 2 - 3 : -W / 2, L, deckY + 0.12, s > 0 ? W / 2 : -W / 2 + 3, shade(0x8a867c, 1), 0);
    B.boxMM("iron", 0, deckY + 1.05, s * (W / 2 - 0.1) - 0.05, L, deckY + 1.15, s * (W / 2 - 0.1) + 0.05, iron, 0);
    B.bucket("uv:rail", true);
    B.quad("uv:rail", s > 0 ? [0, deckY + 0.12, W / 2 - 0.1] : [L, deckY + 0.12, -W / 2 + 0.1], s > 0 ? [L, deckY + 0.12, W / 2 - 0.1] : [0, deckY + 0.12, -W / 2 + 0.1], s > 0 ? [L, deckY + 1.08, W / 2 - 0.1] : [0, deckY + 1.08, -W / 2 + 0.1], s > 0 ? [0, deckY + 1.08, W / 2 - 0.1] : [L, deckY + 1.08, -W / 2 + 0.1], iron, [[0, 0], [L / 0.62, 0], [L / 0.62, 1], [0, 1]]);
    if (o.lamps !== false) for (let xx = pierW / 2; xx <= L; xx += S + pierW) { const inf = addLamp(B, xx, deckY + 0.12, s * (W / 2 - 0.4), { style: o.lampStyle || "paris", lit: o.lit, double: true }); lampsOut.push(inf.lamp); }
  }
  return { L, W, deckY, lamps: lampsOut };
}

// Timber trestle bridge (Petrovsky bridge over the Malaya Nevka)
export function addWoodenBridge(B, o = {}) {
  const L = o.length ?? 120, W = o.width ?? 8, deckY = o.deckY ?? 4, bed = o.waterY ?? -2.5, bay = o.bay ?? 6;
  const wood = col(o.color ?? 0x4a3a2c);
  for (let x = 0; x <= L; x += bay) {
    for (const z of [-W / 2 + 0.4, -W / 6, W / 6, W / 2 - 0.4]) B.cyl("bark", x, (bed + deckY) / 2 - 0.3, z, 0.18, 0.16, deckY - bed, 7, shade(wood, 0.85));
    B.beam("wood", [x, deckY - 0.5, -W / 2 - 0.3], [x, deckY - 0.5, W / 2 + 0.3], 0.3, wood, 0.3);
    B.beam("wood", [x, bed + 0.8, -W / 2 + 0.4], [x, deckY - 0.6, W / 2 - 0.4], 0.14, wood);
    B.beam("wood", [x, bed + 0.8, W / 2 - 0.4], [x, deckY - 0.6, -W / 2 + 0.4], 0.14, wood);
  }
  B.boxMM("boards", 0, deckY - 0.3, -W / 2, L, deckY, W / 2, shade(0x5a4a3a, 1), 0);
  for (const s of [-1, 1]) {
    B.boxMM("wood", 0, deckY + 1.0, s * W / 2 - 0.08, L, deckY + 1.15, s * W / 2 + 0.08, wood, 0);
    for (let x = 0; x <= L; x += 2) B.box("wood", x, deckY + 0.55, s * W / 2, 0.14, 1.1, 0.14, wood, 0);
    for (let x = 0; x < L; x += 2) B.beam("wood", [x, deckY + 0.1, s * W / 2], [x + 2, deckY + 1.0, s * W / 2], 0.06, wood);
  }
  return { L, W, deckY };
}

// Floating bridge on pontoons (the Galata bridge of 1912 was a floating steel bridge)
export function addPontoonBridge(B, o = {}) {
  const L = o.length ?? 400, W = o.width ?? 25, deckY = o.deckY ?? 3.2;
  const c = col(o.color ?? 0x3a3c3a);
  for (let x = 6; x < L; x += 18) B.boxMM("iron", x - 7, -1.2, -W / 2 + 1, x + 7, deckY - 0.8, W / 2 - 1, shade(c, 0.85), SKIP.ny);
  B.boxMM("iron", 0, deckY - 0.8, -W / 2, L, deckY, W / 2, c, 0);
  B.boxMM("setts", 0, deckY, -W / 2 + 4, L, deckY + 0.05, W / 2 - 4, shade(0x5a5850, 1), 0);
  for (const s of [-1, 1]) {
    B.boxMM("flags", 0, deckY, s > 0 ? W / 2 - 4 : -W / 2, L, deckY + 0.2, s > 0 ? W / 2 : -W / 2 + 4, shade(0x7a766c, 1), 0);
    B.boxMM("iron", 0, deckY + 1.1, s * W / 2 - 0.05, L, deckY + 1.2, s * W / 2 + 0.05, c, 0);
    for (let x = 0; x < L; x += 3) B.box("iron", x, deckY + 0.65, s * W / 2, 0.06, 0.9, 0.06, c, 0);
    for (let x = 20; x < L; x += 40) addLamp(B, x, deckY + 0.2, s * (W / 2 - 0.5), { style: "plain", lit: o.lit });
  }
  // kiosks and toll booths along the deck
  for (const x of [8, L - 8]) for (const s of [-1, 1]) { B.boxMM("boards", x - 2, deckY, s * (W / 2 - 3.5) - 1.5, x + 2, deckY + 3, s * (W / 2 - 3.5) + 1.5, shade(0x5a4a3a, 1), SKIP.ny); B.lathe("zinc", [[2.6, 0], [1.2, 1.2], [0.05, 1.8]], 4, x, deckY + 3, s * (W / 2 - 3.5), col(0x4a5048)); }
  return { L, W, deckY };
}

export function addBridge(B, o = {}) {
  const k = o.kind || "stone";
  if (k === "latin" || k === "stone") return addStoneBridge(B, o);
  if (k === "truss") return addTrussBridge(B, o);
  if (k === "ironarch") return addIronArchBridge(B, o);
  if (k === "wooden") return addWoodenBridge(B, o);
  if (k === "pontoon") return addPontoonBridge(B, o);
  return addStoneBridge(B, o);
}

PROPS.bridge = (p) => {
  const B = new Batch();
  const info = addBridge(B, p);
  const g = B.build({ wet: p.wet });
  if (p.centred !== false) g.position.x = -info.L / 2;
  const root = new THREE.Group(); root.add(g);
  return { object: place(root, p), focus: [0, info.deckY ?? 4, 0], info };
};
