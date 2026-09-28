// Architecture kit for interiors: walls with real openings (extruded, so the reveals are geometry),
// windows (casements, louvred and folding shutters, drapes, pelmets, views), doors, skirting, dado,
// rails, cornices, pilasters, columns, floors, ceilings (flat, rose, coffers, beams, vaults) and
// fireplaces. Everything static goes into a Kit (merged per material).
//
// Wall-local frame: origin on the wall's inner face at floor level, at the middle of its length;
// +X along the wall (to your right when you face it from inside), +Y up, +Z into the room.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, cached } from "./figures.js";
import { M, MAT, Kit, texMat, PROPS } from "./props.js";
import { parquetTex, PARQUET_M, marbleTex, cementTileTex, damaskTex, stripeTex, viewTex, paintedCeilingTex } from "./rooms-tex.js";
import { clamp, lerp, DEG, rng } from "./util.js";

export const SIDE_ROT = { back: 0, front: 180, left: 90, right: -90 };
export function wallLen(side, W, D) { return side === "back" || side === "front" ? W : D; }
// wall-local (u along the wall, y, n = distance into the room) -> world [x, y, z]
export function toWorld(side, u, y, n, W, D) {
  switch (side) {
    case "back": return [u, y, -D / 2 + n];
    case "front": return [-u, y, D / 2 - n];
    case "left": return [-W / 2 + n, y, -u];
    default: return [W / 2 - n, y, u];
  }
}
// facing (degrees) of an object standing against the wall and looking into the room
export const faceOf = (side) => SIDE_ROT[side];

// geometry with inward faces (for vaults and domes seen from inside)
export function invertGeo(g) {
  const f = (g.index ? g.toNonIndexed() : g.clone());
  if (!f.attributes.normal) f.computeVertexNormals();
  const P = f.attributes.position, N = f.attributes.normal, U = f.attributes.uv;
  for (let i = 0; i < P.count; i += 3) {
    for (const A of [P, N, U]) {
      if (!A) continue;
      const s = A.itemSize;
      for (let c = 0; c < s; c++) { const a = A.array[(i + 1) * s + c]; A.array[(i + 1) * s + c] = A.array[(i + 2) * s + c]; A.array[(i + 2) * s + c] = a; }
    }
  }
  for (let i = 0; i < N.array.length; i++) N.array[i] = -N.array[i];
  return f;
}

// ---------------------------------------------------------------- materials for a room
export function roomMaterials(st) {
  const wallC = st.wall ?? 0x56685e;
  const fin = st.wallFinish || ({ wallpaper: "wallpaper", panels: "panels", plaster: "plaster", stone: "stone", tiles: "tile", planks: "planks", bricks: "brick" }[st.wallPat] ?? "plaster");
  let wall;
  if (fin === "damask") wall = texMat("damask" + wallC, damaskTex(wallC, st.damaskContrast ?? 0.22), { worldUV: [0.53, 1.06], roughness: 0.85, grime: 0.15 });
  else if (fin === "stripe") wall = texMat("stripe" + wallC, stripeTex(wallC, new THREE.Color(wallC).multiplyScalar(0.8).getHex()), { worldUV: [0.3, 0.3], roughness: 0.85 });
  else {
    const pat = { wallpaper: "wallpaper", plaster: "plaster", whitewash: "plaster", stone: "stone", brick: "bricks", planks: "planks", tile: "tiles", panels: "plaster", boiserie: null, paint: null, steel: null, concrete: "plaster", chalk: "plaster", earth: "plaster" }[fin];
    wall = M("rw" + fin + wallC, { color: wallC, roughness: fin === "steel" ? 0.45 : fin === "tile" ? 0.2 : 0.9, metalness: fin === "steel" ? 0.3 : 0, pattern: pat || undefined, patScale: fin === "stone" ? (st.stoneScale ?? 1.2) : fin === "planks" ? 1.2 : fin === "tile" ? 2 : 1, grime: st.grime ?? (fin === "whitewash" || fin === "plaster" || fin === "chalk" ? 0.4 : 0.2), paint: fin === "whitewash" ? 0.25 : 0.12 });
  }
  const trimC = st.trim ?? st.cornice ?? 0x3a2a1c;
  const gilt = st.gilt ? MAT.gilt() : null;
  const trim = M("rtrim" + trimC, { color: trimC, roughness: 0.45 });
  const dadoC = st.wains ?? null;
  const dado = dadoC != null ? M("rdado" + dadoC + (st.dadoKind || ""), { color: dadoC, roughness: st.dadoKind === "paint" || st.dadoKind === "tile" ? 0.3 : 0.45, pattern: st.dadoKind === "tile" ? "tiles" : st.dadoKind === "planks" ? "planks" : undefined, patScale: st.dadoKind === "tile" ? 3.3 : 2 }) : null;
  const floorC = st.floor ?? 0x74553a;
  const fk = st.floorKind || ({ planks: "boards", tiles: "tiles", stone: "flags" }[st.floorPat] ?? "boards");
  let floor;
  if (fk === "parquet" || fk === "herringbone") floor = texMat("parq" + floorC, parquetTex(floorC, "herringbone"), { worldUV: PARQUET_M, roughness: 0.35 });
  else if (fk === "versailles") floor = texMat("vers" + floorC, parquetTex(floorC, "versailles"), { worldUV: 2.0, roughness: 0.35 });
  else if (fk === "marble") floor = texMat("marb" + (st.floor2 ?? 0) + floorC, marbleTex(floorC, st.floor2 ?? 0x2a2624), { worldUV: 1.2, roughness: 0.15 });
  else if (fk === "cement") floor = texMat("cem" + floorC, cementTileTex(floorC, st.floor2 ?? 0x7a6e5c, 0x2e2e34), { worldUV: 0.5, roughness: 0.4 });
  else floor = M("rf" + fk + floorC, { color: floorC, roughness: fk === "carpet" ? 1 : fk === "deck" ? 0.6 : 0.55, pattern: { boards: "planks", deck: "planks", tiles: "tiles", flags: "stone", earth: "plaster", carpet: undefined, duckboards: "planks", concrete: "plaster" }[fk], patScale: fk === "tiles" ? 1.4 : fk === "flags" ? 0.9 : fk === "deck" ? 1.3 : 1, grime: fk === "earth" ? 0.3 : 0 });
  const ceilC = st.ceiling ?? 0x8a8474;
  const ceil = M("rc" + ceilC + (st.ceilPat || ""), { color: ceilC, roughness: 0.9, pattern: st.ceilPat || "plaster", patScale: 1.3 });
  const frameC = st.frame ?? 0x2a2018;
  const frame = M("rwin" + frameC, { color: frameC, roughness: 0.5, lineW: 0.8 });
  return { wall, fin, trim, gilt, ornament: gilt || trim, dado, floor, floorKind: fk, ceil, frame };
}

