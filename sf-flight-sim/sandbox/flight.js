// Flight-model sandbox: the real flight model + input on the mock test world (runway, grass,
// water, a tower), a debug airframe built from the config (fuselage, wings, gear legs at the
// physics wheel positions, hard points, collision spheres), a HUD with every state field and a
// strip chart of the last 60 s.
//
// URL params (all optional):
//   aircraft=c172|b737|fa18      scenario=free|takeoff|landing|flare|lowpass|crosswind|stall|cruise|rto|taxi
//   flare=<s> (scenario=flare: a stabilised 3° approach is flown to the flare height flareAt=<m>
//   (default C172 4 m, jets 8 m), then S is held this long on the keyboard and released, throttle
//   idle (power=1: approach power kept) — the assist's flare law does the rest)
//   passAt=<m> release=1 (scenario=lowpass: gear down at 1.3 Vref with level-flight power, a −2 m/s
//   descent from 40 m to passAt (default 8 m) over the runway, held there with the stick — or
//   released there with release=1: the flare law must not land it)
//   wind=<kt> windFrom=<deg>     assist=0|1     view=chase|side|front|top|wheel
//   t=<seconds to pre-simulate>  debug=0 (hide hard points/spheres)   manual=1 (tests drive frames)
// Test hooks: window.__flight = { sim, state, input, controls, advance(seconds), reset(), events }
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { applyDepthBias } from '../src/core/depth.js';
import { AIRCRAFT, createFlightSim, createInput } from '../src/flight/index.js';
import { createMockWorld } from '../src/flight/testing/mock-world.js';

const P = new URLSearchParams(location.search);
const num = (k, d) => (P.has(k) && P.get(k) !== '' ? Number(P.get(k)) : d);
const KT = 0.514444;
const FPM = 0.00508;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

const aircraftId = AIRCRAFT[P.get('aircraft')] ? P.get('aircraft') : 'c172';
const scenario = P.get('scenario') ?? 'free';
const cfg = AIRCRAFT[aircraftId];

// ---- engine context, world, flight model ---------------------------------------------------
const ctx = createContext();
window.__ctx = ctx;
const { scene, camera, renderer, bus, settings } = ctx;
settings.flightAssist = P.get('assist') !== '0';
settings.wind = { speedKt: num('wind', scenario === 'crosswind' ? 8 : 0), fromDeg: num('windFrom', 14) };
settings.invertPitch = false;

const world = createMockWorld({ runwayHeading: 284 });
const rw = world.runway;
const sim = createFlightSim({ config: cfg, world, bus, settings });
const state = sim.state;
ctx.aircraft = { id: aircraftId, config: cfg, sim, state };
const input = createInput(ctx);
ctx.input = input;

const events = [];
for (const type of ['aircraft:touchdown', 'aircraft:gear', 'aircraft:flaps', 'aircraft:stall']) {
  bus.on(type, (p) => events.push({ t: +state.time.toFixed(2), type, ...p, runway: p?.runway?.id }));
}

// ---- scenarios (scripted pilots) -------------------------------------------------------------
const along = (x, z) => x * rw.dir.x + z * rw.dir.z;
const cross = (x, z) => x * -rw.dir.z + z * rw.dir.x;
const spawnAlong = (d, extra = {}) => ({ id: 'sandbox', x: rw.dir.x * d, z: rw.dir.z * d, alt: rw.elevation, heading: rw.heading, onGround: true, speed: 0, flaps: 1, gearDown: true, throttle: 0, ...extra });

function spawnFor(name) {
  switch (name) {
    case 'flare':
    case 'landing': {
      const d = 3500; // m before the runway start, on a 3° path aiming 300 m in
      const alt = rw.elevation + (d + 300) * Math.tan(3 * DEG) + cfg.gearHeight;
      return spawnAlong(-d, { onGround: false, alt, speed: (cfg.vSpeeds.vref + 8) * KT, flaps: 3, gearDown: true });
    }
    case 'lowpass':
      return spawnAlong(-1200, { onGround: false, alt: rw.elevation + 40 + cfg.gearHeight, speed: 1.3 * cfg.vSpeeds.vref * KT, flaps: 1, gearDown: true });
    case 'stall':
    case 'cruise':
      return { id: 'sandbox', x: -4000, z: -6000, alt: 1500, heading: 90, onGround: false, speed: (scenario === 'stall' ? cfg.vSpeeds.stallClean * 1.5 : cfg.spawnSpeeds.cruise * 1.1) * KT, flaps: 0, gearDown: false };
    case 'rto':
      return spawnAlong(45, { flaps: 1 });
    case 'taxi':
      return spawnAlong(45, { flaps: 0 });
    default:
      return spawnAlong(45);
  }
}

