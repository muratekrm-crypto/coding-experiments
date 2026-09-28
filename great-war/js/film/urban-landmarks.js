// Landmark buildings and monuments, emitted into a Batch in local coordinates
// (base at y = 0, main front facing +Z unless noted). Proportions follow the real buildings.
//
// Primitives: minaret, domeDrum, semiDome, spire, colonnade, arcade, cityWall, gateTower, church, mosque
// Landmarks:  hagiaSophia, sultanAhmet, suleymaniye, yeniCami, galataTower, sublimePorte, fatihMosque,
//             kalemegdan, belgradeCathedral, bigBen, westminster, stPauls, winterPalace, alexanderColumn,
//             generalStaffArch, admiralty, stIsaac, peterPaul, feldherrnhalle, theatinerkirche,
//             whiteTower, jaffaGate, domeOfTheRock, prophetsMosque, stephansdom, reichstag, eiffel,
//             invalides, notreDame, vijecnica, townHall, clockTower, columnMonument, obelisk
import * as THREE from "../vendor/three.module.min.js";
import { rng, clamp, lerp, DEG } from "./util.js";
import { Batch, SKIP, col, shade, mix, latheGeo, domeProfile, onionProfile, archFillGeo, archRingGeo } from "./urban-kit.js";
import { addBuilding, winQuad } from "./architecture.js";

const LEAD = 0x5c6268, STONE = 0xc8bca4, GILT = 0xb08a3a;

// ---------------------------------------------------------------- primitives
// Ottoman "pencil" minaret: square base, polygonal shaft, 1-3 balconies (şerefe) on muqarnas corbels,
// tall lead cone and gilded finial. h = total height to the tip.
export function minaret(B, x, y, z, h, o = {}) {
  const stone = col(o.color ?? 0xd0c8b8), lead = col(o.lead ?? LEAD);
  const r = o.r ?? h * 0.028 + 0.6;
  const n = o.balconies ?? (h > 50 ? 3 : h > 30 ? 2 : 1);
  const seg = 12;
  const baseH = o.baseH ?? h * 0.12;
  const coneH = h * 0.16, shaftTop = h - coneH;
  B.boxMM("ashlar", x - r * 1.25, y, z - r * 1.25, x + r * 1.25, y + baseH, z + r * 1.25, stone, SKIP.ny);
  B.lathe("ashlar", [[r * 1.25, 0], [r * 1.02, baseH * 0.25], [r, baseH * 0.3]], seg, x, y + baseH, z, stone);
  B.cyl("stone", x, y + baseH + (shaftTop - baseH) / 2, z, r, r * 0.9, shaftTop - baseH, seg, stone);
  for (let i = 0; i < n; i++) {
    const by = y + h * (n === 1 ? 0.7 : lerp(0.52, 0.76, n > 1 ? i / (n - 1) : 0));
    const rr = r * (1 - 0.05 * i);
    // muqarnas corbel (stepped), balcony floor, parapet
    B.lathe("trim", [[rr * 0.98, -1.4], [rr * 1.15, -0.9], [rr * 1.35, -0.5], [rr * 1.6, -0.15], [rr * 1.65, 0]], seg, x, by, z, shade(stone, 0.95));
    B.cyl("trim", x, by + 0.08, z, rr * 1.7, rr * 1.7, 0.16, seg, stone);
    B.cyl("stone", x, by + 0.62, z, rr * 1.66, rr * 1.66, 0.95, seg * 2, stone, true);
    B.cyl("trim", x, by + 1.12, z, rr * 1.72, rr * 1.72, 0.08, seg, stone);
  }
  // cap: short drum + tall lead cone + finial with crescent
  B.cyl("stone", x, y + shaftTop + 0.3, z, r * 0.92, r * 0.92, 0.6, seg, stone);
  B.lathe("lead", [[r * 1.02, 0], [r * 0.7, coneH * 0.4], [r * 0.3, coneH * 0.8], [0.02, coneH]], seg, x, y + shaftTop + 0.55, z, lead);
  B.lathe("gilt", [[0.05, 0], [0.12, 0.3], [0.05, 0.55], [0.11, 0.8], [0.02, 1.4]], 6, x, y + h + 0.5, z, col(GILT));
  B.box("gilt", x, y + h + 2.1, z, 0.06, 0.55, 0.45, col(GILT), 0);
}
// Dome on a windowed drum; ribs optional; r = dome radius, drumH, domeH = dome rise; lantern/finial
export function domeDrum(B, x, y, z, r, o = {}) {
  const stone = col(o.color ?? STONE), lead = col(o.lead ?? LEAD);
  const drumH = o.drumH ?? r * 0.35, domeH = o.domeH ?? r * 0.75, seg = o.seg ?? 24;
  if (drumH > 0) {
    B.cyl(o.drumRole ?? "ashlar", x, y + drumH / 2, z, r * 1.02, r * 1.02, drumH, seg, stone);
    const nw = o.windows ?? Math.round(r * 1.6);
    for (let i = 0; i < nw; i++) {
      const a = (i / nw) * Math.PI * 2;
      B.save(); B.translate(x + Math.sin(a) * r * 1.025, y + drumH * 0.2, z + Math.cos(a) * r * 1.025); B.rotateY(a);
      B.archPane("glass", 0, 0, 0.01, Math.min(1.4, (Math.PI * 2 * r / nw) * 0.45), drumH * 0.45, Math.min(0.7, (Math.PI * r / nw) * 0.45), shade(0x14181c, 1));
      if (o.buttress) B.box("ashlar", (Math.PI * r / nw) * 1.0, drumH * 0.25, 0.3, 0.5, drumH * 0.7, 0.8, stone, 0);
      B.restore();
    }
    B.cyl("trim", x, y + drumH, z, r * 1.08, r * 1.08, 0.35, seg, shade(stone, 1.05));
  }
  const prof = o.onion ? onionProfile(r, domeH) : domeProfile(r, domeH, 10);
  B.lathe(o.domeRole ?? "lead", prof, seg, x, y + drumH + 0.15, z, lead);
  if (o.ribs) for (let i = 0; i < o.ribs; i++) {
    const a = (i / o.ribs) * Math.PI * 2;
    let prev = null;
    for (let k = 0; k <= 6; k++) {
      const t = (k / 6) * Math.PI / 2;
      const p = [x + Math.sin(a) * Math.cos(t) * r * 1.01, y + drumH + 0.15 + Math.sin(t) * domeH * 1.005, z + Math.cos(a) * Math.cos(t) * r * 1.01];
      if (prev) B.beam(o.domeRole ?? "lead", prev, p, 0.12 + r * 0.004, shade(lead, 1.12));
      prev = p;
    }
  }
  const top = y + drumH + 0.15 + domeH;
  if (o.lantern) {
    const lr = r * 0.16;
    B.cyl("ashlar", x, top + lr * 0.9, z, lr, lr, lr * 1.8, 12, stone);
    B.lathe(o.domeRole ?? "lead", domeProfile(lr * 1.1, lr * 0.9, 6), 12, x, top + lr * 1.8, z, lead);
    B.lathe("gilt", [[0.06, 0], [lr * 0.25, lr * 0.3], [0.03, lr * 1.3]], 8, x, top + lr * 2.7, z, col(GILT));
    return top + lr * 4;
  }
  if (o.finial !== false) { B.lathe("gilt", [[0.05, 0], [0.14 + r * 0.01, 0.4], [0.05, 0.7], [0.02, 1.6 + r * 0.05]], 6, x, top - 0.05, z, col(GILT)); if (o.crescent) B.box("gilt", x, top + 1.7 + r * 0.05, z, 0.06, 0.5, 0.45, col(GILT), 0); }
  return top;
}
// pitched roof whose ridge runs along -z from z0 to z1 (z1 < z0), over x ∈ [-w/2, w/2], eaves at y, rise h
export function roofAlongZ(B, role, x, y, z0, z1, w, h, color, ov = 0.4) {
  B.save(); B.translate(x, 0, 0); B.rotateY(Math.PI / 2);
  B.prismX(role, [[y, -w / 2 - ov], [y + h, 0], [y, w / 2 + ov]], -z0, -z1, color, 3);
  B.restore();
}
// half dome facing direction a (radians, 0 = +z), radius r, centre of its base circle at (x,y,z)
export function semiDome(B, x, y, z, r, a, o = {}) {
  const lead = col(o.lead ?? LEAD);
  const g = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI, 0, Math.PI / 2);
  g.scale(1, (o.rise ?? 0.85), 1);
  B.save(); B.translate(x, y, z); B.rotateY(a);
  B.geom("lead", g, lead);
  if (o.wall !== false) B.boxMM("ashlar", -r, -(o.wallH ?? r * 0.6), -0.4, r, 0, r * 0.2, shade(o.color ?? STONE, 0.95), 0);
  B.restore();
}
// tapering spire (square or octagonal) with optional pinnacles
export function spire(B, x, y, z, base, h, o = {}) {
  const c = col(o.color ?? 0x4e5a5c);
  B.lathe(o.role ?? "slate", [[base * 0.72, 0], [base * 0.55, h * 0.3], [base * 0.28, h * 0.7], [0.03, h]], o.seg ?? 8, x, y, z, c);
  if (o.pinnacles) for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.lathe(o.role ?? "slate", [[base * 0.12, 0], [base * 0.06, base * 0.8], [0.01, base * 1.3]], 6, x + dx * base * 0.5, y, z + dz * base * 0.5, c);
  B.lathe("gilt", [[0.04, 0], [0.1, 0.25], [0.02, 0.9]], 6, x, y + h - 0.1, z, col(GILT));
}
// row of columns with base and entablature along X from x0 to x1 at depth z
export function colonnade(B, x0, x1, z, y, h, n, o = {}) {
  const c = col(o.color ?? STONE);
  const rr = o.r ?? h / 18;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : lerp(x0, x1, i / (n - 1));
    B.box("ashlar", x, y + rr * 0.6, z, rr * 2.8, rr * 1.2, rr * 2.8, c, SKIP.ny);
    B.cyl("stone", x, y + rr * 1.2 + (h - rr * 3.2) / 2, z, rr, rr * 0.86, h - rr * 3.2, 12, c);
    B.box("trim", x, y + h - rr, z, rr * 2.6, rr * 2, rr * 2.6, c, 0);
  }
  if (o.entablature !== false) B.boxMM("trim", x0 - rr * 1.6, y + h, z - rr * 1.6, x1 + rr * 1.6, y + h + rr * 3.5, z + rr * 1.6, c, 0);
}
// arcade of round arches (open loggia / courtyard portico) along X, facing +z
export function arcade(B, x0, x1, z, y, n, h, o = {}) {
  const c = col(o.color ?? STONE);
  const bay = (x1 - x0) / n, pier = o.pier ?? bay * 0.18, t = o.t ?? 0.8;
  const ow = bay - pier, sh = o.spring ?? h - ow / 2 - (o.above ?? 1.2);
  for (let i = 0; i <= n; i++) B.boxMM(o.role ?? "ashlar", x0 + i * bay - pier / 2, y, z - t, x0 + i * bay + pier / 2, y + sh, z, c, SKIP.ny);
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * bay;
    B.save(); B.translate(cx, y + sh, z);
    B.geom(o.role ?? "ashlar", archFillGeo(+(bay + 0.001).toFixed(3), +(h - sh).toFixed(3), +ow.toFixed(3), 0, +(ow / 2).toFixed(3), t, 10), c);
    B.restore();
  }
}
// crenellated city wall along a polyline [[x,z],...], height h, thickness t; ground height function gy
export function cityWall(B, pts, h, o = {}) {
  const c = col(o.color ?? 0xb8a888), gy = o.groundY || (() => 0), t = o.t ?? 3;
  const r = rng(o.seed ?? 5);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(L / 12));
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n;
      const x = lerp(ax, bx, (u0 + u1) / 2), z = lerp(az, bz, (u0 + u1) / 2), yb = gy(x, z) - 2;
      B.save(); B.translate(x, yb, z); B.rotateY(ang);
      const seg = L / n;
      B.box(o.role ?? "ashlar", 0, (h + 2) / 2, 0, t, h + 2, seg + 0.05, shade(c, 0.92 + r() * 0.12), SKIP.ny);
      if (o.merlons !== false) for (let m = -seg / 2 + 0.6; m < seg / 2; m += 1.6) B.box(o.role ?? "ashlar", (o.outer ?? -1) * (t / 2 - 0.3), h + 2 + 0.5, m, 0.6, 1.0, 0.9, c, 0);
      B.restore();
    }
    if (o.towers && i < pts.length - 1) {
      const yb = gy(ax, az) - 2;
      B.boxMM(o.role ?? "ashlar", ax - t * 1.4, yb, az - t * 1.4, ax + t * 1.4, yb + h + 6, az + t * 1.4, shade(c, 0.95), SKIP.ny);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) B.box(o.role ?? "ashlar", ax + dx * t * 1.2, yb + h + 6.5, az + dz * t * 1.2, 0.8, 1.0, 0.8, c, 0);
    }
  }
}
// generic parish church with a west tower and spire (village / town vista)
export function church(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xb8ae98), rf = col(o.roof ?? 0x4e5054);
  const L = o.len ?? 26, W = o.w ?? 12, H = o.h ?? 11, a = o.rot ?? 0;
  B.save(); B.translate(x, y, z); B.rotateY(a);
  B.boxMM(o.role ?? "ashlar", -W / 2, 0, -L, W / 2, H, 0, c, SKIP.ny);
  roofAlongZ(B, "slate", 0, H, 0.4, -L - 0.4, W, W * 0.55, rf);
  B.restore();
  // tall windows
  B.save(); B.translate(x, y, z); B.rotateY(a);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { B.save(); B.translate(s * (W / 2 + 0.01), 2.5, -L * 0.25 - k * L * 0.18); B.rotateY(s * Math.PI / 2); B.archPane("glass", 0, 0, 0, 1.4, 4.2, 0.7, shade(0x14181c, 1)); B.restore(); }
  // west tower with spire
  const tw = o.towerW ?? 6, th = o.towerH ?? 26;
  B.boxMM(o.role ?? "ashlar", -tw / 2, 0, -0.5, tw / 2, th, tw - 0.5, shade(c, 1.03), SKIP.ny);
  B.archPane("glass", 0, th - 5, tw - 0.49, 1.2, 2.2, 0.6, shade(0x101214, 1));
  B.archPane("panel", 0, 0, tw - 0.49, 2.0, 2.8, 1.0, shade(0x3a2a1e, 1));
  if (o.onion) domeDrum(B, 0, th, tw / 2 - 0.5, tw * 0.42, { drumH: 1.5, domeH: tw * 0.8, onion: true, lead: o.domeColor ?? 0x4e6a5a, windows: 0, color: c });
  else spire(B, 0, th, tw / 2 - 0.5, tw, o.spireH ?? th * 0.9, { color: o.spireColor ?? 0x4a5254, pinnacles: o.pinnacles });
  B.restore();
}
// small neighbourhood mosque: square hall, dome on an octagonal drum, portico, one minaret
export function mosque(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xd0c6b0), s = o.s ?? 1, a = o.rot ?? 0;
  B.save(); B.translate(x, y, z); B.rotateY(a);
  const W = 14 * s, H = 9 * s;
  B.boxMM("ashlar", -W / 2, 0, -W, W / 2, H, 0, c, SKIP.ny);
  B.cyl("ashlar", 0, H + 1 * s, -W / 2, W * 0.46, W * 0.48, 2 * s, 8, c);
  domeDrum(B, 0, H + 2 * s, -W / 2, W * 0.42, { drumH: 0, domeH: W * 0.36, color: c, crescent: true });
  // portico of 3 small domes
  for (let i = -1; i <= 1; i++) { B.boxMM("ashlar", i * W / 3 - W / 6, 0, 0, i * W / 3 + W / 6, 0.5 * s, 4 * s, c, SKIP.ny); B.cyl("stone", i * W / 3 - W / 6 + 0.3, 2.6 * s, 3.7 * s, 0.25 * s, 0.25 * s, 5 * s, 8, c); domeDrum(B, i * W / 3, 5.4 * s, 2 * s, W / 7, { drumH: 0.5 * s, domeH: W / 9, color: c, windows: 0, finial: false }); }
  B.cyl("stone", W / 2 - 0.3, 2.6 * s, 3.7 * s, 0.25 * s, 0.25 * s, 5 * s, 8, c);
  B.boxMM("trim", -W / 2, 5.2 * s, 0, W / 2, 5.6 * s, 4.2 * s, c, 0);
  for (let i = -1; i <= 1; i++) B.archPane("glass", i * W / 3.2, 2 * s, 0.01, 1.2 * s, 2.2 * s, 0.6 * s, shade(0x14181c, 1));
  minaret(B, W / 2 + 1.6 * s, 0, -2 * s, (o.minaretH ?? 30) * s, { color: c });
  B.restore();
}