// ---------------------------------------------------------------- walls
// Openings on a wall: { x (centre along the wall), w, y (bottom), h, kind: "window" | "door" | "arch" | "niche", arched }
function wallShape(len, H, T, openings) {
  const x0 = -len / 2 - T, x1 = len / 2 + T;
  const s = new THREE.Shape();
  const floorOps = openings.filter((o) => o.y <= 0.001).sort((a, b) => a.x - b.x);
  s.moveTo(x0, 0);
  for (const o of floorOps) {
    const l = o.x - o.w / 2, r = o.x + o.w / 2, top = o.h;
    s.lineTo(l, 0);
    if (o.arched) { const rr = o.w / 2; s.lineTo(l, top - rr); s.absarc(o.x, top - rr, rr, Math.PI, 0, true); }
    else { s.lineTo(l, top); s.lineTo(r, top); }
    s.lineTo(r, 0);
  }
  s.lineTo(x1, 0); s.lineTo(x1, H); s.lineTo(x0, H); s.lineTo(x0, 0);
  for (const o of openings) {
    if (o.y <= 0.001) continue;
    const l = o.x - o.w / 2, r = o.x + o.w / 2, b = o.y, t = o.y + o.h;
    const h = new THREE.Path();
    if (o.round) { h.absarc(o.x, b + o.h / 2, o.w / 2, 0, Math.PI * 2, false); }
    else {
      h.moveTo(l, b); h.lineTo(r, b);
      if (o.arched) { const rr = o.w / 2; h.lineTo(r, t - rr); h.absarc(o.x, t - rr, rr, 0, Math.PI, false); }
      else h.lineTo(r, t);
      h.lineTo(l, t); h.lineTo(l, b);
    }
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, -T);
  return g;
}
// pieces of a horizontal band [y0, y1] along a wall, broken by openings; under windows the band
// continues up to the sill. Returns [[u0, u1, top], ...]
export function bandPieces(len, y0, y1, openings, ext = 0) {
  const out = [];
  let u = -len / 2 - ext;
  const ops = openings.filter((o) => o.y < y1 && o.y + o.h > y0).sort((a, b) => a.x - b.x);
  for (const o of ops) {
    const l = o.x - o.w / 2 - (o.casing ?? 0), r = o.x + o.w / 2 + (o.casing ?? 0);
    if (l > u + 0.01) out.push([u, l, y1]);
    if (o.y > y0 + 0.05) out.push([l, r, Math.min(y1, o.y - 0.01)]);
    u = Math.max(u, r);
  }
  if (len / 2 + ext > u + 0.01) out.push([u, len / 2 + ext, y1]);
  return out;
}

// Build all four walls (skipping `open` sides) with trims. room: { W, D, H, T, st, s, kit, mats, walls }
export function buildWalls(room) {
  const { W, D, H, T, st, kit, mats } = room;
  for (const side of ["back", "front", "left", "right"]) {
    const wd = room.walls[side];
    if (wd.skip) continue;
    const len = wd.len;
    kit.push(wd.pos, [0, SIDE_ROT[side], 0]);
    kit.add(wallShape(len, H + 0.25, T, wd.openings), mats.wall, [0, 0, 0]);
    trimWall(room, side, len, wd.openings);
    kit.pop();
  }
}

function trimWall(room, side, len, openings) {
  const { st, kit, mats, H } = room;
  const ext = 0; // bands run corner to corner
  const trim = mats.trim, orn = mats.ornament;
  // skirting
  const sk = st.skirting ?? 0.22;
  if (sk > 0) for (const [u0, u1, top] of bandPieces(len, 0, sk, openings.filter((o) => o.y < 0.01), ext)) {
    kit.box(u1 - u0, sk, 0.025, st.skirtingC != null ? M("rsk" + st.skirtingC, { color: st.skirtingC, roughness: 0.4 }) : (mats.dado || trim), [(u0 + u1) / 2, sk / 2, 0.0125]);
    kit.box(u1 - u0, 0.025, 0.035, st.skirtingC != null ? M("rsk" + st.skirtingC, { color: st.skirtingC, roughness: 0.4 }) : (mats.dado || trim), [(u0 + u1) / 2, sk - 0.012, 0.018]);
  }
  // dado / wainscot
  const dh = st.wainsH ?? (mats.dado ? 1.0 : 0);
  if (mats.dado && dh > 0) {
    for (const [u0, u1, top] of bandPieces(len, sk, dh, openings, ext)) {
      const w = u1 - u0, h = top - sk;
      if (w < 0.05 || h < 0.05) continue;
      kit.box(w, h, 0.012, mats.dado, [(u0 + u1) / 2, sk + h / 2, 0.006]);
      if (st.dadoKind !== "paint" && st.dadoKind !== "tile" && st.dadoKind !== "planks" && h > 0.3) {
        // raised and fielded panels
        const n = Math.max(1, Math.round(w / 0.75));
        const pw = w / n;
        for (let i = 0; i < n; i++) {
          const cx = u0 + (i + 0.5) * pw, cy = sk + h / 2;
          kit.frame(pw - 0.12, h - 0.14, 0.035, 0.02, mats.dado, [cx, cy, 0.018]);
          kit.box(pw - 0.24, h - 0.26, 0.012, mats.dado, [cx, cy, 0.018]);
        }
      }
      // dado rail
      if (top >= dh - 0.02) kit.box(w, 0.05, 0.04, orn === mats.gilt ? trim : (st.railC != null ? M("rrail" + st.railC, { color: st.railC, roughness: 0.4 }) : trim), [(u0 + u1) / 2, dh, 0.02]);
    }
  }
  // full-height panelling (boiserie) above the dado
  if (mats.fin === "boiserie" || mats.fin === "panels") {
    const y0 = (mats.dado ? dh : sk) + 0.12, y1 = (st.picture ?? H - (st.corniceH ?? 0.45)) - 0.15;
    for (const [u0, u1, top] of bandPieces(len, y0, y1, openings, ext)) {
      const w = u1 - u0; if (w < 0.4 || top < y1 - 0.01) continue;
      const n = Math.max(1, Math.round(w / (st.panelW ?? 1.1)));
      const pw = w / n;
      for (let i = 0; i < n; i++) {
        const cx = u0 + (i + 0.5) * pw;
        kit.frame(pw - 0.18, y1 - y0, 0.04, 0.025, orn, [cx, (y0 + y1) / 2, 0.012]);
        if (st.gilt && pw > 0.7) kit.frame(pw - 0.34, y1 - y0 - 0.2, 0.018, 0.02, orn, [cx, (y0 + y1) / 2, 0.012]);
      }
    }
  }
  // picture rail
  if (st.picture) for (const [u0, u1] of bandPieces(len, st.picture - 0.03, st.picture + 0.03, openings, ext)) kit.box(u1 - u0, 0.045, 0.03, trim, [(u0 + u1) / 2, st.picture, 0.015]);
  // frieze and cornice (stepped crown)
  if (st.cornice != null && st.cornice !== false) {
    const ch = st.corniceH ?? 0.45;
    const cm = st.gilt ? orn : M("rcorn" + st.cornice, { color: st.cornice, roughness: 0.6 });
    for (const [u0, u1, top] of bandPieces(len, H - ch, H, openings, ext + 0.4)) {
      if (top < H - 0.01) continue;
      const w = u1 - u0, cx = (u0 + u1) / 2;
      kit.box(w, ch * 0.45, 0.02, cm, [cx, H - ch + ch * 0.225, 0.01]);          // frieze
      kit.box(w, ch * 0.1, 0.06, cm, [cx, H - ch * 0.5, 0.03]);                  // bed moulding
      kit.box(w, ch * 0.16, 0.11, cm, [cx, H - ch * 0.37, 0.055]);
      kit.box(w, ch * 0.18, 0.17, cm, [cx, H - ch * 0.2, 0.085]);                // corona
      kit.box(w, ch * 0.12, 0.24, cm, [cx, H - ch * 0.06, 0.12]);
      if (st.dentils !== false && ch >= 0.35) for (let u = u0 + 0.05; u < u1 - 0.03; u += 0.09) kit.box(0.045, ch * 0.08, 0.04, cm, [u, H - ch * 0.51, 0.08]);
    }
  }
  // pilasters between openings
  if (st.pilasters) {
    const pc = st.pilasterC != null ? M("rpil" + st.pilasterC, { color: st.pilasterC, roughness: 0.25, hatch: 0.6 }) : trim;
    const ch = st.corniceH ?? 0.45;
    const xs = [];
    const ops = openings.filter((o) => o.kind !== "niche").sort((a, b) => a.x - b.x);
    if (ops.length) {
      for (let i = 0; i <= ops.length; i++) {
        const l = i === 0 ? -len / 2 : ops[i - 1].x + ops[i - 1].w / 2 + 0.12, r = i === ops.length ? len / 2 : ops[i].x - ops[i].w / 2 - 0.12;
        if (r - l > 0.7) xs.push(i === 0 ? r - 0.4 : i === ops.length ? l + 0.4 : (l + r) / 2);
      }
    } else for (let i = 0; i < Math.round(len / 3); i++) xs.push(-len / 2 + (i + 0.5) * (len / Math.round(len / 3)));
    const pw = st.pilasterW ?? 0.55, top = H - ch;
    for (const x of xs) {
      kit.box(pw, top - 0.3, 0.1, pc, [x, 0.3 + (top - 0.3) / 2, 0.05]);
      kit.box(pw + 0.12, 0.3, 0.16, trim, [x, 0.15, 0.08]);
      kit.box(pw + 0.1, 0.35, 0.16, orn, [x, top - 0.18, 0.08]);
      kit.box(pw + 0.16, 0.06, 0.2, orn, [x, top - 0.02, 0.1]);
      if (st.gilt) for (let j = 0; j < 3; j++) kit.add(cached("volute", () => new THREE.TorusGeometry(0.06, 0.02, 6, 12)), orn, [x + (j - 1) * pw * 0.35, top - 0.2, 0.17]);
    }
  }
}

