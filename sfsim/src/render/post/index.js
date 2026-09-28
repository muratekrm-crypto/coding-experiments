// HDR render pipeline (owner: R) -> engine.pipeline
//   scene (HalfFloat, MSAA 4x or TAA jitter, log depth texture)
//   -> ao (GTAO half res + bilateral)            [settings.ao]
//   -> atmosphere (AO apply + aerial perspective by depth; the sky itself is drawn in the scene pass)
//   -> hooks 'volumetrics' (clouds, C) -> hooks 'afterAtmosphere'
//   -> TAA resolve (settings.taa)
//   -> bloom (energy-conserving mip chain) -> auto exposure (log-average, eye adaptation, clamps around
//      env.exposure) -> hooks 'beforeTonemap'
//   -> tone map (ACES Hill fit, AgX optional) + grading + vignette + dither -> FXAA or CAS -> screen (sRGB)
// Hook API (ARCHITECTURE §6): addPass({ name, stage, order, render(renderer, ctx) }) / removePass(name).
// See docs/agents/R.md for ctx semantics and an example.
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import * as S from './shaders.js';

const STAGES = ['volumetrics', 'afterAtmosphere', 'beforeTonemap'];
const HALTON = (() => { const h = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; const a = []; for (let i = 1; i <= 8; i++) a.push([h(i, 2) - 0.5, h(i, 3) - 0.5]); return a; })();

function rt(w, h, opts = {}) {
  const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, ...opts,
  });
  return t;
}

class Pipeline {
  constructor(engine) {
    this.name = 'pipeline';
    this.order = ORDER.UI + 50;
    this.engine = engine;
    this.renderer = engine.renderer;
    this.passes = [];
    this.frame = 0;
    this.width = 1; this.height = 1;
    this.tonemapper = 'aces';               // 'aces' | 'agx'
    this.bloomStrength = 0.045;
    this.grade = { saturation: 1.06, contrast: 1.04, vignette: 0.16, warmth: 0.25 };
    this.exposureBias = 1.0;                // multiplies the auto-exposure key
    this.manualExposure = 0;                // > 0: fixed exposure (debug / photo mode)
    this.debug = engine.params?.rdebug || '';
    this.stats = { passes: 0, cpuMs: 0 };
    this._scene = new THREE.Scene();
    this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this._quad = new THREE.Mesh(g, null);
    this._quad.frustumCulled = false;
    this._scene.add(this._quad);
    this._clearColor = new THREE.Color();
    this._white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this._white.needsUpdate = true;
    this._projSave = new THREE.Matrix4(); this._projInvSave = new THREE.Matrix4();
    this._prevViewProj = new THREE.Matrix4(); this._curViewProj = new THREE.Matrix4();
    this._taaReset = true;
    this._exposureReset = true;
    this._expIndex = 0;
    this._ctx = { colorTex: null, depthTex: null, readTarget: null, writeTarget: null, camera: engine.camera, width: 1, height: 1,
      halfRes: { width: 1, height: 1 }, halfDepthTex: null, frame: 0, dt: 0, jitter: new THREE.Vector2(), pipeline: this,
      fullscreen: (material, target) => this.fullscreen(material, target) };
    this._makeMaterials();
    this._readSettings();
    engine.events.on('settings', ({ key }) => {
      if (['msaa', 'taa', 'ao', 'postfx', 'quality', 'renderScale'].includes(key)) { this._readSettings(); this._alloc(this.width, this.height, true); }
    });
    engine.events.on('timeOfDay', (e) => { if (e?.jump) this._exposureReset = true; });
    engine.events.on('spawn', () => { this._exposureReset = true; this._taaReset = true; });
  }

  _readSettings() {
    const s = this.engine.settings;
    this.msaa = Number(s.get('msaa')) >= 2 ? 4 : 0;
    this.taa = !!s.get('taa') && this.msaa === 0;
    this.aoMode = s.get('ao') || 'off';
    this.postfx = s.get('postfx') || 'high';
    this.bloomLevels = this.postfx === 'low' ? 4 : 6;
  }

