// Game glue: boot -> menu / car showroom -> race -> results. Integrates track, world, cars, physics, AI/race, camera, FX, audio, UI.
import * as THREE from 'three';
import { ROSTER, BY_ID } from '../data/roster.js';
import { LAIS } from '../data/trackdef.js';
import { CAR, BODY } from '../data/dims.js';
import { Track } from '../track/Track.js';
import { Pipeline, QUALITY } from '../render/Pipeline.js';
import { CameraRig } from '../render/CameraRig.js';
import { Effects } from '../render/Effects.js';
import { Input } from '../input/Input.js';
import { createWorld } from '../world/World.js';
import { createCarModel } from '../cars/CarModel.js';
import { buildSpec } from '../physics/spec.js';
import { Vehicle } from '../physics/Vehicle.js';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { InputShaper } from '../physics/InputShaper.js';
import { RaceManager } from '../race/RaceManager.js';
import { UI } from '../ui/UI.js';
import { GameAudio } from '../audio/GameAudio.js';

const _p = { x: 0, y: 0, z: 0 }, _q = { x: 0, y: 0, z: 0, w: 1 };
const DEFAULT_SETTINGS = { quality: 'high', resolutionScale: 1, fov: 62, units: 'mph' };

export class Game {
  constructor(root) {
    this.root = root;
    this.stage = document.createElement('div'); this.stage.style.cssText = 'position:absolute;inset:0;background:#000';
    this.uiRoot = document.createElement('div'); this.uiRoot.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    root.appendChild(this.stage); root.appendChild(this.uiRoot);
    this.state = 'boot';
    this.settings = Object.assign({}, DEFAULT_SETTINGS);
    this.selectedId = 'lightning-mcqueen';
    this.models = new Map();         // racer id -> {model, vehicle}
    this.time = 0;
    this.raceOpts = null;
    this.showroomT = 0;
    this.paused = false;
    this.fixed = 1 / 240;
  }

