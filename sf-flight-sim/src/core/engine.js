// Engine: renderer, scene, camera, main loop, system registry, shared services.
//
// System interface (all members optional except name):
//   {
//     name: 'terrain',
//     order: 500,                     // update order, see ORDER below
//     fixedUpdate(dt, simTime) {},    // fixed 120 Hz step, only while not paused
//     update(dt, t) {},               // once per rendered frame (dt real seconds, clamped)
//     afterRender(dt) {},             // after the frame was rendered
//     onResize(w, h, pixelRatio) {},  // drawing-buffer size in device pixels
//     dispose() {},
//   }

import * as THREE from 'three';
import { Emitter } from './events.js';
import { Settings } from './settings.js';
import { Input } from './input.js';
import { World } from './world.js';
import { TouchControls } from './touch.js';
import { env, sharedUniforms, syncSharedUniforms } from './env.js';

export const ORDER = {
  INPUT: 0,        // control mapping
  AIRCRAFT: 100,   // flight dynamics
  AIRCRAFT_VIS: 200,
  CAMERA: 300,
  ENV: 400,        // sky / sun / weather
  WORLD: 500,      // terrain / city / airport / landmarks streaming & animation
  EFFECTS: 600,    // water / clouds per-frame
  TRAFFIC: 650,
  AUDIO: 700,
  UI: 800,
};

export const FIXED_DT = 1 / 120;

export class Engine {
  constructor({ canvas, uiRoot, params = {} }) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.params = params;
    this.events = new Emitter();
    this.settings = new Settings(this.events);
    if (params.quality) this.settings.set('quality', params.quality);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,               // AA is done by the render pipeline (MSAA target / FXAA / SMAA)
      logarithmicDepthBuffer: true,   // 0.25 m .. 250 km in one depth buffer. ALL custom shaders must include logdepthbuf chunks.
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
      preserveDrawingBuffer: !!params.test,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping; // tone mapping happens in the post pipeline
    this.renderer.shadowMap.enabled = false;         // lighting system enables it
    this.renderer.info.autoReset = false;