  _mat(fs, uniforms, extra = {}) {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });
  }

  _makeMaterials() {
    const su = this.engine.sharedUniforms;
    this.uInvProj = { value: new THREE.Matrix4() };
    this.mHalfDepth = this._mat(S.FS_HALF_DEPTH, { tDepth: { value: null }, uSrcSize: { value: new THREE.Vector2() }, uFar: { value: 1e7 }, uLogDepthFC: su.uLogDepthFC, uInvProj: this.uInvProj });
    this.mGtao = this._mat(S.FS_GTAO, { tHalfDepth: { value: null }, uSize: { value: new THREE.Vector2() }, uAo: { value: new THREE.Vector4(3, 0.4, 300, 60) },
      uSlices: { value: 3 }, uSteps: { value: 5 }, uFrame: { value: 0 }, uLogDepthFC: su.uLogDepthFC, uInvProj: this.uInvProj });
    this.mAoBlur = this._mat(S.FS_AO_BLUR, { tAo: { value: null }, tHalfDepth: { value: null }, uSize: { value: new THREE.Vector2() } });
    this.mAtmo = null; // created once the sky exists (needs its GLSL)
    this.mBloomDown = this._mat(S.FS_BLOOM_DOWN, { tSrc: { value: null }, uSrcTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } });
    this.mBloomDown4 = this._mat(S.FS_BLOOM_DOWN4, { tSrc: { value: null }, uSrcTexel: { value: new THREE.Vector2() } });
    this.mBloomUp = this._mat(S.FS_BLOOM_UP, { tSmall: { value: null }, tCur: { value: null }, uSmallTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } });
    this.mMeter = this._mat(S.FS_METER, { tSrc: { value: null }, uSrcSize: { value: new THREE.Vector2() } });
    this.mAdapt = this._mat(S.FS_ADAPT, { tMeter: { value: null }, tPrev: { value: null }, uExp: { value: new THREE.Vector4(1, 0.016, 1, 0.16) }, uExpRange: { value: new THREE.Vector4(0.5, 2.3, 1.4, 2.4) } });
    this.mTonemap = this._mat(S.FS_TONEMAP, { tColor: { value: null }, tBloom: { value: null }, tExposure: { value: null }, uBloom: { value: 0.05 }, uBloomNorm: { value: 1 / 6 }, uManualExposure: { value: 0 },
      uOperator: { value: 0 }, uGrade: { value: new THREE.Vector4(1, 1, 0.15, 0) }, uResolution: { value: new THREE.Vector2() }, uOutputLdrLuma: { value: 0 }, uFrame: { value: 0 } });
    this.mFxaa = this._mat(S.FS_FXAA, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uSharpen: { value: 0 } });
    this.mCas = this._mat(S.FS_CAS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uSharpness: { value: 0.5 } });
    this.mCopy = this._mat(S.FS_COPY, { tSrc: { value: null } });
    this.mTaa = this._mat(S.FS_TAA, { tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, uInvProjU: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() }, uPrevViewProj: { value: new THREE.Matrix4() }, uJitter: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() },
      uReset: { value: 1 }, uLogDepthFC: su.uLogDepthFC });
  }

  _ensureAtmoMaterial() {
    const sky = this.engine.sky;
    if (this.mAtmo || !sky?.atmosphere?.glsl) return !!this.mAtmo;
    const su = this.engine.sharedUniforms;
    this.mAtmo = this._mat(S.makeAtmosphereFS(sky.atmosphere.glsl), {
      ...sky.atmosphere.uniforms,
      tColor: { value: null }, tDepth: { value: null }, tAo: { value: this._white }, tHalfDepth: { value: null },
      uHalfSize: { value: new THREE.Vector2() }, uAoStrength: { value: 0 }, uApEnabled: { value: 1 }, uDebug: { value: 0 },
      uLogDepthFC: su.uLogDepthFC, uInvProj: this.uInvProj,
    });
    return true;
  }

  // ------------------------------------------------------------------ targets
  onResize(w, h) { this._alloc(w, h, false); }

  _alloc(w, h, force) {
    w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h));
    const same = w === this.width && h === this.height && this.sceneRT;
    if (same && !force) return;
    this.width = w; this.height = h;
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    this.halfW = hw; this.halfH = hh;
    // scene target (recreated when MSAA changes)
    if (!this.sceneRT || this.sceneRT.samples !== this.msaa) {
      this.sceneRT?.dispose(); this.sceneRT?.depthTexture?.dispose();
      const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      dt.minFilter = THREE.NearestFilter; dt.magFilter = THREE.NearestFilter;
      this.sceneRT = rt(w, h, { depthBuffer: true, depthTexture: dt, samples: this.msaa, resolveDepthBuffer: true });
      this.sceneRT.texture.name = 'pipeline.scene';
    } else this.sceneRT.setSize(w, h);
    const mk = (name, W, H, o) => { if (!this[name]) this[name] = rt(W, H, o); else this[name].setSize(W, H); this[name].texture.name = 'pipeline.' + name; return this[name]; };
    mk('colorA', w, h); mk('colorB', w, h);
    const floatOk = this.renderer.extensions.has('EXT_color_buffer_float');
    this.farDepth = floatOk ? 1e7 : 6.5e4;   // half-res depth value for sky pixels
    mk('halfDepthRT', hw, hh, { type: floatOk ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    mk('aoRT', hw, hh, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
    mk('aoBlurRT', hw, hh, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
    mk('ldrRT', w, h, { type: THREE.UnsignedByteType });
    if (this.taa) { mk('histA', w, h); mk('histB', w, h); this._taaReset = true; }
    // bloom chain
    this.bloomDown = this.bloomDown || []; this.bloomUp = this.bloomUp || [];
    for (let i = 0; i < 7; i++) {
      const W = Math.max(1, w >> (i + 1)), H = Math.max(1, h >> (i + 1));
      if (!this.bloomDown[i]) { this.bloomDown[i] = rt(W, H); this.bloomUp[i] = rt(W, H); } else { this.bloomDown[i].setSize(W, H); this.bloomUp[i].setSize(W, H); }
    }
    if (!this.meterRT) {
      this.meterRT = rt(16, 9, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.expRT = [rt(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), rt(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })];
    }
    const c = this._ctx;
    c.width = w; c.height = h; c.halfRes.width = hw; c.halfRes.height = hh;
  }

  // ------------------------------------------------------------------ hook API
  addPass(pass) {
    if (!pass || typeof pass.render !== 'function') throw new Error('pipeline.addPass: pass.render(renderer, ctx) required');
    if (!STAGES.includes(pass.stage)) throw new Error(`pipeline.addPass: unknown stage "${pass.stage}" (${STAGES.join(', ')})`);
    this.removePass(pass.name);
    if (pass.order === undefined) pass.order = 0;
    if (pass.enabled === undefined) pass.enabled = true;
    this.passes.push(pass);
    this.passes.sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || a.order - b.order);
    return pass;
  }
  removePass(name) { const i = this.passes.findIndex((p) => p.name === name); if (i >= 0) this.passes.splice(i, 1); }
  getPass(name) { return this.passes.find((p) => p.name === name) || null; }

  /** Draw a full-screen triangle with `material` into `target` (null = screen). */
  fullscreen(material, target) {
    const r = this.renderer;
    this._quad.material = material;
    r.setRenderTarget(target);
    r.render(this._scene, this._cam);
    this.stats.passes++;
  }

  _runStage(stage, cur) {
    const c = this._ctx;
    for (let i = 0; i < this.passes.length; i++) {
      const p = this.passes[i];
      if (p.stage !== stage || p.enabled === false) continue;
      const other = cur === this.colorA ? this.colorB : this.colorA;
      c.readTarget = cur; c.colorTex = cur.texture; c.writeTarget = other;
      let wrote;
      try { wrote = p.render(this.renderer, c); } catch (err) {
        const key = 'pass:' + p.name; this._errs = this._errs || new Map();
        const n = (this._errs.get(key) || 0) + 1; this._errs.set(key, n);
        if (n <= 3) { console.error(`[pipeline] pass ${p.name} threw`, err); this.engine.errors.push({ where: `pipeline.${p.name}`, message: String(err?.message || err) }); }
        wrote = false;
      }
      if (wrote !== false) cur = other;
    }
    return cur;
  }

  // ------------------------------------------------------------------ frame
  render(dt) {
    const t0 = performance.now();
    this._render(dt);
    const ms = performance.now() - t0;
    this.stats.cpuMs += (ms - this.stats.cpuMs) * 0.05;
  }

  _render(dt) {
    const r = this.renderer, engine = this.engine, cam = engine.camera, scene = engine.scene;
    this.frame++;
    this.stats.passes = 0;
    const W = this.width, H = this.height;
    if (!this.sceneRT) this._alloc(engine.width || W, engine.height || H, true);
    const prevAutoClear = r.autoClear;
    r.getClearColor(this._clearColor); const prevAlpha = r.getClearAlpha();

    // atmosphere LUTs / env maps for the final camera
    if (engine.sky?.beforeRender) {
      try { engine.sky.beforeRender(r, cam); } catch (err) {
        this._skyErr = (this._skyErr || 0) + 1;
        if (this._skyErr <= 3) { console.error('[pipeline] sky.beforeRender threw', err); engine.errors.push({ where: 'sky.beforeRender', message: String(err?.message || err) }); }
      }
    }

    // TAA jitter
    const c = this._ctx;
    c.camera = cam; c.dt = dt; c.frame = this.frame; c.jitter.set(0, 0);
    if (this.taa) {
      this._projSave.copy(cam.projectionMatrix); this._projInvSave.copy(cam.projectionMatrixInverse);
      const j = HALTON[this.frame % HALTON.length];
      c.jitter.set(-j[0] / W, -j[1] / H);   // uv offset of the rendered content
      cam.projectionMatrix.elements[8] += (2 * j[0]) / W;
      cam.projectionMatrix.elements[9] += (2 * j[1]) / H;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }

    // ---- scene ----
    r.shadowMap.needsUpdate = true;
    r.setClearColor(0x000000, 1);
    r.autoClear = false;
    r.setRenderTarget(this.sceneRT);
    r.clear(true, true, false);
    r.render(scene, cam);
    this.stats.passes++;
    if (this.taa) { cam.projectionMatrix.copy(this._projSave); cam.projectionMatrixInverse.copy(this._projInvSave); }
    this.uInvProj.value.copy(cam.projectionMatrixInverse);

    const depthTex = this.sceneRT.depthTexture;
    c.depthTex = depthTex; c.halfDepthTex = this.halfDepthRT.texture;

    // ---- half-res depth (AO + hooks) ----
    const aoOn = this.aoMode !== 'off' && this.debug !== 'noao';
    if (aoOn || this.passes.length) {
      const hd = this.mHalfDepth.uniforms;
      hd.tDepth.value = depthTex; hd.uSrcSize.value.set(W, H); hd.uFar.value = this.farDepth;
      this.fullscreen(this.mHalfDepth, this.halfDepthRT);
    }

    // ---- AO ----
    if (aoOn) {
      const g = this.mGtao.uniforms, high = this.aoMode === 'high';
      g.tHalfDepth.value = this.halfDepthRT.texture; g.uSize.value.set(this.halfW, this.halfH);
      const projScale = this.halfH / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
      g.uAo.value.set(high ? 3.2 : 2.4, 0.35, projScale, high ? 64 : 40);
      g.uSlices.value = high ? 3 : 2; g.uSteps.value = high ? 5 : 4; g.uFrame.value = this.taa ? this.frame % 64 : 0;
      this.fullscreen(this.mGtao, this.aoRT);
      const b = this.mAoBlur.uniforms;
      b.tAo.value = this.aoRT.texture; b.tHalfDepth.value = this.halfDepthRT.texture; b.uSize.value.set(this.halfW, this.halfH);
      this.fullscreen(this.mAoBlur, this.aoBlurRT);
    }

    // ---- atmosphere (AP + AO) ----
    let cur = this.colorA;
    if (this._ensureAtmoMaterial()) {
      const a = this.mAtmo.uniforms;
      a.tColor.value = this.sceneRT.texture; a.tDepth.value = depthTex;
      a.tAo.value = aoOn ? this.aoBlurRT.texture : this._white; a.tHalfDepth.value = this.halfDepthRT.texture;
      a.uHalfSize.value.set(this.halfW, this.halfH);
      a.uAoStrength.value = aoOn ? (this.aoMode === 'high' ? 0.85 : 0.7) : 0;
      a.uApEnabled.value = this.debug === 'noap' ? 0 : 1;
      a.uDebug.value = this.debug === 'ao' ? 1 : 0;
      this.fullscreen(this.mAtmo, cur);
    } else {
      this.mCopy.uniforms.tSrc.value = this.sceneRT.texture;
      this.fullscreen(this.mCopy, cur);
    }

    // ---- hooks ----
    cur = this._runStage('volumetrics', cur);
    cur = this._runStage('afterAtmosphere', cur);

    // ---- TAA ----
    if (this.taa) cur = this._taa(cur, cam, depthTex);
    else this._taaReset = true;

    // ---- bloom ----
    const N = this.bloomLevels, low = this.postfx === 'low';
    let src = cur.texture, sw = W, sh = H;
    for (let i = 0; i < N; i++) {
      const m = low ? this.mBloomDown4 : this.mBloomDown;
      m.uniforms.tSrc.value = src; m.uniforms.uSrcTexel.value.set(1 / sw, 1 / sh);
      if (!low) m.uniforms.uKaris.value = i === 0 ? 1 : 0;
      this.fullscreen(m, this.bloomDown[i]);
      src = this.bloomDown[i].texture; sw = this.bloomDown[i].width; sh = this.bloomDown[i].height;
    }
    let small = this.bloomDown[N - 1];
    for (let i = N - 2; i >= 0; i--) {
      const u = this.mBloomUp.uniforms;
      u.tSmall.value = small.texture; u.tCur.value = this.bloomDown[i].texture;
      u.uSmallTexel.value.set(1 / small.width, 1 / small.height); u.uRadius.value = 1.0;
      this.fullscreen(this.mBloomUp, this.bloomUp[i]);
      small = this.bloomUp[i];
    }
    const bloomTex = (N > 1 ? this.bloomUp[0] : this.bloomDown[0]).texture;

    // ---- exposure ----
    const meterSrc = this.bloomDown[Math.min(3, N - 1)];
    this.mMeter.uniforms.tSrc.value = meterSrc.texture; this.mMeter.uniforms.uSrcSize.value.set(meterSrc.width, meterSrc.height);
    this.fullscreen(this.mMeter, this.meterRT);
    const prevE = this.expRT[this._expIndex], nextE = this.expRT[1 - this._expIndex];
    const ad = this.mAdapt.uniforms;
    ad.tMeter.value = this.meterRT.texture; ad.tPrev.value = prevE.texture;
    const hint = engine.env.exposure > 0 ? engine.env.exposure : 1;
    ad.uExp.value.set(hint, Math.min(dt, 0.25), this._exposureReset ? 1 : 0, 0.16 * this.exposureBias);
    this.fullscreen(this.mAdapt, nextE);
    this._expIndex = 1 - this._expIndex;
    this._exposureReset = false;
    this.exposureTexture = nextE.texture;

    // ---- hooks before tone mapping ----
    cur = this._runStage('beforeTonemap', cur);

    // ---- tone map + AA ----
    const scaleLow = (engine.pixelRatio || 1) / Math.min(window.devicePixelRatio || 1, 2) < 0.985;
    const fxaa = this.msaa === 0 && !this.taa && this.debug !== 'nofxaa';
    const cas = !fxaa && scaleLow && this.postfx !== 'low';
    const t = this.mTonemap.uniforms;
    t.tColor.value = cur.texture; t.tBloom.value = bloomTex; t.tExposure.value = nextE.texture;
    t.uBloom.value = this.debug === 'nobloom' ? 0 : this.bloomStrength;
    t.uBloomNorm.value = 1 / N;
    t.uManualExposure.value = this.manualExposure;
    t.uOperator.value = this.tonemapper === 'agx' ? 1 : 0;
    // night vision: slightly desaturated, cooler scotopic look (Purkinje) as the sun sets
    const night = engine.env.nightFactor || 0;
    t.uGrade.value.set(this.grade.saturation * (1 - 0.3 * night), this.grade.contrast, this.grade.vignette, this.grade.warmth * (1 - 1.6 * night));
    t.uResolution.value.set(W, H);
    t.uOutputLdrLuma.value = fxaa ? 1 : 0;
    t.uFrame.value = this.frame % 1024;
    if (fxaa || cas) {
      this.fullscreen(this.mTonemap, this.ldrRT);
      const m = fxaa ? this.mFxaa : this.mCas;
      m.uniforms.tSrc.value = this.ldrRT.texture; m.uniforms.uTexel.value.set(1 / W, 1 / H);
      if (cas) m.uniforms.uSharpness.value = 0.45;
      this.fullscreen(m, null);
    } else {
      this.fullscreen(this.mTonemap, null);
    }

    r.autoClear = prevAutoClear;
    r.setClearColor(this._clearColor, prevAlpha);
  }

  _taa(cur, cam, depthTex) {
    const W = this.width, H = this.height;
    // reset the history on camera cuts (teleports, view switches)
    const lp = this._taaLastPos || (this._taaLastPos = new THREE.Vector3(1e9, 0, 0));
    const lq = this._taaLastQuat || (this._taaLastQuat = new THREE.Quaternion());
    if (lp.distanceToSquared(cam.position) > 2500 || Math.abs(lq.dot(cam.quaternion)) < 0.94) this._taaReset = true;
    lp.copy(cam.position); lq.copy(cam.quaternion);
    const hist = (this.frame & 1) ? this.histA : this.histB, out = (this.frame & 1) ? this.histB : this.histA;
    const u = this.mTaa.uniforms;
    u.tCur.value = cur.texture; u.tHist.value = hist.texture; u.tDepth.value = depthTex;
    u.uInvProjU.value.copy(cam.projectionMatrixInverse);
    u.uCamWorld.value.copy(cam.matrixWorld);
    u.uPrevViewProj.value.copy(this._prevViewProj);
    u.uJitter.value.copy(this._ctx.jitter);
    u.uTexel.value.set(1 / W, 1 / H);
    u.uReset.value = this._taaReset ? 1 : 0;
    this.fullscreen(this.mTaa, out);
    this._taaReset = false;
    this._prevViewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return out;
  }

  dispose() {
    const all = [this.sceneRT, this.colorA, this.colorB, this.halfDepthRT, this.aoRT, this.aoBlurRT, this.ldrRT, this.histA, this.histB, this.meterRT, ...(this.expRT || []), ...(this.bloomDown || []), ...(this.bloomUp || [])];
    for (const t of all) t?.dispose();
    this.sceneRT?.depthTexture?.dispose();
    for (const m of [this.mHalfDepth, this.mGtao, this.mAoBlur, this.mAtmo, this.mBloomDown, this.mBloomDown4, this.mBloomUp, this.mMeter, this.mAdapt, this.mTonemap, this.mFxaa, this.mCas, this.mCopy, this.mTaa]) m?.dispose();
    this._quad.geometry.dispose(); this._white.dispose();
  }
}

export async function create(engine, { onProgress } = {}) {
  const p = new Pipeline(engine);
  onProgress?.(1);
  return p;
}
