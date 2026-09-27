// Renderer, camera, HDR post-processing and the adaptive 2K quality scaler.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp } from './util.js';

export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', logarithmicDepthBuffer: true, stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.domElement.id = 'view';
document.body.prepend(renderer.domElement);

export const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 160000);
camera.rotation.order = 'YXZ';

/* Quality levels. The backbuffer is always rendered at QHD height (1440 lines) on level 0, whatever the window size;
   the scaler steps down when the GPU cannot hold a smooth frame rate. */
export const quality = {
  level: 0, auto: true,
  lines: [1440, 1080, 810],
  samples: [4, 2, 0],
  shadow: [2048, 2048, 1024],
  cloudRes: [0.5, 0.35, 0.25],
  cloudSteps: [48, 32, 20],
  detail: [1, 0.8, 0.6],            // draw-distance factor for small objects
  ema: 16, slow: 0, fast: 0,
};

/* HDR post chain: multisampled half-float scene target (with a depth texture for clouds / effects),
   bloom, then ACES tone mapping + sRGB in the output pass. */
function makeTarget(w, h, samples) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
  return rt;
}
export const post = { composer: null, bloom: null, target: null, extraPasses: [] };
function buildComposer() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (post.target) post.target.dispose();
  post.target = makeTarget(size.x, size.y, quality.samples[quality.level]);
  const c = new EffectComposer(renderer, post.target);
  c.setPixelRatio(1);
  c.renderToScreen = true;
  c.addPass(new RenderPass(scene, camera));
  for (const p of post.extraPasses) c.addPass(p);
  post.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.16, 0.5, 0.75);
  c.addPass(post.bloom);
  c.addPass(new OutputPass());
  post.composer = c;
  c.setSize(size.x, size.y);
}
export function addPostPass(pass) { post.extraPasses.push(pass); if (post.composer) buildComposer(); }

let lastW = 0, lastH = 0, lastLevel = -1;
export function resize(force) {
  const w = innerWidth, h = innerHeight;
  if (!force && w === lastW && h === lastH && lastLevel === quality.level) return;
  lastW = w; lastH = h;
  const ratio = clamp(quality.lines[quality.level] / Math.max(1, h), 0.5, 3);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (lastLevel !== quality.level || !post.composer) { lastLevel = quality.level; buildComposer(); }
  else { const s = renderer.getDrawingBufferSize(new THREE.Vector2()); post.composer.setSize(s.x, s.y); }
  for (const f of resizeHooks) f();
}
export const resizeHooks = [];
addEventListener('resize', () => resize());

/** frame-time watchdog: lower the quality level after sustained slow frames, raise it after sustained fast ones */
export function trackFrameTime(ms, dt, onChange) {
  quality.ema += (ms - quality.ema) * 0.05;
  if (!quality.auto) return;
  if (quality.ema > 45 && quality.level < 2) { quality.slow += dt; if (quality.slow > 4) { quality.level++; quality.slow = 0; resize(true); onChange && onChange(quality.level); } }
  else quality.slow = 0;
}

export function render() { post.composer.render(); }
export { THREE };
