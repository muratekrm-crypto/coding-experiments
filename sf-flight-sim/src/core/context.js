// Engine context shared by every system. See CONTRACTS.md for the full contract.
import * as THREE from 'three';
import { EventBus } from './bus.js';
import { World } from './world.js';
import { createSettings } from './settings.js';
import { dataUrl, loadBinary, loadJSON, loadImageBitmap, loadImagePixels } from './data.js';

const QUALITY_PIXEL_CAP = { low: 1, medium: 1.25, high: 2 };

/**
 * Creates renderer + scene + camera + shared services.
 * The renderer uses a LOGARITHMIC depth buffer (0.05 m cockpit detail to 100 km vistas):
 * polygonOffset does nothing — use applyDepthBias() from ./depth.js — and custom ShaderMaterials
 * must include the logdepthbuf chunks (see CONTRACTS.md).
 */
export function createContext({ canvas, container = document.body } = {}) {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block';
    container.appendChild(canvas);
  }
  const bus = new EventBus();
  const settings = createSettings(bus);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    logarithmicDepthBuffer: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PIXEL_CAP[settings.quality] ?? 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // the env system owns exposure/tone mapping
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = settings.quality !== 'low';
  renderer.shadowMap.type = THREE.PCFShadowMap; // r186: PCFSoftShadowMap was removed

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ec5e8);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 150000);
  camera.position.set(0, 50, 200);
  scene.add(camera); // camera-attached objects (cockpit glass, particles) can be parented to it

  const ctx = {
    THREE,
    canvas,
    renderer,
    scene,
    camera,
    bus,
    settings,
    world: new World(),
    /** @type {null | {id:string, config:object, sim:object, state:object}} player aircraft (main.js) */
    aircraft: null,
    /** @type {null | object} set by the aircraft system: { holder, info:{cockpitEye, …}, … } */
    aircraftVisual: null,
    /** @type {null | object} set by main.js: flight input { controls, update, bindings, … } */
    input: null,
    /** @type {null | object} set by the env system (sun, nightFactor, fogUniforms, …) */
    env: null,
    /** @type {null | object} set by the airports system ({ RUNWAYS, SPAWNS, towerCab, … }) */
    airports: null,
    /** @type {null | object} set by the landmarks system ({ bridgePaths, … }) */
    landmarks: null,
    /** @type {null | object} set by the ui system (debug/scripting handle) */
    ui: null,
    cameraMode: 'chase',
    paused: false,
    manual: false, // true in deterministic test mode (?manual=1): no rAF loop, frames are driven by tests
    time: { elapsed: 0, dt: 0, frame: 0 },
    fps: 0,
    /** Data file helpers (see ./data.js) — never fetch public/data directly. */
    data: { url: dataUrl, binary: loadBinary, json: loadJSON, bitmap: loadImageBitmap, pixels: loadImagePixels },
    dataUrl,
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    bus.emit('viewport:resize', { width: w, height: h, pixelRatio: renderer.getPixelRatio() });
  };
  window.addEventListener('resize', onResize);
  onResize();

  return ctx;
}

/**
 * Frame loop for sandboxes. systems: array of { update?(dt, ctx) } called in order every frame.
 * With `?manual=1` in the URL no requestAnimationFrame loop runs; instead tests call
 * `await window.__frame(n = 1, dt = 1/60)` which updates + renders n frames deterministically.
 */
export function startLoop(ctx, systems, { before, after, manual } = {}) {
  manual ??= new URLSearchParams(location.search).has('manual');
  ctx.manual = manual;
  const tick = (dt) => {
    ctx.time.dt = dt;
    ctx.time.elapsed += dt;
    ctx.time.frame++;
    before?.(dt);
    for (const s of systems) s?.update?.(dt, ctx);
    after?.(dt);
    ctx.renderer.render(ctx.scene, ctx.camera);
  };
  window.__frame = async (n = 1, dt = 1 / 60) => {
    for (let i = 0; i < n; i++) tick(dt);
    return ctx.time.frame;
  };
  if (manual) return () => {};
  let last = performance.now();
  let raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    tick(dt);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