// ---------------------------------------------------------------- windows
// o: opening; opts from the style's windows spec: { reveal, shutters: "folding" | "closed" | null,
//   louvres (0 open .. 1 closed), slats (degrees), curtains (colour), curtainsDrawn (0 open .. 1 closed),
//   pelmet, bars (glazing bars across), arched, grille, frost }
export function buildWindow(room, side, o, win) {
  const { kit, mats, st, T } = room;
  const frame = mats.frame;
  const l = o.x - o.w / 2, r = o.x + o.w / 2, b = o.y, t = o.y + o.h;
  const setback = Math.min(T - 0.06, win.setback ?? Math.max(0.12, T * 0.55));
  const z = -setback;
  const rr = o.arched ? o.w / 2 : 0;
  const tRect = t - rr;
  // casement frame
  const fb = 0.07, fd = 0.08;
  kit.box(o.w, fb, fd, frame, [o.x, b + fb / 2, z]);
  if (!o.arched) kit.box(o.w, fb, fd, frame, [o.x, t - fb / 2, z]);
  kit.box(fb, tRect - b, fd, frame, [l + fb / 2, (b + tRect) / 2, z]);
  kit.box(fb, tRect - b, fd, frame, [r - fb / 2, (b + tRect) / 2, z]);
  if (o.arched) {
    kit.add(cached("warch" + o.w, () => new THREE.TorusGeometry(o.w / 2 - fb / 2, fb / 2, 6, 20, Math.PI)), frame, [o.x, tRect, z]);
    for (let i = 1; i < 4; i++) { const a = (i / 4) * Math.PI; kit.box(0.025, rr - 0.05, 0.03, frame, [o.x + Math.cos(a) * rr / 2, tRect + Math.sin(a) * rr / 2, z], [0, 0, a / DEG - 90]); }
    kit.box(o.w, 0.05, fd, frame, [o.x, tRect, z]);
  }
  const bars = win.bars ?? true;
  if (o.w > 0.7) kit.box(0.055, tRect - b, fd, frame, [o.x, (b + tRect) / 2, z]);
  const transom = o.arched ? tRect : (o.h > 1.9 ? b + (o.h) * 0.74 : null);
  if (transom && !o.arched) kit.box(o.w, 0.06, fd, frame, [o.x, transom, z]);
  if (bars) {
    const top = transom ?? tRect;
    const nb = Math.max(1, Math.round((top - b) / 0.55));
    for (let i = 1; i < nb; i++) kit.box(o.w - 0.1, 0.028, 0.035, frame, [o.x, b + (i * (top - b)) / nb, z]);
    if (o.w > 1.2) for (const sx of [-1, 1]) kit.box(0.028, top - b, 0.035, frame, [o.x + sx * o.w / 4, (b + top) / 2, z]);
  }
  if (win.grille) for (let x = l + 0.12; x < r - 0.05; x += 0.13) kit.add(cached("gr" + o.h, () => new THREE.CylinderGeometry(0.012, 0.012, o.h, 6)), MAT.iron(), [x, b + o.h / 2, -T + 0.05]);
  // inner window board (sill) and apron
  const sillD = setback + 0.06;
  if (b > 0.05) {
    kit.box(o.w + 0.12, 0.04, sillD, win.sillC != null ? M("rsill" + win.sillC, { color: win.sillC, roughness: 0.3 }) : mats.trim, [o.x, b - 0.02, -setback + sillD / 2]);
    if (st.apron !== false && b > 0.4) kit.box(o.w, Math.min(0.3, b - 0.3), 0.02, mats.trim, [o.x, b - 0.04 - Math.min(0.3, b - 0.3) / 2, 0.01]);
  }
  // architrave on the inner face
  if (win.casing !== false) {
    const cw = win.casingW ?? 0.13, cm = st.gilt ? mats.ornament : mats.trim;
    kit.box(cw, tRect - b + (o.arched ? 0 : cw), 0.035, cm, [l - cw / 2, (b + tRect + (o.arched ? 0 : cw)) / 2, 0.0175]);
    kit.box(cw, tRect - b + (o.arched ? 0 : cw), 0.035, cm, [r + cw / 2, (b + tRect + (o.arched ? 0 : cw)) / 2, 0.0175]);
    if (o.arched) kit.add(cached("warch2" + o.w + cw, () => new THREE.TorusGeometry(o.w / 2 + cw / 2, cw / 2, 4, 20, Math.PI)), cm, [o.x, tRect, 0.0175], [0, 0, 0], [1, 1, 0.3]);
    else {
      kit.box(o.w + 2 * cw, cw, 0.035, cm, [o.x, t + cw / 2, 0.0175]);
      if (win.hood !== false && st.cornice) { kit.box(o.w + 2 * cw + 0.16, 0.06, 0.12, cm, [o.x, t + cw + 0.03, 0.06]); kit.box(o.w + 2 * cw + 0.08, 0.16, 0.04, cm, [o.x, t + cw + 0.14, 0.02]); kit.box(o.w + 2 * cw + 0.24, 0.05, 0.14, cm, [o.x, t + cw + 0.245, 0.07]); }
    }
  }
  // interior folding shutters in the reveal (open) or across the opening (closed)
  if (win.shutters === "folding" || win.shutters === "closed") {
    const sw = o.w / 4, sd = 0.03, sh = tRect - b - 0.02;
    const sm = win.shutterC != null ? M("rshut" + win.shutterC, { color: win.shutterC, roughness: 0.5 }) : mats.trim;
    if (win.shutters === "closed") {
      const gap = win.gap ?? 0.02;
      for (let i = 0; i < 4; i++) {
        const cx = l + sw * (i + 0.5) + (i >= 2 ? gap / 2 : -gap / 2);
        kit.box(sw - 0.006, sh, sd, sm, [cx, b + sh / 2 + 0.01, -0.03]);
        kit.frame(sw - 0.08, sh * 0.42, 0.025, 0.012, sm, [cx, b + sh * 0.3, -0.012]);
        kit.frame(sw - 0.08, sh * 0.42, 0.025, 0.012, sm, [cx, b + sh * 0.74, -0.012]);
      }
    } else if (setback > 0.1) {
      for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) {
        const x = (sx < 0 ? l : r) - sx * (0.018 + i * 0.034);
        kit.box(sd, sh, Math.min(sw, setback - 0.02), sm, [x, b + sh / 2 + 0.01, -Math.min(sw, setback - 0.02) / 2 - 0.005]);
      }
    }
  }
  // exterior louvred shutters (persiennes): two leaves hinged on the outer face
  if (win.louvres != null && win.louvres !== false) {
    const closed = clamp(win.louvres === true ? 0.8 : win.louvres);
    const lw = o.w / 2, lh = tRect - b;
    const lm = win.louvreC != null ? M("rlouv" + win.louvreC, { color: win.louvreC, roughness: 0.6, lineW: 0.6 }) : M("rlouv", { color: 0x3a4a3a, roughness: 0.6, lineW: 0.6 });
    const slat = win.slats ?? 38;
    for (const sx of [-1, 1]) {
      // hinge at the outer edge; angle 0 = closed across the opening, 180 = folded back against the facade
      const ang = (1 - closed) * 175 * (win.leafBias ? (sx < 0 ? win.leafBias : 1) : 1);
      kit.push([sx < 0 ? l : r, b, -T - 0.02], [0, sx < 0 ? ang : -ang, 0]);
      const cx = sx < 0 ? lw / 2 : -lw / 2;
      kit.box(0.05, lh, 0.035, lm, [cx - lw / 2 + 0.025, lh / 2, 0]);
      kit.box(0.05, lh, 0.035, lm, [cx + lw / 2 - 0.025, lh / 2, 0]);
      kit.box(lw, 0.06, 0.035, lm, [cx, 0.03, 0]); kit.box(lw, 0.06, 0.035, lm, [cx, lh - 0.03, 0]);
      kit.box(lw, 0.05, 0.035, lm, [cx, lh * 0.45, 0]);
      for (let y = 0.08; y < lh - 0.08; y += 0.065) if (Math.abs(y - lh * 0.45) > 0.05) kit.box(lw - 0.1, 0.055, 0.006, lm, [cx, y, 0], [slat, 0, 0]);
      kit.pop();
    }
  }
  // drapes and pelmet
  if (win.curtains != null && win.curtains !== false) {
    const cc = win.curtains === true ? 0x4a1216 : win.curtains;
    const cm = M("rcurt" + cc, { color: cc, roughness: 0.95, side: THREE.DoubleSide, lineW: 0.8 });
    const top = Math.min(room.H - (st.corniceH ?? 0.3) - 0.05, t + 0.45);
    const drawn = clamp(win.curtainsDrawn ?? 0);
    const cw = lerp(0.55, o.w / 2 + 0.2, drawn);
    for (const sx of [-1, 1]) {
      const cx = sx < 0 ? l - 0.2 + cw / 2 : r + 0.2 - cw / 2;
      kit.add(drapeGeo(cw, top, drawn < 0.5 ? (win.tieback ?? 1.0) : 0, sx), cm, [cx, 0, 0.14]);
    }
    kit.add(cached("rod" + o.w, () => new THREE.CylinderGeometry(0.018, 0.018, o.w + 0.9, 8)), MAT.brass(), [o.x, top + 0.03, 0.16], [0, 0, 90]);
    if (win.pelmet !== false) {
      const pm = st.gilt ? mats.ornament : cm;
      kit.box(o.w + 0.9, 0.34, 0.03, pm, [o.x, top - 0.1, 0.3]);
      for (let i = 0; i < 5; i++) kit.add(cached("swag" + ((o.w + 0.9) / 5).toFixed(2), () => new THREE.TorusGeometry((o.w + 0.9) / 10, 0.035, 6, 12, Math.PI)), cm, [o.x - (o.w + 0.9) / 2 + ((i + 0.5) * (o.w + 0.9)) / 5, top - 0.26, 0.31], [0, 0, 180], [1, 0.55, 1]);
      if (st.gilt) kit.box(o.w + 0.95, 0.05, 0.05, mats.ornament, [o.x, top + 0.08, 0.31]);
    }
  }
}
// a drape with folds hanging from y = top to the floor, optionally gathered at a tie-back height
function drapeGeo(w, top, tie, side) {
  return cached(`drape${w.toFixed(2)}|${top.toFixed(2)}|${tie}|${side}`, () => {
    const folds = Math.max(3, Math.round(w * 8));
    const nx = folds * 6, ny = 16;
    const pos = [], idx = [];
    for (let j = 0; j <= ny; j++) {
      const v = j / ny, y = top * (1 - v);
      // width profile: gathered toward the window edge at the tie-back
      let k = 1;
      if (tie > 0) { const d = Math.abs(y - tie); k = 0.42 + 0.58 * clamp(d / (y > tie ? top - tie : tie) * 1.1); }
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const x0 = (u - 0.5) * w;
        const anchor = side < 0 ? -w / 2 : w / 2; // the outer edge stays put
        const x = anchor + (x0 - anchor) * k;
        const z = Math.sin(u * folds * Math.PI * 2) * 0.05 * (1.4 - k * 0.6) + 0.02;
        pos.push(x, y, z);
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

// the view outside a wall's windows: one painted plane a few metres beyond the wall
export function buildView(room, side, len) {
  const { H, T, st, s } = room;
  const view = s.view ?? st.view ?? "city";
  if (view === "none") return null;
  const time = room.time;
  const tex = viewTex(view, time === "night" ? "night" : time === "dusk" ? "dusk" : time === "dawn" ? "dawn" : "day", s.viewSeed ?? 1, room.weather);
  const bright = time === "night" ? 1.1 : time === "dusk" || time === "dawn" ? 1.6 : (room.weather === "overcast" || room.weather === "rain" || room.weather === "fog" ? 2.0 : 2.6);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1, 1, 1).multiplyScalar(bright * (s.viewGain ?? 1)), toneMapped: false, fog: false });
  const dist = s.viewDist ?? 6;
  const w = len + dist * 2.2, h = H + dist * 1.6;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(0, H * 0.45, -T - dist);
  m.layers.set(1);
  m.castShadow = m.receiveShadow = false;
  return m;
}

// ---------------------------------------------------------------- doors
// door: { x, w, h, double, open (0..1), kind: "panel" | "plank" | "glazed" | "baize", beyond: "dark" | "lit" | "hall" }
export function buildDoor(room, side, o, door, yOff = 0) {
  const { kit, mats, st, T } = room;
  if (o.y > 0.001) { kit.push([0, o.y, 0]); buildDoor(room, side, { ...o, y: 0 }, door, o.y); kit.pop(); return; }
  const l = o.x - o.w / 2, r = o.x + o.w / 2, t = o.h;
  const cm = st.gilt ? mats.ornament : mats.trim;
  const doorC = door.color ?? st.doorC ?? null;
  const dm = doorC != null ? M("rdoor" + doorC, { color: doorC, roughness: 0.4 }) : (st.doorWood === false ? mats.trim : MAT.walnut());
  const cw = 0.15;
  // architrave with plinth blocks, frieze and cornice (grander rooms get a pediment panel)
  kit.box(cw, t + cw, 0.04, cm, [l - cw / 2, (t + cw) / 2, 0.02]);
  kit.box(cw, t + cw, 0.04, cm, [r + cw / 2, (t + cw) / 2, 0.02]);
  if (!o.arched) kit.box(o.w + 2 * cw, cw, 0.04, cm, [o.x, t + cw / 2, 0.02]);
  else kit.add(cached("darch" + o.w, () => new THREE.TorusGeometry(o.w / 2 + cw / 2, cw / 2, 4, 20, Math.PI)), cm, [o.x, t - o.w / 2, 0.02], [0, 0, 0], [1, 1, 0.4]);
  for (const x of [l - cw / 2, r + cw / 2]) kit.box(cw + 0.03, 0.26, 0.055, mats.trim, [x, 0.13, 0.028]);
  if (!o.arched && door.overdoor !== false && st.cornice) {
    kit.box(o.w + 2 * cw + 0.1, 0.24, 0.03, cm, [o.x, t + cw + 0.12, 0.015]);
    kit.box(o.w + 2 * cw + 0.26, 0.07, 0.16, cm, [o.x, t + cw + 0.27, 0.08]);
    if (st.gilt || door.pediment) {
      kit.add(cached("pedi" + o.w, () => { const s = new THREE.Shape(); const hw = o.w / 2 + cw + 0.13; s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(0, 0.38); s.lineTo(-hw, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }); }), cm, [o.x, t + cw + 0.3, 0.02]);
    }
  }
  // leaves (hinged on the jambs, swinging into the room)
  const open = clamp(door.open ?? 0);
  const leaves = door.double ? 2 : 1;
  const lw = o.w / leaves, lh = o.arched ? t - o.w / 2 : t - 0.005;
  for (let i = 0; i < leaves; i++) {
    const hingeX = door.double ? (i === 0 ? l : r) : (door.hinge === "right" ? r : l);
    const s = hingeX === l ? 1 : -1;
    kit.push([hingeX, 0, -0.05], [0, -s * open * 100, 0]);
    const cx = s * lw / 2;
    const kind = door.kind || "panel";
    kit.box(lw - 0.01, lh, 0.045, dm, [cx, lh / 2, 0]);
    if (kind === "panel" || kind === "glazed") {
      const rows = kind === "glazed" ? [[0.15, 0.95], [1.05, lh - 0.12]] : [[0.18, lh * 0.36], [lh * 0.42, lh * 0.72], [lh * 0.77, lh - 0.12]];
      for (const [y0, y1] of rows) {
        const ph = y1 - y0, pw = lw - 0.2;
        if (kind === "glazed" && y0 > 1) {
          kit.box(pw, ph, 0.05, M("doorglass", { color: 0x1a2024, roughness: 0.08, metalness: 0.3 }), [cx, y0 + ph / 2, 0]);
          for (let k = 1; k < 4; k++) kit.box(pw, 0.02, 0.055, dm, [cx, y0 + (k * ph) / 4, 0]);
          kit.box(0.02, ph, 0.055, dm, [cx, y0 + ph / 2, 0]);
        } else {
          kit.frame(pw, ph, 0.035, 0.02, st.gilt ? mats.ornament : dm, [cx, y0 + ph / 2, 0.028]);
          kit.box(pw - 0.1, ph - 0.1, 0.012, dm, [cx, y0 + ph / 2, 0.028]);
        }
      }
    } else if (kind === "plank") {
      for (let x = -lw / 2 + 0.07; x < lw / 2; x += 0.14) kit.box(0.005, lh, 0.05, M("rplankgap", { color: 0x120c08 }), [cx + x, lh / 2, 0]);
      for (const y of [0.3, lh - 0.3]) kit.box(lw - 0.06, 0.12, 0.03, dm, [cx, y, 0.035]);
      for (const y of [0.3, lh - 0.3]) kit.box(0.35, 0.04, 0.01, MAT.iron(), [s * 0.18, y, 0.055]);
    } else if (kind === "baize") {
      kit.box(lw - 0.06, lh - 0.06, 0.012, MAT.baize(0x1e3a24), [cx, lh / 2, 0.028]);
      for (let x = -lw / 2 + 0.06; x < lw / 2 - 0.05; x += 0.08) for (let y = 0.1; y < lh; y += 0.25) kit.add(cached("nail", () => new THREE.SphereGeometry(0.008, 5, 4)), MAT.brass(), [cx + x, y, 0.035]);
    }
    // handle
    const hx = cx + s * (lw / 2 - 0.08);
    kit.box(0.03, 0.2, 0.012, MAT.brass(), [hx, 1.05, 0.03]);
    kit.box(0.12, 0.02, 0.02, MAT.brass(), [hx - s * 0.04, 1.06, 0.05]);
    kit.pop();
  }
  // what lies beyond: a short passage box with dim light, or darkness
  const beyond = door.beyond ?? (open > 0.02 ? "dark" : null);
  if (beyond) {
    const bd = 3.5, bm = M("rbeyond" + (st.wall ?? 0), { color: new THREE.Color(st.wall ?? 0x444444).multiplyScalar(0.8).getHex(), roughness: 0.9, pattern: "plaster" });
    kit.box(o.w + 1.6, 0.05, bd, room.mats.floor, [o.x, -0.025, -T - bd / 2]);
    kit.box(0.1, t + 0.8, bd, bm, [l - 0.8, (t + 0.8) / 2, -T - bd / 2]);
    kit.box(0.1, t + 0.8, bd, bm, [r + 0.8, (t + 0.8) / 2, -T - bd / 2]);
    kit.box(o.w + 1.6, 0.1, bd, bm, [o.x, t + 0.8, -T - bd / 2]);
    kit.box(o.w + 1.6, t + 0.8, 0.1, bm, [o.x, (t + 0.8) / 2, -T - bd]);
    if (beyond === "lit" || beyond === "hall") {
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(o.w * 0.9, t * 0.9), glowMaterial(room.night ? 0xffb870 : 0xe8e0d0, room.night ? 1.6 : 1.4));
      gp.position.set(o.x + 0.3, t * 0.5 + yOff, -T - bd + 0.06); gp.layers.set(1); gp.castShadow = false;
      room.local.push({ side, obj: gp });
      room.lightsWanted.push({ kind: "doorway", side, u: o.x, y: t * 0.6 + yOff, n: -T - 1.5, color: room.night ? 0xffa860 : 0xd8d8d0, power: room.night ? 2.5 : 2 });
    }
  }
}

