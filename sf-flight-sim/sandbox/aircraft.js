// Aircraft sandbox (early model viewer). URL params:
//   model=c172|b737|fa18   view=front3q|rear3q|side|top|front|below|nose|tail   manual=1
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import { buildModel } from '../src/aircraft/models/index.js';

const params = new URLSearchParams(location.search);
const ctx = createContext();
window.__ctx = ctx;
const { scene, camera, renderer } = ctx;
scene.background = new THREE.Color(0x9ec5e8);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a5348, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.0);
sun.position.set(-30, 50, -20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
sun.shadow.bias = -0.0005;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const id = params.get('model') ?? 'c172';
const t0 = performance.now();
const model = buildModel(id, { quality: params.get('quality') ?? 'high', renderer });
const buildMs = performance.now() - t0;
window.__model = model;
const holder = new THREE.Group();
holder.position.y = model.fit.gearHeight;
holder.add(model.group);
scene.add(holder);

const R = model.info.radius;
const views = {
  front3q: [-1.1, 0.35, -1.25],
  rear3q: [1.2, 0.45, 1.2],
  side: [1.8, 0.12, 0.0],
  top: [0.01, 2.2, 0.01],
  front: [0, 0.12, -1.8],
  below: [0.6, -0.3, -1.0],
  nose: [-0.45, 0.12, -0.85],
  tail: [0.6, 0.2, 0.75],
};
const v = views[params.get('view') ?? 'front3q'] ?? views.front3q;
const dist = Number(params.get('dist') ?? 1.6);
camera.position.set(v[0] * R * dist, model.fit.gearHeight + v[1] * R * dist, v[2] * R * dist);
const target = new THREE.Vector3(0, model.fit.gearHeight * 0.8, params.get('view') === 'nose' ? -R * 0.5 : params.get('view') === 'tail' ? R * 0.6 : 0);
camera.lookAt(target);
camera.fov = Number(params.get('fov') ?? 45);
camera.near = 0.05;
camera.updateProjectionMatrix();
if (camera.position.y < 0.3) camera.position.y = 0.3;
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(target);
controls.update();

const vs = {
  surfaces: { elevator: 0, aileron: 0, rudder: 0 },
  flapsAngle: Number(params.get('flaps') ?? 0),
  gearPosition: Number(params.get('gear') ?? 1),
  gearCompression: [0, 0, 0],
  steering: 0,
  speedbrake: Number(params.get('sb') ?? 0),
  engineRpm: Number(params.get('rpm') ?? 0),
  afterburner: Number(params.get('ab') ?? 0),
  onGround: true,
  groundSpeed: 0,
};
const hud = document.getElementById('hud');
hud.textContent = `${id}  build ${buildMs.toFixed(0)} ms  tris ${(model.body.geometry.index.count / 3) | 0}`;
const anim = params.has('anim');
startLoop(ctx, [
  {
    update(dt) {
      const t = ctx.time.elapsed;
      if (anim) {
        vs.surfaces.elevator = Math.sin(t * 1.3);
        vs.surfaces.aileron = Math.sin(t * 0.9);
        vs.surfaces.rudder = Math.sin(t * 0.7);
        vs.steering = Math.sin(t * 0.5);
      }
      model.animate(vs, dt);
      controls.update();
    },
  },
]);
