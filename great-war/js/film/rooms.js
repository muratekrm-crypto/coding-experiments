// Interiors: ministries, palaces, offices, studies, cabinet rooms, legations, telegraph offices,
// farmhouse and map-room headquarters, dugouts, railway saloons, hospital wards, parliament
// chambers, ship cabins, the Hall of Mirrors, cafés, mosques, cellars, corridors, bedrooms.
// Real architecture (openings with reveals, casements, shutters, drapes, doors, mouldings,
// fireplaces), default dressing, and light: sun or moon through the openings with volumetric
// shafts and dust in the shafts, sky fill from each window, lamps, fires and chandeliers.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, merge, cached } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh, Kit } from "./props.js";
import { clamp, lerp, smoothstep, DEG, rng, fbm2, noise2 } from "./util.js";
import { SIDE_ROT, wallLen, toWorld, faceOf, roomMaterials, buildWalls, buildWindow, buildView, buildDoor, buildFloor, buildCeiling, buildFireplace, column } from "./rooms-kit.js";
import { dressRoom, footprint } from "./rooms-dress.js";
import { SPECIAL } from "./rooms-special.js";

// ---------------------------------------------------------------- light shafts
// Volumetric light shaft through an opening: stacked additive slices from the opening to the floor.
const beamMats = new Map();
function beamMaterial(color, amt, bars = 0, duty = 0.45) {
  const key = color + ":" + amt + ":" + bars + ":" + duty;
  if (beamMats.has(key)) return beamMats.get(key);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: amt }, uTime: { value: 0 }, uBars: { value: bars }, uDuty: { value: duty } },
    vertexShader: `attribute vec3 snrm; varying vec2 vUv; varying vec3 vW; varying vec3 vN; void main(){ vUv = uv; vN = snrm; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; varying vec3 vN; uniform vec3 uColor; uniform float uAmt, uTime, uBars, uDuty;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        if (uBars > 0.0) { float b = fract(vUv.x * uBars); edge *= smoothstep(0.0, 0.08, b) * smoothstep(uDuty + 0.08, uDuty, b) * 1.6; }
        float fall = (1.0 - vUv.y * 0.7) * smoothstep(1.0, 0.65, vUv.y) * smoothstep(0.0, 0.2, vUv.y);
        // slices seen edge-on would read as bright lines: fade them by how squarely they face the eye
        float facing = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        fall *= smoothstep(0.08, 0.45, facing) * 1.25;
        float dust = 0.65 + 0.7 * n(vW * 2.2 + vec3(0.0, -uTime * 0.04, uTime * 0.02)) * n(vW * 0.7 + 3.1);
        float cam = smoothstep(0.6, 3.0, distance(cameraPosition, vW));
        gl_FragColor = vec4(uColor * uAmt * edge * fall * dust * cam, 1.0);
      }`,
  });
  beamMats.set(key, m);
  return m;
}
// corners: [bottomLeft, bottomRight, topRight, topLeft] (world); dir: light travel direction (world, y < 0)
// opts.bars: number of horizontal bars (louvres, slatted blinds) across the opening's height
export function lightBeam(corners, dir, color, amt, slices = 7, opts = {}) {
  const g = new THREE.Group();
  const d = dir.clone().normalize();
  const floorY = opts.floorY ?? 0;
  const toFloor = (p) => p.clone().addScaledVector(d, Math.max(0.2, (p.y - floorY) / Math.max(0.05, -d.y)));
  const [bl, br, tr, tl] = corners;
  const bars = opts.bars || 0;
  const quads = [];
  for (let i = 0; i < slices; i++) {
    const u = (i + 0.5) / slices;
    quads.push([bl.clone().lerp(br, u), tl.clone().lerp(tr, u)]);   // vertical slices across the width
  }
  const nh = bars ? bars : Math.max(3, slices - 3);
  for (let i = 0; i < nh; i++) {
    const u = bars ? (i + 0.28) / bars : (i + 0.5) / nh;           // horizontal slices (one per bar of light)
    quads.push([bl.clone().lerp(tl, u), br.clone().lerp(tr, u)]);
  }
  const pos = [], uv = [], idx = [], nrm = [];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const [a, b] of quads) {
    const a2 = toFloor(a), b2 = toFloor(b);
    const k = pos.length / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, b2.x, b2.y, b2.z, a2.x, a2.y, a2.z);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    e1.subVectors(b, a); e2.subVectors(a2, a); const n = e1.cross(e2).normalize();
    for (let i = 0; i < 4; i++) nrm.push(n.x, n.y, n.z);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("snrm", new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, beamMaterial(color, amt / Math.sqrt(slices + nh * 0.5), bars, opts.duty ?? 0.45));
  m.layers.set(1);
  m.frustumCulled = false;
  m.renderOrder = 5;
  g.add(m);
  g.userData.mat = m.material;
  return g;
}

