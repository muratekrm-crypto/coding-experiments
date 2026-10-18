// Pure-JS parts of the env system: noise tiles, cloud puff generation, fog chunk plumbing.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { fbmTile, createEnvNoise, createBillowTile, createWaterNormals, sampleTile, hash2 } from './noise.js';
import { generatePuffs, createPuffBuilder, CLOUD_BASE, CLOUD_TOP, CLOUD_LOD, lodKeep } from './clouds.js';
import { createFogStruct, installFogChunks, FOG_LIB_GLSL } from './fogShader.js';

describe('noise tiles', () => {
  it('fBm tiles wrap seamlessly and fill 0..1', () => {
    const n = 64;
    const t = fbmTile(n, { base: 4, octaves: 4, seed: 3 });
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of t) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    expect(lo).toBeCloseTo(0, 6);
    expect(hi).toBeCloseTo(1, 6);
    // the jump across the seam is no larger than a typical neighbour step
    let seam = 0;
    let inner = 0;
    for (let j = 0; j < n; j++) {
      seam = Math.max(seam, Math.abs(t[j * n + n - 1] - t[j * n]));
      inner = Math.max(inner, Math.abs(t[j * n + 10] - t[j * n + 11]));
    }
    expect(seam).toBeLessThan(inner * 2 + 0.02);
  });

  it('is deterministic', () => {
    expect(createEnvNoise(32).data).toEqual(createEnvNoise(32).data);
  });

  it('billow tile: gradient channels match finite differences of the height channel', () => {
    const tile = createBillowTile(64);
    const h = (i, j) => tile.data[4 * (((j + 64) % 64) * 64 + ((i + 64) % 64))] / 255;
    let err = 0;
    for (let j = 0; j < 64; j += 5) {
      for (let i = 0; i < 64; i += 5) {
        const fd = ((h(i + 1, j) - h(i - 1, j)) * 64) / 2;
        const enc = ((tile.data[4 * (j * 64 + i) + 1] / 255 - 0.5) * 2) * tile.gradScale;
        err = Math.max(err, Math.abs(fd - enc) / tile.gradScale);
      }
    }
    expect(err).toBeLessThan(0.05);
  });

  it('sampleTile interpolates and wraps like the GPU (texel centres at +0.5)', () => {
    const tile = createBillowTile(16);
    const i = 3;
    const j = 7;
    const v = sampleTile(tile, (i + 0.5) / 16, (j + 0.5) / 16, 0);
    expect(v).toBeCloseTo(tile.data[4 * (j * 16 + i)] / 255, 6);
    expect(sampleTile(tile, 0.3, 0.6, 0)).toBeCloseTo(sampleTile(tile, 1.3, -0.4, 0), 6);
  });

  it('water normal map encodes slopes around 0.5 with a usable range', () => {
    const w = createWaterNormals(64);
    let mean = 0;
    for (let k = 0; k < 64 * 64; k++) mean += w.data[4 * k];
    mean /= 64 * 64 * 255;
    expect(mean).toBeGreaterThan(0.4);
    expect(mean).toBeLessThan(0.6);
  });
});