// ---------------------------------------------------------------- Istanbul
// Hagia Sophia (with Ottoman minarets). Centre of the dome at (x, z); main axis along X (apse to +x).
export function hagiaSophia(B, x, y, z, o = {}) {
  const wall = col(o.color ?? 0xc89a74), lead = col(LEAD);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  // main block and the north/south tympanum walls
  B.boxMM("plaster", -38, 0, -35, 38, 24, 35, wall, SKIP.ny);
  B.boxMM("plaster", -16, 24, -17, 16, 38, 17, shade(wall, 1.02), SKIP.ny);
  // four great buttresses on north and south
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
    B.boxMM("plaster", sx * 10 - 4, 0, sz * 35 - (sz < 0 ? 8 : 0), sx * 10 + 4, 36, sz * 35 + (sz > 0 ? 8 : 0), shade(wall, 0.93), SKIP.ny);
    B.prismX("plaster", [[36, sz * 35], [40, sz * 25], [36, sz * 17]].map(([yy, zz]) => [yy, zz]), sx * 10 - 4, sx * 10 + 4, shade(wall, 0.9), 3);
  }
  // semi-domes east and west, smaller exedrae
  semiDome(B, 16, 38, 0, 15.5, Math.PI / 2, { rise: 0.62, wall: false });
  semiDome(B, -16, 38, 0, 15.5, -Math.PI / 2, { rise: 0.62, wall: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) semiDome(B, sx * 27, 26, sz * 8, 6.5, sx > 0 ? Math.PI / 2 : -Math.PI / 2, { rise: 0.7, wall: false });
  B.boxMM("plaster", 30, 0, -9, 38, 26, 9, wall, SKIP.ny);
  semiDome(B, 38, 20, 0, 7, Math.PI / 2, { rise: 0.8, wall: false });
  // the great shallow dome on its ring of forty windows and buttresses
  domeDrum(B, 0, 38, 0, 16, { drumH: 4.2, domeH: 11.5, windows: 40, buttress: true, color: wall, seg: 40, ribs: 20, crescent: true });
  // minarets: south-east thick red one, three slender white
  minaret(B, 36, 0, 34, 58, { r: 2.4, color: 0xb87a5c });
  minaret(B, -36, 0, 34, 60, { r: 1.9 });
  minaret(B, -36, 0, -34, 60, { r: 1.9 });
  minaret(B, 36, 0, -34, 56, { r: 1.9 });
  // tombs and outbuildings
  for (const [tx, tz] of [[-50, 20], [-48, 36], [48, 40]]) { B.cyl("ashlar", tx, 4, tz, 5, 5, 8, 8, shade(STONE, 1)); domeDrum(B, tx, 8, tz, 5, { drumH: 0, domeH: 4, color: STONE, finial: true }); }
  B.restore();
}
// Imperial mosque with central dome, half-domes, weight towers, courtyard and n minarets (Blue Mosque = 6)
export function imperialMosque(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xb8b2a4), s = o.s ?? 1;
  const R = (o.dome ?? 11.8) * s, halfDomes = o.halfDomes ?? 4;
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0); B.scale(1, 1, 1);
  const hall = 32 * s, hH = 20 * s;
  B.boxMM("ashlar", -hall, 0, -hall, hall, hH, hall, c, SKIP.ny);
  // arched windows in tiers on the walls facing +z and +x
  for (const face of [0, 1, 2, 3]) {
    B.save(); B.rotateY(face * Math.PI / 2);
    for (let tier = 0; tier < 3; tier++) for (let i = -4; i <= 4; i++) B.archPane("glass", i * 6.5 * s, (3 + tier * 5.5) * s, hall + 0.02, 1.4 * s, 2.4 * s, 0.7 * s, shade(0x16191e, 1));
    B.restore();
  }
  const baseY = hH + 3 * s;
  B.boxMM("ashlar", -R * 1.25, hH, -R * 1.25, R * 1.25, baseY, R * 1.25, shade(c, 1.02), SKIP.ny);
  const dirs = halfDomes === 4 ? [0, 1, 2, 3] : halfDomes === 2 ? [1, 3] : [];
  for (const d of dirs) {
    const a = d * Math.PI / 2;
    semiDome(B, Math.sin(a) * R * 1.2, baseY - 1.5 * s, Math.cos(a) * R * 1.2, R * 0.95, a, { rise: 0.8, wall: false });
    for (const k of [-1, 1]) { const b = a + k * 0.62; semiDome(B, Math.sin(b) * R * 1.75, hH - 0.5 * s, Math.cos(b) * R * 1.75, R * 0.45, b, { rise: 0.85, wall: false }); }
  }
  // weight towers
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { B.cyl("ashlar", sx * R * 1.28, baseY + 2 * s, sz * R * 1.28, 1.6 * s, 1.8 * s, 6 * s, 8, c); domeDrum(B, sx * R * 1.28, baseY + 5 * s, sz * R * 1.28, 1.6 * s, { drumH: 0, domeH: 1.6 * s, color: c }); }
  // corner domes
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) domeDrum(B, sx * hall * 0.72, hH, sz * hall * 0.72, 5 * s, { drumH: 1.4 * s, domeH: 4.5 * s, color: c, windows: 8 });
  domeDrum(B, 0, baseY, 0, R, { drumH: 4.5 * s, domeH: R * 0.92, windows: o.drumWindows ?? 28, color: c, seg: 32, crescent: true });
  // courtyard with a domed arcade (toward +z)
  const cz0 = hall, cz1 = hall + 64 * s;
  if (o.court !== false) {
    for (const sx of [-1, 1]) B.boxMM("ashlar", sx * hall - (sx > 0 ? 2 * s : 0), 0, cz0, sx * hall + (sx < 0 ? 2 * s : 0), 8 * s, cz1, c, SKIP.ny);
    B.boxMM("ashlar", -hall, 0, cz1 - 2 * s, hall, 8 * s, cz1, c, SKIP.ny);
    arcade(B, -hall + 3 * s, hall - 3 * s, cz1 - 2.5 * s, 0, 10, 7 * s, { color: c, t: 0.8 * s });
    for (let i = 0; i < 10; i++) domeDrum(B, -hall + 3 * s + (i + 0.5) * (2 * hall - 6 * s) / 10, 8 * s, cz1 - 5 * s, 2.6 * s, { drumH: 0.6 * s, domeH: 2.2 * s, color: c, windows: 0, finial: false });
    B.cyl("ashlar", 0, 2 * s, (cz0 + cz1) / 2, 3 * s, 3.2 * s, 4 * s, 8, c);
    domeDrum(B, 0, 4 * s, (cz0 + cz1) / 2, 3.3 * s, { drumH: 0, domeH: 2.4 * s, color: c, windows: 0 });
  }
  // minarets
  const mh = (o.minaretH ?? 64) * s;
  const mins = o.minarets ?? 4;
  const spots = mins === 6 ? [[-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1], [-1, 2, 0.8], [1, 2, 0.8]] : mins === 2 ? [[-1, 1, 1], [1, 1, 1]] : [[-1, 1, 1], [1, 1, 1], [-1, 2, 0.8], [1, 2, 0.8]];
  for (const [sx, sz, k] of spots) minaret(B, sx * (hall + 3 * s), 0, sz === 2 ? cz1 + 2 * s : sz * (hall + 3 * s), mh * k, { r: 1.9 * s, color: c, balconies: k < 1 ? 2 : 3 });
  B.restore();
}
export const sultanAhmet = (B, x, y, z, o = {}) => imperialMosque(B, x, y, z, { minarets: 6, halfDomes: 4, dome: 11.8, ...o });
export const suleymaniye = (B, x, y, z, o = {}) => imperialMosque(B, x, y, z, { minarets: 4, halfDomes: 2, dome: 13.3, minaretH: 72, ...o });
export const yeniCami = (B, x, y, z, o = {}) => imperialMosque(B, x, y, z, { minarets: 2, halfDomes: 4, dome: 8.5, s: 0.85, minaretH: 60, ...o });
export const fatihMosque = (B, x, y, z, o = {}) => imperialMosque(B, x, y, z, { minarets: 2, halfDomes: 4, dome: 13, minaretH: 62, ...o });
export function galataTower(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0x9a948a);
  const R = 8.3;
  B.cyl("rubble", x, y + 26, z, R, R + 0.4, 52, 20, c);
  for (let tier = 0; tier < 5; tier++) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + tier * 0.4;
    B.save(); B.translate(x + Math.sin(a) * (R + 0.02), y + 12 + tier * 8, z + Math.cos(a) * (R + 0.02)); B.rotateY(a);
    B.archPane("glass", 0, 0, 0, 0.9, 1.6, 0.45, shade(0x101214, 1)); B.restore();
  }
  // upper gallery with arched openings, then the conical cap
  B.cyl("ashlar", x, y + 53, z, R + 0.6, R + 0.6, 1, 20, shade(c, 1.1));
  B.cyl("ashlar", x, y + 55.5, z, R - 0.3, R - 0.3, 4, 20, shade(c, 1.05));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; B.save(); B.translate(x + Math.sin(a) * (R - 0.28), y + 53.8, z + Math.cos(a) * (R - 0.28)); B.rotateY(a); B.archPane("glass", 0, 0, 0, 1.8, 1.6, 0.9, shade(0x0c0e10, 1)); B.restore(); }
  B.lathe("lead", [[R + 0.4, 0], [R * 0.7, 5], [R * 0.3, 11], [0.05, 15]], 20, x, y + 57.5, z, col(LEAD));
  B.lathe("gilt", [[0.08, 0], [0.18, 0.4], [0.03, 1.8]], 6, x, y + 72.4, z, col(GILT));
}
// The Sublime Porte (Bâb-ı Âli) gate: a marble rococo portal with a wide round arch, paired pilasters,
// the tughra panel, all under a broad wooden eave (saçak) that sweeps out and curls up at its edge.
export function sublimePorte(B, x, y, z, o = {}) {
  const marble = col(0xd8d2c4), plaster = col(0xa8a092), wood = col(0x3a2c22), lead = col(LEAD), gilt = col(GILT);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  // flanking walls (plastered, lower) with barred windows
  for (const s of [-1, 1]) {
    B.boxMM("plaster", s > 0 ? 7 : -18, 0, -3, s > 0 ? 18 : -7, 7.5, 0, plaster, SKIP.ny);
    B.boxMM("trim", s > 0 ? 7 : -18, 7.5, -3.2, s > 0 ? 18 : -7, 8.0, 0.3, shade(plaster, 1.15), 0);
    for (const wx of [10, 14.5]) winQuad(B, s * wx, 2.6, 0.02, 1.2, 2.2, 0, { type: "grille", variant: 0, frameC: 0x6a6a66 });
  }
  // the marble portal block
  B.boxMM("ashlar", -7, 0, -3.5, 7, 12.5, 0.8, marble, SKIP.ny);
  B.save(); B.translate(0, 0, 0.8); B.geom("ashlar", archFillGeo(8.6, 12.5, 5.4, 6.2, 2.7, 0.9, 14), shade(marble, 1.02)); B.restore();
  B.archPane("panel", 0, 0, -0.08, 5.4, 6.2, 2.7, wood);
  for (const k of [-1, 1]) B.box("iron", k * 0.02, 3.4, -0.06, 0.04, 6.8, 0.02, col(0x0c0c0c), 0);
  B.save(); B.translate(0, 6.2, 0.82); B.geom("trim", archRingGeo(5.4, 2.7, 0.55, 0.25, 14), shade(marble, 1.08)); B.restore();
  B.box("trim", 0, 9.0, 1.05, 0.9, 1.2, 0.4, shade(marble, 1.1), 0);
  // paired pilasters with rococo capitals, and the tughra panel
  for (const s of [-1, 1]) for (const k of [0, 1]) { const px = s * (4.1 + k * 1.3); B.box("trim", px, 5.6, 1.05, 0.7, 10.4, 0.5, shade(marble, 1.06), 0); B.box("trim", px, 11.0, 1.15, 1.0, 0.8, 0.7, shade(marble, 1.1), 0); B.lathe("trim", [[0.3, 0], [0.5, 0.3], [0.2, 0.7]], 8, px, 11.4, 1.15, shade(marble, 1.1)); }
  B.boxMM("trim", -6.2, 10.3, 0.8, 6.2, 11.6, 1.1, shade(marble, 0.96), 0);
  B.cyl("gilt", 0, 10.95, 1.12, 0.95, 0.95, 0.1, 20, gilt);
  B.boxMM("trim", -7.3, 11.8, -3.6, 7.3, 12.5, 1.5, shade(marble, 1.1), 0);
  // the broad eave: concave sweep out from the wall, a thick fascia and an upturned lip
  const cw = 17, cy = 13.8;
  const prof = [[cy + 1.2, -2.5], [cy + 0.6, 0.6], [cy + 0.05, 2.6], [cy - 0.3, 4.4], [cy - 0.25, 5.4], [cy + 0.25, 6.0]];
  for (let i = 0; i < prof.length - 1; i++) {
    const [y0, z0] = prof[i], [y1, z1] = prof[i + 1];
    const wa = cw / 2 + (z0 > 0 ? z0 * 0.18 : 0), wb = cw / 2 + (z1 > 0 ? z1 * 0.18 : 0);
    B.quad("lead", [-wa, y0, z0], [wa, y0, z0], [wb, y1, z1], [-wb, y1, z1], shade(lead, 0.95 + i * 0.03));
  }
  const tipW = cw / 2 + 6.0 * 0.18;
  B.boxMM("wood", -tipW, cy - 0.75, 5.35, tipW, cy + 0.25, 6.05, shade(wood, 1.3), 0);
  for (let xx = -tipW + 0.3; xx < tipW; xx += 0.6) B.tri("wood", [xx, cy - 0.75, 6.06], [xx + 0.6, cy - 0.75, 6.06], [xx + 0.3, cy - 1.05, 6.06], shade(wood, 1.3));
  // soffit and carved brackets under the eave
  B.quad("wood", [-cw / 2, cy - 0.8, 0.8], [-tipW, cy - 0.75, 5.4], [tipW, cy - 0.75, 5.4], [cw / 2, cy - 0.8, 0.8], shade(wood, 1.1));
  for (let i = 0; i < 9; i++) { const bx = -cw / 2 + 0.8 + i * (cw - 1.6) / 8; B.beam("wood", [bx, cy - 3.2, 1.0], [bx, cy - 0.85, 4.8], 0.3, shade(wood, 1.25), 0.22); B.lathe("gilt", [[0.12, 0], [0.18, 0.2], [0.04, 0.45]], 6, bx, cy - 1.3, 5.2, gilt); }
  for (const s of [-1, 1]) B.tri("lead", [s * cw / 2, cy + 1.2, -2.5], [s * cw / 2, cy + 0.6, 0.6], [s * cw / 2, cy - 0.8, 0.8], shade(lead, 0.8));
  B.restore();
}

