// Agent H sandbox: boots the engine with ONLY the UI, camera rig and audio + a scripted fake aircraft and a
// simple procedural world, so UI / camera / audio can be tested without the other modules.
//   /sandbox/H-ui.html?test=1[&autostart=1][&camera=chase][&aircraft=a320][&spawn=sfo-28l-final][&fake=cruise|ground|approach]
//   [&lang=tr][&hold=loading|menu][&paused=1]
import * as THREE from 'three';
import { Engine, ORDER } from '../src/core/engine.js';
import { resolveSpawn } from '../src/core/spawns.js';
import { WEATHER_PRESETS } from '../src/core/env.js';
import { AIRCRAFT, AIRCRAFT_BY_ID } from '../src/aircraft/types.js';
import { FLIGHT_KEYMAP } from '../src/aircraft/controls/keymap.js';
import { nextFrame } from '../src/core/net.js';
import * as UIM from '../src/ui/index.js';
import * as CAM from '../src/camera/index.js';
import * as AUD from '../src/audio/index.js';

const q = new URLSearchParams(location.search), P = Object.fromEntries(q);
const params = { ...P, test: P.test === '1', autostart: P.autostart === '1', paused: P.paused === '1', time: P.time ? Number(P.time) : undefined };
const engine = new Engine({ canvas: document.getElementById('gl'), uiRoot: document.getElementById('ui-root'), params });
if (P.lang) engine.settings.set('language', P.lang);
const sim = { engine, THREE, ready: false, phase: 'boot', loadErrors: [] };
window.__sim = sim;

// ---- tiny world: ground grid, runway, a few "buildings", sky colour by time of day ----------------------------
const scene = engine.scene;
scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x3a3326, 1.3));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-3000, 5000, 2000); scene.add(sun);
const gc = document.createElement('canvas'); gc.width = gc.height = 256;
const g2 = gc.getContext('2d'); g2.fillStyle = '#56643f'; g2.fillRect(0, 0, 256, 256); g2.strokeStyle = 'rgba(255,255,255,.18)'; g2.lineWidth = 2;
for (let i = 0; i <= 256; i += 32) { g2.beginPath(); g2.moveTo(i, 0); g2.lineTo(i, 256); g2.stroke(); g2.beginPath(); g2.moveTo(0, i); g2.lineTo(256, i); g2.stroke(); }
const gt = new THREE.CanvasTexture(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(400, 400); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80000, 80000), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
const bay = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshStandardMaterial({ color: 0x1d3f5c, roughness: 0.2, metalness: 0.1 }));
bay.rotation.x = -Math.PI / 2; bay.position.set(12000, 0.3, -2000); scene.add(bay);
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
engine.world.setTerrain({ getHeight: () => 0, getNormal: (x, z, o) => (o ? o.set(0, 1, 0) : { x: 0, y: 1, z: 0 }), isWater: () => false });
function addRunwayAndCity() {
  const sp = resolveSpawn(engine, 'sfo-01r'), h = (sp.heading * Math.PI) / 180;
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(60, 3500), new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.9 }));
  rw.rotation.x = -Math.PI / 2; rw.rotation.z = -h; rw.position.set(sp.position.x + Math.sin(h) * 1700, 0.05, sp.position.z - Math.cos(h) * 1700); scene.add(rw);
  const R = rng(7), mat = new THREE.MeshStandardMaterial({ color: 0xb9b3a8, roughness: 0.8 }), box = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(box, mat, 400), m = new THREE.Matrix4();
  for (let i = 0; i < 400; i++) {
    const x = -3000 + R() * 6000, z = -14000 + R() * 5000, hh = 10 + Math.pow(R(), 3) * 220, w = 20 + R() * 40;
    m.compose(new THREE.Vector3(x, hh / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, hh, w)); inst.setMatrixAt(i, m);
  }
  scene.add(inst);
}
addRunwayAndCity();
const skyDay = new THREE.Color(0x8fb8e6), skyGold = new THREE.Color(0xe9a36a), skyNight = new THREE.Color(0x0a1224);
function setSky(hh) {
  engine.env.timeOfDay = hh;
  const day = Math.max(0, Math.min(1, (Math.min(hh - 6.2, 19.6 - hh)) / 1.4));
  const gold = Math.max(0, 1 - Math.abs(hh - 18.6) / 1.2) * 0.8;
  const c = skyNight.clone().lerp(skyDay, day).lerp(skyGold, gold * day);
  scene.background = c; sun.intensity = 0.2 + 2.2 * day; engine.env.nightFactor = 1 - day;
  engine.events.emit('timeOfDay', { hours: hh });
}
engine.sky = { name: 'sky', setTimeOfDay: setSky };
engine.clouds = { name: 'clouds', setWeather: (id) => { engine.env.weatherPreset = id; engine.env.weather = { ...WEATHER_PRESETS[id] }; engine.events.emit('weather', { preset: id }); } };

