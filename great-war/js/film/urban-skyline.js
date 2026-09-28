// City skylines (panoramas across water): landmark silhouettes over a dense fabric of roofs.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { M, mesh } from "./props.js";
import { rng, clamp, lerp, DEG } from "./util.js";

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
