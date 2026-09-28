// Ground of the war front: crater fields, soils, flooded shell holes, shattered trees,
// debris and barbed-wire belts on screw pickets. Shared by the trench and battlefield sets.
import * as THREE from "../vendor/three.module.min.js";
import { cached } from "./figures.js";
import { M } from "./props.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2 } from "./util.js";
import { FM, lin, mix3, instances, mergeGeos, paintGeo, mat4, shatteredTreeGeo, clodGeo, picketGeo, stillWaterMaterial, xf, plankGeo, sandbagGeo } from "./front-kit.js";

// Soil palettes: surface, low/wet ground, freshly dug spoil, crater rims, crater floors.
export const SOILS = {
  verdun: { top: 0x8a806e, low: 0x5e5446, spoil: 0x9c8e78, rim: 0x928672, pit: 0x564c40, grass: 0 },
  somme: { top: 0x86866a, low: 0x66624e, spoil: 0xd6d4ca, rim: 0xc4c0b4, pit: 0x76705e, grass: 0.55, chalk: 1 },
  chalk: { top: 0xa6a496, low: 0x86826f, spoil: 0xdedcd2, rim: 0xcecabe, pit: 0x928c7c, grass: 0.1, chalk: 1 },
  flanders: { top: 0x6e6456, low: 0x4a4238, spoil: 0x7e7466, rim: 0x6e6456, pit: 0x42392f, grass: 0, wet: 1 },
  snow: { top: 0xdadee2, low: 0xc0c6ce, spoil: 0x766a5c, rim: 0xa8a49c, pit: 0x928e88, grass: 0, snow: 1 },
  desert: { top: 0xc8ae84, low: 0xae966e, spoil: 0xd6c09a, rim: 0xbea67e, pit: 0xa89070, grass: 0, dry: 1 },
  gallipoli: { top: 0xa8966e, low: 0x887858, spoil: 0xbcac86, rim: 0xb09e76, pit: 0x7e6e52, grass: 0, dry: 1, scrub: 1 },
  grass: { top: 0x72744e, low: 0x5a5a3e, spoil: 0x8a7860, rim: 0x7c6e5c, pit: 0x564c40, grass: 1 },
};
export function soilFor(s) {
  if (s.ground && SOILS[s.ground]) return { key: s.ground, ...SOILS[s.ground] };
  if (s.snow) return { key: "snow", ...SOILS.snow };
  if (s.desert) return { key: "desert", ...SOILS.desert };
  if (s.front === "gallipoli" || s.army === "ottoman" && s.front !== "west") return { key: "gallipoli", ...SOILS.gallipoli };
  return { key: "verdun", ...SOILS.verdun };
}

