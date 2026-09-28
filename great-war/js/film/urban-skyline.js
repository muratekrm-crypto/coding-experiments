// City panoramas: a whole town seen across water (or from a height). Terrain with the city's hills,
// a dense instanced fabric of houses, the landmark silhouettes where they really stand, quays, bridges,
// trees, boats, and at night thousands of lit windows reflected in the water.
//
// cityPanorama(city, o) → { group, heightAt, lamps, glows, anchors, water, shoreZ, update }
// skyline(city, o)      → THREE.Group (the city alone, for other sets)
// cities: istanbul (constantinople) | belgrade | london | petrograd | paris | vienna | berlin | jerusalem
//         | medina | sarajevo | salonica | washington
// o: { night, dusk, seed, dist (shore distance, default per city), bridge (true/false), boats (true),
//      fabric (house count scale, default 1), view (istanbul: goldenhorn | bosphorus) }
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, DEG } from "./util.js";
import { terrain } from "./terrain.js";
import { forest } from "./nature.js";
import { Batch, SKIP, col, shade, roleMaterial } from "./urban-kit.js";
import { addBuilding, addLamp } from "./architecture.js";
import { addRow } from "./urban-street.js";
import * as LM from "./urban-landmarks.js";
import { addTrussBridge, addIronArchBridge, addPontoonBridge, addStoneBridge } from "./urban-bridges.js";

// ---------------------------------------------------------------- house variants for the fabric
const FAMILIES = {
  euro: [{ w: 12, h: 11, d: 12, roof: "hip", fl: 3 }, { w: 14, h: 15, d: 12, roof: "pitch", fl: 4 }, { w: 9, h: 7.5, d: 9, roof: "hip", fl: 2 }, { w: 16, h: 18, d: 14, roof: "pitch", fl: 5 }],
  ottoman: [{ w: 9, h: 7, d: 9, roof: "eave", fl: 2, cumba: true }, { w: 10, h: 9.5, d: 10, roof: "eave", fl: 3, cumba: true }, { w: 8, h: 6.5, d: 8, roof: "eave", fl: 2 }],
  arab: [{ w: 8, h: 6, d: 8, roof: "flat", fl: 2 }, { w: 10, h: 9, d: 10, roof: "flat", fl: 3, dome: true }, { w: 7, h: 4.5, d: 7, roof: "flat", fl: 1 }],
  paris: [{ w: 16, h: 20, d: 14, roof: "mansard", fl: 6 }, { w: 14, h: 17, d: 14, roof: "mansard", fl: 5 }],
  london: [{ w: 12, h: 13, d: 12, roof: "flatchim", fl: 4 }, { w: 16, h: 18, d: 14, roof: "flatchim", fl: 5 }, { w: 9, h: 10, d: 10, roof: "pitch", fl: 3 }],
  russian: [{ w: 20, h: 16, d: 16, roof: "lowhip", fl: 4 }, { w: 14, h: 12, d: 14, roof: "lowhip", fl: 3 }],
  mud: [{ w: 8, h: 4.2, d: 8, roof: "flat", fl: 1 }, { w: 10, h: 7, d: 9, roof: "flat", fl: 2 }],
};
const fabricCache = new Map();
function houseGeos(family, vi) {
  const key = family + vi;
  if (fabricCache.has(key)) return fabricCache.get(key);
  const v = FAMILIES[family][vi];
  const B = new Batch();
  B.aoDown = 0.6;
  const { w, h, d } = v;
  const white = 0xffffff, win = 0x1e1e1e;
  B.boxMM("W", -w / 2, -6, -d / 2, w / 2, h, d / 2, white, SKIP.ny);
  // window grid on all four faces
  const fh = h / v.fl;
  for (let f = 0; f < 4; f++) {
    const len = f % 2 ? d : w;
    const nwin = Math.max(1, Math.round(len / 2.6));
    B.save(); B.rotateY((f * Math.PI) / 2);
    const off = (f % 2 ? w : d) / 2 + 0.02;
    for (let k = 0; k < v.fl; k++) for (let i = 0; i < nwin; i++) {
      const x = -len / 2 + (i + 0.5) * (len / nwin);
      B.face("W", x, k * fh + fh * 0.55, off, 0.5, 0, 0, 0, Math.min(1.0, fh * 0.28), 0, win);
    }
    B.restore();
  }
  if (v.cumba) { B.boxMM("W", -w * 0.3, h * 0.45, d / 2, w * 0.3, h, d / 2 + 0.9, white, 0); for (let i = 0; i < 4; i++) B.face("W", -w * 0.22 + i * w * 0.146, h * 0.72, d / 2 + 0.92, 0.28, 0, 0, 0, 0.6, 0, win); }
  const rc = 0xffffff;
  if (v.roof === "hip" || v.roof === "eave" || v.roof === "lowhip") {
    const ov = v.roof === "eave" ? 1.0 : 0.3, p = v.roof === "lowhip" ? 0.35 : v.roof === "eave" ? 0.45 : 0.75;
    const X0 = -w / 2 - ov, X1 = w / 2 + ov, Z0 = -d / 2 - ov, Z1 = d / 2 + ov, run = Math.min(X1 - X0, Z1 - Z0) / 2, yR = h + run * p;
    const ra = X0 + run, rb = X1 - run;
    B.quad("R", [X0, h, Z1], [X1, h, Z1], [rb, yR, 0], [ra, yR, 0], rc);
    B.quad("R", [X1, h, Z0], [X0, h, Z0], [ra, yR, 0], [rb, yR, 0], shade(rc, 0.85));
    B.tri("R", [X0, h, Z0], [X0, h, Z1], [ra, yR, 0], shade(rc, 0.92));
    B.tri("R", [X1, h, Z1], [X1, h, Z0], [rb, yR, 0], shade(rc, 0.92));
    B.face("R", 0, h - 0.01, 0, (X1 - X0) / 2, 0, 0, 0, 0, (Z1 - Z0) / 2, shade(rc, 0.3));
  } else if (v.roof === "pitch") {
    const yR = h + d * 0.4;
    B.quad("R", [-w / 2 - 0.2, h, d / 2 + 0.3], [w / 2 + 0.2, h, d / 2 + 0.3], [w / 2 + 0.2, yR, 0], [-w / 2 - 0.2, yR, 0], rc);
    B.quad("R", [w / 2 + 0.2, h, -d / 2 - 0.3], [-w / 2 - 0.2, h, -d / 2 - 0.3], [-w / 2 - 0.2, yR, 0], [w / 2 + 0.2, yR, 0], shade(rc, 0.85));
    B.triFacing("W", [-w / 2, h, d / 2], [-w / 2, h, -d / 2], [-w / 2, yR, 0], [-1, 0, 0], white);
    B.triFacing("W", [w / 2, h, d / 2], [w / 2, h, -d / 2], [w / 2, yR, 0], [1, 0, 0], white);
    B.boxMM("R", w * 0.2, h, -1, w * 0.2 + 0.8, yR + 1.2, 0, shade(rc, 0.6), SKIP.ny);
  } else if (v.roof === "mansard") {
    B.quad("R", [-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h + 3, d / 2 - 1], [-w / 2, h + 3, d / 2 - 1], rc);
    B.quad("R", [w / 2, h, -d / 2], [-w / 2, h, -d / 2], [-w / 2, h + 3, -d / 2 + 1], [w / 2, h + 3, -d / 2 + 1], rc);
    B.boxMM("R", -w / 2, h, -d / 2 + 1, w / 2, h + 3.8, d / 2 - 1, shade(rc, 0.9), SKIP.ny);
    for (let i = 0; i < 5; i++) B.face("W", -w / 2 + (i + 0.5) * w / 5, h + 1.4, d / 2 - 0.45, 0.35, 0, 0, 0, 0.5, 0.35, win);
    for (const s of [-1, 1]) B.boxMM("W", s * w / 2 - 0.4, h, -2, s * w / 2 + 0.4, h + 5, 1, white, SKIP.ny);
  } else if (v.roof === "flatchim") {
    B.boxMM("W", -w / 2, h, -d / 2, w / 2, h + 0.9, d / 2, white, SKIP.ny);
    for (const s of [-1, 1]) B.boxMM("R", s * w / 2 - 0.5, h, -2.5, s * w / 2 + 0.5, h + 3, 2.5, shade(rc, 0.7), SKIP.ny);
  } else {
    B.boxMM("W", -w / 2, h, -d / 2, w / 2, h + 0.8, d / 2, white, SKIP.ny);
    if (v.dome) B.lathe("W", [[2.2, 0], [2, 0.8], [1.3, 1.7], [0.02, 2.1]], 10, w * 0.15, h, -d * 0.1, white);
  }
  const out = { walls: B.toGeometry("W"), roof: B.toGeometry("R"), v };
  fabricCache.set(key, out);
  return out;
}