// ---------------------------------------------------------------- floors and ceilings
export function buildFloor(room) {
  const { W, D, kit, mats } = room;
  kit.add(cached("floor" + W + "|" + D, () => { const g = new THREE.PlaneGeometry(W + 0.6, D + 0.6); g.rotateX(-Math.PI / 2); return g; }), mats.floor, [0, 0, 0], null, null, { cast: false });
}
export function buildCeiling(room) {
  const { W, D, H, T, st, kit, mats } = room;
  const kind = st.ceilKind || "flat";
  if (kind === "none") return;
  if (st.skylight || room.s.skylight) {
    // a slab with a central opening for a glass skylight (the special adds the glazing)
    const sw = W * 0.55, sd = D * 0.55, TW = W + 2 * T + 0.4, TD = D + 2 * T + 0.4;
    kit.box(TW, 0.3, (TD - sd) / 2, mats.ceil, [0, H + 0.15, -(sd + (TD - sd) / 2) / 2]);
    kit.box(TW, 0.3, (TD - sd) / 2, mats.ceil, [0, H + 0.15, (sd + (TD - sd) / 2) / 2]);
    kit.box((TW - sw) / 2, 0.3, sd, mats.ceil, [-(sw + (TW - sw) / 2) / 2, H + 0.15, 0]);
    kit.box((TW - sw) / 2, 0.3, sd, mats.ceil, [(sw + (TW - sw) / 2) / 2, H + 0.15, 0]);
  } else if (kind !== "vault" && kind !== "dome") kit.box(W + 2 * T + 0.4, 0.3, D + 2 * T + 0.4, mats.ceil, [0, H + 0.15, 0]);
  const orn = st.gilt ? mats.ornament : M("rceilorn" + (st.cornice ?? st.ceiling ?? 0), { color: st.cornice ?? st.ceiling ?? 0x8a8474, roughness: 0.7 });
  if (kind === "flat" || kind === "rose" || kind === "coffered") {
    if (st.rose !== false && (kind === "rose" || st.rose)) {
      const n = st.chandeliers || 1;
      for (let i = 0; i < n; i++) {
        const z = n === 1 ? 0 : -D / 2 + ((i + 0.5) * D) / n;
        kit.add(cached("rose", () => lathe([[0.0, 0.0], [0.34, 0.0], [0.36, -0.03], [0.28, -0.05], [0.22, -0.08], [0.12, -0.1], [0.06, -0.16], [0.0, -0.17]], 24)), orn, [0, H, z]);
        kit.add(cached("roseRing", () => new THREE.TorusGeometry(0.62, 0.03, 5, 36)), orn, [0, H - 0.01, z], [90, 0, 0]);
      }
    }
    if (kind === "coffered") {
      const nx = Math.max(2, Math.round(W / (st.coffer ?? 1.8))), nz = Math.max(2, Math.round(D / (st.coffer ?? 1.8)));
      const bd = st.cofferDepth ?? 0.22;
      const sky = st.skylight || room.s.skylight;
      for (let i = 1; i < nx; i++) { const x = -W / 2 + (i * W) / nx; if (sky && Math.abs(x) < W * 0.28) { kit.box(0.22, bd, D * 0.22, orn, [x, H - bd / 2, -D * 0.39]); kit.box(0.22, bd, D * 0.22, orn, [x, H - bd / 2, D * 0.39]); } else kit.box(0.22, bd, D, orn, [x, H - bd / 2, 0]); }
      for (let j = 1; j < nz; j++) { const z = -D / 2 + (j * D) / nz; if (sky && Math.abs(z) < D * 0.28) { kit.box(W * 0.22, bd, 0.22, orn, [-W * 0.39, H - bd / 2, z]); kit.box(W * 0.22, bd, 0.22, orn, [W * 0.39, H - bd / 2, z]); } else kit.box(W, bd, 0.22, orn, [0, H - bd / 2, z]); }
      if (st.gilt) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) kit.frame(W / nx - 0.4, D / nz - 0.4, 0.04, 0.03, mats.ornament, [-W / 2 + (i + 0.5) * W / nx, H - 0.02, -D / 2 + (j + 0.5) * D / nz], [90, 0, 0]);
    }
  } else if (kind === "beams") {
    const wood = M("rbeam" + (st.beamC ?? 0x3a2a1c), { color: st.beamC ?? 0x3a2a1c, roughness: 0.8, pattern: "planks", patScale: 2.5 });
    const along = W < D ? "x" : "z";
    const span = along === "x" ? D : W, len = along === "x" ? W : D;
    const sp = st.beamSpacing ?? 0.6;
    for (let a = -span / 2 + sp / 2; a < span / 2; a += sp) {
      if (along === "x") kit.box(len + 0.4, 0.2, 0.13, wood, [0, H - 0.1, a]);
      else kit.box(0.13, 0.2, len + 0.4, wood, [a, H - 0.1, 0]);
    }
    // main beam across the joists
    if (along === "x") kit.box(0.3, 0.32, D + 0.4, wood, [0, H - 0.36, 0]); else kit.box(W + 0.4, 0.32, 0.3, wood, [0, H - 0.36, 0]);
  } else if (kind === "vault") {
    // barrel vault along the room's long axis, springing from the cornice
    const along = D >= W ? "z" : "x";
    const span = along === "z" ? W : D, len = (along === "z" ? D : W) + 0.6;
    const rise = st.vaultRise ?? span / 2;
    const g = cached(`vault${span}|${len}|${rise}`, () => { const c = new THREE.CylinderGeometry(span / 2, span / 2, len, 40, 1, true, -Math.PI / 2, Math.PI); c.scale(1, 1, rise / (span / 2)); return invertGeo(c); });
    kit.add(g, mats.ceil, [0, H, 0], along === "z" ? [90, 0, 0] : [90, 0, 90]);
    kit.box(W + 2 * T + 0.4, 0.3, D + 2 * T + 0.4, mats.ceil, [0, H + rise + 0.3, 0]);
    // end walls above the springing (lunettes)
    for (const s2 of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(-span / 2, 0); sh.absarc(0, 0, span / 2, Math.PI, 0, true); sh.lineTo(-span / 2, 0);
      const lg = new THREE.ShapeGeometry(sh, 20); lg.scale(1, rise / (span / 2), 1);
      if (along === "z") kit.add(lg, mats.wall, [0, H, s2 * (D / 2)], [0, s2 > 0 ? 180 : 0, 0]);
      else kit.add(lg, mats.wall, [s2 * (W / 2), H, 0], [0, s2 > 0 ? -90 : 90, 0]);
    }
    if (st.ribs !== false) {
      const n = Math.max(2, Math.round(len / (st.ribSpacing ?? 3)));
      for (let i = 0; i <= n; i++) {
        const a = -len / 2 + 0.3 + (i * (len - 0.6)) / n;
        kit.add(cached(`rib${span}|${rise}`, () => { const t = new THREE.TorusGeometry(span / 2 - 0.06, 0.1, 5, 30, Math.PI); t.scale(1, rise / (span / 2), 1); return t; }), orn, along === "z" ? [0, H, a] : [a, H, 0], along === "z" ? [0, 0, 0] : [0, 90, 0]);
      }
    }
    if (st.paintedVault) {
      const pm = texMat("pceil", paintedCeilingTex(2), { roughness: 0.8, hatch: 0.5 });
      const n = Math.max(2, Math.round(len / 4));
      for (let i = 0; i < n; i++) {
        const a = -len / 2 + (i + 0.5) * (len / n);
        for (const ang of [-38, 0, 38]) {
          const th = ang * DEG, R = span / 2 - 0.08;
          const px = Math.sin(th) * R, py = Math.cos(th) * R * (rise / (span / 2));
          kit.push(along === "z" ? [px, H + py, a] : [a, H + py, px], along === "z" ? [0, 0, -ang] : [0, 90, -ang]);
          kit.add(cached("pcpanel" + (len / n).toFixed(2), () => { const g = new THREE.PlaneGeometry(Math.min(3.2, (len / n) * 0.8), 1.6); g.rotateX(Math.PI / 2); return g; }), pm, [0, -0.01, 0], [0, 90, 0]);
          kit.frame(1.7, Math.min(3.3, (len / n) * 0.82), 0.08, 0.05, mats.ornament, [0, -0.02, 0], [90, 0, 90]);
          kit.pop();
        }
      }
    }
  }
}

