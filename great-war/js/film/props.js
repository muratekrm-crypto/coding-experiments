// Props: furniture, documents, lamps, vehicles, ships, weapons, nature.
// Each factory returns { object, update?(t, ctx), focus?, seatParent? }.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, merge, cached } from "./figures.js";
import { clamp, lerp, ease, smoothstep, DEG, noise1, rng, catmull } from "./util.js";

const mats = new Map();
export function M(key, opts) {
  if (!mats.has(key)) mats.set(key, inkMaterial({ name: key, ...opts }));
  return mats.get(key);
}
export const MAT = {
  wood: () => M("pwood", { color: 0x4a2f1c, roughness: 0.45, pattern: "planks", patScale: 2.2 }),
  darkwood: () => M("pdwood", { color: 0x2c1b10, roughness: 0.4 }),
  brass: () => M("pbrass", { color: 0x9a7a38, roughness: 0.3, metalness: 0.8 }),
  iron: () => M("piron", { color: 0x3a3c3f, roughness: 0.45, metalness: 0.7 }),
  steel: () => M("psteel", { color: 0x5b6064, roughness: 0.35, metalness: 0.75 }),
  paper: () => M("ppaper", { color: 0xe7e0cc, roughness: 0.9, hatch: 0.5 }),
  cloth: (c) => M("pcloth" + c, { color: c, roughness: 0.95 }),
  paint: (c, r = 0.7) => M("ppaint" + c + r, { color: c, roughness: r }),
  leather: (c = 0x3a2215) => M("pleather" + c, { color: c, roughness: 0.55 }),
  stone: (c = 0x77736a) => M("pstone" + c, { color: c, roughness: 0.9, pattern: "stone" }),
  glass: () => M("pglass", { color: 0x223038, roughness: 0.1, metalness: 0.2 }),
};
const at3 = (p, y = 0) => (p.at ? [p.at[0], p.at.length > 2 ? p.at[1] : y, p.at.length > 2 ? p.at[2] : p.at[1]] : [0, y, 0]);
function place(obj, p, y = 0) {
  const [x, yy, z] = at3(p, y);
  obj.position.set(x, yy, z);
  obj.rotation.y = (p.face ?? 0) * DEG;
  if (p.scale) obj.scale.setScalar(p.scale);
  return obj;
}
function mesh(g, m, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const o = new THREE.Mesh(g, m);
  o.position.set(...pos); o.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
  o.castShadow = true; o.receiveShadow = true;
  return o;
}
export { mesh, place };