describe('cloud puffs', () => {
  it('are deterministic, inside the 1200–2500 m layer and scale with coverage', () => {
    const a = generatePuffs(-5000, -15000, 20000, 0.35);
    const b = generatePuffs(-5000, -15000, 20000, 0.35);
    expect(a.count).toBe(b.count);
    expect(Array.from(a.pos.subarray(0, a.count * 3))).toEqual(Array.from(b.pos.subarray(0, b.count * 3)));
    for (let i = 0; i < a.count; i++) {
      const y = a.pos[3 * i + 1];
      const r = a.data[4 * i];
      expect(y).toBeGreaterThan(CLOUD_BASE);
      expect(y + r * 0.6).toBeLessThan(CLOUD_TOP + 200);
      expect(a.data[4 * i + 3]).toBeLessThanOrEqual(0.35);
      // the cloud's shading centre is near the puff and its base below the puff centre
      expect(Math.hypot(a.cloud[4 * i] - a.pos[3 * i], a.cloud[4 * i + 2] - a.pos[3 * i + 2])).toBeLessThan(a.shape[2 * i] * 1.3 + 1);
      expect(a.cloud[4 * i + 3]).toBeLessThan(y);
      expect(a.shape[2 * i + 1]).toBeGreaterThanOrEqual(150);
    }
    const few = generatePuffs(0, 0, 20000, 0.1).count;
    const many = generatePuffs(0, 0, 20000, 0.8).count;
    expect(many).toBeGreaterThan(few * 3);
    expect(generatePuffs(0, 0, 20000, -1).count).toBe(0);
  });

  const byCloud = (r) => {
    const clouds = new Map();
    for (let i = 0; i < r.count; i++) {
      const key = `${r.cloud[4 * i]},${r.cloud[4 * i + 2]}`;
      if (!clouds.has(key)) clouds.set(key, []);
      clouds.get(key).push(i);
    }
    return clouds;
  };

  it('cumulus are flat-based masses, not balls: wider than tall, a continuous body over the base', () => {
    const AX = -5000;
    const AZ = -15000;
    const r = generatePuffs(AX, AZ, 28000, 0.6);
    const clouds = byCloud(r);
    expect(clouds.size).toBeGreaterThan(100);
    let near = 0;
    for (const idx of clouds.values()) {
      const i0 = idx[0];
      const cx = r.cloud[4 * i0];
      const cz = r.cloud[4 * i0 + 2];
      if (Math.hypot(cx - AX, cz - AZ) > CLOUD_LOD.near) continue; // (far clouds: LOD subsets, below)
      near++;
      const base = r.cloud[4 * i0 + 3];
      const ext = r.shape[2 * i0];
      let top = base;
      let core = false; // a puff whose sphere reaches the base right under the middle of the cloud
      for (const i of idx) {
        const rad = r.data[4 * i];
        top = Math.max(top, r.pos[3 * i + 1] + rad * 0.87);
        const d = Math.hypot(r.pos[3 * i] - cx, r.pos[3 * i + 2] - cz);
        if (d < ext * 0.25 && r.pos[3 * i + 1] - rad * 0.9 < base) core = true;
      }
      expect(idx.length).toBeGreaterThanOrEqual(9); // (few-puff clouds read as loose balls)
      expect(2 * ext).toBeGreaterThan((top - base) * 0.9); // fair-weather cumulus: about as wide as tall, or wider
      expect(core).toBe(true);
    }
    expect(near).toBeGreaterThan(10);
  });

  it('every puff is attached to its cloud: overlaps another of its puffs by >= 30 % of the smaller radius (no floating balls / beads)', () => {
    for (const cov of [0.35, 0.6, 0.85]) {
      const r = generatePuffs(0, 0, 9000, cov); // (all within the full-detail LOD range)
      let checked = 0;
      const loose = []; // (collected, asserted once: per-puff expect() calls are slow on a busy CPU)
      for (const idx of byCloud(r).values()) {
        for (const i of idx) {
          const ri = r.data[4 * i];
          let ok = idx.length === 1;
          for (const j of idx) {
            if (j === i) continue;
            const rj = r.data[4 * j];
            const d = Math.hypot(r.pos[3 * i] - r.pos[3 * j], r.pos[3 * i + 1] - r.pos[3 * j + 1], r.pos[3 * i + 2] - r.pos[3 * j + 2]);
            if (d <= 0.85 * (ri + rj) - 0.3 * Math.min(ri, rj) + 0.5) ok = true;
          }
          if (!ok) loose.push(`puff ${i} at y ${r.pos[3 * i + 1].toFixed(0)}`);
          checked++;
        }
      }
      expect(loose, `cov ${cov}`).toEqual([]);
      expect(checked).toBeGreaterThan(100);
    }
  });

  it('distance LOD: far clouds keep a share of their puffs that still spans their full height; the field reaches the full radius', () => {
    const AX = 0;
    const AZ = 0;
    for (const cov of [0.6, 0.85, 1]) {
      const r = generatePuffs(AX, AZ, 28000, Math.min(1, cov + 0.07));
      expect(r.reach, `cov ${cov}`).toBeGreaterThanOrEqual(27000);
      // (violations collected and asserted once: thousands of expect() calls are slow on a busy CPU)
      let lodMin = Infinity;
      let lodMax = -Infinity;
      let worst = Infinity;
      let worstAt = '';
      for (const idx of byCloud(r).values()) {
        const i0 = idx[0];
        const d = Math.hypot(r.cloud[4 * i0] - AX, r.cloud[4 * i0 + 2] - AZ);
        const base = r.cloud[4 * i0 + 3];
        const h = r.shape[2 * i0 + 1] / 0.58; // (the generator stores max(h * 0.58, 150))
        const keep = lodKeep(d);
        let top = base;
        for (const i of idx) {
          const lod = r.data[4 * i + 2];
          lodMin = Math.min(lodMin, lod);
          lodMax = Math.max(lodMax, lod);
          if (lod <= keep) top = Math.max(top, r.pos[3 * i + 1] + r.data[4 * i] * 0.85 * Math.pow(keep, -0.33));
        }
        if (r.shape[2 * i0 + 1] > 150 && (top - base) / h < worst) {
          worst = (top - base) / h;
          worstAt = `cov ${cov} d ${d.toFixed(0)}`;
        }
      }
      expect(lodMin, `cov ${cov}`).toBeGreaterThan(0);
      expect(lodMax, `cov ${cov}`).toBeLessThan(1);
      // the kept puffs of every cloud still reach >= 80 % of its full height
      expect(worst, worstAt).toBeGreaterThan(0.8);
    }
    expect(lodKeep(0)).toBe(1);
    expect(lodKeep(CLOUD_LOD.near)).toBe(1);
    expect(lodKeep(CLOUD_LOD.far)).toBeCloseTo(CLOUD_LOD.min, 6);
    expect(lodKeep(60000)).toBe(CLOUD_LOD.min);
  });

  it('time-sliced generation (tiny budgets, many steps) builds exactly the same field', () => {
    const ref = generatePuffs(3000, -9000, 22000, 0.8);
    const b = createPuffBuilder();
    b.start(3000, -9000, 22000, 0.8);
    let steps = 0;
    while (!b.step(0.01)) steps++;
    const r = b.result();
    expect(steps).toBeGreaterThan(2);
    expect(r.count).toBe(ref.count);
    expect(r.reach).toBe(ref.reach);
    for (const k of ['pos', 'data', 'cloud', 'shape']) {
      const w = { pos: 3, data: 4, cloud: 4, shape: 2 }[k];
      expect(Array.from(r[k].subarray(0, r.count * w))).toEqual(Array.from(ref[k].subarray(0, ref.count * w)));
    }
  });

  it('the far sheet shader hash (uint arithmetic) is noise.js hash2 bit for bit', () => {
    // the GLSL envHash in clouds.js, written with JS uint32 arithmetic
    const mul = (a, b) => Math.imul(a, b) >>> 0;
    const envHash = (x, y, seed) => {
      let h = (mul(x >>> 0, 374761393) + mul(y >>> 0, 668265263) + mul(seed, 2147483647)) >>> 0;
      h = mul((h ^ (h >>> 13)) >>> 0, 1274126177);
      h = (h ^ (h >>> 16)) >>> 0;
      return h / 4294967296;
    };
    for (let i = -60; i < 60; i += 7) {
      for (let j = -60; j < 60; j += 5) {
        for (const s of [101, 102, 103, 105, 106, 107]) expect(envHash(i, j, s)).toBe(hash2(i, j, s));
      }
    }
  });

  it('a cloud keeps its identity when the generation centre moves (air-mass cells)', () => {
    const a = generatePuffs(0, 0, 12000, 0.5);
    const b = generatePuffs(1500, 0, 12000, 0.5);
    const key = (r, i) => `${r.pos[3 * i].toFixed(2)},${r.pos[3 * i + 1].toFixed(2)},${r.pos[3 * i + 2].toFixed(2)}`;
    const setB = new Set(Array.from({ length: b.count }, (_, i) => key(b, i)));
    let shared = 0;
    for (let i = 0; i < a.count; i++) if (setB.has(key(a, i))) shared++;
    expect(shared / a.count).toBeGreaterThan(0.6);
  });
});

