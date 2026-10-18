// Karl the Fog runtime: samples the real terrain onto the fog grid (time-sliced, as soon as
// ctx.world.terrain appears), computes the fog field per settings.fog level in a Web Worker,
// cross-fades old -> new field on the GPU (RG = field A, BA = field B, `blend`), and answers the
// CPU queries marineDensityAt / visibilityAt with exactly the GPU's profile (same billow noise).
// Also bakes the coarse seabed texture (height + "open ocean") for the water.
import * as THREE from 'three';
import { FOG_GRID, computeFogField, sampleField, buildSeabedData, packField, toHalf } from './fogField.js';
import { TOP_RAMP, BILLOW_TILE } from './fogShader.js';
import { sampleTile, createBillowTile } from './noise.js';
import { ATMOSPHERE } from './atmosphere.js';

const BLEND_SECONDS = 3;
/** The very first field fades in (it appears a moment after start-up, while the menu shows). */
const FIRST_FADE_SECONDS = 1.5;
/** Main-thread budget (ms per frame) for sampling the terrain onto the fog grid. */
const ROW_BUDGET_MS = 4;
const RAYLEIGH_LUM =
  0.2126 * ATMOSPHERE.rayleighScattering[0] + 0.7152 * ATMOSPHERE.rayleighScattering[1] + 0.0722 * ATMOSPHERE.rayleighScattering[2];

/** Billow amplitude (m) of the fog top. */
export const BILLOW = 34;

/**
 * @param {object} ctx engine context
 * @param {object} struct the shared envFog struct (fogShader.createFogStruct)
 * @param {{sync?:boolean}} [opts] sync: no worker, no time slicing (deterministic test mode)
 */