// ---------------------------------------------------------------- canvas textures (documents, maps)
const texCache = new Map();
export function textTexture(key, draw, w = 1024, h = 1400) {
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  texCache.set(key, tex);
  return tex;
}
function paperBase(g, w, h, tint = [233, 224, 200], seed = 3) {
  const r = rng(seed);
  g.fillStyle = `rgb(${tint[0]},${tint[1]},${tint[2]})`;
  g.fillRect(0, 0, w, h);
  // fibres and foxing
  for (let i = 0; i < 2600; i++) {
    const a = r() * 0.05;
    g.fillStyle = `rgba(90,70,40,${a})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * w, y = r() * h, rad = 20 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(120,90,40,0.10)"); gr.addColorStop(1, "rgba(120,90,40,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const edge = g.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, "rgba(80,60,30,0.12)"); edge.addColorStop(0.1, "rgba(0,0,0,0)"); edge.addColorStop(0.9, "rgba(0,0,0,0)"); edge.addColorStop(1, "rgba(80,60,30,0.14)");
  g.fillStyle = edge; g.fillRect(0, 0, w, h);
}
function wrapLines(g, text, maxW) {
  const out = [];
  for (const para of String(text).split("\n")) {
    const words = para.split(" ");
    let line = "";
    for (const wd of words) {
      const test = line ? line + " " + wd : wd;
      if (g.measureText(test).width > maxW && line) { out.push(line); line = wd; } else line = test;
    }
    out.push(line);
  }
  return out;
}
// Document page: header, body lines, optional signature and seal. Returns {tex, lineCount}.
export function documentTexture(doc) {
  const key = "doc:" + JSON.stringify(doc);
  return textTexture(key, (g, w, h) => {
    paperBase(g, w, h, doc.tint || [233, 224, 200], doc.seed || 5);
    const ink = doc.ink || "#1d1a16";
    g.fillStyle = ink;
    let y = 120;
    const face = doc.font === "type" ? "'Special Elite', 'Courier New', monospace" : "'IM Fell English', 'Georgia', serif";
    if (doc.letterhead) {
      g.font = `600 30px ${face}`; g.textAlign = "center";
      g.fillText(doc.letterhead, w / 2, y); y += 26;
      g.fillRect(w * 0.2, y, w * 0.6, 2); y += 60;
    }
    if (doc.title) {
      g.font = `700 44px ${face}`; g.textAlign = "center";
      for (const l of wrapLines(g, doc.title, w * 0.8)) { g.fillText(l, w / 2, y); y += 54; }
      y += 30;
    }
    g.textAlign = "left";
    g.font = `400 ${doc.size || 30}px ${face}`;
    const lh = (doc.size || 30) * 1.45;
    for (const l of wrapLines(g, doc.body || "", w - 200)) { g.fillText(l, 100, y); y += lh; if (y > h - 260) break; }
    if (doc.signature) {
      g.font = `400 58px 'Pinyon Script', 'Brush Script MT', cursive`;
      g.fillText(doc.signature, w * 0.52, Math.min(h - 150, y + 110));
    }
    if (doc.seal) {
      const sx = w * 0.22, sy = Math.min(h - 170, y + 110);
      g.fillStyle = doc.sealColor || "#7a1a14";
      g.beginPath(); g.arc(sx, sy, 62, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(255,230,200,0.35)"; g.lineWidth = 3;
      g.beginPath(); g.arc(sx, sy, 48, 0, Math.PI * 2); g.stroke();
    }
  }, 1024, 1400);
}

// ---------------------------------------------------------------- furniture
export const PROPS = {};

PROPS.desk = (p) => {
  const g = new THREE.Group();
  const w = p.w ?? 1.8, d = p.d ?? 0.9, h = p.h ?? 0.78;
  const wood = MAT.darkwood();
  g.add(mesh(box(w, 0.05, d, 0.01), wood, [0, h - 0.025, 0]));
  g.add(mesh(box(w - 0.04, 0.012, d - 0.1, 0.004), MAT.leather(0x23321f), [0, h + 0.001, 0]));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.42, h - 0.06, d - 0.06, 0.01), wood, [sx * (w / 2 - 0.23), (h - 0.06) / 2, 0]));
    for (let i = 0; i < 3; i++) g.add(mesh(ellipsoid(0.012, 0.012, 0.01, 8, 6), MAT.brass(), [sx * (w / 2 - 0.23), 0.16 + i * 0.22, d / 2 - 0.02]));
  }
  return { object: place(g, p), focus: [0, h, 0] };
};

PROPS.table = (p) => {
  const g = new THREE.Group();
  const w = p.w ?? 2.4, d = p.d ?? 1.1, h = p.h ?? 0.76;
  const wood = p.cloth ? MAT.cloth(p.cloth) : MAT.darkwood();
  g.add(mesh(box(w, 0.05, d, 0.012), wood, [0, h - 0.025, 0]));
  if (p.cloth) g.add(mesh(box(w + 0.06, 0.3, d + 0.06, 0.01), wood, [0, h - 0.18, 0]));
  const legM = MAT.darkwood();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = lathe([[0.03, 0], [0.045, 0.1], [0.03, 0.3], [0.045, h - 0.1], [0.04, h - 0.05]], 10);
    g.add(mesh(leg, legM, [x * (w / 2 - 0.1), 0, z * (d / 2 - 0.1)]));
  }
  return { object: place(g, p), focus: [0, h, 0] };
};

PROPS.chair = (p) => {
  const g = new THREE.Group();
  const wood = MAT.darkwood();
  const seat = p.color ? MAT.cloth(p.color) : MAT.leather(0x4a1d18);
  g.add(mesh(box(0.48, 0.07, 0.46, 0.02), seat, [0, 0.47, 0]));
  g.add(mesh(box(0.46, 0.55, 0.05, 0.02), seat, [0, 0.8, -0.22], [-6, 0, 0]));
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(mesh(box(0.04, 0.46, 0.04), wood, [x, 0.23, z]));
  return { object: place(g, p) };
};

PROPS.armchair = (p) => {
  const g = new THREE.Group();
  const c = MAT.leather(p.color ?? 0x3a1a14);
  g.add(mesh(box(0.8, 0.4, 0.75, 0.08), c, [0, 0.3, 0]));
  g.add(mesh(box(0.8, 0.6, 0.18, 0.07), c, [0, 0.7, -0.3]));
  for (const sx of [-1, 1]) g.add(mesh(box(0.16, 0.3, 0.72, 0.06), c, [sx * 0.34, 0.6, 0]));
  return { object: place(g, p) };
};

PROPS.bench = (p) => {
  const g = new THREE.Group();
  const w = p.w ?? 3;
  g.add(mesh(box(w, 0.06, 0.4, 0.01), MAT.darkwood(), [0, 0.45, 0]));
  g.add(mesh(box(w, 0.5, 0.05, 0.01), MAT.darkwood(), [0, 0.72, -0.2]));
  for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) g.add(mesh(box(0.05, 0.45, 0.36), MAT.darkwood(), [x, 0.22, 0]));
  return { object: place(g, p) };
};

PROPS.bookcase = (p) => {
  const g = new THREE.Group();
  const w = p.w ?? 1.6, h = p.h ?? 2.6;
  const wood = MAT.darkwood();
  g.add(mesh(box(w, h, 0.42, 0.01), wood, [0, h / 2, -0.02]));
  const tex = textTexture("spines" + (p.seed ?? 11), (c, W, H) => {
    const r = rng(p.seed ?? 11);
    const cols = ["#5a1c16", "#243a2c", "#2a2a44", "#6a4e2a", "#2c201a", "#4a3a2a", "#3a1a1a"];
    c.fillStyle = "#0e0a08"; c.fillRect(0, 0, W, H);
    const shelves = 5;
    for (let s2 = 0; s2 < shelves; s2++) {
      const y0 = (s2 * H) / shelves, sh = H / shelves;
      let x = 4;
      while (x < W - 6) {
        const bw = 8 + r() * 16, bh = sh * (0.62 + r() * 0.3);
        c.fillStyle = cols[Math.floor(r() * cols.length)];
        c.fillRect(x, y0 + sh - bh - 6, bw, bh);
        c.fillStyle = "rgba(200,170,90,0.5)";
        c.fillRect(x + 2, y0 + sh - bh + 10, bw - 4, 2);
        c.fillRect(x + 2, y0 + sh - 22, bw - 4, 2);
        x += bw + 1;
      }
      c.fillStyle = "#1a120c"; c.fillRect(0, y0 + sh - 6, W, 6);
    }
  }, 256, 420);
  g.add(mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.16), inkMaterial({ color: 0xffffff, map: tex, roughness: 0.8, hatch: 0.8 }), [0, h / 2, 0.2]));
  return { object: place(g, p) };
};

PROPS.lamp = (p, ctx) => {
  // green-shaded desk lamp with a warm point light
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.03, 18), MAT.brass(), [0, 0.015, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8), MAT.brass(), [0, 0.19, 0]));
  const shade = mesh(new THREE.CylinderGeometry(0.055, 0.15, 0.13, 22, 1, true), M("lampshade" + (p.shade ?? 0x1d4a2c), { color: p.shade ?? 0x1d4a2c, side: THREE.DoubleSide, roughness: 0.3 }), [0, 0.38, 0]);
  g.add(shade);
  g.add(mesh(new THREE.SphereGeometry(0.032, 12, 8), glowMaterial(p.color ?? 0xffc27a, 9), [0, 0.345, 0]));
  const light = new THREE.PointLight(p.color ?? 0xffb566, p.power ?? 3.2, p.range ?? 7, 1.6);
  light.position.set(0, 0.32, 0);
  if (p.shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.003; light.shadow.radius = 3; }
  g.add(light);
  const base = p.power ?? 3.2;
  return {
    object: place(g, p), focus: [0, 0.35, 0], light,
    update(t) { light.intensity = base * (1 + (p.flicker ?? 0.03) * (Math.sin(t * 13.1) * 0.5 + Math.sin(t * 7.3) * 0.5)); },
  };
};

PROPS.oillamp = (p) => {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.06, 0.0], [0.07, 0.04], [0.04, 0.08], [0.02, 0.1]], 16), MAT.brass(), [0, 0, 0]));
  g.add(mesh(lathe([[0.02, 0.1], [0.045, 0.14], [0.05, 0.2], [0.03, 0.27], [0.025, 0.3]], 16), M("chimney", { color: 0xd8d0b0, roughness: 0.1 }), [0, 0, 0]));
  g.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), glowMaterial(0xffb060, 12), [0, 0.16, 0]));
  const light = new THREE.PointLight(0xffa850, p.power ?? 2.4, p.range ?? 6, 1.7);
  light.position.set(0, 0.2, 0);
  if (p.shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.003; }
  g.add(light);
  const base = p.power ?? 2.4;
  return { object: place(g, p), focus: [0, 0.18, 0], light, update(t) { light.intensity = base * (1 + 0.08 * noise1(t * 9 + 3)); } };
};

PROPS.candles = (p) => {
  const g = new THREE.Group();
  const n = p.n ?? 3;
  const flames = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.09;
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.2 + (i % 2) * 0.05, 10), M("wax", { color: 0xe4dcc4 }), [x, 0.1, 0]));
    const f = mesh(ellipsoid(0.008, 0.02, 0.008, 8, 6), glowMaterial(0xffc070, 14), [x, 0.23 + (i % 2) * 0.05, 0]);
    g.add(f); flames.push(f);
  }
  const light = new THREE.PointLight(0xffa050, p.power ?? 1.6, 5, 1.8);
  light.position.set(0, 0.3, 0); g.add(light);
  const base = p.power ?? 1.6;
  return { object: place(g, p, p.y ?? 0), light, update(t) { light.intensity = base * (1 + 0.12 * noise1(t * 11)); flames.forEach((f, i) => f.scale.set(1, 1 + 0.2 * noise1(t * 14 + i), 1)); } };
};

PROPS.chandelier = (p) => {
  const g = new THREE.Group();
  const arms = p.arms ?? 8, r = p.r ?? 0.6;
  g.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.2, 6), MAT.brass(), [0, 0.6, 0]));
  g.add(mesh(lathe([[0, -0.3], [0.08, -0.25], [0.12, -0.05], [0.06, 0.1], [0.0, 0.12]], 16), MAT.brass(), [0, 0, 0]));
  g.add(mesh(new THREE.TorusGeometry(r, 0.012, 6, 32), MAT.brass(), [0, -0.1, 0], [90, 0, 0]));
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2;
    g.add(mesh(ellipsoid(0.02, 0.05, 0.02, 8, 6), glowMaterial(0xffd29a, p.glow ?? 3.5), [Math.cos(a) * r, -0.02, Math.sin(a) * r]));
    for (let k = 0; k < 3; k++) g.add(mesh(ellipsoid(0.012, 0.03, 0.012, 6, 4), M("crystal", { color: 0xd9dde0, roughness: 0.05, metalness: 0.3 }), [Math.cos(a) * r * (0.7 + k * 0.1), -0.2 - k * 0.07, Math.sin(a) * r * (0.7 + k * 0.1)]));
  }
  const light = new THREE.PointLight(0xffd2a0, p.power ?? 8, p.range ?? 16, 1.4);
  light.position.set(0, -0.2, 0);
  g.add(light);
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 3.4, z);
  return { object: g, light, focus: [0, 0, 0] };
};

PROPS.globe = (p) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.28, 24, 16), M("globe", { color: 0x9a8a5a, pattern: "plaster" }), [0, 1.05, 0]));
  g.add(mesh(new THREE.TorusGeometry(0.31, 0.012, 6, 30, Math.PI * 1.2), MAT.brass(), [0, 1.05, 0], [0, 90, 20]));
  g.add(mesh(lathe([[0.2, 0], [0.05, 0.1], [0.04, 0.7], [0.08, 0.76]], 12), MAT.darkwood(), [0, 0, 0]));
  return { object: place(g, p) };
};

PROPS.portrait = (p) => {
  const g = new THREE.Group();
  const w = p.w ?? 0.9, h = p.h ?? 1.2;
  g.add(mesh(box(w + 0.16, h + 0.16, 0.06, 0.01), M("gilt", { color: 0x8a6a2a, roughness: 0.3, metalness: 0.7 }), [0, 0, 0]));
  const tex = textTexture("portrait" + (p.seed ?? 1), (c, W, H) => {
    const r = rng(p.seed ?? 1);
    const bg = c.createRadialGradient(W * 0.5, H * 0.35, 10, W * 0.5, H * 0.45, H * 0.8);
    bg.addColorStop(0, "#4a3a26"); bg.addColorStop(1, "#120e0a");
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // a dim sitter: shoulders and head in dark oils
    c.fillStyle = "#1a1510"; c.beginPath(); c.ellipse(W * 0.5, H * 0.95, W * 0.42, H * 0.36, 0, 0, Math.PI * 2); c.fill();
    const face = c.createRadialGradient(W * 0.47, H * 0.36, 4, W * 0.5, H * 0.4, W * 0.2);
    face.addColorStop(0, "#8a6a4a"); face.addColorStop(1, "#2a1e14");
    c.fillStyle = face; c.beginPath(); c.ellipse(W * 0.5, H * 0.4, W * 0.14, H * 0.13, 0, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "20,14,8" : "90,70,40"},${0.05 + r() * 0.05})`; c.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 3); }
  }, 256, 340);
  g.add(mesh(new THREE.PlaneGeometry(w, h), inkMaterial({ color: 0xffffff, map: tex, roughness: 0.5, hatch: 0.6 }), [0, 0, 0.032]));
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.4, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};

