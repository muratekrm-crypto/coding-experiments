// Procedural period architecture: facades, streets and city skylines.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, ellipsoid, merge, cached } from "./figures.js";
import { M, mesh, textTexture } from "./props.js";
import { rng, clamp, lerp, DEG } from "./util.js";

const STYLES = {
  vienna: { wall: [0xc8b48a, 0xbfae8e, 0xd2c29e, 0xb8a47e], trim: 0xe0d4b8, roof: 0x5a4a3e, floors: [3, 5], floorH: 3.6, pattern: "plaster", roofType: "hip", winW: 1.1, winH: 1.9 },
  sarajevo: { wall: [0xc8b48a, 0xd8c8a4, 0xb8a47e, 0xc4ac88], trim: 0xe4d8bc, roof: 0x6a3a2a, floors: [2, 4], floorH: 3.5, pattern: "plaster", roofType: "hip", winW: 1.0, winH: 1.8 },
  london: { wall: [0x7a4a36, 0x6a4232, 0x8a5a44, 0x5e3c2e], trim: 0xd8d0c0, roof: 0x3a3a40, floors: [3, 4], floorH: 3.4, pattern: "bricks", roofType: "flat", winW: 1.0, winH: 1.9 },
  paris: { wall: [0xd6c8aa, 0xcebf9e, 0xdccfb2], trim: 0xe8dcc4, roof: 0x4a525c, floors: [5, 6], floorH: 3.3, pattern: "stone", roofType: "mansard", winW: 1.1, winH: 2.1 },
  petrograd: { wall: [0xc8a060, 0xa8b89a, 0xd0a488, 0xb8a078], trim: 0xece4d0, roof: 0x4a5a4a, floors: [3, 4], floorH: 4.0, pattern: "plaster", roofType: "flat", winW: 1.2, winH: 2.2 },
  berlin: { wall: [0xb8ae98, 0xa8a08a, 0xc4b8a0], trim: 0xd8d0bc, roof: 0x4a4440, floors: [4, 5], floorH: 3.6, pattern: "stone", roofType: "hip", winW: 1.1, winH: 2.0 },
  ottoman: { wall: [0x9a7a5a, 0xb08a64, 0x8a6a4a, 0xa88a6a], trim: 0x4a3222, roof: 0x8a4a34, floors: [2, 3], floorH: 3.2, pattern: "planks", roofType: "hip", winW: 0.9, winH: 1.5, cumba: true },
  arab: { wall: [0xb89a70, 0xc4a67c, 0xa88c64], trim: 0x8a6e4e, roof: 0xa88c64, floors: [1, 3], floorH: 3.0, pattern: "plaster", roofType: "flat", winW: 0.6, winH: 0.9 },
  village: { wall: [0xa89a80, 0x9a8c74, 0xb4a488], trim: 0x5a4a3a, roof: 0x6a3a2a, floors: [1, 2], floorH: 3.0, pattern: "plaster", roofType: "gable", winW: 0.8, winH: 1.1 },
};