// Dust motes that only show inside the sunlit shafts: each window is a rectangle the light passes.
function shaftDust(wins, dir, boxMin, boxSize, color, n = 700, opacity = 0.55) {
  const r = rng(11);
  const seeds = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) seeds[i] = r();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const N = Math.min(8, wins.length);
  const U = (f) => Array.from({ length: 8 }, (_, i) => (wins[i] ? f(wins[i]) : new THREE.Vector3()));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 1 }, uMin: { value: boxMin }, uSize: { value: boxSize }, uDir: { value: dir.clone().normalize() },
      uC: { value: U((w) => w.c) }, uAx: { value: U((w) => w.ax) }, uAy: { value: U((w) => w.ay) }, uNr: { value: U((w) => w.nrm) },
      uHalf: { value: Array.from({ length: 8 }, (_, i) => (wins[i] ? new THREE.Vector2(wins[i].hw, wins[i].hh) : new THREE.Vector2())) },
      uN: { value: N }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity },
    },
    vertexShader: `attribute vec4 seed; uniform float uTime, uScale; uniform vec3 uMin, uSize, uDir; uniform vec3 uC[8], uAx[8], uAy[8], uNr[8]; uniform vec2 uHalf[8]; uniform int uN;
      varying float vA;
      void main(){
        vec3 p = uMin + fract(seed.xyz + vec3(0.004, -0.006, 0.003) * uTime + 0.02 * vec3(sin(uTime * 0.3 + seed.w * 6.3), sin(uTime * 0.23 + seed.w * 4.1), cos(uTime * 0.27 + seed.w * 5.2))) * uSize;
        float lit = 0.0;
        for (int i = 0; i < 8; i++) {
          if (i >= uN) break;
          float s = dot(p - uC[i], uNr[i]) / max(dot(uDir, uNr[i]), 0.05);
          if (s <= 0.0) continue;
          vec3 q = p - uDir * s - uC[i];
          float u = abs(dot(q, uAx[i])) / uHalf[i].x, v = abs(dot(q, uAy[i])) / uHalf[i].y;
          lit = max(lit, (1.0 - smoothstep(0.85, 1.0, u)) * (1.0 - smoothstep(0.85, 1.0, v)));
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = lit > 0.01 ? (1.4 + 2.2 * fract(seed.w * 13.7)) * uScale / max(-mv.z, 0.4) * 2.2 : 0.0;
        vA = lit * (0.35 + 0.65 * fract(seed.w * 7.3)) * smoothstep(0.3, 1.2, -mv.z) * (0.6 + 0.4 * sin(uTime * 1.3 + seed.w * 20.0));
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c)) * vA * uOpacity; if (a < 0.003) discard; gl_FragColor = vec4(uColor * a, a); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  pts.renderOrder = 6;
  return { object: pts, update(t, ctx) { mat.uniforms.uTime.value = t; mat.uniforms.uScale.value = (ctx?.viewH || 540) / 540 * 3; } };
}

// ---------------------------------------------------------------- styles
// Styles: ministry, office, study, palace_study (alias kaiser), palace, salon (drawing), balkan, cabinet,
//  legation, telegraph, farmhouse, hq (maproom), ward (hospital), cafe, kahvehane, bedroom, schoolroom,
//  cellar, crypt, corridor, cabin, wardroom, carriage (saloon), dugout, pillbox, hall (mirrors: the Hall of
//  Mirrors), chamber (parliament), reichstag, meclis, tbmm, mosque. Special structures: rooms-special.js;
//  default dressing: rooms-dress.js; architecture: rooms-kit.js; textures: rooms-tex.js.
// Keys (all overridable per shot with `override: {...}`):
//  w, d, h: room size (m); T: wall thickness; wall: colour; wallFinish: damask | stripe | wallpaper |
//  plaster | whitewash | boiserie | panels | stone | brick | planks | tile | steel | chalk | concrete;
//  wains: dado colour (null = none), wainsH, dadoKind: panels | paint | tile | planks; skirting (height);
//  picture (rail height); cornice: colour | null, corniceH; dentils; trim: joinery colour; gilt;
//  pilasters, pilasterC; floor: colour, floorKind: parquet | versailles | boards | marble | cement |
//  tiles | flags | earth | carpet | deck | duckboards; floor2 (second marble colour);
//  ceiling: colour, ceilKind: flat | rose | coffered | beams | vault | none; rose; beamC; vaultRise; ribs;
//  windows: { side: left | right | back | front | both, sides: [...], n, at: [u...], w, h, y (sill),
//    arched, shutters: folding | closed, louvres (0 open .. 1 closed), slats, curtains (colour),
//    curtainsDrawn, pelmet, radiator, grille, bars, setback } or a list of such;
//  doors: [{ side, u, w, h, double, open, kind: panel | plank | glazed | baize, beyond: dark | lit, arched }];
//  fireplace: { side, u, kind: marble | stone | wood | hearth, lit, mirror } | null;
//  chandelier: crystal | gasolier | ring | wagon | true | false, chandeliers (count); sconces;
//  view: city | river | harbour | trees | forest | mountains | courtyard | snow | desert | sea | siding |
//    minarets | none; dress: dressing recipe; special: special structure; keyColor.
export const ROOM_STYLES = {
  ministry: {
    w: 9, d: 8, h: 5.0, T: 0.55, wall: 0x52604e, wallFinish: "damask", wains: 0x3a2618, wainsH: 1.05, cornice: 0x9a8a68, corniceH: 0.55, trim: 0x3a2618, picture: 3.9,
    floor: 0x6a4a30, floorKind: "parquet", ceiling: 0xa09884, ceilKind: "rose",
    windows: { side: "left", n: 2, w: 1.45, h: 3.1, y: 0.85, shutters: "folding", curtains: 0x4a1216, radiator: true },
    doors: [{ side: "back", u: 3.2, w: 1.5, h: 3.0, double: true }, { side: "front", u: -2.6, w: 1.1, h: 2.7 }],
    fireplace: { side: "right", u: -0.6, kind: "marble" }, chandelier: "gasolier", view: "courtyard", dress: "ministry",
  },
  office: {
    w: 6.5, d: 5.5, h: 3.9, T: 0.45, wall: 0x6a6450, wallFinish: "wallpaper", wains: 0x3a2a1c, wainsH: 1.0, cornice: 0x8a8070, corniceH: 0.3, trim: 0x3a2a1c,
    floor: 0x5a4028, floorKind: "boards", ceiling: 0x8a8474, ceilKind: "flat",
    windows: { side: "left", n: 2, w: 1.3, h: 2.3, y: 0.9, curtains: 0x2a1c14, radiator: true },
    doors: [{ side: "front", u: 1.8, w: 1.0, h: 2.4, kind: "glazed" }], view: "courtyard", dress: "office",
  },
  study: {
    w: 7, d: 6.5, h: 4.3, T: 0.6, wall: 0x6e5038, wallFinish: "boiserie", wains: 0x4a3222, wainsH: 1.0, cornice: 0x6e5038, corniceH: 0.4, trim: 0x3a2618,
    floor: 0x5a3a24, floorKind: "parquet", ceiling: 0x7a7060, ceilKind: "coffered", coffer: 1.6,
    windows: { side: "left", n: 1, w: 1.5, h: 2.9, y: 0.8, shutters: "folding", curtains: 0x3a2a1a, radiator: false },
    doors: [{ side: "front", u: -1.8, w: 1.3, h: 2.7, double: true }], view: "trees", dress: "study", stove: true,
  },
  palace_study: {
    w: 8.5, d: 8, h: 5.6, T: 0.7, wall: 0xd8d2bc, wallFinish: "boiserie", wains: 0xd0c8b0, wainsH: 0.95, cornice: 0xd8d0b8, corniceH: 0.6, trim: 0xd0c8b0, gilt: true, panelW: 1.2,
    floor: 0x7a5434, floorKind: "versailles", ceiling: 0xd0c8b4, ceilKind: "rose",
    windows: { side: "left", n: 2, w: 1.55, h: 3.5, y: 0.6, shutters: "folding", curtains: 0x5a4a2a, radiator: false },
    doors: [{ side: "back", u: 2.8, w: 1.6, h: 3.2, double: true }], fireplace: { side: "right", u: 0, kind: "marble", color: 0xd8d0c4 },
    chandelier: "crystal", view: "trees", dress: "palace_study", keyColor: 0xffe8c8,
  },
  palace: {
    w: 12, d: 12, h: 6.5, T: 0.8, wall: 0xcfc3a4, wallFinish: "boiserie", wains: 0xc8bc9c, wainsH: 0.95, cornice: 0xc8b890, corniceH: 0.8, trim: 0xc0b494, gilt: true, pilasters: true, pilasterC: 0xd8ccb0, panelW: 1.4,
    floor: 0x6a4a2c, floorKind: "versailles", ceiling: 0xd8ccb0, ceilKind: "coffered", coffer: 2.4, rose: true,
    windows: { side: "left", n: 3, w: 1.7, h: 4.0, y: 0.5, curtains: 0x5a1212, shutters: "folding" },
    doors: [{ side: "back", u: 0, w: 1.9, h: 3.8, double: true }], chandelier: "crystal", chandeliers: 1, portraits: 0, view: "river", dress: "palace",
  },
  salon: {
    w: 9, d: 8, h: 4.8, T: 0.65, wall: 0x9aa08a, wallFinish: "boiserie", wains: 0x8a907a, wainsH: 0.9, cornice: 0xb8b8a0, corniceH: 0.5, trim: 0x8a907a, gilt: true, panelW: 1.2,
    floor: 0x6a4a2c, floorKind: "parquet", ceiling: 0xc8c4b0, ceilKind: "rose",
    windows: { side: "left", n: 3, w: 1.3, h: 3.2, y: 0.05, curtains: 0x4a2a22, shutters: "folding" },
    doors: [{ side: "back", u: 2.6, w: 1.5, h: 3.0, double: true }], fireplace: { side: "right", u: 0, kind: "marble" }, chandelier: "crystal", view: "trees", dress: "salon",
  },
  balkan: {
    w: 8, d: 7, h: 4.8, T: 0.6, wall: 0xb8a47e, wallFinish: "plaster", wains: 0x5a4a36, wainsH: 1.1, dadoKind: "paint", cornice: 0xc8b898, corniceH: 0.35, trim: 0x4a3a2a, skirtingC: 0x3a2e22,
    floor: 0x6a5038, floorKind: "boards", ceiling: 0xc8bca4, ceilKind: "rose",
    windows: { side: "left", n: 2, w: 1.3, h: 2.8, y: 0.8, louvres: 0.9, slats: 38, louvreC: 0x3a4632, curtains: 0x6a5a3a, curtainsDrawn: 0, pelmet: false },
    doors: [{ side: "back", u: 2.6, w: 1.3, h: 2.8, double: true }], chandelier: "gasolier", view: "city", dress: "balkan", sunElev: 26, sunAz: -30, fillScale: 0.35,
  },
  cabinet: {
    w: 7.5, d: 11, h: 4.6, T: 0.6, wall: 0x5a5a48, wallFinish: "wallpaper", wains: 0x3a2a1c, wainsH: 1.0, cornice: 0x9a9078, corniceH: 0.45, trim: 0x3a2a1c,
    floor: 0x5a3a24, floorKind: "parquet", ceiling: 0x9a9280, ceilKind: "flat",
    windows: { side: "left", n: 3, w: 1.3, h: 2.8, y: 0.85, curtains: 0x4a1a14, shutters: "folding" },
    doors: [{ side: "front", u: 2.2, w: 1.4, h: 2.8, double: true }, { side: "right", u: 4.0, w: 1.1, h: 2.6 }], fireplace: { side: "right", u: -2.5, kind: "marble" },
    view: "river", dress: "cabinet", chandelier: false,
  },
  legation: {
    w: 8, d: 10, h: 5.6, T: 0.7, wall: 0xb0a488, wallFinish: "plaster", wains: 0x8a7a5e, wainsH: 1.1, dadoKind: "paint", cornice: 0xc8bca0, corniceH: 0.5, trim: 0x5a4a36, pilasters: true, pilasterC: 0xc0b498,
    floor: 0xb8b0a0, floor2: 0x34302c, floorKind: "marble", ceiling: 0xc8bca8, ceilKind: "coffered", coffer: 2.0,
    windows: { side: "left", n: 2, w: 1.4, h: 3.2, y: 0.9, shutters: "folding", curtains: 0x5a4a2a },
    doors: [{ side: "back", u: 0, w: 1.7, h: 3.3, double: true, open: 0.55, beyond: "lit" }, { side: "front", u: 0, w: 1.8, h: 3.4, double: true }],
    stairs: { side: "back", depth: 2.6, height: 0.85, steps: 5 }, chandelier: "gasolier", view: "city", dress: "legation",
  },
  telegraph: {
    w: 5.2, d: 4.8, h: 3.5, T: 0.5, wall: 0xc4c0b0, wallFinish: "whitewash", wains: 0x2e3e30, wainsH: 1.25, dadoKind: "paint", cornice: null, trim: 0x2e3e30, skirting: 0.15,
    floor: 0x5a4a36, floorKind: "boards", ceiling: 0xb8b4a4, ceilKind: "flat",
    windows: { side: "left", n: 1, w: 1.25, h: 1.9, y: 0.95, curtains: false, bars: true },
    doors: [{ side: "front", u: 1.4, w: 1.0, h: 2.3, kind: "glazed" }], view: "city", dress: "telegraph", sunElev: 34,
  },
  farmhouse: {
    w: 7, d: 6, h: 3.0, T: 0.65, wall: 0xb4ac9a, wallFinish: "whitewash", grime: 0.55, wains: null, cornice: null, trim: 0x3a2a1c, skirting: 0,
    floor: 0x6a6258, floorKind: "flags", ceiling: 0x4a3a2a, ceilKind: "beams", beamC: 0x2e2218, beamSpacing: 0.55,
    windows: { side: "left", n: 2, w: 0.9, h: 1.2, y: 1.0, shutters: "folding", curtains: false, bars: true, setback: 0.45 },
    doors: [{ side: "front", u: 1.8, w: 1.0, h: 2.1, kind: "plank" }], fireplace: { side: "right", u: 0.4, kind: "hearth" }, view: "trees", dress: "farmhouse", keyColor: 0xffd0a0,
  },
  hq: {
    w: 9, d: 8, h: 4.2, T: 0.5, wall: 0x7a7460, wallFinish: "wallpaper", wains: 0x4a3a2a, wainsH: 1.0, cornice: 0x9a9280, corniceH: 0.35, trim: 0x3a2a1c,
    floor: 0x4a3626, floorKind: "boards", ceiling: 0x9a9484, ceilKind: "flat",
    windows: { side: "left", n: 3, w: 1.3, h: 2.6, y: 0.9, curtains: 0x3a3024, radiator: true },
    doors: [{ side: "front", u: 2.8, w: 1.4, h: 2.7, double: true }], view: "city", dress: "hq", chandelier: "gasolier",
  },
  ward: {
    w: 8.5, d: 16, h: 4.5, T: 0.55, wall: 0xc4c0b2, wallFinish: "whitewash", wains: 0x7a8a78, wainsH: 1.4, dadoKind: "paint", cornice: null, trim: 0x5a6a58, skirting: 0.15,
    floor: 0x7a6a52, floorKind: "boards", ceiling: 0xc0bcb0, ceilKind: "flat",
    windows: { side: "both", n: 4, w: 1.2, h: 2.6, y: 1.1, curtains: false, bars: true },
    doors: [{ side: "front", u: 0, w: 1.6, h: 2.8, double: true }], view: "trees", dress: "ward", emblem: "crucifix",
  },
  cafe: {
    w: 8, d: 7, h: 4.0, T: 0.45, wall: 0x4a2e1c, wallFinish: "boiserie", wains: 0x3a2214, wainsH: 1.1, cornice: 0x5a3a24, corniceH: 0.35, trim: 0x3a2214, picture: 2.4, panelW: 0.9,
    floor: 0x5a2c22, floor2: 0x7a6e5c, floorKind: "cement", ceiling: 0xa89c80, ceilKind: "flat", ceilPat: "tiles",
    windows: { side: "left", n: 2, w: 2.2, h: 2.7, y: 0.5, curtains: false, bars: true },
    doors: [{ side: "front", u: -2.4, w: 1.1, h: 2.6, kind: "glazed" }], view: "city", dress: "cafe",
  },
  bedroom: {
    w: 5, d: 5.5, h: 3.8, T: 0.6, wall: 0x6a6a58, wallFinish: "wallpaper", wains: 0x4a3a2a, wainsH: 0.9, cornice: 0x9a9480, corniceH: 0.3, trim: 0x3a2a1c,
    floor: 0x5a3a24, floorKind: "parquet", ceiling: 0x9a9484, ceilKind: "flat",
    windows: { side: "left", n: 1, w: 1.3, h: 2.5, y: 0.85, curtains: 0x3a3a2a, shutters: "folding" },
    doors: [{ side: "front", u: 1.3, w: 1.0, h: 2.5 }], view: "trees", dress: "bedroom",
  },
  schoolroom: {
    w: 8, d: 7.5, h: 3.8, T: 0.5, wall: 0xc4c0b0, wallFinish: "whitewash", wains: 0x5a4a3a, wainsH: 1.2, dadoKind: "paint", cornice: null, trim: 0x4a3a2a, skirting: 0.15,
    floor: 0x6a5842, floorKind: "boards", ceiling: 0xb8b4a4, ceilKind: "flat",
    windows: { side: "left", n: 3, w: 1.2, h: 2.2, y: 1.0, curtains: false },
    doors: [{ side: "front", u: 2.8, w: 1.0, h: 2.3, kind: "plank" }], view: "trees", dress: "schoolroom",
  },
  cellar: {
    w: 7, d: 9, h: 2.3, T: 0.8, wall: 0x8a8272, wallFinish: "stone", wains: null, cornice: null, skirting: 0,
    floor: 0x6a645a, floorKind: "flags", ceiling: 0x8a8272, ceilKind: "vault", ceilPat: "stone", vaultRise: 1.3, ribSpacing: 2.6,
    windows: null, doors: [{ side: "front", u: 0, w: 1.1, h: 2.1, kind: "plank", arched: true }], chandelier: false, dress: "cellar", keyColor: 0xffc890,
  },
  corridor: {
    w: 3.2, d: 20, h: 4.6, T: 0.5, wall: 0xd0c8b4, wallFinish: "boiserie", wains: 0xc4bca4, wainsH: 0.95, cornice: 0xc8bea4, corniceH: 0.45, trim: 0xb8ae94, gilt: true, panelW: 1.3,
    floor: 0x5a3a24, floorKind: "parquet", ceiling: 0xc8c0aa, ceilKind: "flat",
    windows: null, doors: [{ side: "left", u: -5, w: 1.4, h: 3.0, double: true }, { side: "right", u: 2, w: 1.4, h: 3.0, double: true }, { side: "left", u: 5, w: 1.4, h: 3.0, double: true }, { side: "back", u: 0, w: 1.6, h: 3.2, double: true, open: 0.3, beyond: "lit" }],
    view: "none", dress: "corridor",
  },
  // legacy names kept working
  cabin: {
    special: "cabin", w: 5.2, d: 6.5, h: 2.4, T: 0.35, wall: 0xcfcabb, wallFinish: "boiserie", wains: 0x4a2616, wainsH: 0.9, panelW: 0.7, trim: 0x4a2616, cornice: null, skirting: 0.12,
    floor: 0x4a3a2a, floorKind: "deck", ceiling: 0xd0ccc0, ceilKind: "flat", ceilPat: "plaster",
    windows: { sides: ["left", "right"], n: 3, round: true, w: 0.44, h: 0.44, y: 1.25 }, portholes: true,
    doors: [{ side: "front", u: 1.5, w: 0.8, h: 1.95, kind: "panel" }], view: "harbour", keyColor: 0xffe0c0,
  },
  carriage: {
    special: "carriage", w: 2.75, d: 12, h: 2.1, T: 0.12, wall: 0x5a4430, wallFinish: "boiserie", wains: 0x3a2a1c, wainsH: 0.8, panelW: 0.6, trim: 0x3a2214, cornice: null, skirting: 0.1,
    floor: 0x3a2a20, floorKind: "carpet", ceiling: 0xc8bca0, ceilKind: "none",
    windows: { sides: ["left", "right"], n: 5, w: 0.85, h: 0.9, y: 0.82, bars: false, casing: true, casingW: 0.07, setback: 0.06, sillC: 0x3a2214 },
    doors: [{ side: "back", u: 0, w: 0.8, h: 1.95, kind: "glazed" }, { side: "front", u: 0, w: 0.8, h: 1.95, kind: "glazed" }], view: "forest",
  },
  hall: { special: "mirrors", w: 10.5, d: 73, h: 12.3, T: 0.9, wall: 0xc8b890, gilt: true, floor: 0x6a4a2c, floorKind: "versailles", view: "trees", windows: null },
  chamber: {
    special: "chamber", w: 18, d: 16, h: 10, T: 0.7, wall: 0x866a4a, wallFinish: "boiserie", wains: 0x3a2618, wainsH: 1.2, panelW: 1.3, trim: 0x3a2618, floor: 0x3a2618, floorKind: "boards", ceiling: 0x8a7a5a, ceilKind: "coffered", coffer: 2.2, cornice: 0x8a6a3a, corniceH: 0.6,
    windows: { sides: ["left", "right"], n: 4, w: 1.6, h: 2.8, y: 6.0, arched: true, bars: true }, doors: [{ side: "front", u: 0, w: 1.8, h: 3.2, double: true }], view: "city", sunElev: 38,
  },
  mosque: { special: "mosque", w: 16, d: 16, h: 10, wall: 0xb8ac90, wallFinish: "plaster", floor: 0x6a1e1a, floorKind: "carpet", view: "minarets", windows: null, doors: [] },
  dugout: { special: "dugout", w: 3.6, d: 5.5, h: 2.05, view: "none", windows: null, doors: [] },
  wardroom: {
    special: "cabin", wardroom: true, w: 7, d: 9, h: 2.5, T: 0.35, wall: 0x5a3a24, wallFinish: "boiserie", wains: 0x3a2214, wainsH: 0.9, panelW: 0.8, trim: 0x3a2214, cornice: null, skirting: 0.12,
    floor: 0x3a2a20, floorKind: "carpet", ceiling: 0xd0ccc0, ceilKind: "flat", windows: { sides: ["left", "right"], n: 4, round: true, w: 0.44, h: 0.44, y: 1.3 }, portholes: true,
    doors: [{ side: "front", u: 2.2, w: 0.85, h: 1.95 }], fireplace: { side: "back", u: -1.8, kind: "wood" }, view: "harbour",
  },
};
// aliases
Object.assign(ROOM_STYLES, {
  kaiser: { ...ROOM_STYLES.palace_study }, drawing: { ...ROOM_STYLES.salon }, maproom: { ...ROOM_STYLES.hq }, crypt: { ...ROOM_STYLES.cellar, crypt: true, h: 2.6, vaultRise: 1.6 },
  hospital: { ...ROOM_STYLES.ward }, mirrors: { ...ROOM_STYLES.hall }, saloon: { ...ROOM_STYLES.carriage }, parliament: { ...ROOM_STYLES.chamber },
  reichstag: { ...ROOM_STYLES.chamber, layout: "hemicycle", skylight: true, flag: "germany" },
  meclis: { ...ROOM_STYLES.chamber, layout: "horseshoe", w: 16, d: 15, h: 8, wall: 0xc0b498, wallFinish: "plaster", floor: 0x6a1e1a, floorKind: "carpet", ottoman: true, flag: "ottoman" },
  tbmm: { ...ROOM_STYLES.chamber, layout: "rows", w: 11, d: 14, h: 5.2, wall: 0xc8c0a8, wallFinish: "plaster", wains: 0x5a4028, dadoKind: "planks", floor: 0x6a5038, floorKind: "boards", ceiling: 0x6a5038, ceilKind: "beams", beamSpacing: 0.9, cornice: null, ottoman: true, flag: "ottoman", modest: true, windows: { sides: ["left", "right"], n: 5, w: 1.1, h: 2.0, y: 1.2, bars: true }, doors: [{ side: "front", u: 3.5, w: 1.2, h: 2.4, double: true }] },
  pillbox: { ...ROOM_STYLES.dugout, concrete: true, w: 3.4, d: 4.2, h: 2.1 },
  kahvehane: { ...ROOM_STYLES.cafe, kahvehane: true, wall: 0xc0b498, wallFinish: "whitewash", wains: 0x5a3a24, dadoKind: "planks", picture: undefined, floor: 0x7a6a52, floorKind: "boards", ceilPat: "planks", ceiling: 0x5a4028, ceilKind: "beams", view: "minarets" },
});

function resolveStyle(name, s) {
  const base = ROOM_STYLES[name] || ROOM_STYLES.ministry;
  const st = { ...base, ...(s.override || {}) };
  // shot-level shortcuts
  for (const k of ["fireplace", "doors", "view", "chandelier", "chandeliers", "stairs", "layout", "columns", "kahvehane", "crypt", "straw", "school", "trophies", "concrete", "chalk", "ruined", "treaty", "steel", "skylight", "galleries", "rows", "blinds", "roof", "bays", "wardroom", "icons", "occupancy"]) if (s[k] !== undefined) st[k] = s[k];
  if (s.windows === false) st.windows = null;
  else if (s.windows && typeof s.windows === "object") st.windows = Array.isArray(s.windows) ? s.windows : { ...(Array.isArray(st.windows) ? st.windows[0] : st.windows || {}), ...s.windows };
  if (s.shutters !== undefined && st.windows && !Array.isArray(st.windows)) st.windows = { ...st.windows, louvres: s.shutters === false ? null : s.shutters };
  if (s.curtains !== undefined && st.windows && !Array.isArray(st.windows)) st.windows = { ...st.windows, curtains: s.curtains };
  if (st.curtains !== undefined && st.windows && !Array.isArray(st.windows) && st.windows.curtains === undefined) st.windows = { ...st.windows, curtains: st.curtains };
  if (st.T == null) st.T = 0.5;
  return st;
}

// ---------------------------------------------------------------- the room set
// Options (s): style (see ROOM_STYLES), time: day | dusk | dawn | night, weather: clear | overcast | rain |
//  fog | snow; override: {style keys}; furniture: [prop specs] (explicit furniture; `at` in room
//  coordinates, room centred on the origin, back wall at z = -d/2, windows usually on the left, x = -w/2);
//  dress: true (default) | false | "sparse" (default dressing); desk / table / counter: false (drop the
//  style's centrepiece); windows: false | {...} (merge into the style's windows); shutters: 0..1 (louvres);
//  curtains; doors: [...]; fireplace: {...} | null; view; open: [sides] (walls left out);
//  sun / moon (intensity), sunElev, sunAz (degrees), moonShadow (false), beams (false), beamAmt, rays,
//  dust (false), fill (director fill ratio), lamps: false (style's practical lights off), fire: bool,
//  chandelier: false | kind, chandelierPower, clockTime, keyPower, seats: false (no auto chair for sitting
//  actors), bake: false (keep furniture as separate meshes), bounce: false, windowFill, fillScale, fills.
//  See rooms-special.js for layout, rows, galleries, skylight, roof, blinds, bays, treaty, chalk, concrete,
//  steel, wardroom; and columns, stairs, kahvehane, crypt, straw, school, trophies, icons, occupancy, ruined.
//  Anchors (for cameras and lookAt): center, window, door, desk, table, head, lamp, fireplace, landing,
//  tribune, president, benches, gallery, mihrab, minbar, dome, signing, stairs, slit, throne, key.
//  Staging: the room is centred on the origin; the style's centrepiece desk faces +Z with its sitter at the
//  -Z side; the cabinet table runs along Z (chairs at x = +-0.98, head seat at z = -len/2 - 0.5).
//  Dressing keeps clear of film furniture, actors (and their walk paths), doors, windows, the fireplace
//  and the estimated camera position / sight lines of the shot.
SETS.room = (s, ctx) => {
  const style = ROOM_STYLES[s.style] ? s.style : "ministry";
  const st = resolveStyle(style, s);
  const group = new THREE.Group();
  const W = st.w, D = st.d, H = st.h, T = st.T;
  const time = s.time || "night";
  const night = time === "night";
  const low = time === "dusk" || time === "dawn";
  const weather = s.weather || "clear";
  const dull = weather === "overcast" || weather === "rain" || weather === "fog" || weather === "snow";
  const kit = new Kit();
  const room = {
    s, st, ctx, style, W, D, H, T, time, night, low, dull, weather, kit, group, mats: roomMaterials(st),
    walls: {}, fixtures: {}, anchors: {}, updates: [], lightsWanted: [], local: [], windows: [], occupied: [], decor: [], camZones: [],
    windowSide: null, keyColor: st.keyColor,
  };
  for (const side of ["back", "front", "left", "right"]) {
    room.walls[side] = { len: wallLen(side, W, D), pos: side === "back" ? [0, 0, -D / 2] : side === "front" ? [0, 0, D / 2] : side === "left" ? [-W / 2, 0, 0] : [W / 2, 0, 0], openings: [], skip: !!(s.open && s.open.includes(side)) };
  }
  planOpenings(room);
  // ---------------------------------------------------------------- placement: film furniture, actors, camera
  const furn = [];
  const bake = s.bake !== false;
  const addProp = (spec, baked = bake) => {
    const make = PROPS[spec.type];
    if (!make) { console.warn("unknown prop", spec.type); return null; }
    const p = make(spec, ctx);
    group.add(p.object);
    if (baked) kit.bake(p.object, group);
    if (p.update) furn.push(p);
    return p;
  };
  room.addProp = addProp;
  for (const a of ctx?.spec?.actors || []) {
    const pts = [a.at || [0, 0]];
    for (const act of a.acts || []) { const w = act.walk || act.run; if (w) for (const q of Array.isArray(w[0]) ? w : [w]) pts.push(q); }
    for (const q of pts) room.occupied.push({ x0: q[0] - 0.4, x1: q[0] + 0.4, z0: q[1] - 0.4, z1: q[1] + 0.4, actor: true });
  }
  room.camZones = estimateCameras(ctx?.spec, room);
  for (const f of s.furniture || []) {
    const fp = footprint(f);
    if (fp && f.at) occupy(room, f.at[0], f.at.length > 2 ? f.at[2] : f.at[1], fp, f.face ?? 0, "film");
    addProp(f);
  }
  room.put = (spec, o = {}) => {
    if (!o.onTop && !spec.force) {
      const fp = footprint(spec);
      if (fp) {
        const [x, z] = [spec.at[0], spec.at.length > 2 ? spec.at[2] : spec.at[1]];
        if (!fits(room, x, z, fp, spec.face ?? 0, o.wall, o.u, spec)) return null;
        occupy(room, x, z, fp, spec.face ?? 0, "dress");
      }
    }
    const lit = spec.type === "lamp" || spec.type === "oillamp" || spec.type === "candles" || spec.type === "pendant" || spec.type === "sconce" || spec.type === "stove" || spec.type === "chandelier";
    if (lit && s.lamps === false) spec = { ...spec, power: 0, lit: false };
    return addProp(spec) || null;
  };
  room.hang = (spec, side, u, y) => {
    const w = (spec.w ?? 0.8) + 0.2, h = (spec.h ?? (spec.type === "sconce" ? 0.4 : spec.type === "clock" ? 0.5 : spec.type === "antlers" ? 0.6 : spec.type === "phone" ? 0.4 : 0.9)) + 0.1;
    const wd = room.walls[side];
    if (!wd || wd.skip) return null;
    if (Math.abs(u) + w / 2 > wd.len / 2 - 0.1) return null;
    for (const o of wd.openings) if (Math.abs(o.x - u) < o.w / 2 + 0.2 + w / 2 && y - h / 2 < o.y + o.h + 0.35 && y + h / 2 > o.y - 0.05) return null;
    for (const d of room.decor) if (d.side === side && Math.abs(d.u - u) < (d.w + w) / 2 && Math.abs(d.y - y) < (d.h + h) / 2) return null;
    const fx = room.fixtures.fireplace;
    if (fx && fx.side === side && Math.abs(fx.u - u) < fx.width / 2 + w / 2 && y - h / 2 < fx.mantel + 0.1) return null;
    room.decor.push({ side, u, y, w, h });
    return room.put(spec, { onTop: true });
  };
  room.wallFree = (side, u, w, top = 3) => {
    const wd = room.walls[side];
    for (const o of wd.openings) if (Math.abs(o.x - u) < o.w / 2 + w / 2 && o.y < top) return false;
    return true;
  };
  // ---------------------------------------------------------------- shell
  if (st.special && SPECIAL[st.special] && SPECIAL[st.special].replaceShell) SPECIAL[st.special](room);
  else {
    buildFloor(room);
    buildWalls(room);
    buildCeiling(room);
    for (const side of ["back", "front", "left", "right"]) {
      const wd = room.walls[side];
      if (wd.skip) continue;
      kit.push(wd.pos, [0, SIDE_ROT[side], 0]);
      for (const o of wd.openings) {
        if (o.kind === "window" && !o.round) buildWindow(room, side, o, o.win);
        else if (o.kind === "door") buildDoor(room, side, o, o.door);
      }
      kit.pop();
    }
    if (st.fireplace && s.fireplace !== null) {
      const fp = st.fireplace;
      const res = buildFireplace(room, fp.side, fp.u ?? 0, { ...fp, lit: s.fire ?? fp.lit ?? (night || low) });
      room.fixtures.fireplace = { ...res, side: fp.side, u: fp.u ?? 0 };
      if (res.group) { group.add(res.group); room.updates.push(res.update); }
      room.anchors.fireplace = toWorld(fp.side, fp.u ?? 0, 0.9, 0.6, W, D);
      if (fp.mirror !== false && fp.kind !== "hearth") room.decorQueue = [{ side: fp.side, u: fp.u ?? 0, y: res.mantel + 0.95, n: res.z0 + 0.03, spec: { type: fp.over || "mirror", w: 1.2, h: 1.3, seed: 3 } }];
      if (fp.kind !== "hearth") room.shelfQueue = [{ side: fp.side, u: fp.u ?? 0, y: res.mantel, n: res.z0 + 0.15, spec: { type: "clock", kind: "mantel", time: s.clockTime || "10:59" } }, ...[-1, 1].map((sx) => ({ side: fp.side, u: (fp.u ?? 0) + sx * 0.6, y: res.mantel, n: res.z0 + 0.15, spec: { type: "candles", kind: "sticks", n: 1, power: 0 } }))];
    }
    if (st.stairs) buildStairs(room, st.stairs);
    if (st.special && SPECIAL[st.special]) SPECIAL[st.special](room);
    if (st.columns) { const cs = st.columns === true ? { n: 2, z: -D / 2 + 1.6 } : st.columns; for (let i = 0; i < (cs.n ?? 2); i++) column(kit, (i - ((cs.n ?? 2) - 1) / 2) * (cs.gap ?? W / 2.2), cs.z ?? (-D / 2 + 1.6), H - 0.02, { kind: cs.kind || "corinthian", r: cs.r ?? 0.24, mat: room.mats.gilt ? M("rcolw", { color: 0xe0d8c4, roughness: 0.3 }) : undefined, capMat: room.mats.gilt || undefined }); }
  }
  // views through the windows
  for (const side of ["back", "front", "left", "right"]) {
    const wd = room.walls[side];
    const hasWin = wd.openings.some((o) => o.kind === "window");
    const wg = new THREE.Group();
    wg.position.set(...wd.pos); wg.rotation.y = SIDE_ROT[side] * DEG;
    if (hasWin && !wd.skip) { const v = buildView(room, side, wd.len); if (v) wg.add(v); }
    for (const l of room.local) if (l.side === side) wg.add(l.obj);
    if (wg.children.length) group.add(wg);
  }
  // ---------------------------------------------------------------- dressing
  for (const q of room.decorQueue || []) { const [x, , z] = toWorld(q.side, q.u, q.y, q.n, W, D); room.decor.push({ side: q.side, u: q.u, y: q.y, w: (q.spec.w ?? 1) + 0.3, h: (q.spec.h ?? 1) + 0.2 }); room.put({ ...q.spec, at: [x, z], y: q.y, face: faceOf(q.side) }, { onTop: true }); }
  if (s.dress !== false) for (const q of room.shelfQueue || []) room.put({ ...q.spec, at: toWorld(q.side, q.u, q.y, q.n, W, D), face: faceOf(q.side) }, { onTop: true });
  dressRoom(room);
  // radiators under windows, and the style's chandelier(s)
  if (st.windows && s.dress !== false) for (const side of ["back", "front", "left", "right"]) for (const o of room.walls[side].openings) if (o.kind === "window" && o.win.radiator && o.y > 0.6) room.put({ type: "radiator", w: Math.min(1.2, o.w - 0.2), h: Math.min(0.75, o.y - 0.1), at: toWorld(side, o.x, 0, 0.12, W, D).filter((_, i) => i !== 1), face: faceOf(side) }, { onTop: true });
  const chand = s.chandelier === false ? null : (st.chandelier === true ? "crystal" : st.chandelier);
  if (chand && !st.special) {
    const n = st.chandeliers || 1;
    const lampsOn = (night || (low && s.lamps !== false)) && s.lamps !== false && s.chandelierOn !== false;
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0 : -D / 2 + ((i + 0.5) * D) / n;
      const drop = chand === "ring" ? 1.2 : Math.min(1.4, H * 0.24);
      addProp({ type: "chandelier", kind: chand, at: [0, z], y: H - drop - 0.2, drop, power: lampsOn ? (s.chandelierPower ?? (chand === "gasolier" ? 2.2 : 3.0)) : 0, range: Math.max(W, 10), r: st.gilt ? 0.75 : 0.55 });
    }
  }
  // actors in sitting poses without a seat get a chair
  if (s.seats !== false) for (const a of ctx?.spec?.actors || []) {
    if (!/^sit/.test(a.pose || "") || !a.at) continue;
    const near = [...(s.furniture || [])].some((f) => /chair|armchair|sofa|bench|bed/.test(f.type) && f.at && Math.hypot(f.at[0] - a.at[0], (f.at.length > 2 ? f.at[2] : f.at[1]) - a.at[1]) < 0.7);
    if (near) continue;
    const f = (a.face ?? 0) * DEG;
    addProp({ type: "chair", kind: st.seatKind || (style === "farmhouse" || style === "telegraph" || style === "dugout" ? "kitchen" : style === "palace" || style === "palace_study" ? "fauteuil" : "dining"), color: st.seatColor, at: [a.at[0] - Math.sin(f) * 0.2, (a.y ?? 0), a.at[1] - Math.cos(f) * 0.2], face: a.face ?? 0 });
  }
  // ---------------------------------------------------------------- light
  lightRoom(room);
  kit.build(group);
  const anchors = { center: [0, 1.2, 0], ...room.anchors };
  if (!anchors.window) anchors.window = [0, 2, -D / 2];
  const hatch = s.hatchAmt;
  return {
    group, grade: s.grade || (night ? "lamp" : time === "dusk" ? "dusk" : time === "dawn" ? "dawn" : dull ? "overcast" : "day"),
    camBounds: room.camBounds || [[-W / 2 + 0.3, 0.3, -D / 2 + 0.3], [W / 2 - 0.3, H - 0.3, D / 2 - 0.3]],
    rimDir: room.rimDir || [-0.5, 0.4, -0.7],
    rimColor: night ? [0.5, 0.62, 0.95] : [1.0, 0.92, 0.8],
    rimAmt: room.rimAmt ?? 0.55,
    keyColor: s.keyColor ?? room.keyColor ?? (night ? 0xffc890 : low ? 0xffc8a0 : 0xfff0e0), keyPower: s.keyPower ?? room.keyPower,
    backColor: night ? 0x8aa4e8 : 0xd8e0f0, backPower: s.backPower ?? (night ? 5 : 4),
    fill: room.fill, groundY: room.groundY, hatchAmt: hatch,
    anchors,
    update(t) {
      for (const u of room.updates) u(t, ctx);
      for (const p of furn) p.update && p.update(t, ctx);
      for (const b of room.beams || []) b.userData.mat.uniforms.uTime.value = t;
    },
    raysAt(t, camera) {
      if (!room.raysPos || !s.rays) return null;
      const v = room.raysPos.clone().project(camera);
      if (v.z > 1) return null;
      return { pos: [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5], amount: s.rays };
    },
    fx: [],
  };
};

// ---------------------------------------------------------------- planning
function winSpecs(st) {
  if (!st.windows) return [];
  const list = Array.isArray(st.windows) ? st.windows : [st.windows];
  const out = [];
  for (const w of list) {
    const sides = w.sides || (w.side === "both" ? (["left", "right"]) : [w.side || "left"]);
    for (const side of sides) out.push({ ...w, side });
  }
  return out;
}
function planOpenings(room) {
  const { st, W, D } = room;
  const T = st.T;
  for (const d of st.doors || []) {
    const wd = room.walls[d.side];
    if (!wd) continue;
    const w = d.w ?? 1.2, h = d.h ?? 2.5;
    const u = clamp(d.u ?? 0, -wd.len / 2 + w / 2 + 0.3, wd.len / 2 - w / 2 - 0.3);
    const y = d.y ?? (st.stairs && (st.stairs.side || "back") === d.side ? st.stairs.height ?? 0.85 : 0);
    wd.openings.push({ x: u, w, y, h, kind: "door", arched: !!d.arched, casing: 0.2, door: d });
    if (!room.anchors.door) room.anchors.door = toWorld(d.side, u, 1.4, 0.3, W, D);
  }
  const fp = st.fireplace;
  const blocked = (side, u, w) => {
    const wd = room.walls[side];
    for (const o of wd.openings) if (Math.abs(o.x - u) < (o.w + w) / 2 + 0.35) return true;
    if (fp && fp.side === side && Math.abs((fp.u ?? 0) - u) < (w + 2.3) / 2) return true;
    return false;
  };
  for (const w of winSpecs(st)) {
    const wd = room.walls[w.side];
    if (!wd) continue;
    const n = w.n ?? 2, ww = w.w ?? 1.4, wh = w.h ?? 2.6;
    const us = w.at || Array.from({ length: n }, (_, i) => -wd.len / 2 + ((i + 0.5) * wd.len) / n + (w.offset ?? 0));
    for (const u of us) {
      if (blocked(w.side, u, ww)) continue;
      wd.openings.push({ x: u, w: ww, y: w.y ?? 0.9, h: wh, kind: "window", arched: !!w.arched, round: !!w.round, casing: 0.15, win: w });
      if (!room.windowSide) room.windowSide = w.side;
    }
  }
  if (room.windowSide) {
    const ops = room.walls[room.windowSide].openings.filter((o) => o.kind === "window");
    const o = ops[Math.floor(ops.length / 2)];
    room.anchors.window = toWorld(room.windowSide, o.x, o.y + o.h * 0.5, 0.2, W, D);
  }
}

// a flight of steps across the room up to a landing (legation halls); sets room.groundY
function buildStairs(room, sp) {
  const { kit, W, D, mats } = room;
  const side = sp.side || "back";
  const depth = sp.depth ?? 2.6, height = sp.height ?? 0.85, n = sp.steps ?? 5;
  const run = 0.32 * n;
  const landing = depth - run;
  const stone = M("rstairs", { color: 0xb8b0a0, roughness: 0.5, pattern: "stone", patScale: 1.6 });
  const zBack = -D / 2;
  kit.box(W, height, landing, stone, [0, height / 2, zBack + landing / 2]);
  for (let i = 0; i < n; i++) {
    const h = height * (i + 1) / (n + 1), z0 = zBack + landing + (n - 1 - i) * 0.32;
    kit.box(W - 2.4, height - h + 0.001, 0.32, stone, [0, (height - h) / 2, z0 + 0.16 + 0.0]);
  }
  // balustrades on the landing edge either side of the flight
  const bal = M("rbal", { color: 0xc8c0b0, roughness: 0.5 });
  for (const sx of [-1, 1]) {
    const x0 = sx * (W / 2 - 0.6);
    kit.box(1.2, 0.12, 0.3, bal, [x0, height + 0.95, zBack + landing - 0.1]);
    kit.box(1.24, 0.1, 0.34, bal, [x0, height + 0.05, zBack + landing - 0.1]);
    for (let i = 0; i < 6; i++) kit.add(cached("baluster", () => lathe([[0.05, 0], [0.07, 0.1], [0.05, 0.2], [0.08, 0.45], [0.04, 0.72], [0.06, 0.8]], 10)), bal, [x0 - 0.5 + i * 0.2, height + 0.1, zBack + landing - 0.1]);
    kit.box(0.3, 1.2, 0.3, bal, [sx * (W / 2 - 1.2), height / 2 + 0.6, zBack + landing - 0.1 + 0.0]);
    // stair side walls (cheeks)
    kit.box(0.2, height, run, stone, [sx * (W / 2 - 1.1), height / 2, zBack + landing + run / 2]);
  }
  const zl = zBack + landing, zf = zl + run;
  room.groundY = (x, z) => (z < zl ? height : z > zf ? 0 : height * (1 - (z - zl) / run) * (Math.abs(x) < W / 2 - 1.2 ? 1 : 1));
  room.anchors.landing = [0, height + 1.5, zBack + landing / 2];
  room.occupied.push({ x0: -W / 2, x1: W / 2, z0: zBack, z1: zf, stairs: true });
  // the door onto the landing leads to the study: raise its openings' floor visually by the landing
}

// ---------------------------------------------------------------- camera estimate
// Where will the director put the camera? Same framing maths as director.js (static part), so the
// dressing can keep the camera position and its line of sight clear. Returns [{ pos, target }].
const FRAME_H = { ecu: 0.2, closeup: 0.36, medium: 1.05, cowboy: 1.5, full: 2.3, wide: 6.5, vista: 22 };
const FOV = { ecu: 22, closeup: 26, medium: 30, cowboy: 32, full: 34, wide: 36, vista: 38 };
function estimateCameras(spec, room) {
  const cam = spec && spec.cam;
  if (!cam) return [];
  const actors = new Map((spec.actors || []).map((a) => [a.id, a]));
  const bounds = room.camBoundsEst || [[-room.W / 2 + 0.3, 0.3, -room.D / 2 + 0.3], [room.W / 2 - 0.3, room.H - 0.3, room.D / 2 - 0.3]];
  const clampB = (p) => [clamp(p[0], bounds[0][0], bounds[1][0]), clamp(p[1], bounds[0][1], bounds[1][1]), clamp(p[2], bounds[0][2], bounds[1][2])];
  const point = (id, part) => {
    if (Array.isArray(id)) return id;
    const a = actors.get(id);
    if (!a) return room.anchors[id] || null;
    const sit = /^sit/.test(a.pose || "") ? 0.45 : 0;
    const y = (a.y ?? 0) + (part === "head" ? 1.64 : part === "chest" ? 1.35 : 0.95) - sit;
    return [a.at?.[0] ?? 0, y, a.at?.[1] ?? 0];
  };
  const out = [];
  if (cam.keys) {
    for (const k of cam.keys) { const look = typeof k.look === "string" ? point(k.look, "head") : k.look; if (k.pos && look) out.push({ pos: clampB(k.pos), target: look, keyed: true }); }
    return out;
  }
  const type = cam.type || "full";
  const part = cam.part || (type === "closeup" || type === "ecu" ? "head" : type === "medium" ? "chest" : "body");
  const sp = point(cam.on, part);
  if (!sp) return [];
  const fov = cam.fov ?? FOV[type] ?? 34;
  let dist = cam.dist ?? ((cam.frame ?? FRAME_H[type] ?? 2.3) / 2) / Math.tan((fov * DEG) / 2);
  const elev0 = (cam.elev ?? (type === "wide" || type === "vista" ? 12 : 2)) * DEG;
  const a0 = (cam.angle ?? 20) * DEG;
  const mv = cam.move || "static";
  const samples = mv === "orbit" ? [-0.5, 0, 0.5].map((u) => a0 + u * (cam.arc ?? 60) * DEG) : [a0];
  const dists = mv === "push" ? [dist * 1.28, dist * 0.88] : mv === "pull" ? [dist * 0.88, dist * 1.3] : [dist];
  for (const ang of samples) for (const d of dists) {
    if (type === "ots" && cam.from) {
      const fp = point(cam.from, "head");
      if (!fp) continue;
      const dx = sp[0] - fp[0], dz = sp[2] - fp[2], dl = Math.hypot(dx, dz) || 1, side = cam.side === "left" ? 1 : -1;
      out.push({ pos: clampB([fp[0] - (dx / dl) * 0.75 + (dz / dl) * 0.38 * side, fp[1] + 0.1, fp[2] - (dz / dl) * 0.75 - (dx / dl) * 0.38 * side]), target: point(cam.on, "head"), ots: cam.from });
    } else if (type === "two" && cam.with) {
      const bp = point(cam.with, part);
      if (!bp) continue;
      const mx = (sp[0] + bp[0]) / 2, my = (sp[1] + bp[1]) / 2, mz = (sp[2] + bp[2]) / 2;
      const span = Math.hypot(sp[0] - bp[0], sp[2] - bp[2]);
      const d2 = Math.max(d, (span * 0.8 + 0.8) / Math.tan((fov * DEG) / 2) * 0.62);
      const base = Math.atan2(bp[0] - sp[0], bp[2] - sp[2]) + Math.PI / 2 + ang;
      out.push({ pos: clampB([mx + Math.sin(base) * d2 * Math.cos(elev0), my + Math.sin(elev0) * d2, mz + Math.cos(base) * d2 * Math.cos(elev0)]), target: point(cam.on, "head"), extra: [point(cam.with, "head")] });
    } else {
      const a = actors.get(cam.on);
      const base = ((a?.face ?? 0) * DEG) + ang;
      out.push({ pos: clampB([sp[0] + Math.sin(base) * d * Math.cos(elev0), sp[1] + Math.sin(elev0) * d, sp[2] + Math.cos(base) * d * Math.cos(elev0)]), target: point(cam.on, "head") });
    }
  }
  return out;
}
const HEIGHT = { coffin: 1.25, bookcase: 2.6, cabinet: 1.6, clock: 2.1, coatstand: 1.9, stove: 1.9, screen: 1.8, palm: 1.9, counter: 1.1, bed: 1.1, globe: 1.3, desk: 0.8, table: 0.78, maptable: 0.92, chair: 0.95, armchair: 0.95, sofa: 0.9, bench: 0.95, trunk: 0.6, crate: 0.55, radiator: 0.8, basin: 0.9, samovar: 0.6, flag: 2.8 };
function heightOf(spec) { if (spec.type === "bed" && spec.kind === "bunk") return 1.7; if (spec.type === "cabinet" && spec.h) return spec.h; if (spec.type === "bookcase" && spec.h) return spec.h; return HEIGHT[spec.type] ?? 1.0; }
function camBlocked(room, r, spec) {
  if (spec.type === "rug") return false;
  const h = heightOf(spec);
  for (const c of room.camZones) {
    const [px, py, pz] = c.pos;
    // near the camera: nothing taller than the lens can stand there
    const dx = Math.max(r.x0 - px, 0, px - r.x1), dz = Math.max(r.z0 - pz, 0, pz - r.z1);
    if (Math.hypot(dx, dz) < 0.7 && h > py - 0.6) return true;
    // along the line of sight to the subject's head (not for keyframed cameras: their look point is often a
    // table or the floor, and what stands there is what the shot is about)
    if (c.keyed) continue;
    for (const tg of c.extra ? [c.target, ...c.extra] : [c.target]) {
      if (!tg) continue;
      const L = Math.hypot(tg[0] - px, tg[2] - pz);
      const n = Math.max(2, Math.ceil(L / 0.25));
      const stop = Math.max(0.5, 1 - 0.6 / Math.max(L, 0.6));
      for (let i = 1; i < n - 1; i++) {
        const u = i / n;
        if (u > stop) break;
        const x = px + (tg[0] - px) * u, z = pz + (tg[2] - pz) * u, y = py + (tg[1] - py) * u;
        if (x > r.x0 - 0.15 && x < r.x1 + 0.15 && z > r.z0 - 0.15 && z < r.z1 + 0.15 && h > y - 0.15) return true;
      }
    }
  }
  return false;
}

// ---------------------------------------------------------------- occupancy
function rectOf(x, z, fp, face) {
  const a = ((face % 180) + 180) % 180;
  const [w, d] = Math.abs(a - 90) < 30 ? [fp[1], fp[0]] : Math.abs(a - 45) < 15 || Math.abs(a - 135) < 15 ? [Math.max(fp[0], fp[1]) * 0.85, Math.max(fp[0], fp[1]) * 0.85] : fp;
  return { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
}
function occupy(room, x, z, fp, face, who) { room.occupied.push({ ...rectOf(x, z, fp, face), who }); }
function fits(room, x, z, fp, face, wallSide, u, spec) {
  const r = rectOf(x, z, fp, face);
  const { W, D } = room;
  if (r.x0 < -W / 2 - 0.02 || r.x1 > W / 2 + 0.02 || r.z0 < -D / 2 - 0.02 || r.z1 > D / 2 + 0.02) return false;
  if (camBlocked(room, r, spec)) return false;
  const pad = spec.type === "rug" ? -1 : 0.05;
  const central = spec.type === "desk" || spec.type === "table" || spec.type === "maptable" || spec.type === "rug" || spec.type === "counter";
  for (const o of room.occupied) {
    if (o.actor && central) continue;
    if (o.stairs && spec.type !== "trunk" && spec.type !== "crate") { if (r.z0 < o.z1 && r.z1 > o.z0) return false; continue; }
    if (r.x0 < o.x1 + pad && r.x1 > o.x0 - pad && r.z0 < o.z1 + pad && r.z1 > o.z0 - pad) return false;
  }
  // keep doorways (and a swing zone in front) and fireplaces clear; low items may sit under windows
  const tall = { bookcase: 1, cabinet: 1, clock: 1, coatstand: 1, stove: 1, screen: 1, palm: 1, counter: 1, bed: 0, sofa: 0.8 }[spec.type];
  for (const side of ["back", "front", "left", "right"]) {
    for (const o of room.walls[side].openings) {
      const c = toWorld(side, o.x, 0, 0, W, D);
      const inward = toWorld(side, o.x, 0, o.kind === "door" ? 1.3 : 0.6, W, D);
      const half = o.w / 2 + (o.kind === "door" ? 0.25 : 0.05);
      const ex = side === "back" || side === "front" ? [Math.min(c[0], inward[0]) - half, Math.max(c[0], inward[0]) + half] : [Math.min(c[0], inward[0]), Math.max(c[0], inward[0])];
      const ez = side === "back" || side === "front" ? [Math.min(c[2], inward[2]), Math.max(c[2], inward[2])] : [Math.min(c[2], inward[2]) - half, Math.max(c[2], inward[2]) + half];
      if (o.kind === "window" && !(tall || (spec.h ?? 0) > o.y)) continue;
      if (o.kind === "window" && o.y > 1.5) continue;
      if (r.x0 < ex[1] && r.x1 > ex[0] && r.z0 < ez[1] && r.z1 > ez[0]) return false;
    }
  }
  const fx = room.fixtures.fireplace;
  if (fx) {
    const c = toWorld(fx.side, fx.u, 0, fx.depth / 2 + 0.1, W, D);
    const hw = fx.width / 2 + 0.1, hd = fx.depth / 2 + 0.3;
    const [ex, ez] = fx.side === "back" || fx.side === "front" ? [hw, hd] : [hd, hw];
    if (r.x0 < c[0] + ex && r.x1 > c[0] - ex && r.z0 < c[2] + ez && r.z1 > c[2] - ez) return false;
  }
  return true;
}

// ---------------------------------------------------------------- lighting
function lightRoom(room) {
  const { s, st, W, D, H, T, night, low, dull, group, time } = room;
  const fillScale = s.fillScale ?? st.fillScale ?? 1;
  // light bounced round the room by its practicals (lamps, candles, fire): one soft, low-decay source
  // at their weighted centre, so walls a few metres from a lamp are dim rather than black
  {
    let sum = 0; const c = new THREE.Vector3(), p = new THREE.Vector3();
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (!o.isLight || o.isHemisphereLight || o.isDirectionalLight) return;
      const I = o.intensity * (0.2126 * o.color.r + 0.7152 * o.color.g + 0.0722 * o.color.b);
      if (I <= 0.001) return;
      o.getWorldPosition(p);
      c.addScaledVector(p, I); sum += I;
    });
    if (sum > 0.05 && s.bounce !== false) {
      c.multiplyScalar(1 / sum);
      c.x = clamp(c.x, -W / 2 + 0.6, W / 2 - 0.6); c.z = clamp(c.z, -D / 2 + 0.6, D / 2 - 0.6); c.y = clamp(c.y + 0.4, 1.0, Math.min(room.H * 0.6, 2.6));
      const k = (s.practicalBounce ?? st.practicalBounce ?? (night ? 0.12 : 0.08));
      const b = new THREE.PointLight(0xffd6a8, Math.min(sum * k, 2.6), Math.max(W, D) * 1.4, 1.2);
      b.position.copy(c);
      group.add(b);
    }
  }
  // ambient: a little bounce, cool at night
  const hemi = new THREE.HemisphereLight(night ? 0x384258 : 0x8a8a84, night ? 0x0c0a08 : 0x3a3024, night ? 0.08 : dull ? 0.4 : 0.22);
  group.add(hemi);
  // windows facing the light
  const allWins = [];
  for (const side of ["back", "front", "left", "right"]) {
    const wd = room.walls[side];
    if (wd.skip) continue;
    for (const o of wd.openings) if (o.kind === "window" || (o.kind === "door" && o.door && o.door.open > 0.3 && o.door.daylight)) allWins.push({ side, o });
  }
  const primary = room.windowSide;
  extraBeams(room);
  if (!allWins.length || !primary) { room.fill = room.fill ?? s.fill ?? (night ? 0.13 : 0.16); return; }
  const inwardOf = (side) => new THREE.Vector3(...({ back: [0, 0, 1], front: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0] }[side]));
  const tangentOf = (side) => new THREE.Vector3(...({ back: [1, 0, 0], front: [-1, 0, 0], left: [0, 0, -1], right: [0, 0, 1] }[side]));
  const nIn = inwardOf(primary), tan = tangentOf(primary);
  // sun or moon: shadowed directional light through the openings
  const direct = !dull && (night ? (s.moon ?? 0.35) > 0 : (s.sun ?? 1) > 0);
  const elev = (s.sunElev ?? st.sunElev ?? (night ? 40 : low ? 18 : 50)) * DEG;
  const az = (s.sunAz ?? st.sunAz ?? 25) * DEG;
  const dir = new THREE.Vector3().addScaledVector(nIn, Math.cos(elev) * Math.cos(az)).addScaledVector(tan, Math.cos(elev) * Math.sin(az)).add(new THREE.Vector3(0, -Math.sin(elev), 0)).normalize();
  room.rimDir = [-dir.x, 0.5, -dir.z];
  const wc = (w, du, dy, dn = 0) => new THREE.Vector3(...toWorld(w.side, w.o.x + du, w.o.y + dy, dn, W, D));
  const primWins = allWins.filter((w) => inwardOf(w.side).dot(dir) > 0.2);
  const area = (o) => clamp(o.w * o.h / 4, 0.25, 2.5);
  if (direct) {
    const col = night ? 0xd0d6e2 : low ? 0xffdcb4 : 0xffe8c4;
    const I = night ? (s.moon ?? 0.35) : (s.sun ?? (low ? 3.0 : 3.6));
    const sun = new THREE.DirectionalLight(col, I);
    const target = new THREE.Vector3(0, 0, 0);
    sun.position.copy(target).addScaledVector(dir, -40);
    sun.target.position.copy(target);
    sun.castShadow = s.moonShadow !== false;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = Math.max(W, D) * 0.62 + 1;
    Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 20, far: 70 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    sun.shadow.camera.updateProjectionMatrix();
    group.add(sun, sun.target);
    // shafts and dust through each lit opening
    if (s.beams !== false && !st.portholes) {
      room.beams = [];
      const dustWins = [];
      for (const w of primWins.slice(0, 8)) {
        const o = w.o, win = o.win || {};
        const hw = o.w / 2 - 0.05, top = (o.arched ? o.h - o.w / 2 : o.h) - 0.05;
        const dn = -Math.min(T - 0.06, win.setback ?? Math.max(0.12, T * 0.55)) ;
        const c = [wc(w, -hw, 0.05, dn), wc(w, hw, 0.05, dn), wc(w, hw, top, dn), wc(w, -hw, top, dn)];
        const louv = win.louvres != null && win.louvres !== false ? clamp(win.louvres === true ? 0.8 : win.louvres) : 0;
        const closedIn = win.shutters === "closed";
        let amt = s.beamAmt ?? (night ? 0.1 : low ? 0.11 : 0.08);
        if (louv > 0.5) amt *= 1.4;
        if (closedIn) amt *= 0.25;
        const bars = louv > 0.5 ? Math.round(top / 0.065) : 0;
        const beam = lightBeam(c, dir, night ? 0x8aa0cc : low ? 0xffd0a0 : 0xffe0b0, amt, 7, { bars: bars ? Math.min(bars, 40) : 0, duty: 0.4 });
        group.add(beam); room.beams.push(beam);
        const cc = c[0].clone().add(c[2]).multiplyScalar(0.5);
        const ax = c[1].clone().sub(c[0]).normalize(), ay = c[3].clone().sub(c[0]).normalize();
        dustWins.push({ c: cc, ax, ay, nrm: inwardOf(w.side), hw, hh: top / 2 });
        if (!room.raysPos) room.raysPos = cc;
      }
      // light bounced off the sunlit floor patches fills the room from below, warm
      if (!night && s.bounce !== false) {
        for (const w of primWins.slice(0, 2)) {
          const c = wc(w, 0, w.o.h * 0.45, 0);
          const hit = c.clone().addScaledVector(dir, c.y / Math.max(0.1, -dir.y));
          hit.x = clamp(hit.x, -W / 2 + 0.5, W / 2 - 0.5); hit.z = clamp(hit.z, -D / 2 + 0.5, D / 2 - 0.5); hit.y = 0.45;
          const b = new THREE.PointLight(low ? 0xd0c4b4 : 0xd8c4a4, I * 0.22 * area(w.o) * (s.bounceAmt ?? 1) * (st.bounce ?? 1), Math.max(W, D) * 1.3, 1.15);
          b.position.copy(hit);
          group.add(b);
        }
      }
      if (s.dust !== false && dustWins.length) {
        const d = shaftDust(dustWins, dir, new THREE.Vector3(-W / 2, 0, -D / 2), new THREE.Vector3(W, H, D), night ? 0x9ab4ff : 0xfff0d0, Math.round(Math.min(1400, W * D * 12)), night ? 0.35 : 0.6);
        group.add(d.object);
        room.updates.push((t, ctx) => d.update(t, ctx));
      }
    }
  }
  // sky fill through each window: spot lights just outside, aimed in and down (no shadows)
  const fills = allWins.slice().sort((a, b) => Math.abs(a.o.x) - Math.abs(b.o.x)).slice(0, s.fills ?? 4);
  const fcol = night ? 0x6a7898 : low ? 0xa4acc4 : dull ? 0xc8ccd0 : 0xd0d8e4;
  for (const w of fills) {
    const o = w.o, win = o.win || {};
    const louv = win.louvres != null && win.louvres !== false ? clamp(win.louvres === true ? 0.8 : win.louvres) : 0;
    const shut = win.shutters === "closed" ? 0.15 : 1;
    const k = (1 - 0.8 * louv) * shut * fillScale * area(o) * (o.round ? 3 : 1);
    const I = (night ? 0.3 : low ? 3.2 : dull ? 5.5 : 4.6) * k * (s.windowFill ?? 1);
    if (I < 0.02) continue;
    const pos = wc(w, 0, o.h * 0.62, -T - 0.9);
    const tgt = wc(w, 0, 0.2, 3.5);
    const sp = new THREE.SpotLight(fcol, I, Math.max(W, D) * 1.6, 1.1, 1.0, night ? 1.6 : 1.15);
    sp.position.copy(pos); sp.target.position.copy(tgt);
    group.add(sp, sp.target);
  }
  // doorway glows requested by the kit
  for (const lw of room.lightsWanted) {
    const l = new THREE.PointLight(lw.color, lw.power, 7, 1.8);
    l.position.set(...toWorld(lw.side, lw.u, lw.y, lw.n, W, D));
    group.add(l);
  }
  room.fill = room.fill ?? s.fill ?? (night ? 0.13 : dull ? 0.22 : 0.18);
}
// beams requested by special structures (mosque windows, pillbox slits), with dust in them
function extraBeams(room) {
  const { s, W, D, H, night, group } = room;
  if (!room.extraBeams || !room.extraBeams.length || s.beams === false) return;
  room.beams = room.beams || [];
  const dustWins = [];
  for (const b of room.extraBeams) {
    const beam = lightBeam(b.corners, b.dir, b.color, s.beamAmt ?? b.amt, 7, {});
    group.add(beam); room.beams.push(beam);
    const [c0, c1, c2, c3] = b.corners;
    const cc = c0.clone().add(c2).multiplyScalar(0.5);
    const nrm = new THREE.Vector3().subVectors(c1, c0).cross(new THREE.Vector3().subVectors(c3, c0)).normalize();
    if (nrm.dot(b.dir) < 0) nrm.negate();
    dustWins.push({ c: cc, ax: c1.clone().sub(c0).normalize(), ay: c3.clone().sub(c0).normalize(), nrm, hw: c1.distanceTo(c0) / 2, hh: c3.distanceTo(c0) / 2 });
  }
  if (s.dust !== false) {
    const d = shaftDust(dustWins.slice(0, 8), room.extraBeams[0].dir, new THREE.Vector3(-W / 2, 0, -D / 2), new THREE.Vector3(W, room.H, D), night ? 0x9ab4ff : 0xfff0d0, Math.round(Math.min(1400, W * D * 10)), 0.55);
    group.add(d.object);
    room.updates.push((t, ctx) => d.update(t, ctx));
  }
}