const pilot = { phase: 'start', thr: 0, vr: cfg.vSpeeds.vr * KT, thetaDes: 0 };
const c = input.controls;

function autopilot() {
  const st = state;
  if (st.crashed) return;
  const agl = st.altitudeAGL;
  switch (scenario) {
    case 'takeoff':
    case 'crosswind': {
      c.throttle = 1;
      c.yaw = 0;
      c.roll = st.onGround ? 0 : clamp(-st.roll * 0.05, -1, 1);
      const target = aircraftId === 'c172' ? 8 : 12;
      c.pitch = st.ias > pilot.vr ? clamp((target - st.pitch) * 0.1 - st.angularVelocity.x * 0.4, -1, 1) : 0;
      if (!st.onGround && agl > 30) c.gearDown = false;
      if (agl > 150) c.flapsDetent = 0;
      break;
    }
    case 'rto': {
      // accelerate, abort at 0.9 Vr: idle, max brakes, speedbrakes
      if (pilot.phase === 'start' && st.ias > 0.9 * pilot.vr) pilot.phase = 'abort';
      c.throttle = pilot.phase === 'abort' ? 0 : 1;
      c.brake = pilot.phase === 'abort' ? 1 : 0;
      c.speedbrake = pilot.phase === 'abort' ? 1 : 0;
      c.pitch = pilot.phase === 'abort' ? -0.2 : 0;
      break;
    }
    case 'taxi': {
      // taxi at ~8 m/s and turn left off the runway after 10 s
      c.throttle = st.groundSpeed < 7 ? (aircraftId === 'c172' ? 0.35 : 0.3) : 0;
      c.brake = st.groundSpeed > 9 ? 0.3 : 0;
      c.yaw = st.time > 10 && st.time < 16 ? -0.8 : 0;
      break;
    }
    case 'lowpass': {
      // level-flight power from the spawn; descend at −2 m/s to passAt, hold it with the stick (or
      // let go once there with release=1); wings level on the centreline
      pilot.thrLp ??= st.throttle;
      c.throttle = pilot.thrLp;
      const y = st.position.y - rw.elevation - cfg.gearHeight;
      const target = num('passAt', 8);
      if (pilot.phase !== 'released') {
        const vsCmd = clamp((target - y) * 0.5, -2, 2);
        input.setAxisOverride('pitch', clamp((vsCmd - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1));
        if (num('release', 0) && st.time > 10 && Math.abs(target - y) < 0.5 && Math.abs(st.verticalSpeed) < 0.3) {
          pilot.phase = 'released';
          input.setAxisOverride('pitch', null);
        }
      }
      const xr = cross(st.position.x, st.position.z);
      const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
      const bankCmd = clamp(wrap180(rw.heading - clamp(xr * 0.35, -15, 15) - trk) * 2.5, -15, 15);
      c.roll = clamp((bankCmd - st.roll) * 0.06, -1, 1);
      break;
    }
    case 'stall': {
      // assist off recommended: idle, hold the nose up until it breaks, then recover
      c.throttle = pilot.phase === 'recover' ? 1 : 0;
      if (pilot.phase === 'start') {
        pilot.thetaDes = Math.min(pilot.thetaDes + 1.2 / 60, 25);
        c.pitch = clamp((pilot.thetaDes - st.pitch) * 0.08 - st.angularVelocity.x * 0.4, -1, 1);
        if (st.stall) pilot.phase = 'stalled';
      } else if (pilot.phase === 'stalled') {
        c.pitch = 0.6;
        pilot.t = (pilot.t ?? 0) + 1 / 60;
        if (pilot.t > 3) pilot.phase = 'recover';
      } else {
        c.pitch = clamp((2 - st.pitch) * 0.05 - st.angularVelocity.x * 0.3, -1, 1);
      }
      c.roll = clamp(-st.roll * 0.04, -1, 1);
      break;
    }
    case 'flare':
      if (pilot.phase === 'flare' || pilot.phase === 'rollout' || (!st.onGround && agl < num('flareAt', aircraftId === 'c172' ? 4 : 8))) {
        // keyboard flare: S held for `flare` seconds, then released; idle (or approach power);
        // brakes on the ground
        pilot.tFlare ??= st.time;
        pilot.phase = st.onGround ? 'rollout' : 'flare';
        c.throttle = num('power', 0) && !st.onGround ? pilot.thr : 0;
        if (st.time - pilot.tFlare < num('flare', 1)) input.keyDown('KeyS');
        else input.keyUp('KeyS');
        if (st.onGround) {
          c.brake = st.groundSpeed > 3 ? 0.6 : 1;
          c.speedbrake = 1;
        }
        break;
      }
    // falls through: the approach is flown like 'landing'
    case 'landing': {
      const aimAlong = 300;
      const a = along(st.position.x, st.position.z);
      const xr = cross(st.position.x, st.position.z);
      const vapp = (cfg.vSpeeds.vref + 5) * KT;
      if (st.onGround) {
        c.throttle = 0;
        c.pitch = 0;
        c.roll = 0;
        c.brake = st.groundSpeed > 3 ? 0.6 : 1;
        c.speedbrake = 1;
        pilot.phase = 'rollout';
        break;
      }
      const gsAlt = rw.elevation + Math.max(aimAlong - a, 0) * Math.tan(3 * DEG) + cfg.gearHeight;
      const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
      const trkCmd = rw.heading - clamp(xr * 0.35, -25, 25);
      const bankCmd = clamp(wrap180(trkCmd - trk) * 2.5, -25, 25);
      c.roll = clamp((bankCmd - st.roll) * 0.06, -1, 1);
      // (the jets' flight path lags their attitude by 2–2.5 s: a soft path loop with pitch-rate
      // damping keeps them on the glide path without a vertical-speed oscillation; the Cessna's
      // short lag takes the tight loop)
      const jet = cfg.engine === 'jet';
      let vsCmd = clamp((gsAlt - st.position.y) * (jet ? 0.08 : 0.25) - Math.tan(3 * DEG) * st.groundSpeed, -8, 4);
      // 'landing': the autopilot flares below 12 m and idles at 8 m; 'flare': it stays on the
      // stabilised 3° path at approach power until the keyboard takes over at flareAt
      const own = scenario === 'landing';
      if (own && agl < 12) vsCmd = -0.6 - agl * 0.08;
      c.pitch = clamp((vsCmd - st.verticalSpeed) * 0.08 - st.angularVelocity.x * (jet ? 0.4 : 0.3), -1, 1);
      // throttle: the jets' spooling engines get a speed PI with acceleration damping (an
      // integrator alone hunts ±3 kt); the Cessna's prop answers at once
      const acc = (st.ias - (pilot.prevIas ?? st.ias)) * 60;
      pilot.prevIas = st.ias;
      if (jet) {
        pilot.thrI = clamp((pilot.thrI ?? st.throttle) + (vapp - st.ias) * 0.00015, 0.05, 1);
        pilot.thr = clamp(pilot.thrI + (vapp - st.ias) * 0.03 - acc * 0.15, 0.05, 1);
      } else pilot.thr = clamp((pilot.thr || st.throttle) + (vapp - st.ias) * 0.02 * (1 / 60) * 10, 0.05, 1);
      c.throttle = own && agl < 8 ? 0 : pilot.thr;
      break;
    }
    case 'cruise':
    default:
      break;
  }
}
const scripted = scenario !== 'free' && scenario !== 'cruise';

function reset() {
  sim.reset(spawnFor(scenario));
  input.reset(state);
  pilot.phase = 'start';
  pilot.thr = 0;
  pilot.thrI = undefined;
  pilot.prevIas = undefined;
  pilot.thrLp = undefined;
  input.setAxisOverride('pitch', null);
  pilot.t = 0;
  pilot.thetaDes = state.pitch;
  pilot.tFlare = undefined;
  history.length = 0;
  events.length = 0;
}

// ---- scene ----------------------------------------------------------------------------------
scene.background = new THREE.Color(0x9ec5e8);
scene.fog = new THREE.Fog(0x9ec5e8, 6000, 60000);
const hemi = new THREE.HemisphereLight(0xdfeeff, 0x6b7a55, 1.2);
const sun = new THREE.DirectionalLight(0xfff2de, 2.6);
sun.position.set(-0.4, 1, 0.35).multiplyScalar(1000);
scene.add(hemi, sun);

function canvasTexture(w, h, draw, repeat) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  }
  return t;
}

