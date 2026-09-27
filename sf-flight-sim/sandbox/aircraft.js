// Aircraft sandbox: ground + runway + the three models in a row (or one), control surfaces
// animated by a sine, gear cycling, lights, effect triggers; camera presets; manual mode.
//
//   sandbox/aircraft.html?manual=1&model=c172&cam=quarter&t=1.5&time=12
//   params: model=c172|b737|fa18|all  cam=quarter|side|front|rear|top|chase|close|under|cockpit|gear|tail
//           t=<anim seconds> anim=0|1 gear=<0..1> flaps=<deg> rpm=<0..1> ab=<0..1> time=<hour>
//           spd=<speedbrake> crash=1 dist=<camera distance factor> yaw=<deg> pitch=<deg>
//           cfg=0 → model default geometry instead of the flight configs (src/flight/aircraft-configs.js)
//           system=1  → runs the real aircraft + camera systems with a scripted flight (see below)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { AircraftVisual } from '../src/aircraft/visual.js';

const params = new URLSearchParams(location.search);
const P = (k, d) => (params.has(k) ? params.get(k) : d);
const N = (k, d) => (params.has(k) ? Number(params.get(k)) : d);

const ctx = createContext();
window.__ctx = ctx;
const { scene, renderer, camera } = ctx;
renderer.shadowMap.enabled = P('shadows', '1') !== '0';

// ------------------------------------------------------------------ environment (sandbox only)
const hour = N('time', 13);
const night = hour < 6.5 || hour > 19.8 ? 1 : hour < 7.5 ? 7.5 - hour : hour > 18.8 ? hour - 18.8 : 0;
const dayK = 1 - night;
const skyTop = new THREE.Color().setRGB(0.18, 0.38, 0.72).lerp(new THREE.Color(0.01, 0.015, 0.04), night);
const skyHor = new THREE.Color().setRGB(0.72, 0.82, 0.92).lerp(new THREE.Color(0.05, 0.06, 0.1), night);
scene.background = skyHor.clone().lerp(skyTop, 0.35);
scene.fog = new THREE.Fog(skyHor, 800, 6000);

// sky dome for reflections (PMREM)
{
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: skyTop }, hor: { value: skyHor }, ground: { value: new THREE.Color(0.22, 0.2, 0.17).multiplyScalar(0.2 + 0.8 * dayK) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'uniform vec3 top; uniform vec3 hor; uniform vec3 ground; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor * 0.8, ground, pow(-h, 0.35)); gl_FragColor = vec4(c * 1.4, 1.0); }',
  });
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  const sunBlob = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.85).multiplyScalar(40 * dayK) }));
  sunBlob.position.set(-50, 60, 40);
  skyScene.add(sunBlob);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(skyScene, 0.02).texture;
  scene.environmentIntensity = 0.8 * dayK + 0.08;
}

const sun = new THREE.DirectionalLight(0xfff1dd, 3.0 * dayK + 0.08);
sun.position.set(-60, 80, 50);
sun.castShadow = renderer.shadowMap.enabled;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 300 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(sun.target);
const hemi = new THREE.HemisphereLight(skyTop.clone().lerp(new THREE.Color(1, 1, 1), 0.3), 0x3b3325, 0.9 * dayK + 0.05);
scene.add(hemi);
ctx.env = { nightFactor: night, sun, hemi, sunDirection: sun.position.clone().normalize() };