// ---------------------------------------------------------------- Belgrade
// Kalemegdan: dark fortress walls with bastions following the ridge edge; pts [[x,z],...]
export function kalemegdan(B, pts, o = {}) {
  cityWall(B, pts, o.h ?? 12, { color: o.color ?? 0x6e6456, t: 4, towers: true, groundY: o.groundY, role: "rubble", merlons: false });
  // Nebojša tower at the foot, Clock tower (Sahat kula) inside
  const gy = o.groundY || (() => 0);
  if (o.nebojsa) { const [nx, nz] = o.nebojsa; B.cyl("rubble", nx, gy(nx, nz) + 10, nz, 7, 7.5, 20, 16, col(0x6a6052)); }
  if (o.clock) {
    const [cx, cz] = o.clock, yb = gy(cx, cz);
    B.boxMM("ashlar", cx - 3, yb, cz - 3, cx + 3, yb + 18, cz + 3, col(0xc8bca4), SKIP.ny);
    B.cyl("trim", cx, yb + 19, cz, 3.4, 3.4, 2, 8, col(0xd0c4ac));
    B.lathe("lead", onionProfile(3, 6), 8, cx, yb + 20, cz, col(0x4a5a54));
    B.cyl("gilt", cx, yb + 12, cz + 3.02, 1.2, 1.2, 0.05, 16, col(0xe8e0cc));
  }
}
// Cathedral of St Michael (Saborna crkva): classicist church with a tall baroque bell tower
export function belgradeCathedral(B, x, y, z, o = {}) {
  const c = col(0xd8d0bc);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  B.boxMM("ashlar", -9, 0, -44, 9, 16, 0, c, SKIP.ny);
  roofAlongZ(B, "slate", 0, 16, 0.4, -44.4, 18, 5, col(0x4a5250));
  B.boxMM("ashlar", -6, 0, -4, 6, 30, 4, shade(c, 1.03), SKIP.ny);
  for (let k = 0; k < 3; k++) B.boxMM("trim", -6.3, 10 + k * 9, -4.3, 6.3, 10.6 + k * 9, 4.3, c, 0);
  B.archPane("glass", 0, 22, 4.01, 2, 4, 1, shade(0x101214, 1));
  B.cyl("gilt", 0, 26, 4.05, 1.4, 1.4, 0.05, 16, col(0xe0d8c4));
  // baroque helm: bulb, lantern and tall needle
  B.lathe("zinc", [[6.2, 0], [5.5, 1.5], [3, 3.6], [1.6, 5], [2.4, 6.4], [1.2, 8.2], [0.8, 9], [0.4, 13], [0.02, 22]], 8, 0, 30, 0, col(0x54625e));
  B.lathe("gilt", [[0.06, 0], [0.2, 0.4], [0.02, 1.8]], 6, 0, 52, 0, col(GILT));
  B.restore();
}