PROPS.flag = (p) => {
  // cloth flag on a pole, waving via vertex animation in update()
  const g = new THREE.Group();
  const fw = p.w ?? 1.4, fh = p.h ?? 0.9;
  const pole = mesh(new THREE.CylinderGeometry(0.018, 0.02, p.pole ?? 2.6, 8), MAT.darkwood(), [0, (p.pole ?? 2.6) / 2, 0]);
  g.add(pole);
  g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), MAT.brass(), [0, p.pole ?? 2.6, 0]));
  const geo = new THREE.PlaneGeometry(fw, fh, 24, 12);
  geo.translate(fw / 2, 0, 0);
  const tex = flagTexture(p.flag || "plain", p.colors);
  const cloth = new THREE.Mesh(geo, inkMaterial({ color: 0xffffff, map: tex, side: THREE.DoubleSide, roughness: 0.9, hatch: 0.8 }));
  cloth.position.set(0.02, (p.pole ?? 2.6) - fh / 2 - 0.05, 0);
  cloth.castShadow = true;
  g.add(cloth);
  const base = geo.attributes.position.array.slice();
  const wind = p.wind ?? 1;
  return {
    object: place(g, p),
    update(t) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        const k = x / fw;
        pos.setZ(i, (Math.sin(x * 3.2 - t * 3.1 * wind) * 0.09 + Math.sin(x * 5.7 - t * 4.3 * wind + y * 2) * 0.04) * k * wind);
        pos.setY(i, y - k * k * 0.08 * (1.2 - wind));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
};

