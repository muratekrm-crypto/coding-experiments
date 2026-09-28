// Inked period maps. The base sheet is drawn on a canvas from Natural Earth coastlines
// (data/geo/land-*.json) and hand-drawn rivers and places (data/geo/places.json), in the
// manner of an engraved staff map: water-lined coasts, hatched sea, graticule, cartouche.
// Fronts, routes, arrows, zones, pins and labels are drawn over it in 3D and animated.
//
// SETS.map        a map close-up: on a lamplit table ("table", default), pinned to a wall
//                 ("wall") or filling the frame ("flat").
// PROPS.mapsheet  the same map as a loose sheet (lay it on any table): { map, at, y, w, face, tilt }
// PROPS.wallmap   a framed map on a wall: { map, at, y, w, face }
//
// A map spec: {
//   region: "europe" | "western-front" | … (see REGIONS) or [lonMin, latMin, lonMax, latMax],
//   cities: ["belgrade", …] (keys of places.json; default: those inside the region, by importance),
//   rivers: true | ["danube", …], names: [{ at: [lon, lat], en, tr, size, italic }],
//   title: { en, tr }, paper: "old" | "clean", seed,
//   lines: [{ pts: [[lon, lat] | "city-key", …], color: "red"|"blue"|"black"|"green"|"#hex",
//             width: 1…6 (mm on a 1 m sheet), style: "front"|"route"|"arrow"|"dash"|"border",
//             t0, t1 (seconds: drawn progressively between them) }],
//   zones: [{ pts: [[lon, lat], …], color, alpha, t0, t1, hatch: true }],
//   pins: [{ at: [lon, lat] | "city-key", color, t }],
//   labels: [{ at: [lon, lat] | "city-key", en, tr, t, size, color }]
// }
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { SETS } from "./sets.js";
import { PROPS, M, MAT, mesh, place } from "./props.js";
import { clamp, lerp, smoothstep, DEG, rng } from "./util.js";

const GEO = { loaded: false, land: {}, places: { cities: {}, rivers: {}, lakes: {} } };
export async function loadGeo() {
  if (GEO.loaded) return GEO;
  const base = new URL("../../data/geo/", import.meta.url);
  const get = async (f) => { const r = await fetch(new URL(f, base)); if (!r.ok) throw new Error(f); return r.json(); };
  const [eu, st, wo, pl] = await Promise.all([get("land-europe.json"), get("land-straits.json"), get("land-world.json"), get("places.json")]);
  GEO.land = { europe: eu.rings, straits: st.rings, world: wo.rings };
  GEO.places = pl;
  GEO.loaded = true;
  return GEO;
}
export const filmUsesMaps = (film) => /"(map|mapsheet|wallmap)"/.test(JSON.stringify(film));

export const REGIONS = {
  europe: [-11, 34, 44, 61], "western-front": [-1.2, 47.6, 8.4, 51.9], marne: [1.6, 48.3, 5.4, 49.7],
  verdun: [4.95, 48.95, 5.75, 49.45], somme: [1.9, 49.6, 3.6, 50.35], flanders: [2.2, 50.55, 3.5, 51.3],
  balkans: [13, 38.3, 30, 47.6], serbia: [18.2, 41.6, 23.4, 45.6], "eastern-front": [12.5, 44, 37, 58.5],
  "italian-front": [10.4, 45.1, 14.6, 46.9], dardanelles: [25.95, 39.9, 26.75, 40.45], gallipoli: [25.8, 39.9, 26.95, 40.62],
  straits: [25.5, 39.5, 29.9, 41.55], ottoman: [18.5, 11, 60, 45.5], caucasus: [38, 38, 50.5, 43.8],
  mesopotamia: [38.3, 29, 49.5, 37.6], palestine: [32.2, 29.3, 37.4, 34.3], sinai: [30.8, 28.6, 35.8, 32.4],
  hejaz: [33.8, 19.8, 43.5, 31.2], "middle-east": [24, 11, 61, 43], "black-sea": [26, 40.3, 42.4, 47.6],
  aegean: [21.8, 35.8, 30.2, 42], mediterranean: [-6, 30, 37, 46.5], "north-sea": [-6, 49.5, 13, 61.5],
  channel: [-6, 48.4, 4.6, 52.6], atlantic: [-78, 24, 12, 62], russia: [18, 43, 52, 62], anatolia: [25.5, 35.5, 45, 42.5],
  arabia: [32, 12, 60, 34], "persia-front": [42, 30, 54, 40],
};
const COLORS = { red: "#9b2a20", blue: "#243a66", black: "#161412", green: "#3e5a2a", brown: "#6a4a2a", grey: "#5a5a55", white: "#f0ead8", gold: "#a8802a", purple: "#4a2a5a" };
const colorOf = (c) => COLORS[c] || c || COLORS.red;
const CITY_RANK = ["constantinople", "london", "paris", "berlin", "vienna", "petrograd", "moscow", "rome", "belgrade", "sofia", "bucharest", "athens", "budapest", "warsaw", "baghdad", "damascus", "jerusalem", "cairo", "mecca", "medina", "ankara"];

