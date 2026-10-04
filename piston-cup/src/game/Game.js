// Game glue: boot -> menu / car showroom -> race -> results. Integrates track, world, cars, physics, AI/race, camera, FX, audio, UI.
import * as THREE from 'three';
import { ROSTER, BY_ID } from '../data/roster.js';
import { LAIS } from '../data/trackdef.js';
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
import { Driver } from '../ai/Driver.js';
import { BODY } from '../data/dims.js';
import { UI } from '../ui/UI.js';
import { GameAudio } from '../audio/GameAudio.js';

const _p = { x: 0, y: 0, z: 0 }, _q = { x: 0, y: 0, z: 0, w: 1 };
const TOAST_KIND = { green: 'good', yellow: 'warn', red: 'bad', white: 'info', purple: 'good', info: 'info', good: 'good', warn: 'warn', bad: 'bad' };
const tick = () => new Promise((r) => setTimeout(r, 0));
const fmtTime = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); };

export class Game {
  constructor(root) {
    this.root = root;
    this.stage = document.createElement('div'); this.stage.style.cssText = 'position:absolute;inset:0;background:#000';
    this.uiRoot = document.createElement('div'); this.uiRoot.style.cssText = 'position:absolute;inset:0';
    root.appendChild(this.stage); root.appendChild(this.uiRoot);
    this.state = 'boot';
    this.settings = { quality: 'high', resolutionScale: 1, fov: 62 };
    this.selectedId = 'lightning-mcqueen';
    this.models = new Map();
    this.time = 0; this.paused = false; this.raceOpts = null;
    this.showroomT = 0; this.showroom = null;
  }