// simple period flags drawn on canvas
export function flagTexture(kind, colors) {
  return textTexture("flag:" + kind + JSON.stringify(colors || []), (g, w, h) => {
    const band = (cs, vertical) => cs.forEach((c, i) => { g.fillStyle = c; if (vertical) g.fillRect((i * w) / cs.length, 0, w / cs.length + 1, h); else g.fillRect(0, (i * h) / cs.length, w, h / cs.length + 1); });
    switch (kind) {
      case "ottoman": {
        g.fillStyle = "#b3141e"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#f4efe6";
        g.beginPath(); g.arc(w * 0.44, h * 0.5, h * 0.25, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#b3141e";
        g.beginPath(); g.arc(w * 0.47, h * 0.5, h * 0.2, 0, Math.PI * 2); g.fill();
        star(g, w * 0.6, h * 0.5, h * 0.11, "#f4efe6", -Math.PI / 2 + 0.3);
        break;
      }
      case "germany": band(["#141414", "#f4f1ea", "#c3161c"]); break;
      case "austria": band(["#b3141e", "#f4f1ea", "#b3141e"]); break;
      case "russia": band(["#f4f1ea", "#1b3a8a", "#c3161c"]); break;
      case "france": band(["#1b3a8a", "#f4f1ea", "#c3161c"], true); break;
      case "italy": band(["#1a7a3a", "#f4f1ea", "#c3161c"], true); break;
      case "serbia": band(["#c3161c", "#1b3a8a", "#f4f1ea"]); break;
      case "belgium": band(["#141414", "#e8c21a", "#c3161c"], true); break;
      case "bulgaria": band(["#f4f1ea", "#1a7a3a", "#c3161c"]); break;
      case "red": g.fillStyle = "#b3141e"; g.fillRect(0, 0, w, h); break;
      case "white": g.fillStyle = "#ece8de"; g.fillRect(0, 0, w, h); break;
      case "uk": {
        g.fillStyle = "#1b2f6b"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#f4f1ea"; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
        g.strokeStyle = "#c3161c"; g.lineWidth = h * 0.07; g.stroke();
        g.fillStyle = "#f4f1ea"; g.fillRect(0, h * 0.36, w, h * 0.28); g.fillRect(w * 0.42, 0, w * 0.16, h);
        g.fillStyle = "#c3161c"; g.fillRect(0, h * 0.42, w, h * 0.16); g.fillRect(w * 0.46, 0, w * 0.08, h);
        break;
      }
      case "usa": {
        for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#b3141e"; g.fillRect(0, (i * h) / 13, w, h / 13 + 1); }
        g.fillStyle = "#1b2f6b"; g.fillRect(0, 0, w * 0.4, h * 0.54);
        g.fillStyle = "#f4f1ea";
        for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { g.beginPath(); g.arc(w * 0.03 + c * w * 0.048, h * 0.05 + r * h * 0.085, h * 0.012, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case "hejaz": {
        band(["#141414", "#1a7a3a", "#f4f1ea"]);
        g.fillStyle = "#c3161c"; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.33, h / 2); g.lineTo(0, h); g.fill();
        break;
      }
      default: band(colors || ["#6a6a6a"]);
    }
    // cloth shading streaks
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + (i % 3) * 0.02})`; g.fillRect((i / 18) * w, 0, w / 36, h); }
  }, 512, 340);
}
function star(g, cx, cy, r, color, rot = -Math.PI / 2) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.42 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

// A sheet of paper with text on a surface; optional reveal animation (typing / writing).
PROPS.document = (p) => {
  const doc = p.doc || { title: p.title, body: p.text || "", signature: p.signature, seal: p.seal, font: p.font, letterhead: p.letterhead };
  const tex = documentTexture(doc);
  const w = p.w ?? 0.21, h = w * 1.366;
  const geo = new THREE.PlaneGeometry(w, h);
  const matl = inkMaterial({ color: 0xffffff, map: tex, roughness: 0.9, hatch: 0.35, hatchAmt: 0.5 });
  const sheet = new THREE.Mesh(geo, matl);
  sheet.rotation.x = -Math.PI / 2;
  sheet.receiveShadow = true;
  const g = new THREE.Group();
  g.add(sheet);
  g.position.set(...at3(p, p.y ?? 0.79));
  g.rotation.y = (p.face ?? 0) * DEG;
  if (p.upright) { sheet.rotation.x = 0; }
  // reveal mask: a paper-coloured cover sliding down
  let cover = null;
  if (p.reveal) {
    cover = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, h * 0.86), inkMaterial({ color: doc.tint ? new THREE.Color(`rgb(${doc.tint.join(",")})`) : 0xe9e0c8, roughness: 0.95, hatch: 0.35, hatchAmt: 0.5 }));
    cover.rotation.x = -Math.PI / 2;
    cover.position.y = 0.0006;
    g.add(cover);
  }
  return {
    object: g, focus: [0, 0, 0],
    update(t) {
      if (!cover) return;
      const r = p.reveal;
      const u = clamp((t - (r.t ?? 0)) / (r.d ?? 4));
      const vis = 1 - u;
      cover.scale.set(1, Math.max(0.0001, vis), 1);
      cover.position.z = (h * 0.86 * (1 - vis)) / 2 + h * 0.03;
      cover.visible = vis > 0.001;
    },
  };
};

PROPS.inkwell = (p) => {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0.0, 0], [0.035, 0], [0.04, 0.03], [0.02, 0.05], [0.015, 0.06]], 12), MAT.glass(), [0, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.18, 6), M("quill", { color: 0xd9d2c0 }), [0.02, 0.1, 0], [0, 0, -20]));
  return { object: place(g, p, p.y ?? 0.78) };
};

PROPS.telegraph = (p) => {
  const g = new THREE.Group();
  g.add(mesh(box(0.34, 0.06, 0.22, 0.01), MAT.darkwood(), [0, 0.03, 0]));
  g.add(mesh(box(0.12, 0.1, 0.1, 0.01), MAT.brass(), [-0.06, 0.11, 0]));
  const key = mesh(box(0.14, 0.012, 0.02), MAT.brass(), [0.08, 0.1, 0.03]);
  g.add(key);
  // paper tape
  const tape = mesh(box(0.02, 0.002, 0.5), MAT.paper(), [0.1, 0.062, -0.25]);
  g.add(tape);
  return { object: place(g, p, p.y ?? 0.78), focus: [0, 0.1, 0], update(t) { key.rotation.z = Math.max(0, Math.sin(t * 22) * Math.sin(t * 3.3)) * 0.12; } };
};

PROPS.typewriter = (p) => {
  const g = new THREE.Group();
  g.add(mesh(box(0.34, 0.1, 0.3, 0.03), MAT.iron(), [0, 0.05, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 14), MAT.iron(), [0, 0.13, -0.08], [0, 0, 90]));
  g.add(mesh(box(0.22, 0.28, 0.002), MAT.paper(), [0, 0.26, -0.1], [-12, 0, 0]));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) g.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 8), M("keys", { color: 0xd8d4c8 }), [-0.12 + c * 0.027, 0.105 + r * 0.008, 0.1 - r * 0.028]));
  return { object: place(g, p, p.y ?? 0.78), focus: [0, 0.2, 0] };
};

PROPS.phone = (p) => {
  const g = new THREE.Group();
  g.add(mesh(box(0.2, 0.12, 0.22, 0.02), MAT.darkwood(), [0, 0.06, 0]));
  g.add(mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16, Math.PI), M("bakelite", { color: 0x121212, roughness: 0.2 }), [0, 0.16, 0], [0, 0, 0]));
  return { object: place(g, p, p.y ?? 0.78) };
};

PROPS.clock = (p) => {
  // wall or mantel clock whose hands show real time (hh:mm) advancing with t
  const g = new THREE.Group();
  const r = p.r ?? 0.22;
  g.add(mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.06, 32), MAT.darkwood(), [0, 0, 0], [90, 0, 0]));
  const faceTex = textTexture("clockface", (c, w, h) => {
    c.fillStyle = "#e8dfc6"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#1a1612"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "600 34px 'IM Fell English', Georgia, serif";
    const R = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    R.forEach((s, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; c.fillText(s, w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * h * 0.38); });
    c.strokeStyle = "#1a1612"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2); c.stroke();
  }, 256, 256);
  g.add(mesh(new THREE.CircleGeometry(r, 40), inkMaterial({ color: 0xffffff, map: faceTex, hatch: 0.4 }), [0, 0, 0.032]));
  const hm = MAT.iron();
  const hour = new THREE.Group(), min = new THREE.Group();
  hour.add(mesh(box(0.014, r * 0.55, 0.004), hm, [0, r * 0.27, 0]));
  min.add(mesh(box(0.009, r * 0.82, 0.004), hm, [0, r * 0.41, 0]));
  hour.position.z = 0.036; min.position.z = 0.04;
  g.add(hour, min);
  const [H, Mi] = (p.time || "10:59").split(":").map(Number);
  const rate = p.rate ?? 1; // clock minutes per second of film
  const [x, y, z] = at3(p, p.y ?? 2.2);
  g.position.set(x, p.y ?? 2.2, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return {
    object: g, focus: [0, 0, 0.05],
    update(t) {
      const mins = H * 60 + Mi + t * rate;
      min.rotation.z = -((mins % 60) / 60) * Math.PI * 2;
      hour.rotation.z = -((mins / 60) % 12 / 12) * Math.PI * 2;
    },
  };
};

PROPS.maptable = (p, ctx) => {
  const g = new THREE.Group();
  const w = p.w ?? 2.6, d = p.d ?? 1.6;
  const t = PROPS.table({ w, d, h: 0.9 }).object;
  g.add(t);
  const tex = p.mapTexture || null;
  const sheet = mesh(new THREE.PlaneGeometry(w - 0.1, d - 0.1), tex ? inkMaterial({ color: 0xffffff, map: tex, roughness: 0.9, hatch: 0.4 }) : MAT.paper(), [0, 0.902, 0], [-90, 0, 0]);
  g.add(sheet);
  return { object: place(g, p), focus: [0, 0.9, 0], sheet };
};

PROPS.curtain = (p) => {
  const w = p.w ?? 1.2, h = p.h ?? 3.2;
  const geo = new THREE.PlaneGeometry(w, h, 30, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 18) * 0.05);
  geo.computeVertexNormals();
  const m = mesh(geo, M("curtain" + (p.color ?? 0x5a1418), { color: p.color ?? 0x5a1418, side: THREE.DoubleSide, roughness: 0.95 }), [0, 0, 0]);
  const g = new THREE.Group(); g.add(m);
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? h / 2, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};

PROPS.crate = (p) => {
  const g = new THREE.Group();
  const s = p.size ?? 0.6;
  g.add(mesh(box(s, s * 0.7, s * 0.8, 0.01), M("crate", { color: 0x6a5234, pattern: "planks", patScale: 4 }), [0, s * 0.35, 0]));
  return { object: place(g, p) };
};

PROPS.sandbags = (p) => {
  const n = p.n ?? 12, rows = p.rows ?? 3;
  const geo = cached("sandbag", () => { const g = box(0.52, 0.16, 0.3, 0.07); return g; });
  const matl = M("sandbag", { color: p.color ?? 0x8a7a58, roughness: 1, hatch: 1.3 });
  const inst = new THREE.InstancedMesh(geo, matl, n * rows);
  const r = rng(p.seed ?? 3), o = new THREE.Object3D();
  let k = 0;
  for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
    o.position.set((i - n / 2) * 0.5 + (row % 2) * 0.25 + (r() - 0.5) * 0.05, 0.08 + row * 0.15, (r() - 0.5) * 0.06);
    o.rotation.set((r() - 0.5) * 0.1, (r() - 0.5) * 0.18, (r() - 0.5) * 0.08);
    o.scale.set(1 + (r() - 0.5) * 0.15, 1, 1 + (r() - 0.5) * 0.1);
    o.updateMatrix(); inst.setMatrixAt(k++, o.matrix);
  }
  inst.castShadow = inst.receiveShadow = true;
  const g = new THREE.Group(); g.add(inst);
  return { object: place(g, p) };
};

PROPS.gun = (p) => {
  // WWI field gun (e.g. French 75 / 18-pounder) with recoil and muzzle flash
  const g = new THREE.Group();
  const iron = M("gunmetal", { color: p.color ?? 0x4a4c44, roughness: 0.5, metalness: 0.5 });
  const wheelG = cached("gunwheel", () => { const t = new THREE.TorusGeometry(0.6, 0.05, 8, 28); return t; });
  for (const sx of [-1, 1]) {
    const wh = mesh(wheelG, MAT.darkwood(), [sx * 0.75, 0.62, 0], [0, 90, 0]);
    g.add(wh);
    for (let i = 0; i < 12; i++) g.add(mesh(box(0.035, 1.16, 0.03), MAT.darkwood(), [sx * 0.75, 0.62, 0], [(i / 12) * 180, 0, 0]));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 10), iron, [0, 0.62, 0], [0, 0, 90]));
  g.add(mesh(box(1.3, 1.0, 0.06, 0.01), iron, [0, 1.0, 0.2], [-8, 0, 0]));
  const barrel = new THREE.Group();
  barrel.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 14), iron, [0, 0, 1.0], [90, 0, 0]));
  barrel.add(mesh(box(0.28, 0.28, 1.2, 0.03), iron, [0, -0.08, 0.1]));
  barrel.position.set(0, 1.0, 0);
  barrel.rotation.x = -(p.elev ?? 12) * DEG;
  g.add(barrel);
  g.add(mesh(box(0.2, 0.14, 2.2, 0.02), iron, [0, 0.35, -1.3], [-12, 0, 0]));
  const flash = mesh(new THREE.SphereGeometry(0.35, 12, 8), glowMaterial(0xffc070, 18), [0, 0, 2.35]);
  flash.visible = false;
  barrel.add(flash);
  const light = new THREE.PointLight(0xffa050, 0, 30, 1.5);
  light.position.set(0, 1.2, 2.5);
  g.add(light);
  const shots = p.fire || [];
  return {
    object: place(g, p), focus: [0, 1.0, 0.5],
    update(t, ctx) {
      let k = 0;
      for (const s of shots) { const u = t - s; if (u >= 0 && u < 0.6) k = Math.max(k, Math.exp(-u * 10)); }
      flash.visible = k > 0.15;
      flash.scale.setScalar(0.6 + k * 1.6);
      light.intensity = k * 60;
      barrel.position.z = -0.25 * k;
      if (ctx && !this._registered) { this._registered = true; for (const s of shots) { ctx.flashes.push({ t: s, d: 0.5, a: 0.25 }); ctx.impulses.push({ t: s, d: 0.6, a: 0.6 }); } }
    },
  };
};