// ---------------------------------------------------------------- London
export function bigBen(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xb8ac8c), dark = col(0x4a4e4c);
  const w = 12;
  B.boxMM("ashlar", x - w / 2, y, z - w / 2, x + w / 2, y + 55, z + w / 2, c, SKIP.ny);
  // vertical panelling (pilaster strips)
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { B.box("trim", x + i * 2.3, y + 27, z + s * (w / 2 + 0.1), 0.35, 54, 0.3, c, 0); B.box("trim", x + s * (w / 2 + 0.1), y + 27, z + i * 2.3, 0.3, 54, 0.35, c, 0); }
  // clock stage: faces on four sides, lit at night
  B.boxMM("ashlar", x - w / 2 - 0.8, y + 55, z - w / 2 - 0.8, x + w / 2 + 0.8, y + 68, z + w / 2 + 0.8, shade(c, 1.03), SKIP.ny);
  for (let f = 0; f < 4; f++) {
    B.save(); B.translate(x, y + 61.5, z); B.rotateY(f * Math.PI / 2);
    B.cyl(o.night ? "glow:2.4" : "paper", 0, 0, w / 2 + 0.85, 3.5, 3.5, 0.1, 32, o.night ? 0xffd8a0 : 0xe0d8c4);
    B.restore();
  }
  // belfry and the tall iron spire with pinnacles
  B.boxMM("ashlar", x - w / 2 + 0.6, y + 68, z - w / 2 + 0.6, x + w / 2 - 0.6, y + 75, z + w / 2 - 0.6, c, 0);
  spire(B, x, y + 75, z, w * 1.1, 22, { color: 0x3e4a48, pinnacles: true, seg: 4 });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.lathe("slate", [[0.6, 0], [0.3, 4], [0.02, 7]], 6, x + dx * (w / 2 - 0.2), y + 68, z + dz * (w / 2 - 0.2), dark);
}
// Palace of Westminster river front (Gothic pinnacled range) with Victoria Tower at the far end; along X
export function westminster(B, x, y, z, o = {}) {
  const c = col(0xb4a888), L = o.len ?? 260;
  B.save(); B.translate(x, y, z);
  B.boxMM("ashlar", -L / 2, 0, -30, L / 2, 22, 0, c, SKIP.ny);
  for (let i = 0; i < L / 4; i++) { const xx = -L / 2 + 2 + i * 4; B.box("trim", xx, 11, 0.3, 0.4, 22, 0.6, c, 0); B.lathe("slate", [[0.4, 0], [0.2, 2], [0.01, 3.5]], 4, xx, 22, 0.2, c); }
  for (let tier = 0; tier < 3; tier++) for (let i = 0; i < L / 4 - 1; i++) B.face("glass", -L / 2 + 4 + i * 4, 5 + tier * 6, 0.02, 0.7, 0, 0, 0, 1.6, 0, shade(0x14181c, 1));
  B.prismX("slate", [[22, 0], [27, -15], [22, -30]], -L / 2, L / 2, col(0x4a4e50), 3);
  // Victoria Tower
  B.boxMM("ashlar", -L / 2 - 8, 0, -25, -L / 2 + 14, 90, -3, c, SKIP.ny);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.lathe("slate", [[1.2, 0], [0.6, 5], [0.02, 9]], 6, -L / 2 + 3 + dx * 10.5, 90, -14 + dz * 10.5, c);
  B.restore();
}
export function stPauls(B, x, y, z, o = {}) {
  const c = col(0xa8a292);
  B.boxMM("ashlar", x - 20, y, z - 70, x + 20, y + 30, z + 70, c, SKIP.ny);
  B.boxMM("ashlar", x - 45, y, z - 20, x + 45, y + 28, z + 20, c, SKIP.ny);
  B.cyl("ashlar", x, y + 38, z, 22, 23, 16, 32, c);
  colonnadeRing(B, x, y + 30, z, 24, 16, 32, c);
  domeDrum(B, x, y + 48, z, 17, { drumH: 6, domeH: 17, lantern: true, color: c, windows: 16, lead: 0x6a6e70 });
  for (const s of [-1, 1]) { B.boxMM("ashlar", x - 8, y + 30, z + s * 62 - 4, x + 8, y + 62, z + s * 62 + 4, c, 0); B.lathe("lead", domeProfile(4, 6, 6), 8, x, y + 62, z + s * 62, col(LEAD)); }
}
function colonnadeRing(B, x, y, z, r, h, n, c) {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; B.cyl("stone", x + Math.sin(a) * r, y + h / 2, z + Math.cos(a) * r, 0.7, 0.62, h, 8, c); }
  B.cyl("trim", x, y + h + 0.6, z, r + 1, r + 1, 1.2, n, c);
}