// ---- fake aircraft (scripted kinematics; config fields left alone so tests can override them) ---------------
class FakeAircraft {
  constructor() { this.name = 'aircraft'; this.order = ORDER.AIRCRAFT; this.types = AIRCRAFT; this.keymap = FLIGHT_KEYMAP; this.player = null; this.t = 0; }
  async spawn(typeId, spawn) {
    if (this.player) scene.remove(this.player.model.object3d);
    const type = AIRCRAFT_BY_ID[typeId] || AIRCRAFT[0], S = { c172p: 1, a320: 3.3, f16: 1.4 }[type.id] || 1;
    const grp = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4, metalness: 0.2 }), accent = new THREE.MeshStandardMaterial({ color: 0x1f4f9a, roughness: 0.5 });
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.6 * S, 0.4 * S, 8 * S, 16), mat); fus.rotation.x = Math.PI / 2; grp.add(fus);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11 * S, 0.15 * S, 1.5 * S), mat); wing.position.set(0, type.id === 'c172p' ? 0.7 : -0.2, -0.5 * S); grp.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(3.4 * S, 0.1 * S, 0.9 * S), mat); tail.position.set(0, 0.2 * S, 3.6 * S); grp.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12 * S, 1.8 * S, 1.2 * S), accent); fin.position.set(0, 1.0 * S, 3.6 * S); grp.add(fin);
    scene.add(grp);
    const onGround = spawn.onGround || P.fake === 'ground';
    const pos = spawn.position.clone(); if (onGround) pos.y = 1.2 * S;
    this.player = {
      id: type.id, type, pose: { position: pos, quaternion: new THREE.Quaternion() }, velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
      controls: { throttle: onGround ? 0.1 : 0.7 }, lights: { nav: true, beacon: true, strobe: false, landing: false, taxi: false, logo: false },
      eye: new THREE.Vector3(-0.35 * S, 0.9 * S, -1.6 * S), autopilot: { engaged: false },
      model: { object3d: grp, meta: {}, view: 'external', setView(v) { this.view = v; grp.visible = v !== 'cockpit'; }, update() {} },
      state: { ias: 0, tas: 0, gs: 0, mach: 0, altitudeMSL: pos.y, altitudeAGL: pos.y, verticalSpeed: 0, heading: spawn.heading, pitch: 0, roll: 0, alpha: 3, beta: 0, gLoad: 1,
        onGround, throttle: [onGround ? 0.1 : 0.7], rpm: [onGround ? 800 : 2350], n1: [onGround ? 22 : 82, onGround ? 22 : 82], n2: [onGround ? 62 : 92, onGround ? 62 : 92],
        thrustN: [0], fuelKg: 100, engineRunning: [true, true], afterburner: false, flapsCmd: P.fake === 'approach' ? 0.66 : 0, flapsPos: P.fake === 'approach' ? 0.66 : 0,
        gearDown: onGround || P.fake === 'approach' || type.id === 'c172p', gearPos: onGround || P.fake === 'approach' || type.id === 'c172p' ? 1 : 0,
        speedbrake: 0, parkingBrake: false, brakes: 0, elevator: 0, aileron: 0, rudder: 0, elevatorTrim: 0, stallWarning: false, crashed: false, crashReason: '', autopilot: false },
    };
    this.spawn0 = { pos: pos.clone(), heading: spawn.heading, onGround, speed: onGround ? 0 : Math.max(spawn.speed || 55, 50) };
    this.t = 0; this._crashed = false;
    engine.events.emit('aircraftLoaded', { id: type.id });
  }
  reset() { if (this.player) { this.player.state.crashed = false; this.t = 0; engine.events.emit('reset', {}); } }
  fixedUpdate(dt) {
    const pl = this.player; if (!pl) return;
    const s = pl.state, sp = this.spawn0; if (s.crashed) return;
    this.t += dt; const t = this.t;
    const hd0 = (sp.heading * Math.PI) / 180;
    let hd, spd, alt, vs, roll, pitch;
    if (sp.onGround) {
      spd = Math.min(35, t * 1.6); hd = hd0; alt = sp.pos.y; vs = 0; roll = 0; pitch = 0;
      const d = 0.8 * t * t; pl.pose.position.set(sp.pos.x + Math.sin(hd0) * Math.min(d, 3000), alt, sp.pos.z - Math.cos(hd0) * Math.min(d, 3000));
    } else {
      spd = sp.speed; const R = 1800, w = spd / R; hd = hd0 + w * t; roll = 18; alt = sp.pos.y + Math.sin(t * 0.15) * 25; vs = Math.cos(t * 0.15) * 25 * 0.15; pitch = 2 + vs * 0.3;
      if (P.fake === 'approach') { roll = 0; hd = hd0; vs = -3.5; alt = sp.pos.y - 3.5 * t; pitch = -1; }
      const cx = sp.pos.x + Math.cos(hd0) * R, cz = sp.pos.z + Math.sin(hd0) * R;   // turn centre on the right
      if (P.fake === 'approach') pl.pose.position.set(sp.pos.x + Math.sin(hd0) * spd * t, alt, sp.pos.z - Math.cos(hd0) * spd * t);
      else pl.pose.position.set(cx - Math.cos(hd) * R, alt, cz - Math.sin(hd) * R);
    }
    const e = new THREE.Euler((pitch * Math.PI) / 180, -hd, (-roll * Math.PI) / 180, 'YXZ');
    pl.pose.quaternion.setFromEuler(e);
    pl.velocity.set(Math.sin(hd) * spd, vs, -Math.cos(hd) * spd);
    Object.assign(s, { ias: spd, tas: spd * 1.03, gs: spd, altitudeMSL: alt, altitudeAGL: alt, verticalSpeed: vs, heading: ((hd * 180) / Math.PI + 360) % 360, pitch, roll, gLoad: 1 / Math.cos((roll * Math.PI) / 180) });
  }
  update() { const pl = this.player; if (pl) { pl.model.object3d.position.copy(pl.pose.position); pl.model.object3d.quaternion.copy(pl.pose.quaternion); } }
}
engine.aircraft = new FakeAircraft(); engine.addSystem(engine.aircraft);