describe('fog chunk plumbing', () => {
  it('every fogged built-in material and cloned UniformsLib.fog share ONE live struct', () => {
    const struct = createFogStruct(THREE);
    const fogUniforms = installFogChunks(THREE, struct);
    expect(THREE.ShaderChunk.fog_pars_fragment).toContain('envFogMain');
    expect(THREE.ShaderChunk.fog_pars_vertex).toContain('envFogTransmittance');
    expect(THREE.ShaderChunk.tonemapping_fragment).toContain('envFogMain');
    // built-in material path: ShaderLib uniforms are cloned per material
    const std = THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms);
    const basic = THREE.UniformsUtils.clone(THREE.ShaderLib.basic.uniforms);
    expect(std.envFog.value).toBe(struct);
    expect(basic.envFog.value).toBe(struct);
    // custom ShaderMaterial recipe from CONTRACTS.md
    const custom = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...fogUniforms };
    expect(custom.envFog.value).toBe(struct);
    // render-target textures survive (cloneUniforms would null them if they were direct uniforms)
    const rt = new THREE.WebGLRenderTarget(4, 4);
    struct.lut = rt.texture;
    expect(THREE.UniformsUtils.clone(THREE.UniformsLib.fog).envFog.value.lut).toBe(rt.texture);
    rt.dispose();
  });

  it('GLSL library declares every struct member the JS struct carries', () => {
    const struct = createFogStruct(THREE);
    for (const key of Object.keys(struct)) expect(FOG_LIB_GLSL, key).toMatch(new RegExp(`\\b${key};`));
  });
});