// ---------------------------------------------------------------- fireplace
// on a wall at u. f: { kind: "marble" | "stone" | "wood" | "hearth" (farmhouse) | "iron", lit, mirror, garniture, breast, color }
export function buildFireplace(room, side, u, f) {
  const { kit, st, H, W, D } = room;
  const kind = f.kind || "marble";
  const mc = f.color ?? (kind === "marble" ? 0xd8d0c0 : kind === "stone" ? 0x8a8070 : kind === "hearth" ? 0x7a7060 : 0x4a2e1c);
  const surround = kind === "marble" ? MAT.marble(mc) : kind === "wood" ? MAT.walnut() : M("rfstone" + mc, { color: mc, roughness: 0.85, pattern: "stone", patScale: 2.2 });
  const iron = M("firebox", { color: 0x121110, roughness: 0.6, metalness: 0.3 });
  const big = kind === "hearth";
  const fw = big ? 2.0 : 1.7, fh = big ? 1.6 : 1.18, ow = big ? 1.5 : 0.82, oh = big ? 1.25 : 0.78, dep = big ? 0.7 : 0.26;
  kit.push(toWorld(side, u, 0, 0, W, D), [0, SIDE_ROT[side], 0]);
  if (f.breast ?? (kind !== "iron")) kit.box(fw + 0.3, H, 0.28, room.mats.wall, [0, H / 2, 0.14]);
  const z0 = (f.breast ?? (kind !== "iron")) ? 0.28 : 0;
  // firebox recess (black) and back
  kit.box(ow, oh, 0.05, iron, [0, oh / 2, z0 - 0.3]);
  kit.box(0.05, oh, 0.3, iron, [-ow / 2, oh / 2, z0 - 0.15]); kit.box(0.05, oh, 0.3, iron, [ow / 2, oh / 2, z0 - 0.15]);
  kit.box(ow, 0.05, 0.3, iron, [0, oh, z0 - 0.15]);
  // jambs, frieze, shelf
  const jw = (fw - ow) / 2;
  if (big) {
    for (const sx of [-1, 1]) kit.box(jw, fh, dep, surround, [sx * (ow / 2 + jw / 2), fh / 2, z0 + dep / 2 - 0.3]);
    kit.box(fw + 0.1, 0.35, dep + 0.05, surround, [0, fh + 0.17, z0 + dep / 2 - 0.3]);
    kit.box(fw + 0.3, 0.08, dep + 0.2, M("rbeam" + 0x3a2a1c, { color: 0x3a2a1c, roughness: 0.8 }), [0, fh + 0.39, z0 + dep / 2 - 0.25]);
    // hood tapering to the ceiling
    kit.add(cached("hood" + fw + H, () => { const g = new THREE.CylinderGeometry(0.5, 1.0, H - fh - 0.45, 4, 1); g.rotateY(Math.PI / 4); g.scale(1.1, 1, 0.5); return g; }), room.mats.wall, [0, fh + 0.43 + (H - fh - 0.45) / 2, z0 - 0.05]);
  } else {
    for (const sx of [-1, 1]) {
      kit.box(jw, fh - 0.2, 0.2, surround, [sx * (ow / 2 + jw / 2), (fh - 0.2) / 2, z0 + 0.1]);
      kit.box(jw - 0.08, fh - 0.4, 0.03, surround, [sx * (ow / 2 + jw / 2), (fh - 0.2) / 2 + 0.05, z0 + 0.215]);
      kit.box(jw + 0.04, 0.12, 0.24, surround, [sx * (ow / 2 + jw / 2), 0.06, z0 + 0.12]);
      if (kind === "marble") kit.add(cached("corbel", () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.12, 0); s.quadraticCurveTo(0.12, -0.18, 0.02, -0.26); s.lineTo(0, -0.26); s.lineTo(0, 0); return new THREE.ExtrudeGeometry(s, { depth: jw * 0.6, bevelEnabled: false }); }), surround, [sx * (ow / 2 + jw / 2) - jw * 0.3, fh - 0.2, z0 + 0.2], [0, 90, 0]);
    }
    kit.box(ow, 0.2, 0.2, surround, [0, fh - 0.3, z0 + 0.1]);
    kit.box(fw + 0.14, 0.05, 0.34, surround, [0, fh - 0.18, z0 + 0.15]);
    kit.box(fw + 0.2, 0.05, 0.36, surround, [0, fh - 0.13, z0 + 0.16]);
  }
  // hearth slab, grate and fender
  kit.box(fw + 0.2, 0.04, big ? 0.9 : 0.55, surround, [0, 0.02, z0 + (big ? 0.45 : 0.27)]);
  const gy = big ? 0.12 : 0.18;
  kit.box(ow * 0.6, 0.03, 0.22, iron, [0, gy, z0 - 0.14]);
  for (let i = 0; i < 5; i++) kit.box(ow * 0.6, 0.015, 0.012, iron, [0, gy + 0.04 + i * 0.035, z0 - 0.03]);
  if (big) { for (const sx of [-1, 1]) kit.add(cached("firedog", () => new THREE.CylinderGeometry(0.02, 0.03, 0.4, 8)), iron, [sx * 0.3, 0.2, z0 - 0.05]); }
  if (!big) {
    kit.box(fw - 0.1, 0.06, 0.02, MAT.brass(), [0, 0.07, z0 + 0.5]);
    for (const sx of [-1, 1]) kit.box(0.02, 0.06, 0.45, MAT.brass(), [sx * (fw / 2 - 0.05), 0.07, z0 + 0.28]);
    // fire irons
    for (let i = 0; i < 3; i++) kit.add(cached("fireiron", () => new THREE.CylinderGeometry(0.008, 0.008, 0.7, 6)), MAT.brass(), [fw / 2 + 0.12 + i * 0.03, 0.4, z0 + 0.2], [0, 0, 6 - i * 6]);
    kit.add(cached("fistand", () => new THREE.CylinderGeometry(0.07, 0.08, 0.03, 12)), MAT.brass(), [fw / 2 + 0.15, 0.015, z0 + 0.2]);
  }
  // logs and embers
  const lit = f.lit ?? room.night;
  const logM = M("rlog", { color: 0x2a1c12, roughness: 0.9 });
  for (let i = 0; i < 3; i++) kit.add(cached("log", () => new THREE.CylinderGeometry(0.05, 0.055, ow * 0.55, 8)), logM, [(i - 1) * 0.06, gy + 0.08 + (i % 2) * 0.05, z0 - 0.14 + (i - 1) * 0.04], [0, 20 * (i - 1), 90]);
  kit.pop();
  const res = { side, u, width: fw + 0.3, depth: big ? 0.9 : 0.6 + z0, mantel: big ? fh + 0.43 : fh - 0.105, z0 };
  if (lit) {
    const g = new THREE.Group();
    g.position.set(...toWorld(side, u, 0, 0, W, D));
    g.rotation.y = SIDE_ROT[side] * DEG;
    const ember = new THREE.Mesh(new THREE.BoxGeometry(ow * 0.55, 0.05, 0.2), glowMaterial(0xff5a1a, 3.5));
    ember.position.set(0, gy + 0.05, z0 - 0.14); ember.layers.set(1); g.add(ember);
    const flames = [];
    const r = rng(7);
    for (let i = 0; i < 7; i++) {
      const fm = new THREE.Mesh(cached("fflame", () => { const c = new THREE.ConeGeometry(0.05, 0.3, 8); c.translate(0, 0.15, 0); return c; }), glowMaterial(i % 2 ? 0xffa040 : 0xffd070, i % 2 ? 5 : 7, { transparent: true, opacity: 0.9, additive: true, depthWrite: false }));
      fm.position.set((r() - 0.5) * ow * 0.45, gy + 0.08, z0 - 0.12 + (r() - 0.5) * 0.08);
      fm.layers.set(1); g.add(fm); flames.push({ m: fm, ph: r() * 10, s: 0.6 + r() * 0.8 });
    }
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.9, oh * 0.7), glowMaterial(0xff7a30, 0.5, { transparent: true, opacity: 0.6, additive: true, depthWrite: false }));
    glow.position.set(0, oh * 0.4, z0 - 0.27); glow.layers.set(1); g.add(glow);
    const light = new THREE.PointLight(0xffb87c, f.power ?? (big ? 4.2 : 3.2), f.range ?? 8, 1.8);
    light.position.set(0, big ? 0.5 : 0.32, z0 - 0.02);
    if (f.shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.003; light.shadow.camera.near = 0.1; }
    g.add(light);
    const base = light.intensity;
    res.group = g; res.light = light;
    res.update = (t) => {
      light.intensity = base * (0.78 + 0.14 * Math.sin(t * 13.7) * Math.sin(t * 5.3 + 1) + 0.08 * Math.sin(t * 29.1));
      for (const fl of flames) { const k = 0.7 + 0.3 * Math.sin(t * (7 + fl.s * 4) + fl.ph) + 0.2 * Math.sin(t * 17.3 + fl.ph * 2); fl.m.scale.set(fl.s * (1 - 0.2 * k), fl.s * k * 1.2, fl.s * (1 - 0.2 * k)); }
    };
  }
  return res;
}

