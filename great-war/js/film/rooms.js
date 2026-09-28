// Interiors: ministries, palaces, offices, headquarters, ship cabins, railway carriages,
// cellars, halls, parliament chambers, mosques. Window light with volumetric shafts.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, merge, cached } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh } from "./props.js";
import { clamp, lerp, smoothstep, DEG, rng, fbm2, noise2 } from "./util.js";

// Volumetric light shaft through an opening: stacked additive slices from the opening to the floor.
const beamMats = new Map();
function beamMaterial(color, amt) {
  const key = color + ":" + amt;
  if (beamMats.has(key)) return beamMats.get(key);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: amt }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform vec3 uColor; uniform float uAmt, uTime;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float fall = (1.0 - vUv.y * 0.7) * smoothstep(1.0, 0.7, vUv.y) * smoothstep(0.0, 0.06, vUv.y);
        float dust = 0.65 + 0.7 * n(vW * 2.2 + vec3(0.0, -uTime * 0.04, uTime * 0.02)) * n(vW * 0.7 + 3.1);
        float cam = smoothstep(0.6, 3.0, distance(cameraPosition, vW));
        gl_FragColor = vec4(uColor * uAmt * edge * fall * dust * cam, 1.0);
      }`,
  });
  beamMats.set(key, m);
  return m;
}
export function lightBeam(corners, dir, color, amt, slices = 7) {
  // corners: [bottomLeft, bottomRight, topRight, topLeft] (world); dir: light travel direction (world, y < 0)
  const g = new THREE.Group();
  const d = dir.clone().normalize();
  const toFloor = (p) => p.clone().addScaledVector(d, Math.max(0.2, p.y / Math.max(0.05, -d.y)));
  const [bl, br, tr, tl] = corners;
  const quads = [];
  for (let i = 0; i < slices; i++) {
    const u = (i + 0.5) / slices;
    const a = bl.clone().lerp(br, u), b = tl.clone().lerp(tr, u);   // vertical slices across the width
    quads.push([a, b]);
  }
  for (let i = 0; i < Math.max(3, slices - 3); i++) {
    const u = (i + 0.5) / Math.max(3, slices - 3);
    quads.push([bl.clone().lerp(tl, u), br.clone().lerp(tr, u), true]); // horizontal slices across the height
  }
  const pos = [], uv = [], idx = [];
  for (const [a, b] of quads) {
    const a2 = toFloor(a), b2 = toFloor(b);
    const k = pos.length / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, b2.x, b2.y, b2.z, a2.x, a2.y, a2.z);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, beamMaterial(color, amt / Math.sqrt(slices)));
  m.layers.set(1);
  m.frustumCulled = false;
  m.renderOrder = 5;
  g.add(m);
  g.userData.mat = m.material;
  return g;
}

// wall with rectangular openings (windows/doors), built from boxes; runs along local +X, faces +Z
function wallWithOpenings(width, height, thick, openings, matl) {
  const g = new THREE.Group();
  const cuts = openings.slice().sort((a, b) => a.x - b.x);
  let x0 = -width / 2;
  const add = (cx, cy, w, h) => { if (w > 0.001 && h > 0.001) g.add(mesh(new THREE.BoxGeometry(w, h, thick), matl, [cx, cy, 0])); };
  for (const o of cuts) {
    const l = o.x - o.w / 2, r = o.x + o.w / 2;
    add((x0 + l) / 2, height / 2, l - x0, height);
    add(o.x, o.y / 2, o.w, o.y);
    add(o.x, (o.y + o.h + height) / 2, o.w, height - o.y - o.h);
    x0 = r;
  }
  add((x0 + width / 2) / 2, height / 2, width / 2 - x0, height);
  return g;
}

function windowFrame(w, h, matl, arched = false) {
  const g = new THREE.Group();
  const t = 0.07;
  g.add(mesh(new THREE.BoxGeometry(w, t, 0.12), matl, [0, -h / 2, 0]));
  g.add(mesh(new THREE.BoxGeometry(w, t, 0.12), matl, [0, h / 2, 0]));
  g.add(mesh(new THREE.BoxGeometry(t, h, 0.12), matl, [-w / 2, 0, 0]));
  g.add(mesh(new THREE.BoxGeometry(t, h, 0.12), matl, [w / 2, 0, 0]));
  g.add(mesh(new THREE.BoxGeometry(0.045, h, 0.06), matl, [0, 0, 0]));
  for (let i = 1; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(w, 0.04, 0.06), matl, [0, -h / 2 + (i * h) / 4, 0]));
  return g;
}

// ---------------------------------------------------------------- interiors
const ROOM_STYLES = {
  ministry: { w: 9, d: 8, h: 4.4, wall: 0x56685e, wallPat: "wallpaper", wains: 0x6a4630, floor: 0x74553a, floorPat: "planks", ceiling: 0x8a8474, windows: { side: "left", n: 2, w: 1.5, h: 2.8, y: 0.9 }, chandelier: false, portraits: 2, curtains: 0x4a1216, cornice: 0x6a5a3a },
  palace: { w: 12, d: 12, h: 6.5, wall: 0x9a8660, wallPat: "panels", wains: 0x5a4424, floor: 0x3a2a1c, floorPat: "planks", ceiling: 0x6a5a40, windows: { side: "left", n: 3, w: 1.7, h: 3.8, y: 1.0 }, chandelier: true, portraits: 3, curtains: 0x5a1212, cornice: 0xa08040, gilt: true },
  office: { w: 7, d: 6, h: 3.8, wall: 0x6a6a56, wallPat: "wallpaper", wains: 0x2e2016, floor: 0x3a2818, floorPat: "planks", ceiling: 0x4a463c, windows: { side: "back", n: 1, w: 1.5, h: 2.4, y: 1.0 }, chandelier: false, portraits: 1, curtains: 0x2a1c14, cornice: 0x5a4a34 },
  hq: { w: 8, d: 7, h: 3.6, wall: 0x8a8272, wallPat: "plaster", wains: 0x3a3024, floor: 0x3a2c20, floorPat: "planks", ceiling: 0x4a463e, windows: { side: "left", n: 2, w: 1.2, h: 2.0, y: 1.0 }, chandelier: false, portraits: 0, curtains: null, cornice: null },
  cabin: { w: 5.2, d: 6.5, h: 2.4, wall: 0x7a5a3e, wallPat: "panels", wains: 0x3a2618, floor: 0x3a2818, floorPat: "planks", ceiling: 0x4a3a2a, portholes: true, chandelier: false, portraits: 1, curtains: null, cornice: null },
  carriage: { w: 2.9, d: 11, h: 2.5, wall: 0x6e4c32, wallPat: "panels", wains: 0x2e1e14, floor: 0x2a2018, floorPat: "tiles", ceiling: 0x5a5040, windows: { side: "both", n: 5, w: 0.75, h: 0.9, y: 0.95 }, chandelier: false, portraits: 0, curtains: 0x3a2a1c, cornice: null },
  cellar: { w: 7, d: 7, h: 3.0, wall: 0x8a8272, wallPat: "stone", wains: null, floor: 0x3a3630, floorPat: "stone", ceiling: 0x3a3630, windows: null, chandelier: false, portraits: 0, curtains: null, cornice: null },
  hall: { w: 11, d: 34, h: 11, wall: 0xa08a5a, wallPat: "panels", wains: 0x5a4424, floor: 0x3a2a1c, floorPat: "tiles", ceiling: 0x5a4a30, windows: { side: "left", n: 7, w: 2.0, h: 5.0, y: 1.2, arched: true }, mirrors: true, chandelier: true, chandeliers: 5, portraits: 0, curtains: null, cornice: 0xb08a40, gilt: true },
  chamber: { w: 16, d: 14, h: 8, wall: 0x7a6248, wallPat: "panels", wains: 0x3a2618, floor: 0x3a2618, floorPat: "planks", ceiling: 0x5a4a38, windows: null, chandelier: true, chandeliers: 3, portraits: 0, curtains: 0x4a1212, cornice: 0x8a6a3a, tiers: true },
  mosque: { w: 14, d: 14, h: 10, wall: 0x8a7a60, wallPat: "stone", wains: 0x6a5a44, floor: 0x5a2220, floorPat: "tiles", ceiling: 0x7a6a50, windows: { side: "left", n: 3, w: 1.0, h: 2.6, y: 2.0, arched: true }, chandelier: true, chandeliers: 1, portraits: 0, curtains: null, cornice: null, dome: true },
};

SETS.room = (s, ctx) => {
  const st = { ...(ROOM_STYLES[s.style] || ROOM_STYLES.ministry), ...(s.override || {}) };
  const group = new THREE.Group();
  const W = st.w, D = st.d, H = st.h, T = 0.3;
  const wallM = inkMaterial({ color: st.wall, roughness: 0.9, pattern: st.wallPat, grime: 0.25, patScale: st.wallPat === "stone" ? 1.2 : 1 });
  const floorM = inkMaterial({ color: st.floor, roughness: 0.55, pattern: st.floorPat, patScale: st.floorPat === "tiles" ? 1.4 : 1 });
  const ceilM = inkMaterial({ color: st.ceiling, roughness: 0.9, pattern: "plaster" });
  const trimM = st.gilt ? M("gilttrim", { color: 0x9a7a38, roughness: 0.3, metalness: 0.7 }) : M("trim" + (st.cornice ?? 0x3a2a1c), { color: st.cornice ?? 0x3a2a1c, roughness: 0.5 });
  const wainsM = st.wains ? inkMaterial({ color: st.wains, roughness: 0.45, pattern: "panels" }) : null;
  const time = s.time || "night";
  const night = time === "night" || time === "dusk";
  const floor = mesh(new THREE.PlaneGeometry(W, D), floorM, [0, 0, 0], [-90, 0, 0]);
  group.add(floor);
  const ceil = mesh(new THREE.BoxGeometry(W + 2 * T + 0.2, 0.2, D + 2 * T + 0.2), ceilM, [0, H + 0.1, 0]);
  group.add(ceil);
  // windows
  const wins = [];
  const wopt = s.windows === false ? null : st.windows;
  const openingsFor = (side, len) => {
    if (!wopt) return [];
    if (!(wopt.side === side || wopt.side === "both" || (wopt.sides && wopt.sides.includes(side)))) return [];
    const out = [];
    for (let i = 0; i < wopt.n; i++) out.push({ x: -len / 2 + ((i + 0.5) * len) / wopt.n, w: wopt.w, y: wopt.y, h: wopt.h });
    return out;
  };
  const walls = [
    { side: "back", pos: [0, 0, -D / 2], rot: 0, len: W },
    { side: "front", pos: [0, 0, D / 2], rot: 180, len: W },
    { side: "left", pos: [-W / 2, 0, 0], rot: 90, len: D },
    { side: "right", pos: [W / 2, 0, 0], rot: -90, len: D },
  ];
  const outside = [];
  for (const wd of walls) {
    if (s.open && s.open.includes(wd.side)) continue;
    const ops = openingsFor(wd.side, wd.len);
    if (st.portholes && (wd.side === "left" || wd.side === "right")) for (let i = 0; i < 3; i++) ops.push({ x: -wd.len / 2 + (i + 0.5) * wd.len / 3, w: 0.42, y: 1.3, h: 0.42 });
    const wall = wallWithOpenings(wd.len, H, T, ops, wallM);
    wall.position.set(wd.pos[0], 0, wd.pos[2]);
    wall.rotation.y = wd.rot * DEG;
    // push the wall outward by half thickness
    const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), wd.rot * DEG);
    wall.position.addScaledVector(n, -T / 2);
    group.add(wall);
    // wainscot and cornice (skip across openings for simplicity: wainscot height below window sill)
    if (wainsM) {
      const wh = Math.min(1.0, wopt ? wopt.y - 0.05 : 1.0);
      const wa = mesh(new THREE.BoxGeometry(wd.len, wh, 0.05), wainsM, [0, wh / 2, 0.03]);
      wall.add(wa);
      wall.add(mesh(new THREE.BoxGeometry(wd.len, 0.06, 0.09), trimM, [0, wh, 0.05]));
    }
    if (st.cornice) wall.add(mesh(new THREE.BoxGeometry(wd.len, 0.22, 0.2), trimM, [0, H - 0.11, 0.1]));
    wall.add(mesh(new THREE.BoxGeometry(wd.len, 0.14, 0.05), trimM, [0, 0.07, 0.04]));
    for (const o of ops) {
      const round = st.portholes && o.w < 0.5;
      const fr = round ? mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 24), MAT.brass(), [o.x, o.y + o.h / 2, 0.02]) : windowFrame(o.w, o.h, M("winframe", { color: 0x2a2018, roughness: 0.5 }));
      if (!round) fr.position.set(o.x, o.y + o.h / 2, 0.0);
      wall.add(fr);
      wins.push({ wall, o });
      // outside glow plane (sky seen through the window)
      const glowC = night ? (time === "dusk" ? 0x6a5a6a : 0x2a3a5a) : 0xd8dce0;
      const gp = mesh(new THREE.PlaneGeometry(o.w * 1.6, o.h * 1.6), glowMaterial(glowC, night ? 1.3 : 2.4, { fog: false }), [o.x, o.y + o.h / 2, -0.9]);
      gp.layers.set(1);
      gp.castShadow = false; gp.receiveShadow = false;
      wall.add(gp);
      outside.push(gp);
      if (st.curtains && !round) {
        for (const sx of [-1, 1]) {
          const c = PROPS.curtain({ at: [o.x + sx * (o.w / 2 + 0.25), 0.18], w: 0.55, h: Math.min(H - 0.3, o.y + o.h + 0.5), color: st.curtains }).object;
          c.position.y = Math.min(H - 0.3, o.y + o.h + 0.5) / 2 + 0.05;
          wall.add(c);
        }
      }
    }
  }
  // Hall of Mirrors: arched mirrors on the right wall
  if (st.mirrors) {
    const mirM = M("mirror", { color: 0x6a7278, roughness: 0.05, metalness: 0.9 });
    for (let i = 0; i < 7; i++) {
      const z = -D / 2 + ((i + 0.5) * D) / 7;
      group.add(mesh(new THREE.PlaneGeometry(2.0, 5.0), mirM, [W / 2 - 0.02, 3.7, z], [0, -90, 0]));
      group.add(mesh(new THREE.BoxGeometry(0.1, 5.3, 2.3), trimM, [W / 2 - 0.05, 3.7, z]));
    }
    // vaulted painted ceiling bands
    for (let i = 0; i < 12; i++) group.add(mesh(new THREE.BoxGeometry(W, 0.3, 0.25), trimM, [0, H - 0.2, -D / 2 + (i + 0.5) * D / 12]));
  }
  // tiered seating for parliament chambers
  if (st.tiers) {
    const deskM = MAT.darkwood();
    for (let r = 0; r < 6; r++) {
      const rad = 4 + r * 1.1;
      const arc = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.25 + r * 0.35, 48, 1, false, -Math.PI * 0.35, Math.PI * 0.7), deskM);
      arc.position.set(0, (0.25 + r * 0.35) / 2, 3);
      arc.rotation.y = Math.PI;
      arc.castShadow = arc.receiveShadow = true;
      group.add(arc);
    }
    // rostrum
    group.add(mesh(box(3.2, 1.2, 1.0, 0.02), deskM, [0, 0.6, -4.6]));
    group.add(mesh(box(1.4, 1.1, 0.6, 0.02), deskM, [0, 1.5, -4.3]));
  }
  if (st.dome) {
    const dome = mesh(new THREE.SphereGeometry(W / 2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M("domein", { color: 0x7a6a50, side: THREE.BackSide, pattern: "plaster" }), [0, H - 0.2, 0]);
    group.add(dome);
  }
  // portraits
  for (let i = 0; i < (st.portraits || 0); i++) {
    const x = -W / 2 + ((i + 1) * W) / ((st.portraits || 0) + 1);
    group.add(PROPS.portrait({ at: [x, -D / 2 + 0.05], y: Math.min(H - 1.2, 2.5), face: 0, w: 0.9, h: 1.15, tone: 0x2a2218 }).object);
  }
  // lighting
  const lights = [];
  const beamsList = [];
  const hemi = new THREE.HemisphereLight(night ? 0x34426a : 0x6a6a70, night ? 0x0e0c0a : 0x2a2018, night ? 0.45 : 0.9);
  group.add(hemi);
  let raysPos = null;
  if (wins.length) {
    // moonlight or sunlight through the windows: a shadowed directional light
    const wv = wins[Math.floor(wins.length / 2)];
    const wp = new THREE.Vector3(wv.o.x, wv.o.y + wv.o.h / 2, 0);
    wv.wall.updateMatrixWorld(true);
    wv.wall.localToWorld(wp);
    const inward = new THREE.Vector3().copy(wp).setY(0).normalize().multiplyScalar(-1);
    const sun = new THREE.DirectionalLight(night ? 0x8fb0f0 : 0xffe6c0, night ? (s.moon ?? 4.5) : (s.sun ?? 6));
    sun.position.copy(wp).addScaledVector(inward, -9).add(new THREE.Vector3(0, night ? 4.2 : 6, 0)).add(new THREE.Vector3(0, 0, 2.5));
    sun.target.position.copy(wp).addScaledVector(inward, 5).setY(0);
    sun.castShadow = s.moonShadow !== false;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = Math.max(W, D) * 0.75;
    Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 0.5, far: 60 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.updateProjectionMatrix();
    group.add(sun, sun.target);
    lights.push(sun);
    if (s.beams !== false && !st.portholes) {
      const dir = sun.target.position.clone().sub(sun.position).normalize();
      for (const w of wins) {
        w.wall.updateMatrixWorld(true);
        const c = [[-w.o.w / 2, 0], [w.o.w / 2, 0], [w.o.w / 2, w.o.h], [-w.o.w / 2, w.o.h]].map(([dx, dy]) => w.wall.localToWorld(new THREE.Vector3(w.o.x + dx, w.o.y + dy, 0)));
        const beam = lightBeam(c, dir, night ? 0x7a96d8 : 0xffd8a0, s.beamAmt ?? (night ? 0.16 : 0.12));
        group.add(beam);
        beamsList.push(beam);
      }
    }
    if (typeof location !== 'undefined' && location.search.includes('dbgMoon')) console.log('moon', sun.position.toArray().map(v=>v.toFixed(2)).join(','), '->', sun.target.position.toArray().map(v=>v.toFixed(2)).join(','));
    raysPos = wp;
  }
  if (st.chandelier && s.chandelier !== false) {
    const n = st.chandeliers || 1;
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0 : -D / 2 + ((i + 0.5) * D) / n;
      const ch = PROPS.chandelier({ at: [0, z], y: H - 1.4, power: night ? (s.chandelierPower ?? 2.5) : 1.0, range: Math.max(W, 12), r: st.gilt ? 0.8 : 0.55 });
      group.add(ch.object);
    }
  }
  // furniture presets
  const furn = [];
  const addP = (spec) => { const p = PROPS[spec.type](spec, ctx); group.add(p.object); furn.push(p); return p; };
  for (const f of s.furniture || []) addP(f);
  const anchors = { center: [0, 1.2, 0], window: raysPos ? raysPos.toArray() : [0, 2, -D / 2] };
  return {
    group, grade: s.grade || (night ? "lamp" : "day"),
    camBounds: [[-W / 2 + 0.25, 0.3, -D / 2 + 0.25], [W / 2 - 0.25, H - 0.3, D / 2 - 0.25]],
    rimDir: raysPos ? [raysPos.x, 0.5, raysPos.z] : [-0.5, 0.4, -0.7],
    rimColor: night ? [0.5, 0.62, 0.95] : [1.0, 0.92, 0.8],
    rimAmt: 0.5,
    anchors,
    update(t) { for (const p of furn) p.update && p.update(t, ctx); for (const b of beamsList) b.userData.mat.uniforms.uTime.value = t; },
    raysAt(t, camera) {
      if (!raysPos || !s.rays) return null;
      const v = raysPos.clone().project(camera);
      if (v.z > 1) return null;
      return { pos: [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5], amount: s.rays };
    },
    fx: s.dust === false ? [] : [{ type: "dust", box: [W * 0.8, H * 0.8, D * 0.8], n: 300, opacity: 0.12 }],
  };
};