// scatter houses over an area: density(x,z) 0..1, heightAt(x,z); returns { group, glows }
export function cityFabric(o) {
  const r = rng(o.seed ?? 9);
  const fam = o.family || "euro";
  const variants = FAMILIES[fam].map((_, i) => houseGeos(fam, i));
  const [x0, z0, x1, z1] = o.area;
  const lists = variants.map(() => []);
  const glows = [];
  const n = o.n ?? 1500;
  const avoid = o.avoid || [];
  let placed = 0, tries = 0;
  while (placed < n && tries < n * 6) {
    tries++;
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    const dens = o.density ? o.density(x, z) : 1;
    if (r() > dens) continue;
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    const y = o.heightAt(x, z);
    if (y < (o.minY ?? 0.3)) continue;
    const vi = Math.floor(r() * variants.length * (o.bias ? o.bias(x, z) : 1)) % variants.length;
    const rot = (o.baseRot ?? 0) + (Math.round(r() * 3) * Math.PI) / 2 * (o.grid === false ? 1 : 0) + (r() - 0.5) * (o.rotJitter ?? 0.5);
    const sc = lerp(o.scale?.[0] ?? 0.8, o.scale?.[1] ?? 1.25, r());
    const wall = o.walls[Math.floor(r() * o.walls.length)], roof = o.roofs[Math.floor(r() * o.roofs.length)];
    lists[vi].push([x, y, z, rot, sc, shade(wall, 0.85 + r() * 0.25), shade(roof, 0.8 + r() * 0.35)]);
    if (o.night && r() < (o.litChance ?? 0.4)) {
      const v = variants[vi].v;
      const k = 1 + Math.floor(r() * 2);
      for (let i = 0; i < k; i++) {
        const lx = (r() - 0.5) * v.w * 0.8 * sc, ly = (Math.floor(r() * v.fl) + 0.55) * (v.h / v.fl) * sc, lz = (v.d / 2 + 0.05) * sc;
        glows.push([x + Math.cos(rot) * lx + Math.sin(rot) * lz, y + ly, z - Math.sin(rot) * lx + Math.cos(rot) * lz, rot]);
      }
    }
    placed++;
  }
  const group = new THREE.Group();
  const o3 = new THREE.Object3D();
  variants.forEach((vg, vi) => {
    const L = lists[vi];
    if (!L.length) return;
    for (const [geo, ci] of [[vg.walls, 5], [vg.roof, 6]]) {
      if (!geo.attributes.position) continue;
      const inst = new THREE.InstancedMesh(geo, roleMaterial(ci === 5 ? "plaster" : "tile"), L.length);
      L.forEach((it, i) => { o3.position.set(it[0], it[1], it[2]); o3.rotation.set(0, it[3], 0); o3.scale.setScalar(it[4]); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); inst.setColorAt(i, it[ci]); });
      inst.castShadow = true; inst.receiveShadow = true;
      group.add(inst);
    }
  });
  if (glows.length) {
    const plane = new THREE.PlaneGeometry(1.2, 1.7);
    const inst = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.2), toneMapped: false }), glows.length);
    const LITS = [0xffc27a, 0xffb060, 0xffd49a, 0xe8a060];
    glows.forEach((g, i) => { o3.position.set(g[0], g[1], g[2]); o3.rotation.set(0, g[3], 0); o3.scale.setScalar(1 + (i % 3) * 0.3); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); inst.setColorAt(i, col(LITS[i % LITS.length])); });
    inst.layers.set(1);
    group.add(inst);
  }
  return { group, glows };
}