function regionOf(r) { return Array.isArray(r) ? r : REGIONS[r] || REGIONS.europe; }
function landFor(box) {
  const span = box[2] - box[0];
  if (box[0] < -25 || span > 70) return GEO.land.world;
  if (box[0] >= 25 && box[2] <= 30 && box[1] >= 39.4 && box[3] <= 41.6 && span < 4.6) return GEO.land.straits;
  return GEO.land.europe;
}

// Equirectangular projection with the central latitude's scale; u, v in 0..1 (v up).
function projector(box) {
  const [x0, y0, x1, y1] = box;
  const k = Math.cos(((y0 + y1) / 2) * DEG);
  const w = (x1 - x0) * k, h = y1 - y0;
  return { aspect: w / h, u: (lon) => ((lon - x0) * k) / w, v: (lat) => (lat - y0) / h, box };
}
function pointOf(p) {
  if (typeof p === "string") { const c = GEO.places.cities[p]; return c ? [c[0], c[1]] : null; }
  return p;
}

const texCache = new Map();
function mapTexture(spec, lang) {
  const box = regionOf(spec.region);
  const key = JSON.stringify([box, spec.cities, spec.rivers, spec.names, spec.title, spec.paper, spec.seed, lang]);
  if (texCache.has(key)) return texCache.get(key);
  const P = projector(box);
  let W = 2048, H = Math.round(W / P.aspect);
  if (H > 2048) { H = 2048; W = Math.round(H * P.aspect); }
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  // CPU raster: GPU-accelerated 2D canvas on software GL took minutes for a full map sheet
  const g = cv.getContext("2d", { willReadFrequently: true });
  const X = (lon) => P.u(lon) * W, Y = (lat) => (1 - P.v(lat)) * H;
  const r = rng(spec.seed ?? 7);
  const S = W / 2048;
  const ink = "#1c1712", seaInk = "rgba(40,48,58,";
  const old = spec.paper !== "clean";
  // sea
  g.fillStyle = old ? "#c8c2ad" : "#cfd2cb";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = seaInk + "0.12)"; g.lineWidth = 1.2 * S;
  for (let y = 4; y < H; y += 7 * S) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // land path
  const land = new Path2D();
  const [bx0, by0, bx1, by1] = box, padX = (bx1 - bx0) * 0.2, padY = (by1 - by0) * 0.2;
  for (const ring of landFor(box)) {
    let inside = false;
    for (const [x, y] of ring) if (x > bx0 - padX && x < bx1 + padX && y > by0 - padY && y < by1 + padY) { inside = true; break; }
    if (!inside) continue;
    ring.forEach(([x, y], i) => (i ? land.lineTo(X(x), Y(y)) : land.moveTo(X(x), Y(y))));
    land.closePath();
  }
  // water-lining along the coasts (engraved look)
  for (const [w, a] of [[34, 0.035], [22, 0.05], [13, 0.07], [6, 0.1]]) { g.strokeStyle = seaInk + a + ")"; g.lineWidth = w * S; g.stroke(land); }
  // land
  g.fillStyle = old ? "#e4d8ba" : "#ece6d6";
  g.fill(land, "evenodd");
  g.save(); g.clip(land, "evenodd");
  for (let i = 0; i < 9000 * S * S; i++) { g.fillStyle = `rgba(90,70,40,${0.04 + r() * 0.08})`; g.fillRect(r() * W, r() * H, 1.3 * S, 1.3 * S); }
  g.restore();
  // lakes
  for (const ring of Object.values(GEO.places.lakes || {})) {
    const lp = new Path2D();
    ring.forEach(([x, y], i) => (i ? lp.lineTo(X(x), Y(y)) : lp.moveTo(X(x), Y(y))));
    lp.closePath();
    g.fillStyle = old ? "#c8c2ad" : "#cfd2cb"; g.fill(lp);
    g.strokeStyle = ink; g.lineWidth = 1.4 * S; g.stroke(lp);
  }
  // coast line
  g.strokeStyle = ink; g.lineWidth = 2.1 * S; g.lineJoin = "round"; g.stroke(land);
  // rivers
  const rivers = spec.rivers === false ? [] : Array.isArray(spec.rivers) ? spec.rivers : Object.keys(GEO.places.rivers || {});
  g.strokeStyle = "rgba(38,52,66,0.85)"; g.lineCap = "round";
  for (const rk of rivers) {
    const pts = GEO.places.rivers[rk]; if (!pts) continue;
    g.lineWidth = (rk === "danube" || rk === "tigris" || rk === "euphrates" || rk === "nile" || rk === "rhine" ? 2.4 : 1.6) * S;
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
  }
  // graticule
  const span = bx1 - bx0;
  const step = span > 40 ? 10 : span > 14 ? 5 : span > 5 ? 1 : span > 2 ? 0.5 : 0.25;
  g.strokeStyle = "rgba(110,90,60,0.28)"; g.lineWidth = 1 * S; g.fillStyle = "rgba(70,55,35,0.75)"; g.font = `${Math.round(18 * S)}px 'IM Fell English', Georgia, serif`;
  for (let lon = Math.ceil(bx0 / step) * step; lon <= bx1; lon += step) { g.beginPath(); g.moveTo(X(lon), 0); g.lineTo(X(lon), H); g.stroke(); g.fillText(`${+lon.toFixed(2)}°`, X(lon) + 4 * S, H - 10 * S); }
  for (let lat = Math.ceil(by0 / step) * step; lat <= by1; lat += step) { g.beginPath(); g.moveTo(0, Y(lat)); g.lineTo(W, Y(lat)); g.stroke(); g.fillText(`${+lat.toFixed(2)}°`, 8 * S, Y(lat) - 4 * S); }
  // names of seas / regions
  const tr = lang === "tr";
  for (const n of spec.names || []) {
    const p = pointOf(n.at); if (!p) continue;
    g.fillStyle = n.color || "rgba(40,40,44,0.8)";
    g.font = `${n.italic === false ? "" : "italic "}${Math.round((n.size ?? 1) * 30 * S)}px 'IM Fell English', Georgia, serif`;
    g.textAlign = "center";
    const text = (tr ? n.tr : n.en) || n.en || "";
    if (n.spaced) g.letterSpacing = `${Math.round(6 * S)}px`;
    g.fillText(text, X(p[0]), Y(p[1]));
    g.letterSpacing = "0px";
  }
  g.textAlign = "left";
  // cities
  const inBox = (c) => c[0] > bx0 && c[0] < bx1 && c[1] > by0 && c[1] < by1;
  let cities = spec.cities;
  if (!cities) {
    const all = Object.entries(GEO.places.cities).filter(([k, c]) => inBox(c) && !k.endsWith("-alt"));
    all.sort((a, b) => ((CITY_RANK.indexOf(a[0]) + 1 || 99) - (CITY_RANK.indexOf(b[0]) + 1 || 99)));
    cities = all.slice(0, span > 30 ? 16 : 12).map(([k]) => k);
  }
  for (const ck of cities) {
    const c = GEO.places.cities[ck]; if (!c || !inBox(c)) continue;
    const x = X(c[0]), y = Y(c[1]);
    const cap = CITY_RANK.indexOf(ck) >= 0 && CITY_RANK.indexOf(ck) < 21;
    g.fillStyle = ink; g.beginPath(); g.arc(x, y, (cap ? 6 : 4.5) * S, 0, Math.PI * 2); g.fill();
    if (cap) { g.strokeStyle = ink; g.lineWidth = 1.5 * S; g.beginPath(); g.arc(x, y, 10 * S, 0, Math.PI * 2); g.stroke(); }
    g.font = `${Math.round((cap ? 30 : 25) * S)}px 'IM Fell English', Georgia, serif`;
    const label = tr ? c[3] : c[2];
    const tw = g.measureText(label).width;
    const lx = x + 13 * S + tw > W - 10 * S ? x - 13 * S - tw : x + 13 * S;
    g.fillStyle = "rgba(236,228,206,0.75)"; g.fillRect(lx - 3 * S, y - 22 * S, tw + 6 * S, 28 * S);
    g.fillStyle = ink; g.fillText(label, lx, y + 1 * S);
  }
  // title cartouche
  if (spec.title) {
    const text = (tr ? spec.title.tr : spec.title.en) || spec.title.en;
    g.font = `${Math.round(40 * S)}px 'IM Fell English', Georgia, serif`;
    const tw = g.measureText(text).width;
    const bx = 36 * S, by = 36 * S, bw = tw + 60 * S, bh = 74 * S;
    g.fillStyle = "rgba(232,222,196,0.95)"; g.fillRect(bx, by, bw, bh);
    g.strokeStyle = ink; g.lineWidth = 3 * S; g.strokeRect(bx, by, bw, bh);
    g.lineWidth = 1 * S; g.strokeRect(bx + 6 * S, by + 6 * S, bw - 12 * S, bh - 12 * S);
    g.fillStyle = ink; g.fillText(text, bx + 30 * S, by + 50 * S);
  }
  // compass rose
  {
    const cx = W - 90 * S, cy = H - 110 * S, R = 46 * S;
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1.4 * S;
    g.beginPath(); g.arc(cx, cy, R * 0.72, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, len = i % 2 ? R * 0.55 : R;
      g.beginPath(); g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a + 0.18) * len * 0.25, cy + Math.sin(a + 0.18) * len * 0.25);
      g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      g.lineTo(cx + Math.cos(a - 0.18) * len * 0.25, cy + Math.sin(a - 0.18) * len * 0.25);
      g.closePath(); i % 2 ? g.stroke() : g.fill();
    }
    g.font = `${Math.round(24 * S)}px 'IM Fell English', Georgia, serif`; g.textAlign = "center";
    g.fillText(tr ? "K" : "N", cx, cy - R - 8 * S); g.textAlign = "left";
  }
  // frame, stains, creases, vignette
  g.strokeStyle = ink; g.lineWidth = 5 * S; g.strokeRect(14 * S, 14 * S, W - 28 * S, H - 28 * S);
  g.lineWidth = 1.2 * S; g.strokeRect(24 * S, 24 * S, W - 48 * S, H - 48 * S);
  if (old) {
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = r() * H, rad = (40 + r() * 180) * S;
      const gr = g.createRadialGradient(x, y, rad * 0.2, x, y, rad);
      gr.addColorStop(0, "rgba(120,90,40,0.07)"); gr.addColorStop(0.8, "rgba(120,90,40,0.03)"); gr.addColorStop(1, "rgba(120,90,40,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = "rgba(80,60,30,0.16)"; g.lineWidth = 2 * S;
    g.beginPath(); g.moveTo(W / 2 + (r() - 0.5) * 20, 0); g.lineTo(W / 2 + (r() - 0.5) * 20, H); g.stroke();
    g.beginPath(); g.moveTo(0, H / 2 + (r() - 0.5) * 20); g.lineTo(W, H / 2 + (r() - 0.5) * 20); g.stroke();
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(60,40,20,0)"); vg.addColorStop(1, "rgba(60,40,20,0.28)");
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const out = { tex, aspect: W / H, P };
  texCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- overlays (3D)
const lineMats = new Map();
function lineMaterial(color, dashed) {
  const key = color + dashed;
  if (lineMats.has(key)) return lineMats.get(key).clone();
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { uColor: { value: new THREE.Color(color) }, uReveal: { value: 1 }, uDash: { value: dashed ? 1 : 0 }, uLen: { value: 1 } },
    vertexShader: `attribute float aDist; attribute float aSide; varying float vD; varying float vS; void main(){ vD = aDist; vS = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uReveal, uDash, uLen; varying float vD; varying float vS;
      void main(){
        if (vD > uReveal) discard;
        float edge = 1.0 - smoothstep(0.75, 1.0, abs(vS));
        float dash = uDash > 0.5 ? step(0.45, fract(vD * uLen * 14.0)) : 1.0;
        float a = edge * dash;
        if (a < 0.02) discard;
        gl_FragColor = vec4(uColor * (0.85 + 0.15 * (1.0 - abs(vS))), a * 0.95);
      }`,
  });
  lineMats.set(key, m);
  return m.clone();
}
// Ribbon along points (in sheet units, z up from the sheet), width in sheet units.
function ribbon(pts, width) {
  const pos = [], dist = [], side = [], idx = [];
  let total = 0;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) { total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(total); }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const nx = -dy * width / 2, ny = dx * width / 2;
    pos.push(pts[i][0] + nx, pts[i][1] + ny, 0, pts[i][0] - nx, pts[i][1] - ny, 0);
    const d = total ? cum[i] / total : 0;
    dist.push(d, d); side.push(1, -1);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aDist", new THREE.Float32BufferAttribute(dist, 1));
  geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  return { geo, total };
}
// Smooth a polyline (Chaikin) so hand-drawn fronts and arrows curve naturally.
function smooth(pts, n = 2) {
  let p = pts;
  for (let k = 0; k < n; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

// Build a map sheet of width w (metres) lying in its local XY plane (+Z out of the sheet).
// Returns { group, update(t) }.
function mapSheet(spec, w, lang) {
  const { tex, aspect, P } = mapTexture(spec, lang);
  const h = w / aspect;
  const group = new THREE.Group();
  const paper = mesh(new THREE.PlaneGeometry(w, h), inkMaterial({ color: 0xffffff, map: tex, roughness: 0.92, hatch: 0.35, hatchAmt: 0.6, lineW: 0.3 }), [0, 0, 0]);
  paper.receiveShadow = true;
  group.add(paper);
  const toSheet = (p) => { const q = pointOf(p); return q ? [(P.u(q[0]) - 0.5) * w, (P.v(q[1]) - 0.5) * h] : null; };
  const anim = [];
  const lift = 0.0015;
  for (const ln of spec.lines || []) {
    const raw = (ln.pts || []).map(toSheet).filter(Boolean);
    if (raw.length < 2) continue;
    const pts = ln.style === "border" ? raw : smooth(raw, 2);
    const width = (ln.width ?? (ln.style === "front" ? 6 : ln.style === "arrow" ? 7 : 3)) * 0.001 * w;
    const { geo, total } = ribbon(pts, width);
    const mat = lineMaterial(colorOf(ln.color), ln.style === "route" || ln.style === "dash");
    mat.uniforms.uLen.value = total / w * 3;
    const m = new THREE.Mesh(geo, mat);
    m.position.z = lift; m.renderOrder = 3; m.layers.set(1);
    group.add(m);
    let head = null;
    if (ln.style === "arrow") {
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const sh = new THREE.Shape();
      const L = width * 4.2, Wd = width * 2.6;
      sh.moveTo(L * 0.55, 0); sh.lineTo(-L * 0.45, Wd); sh.lineTo(-L * 0.2, 0); sh.lineTo(-L * 0.45, -Wd); sh.closePath();
      head = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: colorOf(ln.color), transparent: true, depthWrite: false }));
      head.position.set(b[0], b[1], lift * 1.5); head.rotation.z = ang; head.renderOrder = 4; head.layers.set(1);
      group.add(head);
    }
    // front lines get small teeth on their enemy-facing side
    let teeth = null;
    if (ln.style === "front" && ln.teeth !== false) {
      const tpos = [];
      const n = Math.max(6, Math.floor(total / (w * 0.012)));
      let cum = 0; const segs = [];
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push([cum, cum + d, pts[i - 1], pts[i]]); cum += d; }
      const sideSign = ln.side === "left" ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const s = (k + 0.5) / n * total;
        const sg = segs.find((q) => s <= q[1]) || segs[segs.length - 1];
        const u = (s - sg[0]) / Math.max(1e-6, sg[1] - sg[0]);
        const x = lerp(sg[2][0], sg[3][0], u), y = lerp(sg[2][1], sg[3][1], u);
        let dx = sg[3][0] - sg[2][0], dy = sg[3][1] - sg[2][1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const nx = -dy * sideSign, ny = dx * sideSign, tw = width * 1.1, th = width * 1.6;
        tpos.push(x - dx * tw, y - dy * tw, 0, x + dx * tw, y + dy * tw, 0, x + nx * th, y + ny * th, 0);
      }
      const tg = new THREE.BufferGeometry();
      tg.setAttribute("position", new THREE.Float32BufferAttribute(tpos, 3));
      const td = []; for (let k = 0; k < n; k++) { const d = (k + 0.5) / n; td.push(d, d, d); }
      tg.setAttribute("aDist", new THREE.Float32BufferAttribute(td, 1));
      tg.setAttribute("aSide", new THREE.Float32BufferAttribute(new Array(n * 3).fill(0), 1));
      teeth = new THREE.Mesh(tg, mat);
      teeth.position.z = lift; teeth.renderOrder = 3; teeth.layers.set(1);
      group.add(teeth);
    }
    anim.push((t) => {
      const t0 = ln.t0 ?? 0, t1 = ln.t1 ?? t0;
      const k = t1 > t0 ? clamp((t - t0) / (t1 - t0)) : t >= t0 ? 1 : 0;
      mat.uniforms.uReveal.value = k <= 0 ? -1 : k;
      if (head) head.visible = k > 0.97;
    });
  }
  for (const z of spec.zones || []) {
    const raw = (z.pts || []).map(toSheet).filter(Boolean);
    if (raw.length < 3) continue;
    const sh = new THREE.Shape(raw.map(([x, y]) => new THREE.Vector2(x, y)));
    const mat = new THREE.MeshBasicMaterial({ color: colorOf(z.color), transparent: true, opacity: 0, depthWrite: false, map: z.hatch === false ? null : hatchTexture() });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
    if (mat.map) { const uv = m.geometry.attributes.position; const uvs = []; for (let i = 0; i < uv.count; i++) uvs.push(uv.getX(i) / (w * 0.03), uv.getY(i) / (w * 0.03)); m.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); }
    m.position.z = lift * 0.6; m.renderOrder = 2; m.layers.set(1);
    group.add(m);
    const edge = ribbon([...raw, raw[0]], 0.0018 * w);
    const em = lineMaterial(colorOf(z.color), true);
    const e = new THREE.Mesh(edge.geo, em); e.position.z = lift * 0.8; e.renderOrder = 3; e.layers.set(1);
    group.add(e);
    anim.push((t) => { const t0 = z.t0 ?? 0, t1 = z.t1 ?? t0 + 0.8; const k = t1 > t0 ? clamp((t - t0) / (t1 - t0)) : t >= t0 ? 1 : 0; mat.opacity = k * (z.alpha ?? 0.5); em.uniforms.uReveal.value = k <= 0 ? -1 : 1; });
  }
  for (const pn of spec.pins || []) {
    const q = toSheet(pn.at); if (!q) continue;
    const pin = new THREE.Group();
    const head = mesh(new THREE.SphereGeometry(0.009 * w, 12, 8), M("pin" + (pn.color || "red"), { color: colorOf(pn.color || "red"), roughness: 0.35, metalness: 0.1, lineW: 0.4 }), [0, 0, 0.03 * w]);
    const shaft = mesh(new THREE.CylinderGeometry(0.0012 * w, 0.0012 * w, 0.03 * w, 6), MAT.steel ? MAT.steel() : M("pinshaft", { color: 0x8a8a88, metalness: 0.8, roughness: 0.3 }), [0, 0, 0.015 * w], [90, 0, 0]);
    pin.add(head, shaft);
    pin.position.set(q[0], q[1], 0);
    group.add(pin);
    anim.push((t) => { const k = clamp((t - (pn.t ?? 0)) / 0.35); pin.visible = k > 0; pin.position.z = (1 - k) * 0.05 * w; });
  }
  for (const lb of spec.labels || []) {
    const q = toSheet(lb.at); if (!q) continue;
    const text = (lang === "tr" ? lb.tr : lb.en) || lb.en || "";
    const cv = document.createElement("canvas");
    const fs = 64;
    const g2 = cv.getContext("2d", { willReadFrequently: true });
    g2.font = `${fs}px 'IM Fell English', Georgia, serif`;
    cv.width = Math.ceil(g2.measureText(text).width + 24); cv.height = fs + 24;
    g2.font = `${fs}px 'IM Fell English', Georgia, serif`;
    g2.fillStyle = "rgba(236,228,206,0.8)"; g2.fillRect(0, 0, cv.width, cv.height);
    g2.fillStyle = lb.color ? colorOf(lb.color) : "#161412"; g2.fillText(text, 12, fs * 0.95);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const lh = (lb.size ?? 1) * 0.035 * w, lw = lh * cv.width / cv.height;
    const mat = new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), mat);
    m.position.set(q[0] + lw / 2 + 0.01 * w, q[1] + lh * 0.2, lift * 2); m.renderOrder = 5; m.layers.set(1);
    group.add(m);
    anim.push((t) => { mat.opacity = clamp((t - (lb.t ?? 0)) / 0.5); });
  }
  return { group, w, h, update: (t) => { for (const f of anim) f(t); } };
}
let hatchTex = null;
function hatchTexture() {
  if (hatchTex) return hatchTex;
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(255,255,255,1)"; g.lineWidth = 7;
  for (let i = -64; i < 128; i += 18) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); }
  hatchTex = new THREE.CanvasTexture(cv); hatchTex.wrapS = hatchTex.wrapT = THREE.RepeatWrapping;
  return hatchTex;
}