// grass with a 50 m grid so motion reads
const grassTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#5f7a45';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = `rgba(${40 + Math.random() * 60},${70 + Math.random() * 60},${30 + Math.random() * 30},0.35)`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 2;
  g.strokeRect(0, 0, w, h);
}, 1);
const LAND = { minX: -20000, maxX: 6000, minZ: -30000, maxZ: 30000 };
{
  // finely subdivided: giant triangles interpolate the log depth poorly at grazing angles
  const geo = new THREE.PlaneGeometry(LAND.maxX - LAND.minX, LAND.maxZ - LAND.minZ, 130, 300);
  geo.rotateX(-Math.PI / 2);
  grassTex.repeat.set((LAND.maxX - LAND.minX) / 50, (LAND.maxZ - LAND.minZ) / 50);
  const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: grassTex }));
  land.position.set((LAND.minX + LAND.maxX) / 2, rw.elevation, (LAND.minZ + LAND.maxZ) / 2);
  scene.add(land);
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x2b5d80 });
  for (const [x0, x1] of [
    [LAND.maxX, LAND.maxX + 40000],
    [LAND.minX - 40000, LAND.minX],
  ]) {
    const wg = new THREE.PlaneGeometry(x1 - x0, LAND.maxZ - LAND.minZ);
    wg.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(wg, waterMat);
    water.position.set((x0 + x1) / 2, 0, 0);
    scene.add(water);
  }
}
// runway with markings painted into its texture (no decals needed)
{
  const len = rw.length + 200;
  const tex = canvasTexture(128, 4096, (g, w, h) => {
    g.fillStyle = '#3b3d40';
    g.fillRect(0, 0, w, h);
    const mPerPx = len / h;
    g.fillStyle = '#e9e9e4';
    // centreline dashes (36 m dash, 24 m gap)
    for (let m = 120; m < len - 120; m += 60) g.fillRect(w / 2 - 1, h - (m + 36) / mPerPx, 2, 36 / mPerPx);
    // edge lines
    g.fillRect(3, 0, 2, h);
    g.fillRect(w - 5, 0, 2, h);
    // threshold piano keys at both ends
    for (const end of [100, len - 100 - 45]) {
      for (let k = 0; k < 8; k++) {
        const x = 10 + k * 7 + (k >= 4 ? 22 : 0);
        g.fillRect(x, h - (end + 45) / mPerPx, 4, 45 / mPerPx);
      }
    }
    // aiming point markers 400 m in
    for (const end of [400, len - 400 - 50]) {
      g.fillRect(30, h - (end + 50) / mPerPx, 10, 50 / mPerPx);
      g.fillRect(w - 40, h - (end + 50) / mPerPx, 10, 50 / mPerPx);
    }
  });
  const geo = new THREE.PlaneGeometry(rw.width, len, 4, 180);
  geo.rotateX(-Math.PI / 2);
  const mat = applyDepthBias(new THREE.MeshLambertMaterial({ map: tex }), 0.0015);
  const mesh = new THREE.Mesh(geo, mat);
  const mid = rw.length / 2;
  mesh.position.set(rw.dir.x * mid, rw.elevation + 0.03, rw.dir.z * mid);
  // plane's +Y texture axis (−Z after the rotation) must point along the runway heading
  mesh.rotation.y = -rw.heading * DEG;
  scene.add(mesh);
  // taxiway strip on the right (matches the mock world's taxiway band)
  const tgeo = new THREE.PlaneGeometry(110, rw.length + 400, 4, 180);
  tgeo.rotateX(-Math.PI / 2);
  const tmesh = new THREE.Mesh(tgeo, applyDepthBias(new THREE.MeshLambertMaterial({ color: 0x55585c }), 0.001));
  const rx = -rw.dir.z;
  const rz = rw.dir.x;
  tmesh.position.set(rw.dir.x * mid + rx * 90, rw.elevation + 0.02, rw.dir.z * mid + rz * 90);
  tmesh.rotation.y = -rw.heading * DEG;
  scene.add(tmesh);
}
// the test tower obstacle
{
  const tw = { x: 0, z: -9000, r: 30, h: 300 };
  const g = new THREE.CylinderGeometry(tw.r, tw.r, tw.h, 24, 6);
  const tower = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xc8c2b8 }));
  tower.position.set(tw.x, tw.h / 2 + rw.elevation, tw.z);
  scene.add(tower);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(tw.r * 0.6, tw.r, 20, 24), new THREE.MeshLambertMaterial({ color: 0xc0392b }));
  cap.position.set(tw.x, tw.h + rw.elevation + 10, tw.z);
  scene.add(cap);
}
// distance boards along the runway every 500 m (scale reference)
{
  const mat = new THREE.MeshLambertMaterial({ color: 0xf2c94c });
  for (let m = 500; m < rw.length; m += 500) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 0.3), mat);
    const off = rw.width / 2 + 25;
    b.position.set(rw.dir.x * m - rw.dir.z * -off, rw.elevation + 1.5, rw.dir.z * m + rw.dir.x * -off);
    b.rotation.y = -rw.heading * DEG;
    scene.add(b);
  }
}