// ---------------------------------------------------------------- small boats on the water
function addBoats(B, n, area, seed, o = {}) {
  const r = rng(seed);
  const [x0, z0, x1, z1] = area;
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), a = r() * Math.PI, L = 5 + r() * 5;
    B.save(); B.translate(x, 0.1, z); B.rotateY(a);
    const hull = new THREE.CylinderGeometry(L / 2, L / 2, 1.3, 10, 1, false, Math.PI / 2, Math.PI);
    hull.rotateZ(Math.PI / 2); hull.scale(1, 0.5, 0.3);
    B.geom("wood", hull, shade(r() < 0.5 ? 0x3a2a1e : 0x2a2a28, 1));
    if (r() < 0.35) { B.cyl("wood", 0, 3.5, 0, 0.06, 0.05, 7, 5, col(0x2a2018)); B.tri("canvas", [0.1, 1.2, 0], [0.1, 6.8, 0], [L * 0.4, 1.4, 0], shade(0xc8bca0, 1)); }
    B.restore();
  }
}

// ---------------------------------------------------------------- city layouts
const CITY = {};
const hillsum = (x, z, list) => list.reduce((a, [hx, hz, hr, hh]) => a + hh * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (hr * hr)), 0);

CITY.istanbul = (B, o) => {
  // the historic peninsula seen from the Golden Horn / Galata side
  const shore = (x) => -250 + (x < -320 ? (-320 - x) * 0.55 : 0) + Math.sin(x * 0.012) * 8;
  const h = (x, z) => {
    const d = shore(x) - z;
    if (d < 0) return -4 + d * 0.05;
    const rise = smoothstep(0, 170, d) * 30;
    return 1.5 + rise + hillsum(x, z, [[-330, -470, 150, 16], [-90, -520, 150, 18], [200, -540, 170, 26], [470, -600, 180, 22], [-520, -360, 110, 10]]) + fbm2(x * 0.01, z * 0.01, 3) * 3;
  };
  const avoid = [];
  const at = (x, z) => [x, h(x, z), z];
  LM.hagiaSophia(B, -330, h(-330, -480), -480, { rot: 0.35 }); avoid.push([-330, -480, 70]);
  LM.sultanAhmet(B, -430, h(-430, -610), -610, { rot: 0.5 }); avoid.push([-430, -610, 110]);
  LM.suleymaniye(B, 190, h(190, -520), -520, { rot: -0.2 }); avoid.push([190, -520, 90]);
  LM.yeniCami(B, 40, h(40, -285), -285, { rot: 0.1, court: true }); avoid.push([40, -285, 55]);
  LM.fatihMosque(B, 480, h(480, -640), -640, { rot: 0.1, s: 0.9 }); avoid.push([480, -640, 90]);
  // Beyazıt fire tower
  { const [x, y, z] = at(60, -610); B.cyl("ashlar", x, y + 30, z, 4.2, 5, 60, 12, col(0xd8d0c0)); B.cyl("ashlar", x, y + 64, z, 5.4, 5.4, 8, 12, col(0xd8d0c0)); B.lathe("lead", [[5.6, 0], [3, 3], [0.2, 8]], 12, x, y + 68, z, col(0x5c6268)); }
  // smaller mosques with single minarets
  const r = rng(5);
  for (let i = 0; i < 9; i++) { const x = -250 + r() * 700, z = -300 - r() * 350; if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue; LM.mosque(B, x, h(x, z), z, { rot: r() * 3, s: 0.8 + r() * 0.4, minaretH: 28 + r() * 10 }); avoid.push([x, z, 22]); }
  // Topkapı on the point: Tower of Justice and pavilions among the trees
  { const [x, y, z] = at(-520, -360); B.boxMM("ashlar", x - 4, y, z - 4, x + 4, y + 26, z + 4, col(0xd0c8b8), SKIP.ny); B.cyl("ashlar", x, y + 30, z, 3.4, 3.4, 8, 8, col(0xd0c8b8)); B.lathe("lead", [[4.2, 0], [2, 4], [0.1, 10]], 8, x, y + 34, z, col(0x5c6268)); for (let i = 0; i < 6; i++) { const px = x - 60 + r() * 120, pz = z + 20 - r() * 80; B.boxMM("plaster", px - 8, h(px, pz), pz - 6, px + 8, h(px, pz) + 7, pz + 6, col(0xd8d0c0), SKIP.ny); LM.domeDrum(B, px, h(px, pz) + 7, pz, 3.5, { drumH: 0, domeH: 3, color: 0xd8d0c0, windows: 0 }); } avoid.push([-520, -360, 90]); }
  // sea walls along the shore
  for (let x = -760; x < 700; x += 20) { const z = shore(x) - 3; B.boxMM("rubble", x, -3, z - 2, x + 20.5, 4.5, z + 2, shade(0x9a8e7c, 1), SKIP.ny); }
  return {
    heightAt: h, shoreZ: -250, avoid, family: "ottoman", fabricArea: [-800, -900, 750, -240], n: 2600,
    walls: [0x8a7258, 0x6e5a48, 0xa08a6a, 0x9a948a, 0xc8bca4, 0x7a6450, 0xb49a78], roofs: [0x8a4c38, 0x7a4636, 0x6e4a3a, 0x9a5a40],
    trees: [{ kinds: ["cypress"], n: 260, area: [-800, -760, 700, -250] }, { kinds: ["oak", "cypress"], n: 90, area: [-640, -440, -420, -250] }],
    density: (x, z) => 0.55 + 0.45 * smoothstep(-900, -300, z),
    bridge: (B2) => { B2.save(); B2.translate(130, 0, -255); B2.rotateY(-Math.PI / 2); addPontoonBridge(B2, { length: 480, width: 25 }); B2.restore(); },
    boats: [-700, -230, 700, 120], anchors: { hagiasophia: [-330, 55, -480], suleymaniye: [190, 70, -520], goldenhorn: [0, 0, -100] },
  };
};
CITY.constantinople = CITY.istanbul;