describe('key light + shadow frustum', async () => {
  const { createLights, SHADOW_HALF, SHADOW_SIZE } = await import('./lights.js');
  const { computePalette } = await import('./palette.js');

  it('follows the aircraft holder in whole shadow-map texels (no shimmering) and keeps it inside', () => {
    const scene = new THREE.Scene();
    const holder = new THREE.Object3D();
    scene.add(holder);
    const ctx = {
      scene,
      renderer: { shadowMap: { enabled: false } },
      settings: { quality: 'high' },
      camera: new THREE.PerspectiveCamera(),
      aircraftVisual: { holder },
    };
    const lights = createLights(ctx);
    lights.setPalette(computePalette(15));
    expect(lights.sun.castShadow).toBe(true);
    expect(ctx.renderer.shadowMap.enabled).toBe(true);
    const texel = (2 * SHADOW_HALF) / SHADOW_SIZE.high;
    lights.update();
    const dir = lights.sun.position.clone().sub(lights.sun.target.position).normalize();
    expect(dir.dot(new THREE.Vector3(...Object.values(computePalette(15).sunDir)))).toBeGreaterThan(0.999);
    const basis = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const inv = basis.clone().invert();
    for (const [x, y, z] of [[1930, 30, 862], [1931.37, 30.2, 860.9], [-8791.5, 300, -22042.2]]) {
      holder.position.set(x, y, z);
      holder.updateMatrixWorld();
      lights.update();
      const t = lights.sun.target.position.clone().applyMatrix4(inv);
      expect(Math.abs(t.x / texel - Math.round(t.x / texel))).toBeLessThan(1e-3);
      expect(Math.abs(t.y / texel - Math.round(t.y / texel))).toBeLessThan(1e-3);
      // the aircraft stays well inside the ~600 m frustum
      const a = holder.position.clone().applyMatrix4(inv);
      expect(Math.abs(a.x - t.x)).toBeLessThan(texel);
      expect(Math.abs(a.y - t.y)).toBeLessThan(texel);
    }
    lights.dispose();
  });

  it('low quality: no shadows; moonlight at night', () => {
    const ctx = { scene: new THREE.Scene(), renderer: { shadowMap: { enabled: false } }, settings: { quality: 'low' }, camera: new THREE.PerspectiveCamera() };
    const lights = createLights(ctx);
    expect(lights.sun.castShadow).toBe(false);
    lights.setPalette(computePalette(23));
    expect(lights.sun.intensity).toBeGreaterThan(0.05);
    expect(lights.sun.intensity).toBeLessThan(1);
    lights.update(); // camera fallback for the centre
    lights.dispose();
  });
});