// ---------------------------------------------------------------- columns
// Free-standing column: { kind: "doric" | "ionic" | "corinthian" | "cast" (slim iron) | "timber" (post), h, r, color }
export function column(kit, x, z, h, o = {}) {
  const kind = o.kind || "corinthian";
  const r = o.r ?? (kind === "cast" ? 0.08 : kind === "timber" ? 0.1 : 0.28);
  const mat = o.mat || M("rcol" + (o.color ?? 0xd8d0bc), { color: o.color ?? 0xd8d0bc, roughness: 0.3, hatch: 0.6 });
  const cap = o.capMat || mat;
  if (kind === "timber") { kit.box(r * 2, h, r * 2, mat, [x, h / 2, z]); kit.box(r * 4, 0.12, r * 2.2, mat, [x, h - 0.06, z], [0, 0, 0]); kit.add(cached("brace" + h, () => new THREE.BoxGeometry(0.08, 0.9, 0.08)), mat, [x + 0.3, h - 0.4, z], [0, 0, -45]); kit.add(cached("brace" + h, () => new THREE.BoxGeometry(0.08, 0.9, 0.08)), mat, [x - 0.3, h - 0.4, z], [0, 0, 45]); return; }
  if (kind === "cast") { kit.add(lathe([[r * 1.8, 0], [r * 1.8, 0.1], [r, 0.2], [r * 0.9, h - 0.3], [r * 1.6, h - 0.1], [r * 2, h]], 12), mat, [x, 0, z]); return; }
  kit.box(r * 2.6, 0.12, r * 2.6, mat, [x, 0.06, z]);
  kit.add(cached(`colshaft${r}|${h}|${kind}`, () => lathe([[r * 1.2, 0.12], [r * 1.25, 0.18], [r * 1.05, 0.26], [r, 0.3], [r * 0.9, h - 0.62], [r * 0.95, h - 0.58], [r * 0.95, h - 0.55]], kind === "doric" ? 16 : 24)), mat, [x, 0, z]);
  if (kind === "corinthian") {
    kit.add(cached(`colcap${r}`, () => lathe([[r * 0.95, 0], [r * 1.05, 0.1], [r * 1.25, 0.3], [r * 1.45, 0.45], [r * 1.4, 0.5]], 20)), cap, [x, h - 0.55, z]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; kit.add(cached(`acanth${r}`, () => ellipsoid(r * 0.22, r * 0.5, r * 0.12, 6, 5)), cap, [x + Math.cos(a) * r * 1.1, h - 0.33, z + Math.sin(a) * r * 1.1], [0, -a / DEG + 90, 0]); }
  } else if (kind === "ionic") {
    for (const sx of [-1, 1]) kit.add(cached(`volute${r}`, () => new THREE.TorusGeometry(r * 0.3, r * 0.12, 6, 14)), cap, [x + sx * r * 1.05, h - 0.2, z + r * 0.9]);
    kit.box(r * 2.4, 0.12, r * 2, cap, [x, h - 0.2, z]);
  } else kit.add(cylG2(r * 1.3, r, 0.2), cap, [x, h - 0.45, z]);
  kit.box(r * 2.9, 0.16, r * 2.9, cap, [x, h - 0.08, z]);
}
const cylG2 = (r0, r1, h) => cached(`cyl2${r0}|${r1}|${h}`, () => new THREE.CylinderGeometry(r0, r1, h, 16));