CITY.belgrade = (B, o) => {
  // the old town on its ridge above the Sava; Kalemegdan fortress on the point at the confluence (+x)
  const shoreZ = -290;
  const tipFall = (x) => 1 - smoothstep(330, 520, x);
  const h = (x, z) => {
    const d = shoreZ - z;
    if (d < 0) return -4 + d * 0.05;
    const flat = smoothstep(0, 25, d) * 3;
    const ridge = smoothstep(25, 150, d) * 50 * tipFall(x + (z - shoreZ) * 0.35) + fbm2(x * 0.012, z * 0.012, 3) * 3;
    return 1.2 + flat + Math.max(0, ridge);
  };
  const avoid = [];
  // Kalemegdan walls around the plateau at the point, descending toward the rivers
  const wallPts = [[210, -335], [270, -318], [330, -322], [380, -345], [425, -385], [445, -440], [425, -500], [370, -540], [300, -560]];
  LM.kalemegdan(B, wallPts, { groundY: h, h: 11, nebojsa: [470, -300], clock: [340, -420] });
  const inner = [[250, -380], [320, -370], [380, -400], [390, -460], [340, -500], [270, -490]];
  LM.cityWall(B, inner, 9, { groundY: h, color: 0x6e6456, towers: true, role: "rubble", merlons: false, t: 3 });
  avoid.push([340, -440, 150]);
  LM.belgradeCathedral(B, 150, h(150, -420), -420, { rot: 0.2 }); avoid.push([150, -430, 30]);
  // the Palace (Konak) and larger public buildings on the crest
  for (const [x, z, w] of [[-60, -470, 36], [40, -450, 28], [-200, -480, 30]]) { B.save(); B.translate(x, h(x, z), z); B.rotateY(0.05); addBuilding(B, { style: "belgrade", w, d: 16, floors: 3, seed: x, grand: true, shop: false, night: o.night, lod: 1, roof: "hip" }); B.restore(); avoid.push([x, z, w * 0.7]); }
  // railway station near the Sava
  { const x = -260, z = -305; B.save(); B.translate(x, h(x, z), z); addBuilding(B, { style: "belgrade", w: 70, d: 16, floors: 2, seed: 88, grand: true, shop: false, night: o.night, lod: 1, roof: "hip" }); B.restore(); avoid.push([x, z, 45]); }
  // Sava quay: warehouses and a stone quay wall
  for (let x = -700; x < 260; x += 24) B.boxMM("rustic", x, -3, shoreZ - 2, x + 24.2, 1.3, shoreZ + 1.5, shade(0x8a8274, 1), SKIP.ny);
  const rr = rng(3);
  for (let i = 0; i < 14; i++) { const x = -650 + i * 60 + rr() * 20; if (Math.abs(x + 260) < 60) continue; B.boxMM("boards", x - 9, 1.2, shoreZ - 16, x + 9, 7, shoreZ - 6, shade(0x6a5a48, 0.8 + rr() * 0.3), SKIP.ny); B.prismX("tile", [[7, shoreZ - 5.5], [10, shoreZ - 11], [7, shoreZ - 16.5]], x - 9.3, x + 9.3, shade(0x7a4834, 1), 3); }
  return {
    heightAt: h, shoreZ, avoid, family: "euro", fabricArea: [-800, -820, 420, -300], n: 2200,
    walls: [0xd8cdb2, 0xcdb896, 0xe0d4ba, 0xc9ae8a, 0xbba58a, 0xd8d0c0], roofs: [0x7a4834, 0x6e4636, 0x8a5038, 0x55565a],
    density: (x, z) => (0.45 + 0.55 * smoothstep(-820, -330, z)) * (1 - smoothstep(380, 470, x)),
    trees: [{ kinds: ["poplar", "oak"], n: 120, area: [-800, -330, 200, -292] }, { kinds: ["oak"], n: 45, area: [270, -480, 370, -410] }, { kinds: ["poplar"], n: 30, area: [470, -560, 520, -300] }],
    bridge: (B2) => { B2.save(); B2.translate(-420, 0, shoreZ + 8); B2.rotateY(-Math.PI / 2); addTrussBridge(B2, { spans: 5, span: 78, deckY: 12, waterY: -4 }); B2.restore(); },
    boats: [-700, -270, 500, 150], anchors: { kalemegdan: [340, 60, -420], cathedral: [150, 80, -420], bridge: [-420, 14, -60] },
  };
};

