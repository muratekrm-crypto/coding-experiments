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
export function sea(o = {}) {
  const size = o.size ?? 2400;
  const g = new THREE.PlaneGeometry(size, size, 220, 220);
  g.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color(o.deep ?? 0x0a1420) }, uShallow: { value: new THREE.Color(o.shallow ?? 0x2a3a48) },
    uSky: { value: new THREE.Color(o.sky ?? 0x6a7a8a) }, uSun: { value: new THREE.Vector3(...(o.sunDir || [0.3, 0.25, -1])).normalize() },
    uSunCol: { value: new THREE.Color(o.sunColor ?? 0xffe0b0) }, uAmp: { value: o.amp ?? 0.6 }, uChop: { value: o.chop ?? 1 },
    uFogColor: { value: new THREE.Color(o.fogColor ?? 0x20262c) }, uFogDensity: { value: o.fogDensity ?? 0.0015 }, uFoam: { value: o.foam ?? 0.6 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime, uAmp, uChop;
      varying vec3 vW; varying vec3 vN; varying float vCrest;
      vec3 gerstner(vec2 p, vec2 dir, float wl, float steep, float speed, inout vec3 tb, inout vec3 bn) {
        float k = 6.2831 / wl; float c = sqrt(9.8 / k) * speed; vec2 d = normalize(dir);
        float f = k * (dot(d, p) - c * uTime); float a = steep / k;
        tb += vec3(-d.x * d.x * steep * sin(f), d.x * steep * cos(f), -d.x * d.y * steep * sin(f));
        bn += vec3(-d.x * d.y * steep * sin(f), d.y * steep * cos(f), -d.y * d.y * steep * sin(f));
        return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
      }
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 tb = vec3(1, 0, 0), bn = vec3(0, 0, 1);
        vec3 o = vec3(0.0);
        o += gerstner(p.xz, vec2(1.0, 0.6), 60.0, 0.18 * uChop, 1.0, tb, bn);
        o += gerstner(p.xz, vec2(0.7, -0.4), 31.0, 0.16 * uChop, 1.0, tb, bn);
        o += gerstner(p.xz, vec2(-0.3, 1.0), 17.0, 0.14 * uChop, 1.0, tb, bn);
        o += gerstner(p.xz, vec2(0.9, 0.2), 9.0, 0.12 * uChop, 1.0, tb, bn);
        o *= uAmp;
        p += o;
        vCrest = o.y;
        vN = normalize(cross(bn, tb));
        vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uDeep, uShallow, uSky, uSun, uSunCol, uFogColor; uniform float uTime, uFogDensity, uFoam, uAmp;
      varying vec3 vW; varying vec3 vN; varying float vCrest;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vN + vec3(n(vW.xz * 0.9 + uTime * 0.4) - 0.5, 0.0, n(vW.zx * 0.9 - uTime * 0.3) - 0.5) * 0.25);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 col = mix(uDeep, uShallow, clamp(vCrest / max(uAmp, 0.01) * 0.6 + 0.4, 0.0, 1.0) * 0.6);
        col = mix(col, uSky, fres * 0.75);
        // posterise into ink bands
        float l = dot(col, vec3(0.3, 0.6, 0.1));
        col *= mix(0.75, 1.15, step(0.5, fract(l * 6.0)) * 0.3 + 0.7);
        // sun / moon glitter: hard-edged strokes
        vec3 R = reflect(-V, N);
        float sp = pow(max(dot(R, uSun), 0.0), 160.0);
        float streak = smoothstep(0.25, 0.4, sp + n(vW.xz * vec2(0.35, 2.5) + uTime) * 0.2 - 0.1);
        col += uSunCol * streak * 1.4;
        // crest foam lines
        float foam = smoothstep(0.62, 0.9, vCrest / max(uAmp, 0.01)) * smoothstep(0.55, 0.8, n(vW.xz * 0.6 + uTime * 0.2));
        col = mix(col, vec3(0.78, 0.8, 0.78), foam * uFoam);
        // ink contour on wave slopes
        float ink = smoothstep(0.82, 0.9, 1.0 - abs(N.y)) * 0.6;
        col = mix(col, vec3(0.01), ink);
        float d = length(cameraPosition - vW);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const amp = o.amp ?? 0.6, chop = o.chop ?? 1;
  // CPU copy of the wave height (for floating ships)
  function waveAt(x, z, t) {
    let y = 0;
    const W = [[1.0, 0.6, 60, 0.18], [0.7, -0.4, 31, 0.16], [-0.3, 1.0, 17, 0.14], [0.9, 0.2, 9, 0.12]];
    for (const [dx, dz, wl, st] of W) {
      const l = Math.hypot(dx, dz), k = (2 * Math.PI) / wl, c = Math.sqrt(9.8 / k);
      const f = k * ((dx / l) * x + (dz / l) * z - c * t);
      y += ((st * chop) / k) * Math.sin(f);
    }
    return y * amp;
  }
  return {
    mesh, uniforms, waveAt,
    update(t) { uniforms.uTime.value = t; },
  };
}
