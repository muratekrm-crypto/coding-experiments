// Gull flocks along the shoreline (one InstancedMesh, wing flaps in the vertex shader).
// Each flock wheels around a slowly drifting centre over the water; birds glide most of the time
// and flap in bursts, and never dip below terrain + GULL_CLEARANCE (a small height grid per flock,
// sampled once at init, is looked up inline — no terrain calls per frame). Deterministic (seed +
// clock). Gulls roost at night. Zero allocations per frame.
import * as THREE from 'three';
import { latLonToLocal } from '../core/geo.js';
import { mulberry32 } from './rng.js';
import { writePoseP } from './aircraftView.js';
import { markRange } from './attrs.js';

/** Minimum height of a gull above the terrain / sea (m). */
export const GULL_CLEARANCE = 10;
const GRID = 24; // height-grid cells per side per flock

/** Flock sites (centres over the water, off the shore they patrol): lat, lon, birds, base altitude (m), radius (m). */
export const FLOCKS = Object.freeze([
  [37.7745, -122.5182, 14, 24, 170], // off Ocean Beach / Cliff House
  [37.8085, -122.4600, 12, 18, 170], // off Crissy Field
  [37.8115, -122.4105, 16, 25, 150], // Pier 39 / Fisherman's Wharf
  [37.8300, -122.4250, 12, 40, 190], // around Alcatraz
  [37.8545, -122.4740, 10, 20, 140], // off the Sausalito waterfront
  [37.8180, -122.3650, 10, 20, 160], // off Treasure Island
  [37.6380, -122.3740, 10, 16, 190], // San Bruno shoreline north of SFO
  [37.5900, -122.3200, 10, 18, 170], // off Coyote Point
]);