// One building: footprint w x d, facade toward +Z.
export function building(o = {}) {
  const st = STYLES[o.style] || STYLES.vienna;
  const r = rng(o.seed ?? 1);
  const w = o.w ?? 12, d = o.d ?? 12;
  const floors = o.floors ?? Math.round(lerp(st.floors[0], st.floors[1], r()));
  const fh = st.floorH;
  const H = floors * fh + 0.6;
  const g = new THREE.Group();
  const wallC = o.color ?? st.wall[Math.floor(r() * st.wall.length)];
  const wallM = M("bw" + wallC + st.pattern, { color: wallC, roughness: 0.9, pattern: st.pattern, grime: 0.5, paint: 0.2 });
  const trimM = M("bt" + st.trim, { color: st.trim, roughness: 0.8 });
  const roofM = M("br" + st.roof, { color: st.roof, roughness: 0.8, pattern: "tiles", patScale: 3 });
  g.add(mesh(new THREE.BoxGeometry(w, H, d), wallM, [0, H / 2, -d / 2]));
  // plinth and cornices
  g.add(mesh(new THREE.BoxGeometry(w + 0.1, 0.9, 0.2), M("plinth" + st.trim, { color: 0x6a6258, pattern: "stone", patScale: 2 }), [0, 0.45, 0.05]));
  for (let f = 1; f <= floors; f++) g.add(mesh(new THREE.BoxGeometry(w + 0.12, 0.16, 0.22), trimM, [0, f * fh + 0.3, 0.08]));
  g.add(mesh(new THREE.BoxGeometry(w + 0.5, 0.45, 0.6), trimM, [0, H - 0.2, 0.2]));
  // windows (dark recesses with frames; some lit at night)
  const cols = Math.max(2, Math.floor(w / (st.winW * 2.3)));
  const night = o.night;
  const winGeo = cached("win" + st.winW + st.winH, () => new THREE.PlaneGeometry(st.winW, st.winH));
  const darkWin = M("winDark", { color: 0x141820, roughness: 0.15, metalness: 0.2, hatch: 0.4 });
  const litWin = glowMaterial(0xffb866, 2.2);
  const frameM = M("winframe2", { color: st.trim, roughness: 0.6 });
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + ((c + 0.5) * w) / cols;
      const y = f * fh + 0.6 + (f === 0 ? 1.1 : 0.9) + st.winH / 2;
      if (f === 0 && o.shop && c === Math.floor(cols / 2)) continue;
      const lit = night && r() < (o.litChance ?? 0.35);
      const wm = mesh(winGeo, lit ? litWin : darkWin, [x, y, 0.02]);
      g.add(wm);
      g.add(mesh(new THREE.BoxGeometry(st.winW + 0.24, 0.14, 0.16), trimM, [x, y - st.winH / 2 - 0.05, 0.08]));
      if (st.style !== "arab") g.add(mesh(new THREE.BoxGeometry(st.winW + 0.3, 0.2, 0.18), trimM, [x, y + st.winH / 2 + 0.12, 0.08]));
      g.add(mesh(new THREE.BoxGeometry(0.05, st.winH, 0.06), frameM, [x, y, 0.05]));
      if (st.cumba && f > 0 && c % 2 === 0 && r() < 0.6) {
        // Ottoman bay window (cumba)
        const cb = mesh(new THREE.BoxGeometry(st.winW * 2.2, fh * 0.9, 0.9), wallM, [x, y, 0.45]);
        g.add(cb);
        g.add(mesh(new THREE.PlaneGeometry(st.winW * 1.6, st.winH * 0.9), lit ? litWin : darkWin, [x, y, 0.91]));
      }
    }
  }
  // shop front on the ground floor
  if (o.shop) {
    const sx = 0, sw = Math.min(w * 0.6, 5);
    g.add(mesh(new THREE.PlaneGeometry(sw, 2.6), night ? glowMaterial(0xffb866, 1.6) : darkWin, [sx, 2.1, 0.03]));
    g.add(mesh(new THREE.BoxGeometry(sw + 0.4, 0.2, 0.3), trimM, [sx, 3.5, 0.12]));
    if (o.sign) {
      const tex = textTexture("sign:" + o.sign, (c, W, Hh) => {
        c.fillStyle = "#1c2a22"; c.fillRect(0, 0, W, Hh);
        c.strokeStyle = "#c9a24e"; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, Hh - 16);
        c.fillStyle = "#e6d6a8"; c.textAlign = "center"; c.textBaseline = "middle";
        c.font = "600 64px 'IM Fell English', Georgia, serif"; c.fillText(o.sign, W / 2, Hh / 2 + 4);
      }, 1024, 160);
      g.add(mesh(new THREE.PlaneGeometry(sw + 0.2, (sw + 0.2) * 0.156), inkMaterial({ color: 0xffffff, map: tex, roughness: 0.6, hatch: 0.5 }), [sx, 3.9, 0.2]));
    }
  }
  // roof
  if (st.roofType === "hip" || st.roofType === "gable") {
    const rg = new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.2, 4, 1);
    rg.rotateY(Math.PI / 4);
    rg.scale(w / Math.max(w, d), 1, d / Math.max(w, d));
    g.add(mesh(rg, roofM, [0, H + 1.6, -d / 2]));
  } else if (st.roofType === "mansard") {
    const rg = new THREE.CylinderGeometry(Math.max(w, d) * 0.55, Math.max(w, d) * 0.72, 3.2, 4, 1);
    rg.rotateY(Math.PI / 4);
    rg.scale(w / Math.max(w, d), 1, d / Math.max(w, d));
    g.add(mesh(rg, roofM, [0, H + 1.6, -d / 2]));
    for (let c = 0; c < cols; c++) g.add(mesh(new THREE.BoxGeometry(0.9, 1.3, 0.8), wallM, [-w / 2 + ((c + 0.5) * w) / cols, H + 1.2, -0.3]));
  }
  // chimneys
  for (let i = 0; i < 2; i++) if (st.roofType !== "flat" || r() < 0.6) g.add(mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), M("chimney", { color: 0x6a4a3a, pattern: "bricks", patScale: 2 }), [(r() - 0.5) * w * 0.7, H + 1.8, -d * (0.3 + r() * 0.4)]));
  g.userData.height = H;
  return g;
}