CITY.london = (B, o) => {
  // Westminster from the river: the Palace, the Clock Tower, Westminster Bridge, Whitehall beyond
  const shoreZ = -200;
  const h = (x, z) => (z > shoreZ ? -4 : 2.5 + fbm2(x * 0.004, z * 0.004, 2) * 2);
  B.boxMM("ashlar", -900, -4, shoreZ - 3, 900, 3, shoreZ + 1, shade(0x8a867e, 1), SKIP.ny);
  LM.westminster(B, -30, 2.5, shoreZ - 6, { len: 250 });
  LM.bigBen(B, 120, 2.5, shoreZ - 20, { night: o.night });
  B.save(); B.translate(165, 0, shoreZ + 4); B.rotateY(-Math.PI / 2); addIronArchBridge(B, { spans: 7, span: 36, width: 26, deckY: 8, waterY: -4, lit: o.night }); B.restore();
  // the Abbey's west towers, government offices of Whitehall, St Paul's far off
  for (const s of [-1, 1]) { B.boxMM("ashlar", -90 + s * 9 - 4, 2.5, -420 - 4, -90 + s * 9 + 4, 2.5 + 68, -420 + 4, col(0xa89e88), SKIP.ny); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.lathe("slate", [[0.8, 0], [0.4, 3], [0.02, 5]], 6, -90 + s * 9 + dx * 3.6, 70.5, -420 + dz * 3.6, col(0xa89e88)); }
  B.boxMM("ashlar", -110, 2.5, -500, -70, 30, -410, col(0xa89e88), SKIP.ny);
  for (let i = 0; i < 5; i++) { B.save(); B.translate(200 + i * 60, 2.5, -300 - i * 30); addBuilding(B, { style: "whitehall", w: 50, d: 30, floors: 5, seed: 200 + i, night: o.night, lod: 1 }); B.restore(); }
  LM.stPauls(B, 620, 2.5, -780);
  return {
    heightAt: h, shoreZ, avoid: [[-30, -240, 150], [120, -220, 20], [300, -330, 130], [620, -780, 90]], family: "london", fabricArea: [-800, -850, 800, -240], n: 1500,
    walls: [0x6e5a48, 0x8a7a64, 0x5a4a3c, 0xa8a090, 0x7a6450], roofs: [0x3e4046, 0x4a4c50, 0x5a4a3e],
    trees: [{ kinds: ["oak"], n: 60, area: [-500, -260, -200, -210] }],
    boats: [-700, -190, 700, 150], anchors: { bigben: [120, 70, -220], parliament: [-30, 20, -210] },
  };
};

CITY.petrograd = (B, o) => {
  // the Palace Embankment seen across the Neva
  const shoreZ = -330;
  const h = (x, z) => (z > shoreZ ? -4 : 2.2);
  B.boxMM("rustic", -1000, -4, shoreZ - 3, 1000, 2.4, shoreZ + 1, shade(0x8a6a60, 1), SKIP.ny);
  LM.winterPalace(B, 0, 2.2, shoreZ - 22, { night: o.night, len: 210 });
  // the Hermitage range continuing east (+x), classical fronts in pale colours
  for (const [x, w, c] of [[140, 50, 0xc8b89a], [205, 60, 0xd0b48a], [270, 56, 0xb8a888], [340, 70, 0xc4a070]]) { B.save(); B.translate(x, 2.4, shoreZ - 22); addBuilding(B, { style: "petrograd", w, d: 26, floors: 3, seed: x, color: c, grand: true, shop: false, night: o.night, lod: 1, roof: "hip" }); B.restore(); }
  B.save(); B.translate(-300, 2.2, shoreZ - 40); LM.admiralty(B, 0, 0, 0); B.restore();
  LM.stIsaac(B, -480, 2.2, -660);
  B.save(); B.translate(-620, 0, shoreZ + 4); B.rotateY(-Math.PI / 2); addIronArchBridge(B, { spans: 8, span: 34, width: 24, deckY: 8, waterY: -4, lit: o.night, lampStyle: "vienna" }); B.restore();
  for (let x = -560; x < 560; x += 22) { const inf = addLamp(B, x, 2.4, shoreZ - 1.5, { style: "vienna", lit: o.night }); }
  return {
    heightAt: h, shoreZ, avoid: [[0, -370, 120], [140, -370, 60], [270, -370, 110], [-300, -390, 70], [-480, -660, 70]], family: "russian", fabricArea: [-800, -850, 800, -360], n: 900,
    walls: [0xc99d58, 0x9aa98c, 0xc79886, 0x9ea8b0, 0xc4ad7a, 0xd0b48a], roofs: [0x4c5a4c, 0x6a4a3e, 0x5a5e62],
    trees: [], boats: [-700, -320, 700, 150], anchors: { winterpalace: [0, 12, -350], admiralty: [-300, 60, -400], isaac: [-480, 80, -660] },
  };
};

