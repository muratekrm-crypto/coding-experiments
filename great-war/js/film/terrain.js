// Terrain heightfields and a stylised animated sea.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { fbm2, noise2, clamp, lerp, smoothstep, rng } from "./util.js";

// Height functions ---------------------------------------------------------
export function heightFn(kind = "rolling", o = {}) {
  const amp = o.amp ?? 1, sc = o.scale ?? 1;
  const craters = o.craters || [];
  const flatten = o.flatten || []; // [{x,z,r,y}] pads for sets/props
  const trenches = o.trenches || []; // [{pts:[[x,z]...], w, d}]
  const base = {
    flat: () => 0,
    rolling: (x, z) => fbm2(x * 0.02 * sc, z * 0.02 * sc, 4) * 6 * amp + fbm2(x * 0.12, z * 0.12, 3) * 0.35 * amp,
    fields: (x, z) => fbm2(x * 0.012 * sc, z * 0.012 * sc, 3) * 4 * amp + fbm2(x * 0.2, z * 0.2, 2) * 0.12,
    dunes: (x, z) => { const r = 1 - Math.abs(noise2(x * 0.03 * sc + fbm2(x * 0.01, z * 0.01) * 2, z * 0.012 * sc)); return r * r * 7 * amp + fbm2(x * 0.05, z * 0.05, 3) * 1.2 * amp; },
    mountains: (x, z) => { const r = 1 - Math.abs(fbm2(x * 0.006 * sc, z * 0.006 * sc, 5)); return Math.pow(r, 2.2) * 90 * amp + fbm2(x * 0.05, z * 0.05, 3) * 3 * amp; },
    moor: (x, z) => fbm2(x * 0.03 * sc, z * 0.03 * sc, 5) * 2.2 * amp + fbm2(x * 0.3, z * 0.3, 2) * 0.25 * amp,
    cliffs: (x, z) => {
      // sea toward +z; a beach, then steep scrubby cliffs rising inland (Gallipoli-like)
      const shore = (o.shoreZ ?? 0) + fbm2(x * 0.03, 3.1) * 6;
      const d = shore - z;
      const beach = smoothstep(-2, 12, d) * 1.2;
      const cliff = smoothstep(10, 30, d) * (38 + fbm2(x * 0.02, 7.3, 4) * 26) * amp;
      const gully = Math.exp(-Math.pow((x - (o.gullyX ?? 0)) / 14, 2)) * smoothstep(12, 40, d) * 18;
      return beach + cliff - gully + fbm2(x * 0.15, z * 0.15, 3) * 0.8 * smoothstep(8, 20, d) + (d < 0 ? d * 0.08 : 0);
    },
  }[kind] || (() => 0);
  return (x, z) => {
    let y = base(x, z);
    for (const c of craters) {
      const d = Math.hypot(x - c.x, z - c.z) / c.r;
      if (d < 1.35) y += d < 1 ? -c.d * (1 - d * d) : c.d * 0.35 * Math.sin(((d - 1) / 0.35) * Math.PI);
    }
    for (const t of trenches) {
      let best = 1e9;
      for (let i = 0; i < t.pts.length - 1; i++) {
        const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1];
        const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
        const h = clamp(((x - ax) * vx + (z - az) * vz) / L2);
        best = Math.min(best, Math.hypot(x - ax - vx * h, z - az - vz * h));
      }
      const w = t.w ?? 1.1;
      if (best < w + 0.9) y = lerp(y, (t.base ?? 0) - (t.d ?? 2.1), 1 - smoothstep(w * 0.55, w * 0.62, best)) + (best > w * 0.6 && best < w + 0.9 ? (t.parapet ?? 0.5) * Math.sin(((best - w * 0.6) / (w * 0.4 + 0.9)) * Math.PI) : 0);
    }
    for (const f of flatten) {
      const d = Math.hypot(x - f.x, z - f.z);
      y = lerp(y, f.y ?? 0, 1 - smoothstep(f.r * 0.7, f.r, d));
    }
    return y;
  };
}

// Grid mesh over a height function. Returns { mesh, heightAt(x,z) }.
export function terrain(o = {}) {
  const size = o.size ?? 200, seg = o.seg ?? 200;
  const h = o.height || heightFn(o.kind, o);
  const g = new THREE.PlaneGeometry(size, o.depth ?? size, seg, Math.round(seg * ((o.depth ?? size) / size)));
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const cx = o.center?.[0] ?? 0, cz = o.center?.[1] ?? 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    pos.setXYZ(i, x, h(x, z), z);
  }
  g.computeVertexNormals();
  const mat = o.material || inkMaterial({ color: o.color ?? 0x6a5a44, roughness: 0.95, pattern: o.pattern ?? "plaster", patScale: o.patScale ?? 0.6, hatch: o.hatch ?? 0.8, paint: 0.25 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = !!o.castShadow;
  return { mesh, heightAt: h };
}

// Stylised sea ----------------------------------------------------------------
export { sea } from "./water.js";