// Gas street lamp
export function lampPost(o = {}) {
  const g = new THREE.Group();
  const iron = M("lampiron", { color: 0x1e2022, roughness: 0.5, metalness: 0.5 });
  g.add(mesh(lathe([[0.12, 0], [0.09, 0.4], [0.05, 0.6], [0.045, 3.2], [0.06, 3.3]], 10), iron));
  g.add(mesh(lathe([[0.05, 3.3], [0.16, 3.45], [0.2, 3.75], [0.03, 3.95]], 8), iron));
  if (o.lit !== false) {
    g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), glowMaterial(0xffc27a, 6), [0, 3.62, 0]));
    const l = new THREE.PointLight(0xffb060, o.power ?? 5, o.range ?? 16, 1.7);
    l.position.set(0, 3.55, 0);
    g.add(l);
  }
  return g;
}

// A street: two rows of facades along X, road between. Returns group + anchors.
export function streetBlock(o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 7);
  const len = o.length ?? 120, roadW = o.roadW ?? 14;
  const sides = o.sides ?? ["north", "south"];
  for (const side of sides) {
    let x = -len / 2;
    const sgn = side === "north" ? -1 : 1;
    let i = 0;
    while (x < len / 2) {
      const w = 9 + r() * 8;
      const shop = o.shops && r() < 0.5;
      const b = building({ style: o.style, seed: (o.seed ?? 7) * 31 + i * 7 + (side === "north" ? 0 : 999), w, d: 14, night: o.night, shop, sign: shop && o.signs ? o.signs[i % o.signs.length] : null, floors: o.floors });
      b.position.set(x + w / 2, 0, sgn * (roadW / 2 + 2.5));
      if (side === "south") b.rotation.y = Math.PI;
      g.add(b);
      x += w + 0.05;
      i++;
    }
  }
  // road and pavements
  g.add(mesh(new THREE.PlaneGeometry(len + 40, roadW), M("cobbles", { color: 0x6a655c, roughness: 0.75, pattern: "stone", patScale: 4.2 }), [0, 0.01, 0], [-90, 0, 0]));
  for (const sgn of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(len + 40, 0.18, 2.5), M("pavement", { color: 0x8a847a, roughness: 0.85, pattern: "tiles", patScale: 1.2 }), [0, 0.09, sgn * (roadW / 2 + 1.25)]));
    if (o.lamps !== false) for (let lx = -len / 2 + 6; lx < len / 2; lx += o.lampEvery ?? 18) { const lp = lampPost({ lit: o.night, power: 5 }); lp.position.set(lx, 0.18, sgn * (roadW / 2 + 0.5)); g.add(lp); }
  }
  return g;
}