  // ------------------------------------------------------------------ boot
  async boot() {
    this.ui = new UI(this.uiRoot, { roster: ROSTER, track: null });
    this.ui.onAction = (type, payload) => this._onUI(type, payload);
    this.ui.showLoading(0.05, 'Building the speedway…'); await tick();
    this.track = new Track(LAIS);
    this.ui.setTrack?.(this.track);
    const q = this._savedQuality();
    this.pipeline = new Pipeline(this.stage, { quality: q });
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, innerWidth / innerHeight, 0.25, 7000);
    this.ui.showLoading(0.15, 'Painting the asphalt…'); await tick();
    this.world = createWorld({ renderer: this.pipeline.renderer, track: this.track, quality: q });
    this.scene = this.world.scene; this.scene.add(this.camera);
    if (this.world.info?.exposureHint) this.pipeline.setExposure(this.world.info.exposureHint);
    this.pipeline.setScene(this.scene, this.camera);
    this.ui.showLoading(0.6, 'Tuning the engines…'); await tick();
    this.rig = new CameraRig(this.camera, this.track);
    this.fx = new Effects(this.scene, this.track);
    if (this.world.rubber) this.fx.setRubber(this.world.rubber);
    this.input = new Input(); this.shaper = new InputShaper();
    this.audio = new GameAudio();
    this.ui.onSound = (n) => { if (this.audio.started) this.audio.playSfx(n === 'confirm' ? 'ui-confirm' : 'ui-click', { intensity: 0.6 }); };
    addEventListener('resize', () => this._resize());
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => this._unlockAudio(), { capture: true });
    this._applySettings(this.ui.getSettings?.() || {});
    this.ui.showLoading(0.9, 'Warming the tyres…'); await tick();
    this._enterMenu();
    this.ui.hideLoading?.();
    this.last = performance.now();
    this.manual = new URLSearchParams(location.search).has('manual');   // headless QA: drive frames explicitly via __game.renderFrame()
    if (!this.manual) requestAnimationFrame((t) => this._frame(t));
    window.__game = this; window.__ready = true;
  }

  _savedQuality() { try { return JSON.parse(localStorage.getItem('pc-settings') || '{}').quality || this.settings.quality; } catch { return this.settings.quality; } }
  _unlockAudio() { if (this.audio && !this.audio.started) { this.audio.started = true; try { this.audio.start(); } catch (e) { /* audio is optional */ } } }
  _resize() { this.pipeline.resize(); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }

  _applySettings(s) {
    if (!s) return;
    Object.assign(this.settings, s);
    const q = this.settings.quality;
    if (QUALITY[q] && q !== this.pipeline.quality) { this.pipeline.setQuality(q); this.world.setQuality?.(q); }
    if (this.settings.resolutionScale) this.pipeline.setResolutionScale?.(this.settings.resolutionScale);
    this.fx.setDensity({ low: 0.4, medium: 0.7, high: 1, ultra: 1.3 }[q] || 1);
    if (this.settings.fov) this.rig.baseFov = this.settings.fov;
    if (this.settings.volumes && this.audio?.setVolumes) this.audio.setVolumes(this.settings.volumes);
  }

  // ------------------------------------------------------------------ UI actions
  _onUI(type, p) {
    switch (type) {
      case 'settings-changed': this._applySettings(p?.settings); break;
      case 'select-car': if (p?.id) { this.selectedId = p.id; this._showroomCar(p.id); } break;
      case 'confirm-car': if (p?.id) { this.selectedId = p.id; } this.state = 'menu'; this._buildShowroom(this.selectedId); break;
      case 'open-carselect': this._enterShowroom(); break;
      case 'start-race': this.startRace(p || {}); break;
      case 'pause': this.setPaused(true); break;
      case 'resume': this.setPaused(false); break;
      case 'restart': case 'race-again': this.startRace(this.raceOpts || {}); break;
      case 'change-car': this._teardownRace(); this._enterShowroom(); break;
      case 'quit-to-menu': case 'main-menu': this._teardownRace(); this._enterMenu(); break;
      case 'pit-request': { const on = this.race?.playerPit?.request(); this.ui.toast(on ? 'PIT REQUESTED — enter pit road' : 'PIT CANCELLED', 'info'); break; }
      default: break;
    }
  }

  // ------------------------------------------------------------------ menu / showroom (cars parked on the front stretch)
  _enterMenu() { this._teardownRace(); this.state = 'menu'; this._buildShowroom(this.selectedId); this.ui.hideAll(); this.ui.showMainMenu(); }
  _enterShowroom() { this.state = 'showroom'; this._buildShowroom(this.selectedId); this.ui.showCarSelect({ selectedId: this.selectedId }); }

  _carFor(racer, quality) {
    let e = this.models.get(racer.id);
    if (!e) { e = { model: createCarModel(racer, { quality: quality || this.pipeline.quality }) }; this.models.set(racer.id, e); }
    return e;
  }

  _buildShowroom(id) {
    if (this.showroom) { for (const c of this.showroom.cars) this.showroom.group.remove(c.obj); this.scene.remove(this.showroom.group); }
    const group = new THREE.Group(); this.scene.add(group);
    this.showroom = { group, id, cars: [] };
    const feat = ['lightning-mcqueen', 'the-king', 'chick-hicks'];
    const place = (rid, s, n) => {
      const racer = BY_ID[rid]; if (!racer) return;
      const e = this._carFor(racer, 'high'); const w = this.track.worldFromTrack(s, n);
      const o = e.model.object3d; o.position.set(w.x, w.y, w.z); o.rotation.set(0, w.theta, 0, 'YXZ'); o.visible = true;
      group.add(o); this.showroom.cars.push({ id: rid, obj: o, model: e.model });
    };
    place(id, -18, 5);
    if (this.state === 'menu') feat.filter((f) => f !== id).slice(0, 2).forEach((f, i) => place(f, -18 - (i + 1) * 12, i ? -3 : 5));
    this.showroomT = 0;
  }
  _showroomCar(id) { if (this.showroom && this.showroom.id !== id) this._buildShowroom(id); }

  _updateShowroom(dt) {
    this.showroomT += dt;
    const sr = this.showroom; const c = sr?.cars[0]; if (!c) return;
    const p = c.obj.position, menu = this.state === 'menu';
    const t = this.showroomT * (menu ? 0.1 : 0.25), R = menu ? 13 : 8.5, h = menu ? 2.4 : 1.8;
    const a = c.obj.rotation.y + Math.PI * 0.22 + t;
    this.camera.position.set(p.x + Math.sin(a) * R, p.y + h, p.z + Math.cos(a) * R);
    this.camera.lookAt(p.x, p.y + 0.7, p.z);
    this.camera.fov = menu ? 34 : 30; this.camera.updateProjectionMatrix();
    const W = innerWidth, H = innerHeight, r = this.ui.carPreviewRect;
    if (r && r.width > 50) this.camera.setViewOffset(W, H, -((r.left + r.width / 2) - W / 2), -((r.top + r.height / 2) - H / 2), W, H); else this.camera.clearViewOffset();
    const st = { wheels: [0, 1, 2, 3].map(() => ({ steer: 0, spin: 0, compression: 0 })), brake: 0, throttle: 0, speed: 0, rpm: 1000, damage: { front: 0, rear: 0, left: 0, right: 0 }, time: this.time };
    for (const car of sr.cars) car.model.update(st, dt);
    this.world.update(dt, this.camera, p);
  }

  // ------------------------------------------------------------------ race
  startRace(opts) {
    this._teardownRace();
    this.camera.clearViewOffset();
    if (opts.carId) this.selectedId = opts.carId;
    const o = this.raceOpts = Object.assign({ laps: 10, difficulty: 'pro', preset: 'field', opponents: 35, cautions: true, start: 'rolling', mode: 'race', camera: 'chase', damage: 'cosmetic', tyreFuel: 'normal', pitStops: true, assists: { abs: true, tcs: true, stability: true, steerAssist: true, autoShift: true } }, opts);
    if (this.showroom) { for (const c of this.showroom.cars) this.showroom.group.remove(c.obj); this.scene.remove(this.showroom.group); this.showroom = null; }
    this._applySettings({ quality: o.quality, resolutionScale: o.resolutionScale, fov: o.fov, volumes: o.volumes });
    this.state = 'loading'; this.ui.hideAll(); this.ui.showLoading(0.2, 'Lining up the field…');
    setTimeout(() => { try { this._startRaceNow(o); } catch (e) { console.error(e); this.ui.showLoading(0, 'Failed to start: ' + e.message); } }, 30);
  }

  _startRaceNow(o) {
    this.physics = new PhysicsWorld(this.track);
    const player = BY_ID[this.selectedId] || ROSTER[0];
    const scale = { off: 0, normal: 1, realistic: 2 }, tf = scale[o.tyreFuel ?? o.tireWear] ?? 1, dmg = { off: 0, cosmetic: 0.5, full: 1.5 }[o.damage] ?? 0.5;
    this.race = new RaceManager({
      track: this.track, physics: this.physics, roster: ROSTER, playerId: player.id,
      options: { laps: o.laps, difficulty: o.difficulty, start: o.start, mode: o.mode, cautions: o.cautions, pits: o.pitStops !== false, opponents: o.opponents, opponentIds: o.opponentIds, preset: o.preset, playerGrid: o.playerGrid },
      createVehicle: (racer) => { const v = new Vehicle(buildSpec(racer.perf, racer.archetype), this.track); v.options = Object.assign(v.options || {}, { tireWearScale: tf, fuelScale: tf, damageScale: dmg }); this.physics.add(v); return v; },
      onEvent: (type, payload) => this._onRaceEvent(type, payload),
    });
    Object.assign(this.race.player.vehicle.assists, o.assists || {});
    this.carObjs = [];
    const total = this.race.cars.length; let n = 0;
    for (const c of this.race.cars) {
      const e = this._carFor(c.racer, c.isPlayer ? 'high' : 'medium'); c.model = e.model; c.model.object3d.visible = true;
      this.scene.add(c.model.object3d); this.carObjs.push(c);
      if ((++n & 7) === 0) this.ui.showLoading(0.2 + 0.7 * n / total, 'Painting the cars…');
    }
    this.rig.setMode(o.camera || 'chase'); this.audio?.setCameraMode?.(o.camera || 'chase');
    this.fx.clear();
    this.ui.hideAll(); this.ui.hideLoading?.(); this.ui.showHud(true);
    this.state = 'racing'; this.paused = false; this.countdown = 4.5; this.countdownShown = null;
    for (let i = 0; i < 30; i++) this.physics.step(1 / 60);          // let suspensions settle on the surface
    this.race.startCountdown();
    this.race.update(0.0001);
    if (this.race.phase === 'pace') { this.ui.toast('ROLLING START — hold your place behind the pace car', 'info', 4000); this.ui.radio?.('Crew chief', 'Green flag at the start/finish line. Stay in the line!'); }
  }

  _teardownRace() {
    if (this.carObjs) for (const c of this.carObjs) { this.scene.remove(c.model.object3d); this.audio?.removeCar?.(c.id); }
    this.carObjs = null; this.race = null; this.physics = null;
    this.fx?.clear(); this.ui?.showHud?.(false);
  }

  _onRaceEvent(type, p) {
    const ui = this.ui, a = this.audio; const T = (t, k, ms) => ui.toast(t, TOAST_KIND[k] || 'info', ms);
    switch (type) {
      case 'green': T('GREEN FLAG — GO!', 'green'); ui.showFlag('green'); a?.playSfx?.('flag'); setTimeout(() => ui.showFlag(null), 2500); break;
      case 'caution': T('CAUTION — YELLOW FLAG', 'yellow'); ui.showFlag('yellow'); a?.playSfx?.('flag'); ui.radio?.('Crew chief', 'Caution is out. Pace speed — stay in line.'); break;
      case 'restart': T('RESTART COMING — GET READY', 'info'); break;
      case 'white': T('WHITE FLAG — LAST LAP', 'white'); ui.showFlag('white'); break;
      case 'checkered': ui.showFlag('checkered'); T('CHECKERED FLAG', 'info'); a?.playSfx?.('crowd-cheer'); break;
      case 'bestlap': T('FASTEST LAP  ' + fmtTime(p.time), 'purple'); break;
      case 'crash': if (p.car?.isPlayer) T('WRECK! Press R to recover', 'red'); a?.playSfx?.('crowd-gasp'); break;
      case 'towed': T('Towed back to the track', 'warn'); break;
      case 'pit-start': if (p.car.isPlayer) T('PIT STOP — SERVICE UNDERWAY', 'info'); a?.playSfx?.('pit-gun'); break;
      case 'pit-end': if (p.car.isPlayer) { T('GO GO GO!', 'green'); ui.radio?.('Crew chief', 'Tyres and fuel done. Watch the limiter.'); } break;
      case 'finish': if (p.car.isPlayer) T('YOU FINISHED P' + p.position, 'info'); break;
      case 'raceover': setTimeout(() => { if (this.state === 'racing' && this.race) { this.state = 'results'; ui.showHud(false); ui.showFlag(null); ui.showResults(this._resultsPayload(p)); } }, 1800); break;
      default: break;
    }
  }

  _resultsPayload(rows) {
    const lead = rows[0]; let fastest = null;
    for (const r of rows) if (r.bestLap && (!fastest || r.bestLap < fastest.bestLap)) fastest = r;
    return { mode: this.raceOpts.mode, laps: this.raceOpts.laps, playerId: this.selectedId, trackName: LAIS.name, fastestId: fastest?.id,
      rows: rows.map((r) => ({ position: r.position, id: r.id, bestLap: r.bestLap, totalTime: r.finishTime, gap: r.position === 1 ? 0 : r.gap, lapsDown: lead ? Math.max(0, lead.laps - r.laps) : 0, dnf: r.out, isPlayer: r.isPlayer })) };
  }

  setPaused(p) { this.paused = p; if (p) this.ui.showPause(); else { this.ui.hidePause?.(); this.ui.hideAll(); this.ui.showHud(true); } }

  // ------------------------------------------------------------------ main loop
  renderFrame(dt = 1 / 60) { this._step(dt); }   // headless/manual: simulate dt seconds + render one frame
  _frame(now) { const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this._step(dt); requestAnimationFrame((t) => this._frame(t)); }

  _step(dt) {
    this.time += dt;
    try {
      if (this.state === 'menu' || this.state === 'showroom') this._updateShowroom(dt);
      else if ((this.state === 'racing' || this.state === 'results') && this.race) this._updateRace(dt);
      const pv = this.state === 'racing' && this.race ? this.race.player.vehicle : null;
      this.pipeline.speedBlur = pv ? Math.min(1, Math.max(0, (pv.speed - 40) / 50)) : 0;
      this.pipeline.render(dt);
    } catch (e) { console.error(e); }
  }

  _updateRace(dt) {
    const race = this.race, inp = this.input;
    const raw = inp.poll();
    if (!this.ui.menuOpen) {
      if (inp.consume('pause') && this.state === 'racing') this.setPaused(!this.paused);
      if (inp.consume('camera')) { const m = this.rig.nextMode(); this.ui.toast('Camera: ' + m.toUpperCase(), 'info', 1200); this.audio?.setCameraMode?.(m); }
      if (inp.consume('reset')) race.recover();
      if (inp.consume('pit')) this._onUI('pit-request');
      if (inp.consume('mute')) { this._muted = !this._muted; this.audio?.setMuted?.(this._muted); }
      if (inp.consume('horn')) this.audio?.playSfx?.('horn', { intensity: 1 });
      this.rig.lookBack = inp.lookBack;
    }
    if (this.paused) { this.pipeline.speedBlur = 0; return; }

    if (race.phase === 'grid') {
      this.countdown -= dt; const n = Math.ceil(this.countdown);
      if (n !== this.countdownShown) {
        this.countdownShown = n;
        if (n > 0 && n <= 3) { this.ui.setCountdown(n); this.audio?.playSfx?.('countdown-beep'); }
        else if (n <= 0) { this.ui.setCountdown('GO'); this.audio?.playSfx?.('countdown-go'); setTimeout(() => this.ui.setCountdown(null), 1200); }
      }
      if (this.countdown <= 0) race.begin();
    }

    const pv = race.player.vehicle;
    if (!race.player.driver) {
      this.shaper.update(this.ui.menuOpen ? { throttle: 0, brake: 0, steer: 0, handbrake: 0, device: raw.device } : raw, dt, pv);
      pv.input.shiftUp = !!raw.shiftUp; pv.input.shiftDown = !!raw.shiftDown;
    }

    this.physics.step(dt);
    race.update(dt);

    // models
    const cp = this.camera.position;
    for (const c of this.carObjs) {
      const o = c.model.object3d;
      if (c.out) { o.visible = false; continue; }
      const v = c.vehicle; v.getModelTransform(_p, _q);
      o.visible = true; o.position.set(_p.x, _p.y, _p.z); o.quaternion.set(_q.x, _q.y, _q.z, _q.w);
      const d = Math.hypot(_p.x - cp.x, _p.z - cp.z);
      if (d < 280 || c.isPlayer) c.model.update({ wheels: v.wheels, brake: v.brakeLights ? 1 : v.input.brake, throttle: v.input.throttle, speed: v.speed, rpm: v.rpm, damage: v.damage, time: this.time }, dt);
      c.model.setLOD?.(d);
    }
    // camera, world, fx
    let rough = 0; for (const w of pv.wheels) if (w.surface >= 3) rough = 1;
    this.rig.update(dt, pv, { rough });
    const li = pv.lastImpact;
    if (li && li.type && li.t !== this._impactT) { this._impactT = li.t; this.rig.impact(Math.min(1.5, (li.speed || 0) / 25)); this.audio?.playSfx?.(li.type === 'wall' ? 'impact-wall' : 'impact-car', { intensity: Math.min(1, (li.speed || 0) / 30) }); }
    this.world.update(dt, this.camera, pv.position);
    this._fxVehicles = this._fxVehicles || []; this._fxVehicles.length = 0;
    for (const c of this.carObjs) if (!c.out) this._fxVehicles.push(c.vehicle);
    this.fx._viewportH = this.pipeline.size.y;
    this.fx.update(dt, this._fxVehicles, this.camera);
    // audio
    if (this.audio?.started) {
      this.camera.getWorldDirection(this._fwd || (this._fwd = new THREE.Vector3()));
      this.audio.update(dt, { pos: this.camera.position, vel: { x: 0, y: 0, z: 0 }, forward: this._fwd, up: { x: 0, y: 1, z: 0 } });
      for (const c of this.carObjs) {
        if (c.out) continue; const v = c.vehicle; let skid = 0; for (const w of v.wheels) if (w.skid > skid) skid = w.skid;
        this.audio.updateCar(c.id, { rpm: v.rpm, throttle: v.input.throttle, load: v.engineLoad ?? v.input.throttle, speed: v.speed, pos: v.position, vel: v.velocity, isPlayer: c.isPlayer, skid, surface: v.wheels[0].surface });
      }
    }
    // HUD
    const hs = race.hudState(); if (race.playerPit) hs.pit = race.playerPit.hud();
    this.ui.hud.update(hs);
  }

  // let the AI drive the player's car (attract mode / headless QA); pass false to give control back
  setAutopilot(on) {
    const race = this.race; if (!race) return;
    const c = race.player;
    if (on && !c.driver) c.driver = new Driver({ racer: c.racer, vehicle: c.vehicle, track: this.track, line: race.line, est: c.vehicle, difficulty: this.raceOpts?.difficulty || 'pro', seed: 3, length: (BODY[c.racer.archetype] || BODY.stock).length });
    if (!on) c.driver = null;
  }

  // headless-test helpers ---------------------------------------------------------------------------
  advance(seconds, step = 1 / 60) { for (let t = 0; t < seconds; t += step) { this.time += step; if (this.state === 'racing' && this.race) this._updateRace(step); } }
  info() {
    const r = this.pipeline.renderer.info;
    return { state: this.state, calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures, phase: this.race?.phase, player: this.race ? { s: this.race.player.vehicle.s, speed: this.race.player.vehicle.speed, lap: this.race.player.lapsCompleted, pos: this.race.player.position } : null };
  }
}