// ---------------------------------------------------------------- Petrograd
// Winter Palace: a long baroque range, two orders of engaged columns, statues on the roofline,
// painted a dark red-brown in 1914-1917. Facade along X facing +z, centred at x.
export function winterPalace(B, x, y, z, o = {}) {
  const L = o.len ?? 210, H = 22, D = o.depth ?? 30;
  const c = col(o.color ?? 0x8a4a3a), trim = col(o.trim ?? 0x9a5a48), r = rng(7);
  B.save(); B.translate(x, y, z);
  B.boxMM("plaster", -L / 2, 0, -D, L / 2, H, 0, c, SKIP.ny);
  // risalits (projecting sections) at centre and ends
  for (const px of [-L / 2 + 12, 0, L / 2 - 12]) B.boxMM("plaster", px - 12, 0, 0, px + 12, H + 1.5, 2.5, shade(c, 1.04), SKIP.ny);
  // two tiers of paired columns across the whole facade, windows between
  const bays = Math.floor(L / 3.6);
  for (let i = 0; i <= bays; i++) {
    const xx = -L / 2 + i * (L / bays);
    const zz = Math.min(...[-L / 2 + 12, 0, L / 2 - 12].map((px) => Math.abs(xx - px))) < 12 ? 2.5 : 0;
    B.cyl("plaster", xx, 6 + 5.5, zz + 0.45, 0.42, 0.38, 11, 8, trim);
    B.cyl("plaster", xx, 17.5 + 0, zz + 0.45, 0.38, 0.34, 8.5, 8, trim);
    B.box("trim", xx, 12.6 + 4.5, zz + 0.5, 1.1, 0.4, 1.0, shade(trim, 1.1), 0);
    if (i < bays) {
      const cx = xx + L / bays / 2;
      for (const [wy, wh] of [[1.6, 2.6], [7.8, 3.6], [14.6, 3.0]]) {
        winQuad(B, cx, wy, zz + 0.03, 1.4, wh, wy > 7 && wy < 10 ? 0.7 : 0, { type: "T", variant: o.night && r() < 0.25 ? 0 : 1, lit: o.night && r() < 0.25, frameC: 0xe8e0d0 });
        B.box("trim", cx, wy + wh + (wy > 7 && wy < 10 ? 0.9 : 0.25), zz + 0.12, 2.0, 0.25, 0.3, shade(trim, 1.1), 0);
      }
    }
  }
  // cornices, balustrade and the rows of statues and urns along the roofline
  B.boxMM("trim", -L / 2 - 0.5, 6, -0.3, L / 2 + 0.5, 6.6, 0.9, shade(trim, 1.1), 0);
  B.boxMM("trim", -L / 2 - 0.8, H - 1.2, -0.3, L / 2 + 0.8, H, 1.4, shade(trim, 1.1), 0);
  B.boxMM("trim", -L / 2, H, -1.2, L / 2, H + 1.4, 0.4, shade(c, 1.02), 0);
  for (let i = 0; i <= bays; i++) {
    const xx = -L / 2 + i * (L / bays);
    const zz = Math.min(...[-L / 2 + 12, 0, L / 2 - 12].map((px) => Math.abs(xx - px))) < 12 ? 2.5 : 0;
    if (i % 2 === 0) { B.box("ashlar", xx, H + 2.2, zz * 0.6 - 0.3, 0.6, 1.6, 0.6, col(0x6a6a62), 0); B.geom("ashlar", latheGeo([[0.001, 0], [0.3, 0.1], [0.28, 0.8], [0.35, 1.1], [0.2, 1.6], [0.12, 2.1], [0.001, 2.25]], 6), col(0x5a5c56), new THREE.Matrix4().makeTranslation(xx, H + 3, zz * 0.6 - 0.3)); }
    else B.lathe("ashlar", [[0.001, 0], [0.35, 0.1], [0.3, 0.6], [0.4, 1.0], [0.1, 1.4], [0.001, 1.5]], 8, xx, H + 1.4, zz * 0.6 - 0.3, col(0x6a6a62));
  }
  B.prismX("zinc", [[H + 1.3, -0.8], [H + 4.5, -D / 2], [H + 1.3, -D + 0.5]], -L / 2, L / 2, col(0x4a5048), 3);
  // central gate: three arches
  for (const i of [-1, 0, 1]) B.archPane("panel", i * 4.4, 0, 2.53, 3.2, 3.4, 1.6, shade(0x2a2420, 1));
  B.restore();
}
export function alexanderColumn(B, x, y, z, o = {}) {
  const granite = col(0x8a6a60), bronze = col(0x5a4a38);
  B.boxMM("ashlar", x - 5.5, y, z - 5.5, x + 5.5, y + 1.2, z + 5.5, col(0x7a7068), SKIP.ny);
  B.boxMM("ashlar", x - 4.3, y + 1.2, z - 4.3, x + 4.3, y + 7.5, z + 4.3, granite, 0);
  B.boxMM("trim", x - 4.6, y + 7.5, z - 4.6, x + 4.6, y + 8.3, z + 4.6, granite, 0);
  for (let f = 0; f < 4; f++) { B.save(); B.translate(x, y + 4.3, z); B.rotateY(f * Math.PI / 2); B.box("gilt", 0, 0, 4.32, 5, 4, 0.1, bronze, 0); B.restore(); }
  B.lathe("stone", [[2.1, 0], [2.0, 2], [1.9, 14], [1.75, 26], [1.6, 30]], 20, x, y + 8.3, z, granite);
  B.lathe("trim", [[1.75, 0], [2.1, 0.5], [2.6, 1.5], [1.8, 2.2]], 16, x, y + 38.3, z, bronze);
  B.cyl("stone", x, y + 42, z, 1.6, 1.6, 3.2, 12, bronze);
  // the angel with a cross
  B.geom("iron", latheGeo([[0.001, 0], [0.7, 0.3], [0.5, 2], [0.4, 3.2], [0.3, 3.8], [0.001, 4.1]], 8), bronze, new THREE.Matrix4().makeTranslation(x, y + 43.6, z));
  B.box("iron", x + 0.3, y + 48.5, z + 0.5, 0.18, 5, 0.18, bronze, 0);
  B.box("iron", x + 0.3, y + 50, z + 0.5, 1.6, 0.18, 0.18, bronze, 0);
  for (const s of [-1, 1]) B.boxRotZ("iron", x + s * 0.9, y + 46.6, z - 0.3, 1.8, 1.0, 0.1, s * 0.5, bronze, 0);
}
// General Staff building: curved facade with a triumphal arch topped by a chariot; faces +z
export function generalStaffArch(B, x, y, z, o = {}) {
  const c = col(0xc49a58), trim = col(0xe8e0cc), R = 160, span = 1.05;
  B.save(); B.translate(x, y, z);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a0 = -span / 2 + (span * i) / n, a1 = -span / 2 + (span * (i + 1)) / n;
    if (Math.abs((a0 + a1) / 2) < span / (n * 1.1)) continue;
    const p0 = [Math.sin(a0) * R, R - Math.cos(a0) * R], p1 = [Math.sin(a1) * R, R - Math.cos(a1) * R];
    const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, ang = (a0 + a1) / 2;
    B.save(); B.translate(mx, 0, mz); B.rotateY(-ang);
    const wseg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.1;
    B.boxMM("plaster", -wseg / 2, 0, -16, wseg / 2, 21, 0, c, SKIP.ny);
    for (let k = 0; k < 3; k++) for (const wy of [2, 8, 14]) winQuad(B, -wseg / 3 + (k * wseg) / 3, wy, 0.02, 1.3, 2.6, 0, { type: "T", variant: 1, frameC: 0xe8e0d0 });
    B.boxMM("trim", -wseg / 2, 20.2, -0.2, wseg / 2, 21, 0.7, trim, 0);
    B.restore();
  }
  // the arch
  B.boxMM("ashlar", -11, 0, -17, 11, 28, 1.5, c, SKIP.ny);
  B.archPane("glass", 0, 0, 1.52, 9, 11, 4.5, shade(0x0a0a0a, 1));
  B.boxMM("ashlar", -4.5, 0, -17, 4.5, 15.5, 1.51, shade(0x1a1816, 1), 0);
  for (const s of [-1, 1]) for (const k of [0, 1]) B.cyl("stone", s * (6.5 + k * 2.4), 10, 2.3, 0.6, 0.55, 20, 10, trim);
  B.boxMM("trim", -12, 26, -0.5, 12, 28.5, 3, trim, 0);
  // chariot of Victory (quadriga) in dark bronze
  const bz = col(0x3e3a30);
  B.boxMM("iron", -4, 28.5, -2, 4, 30, 2, bz, 0);
  for (let i = 0; i < 6; i++) { const hx = -3.5 + i * 1.4; B.geom("iron", latheGeo([[0.001, 0], [0.3, 0.2], [0.35, 1.2], [0.2, 2.2], [0.001, 2.6]], 6), bz, new THREE.Matrix4().makeTranslation(hx, 30, 1.2)); }
  B.geom("iron", latheGeo([[0.001, 0], [0.5, 0.3], [0.4, 2.5], [0.25, 3.5], [0.001, 3.9]], 8), bz, new THREE.Matrix4().makeTranslation(0, 30, -0.8));
  B.restore();
}
export function admiralty(B, x, y, z, o = {}) {
  const c = col(0xd0b070), trim = col(0xe8e0cc);
  B.boxMM("plaster", x - 60, y, z - 20, x + 60, y + 18, z, c, SKIP.ny);
  B.boxMM("plaster", x - 11, y, z - 20, x + 11, y + 24, z + 1, shade(c, 1.03), SKIP.ny);
  B.archPane("glass", x, y, z + 1.02, 8, 7, 4, shade(0x0c0c0c, 1));
  // the tower: colonnaded stage, attic, gilded dome and the needle with its ship
  B.boxMM("plaster", x - 8, y + 24, z - 18, x + 8, y + 38, z - 2, c, 0);
  colonnadeRing(B, x, y + 38, z - 10, 7.5, 8, 16, trim);
  B.cyl("plaster", x, y + 42, z - 10, 6.5, 6.5, 8, 16, c);
  B.lathe("gilt", [[5.5, 0], [4.5, 3], [2, 6], [0.8, 8]], 16, x, y + 46, z - 10, col(GILT));
  B.lathe("gilt", [[0.8, 0], [0.5, 8], [0.25, 20], [0.02, 26]], 8, x, y + 54, z - 10, col(GILT));
  B.box("gilt", x, y + 80.5, z - 10, 0.1, 1.2, 1.8, col(GILT), 0);
}
export function stIsaac(B, x, y, z, o = {}) {
  const c = col(0x9a948a), gilt = col(GILT);
  B.boxMM("ashlar", x - 32, y, z - 45, x + 32, y + 32, z + 45, c, SKIP.ny);
  for (const f of [0, 1, 2, 3]) { B.save(); B.translate(x, y, z); B.rotateY(f * Math.PI / 2); const hw = f % 2 ? 32 : 45; colonnade(B, -18, 18, hw + 6, 3, 17, 8, { color: 0x8a6a60 }); B.prismX("ashlar", [[20.6, hw + 8], [27, hw + 2], [20.6, hw - 2]].map(([a, b]) => [a, b]), -20, 20, c, 3); B.restore(); }
  B.cyl("ashlar", x, y + 38, z, 21, 22, 12, 32, c);
  colonnadeRing(B, x, y + 32, z, 24, 12, 24, col(0x8a6a60));
  domeDrum(B, x, y + 44, z, 20, { drumH: 5, domeH: 20, color: c, lead: GILT, domeRole: "gilt", lantern: true, windows: 12 });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { B.cyl("ashlar", x + dx * 26, y + 36, z + dz * 38, 3.5, 3.5, 8, 8, c); domeDrum(B, x + dx * 26, y + 40, z + dz * 38, 3.6, { drumH: 0, domeH: 4, domeRole: "gilt", lead: GILT, color: c }); }
}
export function peterPaul(B, x, y, z, o = {}) {
  const c = col(0xd8c49a);
  B.boxMM("plaster", x - 15, y, z - 60, x + 15, y + 18, z, c, SKIP.ny);
  B.boxMM("plaster", x - 9, y, z - 4, x + 9, y + 30, z + 8, c, SKIP.ny);
  B.boxMM("plaster", x - 7, y + 30, z - 2, x + 7, y + 42, z + 6, shade(c, 1.03), SKIP.ny);
  B.boxMM("plaster", x - 5, y + 42, z, x + 5, y + 52, z + 4, shade(c, 1.05), SKIP.ny);
  B.lathe("gilt", [[4, 0], [3, 4], [1.2, 10], [0.6, 22], [0.25, 50], [0.02, 70]], 8, x, y + 52, z + 2, col(GILT));
  B.box("gilt", x, y + 118, z + 2, 0.12, 2.5, 1.2, col(GILT), 0);
}