describe('fog field runtime (worker-packed halves, slot swapping)', async () => {
  const { toHalf, packField } = await import('./fogField.js');
  const { createFog } = await import('./fog.js');

  it('toHalf matches three.js for the fog value range', () => {
    for (const v of [-100, -40.25, -1, -0.5, 0, 1e-3, 0.2, 0.5, 1, 14, 137.7, 210, 1999, 60000]) {
      expect(toHalf(v), `v=${v}`).toBe(THREE.DataUtils.toHalfFloat(v));
    }
  });

  it('a new level only rewrites the other texture slot; the shader blend shows the right one', async () => {
    // mock coast: ocean west of x = -12 km, land (60 m) east of it
    const terrain = { getHeight: (x) => (x < -12000 ? -40 : 60), isWater: (x) => x < -12000 };
    const struct = createFogStruct(THREE);
    const ctx = { settings: { fog: 0.35 }, world: { terrain }, bus: { emit() {} } };
    const fog = createFog(ctx, struct); // not sync: time-sliced sampling, cross-fades (no Worker in node)
    const wind = new THREE.Vector3();
    const tex = fog.texture.image.data;
    const N = fog.grid.n * fog.grid.n;
    const waitField = async () => {
      for (let i = 0; i < 400 && !fog.ready; i++) {
        fog.update(0, wind, 0.1);
        await new Promise((r) => setTimeout(r, 5));
      }
    };
    // first field fades in, then sits in slot 0 (RG) -> shader blend 0
    await waitField();
    expect(fog.ready).toBe(true);
    expect(struct.blend).toBe(0);
    const k = Math.floor(N / 2) + 20; // a cell on the ocean side
    const slot0 = [tex[4 * k], tex[4 * k + 1]];
    expect(slot0[1]).not.toBe(toHalf(0)); // fog density there
    // second level: written into slot 1 (BA) and cross-faded toward it, slot 0 untouched
    fog.setLevel(0.85);
    for (let i = 0; i < 400 && fog.ready; i++) await new Promise((r) => setTimeout(r, 5));
    fog.update(0, wind, 0);
    expect([tex[4 * k], tex[4 * k + 1]]).toEqual(slot0);
    expect(struct.blend).toBe(0); // start of the blend: still showing the old field (RG)
    await waitField();
    expect(struct.blend).toBe(1); // done: showing BA
    const packed = packField(new Float32Array([0]), new Float32Array([0]));
    expect(packed.length).toBe(2);
    fog.dispose();
  }, 60000);
});

