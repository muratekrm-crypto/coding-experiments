// Render pipeline (ARCHITECTURE.md §6):
//   shadows -> HDR scene (HalfFloat, MSAA 4x when settings.msaa, log DepthTexture; the sky dome is
//   drawn inside this pass after opaque geometry) -> aerial perspective (engine.sky) ->
//   engine.clouds.render(renderer, ctx) -> bloom -> exposure/tone map/grade/vignette/dither ->
//   (FXAA when MSAA is off) -> canvas.
// Debug URL params: c1tonemap=agx|aces|neutral, c1ev=<stops>, c1bloom=<strength>, c1ap=0 (disable AP).
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { FullScreenPass, passMaterial } from './fullscreen.js';
import { Bloom } from './bloom.js';
import { createCompositeMaterial, TONEMAPS } from './composite.js';
import { generateBlueNoise } from './bluenoise.js';

const COPY_FRAG = /* glsl */ `uniform sampler2D tSrc; varying vec2 vUv; void main() { gl_FragColor = texture(tSrc, vUv); }`;

export async function create(engine, { onProgress } = {}) {
  const renderer = engine.renderer;
  const settings = engine.settings;
  const params = engine.params || {};
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = true;

  const blueNoise = generateBlueNoise();
  onProgress?.(0.5);
  const composite = new FullScreenPass(createCompositeMaterial(blueNoise));
  const fxaaMat = passMaterial({ fragmentShader: FXAAShader.fragmentShader, uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms) });
  const fxaa = new FullScreenPass(fxaaMat);
  const copy = new FullScreenPass(passMaterial({ fragmentShader: COPY_FRAG, uniforms: { tSrc: { value: null } } }));
  const bloom = new Bloom();

  const tmParam = params.c1tonemap && TONEMAPS[params.c1tonemap] !== undefined ? TONEMAPS[params.c1tonemap] : TONEMAPS.aces;
  const evComp = Number.isFinite(Number(params.c1ev)) ? Number(params.c1ev) : 0;
  const bloomOverride = params.c1bloom !== undefined && Number.isFinite(Number(params.c1bloom)) ? Number(params.c1bloom) : null;

  const T = { scene: null, ap: null, clouds: null, ldr: null };
  let W = 0, H = 0, samples = -1, needFxaa = false;
  const hdrOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };

  function build(w, h) {
    // Test mode (SwiftShader) defaults to FXAA; c1msaa=1 forces the MSAA path.
    const msaa = params.test && params.c1msaa !== '1' ? 0 : Number(settings.get('msaa')) || 0;
    const s = msaa > 0 ? Math.min(msaa, renderer.capabilities.maxSamples || 4) : 0;
    bloom.setSize(w, h, settings.get('postfx') === 'low' ? 5 : 7);
    if (w === W && h === H && s === samples && T.scene) return;
    for (const k of Object.keys(T)) { T[k]?.depthTexture?.dispose(); T[k]?.dispose(); T[k] = null; }
    W = w; H = h; samples = s;
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    depthTexture.format = THREE.DepthFormat;
    depthTexture.minFilter = depthTexture.magFilter = THREE.NearestFilter;
    T.scene = new THREE.WebGLRenderTarget(w, h, { ...hdrOpts, depthBuffer: true, samples: s, depthTexture });
    T.scene.texture.name = 'hdrScene';
    T.ap = new THREE.WebGLRenderTarget(w, h, hdrOpts);
    T.clouds = new THREE.WebGLRenderTarget(w, h, hdrOpts);
    needFxaa = s === 0;
    if (needFxaa) T.ldr = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
    fxaaMat.uniforms.resolution.value.set(1 / w, 1 / h);
    composite.material.uniforms.uAspect.value = w / Math.max(1, h);
  }

  // Test-mode safety valve: CPU rasterizers queue GPU work faster than they execute it; skip a
  // frame while the previous one is still in flight so screenshots never wait on a backlog.
  const gl = renderer.getContext();
  let pendingSync = null, skipped = 0;
  const gpuBusy = () => {
    if (!params.test || !pendingSync) return false;
    if (gl.getSyncParameter(pendingSync, gl.SYNC_STATUS) !== gl.SIGNALED && skipped < 40) { skipped++; return true; }
    gl.deleteSync(pendingSync); pendingSync = null; skipped = 0;
    return false;
  };
  const cloudCtx = { inputColor: null, depth: null, output: null, camera: null, width: 0, height: 0, dt: 0, time: 0 };
  const sunNdc = new THREE.Vector3();
  let frame = 0;

  const pipeline = {
    name: 'pipeline',
    order: ORDER.UI + 100,
    /** Render targets (read-only for other modules; recreated on resize/settings). */
    targets: T,
    bloom,
    stats: { apMs: 0 },
    /** Tone mapper (TONEMAPS.agx|aces|neutral) and AgX look; adjustable at runtime. */
    tonemap: tmParam,
    look: { power: 1.12, sat: 1.12, saturation: 1.0 },

    onResize(w, h) { build(Math.max(1, w), Math.max(1, h)); },

    render(dt) {
      const scene = engine.scene, camera = engine.camera, env = engine.env;
      if (gpuBusy()) return;
      if (!T.scene || W !== engine.width || H !== engine.height) build(Math.max(1, engine.width), Math.max(1, engine.height));
      frame++;
      const sky = engine.sky, lighting = engine.lighting;
      const postHigh = settings.get('postfx') !== 'low';

      // 1+2) shadows (flagged once per frame) + HDR scene with sky dome
      lighting?.beforeRender?.();
      renderer.setRenderTarget(T.scene);
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, true, false);
      const ac = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = ac;
      let cur = T.scene.texture;

      // 3) aerial perspective
      if (sky?.renderAerial && params.c1ap !== '0') {
        if (sky.renderAerial(renderer, cur, T.scene.depthTexture, T.ap, camera)) cur = T.ap.texture;
      }

      // 4) clouds (C2)
      const clouds = engine.clouds;
      if (clouds && typeof clouds.render === 'function') {
        cloudCtx.inputColor = cur; cloudCtx.depth = T.scene.depthTexture; cloudCtx.output = T.clouds;
        cloudCtx.camera = camera; cloudCtx.width = W; cloudCtx.height = H; cloudCtx.dt = dt; cloudCtx.time = engine.time.t;
        let ok = false;
        try { ok = clouds.render(renderer, cloudCtx) === true; } catch (e) {
          if (!pipeline._cloudErr) { console.error('[pipeline] clouds.render threw', e); pipeline._cloudErr = true; }
        }
        renderer.autoClear = true;
        renderer.setRenderTarget(null);
        if (ok) cur = T.clouds.texture;
      }

      // 5) bloom
      bloom.render(renderer, cur);

      // 6) composite
      const u = composite.material.uniforms;
      const night = env.nightFactor || 0;
      u.tScene.value = cur;
      u.tBloom.value = bloom.texture;
      u.tGlare.value = bloom.mip(3);
      u.uBloomNorm.value = bloom.norm;
      u.uBloomStrength.value = bloomOverride ?? (postHigh ? 0.035 + 0.035 * night : 0.03);
      u.uExposure.value = (env.exposure || 1) * Math.pow(2, evComp);
      u.uTonemap.value = pipeline.tonemap;
      u.uLookPower.value = pipeline.look.power; u.uLookSat.value = pipeline.look.sat; u.uSat.value = pipeline.look.saturation;
      u.uNight.value = night;
      if (env.whiteBalance) u.uWB.value.copy(env.whiteBalance);
      u.uNoiseOffset.value.set(params.test ? 0 : (frame * 0.7548776662) % 1, params.test ? 0 : (frame * 0.5698402910) % 1);
      // sun glare / ghosts
      const sd = env.sunDir;
      let onScreen = 0;
      if (postHigh && sd && sd.y > -0.02) {
        sunNdc.copy(sd).multiplyScalar(1e5).add(camera.position).project(camera);
        const inFront = sunNdc.z < 1;
        const edge = Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y));
        onScreen = inFront ? THREE.MathUtils.clamp((1.15 - edge) / 0.3, 0, 1) : 0;
        u.uSun.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5, onScreen, 1);
        const sc = env.sunColor;
        const m = Math.max(sc.r, sc.g, sc.b, 1e-6);
        u.uSunTint.value.set(sc.r / m, sc.g / m, sc.b / m);
      } else u.uSun.value.set(0, 0, 0, 0);

      u.uLumaAlpha.value = needFxaa ? 1 : 0;
      if (needFxaa) {
        composite.render(renderer, T.ldr);
        fxaaMat.uniforms.tDiffuse.value = T.ldr.texture;
        fxaa.render(renderer, null);
      } else {
        composite.render(renderer, null);
      }
      if (params.test) { pendingSync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    },

    /** Copy helper (debug / fallback). */
    copy(src, dst) { copy.material.uniforms.tSrc.value = src; copy.render(renderer, dst); },

    dispose() {
      for (const k of Object.keys(T)) { T[k]?.depthTexture?.dispose(); T[k]?.dispose(); }
      bloom.dispose(); composite.dispose(); fxaa.dispose(); copy.dispose(); blueNoise.dispose();
    },
  };

  engine.events.on('settings', ({ key }) => {
    if (key === 'msaa' || key === 'postfx' || key === 'quality') build(Math.max(1, engine.width), Math.max(1, engine.height));
  });
  build(Math.max(1, engine.width || 1), Math.max(1, engine.height || 1));
  onProgress?.(1);
  return pipeline;
}