// ---------------------------------------------------------------- Munich (Odeonsplatz)
// Feldherrnhalle: open loggia of three great arches on a stepped podium, with bronze lions; faces +z
export function feldherrnhalle(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xcfc6b2);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  const W = 33, D = 17, H = 20;
  // podium steps
  for (let k = 0; k < 6; k++) B.boxMM("ashlar", -W / 2 - 1 + k * 0.1, 0, -D + 1, W / 2 + 1 - k * 0.1, 0.25 * (k + 1), 1.8 + 3 - k * 0.6, shade(c, 0.95), SKIP.ny);
  // front arcade (three arches) and side arches
  arcade(B, -W / 2, W / 2, 0, 1.5, 3, H - 4, { color: c, t: 1.6, pier: 3.2, spring: 8.5 });
  for (const s of [-1, 1]) {
    B.save(); B.translate(s * W / 2, 1.5, -D / 2 + 0.8); B.rotateY(s * Math.PI / 2);
    arcade(B, -D / 2 + 0.8, D / 2 - 0.8, 0.8, 0, 1, H - 4, { color: c, t: 1.6, pier: 4, spring: 8.5 });
    B.restore();
  }
  B.boxMM("ashlar", -W / 2, 1.5, -D, W / 2, H - 2.5, -D + 1.5, shade(c, 0.8), 0);
  // rich cornice, balustrade
  B.boxMM("trim", -W / 2 - 0.6, H - 2.5, -D, W / 2 + 0.6, H - 1.5, 0.9, c, 0);
  B.boxMM("trim", -W / 2 - 0.4, H - 1.5, -D, W / 2 + 0.4, H - 1.1, 0.5, c, 0);
  for (let xx = -W / 2 + 0.4; xx < W / 2; xx += 0.5) B.box("trim", xx, H - 0.6, 0.1, 0.2, 0.9, 0.2, c, 0);
  B.boxMM("trim", -W / 2, H, -D, W / 2, H + 0.3, 0.4, c, 0);
  B.prismX("zinc", [[H, -0.3], [H + 3, -D / 2], [H, -D + 0.3]], -W / 2, W / 2, col(0x5a6a62), 3);
  // statues inside the arches and two lions on plinths at the steps
  for (const s of [-1, 1]) {
    B.boxMM("ashlar", s * 8 - 1.2, 1.5, -4, s * 8 + 1.2, 3.3, -1.5, c, 0);
    B.geom("iron", latheGeo([[0.001, 0], [0.6, 0.3], [0.5, 1.4], [0.35, 2.4], [0.25, 2.9], [0.001, 3.2]], 8), col(0x3a3a30), new THREE.Matrix4().makeTranslation(s * 8, 3.3, -2.7));
    const lx = s * 6, lz = 3.4;
    B.boxMM("ashlar", lx - 1.2, 0, lz - 2, lx + 1.2, 1.6, lz + 1.2, shade(c, 0.95), 0);
    lion(B, lx, 1.6, lz - 0.4, s);
  }
  B.restore();
}
function lion(B, x, y, z, s) {
  const bz = col(0x3a3830);
  B.save(); B.translate(x, y, z); B.rotateY(s * 0.3);
  B.geom("iron", new THREE.SphereGeometry(0.55, 10, 8), bz, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.6, -0.5), new THREE.Quaternion(), new THREE.Vector3(0.9, 0.8, 1.6)));
  B.geom("iron", new THREE.SphereGeometry(0.5, 10, 8), bz, new THREE.Matrix4().compose(new THREE.Vector3(0, 1.1, 0.35), new THREE.Quaternion(), new THREE.Vector3(1.1, 1.1, 0.9)));
  B.geom("iron", new THREE.SphereGeometry(0.28, 8, 6), bz, new THREE.Matrix4().compose(new THREE.Vector3(0, 1.1, 0.8), new THREE.Quaternion(), new THREE.Vector3(1, 0.9, 1)));
  for (const k of [-1, 1]) B.box("iron", k * 0.3, 0.35, 0.45, 0.22, 0.7, 0.25, bz, 0);
  B.restore();
}
// Theatinerkirche (St. Kajetan): ochre baroque/rococo facade in two orders with volutes and a curved
// gable, twin towers with scrolled top stages and bulbous caps, the high dome behind; facade faces +z
export function theatinerkirche(B, x, y, z, o = {}) {
  const c = col(0xc9a256), trim = col(0xe6dcc4), dark = col(0x2a2016), lead = col(0x5a6a60);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  // nave and choir behind the front
  B.boxMM("plaster", -12, 0, -72, 12, 25, -2, c, SKIP.ny);
  roofAlongZ(B, "slate", 0, 25, -2, -72, 24, 9, col(0x4a4e50));
  // lower order
  B.boxMM("plaster", -14, 0, -3, 14, 16, 0, c, SKIP.ny);
  B.boxMM("rustic", -14.2, 0, -3, 14.2, 0.9, 0.3, shade(trim, 0.85), SKIP.ny);
  for (const px of [-13, -10.2, 10.2, 13]) { B.box("trim", px, 8, 0.3, 1.2, 14.2, 0.6, trim, 0); B.box("trim", px, 15.3, 0.45, 1.5, 0.9, 0.9, trim, 0); B.box("trim", px, 1.3, 0.4, 1.5, 0.8, 0.8, trim, 0); }
  for (const px of [-3.6, 3.6]) { B.cyl("stone", px, 1 + 6.5, 0.9, 0.55, 0.48, 13, 12, trim); B.box("trim", px, 14.4, 0.9, 1.4, 0.8, 1.4, trim, 0); }
  B.archPane("panel", 0, 0, 0.02, 4.2, 5.8, 2.1, dark);
  B.save(); B.translate(0, 5.8, 0.03); B.geom("trim", archRingGeo(4.2, 2.1, 0.5, 0.2, 12), trim); B.restore();
  B.boxMM("trim", -5, 9.6, -0.1, 5, 10.4, 1.3, trim, 0);
  pedimentTri(B, -5, 5, 10.4, 1.0, trim);
  for (const s2 of [-1, 1]) {
    // niches with statues
    const nx = s2 * 6.9;
    B.archPane("trim", nx, 3.2, 0.02, 1.9, 3.8, 0.95, shade(c, 0.55));
    B.geom("iron", latheGeo([[0.001, 0], [0.42, 0.2], [0.38, 1.5], [0.3, 2.6], [0.22, 3.0], [0.001, 3.3]], 8), col(0xd8d0bc), new THREE.Matrix4().makeTranslation(nx, 3.3, -0.05));
    B.archPane("glass", nx, 10.8, 0.02, 1.6, 2.4, 0.8, shade(0x14181c, 1));
  }
  B.boxMM("trim", -14.6, 16, -3, 14.6, 17.4, 1.2, trim, 0);
  B.boxMM("trim", -14.9, 17.4, -3, 14.9, 17.8, 1.5, trim, 0);
  // upper order with a great window, volutes and a curved gable carrying the arms
  B.boxMM("plaster", -8, 17.8, -3, 8, 31, 0, c, 0);
  for (const px of [-7.3, -4.6, 4.6, 7.3]) B.box("trim", px, 24.4, 0.25, 1.0, 13, 0.5, trim, 0);
  B.archPane("glass", 0, 20, 0.02, 3.4, 5.5, 1.7, shade(0x12161a, 1));
  B.save(); B.translate(0, 25.5, 0.03); B.geom("trim", archRingGeo(3.4, 1.7, 0.4, 0.15, 12), trim); B.restore();
  for (const s2 of [-1, 1]) {
    // volute scroll: a quarter-round slab with a curl at its foot
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI / 2, a2 = ((k + 1) / 8) * Math.PI / 2, R = 5.2;
      const p0 = [s2 * (8 + Math.sin(a) * R), 17.8 + Math.cos(a) * R, -1.2], p1 = [s2 * (8 + Math.sin(a2) * R), 17.8 + Math.cos(a2) * R, -1.2];
      B.beam("plaster", [s2 * 8, p0[1], -1.2], [s2 * 8, p1[1], -1.2], 0.2, c);
      B.beam("trim", p0, p1, 0.55, trim, 2.6);
    }
    B.cyl("trim", s2 * 13.1, 18.4, -1.2, 0.7, 0.7, 2.6, 12, trim);
  }
  B.boxMM("trim", -8.6, 31, -3, 8.6, 32, 1.0, trim, 0);
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI, a2 = -Math.PI / 2 + ((k + 1) / 10) * Math.PI; B.beam("trim", [Math.sin(a) * 8, 32 + Math.cos(a) * 3.6, 0.3], [Math.sin(a2) * 8, 32 + Math.cos(a2) * 3.6, 0.3], 0.6, trim, 1.2); }
  B.tri("plaster", [-7.8, 32, -0.2], [7.8, 32, -0.2], [0, 35.4, -0.2], c);
  B.cyl("gilt", 0, 33.2, 0.4, 1.3, 1.3, 0.2, 16, col(0xc8b070));
  // towers
  for (const s2 of [-1, 1]) {
    const tx = s2 * 18;
    B.boxMM("plaster", tx - 4, 0, -6, tx + 4, 44, 1.2, c, SKIP.ny);
    for (const yy of [16, 29, 44]) B.boxMM("trim", tx - 4.4, yy, -6.4, tx + 4.4, yy + 0.9, 1.6, trim, 0);
    for (const px of [-3.5, 3.5]) B.box("trim", tx + px, 22, 1.3, 0.9, 44, 0.3, trim, 0);
    B.archPane("glass", tx, 7, 1.22, 1.6, 3.2, 0.8, shade(0x14181c, 1));
    B.archPane("glass", tx, 19.5, 1.22, 1.8, 5, 0.9, shade(0x14181c, 1));
    B.archPane("trim", tx, 33, 1.22, 2.8, 6.8, 1.4, col(0x0c0c0c));
    // scrolled top stage: four corner volutes around a smaller drum, bulbous cap and lantern
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.boxRotZ("trim", tx + dx * 3.4, 46.2, -2.4 + dz * 3.4, 0.8, 3.6, 0.8, dx * 0.35, trim, 0);
    B.cyl("plaster", tx, 47.5, -2.4, 3, 3.2, 6, 12, c);
    B.lathe("zinc", [[3.4, 0], [3.6, 1.2], [2.8, 3], [1.2, 4.2], [0.9, 4.6]], 12, tx, 50.5, -2.4, lead);
    B.cyl("plaster", tx, 56, -2.4, 0.9, 0.9, 1.8, 8, c);
    B.lathe("zinc", onionProfile(1.2, 3), 10, tx, 56.9, -2.4, lead);
    B.lathe("gilt", [[0.05, 0], [0.15, 0.3], [0.03, 1.4]], 6, tx, 59.9, -2.4, col(GILT));
  }
  // drum and dome over the crossing
  domeDrum(B, 0, 25, -46, 9.5, { drumH: 13, domeH: 10, lead: 0x5a6a60, color: c, windows: 8, lantern: true, ribs: 8 });
  B.restore();
}
function pedimentTri(B, x0, x1, y, z, c) {
  const pw = x1 - x0, cx = (x0 + x1) / 2, ap = pw * 0.22;
  B.triFacing("trim", [x0, y, z], [x1, y, z], [cx, y + ap, z], [0, 0, 1], c);
  B.boxRotZ("trim", cx - pw / 4, y + ap / 2, z + 0.2, Math.hypot(pw / 2, ap) + 0.4, 0.5, 0.8, Math.atan2(ap, pw / 2), c, 0);
  B.boxRotZ("trim", cx + pw / 4, y + ap / 2, z + 0.2, Math.hypot(pw / 2, ap) + 0.4, 0.5, 0.8, -Math.atan2(ap, pw / 2), c, 0);
}