// ---- debug airframe ---------------------------------------------------------------------------
const PAINT = { c172: 0xf4f4f0, b737: 0xdfe6ee, fa18: 0x1d3c78 };
const ACCENT = { c172: 0xb3261e, b737: 0x1d4f91, fa18: 0xf2c230 };
const holder = new THREE.Group();
scene.add(holder);
const airframe = new THREE.Group();
holder.add(airframe);
const paint = new THREE.MeshStandardMaterial({ color: PAINT[aircraftId], roughness: 0.45, metalness: 0.1 });
const accent = new THREE.MeshStandardMaterial({ color: ACCENT[aircraftId], roughness: 0.5 });
const dark = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.8 });
const L = cfg.length;
const span = cfg.wingspan;
const fusW = aircraftId === 'b737' ? 3.76 : aircraftId === 'fa18' ? 1.6 : 1.1;
const fusH = aircraftId === 'b737' ? 4.0 : aircraftId === 'fa18' ? 1.6 : 1.5;
const wingY = cfg.aero.wingY ?? 0;
{
  // fuselage (nose → −Z) as a tapered box
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(fusW / 2, fusW * 0.18, L, 12, 1), paint);
  fus.rotation.x = -Math.PI / 2; // cylinder top (+Y, wide end) → nose (−Z); local z → height
  fus.scale.set(1, 1, fusH / fusW);
  fus.position.z = 0.05 * L;
  airframe.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(fusW / 2, fusW * 1.2, 12), paint);
  nose.rotation.x = -Math.PI / 2;
  nose.scale.set(1, 1, fusH / fusW);
  nose.position.z = -0.45 * L - fusW * 0.6;
  airframe.add(nose);
  // wing (aero chord), at the CG, with the wing height of the config
  const chord = cfg.chord;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(span, Math.max(0.12, chord * 0.08), chord), paint);
  wing.position.set(0, wingY, 0.1 * chord);
  airframe.add(wing);
  const tips = new THREE.Mesh(new THREE.BoxGeometry(span + 0.02, Math.max(0.13, chord * 0.085), chord * 0.25), accent);
  tips.position.set(0, wingY, 0.1 * chord + chord * 0.3);
  tips.scale.x = 1;
  airframe.add(tips);
  // tailplane + fin
  const tail = new THREE.Mesh(new THREE.BoxGeometry(span * 0.36, 0.1, chord * 0.7), paint);
  tail.position.set(0, fusH * 0.15, 0.44 * L);
  airframe.add(tail);
  const finH = aircraftId === 'b737' ? 6 : aircraftId === 'fa18' ? 2.8 : 1.6;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, finH, chord * 0.9), accent);
  fin.position.set(0, fusH / 2 + finH / 2 - 0.2, 0.43 * L);
  airframe.add(fin);
  if (aircraftId === 'fa18') {
    fin.position.x = -0.9;
    const fin2 = fin.clone();
    fin2.position.x = 0.9;
    airframe.add(fin2);
  }
  // engines
  if (aircraftId === 'b737') {
    for (const sx of [-1, 1]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 3.6, 16), dark);
      eng.rotation.x = Math.PI / 2;
      eng.position.set(sx * 4.9, -1.5, -2.2);
      airframe.add(eng);
    }
  }
  // propeller disc
  if (cfg.engine === 'piston') {
    const prop = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    prop.position.z = -0.5 * L - 0.25;
    airframe.add(prop);
  }
}
// gear legs at the physics wheel positions (compression and retraction shown)
const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
wheelGeo.rotateZ(Math.PI / 2);
const gearParts = cfg.gear.wheels.map((w) => {
  const r = aircraftId === 'b737' ? 0.56 : aircraftId === 'fa18' ? 0.4 : 0.25;
  const wheel = new THREE.Mesh(wheelGeo, dark);
  wheel.scale.set(aircraftId === 'b737' ? 0.6 : 0.25, r, r);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * (r / 0.25), 0.05 * (r / 0.25), 1, 8), new THREE.MeshStandardMaterial({ color: 0xb0b6bd, metalness: 0.6, roughness: 0.3 }));
  holder.add(wheel, leg);
  return { w, r, wheel, leg };
});
// hard points (red) + collision spheres (wireframe)
const debugGroup = new THREE.Group();
debugGroup.visible = P.get('debug') !== '0';
airframe.add(debugGroup);
for (const p of cfg.hardPoints) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.12, L * 0.008), 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
  m.position.set(p.x, p.y, p.z);
  debugGroup.add(m);
}
for (const s of cfg.spheres) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(s.r, 12, 8), new THREE.MeshBasicMaterial({ color: 0x40e0ff, wireframe: true, transparent: true, opacity: 0.12 }));
  m.position.set(s.x, s.y, s.z);
  debugGroup.add(m);
}

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
function syncVisual() {
  holder.position.copy(state.position);
  airframe.quaternion.copy(state.quaternion);
  const gp = state.gearPosition;
  for (let i = 0; i < gearParts.length; i++) {
    const { w, r, wheel, leg } = gearParts[i];
    const comp = state.gearCompression[i] ?? 0;
    // tyre bottom at (x, w.y + comp, z) in the body frame; axle one radius above
    const ext = gp; // retracting: legs fold up into the body
    const top = new THREE.Vector3(w.x, -0.2, w.z);
    const axle = new THREE.Vector3(w.x, (w.y + comp + r) * ext + -0.2 * (1 - ext), w.z);
    wheel.visible = leg.visible = gp > 0.05;
    tmpV.copy(axle).applyQuaternion(state.quaternion);
    wheel.position.copy(tmpV);
    wheel.quaternion.copy(state.quaternion);
    if (w.steer) {
      tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -state.steering * 0.5);
      wheel.quaternion.multiply(tmpQ);
    }
    const mid = top.clone().add(axle).multiplyScalar(0.5).applyQuaternion(state.quaternion);
    leg.position.copy(mid);
    leg.quaternion.copy(state.quaternion);
    leg.scale.set(1, Math.max(0.01, top.y - axle.y), 1);
  }
}