    this.scene = new THREE.Scene();
    this.scene.name = 'world';
    // Main camera. Must stay a direct child of the scene root (world transform == local transform).
    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 250000);
    this.camera.position.set(0, 500, 0);
    this.scene.add(this.camera);

    this.env = env;
    this.sharedUniforms = sharedUniforms;
    this.world = new World(this);
    this.input = new Input(canvas);
    this.touch = new TouchControls(this);

    // Subsystem slots (assigned in main.js from each module's create()).
    this.data = null;       // src/data      -> world data (terrain, buildings, roads, ...)
    this.pipeline = null;   // render/pipeline -> { render(dt), ... }
    this.sky = null;        // render/sky
    this.clouds = null;     // render/clouds
    this.terrain = null;    // world/terrain
    this.water = null;      // world/water
    this.city = null;       // world/city
    this.landmarks = null;  // world/landmarks
    this.airport = null;    // world/airport
    this.traffic = null;    // world/traffic (cars, boats, AI aircraft)
    this.aircraft = null;   // aircraft manager (FDM + model)
    this.cameraRig = null;  // camera modes
    this.audio = null;
    this.ui = null;

    this.systems = [];
    this.time = { t: 0, dt: 0, simTime: 0, frame: 0, alpha: 0, paused: false, timeScale: 1 };
    this.stats = { fps: 60, frameMs: 16.7, cpuMs: 0 };
    this.ready = false;
    this.errors = [];
    this._acc = 0;
    this._last = 0;
    this._running = false;
    this._errCounts = new Map();

    this._dynScale = 1;            // adaptive resolution multiplier (0.6..1)
    this._perf = { acc: 0, n: 0 };
    this._resizeObs = new ResizeObserver(() => this.resize());
    this._resizeObs.observe(canvas);
    this.events.on('settings', ({ key }) => { if (key === 'renderScale' || key === 'quality') this.resize(); });
    this.resize();
  }

  addSystem(sys) {
    if (!sys) return sys;
    if (sys.order === undefined) sys.order = ORDER.WORLD;
    this.systems.push(sys);
    this.systems.sort((a, b) => a.order - b.order);
    if (sys.onResize) sys.onResize(this.width, this.height, this.pixelRatio);
    return sys;
  }

  removeSystem(sys) {
    const i = this.systems.indexOf(sys);
    if (i >= 0) this.systems.splice(i, 1);
  }

  getSystem(name) { return this.systems.find((s) => s.name === name) || null; }

  resize() {
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = this.params.test ? 1 : this.settings.get('renderScale') ?? 1;
    // Cap the drawing-buffer size per quality preset (Retina screens would otherwise render
    // 5+ MP with volumetric clouds), then apply the adaptive (frame-time driven) scale.
    const maxPx = this.params.test ? Infinity : this.settings.get('maxPixels') ?? 2.6e6;
    let pr = dpr * scale * (this.params.test ? 1 : this._dynScale);
    pr = Math.min(pr, Math.sqrt(maxPx / Math.max(1, cw * ch)));
    this.pixelRatio = Math.max(0.5, pr);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(cw, ch, false);
    this.camera.aspect = cw / Math.max(1, ch);
    this.camera.updateProjectionMatrix();
    this.width = Math.floor(cw * this.pixelRatio);
    this.height = Math.floor(ch * this.pixelRatio);
    sharedUniforms.uResolution.value.set(this.width, this.height);
    for (const s of this.systems) if (s.onResize) this._safe(s, 'onResize', this.width, this.height, this.pixelRatio);
    this.events.emit('resize', { width: this.width, height: this.height, pixelRatio: this.pixelRatio });
  }

  setPaused(p) {
    if (this.time.paused === p) return;
    this.time.paused = p;
    this.events.emit(p ? 'pause' : 'resume', {});
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._last = performance.now();
    const loop = (now) => {
      if (!this._running) return;
      requestAnimationFrame(loop);
      this.frame(now);
    };
    requestAnimationFrame(loop);
  }

  stop() { this._running = false; }

  frame(now) {
    const t0 = performance.now();
    let dt = (now - this._last) / 1000;
    this._last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.1);
    const time = this.time;
    time.dt = dt;
    time.t += dt;
    time.frame++;

    this.input.update();
    this.touch.update();

    if (!time.paused) {
      this._acc += dt * time.timeScale;
      let steps = 0;
      while (this._acc >= FIXED_DT && steps < 24) {
        for (const s of this.systems) if (s.fixedUpdate) this._safe(s, 'fixedUpdate', FIXED_DT, time.simTime);
        time.simTime += FIXED_DT;
        this._acc -= FIXED_DT;
        steps++;
      }
      if (steps >= 24) this._acc = 0;
    }
    time.alpha = this._acc / FIXED_DT;

    for (const s of this.systems) if (s.update) this._safe(s, 'update', dt, time.t);

    this.camera.updateMatrixWorld();
    syncSharedUniforms(this);

    this.renderer.info.reset();
    if (this.pipeline) this._safe(this.pipeline, 'render', dt);
    else this.renderer.render(this.scene, this.camera);

    for (const s of this.systems) if (s.afterRender) this._safe(s, 'afterRender', dt);
    this.input.endFrame();

    const cpu = performance.now() - t0;
    this.stats.cpuMs += (cpu - this.stats.cpuMs) * 0.05;
    this.stats.frameMs += (dt * 1000 - this.stats.frameMs) * 0.05;
    this.stats.fps = 1000 / this.stats.frameMs;
    this._adaptResolution(dt);
  }

  /** Keep the frame rate smooth: lower the render resolution when frames take > ~19.5 ms,
   *  raise it again when there is headroom. Evaluated every 2.5 s with hysteresis. */
  _adaptResolution(dt) {
    if (this.params.test || !this.ready || this.time.paused || document.hidden) { this._perf.acc = 0; this._perf.n = 0; return; }
    if (this.settings.get('adaptiveResolution') === false) {
      if (this._dynScale !== 1) { this._dynScale = 1; this.resize(); }
      return;
    }
    const p = this._perf;
    p.acc += dt; p.n++;
    if (p.acc < 2.5) return;
    const avgMs = (p.acc / p.n) * 1000;
    p.acc = 0; p.n = 0;
    if (avgMs > 19.5 && this._dynScale > 0.6) {
      this._dynScale = Math.max(0.6, this._dynScale - 0.1);
      this.resize();
    } else if (avgMs < 14.0 && this._dynScale < 1) {
      this._dynScale = Math.min(1, this._dynScale + 0.05);
      this.resize();
    }
    this.stats.dynScale = this._dynScale;
  }

  _safe(obj, method, a, b, c) {
    try {
      return obj[method](a, b, c);
    } catch (err) {
      const key = `${obj.name || '?'}.${method}`;
      const n = (this._errCounts.get(key) || 0) + 1;
      this._errCounts.set(key, n);
      if (n <= 3) {
        console.error(`[engine] ${key} threw`, err);
        this.errors.push({ where: key, message: String(err?.message || err), stack: err?.stack });
      }
      return undefined;
    }
  }
}