// ------------------------------------------------------------------ craters
// Random craters in an area, avoiding exclusion zones [{x,z,r}] and bands [{z0,z1}] .
export function craterList(r, n, area, o = {}) {
  const [x0, z0, x1, z1] = area;
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 8) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    const big = r() < (o.big ?? 0.12);
    const rad = big ? 3.5 + r() * 4.5 : (o.rMin ?? 1.1) + r() * (o.rVar ?? 2.6);
    if (o.avoid && o.avoid(x, z, rad)) continue;
    out.push({ x, z, r: rad, d: rad * (0.28 + r() * 0.22) * (o.depth ?? 1), age: r() });
  }
  return out;
}
// Summed crater relief with a spatial hash: bowls, raised rims of spoil (capped where they pile up).
export function craterField(craters, cellSize = 10) {
  const grid = new Map();
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  for (const c of craters) {
    const R = c.r * 1.8;
    for (let i = Math.floor((c.x - R) / cellSize); i <= Math.floor((c.x + R) / cellSize); i++)
      for (let j = Math.floor((c.z - R) / cellSize); j <= Math.floor((c.z + R) / cellSize); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
  }
  // returns [dy, rimness(0..1), bowlness(0..1)]
  const out = [0, 0, 0];
  return (x, z) => {
    const list = grid.get(key(Math.floor(x / cellSize), Math.floor(z / cellSize)));
    out[0] = 0; out[1] = 0; out[2] = 0;
    if (!list) return out;
    let bowl = 0, rim = 0, bw = 0;
    for (const c of list) {
      const dx = x - c.x, dz = z - c.z;
      const rho = Math.sqrt(dx * dx + dz * dz) / c.r;
      if (rho > 1.8) continue;
      const soft = 0.6 + 0.4 * (1 - c.age);
      if (rho < 1) {
        const k = 1 - rho * rho;
        bowl -= c.d * Math.pow(k, 0.8 + c.age * 0.6);
        bw = Math.max(bw, k);
      }
      const rr = (rho - 1.02) / (0.26 + c.age * 0.12);
      rim += c.d * 0.3 * soft * Math.exp(-rr * rr);
    }
    const inBowl = bowl < 0 ? Math.min(1, -bowl * 2) : 0;
    rim = Math.min(rim, 0.45) * (1 - inBowl * 0.7);
    out[0] = bowl + rim; out[1] = clamp(rim / 0.25); out[2] = bw;
    return out;
  };
}

// Painter for battlefield ground: colours from height relief, crater rims, spoil and noise.
export function groundPainter(soil, extra = null) {
  const top = lin(soil.top), low = lin(soil.low), spoil = lin(soil.spoil), rim = lin(soil.rim), pit = lin(soil.pit);
  const grassC = lin(0x6e7248), grassD = lin(0x525a3c);
  return (x, y, z, nx, ny, nz, info) => {
    const n1 = fbm2(x * 0.08, z * 0.08, 3), n2 = noise2(x * 0.9, z * 0.9);
    let c = mix3(low, top, clamp(0.55 + n1 * 0.9 + y * 0.12));
    if (soil.grass && info) c = mix3(c, mix3(grassD, grassC, clamp(0.5 + n2 * 0.5)), soil.grass * clamp(0.6 + n1) * (1 - info.rim) * (1 - info.bowl) * (1 - (info.spoil || 0)));
    if (info) {
      c = mix3(c, rim, info.rim * 0.8);
      c = mix3(c, pit, info.bowl * 0.7);
      if (info.spoil) c = mix3(c, spoil, info.spoil);
    }
    // steep faces a touch darker, broken clods lighter
    c = mix3(c, low, clamp((1 - ny) * 1.5) * 0.35);
    const k = 0.92 + n2 * 0.08;
    if (extra) c = extra(c, x, y, z, info);
    return [c[0] * k, c[1] * k, c[2] * k];
  };
}

// Water discs in craters (flooded shell holes). hf: full height function; returns a Mesh or null.
export function craterPools(craters, hf, o = {}) {
  const geos = [];
  const fill = o.fill ?? 0.45;
  const r = rng(o.seed ?? 77);
  for (const c of craters) {
    if (c.d < (o.minDepth ?? 0.45)) continue;
    if (r() > (o.chance ?? 0.7)) continue;
    const hc = hf(c.x, c.z);
    let level = hc + c.d * fill * (0.5 + r() * 0.7);
    // keep the pool inside the bowl: lower the level until the rim holds it
    let rad = 0;
    for (let tries = 0; tries < 6; tries++) {
      rad = c.r * Math.sqrt(clamp((level - hc) / Math.max(c.d, 0.01), 0.05, 0.95)) * 1.08;
      let ok = true;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        if (hf(c.x + Math.cos(a) * rad, c.z + Math.sin(a) * rad) < level + 0.015) { ok = false; break; }
      }
      if (ok) break;
      level -= c.d * 0.12;
      if (level <= hc + 0.03) { rad = 0; break; }
    }
    if (rad < 0.3) continue;
    const g = new THREE.CircleGeometry(rad, 22);
    g.rotateX(-Math.PI / 2);
    g.translate(c.x, level, c.z);
    geos.push(g);
  }
  if (!geos.length) return null;
  const m = new THREE.Mesh(mergeGeos(geos), o.material || stillWaterMaterial(o));
  m.receiveShadow = false; m.castShadow = false;
  return m;
}