// ---- camera -----------------------------------------------------------------------------------
const view = P.get('view') ?? 'chase';
const camState = { yaw: rw.heading * DEG, init: false };
const R = Math.max(L, span) * 0.5;
function updateCamera(dt) {
  const pos = state.position;
  const target = pos.clone();
  if (view === 'side' || view === 'front' || view === 'top' || view === 'wheel') {
    const h = state.heading * DEG;
    const fx = Math.sin(h);
    const fz = -Math.cos(h);
    const d = R * 3.2;
    if (view === 'side') camera.position.set(pos.x - fz * d, pos.y + R * 0.15, pos.z + fx * d);
    if (view === 'front') camera.position.set(pos.x + fx * d, pos.y + R * 0.4, pos.z + fz * d);
    if (view === 'top') camera.position.set(pos.x + 0.01, pos.y + d * 1.4, pos.z);
    if (view === 'wheel') {
      camera.position.set(pos.x - fz * R * 1.6 + fx * R * 0.3, pos.y - cfg.gearHeight * 0.6, pos.z + fx * R * 1.6 + fz * R * 0.3);
      target.y -= cfg.gearHeight * 0.6;
    }
    camera.lookAt(target);
    return;
  }
  // chase: behind along the (smoothed) track, a little above
  const v = state.velocity;
  const desired = state.groundSpeed > 5 ? Math.atan2(v.x, -v.z) : state.heading * DEG;
  let d = desired - camState.yaw;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  camState.yaw += camState.init ? d * Math.min(1, dt * 2) : d;
  camState.init = true;
  const dist = R * 3.0 + 6;
  camera.position.set(pos.x - Math.sin(camState.yaw) * dist, pos.y + R * 0.7 + 2, pos.z + Math.cos(camState.yaw) * dist);
  target.y += R * 0.15;
  camera.lookAt(target);
}