CITY.paris = (B, o) => {
  const shoreZ = -140;
  const h = (x, z) => (z > shoreZ ? -4 : 3 + hillsum(x, z, [[300, -800, 250, 30]]));
  B.boxMM("ashlar", -1000, -4, shoreZ - 3, 1000, 3.2, shoreZ + 1, shade(0xa89e8a, 1), SKIP.ny);
  B.save(); B.translate(-60, 3, -300); LM.notreDame(B, 0, 0, 0, { rot: Math.PI / 2 }); B.restore();
  LM.eiffel(B, 380, 3, -600);
  LM.invalides(B, 260, 3, -560);
  for (const bx of [-400, 200]) { B.save(); B.translate(bx, 0, shoreZ + 2); B.rotateY(-Math.PI / 2); addStoneBridge(B, { spans: 5, span: 22, width: 16, deckY: 8, waterY: -4 }); B.restore(); }
  return { heightAt: h, shoreZ, avoid: [[-60, -330, 90], [380, -600, 50], [260, -560, 50]], family: "paris", fabricArea: [-800, -850, 800, -150], n: 1300, walls: [0xd9ceb4, 0xd2c6aa, 0xdcd2bb, 0xcfc2a4], roofs: [0x5a6068, 0x4e545c, 0x6a7076], trees: [{ kinds: ["oak"], n: 120, area: [-800, -170, 800, -146] }], boats: [-700, -130, 700, 100], anchors: { notredame: [-60, 40, -300], eiffel: [380, 150, -600] } };
};
CITY.vienna = (B, o) => {
  const h = (x, z) => 2 + hillsum(x, z, [[0, -900, 400, 40]]);
  LM.stephansdom(B, 40, 2, -420, { rot: 0.3 });
  B.save(); B.translate(-200, 2, -330); LM.theatinerkirche(B, 0, 0, 0, { rot: 0.2 }); B.restore();
  return { heightAt: h, shoreZ: 1e9, water: false, minY: -100, avoid: [[40, -470, 80], [-200, -360, 60]], family: "euro", fabricArea: [-800, -850, 800, -130], n: 1800, walls: [0xcfb88f, 0xc4ae8a, 0xd8c8a6, 0xbfa98a, 0xcdb994], roofs: [0x6a4a3c, 0x5c4638, 0x4e4a4c], trees: [{ kinds: ["oak"], n: 100, area: [-800, -200, 800, -130] }], boats: null, anchors: { stephansdom: [40, 80, -420] } };
};
CITY.berlin = (B, o) => {
  const shoreZ = -140;
  const h = (x, z) => (z > shoreZ ? -4 : 2.5);
  B.boxMM("ashlar", -1000, -4, shoreZ - 3, 1000, 2.8, shoreZ + 1, shade(0x8a867e, 1), SKIP.ny);
  LM.reichstag(B, -150, 2.5, -380);
  B.cyl("ashlar", 150, 22, -340, 30, 30, 40, 8, col(0x9a948a)); LM.domeDrum(B, 150, 42, -340, 18, { drumH: 10, domeH: 18, color: 0x9a948a, lead: 0x5a6a62, lantern: true, windows: 12 });
  return { heightAt: h, shoreZ, avoid: [[-150, -380, 100], [150, -340, 60]], family: "euro", fabricArea: [-800, -850, 800, -150], n: 1500, walls: [0xb4ab98, 0xa9a08e, 0xbdb3a0, 0xa39a88], roofs: [0x4a4a4e, 0x5e4236], trees: [], boats: [-700, -130, 700, 100], anchors: { reichstag: [-150, 30, -380] } };
};
CITY.jerusalem = (B, o) => {
  // from the Mount of Olives: the Kidron valley, the east wall and the Haram with the Dome of the Rock
  const h = (x, z) => { const valley = -12 * Math.exp(-((z + 150) ** 2) / 1800); return 8 + valley + smoothstep(-180, -420, z) * 14 + fbm2(x * 0.01, z * 0.01, 3) * 3; };
  LM.cityWall(B, [[-500, -230], [-150, -220], [100, -215], [420, -230]], 13, { groundY: h, color: 0xc8b48c, t: 3, towers: true, outer: 1 });
  LM.domeOfTheRock(B, 0, h(0, -330), -330);
  { const x = 30, z = -430; B.boxMM("ashlar", x - 35, h(x, z), z - 12, x + 35, h(x, z) + 12, z + 12, col(0xc4b08a), SKIP.ny); LM.domeDrum(B, x, h(x, z) + 12, z, 7, { drumH: 2, domeH: 6, lead: 0x5c6268, color: 0xc4b08a, windows: 8 }); }
  for (const [x, z, hh] of [[-240, -380, 30], [220, -420, 26], [-120, -520, 32]]) LM.minaret(B, x, h(x, z), z, hh, { color: 0xc8b48c, balconies: 1 });
  { const x = -300, z = -520; B.boxMM("ashlar", x - 4, h(x, z), z - 4, x + 4, h(x, z) + 44, z + 4, col(0xc8b490), SKIP.ny); LM.spire(B, x, h(x, z) + 44, z, 8, 10, { color: 0x5a6068 }); }
  for (const [x, z, rr] of [[-180, -560, 9], [-150, -600, 7], [150, -600, 8]]) LM.domeDrum(B, x, h(x, z) + 10, z, rr, { drumH: 3, domeH: rr * 0.8, lead: 0x5c6268, color: 0xc8b48c, windows: 6 });
  // the Mount of Olives in the foreground: terraces, the Jewish cemetery's flat tombs, the Golden Gate in the wall
  const rr = rng(17);
  for (let k = 0; k < 7; k++) {
    const z = 80 - k * 26;
    for (let x = -520; x < 520; x += 14) B.boxMM("rubble", x, h(x, z) - 1.2, z - 0.5, x + 14.2, h(x, z) + 0.5, z + 0.3, shade(0x9a8e76, 0.8 + rr() * 0.3), SKIP.ny);
  }
  for (let i = 0; i < 1600; i++) {
    const x = -300 + rr() * 520, z = -100 + rr() * 170;
    if (Math.abs(x + 40) < 12) continue;
    const y = h(x, z);
    B.boxRotY("ashlar", x, y + 0.2, z, 0.9, 0.45, 1.9, (rr() - 0.5) * 0.3, shade(0xb8b0a0, 0.75 + rr() * 0.3), 0);
  }
  { const x = 60, z = -218; B.boxMM("ashlar", x - 9, h(x, z), z - 5, x + 9, h(x, z) + 16, z + 3, col(0xc4b08a), SKIP.ny); for (const s2 of [-1, 1]) B.archPane("trim", x + s2 * 3.6, h(x, z) + 1, z + 3.02, 4.6, 6, 2.3, shade(0x8a7a5a, 1)); }
  return { heightAt: h, shoreZ: 1e9, water: false, avoid: [[0, -330, 90], [30, -430, 45]], family: "arab", fabricArea: [-700, -800, 700, -235], n: 2200, minY: -100, walls: [0xcdb994, 0xc4ae88, 0xd6c4a0, 0xbca47e], roofs: [0xc8b490, 0xbca47e], trees: [{ kinds: ["olive"], n: 220, area: [-700, -170, 700, 150] }, { kinds: ["cypress"], n: 60, area: [-600, -200, 600, 60] }], ground: 0x8a7e66, anchors: { dome: [0, 30, -330], viewpoint: [0, h(0, 120) + 6, 120] } };
};
CITY.medina = (B, o) => {
  const h = (x, z) => 2 + fbm2(x * 0.004, z * 0.004, 3) * 6 + hillsum(x, z, [[-600, -900, 300, 120], [500, -1000, 350, 140]]);
  LM.prophetsMosque(B, 0, h(0, -380), -380);
  LM.cityWall(B, [[-420, -250], [-150, -230], [200, -240], [430, -280], [460, -520], [200, -620], [-300, -600], [-460, -450], [-420, -250]], 11, { groundY: h, color: 0xb8a888, t: 3, towers: true, outer: 1 });
  return { heightAt: h, shoreZ: 1e9, water: false, avoid: [[0, -370, 90]], family: "arab", fabricArea: [-420, -600, 420, -250], n: 900, minY: -100, walls: [0xd0c4a8, 0xc8b898, 0xb8a888], roofs: [0xc0b090], trees: [{ kinds: ["palm"], n: 320, area: [-900, -900, 900, 120] }], ground: 0xb8a078, anchors: { greendome: [18, 30, -406] } };
};
CITY.sarajevo = (B, o) => {
  // the valley of the Miljacka: houses up both slopes, minarets everywhere
  const h = (x, z) => 1 + Math.pow(Math.abs(z + 300) / 180, 1.6) * 30 * (z < -300 ? 1.3 : 0.6) + fbm2(x * 0.01, z * 0.01, 3) * 4;
  const r = rng(11);
  for (let i = 0; i < 26; i++) { const x = -700 + r() * 1400, z = -200 - r() * 500; LM.minaret(B, x, h(x, z), z, 24 + r() * 14, { color: 0xe0d8c8, balconies: 1, r: 1.2 }); if (r() < 0.4) LM.domeDrum(B, x - 6, h(x - 6, z) + 7, z, 5, { drumH: 0, domeH: 4.5, color: 0xd8d0c0, windows: 0 }); }
  B.save(); B.translate(260, h(260, -300), -300); LM.vijecnica(B, 0, 0, 0, { rot: 0.1 }); B.restore();
  for (const s of [-1, 1]) { B.boxMM("ashlar", -40 + s * 7 - 3, h(-40, -330), -330, -40 + s * 7 + 3, h(-40, -330) + 40, -324, col(0xb8ae98), SKIP.ny); LM.spire(B, -40 + s * 7, h(-40, -330) + 40, -327, 5, 12, { color: 0x4a5250 }); }
  return { heightAt: h, shoreZ: 1e9, water: false, avoid: [[260, -300, 40], [-40, -330, 25]], family: "ottoman", fabricArea: [-800, -800, 800, -150], n: 2400, minY: -100, walls: [0xd8ccb4, 0xc8b89a, 0x9a8a72, 0xe0d8c8, 0x8a7a64], roofs: [0x7a4632, 0x6e4a3a, 0x8a5038], trees: [{ kinds: ["poplar", "oak"], n: 200, area: [-800, -800, 800, -150] }], anchors: { vijecnica: [260, 20, -300] } };
};
CITY.salonica = (B, o) => {
  const shoreZ = -180;
  const h = (x, z) => (z > shoreZ ? -4 : 2 + smoothstep(-260, -700, z) * 90 + fbm2(x * 0.01, z * 0.01, 3) * 4);
  B.boxMM("ashlar", -1000, -4, shoreZ - 3, 1000, 2.4, shoreZ + 1, shade(0x9a9282, 1), SKIP.ny);
  LM.whiteTower(B, 330, 2, shoreZ - 16);
  B.save(); B.translate(-100, 2.2, shoreZ - 10); addRow(B, { style: "salonica", len: 820, seed: 31, night: o.night, lod: 1, shop: true, width: [14, 34] }); B.restore();
  LM.cityWall(B, [[-400, -560], [-100, -660], [200, -640], [420, -520]], 10, { groundY: h, color: 0xa89878, t: 3, towers: true });
  const r = rng(13);
  for (let i = 0; i < 14; i++) { const x = -500 + r() * 900, z = -260 - r() * 330; LM.minaret(B, x, h(x, z), z, 28 + r() * 8, { color: 0xe0d8c8 }); }
  return { heightAt: h, shoreZ, avoid: [[330, -200, 30], [-100, -200, 420]], family: "euro", fabricArea: [-800, -700, 800, -215], n: 1800, walls: [0xd8cdb2, 0xe0d4ba, 0xc9ae8a, 0xd8d0c0], roofs: [0x8a4c38, 0x7a4834], trees: [{ kinds: ["cypress", "poplar"], n: 120, area: [-700, -700, 700, -230] }], boats: [-700, -170, 700, 150], anchors: { whitetower: [330, 15, -196] } };
};
CITY.washington = (B, o) => {
  const h = (x, z) => 2 + hillsum(x, z, [[0, -460, 160, 18]]);
  const cap = col(0xe0dcd0);
  B.boxMM("ashlar", -115, h(0, -460), -490, 115, h(0, -460) + 26, -430, cap, SKIP.ny);
  LM.colonnade(B, -30, 30, -426, h(0, -460) + 4, 16, 8, { color: 0xe0dcd0 });
  B.cyl("ashlar", 0, h(0, -460) + 38, -460, 24, 26, 24, 32, cap);
  LM.domeDrum(B, 0, h(0, -460) + 50, -460, 24, { drumH: 12, domeH: 26, color: 0xe0dcd0, lead: 0xe8e4da, domeRole: "plaster", lantern: true, windows: 24, ribs: 24 });
  return { heightAt: h, shoreZ: 1e9, water: false, avoid: [[0, -460, 150]], family: "euro", fabricArea: [-800, -800, 800, -150], n: 900, minY: -100, walls: [0xb8ae98, 0x9a7a62, 0xc8bca4], roofs: [0x4a4a4e, 0x6a4a3e], trees: [{ kinds: ["oak"], n: 300, area: [-800, -800, 800, -120] }], anchors: { capitol: [0, 90, -460] } };
};