// ------------------------------------------------------------------ dressing
// Shattered trees (instanced, 5 variants). area [x0,z0,x1,z1]; avoid(x,z) -> bool.
export function shatteredTrees(o) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 13);
  const byV = [[], [], [], [], []];
  const [x0, z0, x1, z1] = o.area;
  let placed = 0, guard = 0;
  while (placed < (o.n ?? 20) && guard++ < 400) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    if (o.avoid && o.avoid(x, z)) continue;
    const v = Math.floor(r() * 5);
    const stump = r() < (o.stumps ?? 0.45);
    const s = stump ? 0.25 + r() * 0.2 : 0.75 + r() * 0.5;
    byV[v].push({ p: [x, o.heightAt(x, z) - 0.15, z], r: [r() * Math.PI * 2, (r() - 0.5) * 0.12, (r() - 0.5) * 0.12], s: [s * (stump ? 2.2 : 1), s, s * (stump ? 2.2 : 1)] });
    placed++;
  }
  const mat = FM.vc("tree", { hatch: 1.3, lineW: 1.1 });
  byV.forEach((items, v) => { const im = instances(shatteredTreeGeo(v), mat, items); if (im) g.add(im); });
  return g;
}

// Clods, stones, broken planks, tins and shell cases scattered over the ground.
export function debris(o) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 19);
  const [x0, z0, x1, z1] = o.area;
  const clods = [], boards = [], tins = [];
  for (let i = 0; i < (o.n ?? 300); i++) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    if (o.avoid && o.avoid(x, z)) continue;
    const y = o.heightAt(x, z);
    const s = (o.size ?? 0.12) * (0.5 + r() * 1.5);
    clods.push({ p: [x, y + s * 0.2, z], r: [r() * 6.3, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6], s: [s, s, s * (0.7 + r() * 0.6)], c: o.clodColor ? lerpHex(o.clodColor, 0xffffff, r() * 0.15) : undefined });
    if (o.boards !== false && r() < 0.06) boards.push({ p: [x, y + 0.03, z], r: [r() * 6.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.2], s: [0.6 + r() * 1.4, 0.8 + r() * 0.5, 1] });
    if (o.tins !== false && r() < 0.03) tins.push({ p: [x, y + 0.05, z], r: [r() * 6.3, 1.2 + r(), 0], s: 1 });
  }
  const cm = clods.length && instances(clodGeo(0), M("fr-clod" + (o.color ?? 0x5a5044), { color: o.color ?? 0x5a5044, roughness: 1, hatch: 1.3, paint: 0.3 }), clods, { cast: false });
  if (cm) g.add(cm);
  const bm = boards.length && instances(plankGeo(), FM.plank(0x4a3c2c), boards, { cast: false });
  if (bm) g.add(bm);
  const tm = tins.length && instances(cached("fk:tin", () => new THREE.CylinderGeometry(0.05, 0.05, 0.11, 8)), M("fr-tin", { color: 0x6a6258, roughness: 0.5, metalness: 0.5 }), tins, { cast: false });
  if (tm) g.add(tm);
  return g;
}
function lerpHex(a, b, t) { const c = new THREE.Color(a).lerp(new THREE.Color(b), t); return c.getHex(); }

// Low dry scrub (Gallipoli thyme / prickly oak) and grass tufts, instanced blobs.
export function scrub(o) {
  const r = rng(o.seed ?? 23);
  const items = [];
  const [x0, z0, x1, z1] = o.area;
  for (let i = 0; i < (o.n ?? 200); i++) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    if (o.avoid && o.avoid(x, z)) continue;
    const s = (o.size ?? 0.45) * (0.5 + r());
    items.push({ p: [x, o.heightAt(x, z) - s * 0.15, z], r: [r() * 6.3, 0, 0], s: [s * (1 + r() * 0.8), s * (0.6 + r() * 0.5), s * (1 + r() * 0.8)], c: lerpHex(o.color ?? 0x3e4228, o.tip ?? 0x5a5a3a, r()) });
  }
  const geo = cached("fk:bush", () => {
    const parts = [];
    const rr = rng(5);
    for (let i = 0; i < 6; i++) { const b = new THREE.IcosahedronGeometry(0.5 + rr() * 0.3, 0); b.translate((rr() - 0.5) * 0.9, 0.25 + rr() * 0.3, (rr() - 0.5) * 0.9); parts.push(b); }
    return mergeGeos(parts);
  });
  return instances(geo, M("fr-bush", { color: 0xffffff, roughness: 0.95, hatch: 1.4, flat: true, lineW: 0.8 }), items, { cast: o.cast ?? false });
}