// ---------------------------------------------------------------- props
PROPS.mapsheet = (p, ctx) => {
  const w = p.w ?? 1.0;
  const sheet = mapSheet(p.map || {}, w, ctx?.lang || "en");
  const g = new THREE.Group();
  sheet.group.rotation.x = -Math.PI / 2 + (p.tilt ?? 0) * DEG;
  g.add(sheet.group);
  const [x, y, z] = p.at?.length === 3 ? p.at : [p.at?.[0] ?? 0, p.y ?? 0.905, p.at?.[1] ?? 0];
  g.position.set(x, y, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g, focus: [0, 0, 0], update: (t) => sheet.update(t) };
};

PROPS.wallmap = (p, ctx) => {
  const w = p.w ?? 1.8;
  const sheet = mapSheet(p.map || {}, w, ctx?.lang || "en");
  const g = new THREE.Group();
  const frame = M("mapframe", { color: 0x2a1c12, roughness: 0.5, lineW: 1.2 });
  const fw = 0.04;
  for (const [sx, sy, bw, bh] of [[0, sheet.h / 2 + fw / 2, w + fw * 2, fw], [0, -sheet.h / 2 - fw / 2, w + fw * 2, fw], [w / 2 + fw / 2, 0, fw, sheet.h], [-w / 2 - fw / 2, 0, fw, sheet.h]]) g.add(mesh(new THREE.BoxGeometry(bw, bh, 0.035), frame, [sx, sy, 0]));
  sheet.group.position.z = 0.012;
  g.add(sheet.group);
  // at: [x, z] (height from y, default 1.7) or [x, y, z]
  const at = p.at || [0, 0];
  const [x, y, z] = at.length === 2 ? [at[0], p.y ?? 1.7, at[1]] : [at[0], p.y ?? at[1], at[2]];
  g.position.set(x, y, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g, focus: [0, 0, 0.2], update: (t) => sheet.update(t) };
};