export function createFog(ctx, struct, { sync = false } = {}) {
  // billow tile: R height, GB gradient, A fine detail (shared by GPU + CPU)
  const billowTile = createBillowTile(256);
  const billowTex = new THREE.DataTexture(billowTile.data, billowTile.size, billowTile.size, THREE.RGBAFormat);
  billowTex.wrapS = billowTex.wrapT = THREE.RepeatWrapping;
  billowTex.magFilter = THREE.LinearFilter;
  billowTex.minFilter = THREE.LinearMipmapLinearFilter;
  billowTex.generateMipmaps = true;
  billowTex.colorSpace = THREE.NoColorSpace;
  billowTex.name = 'env-fog-billows';
  billowTex.needsUpdate = true;
  struct.noise = billowTex;
  struct.billowGrad = billowTile.gradScale;
  const { n, minX, minZ, size } = FOG_GRID;
  const cell = size / n;
  const N = n * n;
  const texData = new Uint16Array(N * 4);
  const texture = new THREE.DataTexture(texData, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.name = 'env-fog-field';
  // empty field: top -100, density 0
  const h100 = toHalf(-100);
  for (let k = 0; k < N; k++) {
    texData[4 * k] = h100;
    texData[4 * k + 2] = h100;
  }
  texture.needsUpdate = true;
  struct.field = texture;
  struct.rect.set(minX, minZ, 1 / size, 1 / size);
  struct.billow = BILLOW;

  const grid = { n, minX, minZ, cell, height: new Float32Array(N), water: new Uint8Array(N) };
  let row = 0;
  let gridReady = false;
  let worker = null;
  let workerFailed = false;
  let reqId = 0;
  let wantLevel = clampLevel(ctx.settings.fog);
  let pendingLevel = null;
  const cache = new Map();
  const empty = { top: new Float32Array(N).fill(-100), density: new Float32Array(N), packed: null, maxTop: 0, box: null, sigma: 0.02 };
  let A = empty;
  let B = empty;
  let blend = 1;
  let blendSpeed = 1 / BLEND_SECONDS;
  let topScale = 1;
  const drift = new THREE.Vector2();
  /** Listeners for the seabed texture (water). */
  let onSeabed = null;

  function clampLevel(v) {
    return Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 100) / 100;
  }

  // ---------------------------------------------------------------- terrain sampling (time-sliced)
  function sampleRows(terrain) {
    const t0 = performance.now();
    const q = cell * 0.25;
    // time-sliced (~0.1–0.3 s of frames on a normal machine): one long first-frame stall would
    // hitch the start menu; the fog fades in once its field is ready
    const budget = sync ? Infinity : ROW_BUDGET_MS;
    while (row < n && performance.now() - t0 < budget) {
      const z = minZ + (row + 0.5) * cell;
      for (let i = 0; i < n; i++) {
        const x = minX + (i + 0.5) * cell;
        const hc = terrain.getHeight(x, z);
        let h = hc;
        if (hc > -5) {
          h = Math.max(h, terrain.getHeight(x - q, z - q), terrain.getHeight(x + q, z - q), terrain.getHeight(x - q, z + q), terrain.getHeight(x + q, z + q));
        }
        const k = row * n + i;
        grid.height[k] = h;
        const wet = terrain.isWater ? terrain.isWater(x, z) : hc < 0;
        grid.water[k] = wet && hc < 1 ? 1 : 0;
      }
      row++;
    }
    if (row >= n) {
      gridReady = true;
      startWorker();
    }
  }

  function startWorker() {
    if (sync || typeof Worker === 'undefined') workerFailed = true; // (test mode / no workers: main thread)
    else try {
      worker = new Worker(new URL('./fogWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => (e.data?.type === 'seabed' ? makeSeabed(e.data.data) : onField(e.data));
      worker.onerror = (e) => {
        console.warn('[env] fog worker failed, computing on the main thread', e.message ?? e);
        workerFailed = true;
        worker?.terminate();
        worker = null;
        seabedOnMainThread();
        if (pendingLevel !== null) {
          const l = pendingLevel;
          pendingLevel = null;
          request(l);
        }
      };
      worker.postMessage({ type: 'grid', grid: { n, minX, minZ, cell, height: grid.height, water: grid.water } });
    } catch (err) {
      console.warn('[env] no fog worker, computing on the main thread', err);
      workerFailed = true;
      worker = null;
    }
    // the open-ocean mask + seabed texture data (~70 ms) come from the worker too
    if (!worker) seabedOnMainThread();
    request(wantLevel);
  }

  function request(level) {
    if (!gridReady) return;
    const key = clampLevel(level);
    if (cache.has(key)) {
      apply(cache.get(key), key);
      return;
    }
    pendingLevel = key;
    const id = ++reqId;
    if (worker && !workerFailed) {
      worker.postMessage({ type: 'field', id, level: key });
    } else if (sync) {
      // deterministic test mode (?manual=1): compute right now
      const f = computeFogField(grid, key);
      onField({ type: 'field', id, level: key, top: f.top, density: f.density, packed: packField(f.top, f.density), maxTop: f.maxTop, box: f.box, sigma: f.sigma });
    } else {
      // main-thread fallback, off the current frame
      setTimeout(() => {
        if (id !== reqId) return;
        const f = computeFogField(grid, key);
        onField({ type: 'field', id, level: key, top: f.top, density: f.density, packed: packField(f.top, f.density), maxTop: f.maxTop, box: f.box, sigma: f.sigma });
      }, 0);
    }
  }

  function onField(msg) {
    if (msg.type !== 'field') return;
    const f = {
      top: msg.top,
      density: msg.density,
      packed: msg.packed ?? packField(msg.top, msg.density),
      maxTop: msg.maxTop,
      box: msg.maxTop > 0 ? msg.box : null,
      sigma: msg.sigma,
    };
    cache.set(msg.level, f);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    if (msg.id === reqId) pendingLevel = null;
    if (msg.level === wantLevel) apply(f, msg.level);
  }

  // GPU texture layout: RG = one field, BA = the other ("slots" 0 and 1). The field shown is
  // mix(A, B, blend); B lives in slot `slotB`, so a new field only rewrites the OTHER slot (strided
  // copy of the worker's ready-made half floats) and the shader blend is flipped when B is in RG.
  let slotB = 1;
  let firstApply = true;
  let immediateNext = false;
  let frozen = null; // reusable buffers for a field frozen mid-blend
  /** Writes interleaved half (top, density) pairs into slot s of the texture. */
  function writeSlot(s, packed) {
    const o = 2 * s;
    for (let k = 0; k < N; k++) {
      texData[4 * k + o] = packed[2 * k];
      texData[4 * k + o + 1] = packed[2 * k + 1];
    }
  }
  function apply(f, level) {
    if (f === B && blend >= 1) return;
    if (blend < 1) {
      // a new level arrived mid-blend (rare): freeze what is on screen as A (same slots)
      frozen ??= { top: new Float32Array(N), density: new Float32Array(N), packed: new Uint16Array(2 * N) };
      const ft = frozen.top;
      const fd = frozen.density;
      for (let k = 0; k < N; k++) {
        ft[k] = A.top[k] + (B.top[k] - A.top[k]) * blend;
        fd[k] = A.density[k] + (B.density[k] - A.density[k]) * blend;
      }
      packField(ft, fd, frozen.packed);
      A = { top: ft, density: fd, packed: frozen.packed, maxTop: Math.max(A.maxTop, B.maxTop), box: unionBox(A.box, B.box), sigma: A.sigma + (B.sigma - A.sigma) * blend };
      // (next time A may be these same buffers: the lerp above is in place, element by element)
      writeSlot(1 - slotB, A.packed);
    } else {
      // B becomes A where it already is; the new field goes into the other slot
      A = B;
      slotB = 1 - slotB;
    }
    B = f;
    writeSlot(slotB, f.packed);
    texture.needsUpdate = true;
    // the first field fades in (it arrives a moment after start-up); later levels cross-fade unless
    // immediate; the deterministic test mode never animates
    const instant = sync || (immediateNext && !firstApply);
    blend = instant ? 1 : 0;
    blendSpeed = firstApply ? 1 / FIRST_FADE_SECONDS : 1 / BLEND_SECONDS;
    firstApply = false;
    immediateNext = false;
    updateStruct();
    ctx.bus?.emit('env:fog', { level, ready: true });
  }

  function unionBox(a, b) {
    if (!a) return b;
    if (!b) return a;
    return { minX: Math.min(a.minX, b.minX), minZ: Math.min(a.minZ, b.minZ), maxX: Math.max(a.maxX, b.maxX), maxZ: Math.max(a.maxZ, b.maxZ) };
  }

  const _box = { minX: 0, minZ: 0, maxX: 0, maxZ: 0 };
  function updateStruct() {
    // (allocation-free: runs every frame)
    let maxTop = B.maxTop;
    let box = B.box;
    if (blend < 1) {
      maxTop = Math.max(maxTop, A.maxTop);
      if (A.box && box) {
        _box.minX = Math.min(A.box.minX, box.minX);
        _box.minZ = Math.min(A.box.minZ, box.minZ);
        _box.maxX = Math.max(A.box.maxX, box.maxX);
        _box.maxZ = Math.max(A.box.maxZ, box.maxZ);
        box = _box;
      } else box = box ?? A.box;
    }
    // the shader shows mix(RG, BA, struct.blend): flip when B sits in RG
    struct.blend = slotB === 1 ? blend : 1 - blend;
    struct.sigma = A.sigma + (B.sigma - A.sigma) * blend;
    struct.topScale = topScale;
    if (maxTop > 0 && box) {
      struct.maxTop = maxTop * topScale + BILLOW * 0.5 + TOP_RAMP + 2;
      struct.box.set(box.minX, box.minZ, box.maxX, box.maxZ);
    } else {
      struct.maxTop = 0;
    }
  }

  // ---------------------------------------------------------------- seabed (water)
  let seabedDone = false;
  /** Coarse seabed texture for the water (data from buildSeabedData: worker or main thread). */
  function makeSeabed(data) {
    if (seabedDone) return;
    seabedDone = true;
    const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.name = 'env-seabed-coarse';
    tex.needsUpdate = true;
    onSeabed?.(tex, { minX, minZ, maxX: minX + size, maxZ: minZ + size });
  }
  function seabedOnMainThread() {
    if (seabedDone) return;
    if (sync) makeSeabed(buildSeabedData(grid));
    else setTimeout(() => makeSeabed(buildSeabedData(grid)), 0);
  }

  // ---------------------------------------------------------------- CPU queries
  const sA = { top: 0, density: 0 };
  const sB = { top: 0, density: 0 };
  /** Billow offset (-0.65..0.65, x amplitude x density = metres) — same formula as envFieldAt. */
  function billowAt(x, z) {
    const u = (x + drift.x) / BILLOW_TILE;
    const v = (z + drift.y) / BILLOW_TILE;
    return sampleTile(billowTile, u, v, 0) - 0.5 + 0.3 * (sampleTile(billowTile, u, v, 3) - 0.5);
  }
  /** Marine-layer density 0..1 at a world point (same profile + billows as the GPU). */
  function marineDensityAt(x, y, z) {
    if (struct.maxTop <= 0) return 0;
    sampleField(A, grid, x, z, sA);
    let top = sA.top;
    let dens = sA.density;
    if (blend < 1) {
      sampleField(B, grid, x, z, sB);
      top += (sB.top - top) * blend;
      dens += (sB.density - dens) * blend;
    } else {
      sampleField(B, grid, x, z, sB);
      top = sB.top;
      dens = sB.density;
    }
    if (dens <= 0.002) return 0;
    top = top * topScale + billowAt(x, z) * BILLOW * dens;
    const r = Math.min(1, Math.max(0, (top - y + TOP_RAMP) / (2 * TOP_RAMP)));
    return dens * r;
  }
  /** Meteorological visibility (m) at a world point: marine layer + altitude haze (+ cloud if given). */
  function visibilityAt(x, y, z, cloudSigma = 0) {
    const hy = Math.max(y, 0);
    const haze = RAYLEIGH_LUM * struct.hazeRayleigh * Math.exp(-hy / ATMOSPHERE.rayleighScaleHeight) + struct.hazeMie * Math.exp(-hy / ATMOSPHERE.mieScaleHeight);
    const beta = struct.sigma * marineDensityAt(x, y, z) + haze + cloudSigma;
    return Math.min(80000, 3.912 / Math.max(beta, 1e-9));
  }

  return {
    texture,
    grid,
    marineDensityAt,
    visibilityAt,
    get ready() {
      return gridReady && blend >= 1 && pendingLevel === null && B !== empty;
    },
    get level() {
      return wantLevel;
    },
    set onSeabed(fn) {
      onSeabed = fn;
    },
    /** Request a fog level (0..1); cross-fades over ~3 s unless immediate. */
    setLevel(level, { immediate = false } = {}) {
      wantLevel = clampLevel(level);
      immediateNext = immediateNext || immediate;
      request(wantLevel);
    },
    setTopScale(s) {
      topScale = s;
    },
    /**
     * @param {number} dt sim time step (0 while paused): billow drift
     * @param {THREE.Vector3} windVel wind (m/s, world)
     * @param {number} [rdt] real frame time: the level cross-fade (runs in the paused menus too)
     */
    update(dt, windVel, rdt = dt) {
      const terrain = ctx.world?.terrain;
      if (!gridReady && terrain?.getHeight) sampleRows(terrain);
      if (blend < 1) blend = Math.min(1, blend + rdt * blendSpeed);
      // billows drift downwind (slower than the wind itself)
      drift.x -= windVel.x * dt * 0.6;
      drift.y -= windVel.z * dt * 0.6;
      struct.drift.copy(drift);
      updateStruct();
    },
    dispose() {
      worker?.terminate();
      texture.dispose();
      billowTex.dispose();
    },
  };
}