// ------------------------------------------------------------------ barbed wire
// A belt of wire on iron screw pickets along a polyline [[x,z]...]: a double-apron fence
// (tall pickets, diagonal aprons to short anchors each side) and optional concertina coils.
// o.heightAt, o.kind "apron" | "concertina" | "both" | "loose", o.seed, o.broken (0..1)
export function wireBelt(path, o = {}) {
  const r = rng(o.seed ?? 41);
  const hf = o.heightAt || (() => 0);
  const kind = o.kind || "both";
  const strands = [];      // [[x,y,z]...] polylines
  const tall = [], short = [];
  const sag = (a, b, k, amt) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(Math.PI * k) * amt, lerp(a[2], b[2], k)];
  const addStrand = (a, b, amt = 0.08, n = 4) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(sag(a, b, i / n, amt)); strands.push(pts); };
  for (let s = 0; s < path.length - 1; s++) {
    const [ax, az] = path[s], [bx, bz] = path[s + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx;
    const step = o.spacing ?? 3;
    const n = Math.max(1, Math.round(len / step));
    let prevTop = null, prevMid = null, prevL = null, prevR = null;
    for (let i = 0; i <= n; i++) {
      const x = ax + (bx - ax) * (i / n) + (r() - 0.5) * 0.3, z = az + (bz - az) * (i / n) + (r() - 0.5) * 0.3;
      const y = hf(x, z);
      const broken = r() < (o.broken ?? 0.12);
      const hgt = broken ? 0.5 + r() * 0.5 : 1.35 + (r() - 0.5) * 0.15;
      const lean = [(r() - 0.5) * (broken ? 0.9 : 0.16), (r() - 0.5) * (broken ? 0.9 : 0.16)];
      tall.push({ p: [x, y - 0.05, z], r: [0, lean[0], lean[1]], s: [1, hgt / 1.45, 1] });
      const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(lean[0], 0, lean[1], "YXZ"));
      const top = [x + up.x * hgt, y - 0.05 + up.y * hgt, z + up.z * hgt];
      const mid = [x + up.x * hgt * 0.5, y - 0.05 + up.y * hgt * 0.5, z + up.z * hgt * 0.5];
      if (kind !== "concertina") {
        // anchors either side, diagonal aprons
        const aw = 1.6 + r() * 0.3;
        const L = [x + nx * aw, 0, z + nz * aw], R = [x - nx * aw, 0, z - nz * aw];
        L[1] = hf(L[0], L[2]) + 0.25; R[1] = hf(R[0], R[2]) + 0.25;
        short.push({ p: [L[0], L[1] - 0.3, L[2]], r: [r() * 6.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3], s: 1 });
        short.push({ p: [R[0], R[1] - 0.3, R[2]], r: [r() * 6.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3], s: 1 });
        addStrand(top, L, 0.05, 3); addStrand(top, R, 0.05, 3);
        if (prevTop) {
          addStrand(prevTop, top, 0.12 + r() * 0.1);
          addStrand(prevMid, mid, 0.1 + r() * 0.1);
          // apron strands between neighbouring aprons
          for (const side of [prevL, prevR].map((p, k) => [p, k ? R : L])) {
            const [p0, p1] = side;
            for (const k of [0.35, 0.7]) addStrand(sag(prevTop, p0, k, 0), sag(top, p1, k, 0), 0.08);
          }
        }
        prevL = L; prevR = R;
      }
      prevTop = top; prevMid = mid;
    }
    // concertina coils running along the belt, a little in front
    if (kind === "concertina" || kind === "both") {
      const off = kind === "both" ? (o.coilOffset ?? -2.4) : 0;
      const turns = Math.floor(len / 0.42);
      const pts = [];
      const rad = 0.42;
      for (let k = 0; k <= turns * 6; k++) {
        const u = k / (turns * 6), a = u * turns * Math.PI * 2;
        const x = ax + (bx - ax) * u + nx * off, z = az + (bz - az) * u + nz * off;
        const y = hf(x, z);
        const wob = 1 + noise2(k * 0.07, s * 3.1) * 0.25;
        pts.push([x + nx * Math.sin(a) * rad * wob, y + rad + Math.cos(a) * rad * wob - 0.05, z + nz * Math.sin(a) * rad * wob]);
        if (pts.length > 70) { strands.push(pts.splice(0, pts.length - 1)); }
      }
      if (pts.length > 1) strands.push(pts);
    }
  }
  // build: strands as thin tubes; barbs (tiny bars) only near the focus of the shot
  const geos = [];
  const rad = o.radius ?? 0.011;
  const focus = o.focus || [0, 0], barbR = o.barbRange ?? 32;
  const v = new THREE.Vector3();
  const barbG = cached("fk:barb", () => new THREE.BoxGeometry(0.07, 0.008, 0.008));
  for (const pts of strands) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const L = curve.getLength();
    const mid = pts[Math.floor(pts.length / 2)];
    const dist = Math.hypot(mid[0] - focus[0], mid[2] - focus[1]);
    geos.push(new THREE.TubeGeometry(curve, Math.max(2, Math.round(L / (dist < barbR ? 0.3 : 0.6))), rad, 3, false));
    if (dist > barbR) continue;
    const nb = Math.floor(L / 0.34);
    for (let i = 1; i < nb; i++) {
      curve.getPointAt(i / nb, v);
      const b = barbG.clone();
      b.rotateY(r() * Math.PI); b.rotateZ((r() - 0.5) * 1.2);
      b.translate(v.x, v.y, v.z);
      geos.push(b);
    }
  }
  const group = new THREE.Group();
  if (geos.length) {
    const wm = new THREE.Mesh(mergeGeos(geos), FM.wire());
    wm.castShadow = true; wm.receiveShadow = false;
    group.add(wm);
  }
  const pm = M("fr-picket", { color: 0x3e3a34, roughness: 0.6, metalness: 0.45, lineW: 0.7 });
  const t1 = instances(picketGeo(true), pm, tall), t2 = instances(picketGeo(false), pm, short);
  if (t1) group.add(t1);
  if (t2) group.add(t2);
  return group;
}

// A line of sandbags along a polyline (enemy parapet at distance, redoubts). lod1 bags.
export function bagLine(path, o = {}) {
  const r = rng(o.seed ?? 51);
  const hf = o.heightAt || (() => 0);
  const items = [];
  const cols = o.colors || [0x8a7a58, 0x7a6c50, 0x9a8a68];
  for (let s = 0; s < path.length - 1; s++) {
    const [ax, az] = path[s], [bx, bz] = path[s + 1];
    const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
    for (let c = 0; c < (o.courses ?? 2); c++) for (let d = (c % 2) * 0.25; d < len; d += 0.5) {
      if (r() < (o.gaps ?? 0.05)) continue;
      const x = ax + ((bx - ax) * d) / len, z = az + ((bz - az) * d) / len;
      items.push({ p: [x, hf(x, z) + 0.06 + c * 0.13 + (o.lift ?? 0), z], r: [yaw + (r() - 0.5) * 0.3, (r() - 0.5) * 0.12, (r() - 0.5) * 0.12], s: 1, c: cols[Math.floor(r() * cols.length)] });
    }
  }
  return instances(sandbagGeo(1, 0), FM.bag(), items);
}