// ---------------------------------------------------------------- the map set
SETS.map = (s, ctx) => {
  const group = new THREE.Group();
  const view = s.view || "table";
  const W = s.w ?? 2.2;
  const sheet = mapSheet(s.map || s, W, ctx?.lang || "en");
  const night = s.time !== "day";
  if (view === "flat") {
    sheet.group.rotation.x = -Math.PI / 2;
    group.add(sheet.group);
    group.add(new THREE.HemisphereLight(0xfff2dc, 0x3a3026, 2.4));
    const key = new THREE.DirectionalLight(0xfff0d8, 1.6); key.position.set(-1, 4, 2); group.add(key);
    return { group, background: new THREE.Color(0x0a0908), grade: s.grade || "sepia", shadowCut: 0.05, rimAmt: 0, update: (t) => sheet.update(t), anchors: { map: [0, 0, 0] }, meterPoint: [0, 0, 0], fill: 0.6, gradeOverride: { bloom: 0.15, sat: 0.75 } };
  }
  // table or wall in a dark room, lit by one lamp
  const wood = M("maptablewood", { color: 0x3a2618, roughness: 0.55, pattern: "planks", patScale: 1.2 });
  if (view === "table") {
    const top = mesh(new THREE.BoxGeometry(W * 1.6, 0.06, W * 1.1), wood, [0, 0.87, 0]);
    top.receiveShadow = true; group.add(top);
    sheet.group.rotation.x = -Math.PI / 2; sheet.group.position.y = 0.902;
    group.add(sheet.group);
    // clutter: inkwell, dividers, pencil, a second folded sheet
    group.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 14), M("inkglass", { color: 0x1a1a22, roughness: 0.15, metalness: 0.2 }), [W * 0.62, 0.93, -W * 0.28]));
    const pencil = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 6), M("pencil", { color: 0x8a2a1a, roughness: 0.6 }), [W * 0.45, 0.907, W * 0.34], [0, 0, 90]);
    pencil.rotation.y = 0.6; group.add(pencil);
    for (const a of [-0.25, 0.25]) { const leg = mesh(new THREE.CylinderGeometry(0.002, 0.0015, 0.15, 5), MAT.brass ? MAT.brass() : wood, [W * 0.52 + a * 0.08, 0.906, W * 0.42], [0, 0, 90]); leg.rotation.y = a; group.add(leg); }
  } else {
    const wall = mesh(new THREE.PlaneGeometry(10, 5), M("mapwall", { color: 0x4a4436, roughness: 0.95, pattern: "plaster" }), [0, 2.2, -0.02]);
    wall.receiveShadow = true; group.add(wall);
    sheet.group.position.set(0, 1.7, 0.005);
    group.add(sheet.group);
  }
  const lamp = new THREE.SpotLight(night ? 0xffcc88 : 0xfff0d8, s.lamp ?? 22, 8, 0.75, 0.55, 1.6);
  lamp.position.set(view === "table" ? -W * 0.25 : -0.6, view === "table" ? 2.1 : 3.0, view === "table" ? W * 0.15 : 1.6);
  lamp.target.position.set(0, view === "table" ? 0.9 : 1.7, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0005;
  group.add(lamp, lamp.target);
  if (view === "table" && s.shade !== false) {
    const shade = mesh(new THREE.ConeGeometry(0.22, 0.2, 24, 1, true), M("lampshade", { color: 0x1e3a24, roughness: 0.5, side: THREE.DoubleSide }), [lamp.position.x, lamp.position.y + 0.05, lamp.position.z]);
    shade.castShadow = false; group.add(shade);
    const bulb = mesh(new THREE.SphereGeometry(0.05, 12, 8), glowMaterial(0xffd9a0, 6), [lamp.position.x, lamp.position.y - 0.02, lamp.position.z]);
    bulb.castShadow = false; group.add(bulb);
  }
  group.add(new THREE.HemisphereLight(0x3a4058, 0x100c0a, night ? 0.25 : 0.8));
  return {
    group, background: new THREE.Color(night ? 0x050505 : 0x16130f), grade: s.grade || "lamp", shadowCut: 0.1, rimAmt: 0.3,
    update: (t) => sheet.update(t), anchors: { map: view === "table" ? [0, 0.9, 0] : [0, 1.7, 0] },
    // meter on the sheet itself (a pale sheet under a lamp otherwise burns out) and keep bloom low
    meterPoint: view === "table" ? [0, 0.95, 0] : [0, 1.7, 0.08], lightScale: s.lightScale ?? 0.8,
    gradeOverride: { bloom: 0.18, sat: 0.85 },
  };
};