// ---------------------------------------------------------------- assembly
export function cityPanorama(city, o = {}) {
  const make = CITY[city] || CITY.istanbul;
  const group = new THREE.Group();
  const B = new Batch();
  const cfg = make(B, o);
  const r = rng((o.seed ?? 4) * 13 + 1);
  // ground
  const t = terrain({ size: 2200, depth: 1600, seg: 180, height: cfg.heightAt, center: [0, -500], color: cfg.ground ?? 0x5a5446, pattern: "plaster", patScale: 0.25 });
  group.add(t.mesh);
  // fabric
  const fab = cityFabric({ family: cfg.family, area: cfg.fabricArea, n: Math.round(cfg.n * (o.fabric ?? 1)), heightAt: cfg.heightAt, seed: (o.seed ?? 4) * 7, avoid: cfg.avoid, walls: cfg.walls, roofs: cfg.roofs, night: o.night || o.dusk, litChance: o.dusk && !o.night ? 0.18 : cfg.litChance ?? 0.34, density: cfg.density, minY: cfg.minY ?? 0.5 });
  group.add(fab.group);
  // trees
  for (const tr of cfg.trees || []) group.add(forest({ n: tr.n, kinds: tr.kinds, area: tr.area, heightAt: cfg.heightAt, seed: tr.n + 3, scale: 1.2, shadows: false }));
  if (o.bridge !== false && cfg.bridge) cfg.bridge(B);
  if (o.boats !== false && cfg.boats) addBoats(B, 26, cfg.boats, 5);
  const g = B.build({});
  group.add(g);
  return { group, heightAt: cfg.heightAt, glows: fab.glows, lamps: [], anchors: cfg.anchors || {}, water: cfg.water !== false && cfg.shoreZ < 1e8, shoreZ: cfg.shoreZ };
}
export function skyline(city, o = {}) {
  return cityPanorama(city, o).group;
}
