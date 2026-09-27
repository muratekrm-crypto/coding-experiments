// Engine context shared by every system. See CONTRACTS.md for the full contract.
import * as THREE from 'three';
import { EventBus } from './bus.js';
import { World } from './world.js';
import { createSettings } from './settings.js';

/**
 * Creates renderer + scene + camera + shared services.
 * NOTE: logarithmicDepthBuffer is ON (the world spans 0.1 m cockpit detail to 60 km vistas).
 * Custom ShaderMaterials must include the logdepthbuf chunks (see CONTRACTS.md).
 */
export function createContext({ canvas, container = document.body } = {}) {
  if (!canvas) {
    canvas = document.createElement('canvas');
    container.appendChild(canvas);
  }
  const bus = new EventBus();
  const settings = createSettings(bus);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    logarithmicDepthBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.quality === 'high' ? 2 : 1.25));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = settings.quality !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ec5e8);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 120000);
  camera.position.set(0, 50, 200);
  scene.add(camera); // so cockpit-attached HUD meshes etc. can be parented to the camera

  const ctx = {
    THREE,
    canvas,
    renderer,
    scene,
    camera,
    bus,
    settings,
    world: new World(),
    /** @type {null | {id:string, config:object, sim:object, state:object}} set by main.js */
    aircraft: null,
    /** @type {null | {controls:object, update(dt:number):void, bindings:object[]}} set by main.js */
    input: null,
    /** @type {null | {sun: THREE.DirectionalLight, sunDirection: THREE.Vector3}} set by env system */
    env: null,
    cameraMode: 'chase',
    paused: false,
    time: { elapsed: 0, dt: 0, frame: 0 },
    /** URL of a file in public/data (works in dev, in builds and under any base path). */
    dataUrl(name) {
      return `${import.meta.env?.BASE_URL ?? './'}data/${name}`;
    },
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    bus.emit('viewport:resize', { width: w, height: h });
  };
  window.addEventListener('resize', onResize);
  onResize();

  return ctx;
}

/**
 * Simple frame loop for sandboxes and main.js.
 * systems: array of { update?(dt, ctx) } called in order every frame.
 */
export function startLoop(ctx, systems, { before, after } = {}) {
  let last = performance.now();
  let raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    ctx.time.dt = dt;
    ctx.time.elapsed += dt;
    ctx.time.frame++;
    before?.(dt);
    for (const s of systems) s?.update?.(dt, ctx);
    after?.(dt);
    ctx.renderer.render(ctx.scene, ctx.camera);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