// ------------------------------------------------------------------ skylines
function dome(r, h, matl) { const g = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, h / r, 1); return new THREE.Mesh(g, matl); }
function minaret(h, matl) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.9, 1.1, h, 10), matl, [0, h / 2, 0]));
  g.add(mesh(new THREE.CylinderGeometry(1.6, 1.3, 0.8, 12), matl, [0, h * 0.72, 0]));
  g.add(mesh(new THREE.CylinderGeometry(1.5, 1.2, 0.6, 12), matl, [0, h * 0.88, 0]));
  g.add(mesh(new THREE.ConeGeometry(1.0, h * 0.18, 10), M("leadcone", { color: 0x4a5058, roughness: 0.4, metalness: 0.4 }), [0, h + h * 0.09, 0]));
  return g;
}
function mosque(o, matl) {
  const g = new THREE.Group();
  const s = o.s ?? 1;
  g.add(mesh(new THREE.BoxGeometry(46 * s, 22 * s, 46 * s), matl, [0, 11 * s, 0]));
  const lead = M("lead", { color: 0x5a6068, roughness: 0.35, metalness: 0.5 });
  const dm = dome(17 * s, 16 * s, lead); dm.position.y = 26 * s; g.add(dm);
  g.add(mesh(new THREE.CylinderGeometry(17.5 * s, 18 * s, 5 * s, 24), matl, [0, 24 * s, 0]));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const sd = dome(8 * s, 7 * s, lead); sd.position.set(x * 17 * s, 22 * s, z * 17 * s); g.add(sd); }
  for (const [x, z] of (o.minarets ?? [[-30, -30], [30, -30], [-30, 30], [30, 30]])) { const mn = minaret(62 * s, matl); mn.position.set(x * s, 0, z * s); g.add(mn); }
  return g;
}
export function skyline(city, o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 3);
  const night = o.night;
  const stone = M("skystone" + city, { color: { istanbul: 0xb8aa92, london: 0x7a7470, paris: 0xb8ae9a, petrograd: 0xb8a078, berlin: 0x9a948a, vienna: 0xb8ac94, washington: 0xd0ccc0, jerusalem: 0xc4b08a }[city] ?? 0xa0968a, roughness: 0.9, pattern: "stone", patScale: 0.4, grime: 0.2 });
  const roofM = M("skyroof" + city, { color: city === "istanbul" ? 0x8a4a34 : 0x4a4a4e, roughness: 0.8 });
  const litWin = glowMaterial(0xffb060, 3);
  // generic city fabric: blocks of houses on a hill profile
  const count = o.count ?? 160;
  const span = o.span ?? 900;
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * span, z = -(o.dist ?? 380) - r() * 260;
    const hill = (o.hill ?? 0) * Math.max(0, 1 - Math.abs(x) / (span * 0.6)) * (1 + Math.sin(x * 0.01) * 0.3);
    const w = 10 + r() * 16, h = 8 + r() * (city === "paris" || city === "berlin" ? 18 : 12), d = 10 + r() * 14;
    const b = mesh(new THREE.BoxGeometry(w, h, d), stone, [x, hill + h / 2, z]);
    g.add(b);
    const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.7, 5, 4); roof.rotateY(Math.PI / 4); roof.scale(w / Math.max(w, d), 1, d / Math.max(w, d));
    g.add(mesh(roof, roofM, [x, hill + h + 2.5, z]));
    if (night) for (let k = 0; k < 3; k++) if (r() < 0.5) g.add(mesh(new THREE.PlaneGeometry(1.2, 1.6), litWin, [x + (r() - 0.5) * w * 0.7, hill + 2 + r() * (h - 3), z + d / 2 + 0.05]));
  }
  const L = (obj, x, y, z, s = 1) => { obj.position.set(x, y, z); obj.scale.setScalar(s); g.add(obj); return obj; };
  const hy = (x) => (o.hill ?? 0) * Math.max(0, 1 - Math.abs(x) / (span * 0.6));
  if (city === "istanbul") {
    L(mosque({ s: 1.0 }, stone), -120, hy(-120), -470);               // Hagia Sophia–like
    L(mosque({ s: 0.95, minarets: [[-32, -30], [32, -30], [-32, 30], [32, 30], [-50, 0], [50, 0]] }, stone), 60, hy(60), -520); // Sultanahmet with six minarets
    L(mosque({ s: 0.8 }, stone), 260, hy(260) + 10, -560);             // Süleymaniye-like on the hill
    const tower = new THREE.Group();
    tower.add(mesh(new THREE.CylinderGeometry(7, 8, 48, 16), stone, [0, 24, 0]));
    tower.add(mesh(new THREE.ConeGeometry(8.5, 16, 16), M("galataroof", { color: 0x4a5058 }), [0, 56, 0]));
    L(tower, -330, hy(-330) + 20, -700);
  }
  if (city === "london") {
    const vt = new THREE.Group();
    vt.add(mesh(new THREE.BoxGeometry(18, 96, 18), stone, [0, 48, 0]));
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) vt.add(mesh(new THREE.ConeGeometry(2, 12, 6), stone, [x, 100, z]));
    L(vt, -200, 0, -420);
    const bb = new THREE.Group();
    bb.add(mesh(new THREE.BoxGeometry(12, 60, 12), stone, [0, 30, 0]));
    bb.add(mesh(new THREE.BoxGeometry(14, 14, 14), stone, [0, 66, 0]));
    bb.add(mesh(new THREE.CircleGeometry(5, 24), glowMaterial(0xffd8a0, night ? 2.5 : 0.6), [0, 66, 7.1]));
    bb.add(mesh(new THREE.ConeGeometry(9, 28, 4), M("bbroof", { color: 0x3a4a44, metalness: 0.4 }), [0, 87, 0], [0, 45, 0]));
    L(bb, 40, 0, -400);
    g.add(mesh(new THREE.BoxGeometry(260, 26, 30), stone, [-80, 13, -410]));
    const sp = dome(22, 26, M("stpaul", { color: 0x7a7a7e, metalness: 0.3 })); sp.position.set(320, 44, -700); g.add(sp);
    g.add(mesh(new THREE.CylinderGeometry(24, 26, 20, 24), stone, [320, 34, -700]));
  }
  if (city === "paris") {
    const et = new THREE.Group();
    const iron = M("eiffel", { color: 0x4a4038, roughness: 0.6, metalness: 0.3 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) et.add(mesh(new THREE.CylinderGeometry(1.5, 5, 120, 4), iron, [x * 26, 55, z * 26], [z * -11, 0, x * 11]));
    et.add(mesh(new THREE.BoxGeometry(62, 5, 62), iron, [0, 58, 0]));
    et.add(mesh(new THREE.BoxGeometry(30, 4, 30), iron, [0, 116, 0]));
    et.add(mesh(new THREE.CylinderGeometry(1.2, 9, 170, 4), iron, [0, 200, 0]));
    L(et, 150, 0, -700);
  }
  if (city === "petrograd") {
    g.add(mesh(new THREE.BoxGeometry(210, 24, 40), M("winterpalace", { color: 0x8aa08a, pattern: "plaster" }), [-40, 12, -380]));
    for (let i = 0; i < 26; i++) g.add(mesh(new THREE.BoxGeometry(2, 2.5, 2), stone, [-140 + i * 8, 26, -360]));
    const adm = new THREE.Group();
    adm.add(mesh(new THREE.BoxGeometry(22, 30, 22), stone, [0, 15, 0]));
    adm.add(mesh(new THREE.CylinderGeometry(0.4, 4, 50, 8), M("gold", { color: 0xb08a3a, metalness: 0.8, roughness: 0.3 }), [0, 55, 0]));
    L(adm, 180, 0, -460);
    const isaac = dome(22, 24, M("gold", { color: 0xb08a3a, metalness: 0.8, roughness: 0.3 })); isaac.position.set(330, 50, -620); g.add(isaac);
    g.add(mesh(new THREE.CylinderGeometry(22, 24, 24, 24), stone, [330, 40, -620]));
  }
  if (city === "berlin") {
    const rt = new THREE.Group();
    rt.add(mesh(new THREE.BoxGeometry(130, 30, 90), stone, [0, 15, 0]));
    const d = dome(18, 20, M("reichdome", { color: 0x6a7a80, metalness: 0.5, roughness: 0.3 })); d.position.y = 38; rt.add(d);
    for (const [x, z] of [[-60, -40], [60, -40], [-60, 40], [60, 40]]) rt.add(mesh(new THREE.BoxGeometry(14, 44, 14), stone, [x, 22, z]));
    L(rt, -60, 0, -420);
  }
  if (city === "vienna") {
    const st = new THREE.Group();
    st.add(mesh(new THREE.BoxGeometry(18, 60, 18), stone, [0, 30, 0]));
    st.add(mesh(new THREE.ConeGeometry(10, 76, 8), stone, [0, 98, 0]));
    L(st, 60, 0, -520);
    g.add(mesh(new THREE.BoxGeometry(40, 30, 110), roofM, [60, 15, -560]));
  }
  if (city === "washington") {
    const cap = new THREE.Group();
    cap.add(mesh(new THREE.BoxGeometry(230, 26, 60), M("capitol", { color: 0xe0dcd0, pattern: "stone" }), [0, 13, 0]));
    cap.add(mesh(new THREE.CylinderGeometry(24, 26, 24, 32), M("capitol", { color: 0xe0dcd0, pattern: "stone" }), [0, 38, 0]));
    const d = dome(24, 30, M("capdome", { color: 0xe8e4da })); d.position.y = 50; cap.add(d);
    cap.add(mesh(new THREE.CylinderGeometry(3, 4, 14, 12), M("capdome", { color: 0xe8e4da }), [0, 86, 0]));
    L(cap, 0, 0, -460);
  }
  if (city === "jerusalem") {
    const wall = new THREE.Group();
    const wm = M("jwall", { color: 0xc4b08a, pattern: "stone", patScale: 0.8 });
    wall.add(mesh(new THREE.BoxGeometry(520, 14, 6), wm, [0, 7, 0]));
    for (let i = 0; i < 90; i++) wall.add(mesh(new THREE.BoxGeometry(2.5, 2, 6.4), wm, [-258 + i * 5.8, 15, 0]));
    L(wall, 0, 0, -260);
    const tod = new THREE.Group();
    tod.add(mesh(new THREE.BoxGeometry(24, 32, 24), wm, [0, 16, 0]));
    tod.add(mesh(new THREE.CylinderGeometry(4, 5, 18, 10), wm, [8, 40, 0]));
    L(tod, -60, 0, -262);
    const dr = new THREE.Group();
    dr.add(mesh(new THREE.CylinderGeometry(26, 26, 16, 8), M("drock", { color: 0x5a7a9a, pattern: "tiles", patScale: 0.6 }), [0, 8, 0]));
    dr.add(mesh(new THREE.CylinderGeometry(13, 13, 10, 16), M("drock", { color: 0x5a7a9a }), [0, 21, 0]));
    const gd = dome(13, 15, M("gold", { color: 0xb08a3a, metalness: 0.8, roughness: 0.3 })); gd.position.y = 26; dr.add(gd);
    L(dr, 120, 18, -470);
  }
  return g;
}