/** Furthest a gull of flock radius r strays from the flock's nominal centre (drift + orbit). */
const reachOf = (r) => r * 0.8 + r * 1.15 * 1.25 + 4;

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
  // per-flock terrain height grids (max(terrain, 0)), built once the terrain is there
  const grids = flocks.map(() => new Float32Array(GRID * GRID));
  let gridsReady = false;
  function buildGrids() {
    const t = ctx.world?.terrain;
    if (!t?.getHeight) return false;
    for (let fi = 0; fi < flocks.length; fi++) {
      const f = flocks[fi];
      const half = reachOf(f.r);
      f.gx = f.x - half;
      f.gz = f.z - half;
      f.gs = (2 * half) / (GRID - 1);
      const g = grids[fi];
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          // max of a few samples per cell so narrow cliffs are not missed between grid points
          let h = 0;
          for (let k = 0; k < 4; k++) {
            const hx = f.gx + (i + ((k & 1) - 0.5) * 0.5) * f.gs;
            const hz = f.gz + (j + ((k >> 1) - 0.5) * 0.5) * f.gs;
            const v = t.getHeight(hx, hz);
            if (v > h) h = v;
          }
          g[j * GRID + i] = h;
        }
      }
    }
    return true;
  }
  gridsReady = buildGrids();
  const geo = buildGullGeometry();
  const flap = new Float32Array(N * 2);
  birds.forEach((b, i) => {
    flap[i * 2] = b.ph;
    flap[i * 2 + 1] = 3.2 + rnd() * 1.2; // flaps per second
  });
  geo.setAttribute('iFlap', new THREE.InstancedBufferAttribute(flap, 2));
  // clock as INTEGER milliseconds: a small integer is stored unboxed, a new double would allocate a
  // heap number every frame (uniform `value` fields are tagged)
  const uniforms = { uTimeMs: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTimeMs = uniforms.uTimeMs;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTimeMs;\nattribute float aWing;\nattribute vec2 iFlap;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float t = uTimeMs * 0.001 + iFlap.x;
  // glide most of the time, flap in bursts
  float burst = smoothstep(0.2, 0.6, sin(t * 0.35) * 0.5 + 0.5);
  float a = (sin(t * iFlap.y * 6.2832) * 0.65 * burst + 0.12) * aWing;
  float s = sign(transformed.x);
  transformed.y += abs(transformed.x) * sin(a) * 1.2;
  transformed.x -= s * abs(transformed.x) * (1.0 - cos(a)) * 0.6;
}`,
      );
  };
  mat.customProgramCacheKey = () => 'ambient-gulls-v2';
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // handles taken once: the per-frame code does not read three.js objects (see index.js)
  const instAttr = mesh.instanceMatrix;
  const instArray = instAttr.array;
  const uTimeMs = uniforms.uTimeMs;
  mesh.frustumCulled = false;
  mesh.name = 'ambient-gulls';
  const group = new THREE.Group();
  group.name = 'ambient-birds';
  group.add(mesh);
  const scale = 1.25; // ~1.3–1.6 m wingspan herring gulls
  const P = { ambGull: 1, t: 0.5, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, s: scale }; // brand: private hidden class
  const R = new Float32Array(9);

  /** Gull i's pose at clock T (x, y, z, hdg, pitch, roll): a pure function of (seed, T). */
  function place(i, T, out = {}) {
    out.t = T;
    return placeAt(i, out);
  }

  /** Allocation-free form of place(): reads the clock from out.t. */
  function placeAt(i, out) {
    const T = out.t;
    const b = birds[i];
    const f = b.flock;
    // drifting flock centre
    const cx = f.x + Math.sin(T * 0.013 + f.ph) * f.r * 0.8;
    const cz = f.z + Math.cos(T * 0.017 + f.ph * 1.3) * f.r * 0.8;
    const a = b.a0 + b.w * T;
    const rr = b.rr * (1 + 0.25 * Math.sin(T * 0.05 + b.ph));
    const x = cx + Math.cos(a) * rr;
    const z = cz + Math.sin(a) * rr;
    let y = f.alt + b.dy + 6 * Math.sin(T * 0.21 + b.ph);
    if (gridsReady) {
      // bilinear terrain height from the flock's grid (inline: no float-argument calls)
      const g = grids[b.fi];
      let u = (x - f.gx) / f.gs;
      let v = (z - f.gz) / f.gs;
      u = u < 0 ? 0 : u > GRID - 1.001 ? GRID - 1.001 : u;
      v = v < 0 ? 0 : v > GRID - 1.001 ? GRID - 1.001 : v;
      const i0 = Math.floor(u);
      const j0 = Math.floor(v);
      const fu = u - i0;
      const fv = v - j0;
      const k = j0 * GRID + i0;
      const h0 = g[k] + (g[k + 1] - g[k]) * fu;
      const h1 = g[k + GRID] + (g[k + GRID + 1] - g[k + GRID]) * fu;
      const ground = h0 + (h1 - h0) * fv;
      if (y < ground + GULL_CLEARANCE) y = ground + GULL_CLEARANCE;
    }
    // velocity direction (tangent) → heading; bank into the circle
    const sw = b.w < 0 ? -1 : 1;
    const tx = -Math.sin(a) * sw;
    const tz = Math.cos(a) * sw;
    out.x = x;
    out.y = y;
    out.z = z;
    out.hdg = (Math.atan2(tx, -tz) * 180) / Math.PI;
    out.pitch = 2 * Math.sin(T * 0.4 + b.ph);
    out.roll = 22 * sw;
    return out;
  }

  return {
    group,
    count: N,
    flocks,
    place,
    get gridsReady() {
      return gridsReady;
    },
    /** @param {{T:number, night:number}} f shared frame state */
    update(f) {
      const vis = f.night < 0.55;
      mesh.visible = vis;
      if (!vis) return;
      if (!gridsReady) gridsReady = buildGrids(); // late terrain (one-time)
      const T = f.T;
      uTimeMs.value = (T * 1000) | 0;
      const e = instArray;
      P.t = T;
      for (let i = 0; i < N; i++) {
        placeAt(i, P);
        writePoseP(e, i * 16, P, R);
      }
      markRange(instAttr, N * 16);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