describe('cloud-aware transparent sort', async () => {
  const { createClouds } = await import('./clouds.js');
  const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const setup = (camY, { aircraftVisual = null, camX = 0, camZ = 0 } = {}) => {
    const scene = new THREE.Scene();
    let installed = null;
    const renderer = { setTransparentSort: (fn) => (installed = fn) };
    const ctx = { scene, settings: { clouds: 0.5, quality: 'low' }, renderer, manual: true, aircraftVisual };
    const clouds = createClouds(ctx, { fogUniforms: {}, noiseTexture: tex });
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(camX, camY, camZ);
    camera.updateMatrixWorld();
    clouds.update(1 / 60, camera, new THREE.Vector3());
    expect(installed).toBe(clouds.transparentSort);
    expect(clouds.mesh.visible).toBe(true);
    let id = 0;
    const item = (name, pos, renderOrder) => {
      const object = new THREE.Object3D();
      object.name = name;
      object.position.set(...pos);
      object.updateMatrixWorld();
      return { object, groupOrder: 0, renderOrder, z: 0.5, id: id++ };
    };
    /** a render item for a real object (its own renderOrder and matrixWorld) */
    const real = (object, z = 0.5) => {
      object.updateMatrixWorld(true);
      return { object, groupOrder: 0, renderOrder: object.renderOrder, z, id: id++ };
    };
    clouds.mesh.name = 'clouds';
    const cloudItem = real(clouds.mesh);
    const coreItem = real(clouds.coreMesh);
    return { clouds, item, real, cloudItem, coreItem, scene, camera, renderer };
  };
  const order = (items, sort) => items.slice().sort(sort).map((i) => i.object.name);

  it('below the layer: the clouds are drawn before everything at ground level (incl. aircraft glass)', () => {
    const { clouds, item, cloudItem, coreItem } = setup(300);
    const items = [
      item('cityLights', [0, 0, 0], 4), // world-space batch at the origin
      item('canopy', [5, 300, 20], 2), // aircraft-attached, next to the camera
      item('roadTraffic', [0, 0, 0], 21),
      item('aiLightsHigh', [9000, 3200, 0], 20), // something far ABOVE the layer
      coreItem,
      cloudItem,
    ];
    expect(order(items, clouds.transparentSort)).toEqual(['aiLightsHigh', 'clouds', 'env-cloud-cores', 'canopy', 'cityLights', 'roadTraffic']);
    clouds.dispose();
  });

  it('above the layer: ground-level transparents are behind the clouds, the aircraft in front', () => {
    const { clouds, item, cloudItem, coreItem } = setup(3200);
    const items = [
      item('cityLights', [0, 0, 0], 4),
      item('roadTraffic', [0, 0, 0], 21),
      item('canopy', [5, 3200, 20], 2),
      coreItem,
      cloudItem,
    ];
    expect(order(items, clouds.transparentSort)).toEqual(['cityLights', 'roadTraffic', 'clouds', 'env-cloud-cores', 'canopy']);
    clouds.dispose();
  });

  it('cloud materials (puffs, cores, far sheet) follow the log-depth contract; the sheet sorts just before the puffs', () => {
    const { clouds, item, cloudItem, coreItem, real } = setup(300);
    for (const m of [clouds.mesh.material, clouds.coreMesh.material, clouds.sheetMesh.material]) {
      expect(m.vertexShader, m.name).toContain('#include <logdepthbuf_pars_vertex>');
      expect(m.vertexShader, m.name).toContain('#include <logdepthbuf_vertex>');
      expect(m.fragmentShader, m.name).toContain('#include <logdepthbuf_pars_fragment>');
      expect(m.fragmentShader, m.name).toContain('#include <logdepthbuf_fragment>');
    }
    expect(clouds.sheetMesh.visible).toBe(true);
    const names = order([coreItem, item('cityLights', [0, 0, 0], 4), cloudItem, real(clouds.sheetMesh), item('aiHigh', [0, 3400, 9000], 20)], clouds.transparentSort);
    expect(names).toEqual(['aiHigh', 'env-cloud-sheet', 'clouds', 'env-cloud-cores', 'cityLights']);
    clouds.dispose();
  });

  it('the cloud cores are a depth-only pass right after the clouds, shown with them', () => {
    const { clouds } = setup(300);
    const m = clouds.coreMesh.material;
    expect(m.colorWrite).toBe(false);
    expect(m.depthWrite).toBe(true);
    expect(m.transparent).toBe(true);
    expect(clouds.coreMesh.geometry).toBe(clouds.mesh.geometry);
    expect(clouds.coreMesh.renderOrder).toBeGreaterThan(clouds.mesh.renderOrder);
    expect(clouds.coreMesh.visible).toBe(true);
    clouds.setCoverage(0, true);
    clouds.update(1 / 60, new THREE.PerspectiveCamera(), new THREE.Vector3());
    expect(clouds.coreMesh.visible).toBe(false);
    clouds.dispose();
  });

  describe('real world-space batches of other systems (mesh at the origin)', async () => {
    const { ParticlePool } = await import('../aircraft/particles.js');
    const { LightBatch } = await import('../ambient/lights.js');
    // the aircraft system's structure: ctx.aircraftVisual = { holder, effects: { group: [fx-smoke, fx-glow, …] } }
    const aircraftAt = (x, y, z) => {
      const holder = new THREE.Group();
      holder.name = 'player-aircraft';
      holder.position.set(x, y, z);
      holder.updateMatrixWorld();
      const group = new THREE.Group();
      group.name = 'aircraft-effects';
      const smoke = new ParticlePool({ max: 16, additive: false, name: 'fx-smoke' });
      const glow = new ParticlePool({ max: 16, additive: true, name: 'fx-glow' });
      group.add(smoke.mesh, glow.mesh);
      return { visual: { holder, effects: { group } }, smoke, glow };
    };

    for (const camY of [300, 1849, 1851, 3200, 8500]) {
      it(`chase camera at ${camY} m: the player's contrail/vapour and the AI lights are never behind the clouds`, () => {
        // the aircraft 40 m in front of / 8 m below the chase camera
        const ac = aircraftAt(-5000, camY - 8, -15040);
        const { clouds, item, real, cloudItem, coreItem, scene } = setup(camY, { aircraftVisual: ac.visual, camX: -5000, camZ: -15000 });
        scene.add(ac.visual.holder, ac.visual.effects.group);
        const ai = new LightBatch({ env: null }, 8); // AI nav/landing lights: one batch, 0 .. 3.6 km
        const items = [cloudItem, coreItem, real(ac.smoke.mesh, 0.1), real(ac.glow.mesh, 0.1), real(ai.points, 0.6), item('cityLights', [0, 0, 0], 4)];
        const names = order(items, clouds.transparentSort);
        const at = (n) => names.indexOf(n);
        expect(at('fx-smoke'), `camY=${camY}: ${names}`).toBeGreaterThan(at('env-cloud-cores'));
        expect(at('fx-glow'), `camY=${camY}: ${names}`).toBeGreaterThan(at('env-cloud-cores'));
        expect(at('ambient-lights'), `camY=${camY}: ${names}`).toBeGreaterThan(at('env-cloud-cores'));
        expect(at('env-cloud-cores')).toBe(at('clouds') + 1);
        // ground-level batches: in front below the layer's mid-plane, behind it above
        if (camY < 1850) expect(at('cityLights'), `camY=${camY}: ${names}`).toBeGreaterThan(at('clouds'));
        else expect(at('cityLights'), `camY=${camY}: ${names}`).toBeLessThan(at('clouds'));
        ai.dispose();
        clouds.dispose();
      });
    }

    it('tower camera on the ground, aircraft cruising above the layer: its contrail is behind the clouds', () => {
      const ac = aircraftAt(2000, 8500, -6000);
      const { clouds, real, cloudItem, coreItem, scene } = setup(40, { aircraftVisual: ac.visual, camX: 1900, camZ: 800 });
      scene.add(ac.visual.holder, ac.visual.effects.group);
      const names = order([real(ac.glow.mesh), cloudItem, coreItem, real(ac.smoke.mesh)], clouds.transparentSort);
      expect(names).toEqual(['fx-smoke', 'fx-glow', 'clouds', 'env-cloud-cores']);
      clouds.dispose();
    });
  });

  it('owner hints: envCloudSide and envSortPoint override the matrixWorld test', () => {
    for (const camY of [300, 3200]) {
      const { clouds, item, cloudItem } = setup(camY);
      const hinted = (name, side, point) => {
        const it = item(name, [0, 0, 0], 3);
        if (side) it.object.userData.envCloudSide = side;
        if (point) it.object.userData.envSortPoint = { x: point[0], y: point[1], z: point[2] };
        return it;
      };
      const items = [cloudItem, hinted('near', 'near'), hinted('sky', 'sky'), hinted('below', 'below'), hinted('above', 'above'), hinted('mixed', 'mixed'), hinted('pointHigh', null, [3000, 3000, 0])];
      const names = order(items, clouds.transparentSort);
      const behind = new Set(names.slice(0, names.indexOf('clouds')));
      if (camY < 1850) expect(behind, `camY=${camY}`).toEqual(new Set(['sky', 'above', 'pointHigh']));
      else expect(behind, `camY=${camY}`).toEqual(new Set(['sky', 'below']));
      clouds.dispose();
    }
  });

  it('uses the camera of the render (scene.onBeforeRender), not the one seen in update()', () => {
    const { clouds, item, cloudItem, scene, renderer } = setup(300);
    const high = new THREE.PerspectiveCamera();
    high.position.set(0, 5000, 0);
    high.updateMatrixWorld();
    const items = () => [item('cityLights', [0, 0, 0], 4), cloudItem];
    expect(order(items(), clouds.transparentSort)).toEqual(['clouds', 'cityLights']);
    scene.onBeforeRender(renderer, scene, high, null); // the camera system moved the camera up
    expect(order(items(), clouds.transparentSort)).toEqual(['cityLights', 'clouds']);
    clouds.dispose();
    expect(scene.onBeforeRender).toBe(THREE.Object3D.prototype.onBeforeRender); // restored
  });

  it('the stars and the moon (at infinity, matrixWorld at the origin) are ALWAYS behind the clouds', async () => {
    const { createSky } = await import('./sky.js');
    for (const camY of [40, 300, 1849, 1851, 2600, 9000]) {
      const { clouds, item, cloudItem } = setup(camY);
      cloudItem.object.name = 'clouds';
      // the real sky objects: their vertex shaders place them at cameraPosition + dir * R
      const sky = createSky({ renderer: {}, scene: new THREE.Scene() }, { fogUniforms: {}, noiseTexture: tex });
      const asItem = (o, z) => {
        o.updateMatrixWorld();
        return { object: o, groupOrder: 0, renderOrder: o.renderOrder, z, id: 1000 + o.id };
      };
      const items = [
        cloudItem,
        item('canopy', [5, camY, 20], 2),
        item('cityLights', [0, 0, 0], 4),
        asItem(sky.moon, 0.2), // (the depth key would put them in front: they must not be)
        asItem(sky.stars, 0.1),
      ];
      const names = order(items, clouds.transparentSort);
      expect(names.indexOf('env-stars'), `camY=${camY}`).toBeLessThan(names.indexOf('clouds'));
      expect(names.indexOf('env-moon'), `camY=${camY}`).toBeLessThan(names.indexOf('clouds'));
      expect(names.slice(0, 2), `camY=${camY}`).toEqual(['env-stars', 'env-moon']);
      expect(names.indexOf('canopy')).toBeGreaterThan(names.indexOf('clouds'));
      sky.dispose();
      clouds.dispose();
    }
  });

  it('no visible clouds: exactly three.js default order (renderOrder, then far-to-near)', () => {
    const { clouds, item } = setup(300);
    clouds.setCoverage(0, true);
    clouds.update(1 / 60, new THREE.PerspectiveCamera(), new THREE.Vector3());
    expect(clouds.mesh.visible).toBe(false);
    const a = item('a', [0, 0, 0], 4);
    const b = item('b', [0, 3000, 0], 2);
    const c = item('c', [0, 0, 0], 4);
    c.z = 0.9; // farther than a -> drawn first among equal renderOrders
    expect(order([a, b, c], clouds.transparentSort)).toEqual(['b', 'c', 'a']);
    clouds.dispose();
  });
});