async function startFlight(opts, { silent = false } = {}) {
  if (opts.time !== undefined) engine.sky.setTimeOfDay(opts.time);
  if (opts.weather) engine.clouds.setWeather(opts.weather);
  const spawn = resolveSpawn(engine, opts.spawn);
  engine.currentFlight = { ...opts, spawn };
  await engine.aircraft.spawn(opts.aircraft, spawn);
  engine.cameraRig?.setMode?.(opts.camera || 'chase', { instant: true });
  engine.events.emit('spawn', { ...opts, spawn, silent });
  if (!silent) engine.setPaused(false);
}
engine.startFlight = startFlight;

async function boot() {
  sim.phase = 'loading';
  const ui = await UIM.create(engine, {}); if (ui) { ui.name = 'ui'; engine.addSystem(ui); engine.ui = ui; }
  const loading = engine.ui.loading;
  loading.show();
  const stages = ['data', 'pipeline', 'sky', 'terrain', 'water', 'landmarks', 'airport', 'city', 'clouds', 'traffic', 'aircraft', 'camera', 'audio'];
  for (let i = 0; i < stages.length; i++) { loading.setProgress(i / stages.length, stages[i]); await nextFrame(); }
  if (P.hold === 'loading') { loading.setProgress(0.46, 'city'); loading.setProgress(0.46, 'tile 12 / 40'); sim.phase = 'loading-hold'; return; }
  const cam = await CAM.create(engine, {}); if (cam) { engine.addSystem(cam); engine.cameraRig = cam; }
  const aud = await AUD.create(engine, {}); if (aud) { engine.addSystem(aud); engine.audio = aud; }
  const defaults = { aircraft: P.aircraft || 'c172p', spawn: P.spawn || 'sfo-01r', time: params.time ?? 17.25, weather: P.weather || 'fewClouds', camera: P.camera || 'chase' };
  await startFlight(defaults, { silent: true });
  engine.setPaused(true);
  engine.start();
  loading.setProgress(1, 'ready');
  loading.hide();
  sim.phase = 'menu';
  if (params.autostart) await startFlight(defaults);
  else await startFlight({ ...defaults, ...(await engine.ui.showMainMenu(defaults)) });
  if (params.paused) engine.setPaused(true);
  for (let i = 0; i < 3; i++) await nextFrame();
  sim.ready = true; sim.phase = 'flying'; engine.ready = true;
  engine.events.emit('ready', {});
}
boot().catch((err) => { console.error('[H sandbox] boot failed', err); sim.loadErrors.push({ module: 'boot', message: String(err?.message || err) }); sim.phase = 'error'; });