// ground + runway
const groundMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.28, 0.33, 0.2), roughness: 0.95 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
{
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 2048;
  const g = c.getContext('2d');
  g.fillStyle = '#3d3f42';
  g.fillRect(0, 0, 256, 2048);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`;
    g.fillRect(Math.random() * 256, Math.random() * 2048, 2 + Math.random() * 6, 2 + Math.random() * 6);
  }
  g.fillStyle = '#e8e8e8';
  for (let y = 0; y < 2048; y += 128) g.fillRect(124, y, 8, 64);
  g.fillRect(6, 0, 5, 2048);
  g.fillRect(245, 0, 5, 2048);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(45, 1600), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  rw.rotation.x = -Math.PI / 2;
  rw.position.y = 0.02;
  rw.receiveShadow = true;
  scene.add(rw);
}

if (params.has('system')) runSystem();
else runModels();

async function runModels() {
// ------------------------------------------------------------------ models
// the flight agent's configs (wheel positions, gear height, eye) like the app uses; cfg=0 → defaults
let CONFIGS = null;
if (P('cfg', '1') !== '0') {
  try {
    CONFIGS = (await import('../src/flight/aircraft-configs.js')).AIRCRAFT ?? null;
  } catch {
    CONFIGS = null;
  }
}
const which = P('model', 'all');
const ids = which === 'all' ? ['c172', 'b737', 'fa18'] : which.split(',');
const row = [];
let xCursor = 0;
for (const id of ids) {
  let vis;
  try {
    vis = new AircraftVisual(ctx, id, CONFIGS?.[id] ?? null);
  } catch (err) {
    console.error(`[sandbox] ${id} failed`, err);
    continue;
  }
  const holder = new THREE.Group();
  const span = vis.info.wingspan;
  if (row.length) xCursor += span / 2 + 6;
  holder.position.set(xCursor, vis.info.gearHeight, 0);
  xCursor += span / 2;
  holder.add(vis.root);
  scene.add(holder);
  const state = {
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    flaps: 0,
    flapsAngle: 0,
    gearPosition: 1,
    gearDown: true,
    gearCompression: [0, 0, 0, 0, 0, 0],
    steering: 0,
    engineRpm: N('rpm', 0),
    throttle: N('rpm', 0),
    afterburner: N('ab', 0),
    speedbrake: N('spd', 0),
    groundSpeed: 0,
    onGround: true,
    crashed: params.has('crash'),
    lightsOn: true,
    aoa: 0,
  };
  row.push({ id, vis, holder, state });
}
// centre the row on x = 0
const shift = xCursor / 2;
for (const r of row) r.holder.position.x -= shift;

// ------------------------------------------------------------------ animation
const anim = P('anim', '1') !== '0';
let t0 = N('t', 0);
function animate(t) {
  for (const r of row) {
    const s = r.state;
    const maxFlap = r.vis.info.maxFlapDeg;
    if (anim) {
      s.surfaces.elevator = Math.sin(t * 1.3);
      s.surfaces.aileron = Math.sin(t * 1.7 + 1);
      s.surfaces.rudder = Math.sin(t * 1.1 + 2);
      s.flapsAngle = (0.5 - 0.5 * Math.cos(t * 0.6)) * maxFlap;
      s.gearPosition = r.vis.info.retractableGear ? Math.min(1, Math.max(0, 0.5 + 0.9 * Math.cos(t * 0.45))) : 1;
      s.steering = Math.sin(t * 0.9);
      s.speedbrake = Math.max(0, Math.sin(t * 0.5));
      s.afterburner = params.has('ab') ? N('ab', 0) : Math.max(0, Math.sin(t * 0.8));
      s.gearCompression.fill(0.05 + 0.05 * Math.sin(t * 2));
    }
    if (params.has('gear')) s.gearPosition = N('gear', 1);
    if (params.has('flaps')) s.flapsAngle = N('flaps', 0);
    if (params.has('elev')) s.surfaces.elevator = N('elev', 0);
    if (params.has('ail')) s.surfaces.aileron = N('ail', 0);
    if (params.has('rud')) s.surfaces.rudder = N('rud', 0);
    s.gearDown = s.gearPosition > 0.5;
    s.onGround = s.gearPosition > 0.99;
  }
}

// ------------------------------------------------------------------ camera presets
const target = row.length === 1 ? row[0] : row[Math.floor(row.length / 2)];
function setCam(name) {
  const r = target;
  const R = r.vis.info.radius;
  const k = N('dist', 1);
  const c = r.holder.position.clone();
  const presets = {
    quarter: [-1.25, 0.45, -1.35],
    side: [-2.1, 0.12, 0],
    front: [0, 0.18, -2.2],
    rear: [0, 0.35, 2.2],
    top: [0.01, 2.6, 0.2],
    chase: [0, 0.4, 2.0],
    close: [-0.55, 0.2, -0.75],
    under: [-0.9, -0.12, -0.9],
    gear: [-0.8, -0.05, -0.35],
    tail: [-0.7, 0.3, 1.1],
    row: [-0.2, 0.9, -4.5],
    rearq: [1.3, 0.5, 1.4],
  };
  if (name === 'cockpit') {
    const eye = r.vis.info.cockpitEye.clone();
    camera.position.copy(r.holder.localToWorld(eye));
    camera.near = 0.05;
    camera.fov = r.vis.info.cockpitFov;
    const look = r.holder.localToWorld(eye.clone().add(new THREE.Vector3(0, -0.12, -1)));
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    return;
  }
  const off = new THREE.Vector3(...(presets[name] ?? presets.quarter)).multiplyScalar(R * k);
  if (name === 'row') off.set(0, 0.25 * xCursor, -0.9 * xCursor);
  const yaw = (N('yaw', 0) * Math.PI) / 180;
  off.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  off.y += (N('pitch', 0) / 45) * off.length();
  camera.position.copy(c).add(off);
  camera.position.y = Math.max(camera.position.y, 0.3);
  camera.near = 0.1;
  camera.fov = N('fov', 40);
  camera.updateProjectionMatrix();
  const look = c.clone();
  if (name === 'gear') look.y -= r.vis.info.gearHeight * 0.6;
  camera.lookAt(look);
}
setCam(P('cam', 'quarter'));

// ------------------------------------------------------------------ loop
const info = document.getElementById('info');
let time = t0;
const dbSize = new THREE.Vector2();
startLoop(ctx, [
  {
    update(dt) {
      time += dt;
      animate(time);
      renderer.getDrawingBufferSize(dbSize);
      for (const r of row) r.vis.update(r.state, dt, { night, viewportHeight: dbSize.y, cockpitView: P('cam') === 'cockpit' });
    },
  },
]);
setInterval(() => {
  const i = renderer.info.render;
  info.textContent = `${ids.join(' ')}  calls ${i.calls}  tris ${i.triangles}`;
}, 500);
window.__sb = { ctx, row, setCam, animate, THREE };
}

// ====================================================================================
// SYSTEM mode: the real aircraft + camera systems with a scripted flight
// ====================================================================================
async function runSystem() {
  const { init: initAircraft } = await import('../src/aircraft/index.js');
  const { init: initCamera } = await import('../src/camera/index.js');
  const id = P('model', 'c172');
  const sc = P('sc', 'circuit');
  let config = null;
  try {
    config = (await import('../src/flight/aircraft-configs.js')).AIRCRAFT?.[id] ?? null;
  } catch {
    config = null;
  }
  // world: flat land, water east of x = 400 (for ditching), a runway surface along -Z
  ctx.world.terrain = {
    getHeight: () => 0,
    isWater: (x) => x > 400,
    bounds: { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 },
  };
  ctx.world.addSurface({ name: 'runway', sample: (x, z) => (Math.abs(x) < 22 && Math.abs(z) < 800 ? { height: 0, type: 'runway', friction: 0.8 } : null) });
  // a building to test camera obstacle avoidance
  const bx = N('bx', 1e9);
  ctx.world.addObstacle({ name: 'box', test: (x, y, z, r) => (Math.abs(x - bx) < 15 + r && y < 60 + r && Math.abs(z + 300) < 15 + r ? { name: 'box' } : null) });
  if (bx < 1e8) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(30, 60, 30), new THREE.MeshStandardMaterial({ color: 0x8899aa }));
    b.position.set(bx, 30, -300);
    scene.add(b);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: 0x1d3a4a, roughness: 0.15, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(400 + 10000, 0.03, 0);
  scene.add(water);
  ctx.settings.set('fog', N('fog', 0.3));

  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const state = makeState();
  function makeState() {
    return {
      position: V3(0, 0, 0), quaternion: new THREE.Quaternion(), velocity: V3(0, 0, 0), angularVelocity: V3(0, 0, 0),
      airspeed: 0, ias: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0, heading: 0, pitch: 0, roll: 0,
      aoa: 3, sideslip: 0, gForce: 1, throttle: 0, engineRpm: 0.3, afterburner: 0, flaps: 0, flapsAngle: 0, gearDown: true,
      gearPosition: 1, gearCompression: [0.04, 0.04, 0.04, 0.04], steering: 0, brake: 0, speedbrake: 0,
      surfaces: { elevator: 0, aileron: 0, rudder: 0 }, onGround: true, groundType: 'runway', scraping: false, stall: false,
      stallWarning: false, crashed: false, crashReason: null, lightsOn: true, time: 0,
    };
  }
  const fake = { heading: 0, pitch: 0, bank: 0, speed: 0, t: 0 };
  const sim = {
    state,
    reset() {
      Object.assign(fake, { heading: 0, pitch: 0, bank: 0, speed: 0, t: 0 });
      Object.assign(state, makeState());
    },
    update(dt) {
      fake.t += dt;
      scenario(sc, fake, state, dt);
    },
  };
  ctx.aircraft = { id, config, sim, state };
  sim.reset();
  scenario(sc, fake, state, 0);
  ctx.bus.on('sim:pause', () => (ctx.paused = true));
  ctx.bus.on('sim:resume', () => (ctx.paused = false));
  const aircraftSys = await initAircraft(ctx);
  const cameraSys = await initCamera(ctx);
  const tick = (dt) => {
    ctx.time.dt = dt;
    ctx.time.elapsed += dt;
    ctx.time.frame++;
    if (!ctx.paused) sim.update(dt);
    const sdt = ctx.paused ? 0 : dt;
    aircraftSys.update(sdt, ctx);
    cameraSys.update(sdt, ctx);
  };
  // pre-roll the scenario (no rendering): t=<seconds>
  const pre = N('t', 0);
  for (let i = 0; i < Math.round(pre * 30); i++) tick(1 / 30);
  if (params.has('cam')) ctx.bus.emit('camera:set', { mode: P('cam') });
  startLoop(ctx, [{ update: () => {} }], { before: (dt) => tick(dt) });
  window.__sb = {
    ctx, state, sim, fake, tick,
    advance(sec, dt = 1 / 30) { for (let i = 0; i < Math.round(sec / dt); i++) tick(dt); },
    replay() { ctx.bus.emit('camera:set', { mode: 'replay' }); },
    key(code, shift = false) { window.dispatchEvent(new KeyboardEvent('keydown', { code, shiftKey: shift })); },
    effect(kind) { ctx.aircraftVisual.effects.trigger(kind, state); },
  };
  setInterval(() => {
    const i = renderer.info.render;
    document.getElementById('info').textContent = `${id} ${sc} t=${fake.t.toFixed(1)} cam=${ctx.cameraMode}  calls ${i.calls}  tris ${i.triangles}`;
  }, 500);
}

// Kinematic scripted flights (heading 0 = north = -Z). Integrates fake.{speed, heading, pitch, bank}.
function scenario(name, f, st, dt) {
  const g = 9.81;
  const t = f.t;
  const onGroundY = st.gearHeight ?? 1.3;
  const gh = ctx.aircraftVisual?.info?.gearHeight ?? 1.3;
  let alt = st.position.y;
  let throttle = 0.8;
  st.scraping = false;
  st.speedbrake = 0;
  switch (name) {
    case 'taxi': {
      f.speed = Math.min(8, f.speed + dt * 1.5);
      f.bank = 0;
      f.heading += Math.sin(t * 0.3) * 0.15 * dt;
      st.steering = Math.sin(t * 0.3);
      alt = gh;
      st.onGround = true;
      throttle = 0.25;
      break;
    }
    case 'circuit': {
      if (t < 14) {
        f.speed = Math.min(60, f.speed + dt * 3.2);
        st.onGround = f.speed < 30 || alt < gh + 0.05;
        const climb = f.speed > 30 ? Math.min(1, (f.speed - 30) / 6) * 0.08 : 0;
        f.pitch = climb;
        alt = Math.max(gh, alt + Math.sin(climb) * f.speed * dt);
        f.bank = 0;
      } else {
        st.onGround = false;
        f.pitch = 0.06;
        alt += Math.sin(f.pitch) * f.speed * dt;
        f.bank = Math.min(0.45, (t - 14) * 0.15);
      }
      st.gearPosition = t > 16 ? Math.max(0, 1 - (t - 16) / 6) : 1;
      st.flapsAngle = t < 16 ? 10 : 0;
      break;
    }
    case 'land': {
      // 3° approach, touchdown near z = 0 at t ≈ 8 s, then roll-out with spoilers/reverse
      const vApp = 38;
      if (!f.init) {
        f.init = true;
        f.speed = vApp;
        st.onGround = false;
        st.position.set(0, gh + 8 * vApp * Math.tan(0.052), 8 * vApp);
      }
      if (!st.onGround) {
        f.pitch = -0.052 + 0.07;
        alt = st.position.y - Math.tan(0.052) * f.speed * dt;
        if (alt <= gh) {
          alt = gh;
          st.onGround = true;
          ctx.bus.emit('aircraft:touchdown', { verticalSpeed: -1.8, groundSpeed: f.speed, runway: '28R' });
        }
      } else {
        f.pitch = 0;
        alt = gh;
        f.speed = Math.max(0, f.speed - dt * 2.5);
        st.speedbrake = 1;
      }
      st.flapsAngle = 30;
      st.gearPosition = 1;
      throttle = st.onGround ? 0.05 : 0.35;
      break;
    }
    case 'crash': {
      if (!f.init) {
        f.init = true;
        f.speed = 55;
        st.position.set(0, 160, 600);
        st.onGround = false;
      }
      if (!st.crashed) {
        f.pitch = t > 3 ? -Math.min(0.55, (t - 3) * 0.3) : 0;
        f.bank = t > 3 ? Math.min(0.8, (t - 3) * 0.4) : 0;
        alt = st.position.y + Math.sin(f.pitch) * f.speed * dt;
        if (alt <= 2) {
          alt = 1.5;
          st.crashed = true;
          st.crashReason = 'Crashed into terrain';
          f.speed = 0;
        }
      } else alt = st.position.y;
      throttle = st.crashed ? 0 : 0.9;
      break;
    }
    case 'ditch': {
      if (!f.init) {
        f.init = true;
        f.speed = 40;
        f.heading = Math.PI / 2; // east, toward the water
        st.position.set(200, 60, -100);
        st.onGround = false;
      }
      if (!st.crashed) {
        f.pitch = -0.12;
        alt = st.position.y + Math.sin(f.pitch) * f.speed * dt;
        if (alt <= 0.6 && st.position.x > 400) {
          alt = 0.4;
          st.crashed = true;
          st.crashReason = 'Ditched in the Bay';
          f.speed = 0;
        }
      } else alt = st.position.y;
      break;
    }
    case 'pull': {
      if (!f.init) {
        f.init = true;
        f.speed = 190;
        st.position.set(0, 900, 800);
      }
      st.onGround = false;
      st.gearPosition = 0;
      const pull = 0.5 + 0.5 * Math.sin(t * 0.5);
      f.pitch += pull * 0.35 * dt;
      alt = st.position.y + Math.sin(f.pitch) * f.speed * dt;
      st.gForce = 1 + pull * 5.5;
      st.aoa = 4 + pull * 16;
      st.afterburner = pull > 0.6 ? 1 : 0;
      throttle = 1;
      break;
    }
    case 'contrail': {
      if (!f.init) {
        f.init = true;
        f.speed = 230;
        st.position.set(0, 9500, 0);
      }
      st.onGround = false;
      st.gearPosition = 0;
      f.bank = 0.25 * Math.sin(t * 0.2);
      alt = st.position.y;
      throttle = 0.85;
      break;
    }
    case 'scrape': {
      if (!f.init) {
        f.init = true;
        f.speed = 45;
      }
      st.onGround = true;
      st.gearPosition = 0;
      st.scraping = f.speed > 2;
      f.speed = Math.max(0, f.speed - dt * 3);
      alt = gh * 0.45;
      throttle = 0;
      break;
    }
    default:
      break;
  }
  void onGroundY;
  if (!st.crashed) {
    const turnRate = f.speed > 5 && !st.onGround ? (g * Math.tan(f.bank)) / f.speed : 0;
    f.heading += turnRate * dt;
  }
  const dir = new THREE.Vector3(Math.sin(f.heading) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.heading) * Math.cos(f.pitch));
  st.velocity.copy(dir).multiplyScalar(st.crashed ? 0 : f.speed);
  st.position.x += st.velocity.x * dt;
  st.position.z += st.velocity.z * dt;
  st.position.y = alt;
  const aoa = st.onGround ? 0 : (st.aoa ?? 3) * (Math.PI / 180);
  if (!st.crashed) st.quaternion.setFromEuler(new THREE.Euler(f.pitch + aoa, -f.heading, -f.bank, 'YXZ'));
  st.airspeed = st.ias = st.groundSpeed = f.speed;
  st.heading = ((f.heading * 180) / Math.PI + 360) % 360;
  st.roll = (f.bank * 180) / Math.PI;
  st.pitch = (f.pitch * 180) / Math.PI;
  st.altitudeMSL = st.position.y;
  st.altitudeAGL = st.position.y - gh;
  st.throttle = throttle;
  st.engineRpm = st.crashed ? 0 : 0.25 + 0.75 * throttle;
  st.gearDown = st.gearPosition > 0.5;
  st.gearCompression.fill(st.onGround && st.gearPosition > 0.9 ? 0.05 : 0);
  st.surfaces.aileron = Math.sin(t * 0.8) * 0.3;
  st.surfaces.elevator = f.pitch > 0.05 ? 0.3 : 0;
  st.surfaces.rudder = 0;
  st.time = t;
}