// ---------------------------------------------------------------- Salonica, Jerusalem, Medina
export function whiteTower(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xdcd6c8);
  B.cyl("ashlar", x, y + 13.5, z, 11.5, 11.8, 27, 28, c);
  for (let tier = 0; tier < 5; tier++) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + tier; B.save(); B.translate(x + Math.sin(a) * 11.62, y + 4 + tier * 5, z + Math.cos(a) * 11.62); B.rotateY(a); B.face("glass", 0, 0.5, 0, 0.3, 0, 0, 0, 0.6, 0, shade(0x0e0e10, 1)); B.restore(); }
  B.cyl("ashlar", x, y + 27.5, z, 12.2, 12.2, 1, 28, shade(c, 1.03));
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; B.box("ashlar", x + Math.sin(a) * 11.9, y + 28.6, z + Math.cos(a) * 11.9, 1.2, 1.2, 0.8, c, 0); }
  B.cyl("ashlar", x, y + 30.5, z, 4.6, 4.6, 6, 16, shade(c, 1.02));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; B.box("ashlar", x + Math.sin(a) * 4.4, y + 34, z + Math.cos(a) * 4.4, 0.9, 1, 0.6, c, 0); }
}
// Jaffa Gate: L-shaped gate tower in the crenellated wall, the 1898 breach beside it, and the
// Ottoman clock tower of 1907 (removed in 1922). Wall runs along X, outside facing +z.
export function jaffaGate(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xc8b48c);
  B.save(); B.translate(x, y, z);
  cityWall(B, [[-120, 0], [-14, 0]], 12, { color: 0xc8b48c, t: 3 });
  cityWall(B, [[10, 0], [26, 0], [30, -6], [120, -8]], 12, { color: 0xc8b48c, t: 3 });
  // gate tower
  B.boxMM("ashlar", -14, 0, -10, -2, 17, 3, c, SKIP.ny);
  for (let xx = -13.4; xx < -2; xx += 1.6) B.box("ashlar", xx, 17.5, 2.6, 0.8, 1, 0.8, c, 0);
  B.save(); B.translate(-8, 0, 3.01); B.archPane("panel", 0, 0, 0, 3.6, 4.6, 1.8, shade(0x1a1612, 1)); B.restore();
  B.save(); B.translate(-8, 4.6, 3.02); B.geom("trim", archRingGeo(3.6, 1.8, 0.5, 0.15, 10), shade(c, 1.05)); B.restore();
  // the breach: a road runs through the gap between x = -2 and 10; the clock tower on the gate
  if (o.clock !== false) {
    const cx = -8, cz = -4;
    B.boxMM("ashlar", cx - 2, 17, cz - 2, cx + 2, 27, cz + 2, col(0xd4c4a0), 0);
    B.boxMM("trim", cx - 2.4, 27, cz - 2.4, cx + 2.4, 27.5, cz + 2.4, col(0xd8ccae), 0);
    B.boxMM("ashlar", cx - 1.6, 27.5, cz - 1.6, cx + 1.6, 31, cz + 1.6, col(0xd4c4a0), 0);
    for (let f = 0; f < 4; f++) { B.save(); B.translate(cx, 29.2, cz); B.rotateY(f * Math.PI / 2); B.cyl("paper", 0, 0, 1.62, 1.1, 1.1, 0.05, 20, col(0xe8e0cc)); B.restore(); }
    B.lathe("lead", domeProfile(1.8, 1.8, 6), 12, cx, 31, cz, col(LEAD));
    B.cyl("gilt", cx, 33.2, cz, 0.05, 0.05, 1.2, 6, col(GILT));
  }
  // Tower of David (citadel) with its minaret, to the right inside the walls
  B.boxMM("ashlar", 28, 0, -30, 48, 20, -12, shade(c, 0.95), SKIP.ny);
  minaret(B, 44, 20, -16, 16, { r: 1.2, color: 0xc8b48c, balconies: 1 });
  B.restore();
}
export function domeOfTheRock(B, x, y, z, o = {}) {
  const tile = col(0x5a6a7a), lead = col(o.lead ?? 0x4e5458);
  B.save(); B.translate(x, y, z);
  const R = 26;
  B.geom("ashlar", new THREE.CylinderGeometry(R, R, 11, 8, 1).rotateY(Math.PI / 8), tile, new THREE.Matrix4().makeTranslation(0, 5.5, 0));
  for (let f = 0; f < 8; f++) { const a = (f / 8) * Math.PI * 2 + Math.PI / 4; for (let k = -2; k <= 2; k++) { B.save(); B.rotateY(a); B.archPane("glass", k * 3.8, 5, R * Math.cos(Math.PI / 8) + 0.02, 1.2, 2.2, 0.6, shade(0x16181c, 1)); B.restore(); } }
  B.cyl("ashlar", 0, 11 + 4, 0, 11.5, 11.5, 8, 24, tile);
  B.lathe("lead", [[11.2, 0], [11.4, 3], [10.5, 8], [7, 13.5], [2, 16.5], [0.02, 17]], 24, 0, 19, 0, lead);
  B.lathe("gilt", [[0.1, 0], [0.25, 0.5], [0.05, 2.5]], 6, 0, 35.8, 0, col(GILT));
  B.boxMM("rubble", -60, -1.5, -60, 60, 0, 60, col(0xb8a888), SKIP.ny);
  B.restore();
}
// The Prophet's Mosque at Medina (as in 1916): walled precinct, the Green Dome, five minarets
export function prophetsMosque(B, x, y, z, o = {}) {
  const c = col(0xd8ccb4);
  B.save(); B.translate(x, y, z);
  B.boxMM("ashlar", -50, 0, -40, 50, 11, 60, c, SKIP.ny);
  for (let i = 0; i < 25; i++) domeDrum(B, -48 + i * 4, 11, -30, 1.8, { drumH: 0, domeH: 1.6, color: c, finial: false, lead: 0xc8c0ac, domeRole: "plaster" });
  B.cyl("ashlar", 18, 13, -26, 7.5, 7.5, 5, 16, c);
  domeDrum(B, 18, 15, -26, 7, { drumH: 1, domeH: 8, color: c, lead: 0x3e6a4a, domeRole: "plaster", crescent: true, windows: 8 });
  for (const [mx, mz, h] of [[-50, -40, 48], [50, -40, 50], [-50, 60, 44], [50, 60, 44], [30, -40, 52]]) minaret(B, mx, 0, mz, h, { r: 1.8, color: 0xd8ccb4 });
  B.restore();
}