// ---- HUD + strip chart -------------------------------------------------------------------------
const hudEl = document.getElementById('hud');
const chart = document.getElementById('chart');
const cg = chart.getContext('2d');
document.getElementById('help').textContent = [
  `${cfg.name}  scenario: ${scenario}${scripted ? ' (scripted)' : ''}`,
  'W/S pitch  A/D roll  Q/E rudder',
  'R/F throttle (Shift: full/idle)',
  '[ ] flaps  G gear  Space brakes',
  '. park brake  B speedbrake  L lights',
  'PgUp/PgDn trim  T toggle assist  Backspace reset',
].join('\n');
window.addEventListener('keydown', (e) => {
  if (e.code === 'Backspace') {
    e.preventDefault();
    reset();
  }
  if (e.code === 'KeyT') settings.flightAssist = !settings.flightAssist;
});

const history = [];
const SERIES = [
  { key: 'ias', label: 'IAS kt', color: '#7fd1ff', min: 0, max: () => cfg.vSpeeds.vr * 2.2 },
  { key: 'agl', label: 'AGL m', color: '#9be27a', min: 0, max: () => 400 },
  { key: 'vs', label: 'VS fpm', color: '#ffd166', min: -2000, max: () => 2000 },
  { key: 'pitch', label: 'pitch°', color: '#ff8fab', min: -20, max: () => 30 },
  { key: 'aoa', label: 'AoA°', color: '#c3a6ff', min: -20, max: () => 30 },
];
function sample() {
  history.push({ t: state.time, ias: state.ias / KT, agl: state.altitudeAGL, vs: state.verticalSpeed / FPM, pitch: state.pitch, aoa: state.aoa });
  while (history.length && history[0].t < state.time - 60) history.shift();
}
function drawChart() {
  const w = chart.width;
  const h = chart.height;
  cg.clearRect(0, 0, w, h);
  cg.strokeStyle = 'rgba(255,255,255,0.12)';
  cg.beginPath();
  cg.moveTo(0, h / 2);
  cg.lineTo(w, h / 2);
  cg.stroke();
  if (history.length < 2) return;
  const t1 = state.time;
  const t0 = t1 - 60;
  SERIES.forEach((s, i) => {
    const max = s.max();
    cg.strokeStyle = s.color;
    cg.lineWidth = 1.5;
    cg.beginPath();
    history.forEach((p, k) => {
      const x = ((p.t - t0) / 60) * w;
      const y = h - ((clamp(p[s.key], s.min, max) - s.min) / (max - s.min)) * (h - 18) - 4;
      if (k === 0) cg.moveTo(x, y);
      else cg.lineTo(x, y);
    });
    cg.stroke();
    cg.fillStyle = s.color;
    cg.font = '11px ui-monospace, monospace';
    cg.fillText(`${s.label} ${history.at(-1)[s.key].toFixed(0)}`, 6 + i * 90, 12);
  });
}