  // ------------------------------------------------------------------ boot
  async boot() {
    this.ui = new UI(this.uiRoot, { roster: ROSTER, track: null });
    this.ui.onAction = (type, payload) => this._onUI(type, payload);
    this.ui.showLoading?.(0.05, 'Building the speedway…');
    await tick();
    this.track = new Track(LAIS);
    this.ui.setTrack?.(this.track);
    const q = this._loadQuality();
    this.pipeline = new Pipeline(this.stage, { quality: q });
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, innerWidth / innerHeight, 0.25, 7000);
    this.ui.showLoading?.(0.15, 'Painting the asphalt…'); await tick();
    this.world = createWorld({ renderer: this.pipeline.renderer, track: this.track, quality: q });
    this.scene = this.world.scene;
    this.scene.add(this.camera);
    if (this.world.info?.exposureHint) this.pipeline.setExposure(this.world.info.exposureHint);
    this.pipeline.setScene(this.scene, this.camera);
    this.ui.showLoading?.(0.55, 'Tuning the engines…'); await tick();
    this.rig = new CameraRig(this.camera, this.track);
    this.fx = new Effects(this.scene, this.track);
    if (this.world.rubber) this.fx.setRubber(this.world.rubber);
    this.input = new Input();
    this.shaper = new InputShaper();
    this.audio = new GameAudio();
    addEventListener('resize', () => this._resize());
    addEventListener('pointerdown', () => this._unlockAudio(), { once: false });
    addEventListener('keydown', () => this._unlockAudio());
    this._applySettings();
    this.ui.showLoading?.(0.9, 'Warming the tyres…'); await tick();
    this._enterMenu();
    this.last = performance.now();
    this.manual = new URLSearchParams(location.search).has('manual');   // headless QA: drive frames explicitly via __game.renderFrame()
    if (!this.manual) requestAnimationFrame((t) => this._frame(t));
    window.__game = this;
    window.__ready = true;
  }

  _loadQuality() { try { return JSON.parse(localStorage.getItem('pc-settings') || '{}').quality || this.settings.quality; } catch { return this.settings.quality; } }

  _unlockAudio() { if (this.audio && !this.audio.started) { this.audio.started = true; this.audio.start?.(); } }

  _resize() { this.pipeline.resize(); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }

  _applySettings() {
    const s = this.settings;
    if (QUALITY[s.quality] && s.quality !== this.pipeline.quality) { this.pipeline.setQuality(s.quality); this.world.setQuality?.(s.quality); }
    this.pipeline.setResolutionScale?.(s.resolutionScale || 1);
    this.fx.setDensity({ low: 0.4, medium: 0.7, high: 1, ultra: 1.3 }[s.quality] || 1);
    this.rig.baseFov = s.fov || 62;
    if (this.audio?.setVolumes && s.volumes) this.audio.setVolumes(s.volumes);
  }

  // ------------------------------------------------------------------ UI actions
  _onUI(type, payload) {
    switch (type) {
      case 'settings-changed': Object.assign(this.settings, payload || {}); this._applySettings(); break;
      case 'select-car': this.selectedId = payload?.id || payload || this.selectedId; this._showroomCar(this.selectedId); break;
      case 'confirm-car': this.selectedId = payload?.id || payload || this.selectedId; this.ui.showRaceSetup?.(this.raceOpts || {}); break;
      case 'open-carselect': this._enterShowroom(); break;
      case 'start-race': this.startRace(payload || {}); break;
      case 'pause': this.setPaused(true); break;
      case 'resume': this.setPaused(false); break;
      case 'restart': this.startRace(this.raceOpts || {}); break;
      case 'quit-to-menu': this._teardownRace(); this._enterMenu(); break;
      case 'pit-request': this.race?.playerPit?.request(); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ menu / showroom (cars parked on the front straight)
  _enterMenu() {
    this._teardownRace();
    this.state = 'menu';
    this._buildShowroom(this.selectedId);
    this.ui.hideAll?.(); this.ui.showMainMenu?.();
  }

  _enterShowroom() { this.state = 'showroom'; this._buildShowroom(this.selectedId); this.ui.showCarSelect?.({ selectedId: this.selectedId }); }

  _carFor(racer) {
    let e = this.models.get(racer.id);
    if (!e) { e = { model: createCarModel(racer, { quality: this.pipeline.quality }), vehicle: null }; this.models.set(racer.id, e); }
    return e;
  }

  _buildShowroom(id) {
    if (this.showroom) { this.scene.remove(this.showroom.group); }
    const group = new THREE.Group(); this.scene.add(group);
    const ids = new Set([id]); const feat = ['lightning-mcqueen', 'the-king', 'chick-hicks'];
    this.showroom = { group, id, cars: [] };
    const base = this.track.worldFromTrack(-18, 4.5);
    this.showroom.base = base;
    // hero car on the start/finish area; the other two contenders parked beside it for the title shot
    const placeCar = (rid, s, n, extra = 0) => {
      const racer = BY_ID[rid]; if (!racer) return;
      const e = this._carFor(racer); const w = this.track.worldFromTrack(s, n);
      e.model.object3d.position.set(w.x, w.y, w.z);
      e.model.object3d.rotation.set(0, w.theta, 0, 'YXZ');
      // lean with the banking (front stretch is banked)
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -w.bank * 0);
      group.add(e.model.object3d); this.showroom.cars.push({ id: rid, obj: e.model.object3d, model: e.model });
    };
    placeCar(id, -18, 4.5);
    if (this.state === 'menu') feat.filter((f) => f !== id).forEach((f, i) => placeCar(f, -18 - (i + 1) * 11, i ? -3.5 : 4.5));
    this.showroomT = 0;
  }

  _showroomCar(id) { if (!this.showroom || this.showroom.id === id) return; this._buildShowroom(id); }

  _updateShowroom(dt) {
    this.showroomT += dt;
    const sr = this.showroom; if (!sr) return;
    const c = sr.cars[0]; if (!c) return;
    const p = c.obj.position; const t = this.showroomT * (this.state === 'menu' ? 0.12 : 0.28);
    const R = this.state === 'menu' ? 15 : 8.5, h = this.state === 'menu' ? 2.6 : 1.9;
    const heading = c.obj.rotation.y;
    // orbit around the hero car, starting at a front three-quarter view
    const a = heading + Math.PI * 0.2 + t;
    this.camera.position.set(p.x + Math.sin(a) * R, p.y + h, p.z + Math.cos(a) * R);
    this.camera.lookAt(p.x, p.y + 0.65, p.z);
    this.camera.fov = this.state === 'menu' ? 34 : 30; this.camera.updateProjectionMatrix();
    // keep the car inside the preview rect while the car-select panel is up
    if (this.state === 'showroom' && this.ui.carPreviewRect) {
      const r = this.ui.carPreviewRect, W = innerWidth, H = innerHeight;
      const ox = (r.left + r.width / 2) - W / 2, oy = (r.top + r.height / 2) - H / 2;
      this.camera.setViewOffset(W, H, -ox, -oy, W, H);
    } else this.camera.clearViewOffset();
    for (const car of sr.cars) car.model.update({ wheels: [0, 1, 2, 3].map(() => ({ steer: 0, spin: 0, compression: 0 })), brake: 0, throttle: 0, speed: 0, rpm: 1000, damage: { front: 0, rear: 0, left: 0, right: 0 }, time: this.time }, dt);
    this.world.update(dt, this.camera, p);
  }

  // ------------------------------------------------------------------ race
  startRace(opts) {
    this._teardownRace();
    this.camera.clearViewOffset();
    this.raceOpts = Object.assign({ laps: 10, difficulty: 'pro', preset: 'field', opponents: 35, cautions: true, pits: true, start: 'rolling', mode: 'race', assists: { abs: true, tcs: true, stability: true, steerAssist: true, autoShift: true }, tireWear: 'normal', fuel: 'normal', damage: 'cosmetic' }, opts);
    const o = this.raceOpts;
    if (this.showroom) { this.scene.remove(this.showroom.group); this.showroom = null; }
    this.state = 'loading';
    this.ui.hideAll?.(); this.ui.showLoading?.(0.2, 'Lining up the field…');
    setTimeout(() => this._startRaceNow(o), 30);
  }

  _startRaceNow(o) {
    this.physics = new PhysicsWorld(this.track);
    const playerRacer = BY_ID[this.selectedId] || ROSTER[0];
    const wearScale = { off: 0, normal: 1, realistic: 2 }[o.tireWear] ?? 1, fuelScale = { off: 0, normal: 1, realistic: 2 }[o.fuel] ?? 1, dmgScale = { off: 0, cosmetic: 0.5, full: 1.5 }[o.damage] ?? 0.5;
    this.race = new RaceManager({
      track: this.track, physics: this.physics, roster: ROSTER, playerId: playerRacer.id,
      options: { laps: o.laps, difficulty: o.difficulty, start: o.start, mode: o.mode, cautions: o.cautions, pits: o.pits, opponents: o.opponents, preset: o.preset, playerGrid: o.playerGrid },
      createVehicle: (racer) => {
        const v = new Vehicle(buildSpec(racer.perf, racer.archetype), this.track);
        v.options = Object.assign(v.options || {}, { tireWearScale: wearScale, fuelScale, damageScale: dmgScale });
        this.physics.add(v); return v;
      },
      onEvent: (type, payload) => this._onRaceEvent(type, payload),
    });
    // player assists
    Object.assign(this.race.player.vehicle.assists, o.assists || {});
    // models
    this.carObjs = [];
    for (const c of this.race.cars) {
      const e = this._carFor(c.racer); e.vehicle = c.vehicle; c.model = e.model;
      this.scene.add(e.model.object3d); this.carObjs.push(c);
    }
    this.rig.setMode(o.camera || 'chase'); this.rig.initialised = false;
    this.fx.clear();
    this.ui.hideAll?.(); this.ui.showHud?.(true);
    this.state = 'racing'; this.countdown = 4.5; this.countdownShown = null; this.race.startCountdown();
    this.paused = false;
    this.audioListenerReady = false;
    for (let i = 0; i < 40; i++) this.physics.step(1 / 60);          // let wheels settle on the surface
    this.race.update(0.0001);
  }

  _teardownRace() {
    if (this.carObjs) for (const c of this.carObjs) { this.scene.remove(c.model.object3d); this.audio?.removeCar?.(c.id); }
    this.carObjs = null; this.race = null; this.physics = null;
    if (this.fx) this.fx.clear();
    this.ui?.showHud?.(false);
  }

  _onRaceEvent(type, p) {
    const ui = this.ui, a = this.audio;
    switch (type) {
      case 'green': ui.toast?.('GREEN FLAG — GO!', 'green'); ui.showFlag?.('green'); a?.playSfx?.('flag'); setTimeout(() => ui.showFlag?.(null), 2500); break;
      case 'caution': ui.toast?.('CAUTION — YELLOW FLAG', 'yellow'); ui.showFlag?.('yellow'); a?.playSfx?.('flag'); ui.radio?.('Crew chief', 'Caution is out. Pace speed — stay in line.'); break;
      case 'restart': ui.toast?.('RESTART COMING — GET READY', 'info'); break;
      case 'white': ui.toast?.('WHITE FLAG — LAST LAP', 'white'); ui.showFlag?.('white'); break;
      case 'checkered': ui.showFlag?.('checkered'); ui.toast?.('CHECKERED FLAG', 'info'); a?.playSfx?.('crowd-cheer'); break;
      case 'bestlap': ui.toast?.('FASTEST LAP  ' + fmtTime(p.time), 'purple'); break;
      case 'crash': if (p.car?.isPlayer) ui.toast?.('WRECK!  Press R to recover', 'red'); a?.playSfx?.('crowd-gasp'); break;
      case 'pit-start': if (p.car.isPlayer) ui.toast?.('PIT STOP — SERVICE UNDERWAY', 'info'); a?.playSfx?.('pit-gun'); break;
      case 'pit-end': if (p.car.isPlayer) { ui.toast?.('GO GO GO!', 'green'); ui.radio?.('Crew chief', 'Tyres and fuel done. Watch the limiter.'); } break;
      case 'finish': if (p.car.isPlayer) ui.toast?.('YOU FINISHED P' + p.position, 'info'); break;
      case 'raceover': setTimeout(() => { if (this.state === 'racing') { this.state = 'results'; this.ui.showHud?.(false); this.ui.showResults?.(p); } }, 1500); break;
      default: break;
    }
  }

  setPaused(p) { this.paused = p; if (p) this.ui.showPause?.(); else this.ui.hideAll?.(), this.ui.showHud?.(true); }

  // ------------------------------------------------------------------ main loop
  // headless/manual: simulate `dt` seconds and render one frame
  renderFrame(dt = 1 / 60) { this._step(dt); }

  _frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    this._step(dt);
    requestAnimationFrame((t) => this._frame(t));
  }

  _step(dt) {
    this.time += dt;
    try {
      if (this.state === 'menu' || this.state === 'showroom') this._updateShowroom(dt);
      else if (this.state === 'racing' || this.state === 'results') this._updateRace(dt);
      this.pipeline.speedBlur = this.state === 'racing' && this.race ? Math.min(1, Math.max(0, (this.race.player.vehicle.speed - 40) / 50)) : 0;
      this.pipeline.render(dt);
    } catch (e) { console.error(e); }
  }

  _updateRace(dt) {
    const race = this.race; if (!race) return;
    const inp = this.input;
    const raw = inp.poll();
    if (inp.consume('pause') && this.state === 'racing') { this.setPaused(!this.paused); }
    if (this.paused) { this.pipeline.speedBlur = 0; return; }
    if (inp.consume('camera')) { const m = this.rig.nextMode(); this.ui.toast?.('Camera: ' + m.toUpperCase(), 'info'); this.audio?.setCameraMode?.(m); }
    if (inp.consume('reset')) race.recover();
    if (inp.consume('pit')) { const on = race.playerPit?.request(); this.ui.toast?.(on ? 'PIT REQUESTED — enter pit road' : 'PIT CANCELLED', 'info'); }
    if (inp.consume('mute')) { this._muted = !this._muted; this.audio?.setMuted?.(this._muted); }
    if (inp.consume('horn')) this.audio?.playSfx?.('horn', { intensity: 1 });
    this.rig.lookBack = inp.lookBack;

    // countdown on the grid
    if (race.phase === 'grid') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.countdownShown) { this.countdownShown = n; if (n > 0 && n <= 3) { this.ui.setCountdown?.(n); this.audio?.playSfx?.('countdown-beep'); } else if (n <= 0) { this.ui.setCountdown?.('GO'); this.audio?.playSfx?.('countdown-go'); setTimeout(() => this.ui.setCountdown?.(null), 1200); } }
      if (this.countdown <= 0) race.begin();
    }

    // player input -> vehicle
    const p = race.player; const pv = p.vehicle;
    this.shaper.shape(raw, pv.speed, dt, raw.device, pv.input);
    pv.input.shiftUp = raw.shiftUp; pv.input.shiftDown = raw.shiftDown; pv.input.handbrake = raw.handbrake;

    // physics (fixed steps inside), then race rules
    this.physics.step(dt);
    race.update(dt);

    // models
    const cp = this.camera.position;
    for (const c of this.carObjs) {
      if (c.out) { c.model.object3d.visible = false; continue; }
      const v = c.vehicle; v.getModelTransform(_p, _q);
      const o = c.model.object3d; o.visible = true; o.position.set(_p.x, _p.y, _p.z); o.quaternion.set(_q.x, _q.y, _q.z, _q.w);
      const d = Math.hypot(_p.x - cp.x, _p.z - cp.z);
      if (d < 260 || c.isPlayer) c.model.update({ wheels: v.wheels, brake: v.brakeLights ? 1 : v.input.brake, throttle: v.input.throttle, speed: v.speed, rpm: v.rpm, damage: v.damage, time: this.time }, dt);
      c.model.setLOD?.(d);
    }
    // camera, world, fx
    this.rig.update(dt, pv, { rough: pv.wheels ? Math.max(...pv.wheels.map((w) => (w.surface >= 3 ? 1 : 0))) : 0 });
    if (pv.lastImpact && pv.lastImpact.type && pv.lastImpact.t !== this._impactT) { this._impactT = pv.lastImpact.t; this.rig.impact(Math.min(1.5, pv.lastImpact.speed / 25)); this.audio?.playSfx?.(pv.lastImpact.type === 'wall' ? 'impact-wall' : 'impact-car', { intensity: Math.min(1, pv.lastImpact.speed / 30) }); }
    this.world.update(dt, this.camera, pv.position);
    this.fx.update(dt, this.carObjs.filter((c) => !c.out).map((c) => c.vehicle), this.camera);
    // audio
    if (this.audio?.started) {
      this.audio.update?.(dt, { pos: this.camera.position, vel: { x: 0, y: 0, z: 0 }, forward: this._camFwd(), up: { x: 0, y: 1, z: 0 } });
      for (const c of this.carObjs) {
        if (c.out) continue; const v = c.vehicle;
        this.audio.updateCar?.(c.id, { rpm: v.rpm, throttle: v.input.throttle, load: v.engineLoad ?? v.input.throttle, speed: v.speed, pos: v.position, vel: v.velocity, isPlayer: c.isPlayer, skid: Math.max(...v.wheels.map((w) => w.skid || 0)), surface: v.wheels[0].surface });
      }
    }
    // HUD
    const hs = race.hudState();
    if (race.playerPit) hs.pit = race.playerPit.hud();
    this.ui.hud?.update?.(hs);
  }

  _camFwd() { const d = new THREE.Vector3(); this.camera.getWorldDirection(d); return { x: d.x, y: d.y, z: d.z }; }

  // headless-test helpers ---------------------------------------------------------------------------
  // simulate without rendering
  advance(seconds, step = 1 / 60) { for (let t = 0; t < seconds; t += step) { this.time += step; if (this.state === 'racing') this._updateRace(step); } }
  info() {
    const r = this.pipeline.renderer.info;
    return { state: this.state, calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures, phase: this.race?.phase, player: this.race ? { s: this.race.player.vehicle.s, speed: this.race.player.vehicle.speed, lap: this.race.player.lapsCompleted, pos: this.race.player.position } : null };
  }
}

function tick() { return new Promise((r) => setTimeout(r, 0)); }
function fmtTime(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); }