// ---------------------------------------------------------------- Vienna, Berlin, Paris, Sarajevo
export function stephansdom(B, x, y, z, o = {}) {
  const c = col(0x8a8274), roof = col(0x5a4e3a);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  B.boxMM("ashlar", -18, 0, -107, 18, 26, 0, c, SKIP.ny);
  roofAlongZ(B, "tile", 0, 26, 0.5, -107.5, 36, 34, roof, 0.6);
  // south tower (Steffl): 136 m Gothic spire
  const tx = 20, tz = -45;
  B.boxMM("ashlar", tx - 7, 0, tz - 7, tx + 7, 40, tz + 7, c, SKIP.ny);
  B.lathe("ashlar", [[7.5, 0], [6.5, 20], [5, 40], [3, 65], [1.2, 85], [0.05, 96]], 8, tx, 40, tz, shade(c, 0.95));
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; B.lathe("ashlar", [[0.6, 0], [0.3, 6], [0.02, 10]], 5, tx + Math.sin(a) * 6.6, 42 + (k % 2) * 8, tz + Math.cos(a) * 6.6, c); }
  // west front with the two Heathen Towers
  for (const s of [-1, 1]) { B.boxMM("ashlar", s * 10 - 4, 0, -4, s * 10 + 4, 66, 4, c, SKIP.ny); B.lathe("slate", domeProfile(4, 6, 6), 8, s * 10, 66, 0, col(0x4a5a50)); }
  B.restore();
}
export function reichstag(B, x, y, z, o = {}) {
  const c = col(0x9a948a);
  B.boxMM("ashlar", x - 68, y, z - 45, x + 68, y + 28, z + 45, c, SKIP.ny);
  colonnade(B, x - 18, x + 18, z + 48, y + 6, 18, 6, { color: 0x9a948a });
  B.prismX("ashlar", [[24, z + 51], [31, z + 45], [24, z + 42]].map(([a, b]) => [a + y, b]), x - 20, x + 20, c, 3);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { B.boxMM("ashlar", x + dx * 62 - 8, y, z + dz * 40 - 8, x + dx * 62 + 8, y + 42, z + dz * 40 + 8, shade(c, 1.03), SKIP.ny); B.lathe("zinc", [[8.5, 0], [6, 3], [2, 6], [0.3, 9]], 4, x + dx * 62, y + 42, z + dz * 40, col(0x5a6a62)); }
  // steel-and-glass cupola
  B.boxMM("ashlar", x - 18, y + 28, z - 18, x + 18, y + 36, z + 18, c, 0);
  B.lathe("zinc", [[18, 0], [16, 8], [10, 16], [3, 20], [0.2, 22]], 4, x, y + 36, z, col(0x6a7a80));
  B.cyl("iron", x, y + 60, z, 0.6, 0.1, 4, 6, col(0x4a4a44));
}
export function eiffel(B, x, y, z, o = {}) {
  const iron = col(0x4a4238);
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const W0 = 62, L1 = 57, W1 = 34, L2 = 115, W2 = 16, top = 276;
  for (const [sx, sz] of legs) {
    for (const [ya, yb, wa, wb, t] of [[0, L1, W0, W1 + 8, 5], [L1, L2, W1, W2 + 2, 3.2], [L2, top, W2, 3, 2]]) {
      for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const a = [x + sx * wa / 2 + ox * t / 2, y + ya, z + sz * wa / 2 + oz * t / 2], b = [x + sx * (wb / 2) * (yb === top ? 0.2 : 1) + ox * t / 3, y + yb, z + sz * (wb / 2) * (yb === top ? 0.2 : 1) + oz * t / 3];
        B.beam("iron", a, b, 0.7, iron);
      }
      // lattice bracing on each leg segment
      for (let k = 0; k < 6; k++) {
        const u0 = k / 6, u1 = (k + 1) / 6;
        const w0 = lerp(wa, wb, u0), w1 = lerp(wa, wb, u1);
        B.beam("iron", [x + sx * w0 / 2 - t / 2, y + lerp(ya, yb, u0), z + sz * w0 / 2], [x + sx * w1 / 2 + t / 2, y + lerp(ya, yb, u1), z + sz * w1 / 2], 0.3, iron);
      }
    }
  }
  // arches under the first platform
  for (let f = 0; f < 4; f++) { B.save(); B.translate(x, y, z); B.rotateY(f * Math.PI / 2); for (let k = 0; k < 9; k++) { const a0 = (k / 9) * Math.PI, a1 = ((k + 1) / 9) * Math.PI; B.beam("iron", [-Math.cos(a0) * 22, 20 + Math.sin(a0) * 22, W0 / 2 - 6], [-Math.cos(a1) * 22, 20 + Math.sin(a1) * 22, W0 / 2 - 6], 0.8, iron); } B.restore(); }
  B.boxMM("iron", x - W1 / 2 - 4, y + L1, z - W1 / 2 - 4, x + W1 / 2 + 4, y + L1 + 4, z + W1 / 2 + 4, iron, 0);
  B.boxMM("iron", x - W2 / 2 - 1.5, y + L2, z - W2 / 2 - 1.5, x + W2 / 2 + 1.5, y + L2 + 2.5, z + W2 / 2 + 1.5, iron, 0);
  B.boxMM("iron", x - 3, y + top - 20, z - 3, x + 3, y + top - 15, z + 3, iron, 0);
  B.cyl("iron", x, y + top + 12, z, 0.5, 0.2, 24, 6, iron);
}
export function invalides(B, x, y, z, o = {}) {
  const c = col(0xc8bea8);
  B.boxMM("ashlar", x - 30, y, z - 30, x + 30, y + 26, z + 30, c, SKIP.ny);
  B.cyl("ashlar", x, y + 36, z, 14, 14.5, 20, 24, c);
  colonnadeRing(B, x, y + 26, z, 15.5, 18, 20, c);
  domeDrum(B, x, y + 46, z, 13, { drumH: 3, domeH: 16, color: c, lead: GILT, domeRole: "gilt", lantern: true, windows: 12, ribs: 12 });
}
export function notreDame(B, x, y, z, o = {}) {
  const c = col(0xb8ae98);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  B.boxMM("ashlar", -12, 0, -120, 12, 33, 0, c, SKIP.ny);
  roofAlongZ(B, "slate", 0, 33, 0.5, -120, 24, 10, col(0x4a4e50));
  for (const s of [-1, 1]) B.boxMM("ashlar", s * 14 - 7, 0, -6, s * 14 + 7, 69, 2, c, SKIP.ny);
  B.boxMM("ashlar", -8, 0, -6, 8, 45, 1.5, c, SKIP.ny);
  B.cyl("glass", 0, 26, 1.52, 5, 5, 0.05, 24, shade(0x14181c, 1));
  for (const px of [-14, 0, 14]) B.archPane("panel", px, 0, 2.02, 5, 6, 2.5, shade(0x2a221a, 1));
  spire(B, 0, 43, -55, 5, 45, { color: 0x4a5250 });
  B.restore();
}
// Sarajevo City Hall (Vijećnica): pseudo-Moorish, striped ochre and red, horseshoe windows; faces +z
export function vijecnica(B, x, y, z, o = {}) {
  const a = col(0xd8b88a), b = col(0x9a5a44);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  B.boxMM("plaster", -20, 0, -30, 20, 20, 0, a, SKIP.ny);
  for (let k = 0; k < 10; k++) B.boxMM("plaster", -20.02, 1 + k * 1.9, -30, 20.02, 1.6 + k * 1.9, 0.02, b, 0);
  for (let tier = 0; tier < 3; tier++) for (let i = -3; i <= 3; i++) B.archPane("glass", i * 5.2, 2 + tier * 6, 0.05, 2.2, 3, 1.3, shade(0x14181c, 1));
  for (let xx = -19.5; xx < 20; xx += 1.2) B.box("trim", xx, 20.6, -0.2, 0.6, 1.2, 0.4, a, 0);
  B.cyl("plaster", 0, 23, -15, 8, 8, 6, 8, a);
  domeDrum(B, 0, 26, -15, 7.5, { drumH: 0, domeH: 6, lead: 0x5a6a62, color: a, windows: 0 });
  for (const s of [-1, 1]) { B.cyl("plaster", s * 19.5, 24, -0.5, 1.6, 1.6, 8, 8, a); B.lathe("lead", onionProfile(1.8, 3), 8, s * 19.5, 28, -0.5, col(0x5a6a62)); }
  B.restore();
}
// Provincial town hall (Hôtel de ville / mairie): stone, slate roof, a belfry with a clock; faces +z
export function townHall(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xb8ae98);
  B.save(); B.translate(x, y, z); B.rotateY(o.rot ?? 0);
  addBuilding(B, { style: o.style ?? "vienna", w: o.w ?? 26, d: 14, floors: 3, seed: 77, night: o.night, grand: true, shop: false, color: o.color ?? 0xbeb49c, roof: "hip", litChance: o.night ? 0.8 : 0 });
  const H = 14.5;
  B.boxMM("ashlar", -2.2, H + 3, -9, 2.2, H + 9, -4.6, c, 0);
  for (let f = 0; f < 4; f++) { B.save(); B.translate(0, H + 7, -6.8); B.rotateY(f * Math.PI / 2); B.cyl(o.night ? "glow:1.6" : "paper", 0, 0, 2.21, 1.2, 1.2, 0.05, 20, o.night ? 0xffd8a0 : 0xe8e0cc); B.restore(); }
  B.lathe("slate", [[3, 0], [2.4, 1.5], [1.2, 3.5], [0.02, 7]], 8, 0, H + 9, -6.8, col(0x4a4e52));
  // flagpole over the door
  B.beam("iron", [0, 5.2, 0.2], [0, 8.2, 2.2], 0.06, col(0x2a2a2a));
  B.restore();
}
export function clockTower(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0xc8bca4), h = o.h ?? 24, w = o.w ?? 4;
  B.boxMM("ashlar", x - w / 2, y, z - w / 2, x + w / 2, y + h, z + w / 2, c, SKIP.ny);
  for (let f = 0; f < 4; f++) { B.save(); B.translate(x, y + h - 2.5, z); B.rotateY(f * Math.PI / 2); B.cyl("paper", 0, 0, w / 2 + 0.02, w * 0.33, w * 0.33, 0.05, 20, col(0xe8e0cc)); B.restore(); }
  B.lathe("lead", o.onion ? onionProfile(w * 0.6, w * 1.2) : [[w * 0.72, 0], [w * 0.4, w * 0.6], [0.02, w * 1.4]], 8, x, y + h, z, col(0x4a5250));
}
// monument column / statue on a pedestal (generic square monument)
export function columnMonument(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0x9a948a), bz = col(0x3a3a30), h = o.h ?? 20;
  for (let k = 0; k < 3; k++) B.boxMM("ashlar", x - 4 + k * 0.6, y + k * 0.4, z - 4 + k * 0.6, x + 4 - k * 0.6, y + (k + 1) * 0.4, z + 4 - k * 0.6, c, SKIP.ny);
  B.boxMM("ashlar", x - 2, y + 1.2, z - 2, x + 2, y + 5, z + 2, c, 0);
  B.boxMM("trim", x - 2.3, y + 5, z - 2.3, x + 2.3, y + 5.5, z + 2.3, c, 0);
  B.lathe("stone", [[1, 0], [0.95, h * 0.3], [0.85, h]], 16, x, y + 5.5, z, c);
  B.box("trim", x, y + 5.5 + h + 0.3, z, 2.2, 0.6, 2.2, c, 0);
  B.geom("iron", latheGeo([[0.001, 0], [0.5, 0.2], [0.45, 1.3], [0.32, 2.2], [0.22, 2.7], [0.001, 3.0]], 8), bz, new THREE.Matrix4().makeTranslation(x, y + 6.1 + h, z));
}
export function obelisk(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0x8a7a6a), h = o.h ?? 22;
  B.boxMM("ashlar", x - 2.5, y, z - 2.5, x + 2.5, y + 3, z + 2.5, c, SKIP.ny);
  B.lathe("stone", [[1.4, 0], [1.0, h], [0.02, h + 1.6]], 4, x, y + 3, z, c);
}
// equestrian statue on a tall pedestal
export function equestrian(B, x, y, z, o = {}) {
  const c = col(o.color ?? 0x9a948a), bz = col(0x3a3830);
  B.boxMM("ashlar", x - 2.2, y, z - 4, x + 2.2, y + 4.5, z + 4, c, SKIP.ny);
  B.boxMM("trim", x - 2.5, y + 4.5, z - 4.3, x + 2.5, y + 5, z + 4.3, c, 0);
  B.save(); B.translate(x, y + 5, z); B.rotateY(o.rot ?? 0);
  B.geom("iron", new THREE.SphereGeometry(0.8, 10, 8), bz, new THREE.Matrix4().compose(new THREE.Vector3(0, 1.8, 0), new THREE.Quaternion(), new THREE.Vector3(0.75, 0.85, 1.9)));
  B.beam("iron", [0, 2.2, 1.2], [0, 3.1, 2.0], 0.45, bz);
  B.box("iron", 0, 3.2, 2.25, 0.35, 0.4, 0.8, bz, 0);
  for (const [lx, lz] of [[-0.35, 1.1], [0.35, 1.1], [-0.35, -1.1], [0.35, -1.1]]) B.box("iron", lx, 0.7, lz, 0.18, 1.5, 0.2, bz, 0);
  B.geom("iron", latheGeo([[0.001, 0], [0.35, 0.1], [0.3, 0.9], [0.18, 1.3], [0.001, 1.5]], 6), bz, new THREE.Matrix4().makeTranslation(0, 2.4, -0.1));
  B.restore();
}