function fmt(v, d = 0) {
  return Number.isFinite(v) ? v.toFixed(d) : '—';
}
function renderHud() {
  const s = state;
  const eng = cfg.engine === 'piston' ? `RPM ${fmt(s.engineRpm * 2700)}` : `N1 ${fmt(s.engineRpm * 100, 1)}%`;
  const lastTd = events.filter((e) => e.type === 'aircraft:touchdown').at(-1);
  const lines = [
    `<b>${cfg.name}</b>  t ${fmt(s.time, 1)} s  ${s.assistMode}${s.headingHold ? ' +HDG HOLD' : ''}${sim.debug.io.flare > 0 ? (s.altitudeAGL > cfg.assist.flareHeight ? ' +FLARE ARMED' : ` +FLARE (hold ${fmt(sim.debug.io.vyRef / FPM)} fpm)`) : ''}`,
    `IAS ${fmt(s.ias / KT)} kt  TAS ${fmt(s.airspeed / KT)}  GS ${fmt(s.groundSpeed / KT)}  M ${fmt(s.mach, 2)}`,
    `ALT ${fmt(s.altitudeMSL / 0.3048)} ft  AGL ${fmt(s.altitudeAGL, 1)} m  VS ${fmt(s.verticalSpeed / FPM)} fpm`,
    `HDG ${fmt(s.heading, 1)}  PITCH ${fmt(s.pitch, 1)}  ROLL ${fmt(s.roll, 1)}`,
    `AoA ${fmt(s.aoa, 1)}  β ${fmt(s.sideslip, 1)}  G ${fmt(s.gForce, 2)}`,
    `THR ${fmt(s.throttle * 100)}%  ${eng}  T ${fmt(s.thrust / 1000, 1)} kN${s.afterburner > 0 ? `  <span class="warn">AB ${fmt(s.afterburner * 100)}%</span>` : ''}`,
    `FLAPS ${cfg.flapLabels?.[s.flapsDetent] ?? s.flapsDetent} (${fmt(s.flapsAngle, 1)}°)  GEAR ${s.gearDown ? 'DN' : 'UP'} ${fmt(s.gearPosition * 100)}%`,
    `TRIM ${fmt(s.trim, 2)}  SPDBRK ${fmt(s.speedbrake * 100)}%  BRK ${fmt(s.brake * 100)}%${s.parkingBrake ? ' PARK' : ''}`,
    `elev ${fmt(s.surfaces.elevator, 2)} ail ${fmt(s.surfaces.aileron, 2)} rud ${fmt(s.surfaces.rudder, 2)} steer ${fmt(s.steering, 2)}`,
    `${s.onGround ? 'ON GROUND' : 'AIRBORNE'} (${s.groundType})  struts ${s.gearCompression.map((v) => fmt(v * 100)).join('/')} cm`,
    `centreline ${fmt(cross(s.position.x, s.position.z), 1)} m  along ${fmt(along(s.position.x, s.position.z))} m`,
    `wind ${fmt(settings.wind.speedKt)} kt from ${fmt(settings.wind.fromDeg)}°  (${fmt(s.wind.length() / KT, 1)} kt now)`,
  ];
  if (s.stallWarning) lines.push(`<span class="warn">STALL WARNING</span>${s.stall ? ' <span class="bad">STALL</span>' : ''}`);
  if (s.scraping) lines.push('<span class="warn">SCRAPING</span>');
  if (lastTd) lines.push(`touchdown ${fmt(lastTd.verticalSpeed / FPM)} fpm @ ${fmt(lastTd.groundSpeed / KT)} kt GS${lastTd.runway ? ` on ${lastTd.runway}` : ''}`);
  if (s.crashed) lines.push(`<span class="bad">CRASHED: ${s.crashReason}</span>`);
  hudEl.innerHTML = lines.join('\n');
}

// ---- loop -----------------------------------------------------------------------------------
let sampleAcc = 0;
function step(dt) {
  input.update(dt);
  if (scripted) autopilot();
  sim.update(dt, input.controls);
  sampleAcc += dt;
  if (sampleAcc >= 0.1) {
    sampleAcc = 0;
    sample();
  }
}

reset();
startLoop(ctx, [], {
  before(dt) {
    step(dt);
    syncVisual();
    updateCamera(dt);
  },
  after() {
    renderHud();
    drawChart();
  },
});

window.__flight = {
  sim,
  state,
  input,
  controls: input.controls,
  events,
  history,
  reset,
  /** Simulates `seconds` at 60 Hz without rendering (scripted pilot included). */
  advance(seconds) {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) step(1 / 60);
    syncVisual();
    updateCamera(1);
    renderHud();
    drawChart();
    return { t: state.time, crashed: state.crashed, reason: state.crashReason };
  },
};
if (P.has('t')) window.__flight.advance(num('t', 0));
