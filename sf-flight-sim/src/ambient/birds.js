// Gull flocks along the shoreline (one InstancedMesh, wing flaps in the vertex shader).
// Each flock wheels around a slowly drifting centre; birds glide most of the time and flap in
// bursts. Deterministic (seed + clock). Gulls roost at night.
import * as THREE from 'three';
import { latLonToLocal } from '../core/geo.js';
import { mulberry32 } from './rng.js';
import { writePose } from './aircraftView.js';

/** Flock sites: lat, lon, birds, base altitude (m), radius (m). */
export const FLOCKS = Object.freeze([
  [37.7790, -122.5130, 14, 22, 220], // Ocean Beach / Cliff House
  [37.8055, -122.4600, 12, 18, 180], // Crissy Field
  [37.8095, -122.4105, 16, 25, 160], // Pier 39 / Fisherman's Wharf
  [37.8275, -122.4235, 12, 45, 200], // Alcatraz
  [37.8560, -122.4790, 10, 20, 150], // Sausalito waterfront
  [37.8180, -122.3720, 10, 20, 170], // Treasure Island
  [37.6380, -122.3800, 10, 16, 200], // San Bruno shoreline north of SFO
  [37.5880, -122.3260, 10, 18, 180], // Coyote Point
]);

function buildGullGeometry() {
  // body along −Z (nose), wings along ±X; wing vertices carry aWing = |x| / span for the flap
  const pos = [];
  const wing = [];
  const col = [];
  const W = [0.95, 0.96, 0.97];
  const G = [0.62, 0.66, 0.7];
  const D = [0.18, 0.19, 0.2];
  const tri = (a, b, c, ca, cb, cc) => {
    for (const [p, k] of [[a, ca], [b, cb], [c, cc]]) {
      pos.push(p[0], p[1], p[2]);
      wing.push(Math.min(1, Math.abs(p[0]) / 0.8));
      col.push(k[0], k[1], k[2]);
    }
  };
  // body (two crossed diamonds)
  tri([0, 0, -0.32], [0.07, 0, 0.0], [0, 0, 0.3], W, W, W);
  tri([0, 0, -0.32], [-0.07, 0, 0.0], [0, 0, 0.3], W, W, W);
  tri([0, 0.05, -0.25], [0, -0.06, 0.0], [0, 0.03, 0.28], W, W, W);
  // wings: inner + outer panel, grey tops with dark tips
  for (const s of [1, -1]) {
    tri([0, 0, -0.08], [0.38 * s, 0.02, -0.12], [0.38 * s, 0.02, 0.08], G, G, G);
    tri([0, 0, -0.08], [0.38 * s, 0.02, 0.08], [0, 0, 0.1], G, G, G);
    tri([0.38 * s, 0.02, -0.12], [0.8 * s, -0.04, 0.02], [0.38 * s, 0.02, 0.08], G, D, G);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * @param {object} ctx
 * @param {{seed:number}} opt
 */
export function createBirds(ctx, { seed = 1 } = {}) {
  const rnd = mulberry32(seed ^ 0x6a11);
  const birds = [];
  const flocks = FLOCKS.map(([lat, lon, n, alt, r], fi) => {
    const p = latLonToLocal(lat, lon);
    const f = { x: p.x, z: p.z, alt, r, dir: rnd() < 0.5 ? 1 : -1, ph: rnd() * 100 };
    for (let i = 0; i < n; i++) {
      birds.push({
        flock: f,
        a0: rnd() * Math.PI * 2,
        rr: r * (0.55 + 0.6 * rnd()),
        w: (0.75 + 0.5 * rnd()) * 0.09 * f.dir, // rad/s around the centre (~11 m/s)
        dy: (rnd() - 0.5) * 18,
        ph: rnd() * 50,
        fi,
      });
    }
    return f;
  });
  const N = birds.length;
  const geo = buildGullGeometry();
  const flap = new Float32Array(N * 2);
  birds.forEach((b, i) => {
    flap[i * 2] = b.ph;
    flap[i * 2 + 1] = 3.2 + rnd() * 1.2; // flaps per second
  });
  geo.setAttribute('iFlap', new THREE.InstancedBufferAttribute(flap, 2));
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aWing;\nattribute vec2 iFlap;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float t = uTime + iFlap.x;
  // glide most of the time, flap in bursts
  float burst = smoothstep(0.2, 0.6, sin(t * 0.35) * 0.5 + 0.5);
  float a = (sin(t * iFlap.y * 6.2832) * 0.65 * burst + 0.12) * aWing;
  float s = sign(transformed.x);
  transformed.y += abs(transformed.x) * sin(a) * 1.2;
  transformed.x -= s * abs(transformed.x) * (1.0 - cos(a)) * 0.6;
}`,
      );
  };
  mat.customProgramCacheKey = () => 'ambient-gulls-v1';
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.name = 'ambient-gulls';
  const group = new THREE.Group();
  group.name = 'ambient-birds';
  group.add(mesh);
  const scale = 1.25; // ~1.3–1.6 m wingspan herring gulls

  return {
    group,
    count: N,
    flocks,
    /** @param {number} T ambient clock @param {number} dt @param {number} night */
    update(T, dt, night = 0) {
      const vis = night < 0.55;
      mesh.visible = vis;
      if (!vis) return;
      uniforms.uTime.value = T;
      const e = mesh.instanceMatrix.array;
      for (let i = 0; i < N; i++) {
        const b = birds[i];
        const f = b.flock;
        // drifting flock centre
        const cx = f.x + Math.sin(T * 0.013 + f.ph) * f.r * 0.8;
        const cz = f.z + Math.cos(T * 0.017 + f.ph * 1.3) * f.r * 0.8;
        const a = b.a0 + b.w * T;
        const rr = b.rr * (1 + 0.25 * Math.sin(T * 0.05 + b.ph));
        const x = cx + Math.cos(a) * rr;
        const z = cz + Math.sin(a) * rr;
        const y = f.alt + b.dy + 6 * Math.sin(T * 0.21 + b.ph);
        // velocity direction (tangent) → heading; bank into the circle
        const tx = -Math.sin(a) * Math.sign(b.w);
        const tz = Math.cos(a) * Math.sign(b.w);
        const hdg = (Math.atan2(tx, -tz) * 180) / Math.PI;
        const bank = 22 * Math.sign(b.w);
        writePose(e, i * 16, x, y, z, hdg, 2 * Math.sin(T * 0.4 + b.ph), bank, scale, null);
      }
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, N * 16);
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
