// Aircraft system (agent P): JSBSim flight dynamics (WebAssembly) + controls + world interaction.
// Contract: ARCHITECTURE.md §7.
//
//   engine.aircraft = { types, keymap, player, spawn(typeId, spawn), reset(), fdmModule, ... }
//   player = { id, type, pose{position,quaternion}, velocity, angularVelocity, state, controls, lights, fdm{get,set},
//              model, eye, autopilot, cg, flightModel }
//
// Physics runs in fixedUpdate at the engine's 120 Hz (ORDER.AIRCRAFT); pose is interpolated with engine.time.alpha.
// The visual model (agent M, src/aircraft/models) is placed at the pose by a second system (ORDER.AIRCRAFT_VIS).
import * as THREE from 'three';
import { ORDER } from '../core/engine.js';
import { fetchArrayBuffer, fetchJSON, fetchText } from '../core/net.js';
import { AIRCRAFT, AIRCRAFT_BY_ID } from './types.js';
import { loadJSBSimModule } from './fdm/jsbsim.js';
import { FlightModel } from './fdm/flightmodel.js';
import { FDM_CONFIGS } from './fdm/configs.js';
import { FlightControls } from './controls/index.js';
import { FLIGHT_KEYMAP } from './controls/keymap.js';

export { FLIGHT_KEYMAP };

export async function create(engine, { onProgress } = {}) {
  const sys = new AircraftSystem(engine);
  try { await sys.init(onProgress); } catch (err) {
    console.error('[aircraft] JSBSim init failed', err);
    return null;
  }
  engine.addSystem(sys.visual);
  return sys;
}

class AircraftSystem {
  constructor(engine) {
    this.engine = engine;
    this.name = 'aircraft';
    this.order = ORDER.AIRCRAFT;
    this.types = AIRCRAFT;
    this.keymap = FLIGHT_KEYMAP;
    this.player = null;
    this.fm = null;
    this.mod = null;
    this.index = null;
    this.bundles = new Map();
    this.models = new Map();        // typeId -> model (M) | placeholder
    this.controls = new FlightControls(engine);
    this.lastSpawn = null;
    this.ready = false;
    this.perf = { stepUs: 0, n: 0 };
    this._pos = new THREE.Vector3(); this._quat = new THREE.Quaternion();
    this._crashEmitted = false;
    this._spawnSeq = 0;
    const self = this;
    this.visual = { name: 'aircraft-visual', order: ORDER.AIRCRAFT_VIS, update(dt) { self._updateVisual(dt); } };
    this._logs = [];
  }

  async init(onProgress) {
    onProgress?.(0.05, 'flight model');
    const onLog = (level, text) => this._log(level, text);
    const forceJs = this.engine.params?.fdm === 'js';
    this.index = await fetchJSON('fdm/aircraft.json');
    let mod = null;
    if (!forceJs) {
      try {
        const bytes = await fetchArrayBuffer('fdm/jsbsim.wasm');
        onProgress?.(0.6, 'flight model');
        mod = await loadJSBSimModule({ wasmBytes: bytes, onLog });
      } catch (err) {
        console.warn(`[aircraft] WebAssembly JSBSim unavailable (${err?.name || 'Error'}: ${String(err?.message || err).slice(0, 160)}) - using the JavaScript build`);
      }
    }
    if (!mod) {
      if (forceJs) console.info('[aircraft] fdm=js: using the JavaScript build of JSBSim');
      mod = await loadJSBSimModule({ factory: await importJsBuild(), onLog });
    }
    this.mod = mod;
    this.fdmModule = mod;
    this.fdmKind = mod.kind;
    onProgress?.(1, 'flight model');
  }

  _log(level, text) {
    const t = String(text).trim();
    if (!t) return;
    this._logs.push(t); if (this._logs.length > 200) this._logs.shift();
    if (level >= 4) console.warn('[jsbsim]', t);
  }

  async _bundle(typeId) {
    if (this.bundles.has(typeId)) return this.bundles.get(typeId);
    const entry = this.index?.aircraft?.[typeId];
    if (!entry) throw new Error(`no FDM for aircraft ${typeId}`);
    const b = await fetchJSON(entry.file);
    this.bundles.set(typeId, b);
    return b;
  }

  /** Load (once per type) and place the aircraft. spawn = resolveSpawn() result. */
  async spawn(typeId = 'c172p', spawn) {
    if (!AIRCRAFT_BY_ID[typeId]) typeId = 'c172p';
    const seq = ++this._spawnSeq;
    const engine = this.engine;
    this.ready = false;
    if (!this.fm || this.fm.typeId !== typeId) {
      const bundle = await this._bundle(typeId);
      if (seq !== this._spawnSeq) return;
      if (this.fm) { this.fm.dispose(); this.fm = null; }
      this.fm = new FlightModel(this.mod, typeId, bundle, engine.world, { onLog: (l, t) => this._log(l, t) });
    }
    const fm = this.fm;
    this.lastSpawn = spawn;
    fm.setWind(engine.env?.wind || new THREE.Vector3(), engine.env?.weather?.turbulence ?? 0);
    const t0 = performance.now();
    fm.spawn(spawn);
    this.spawnMs = performance.now() - t0;
    this.controls.reset(fm);
    // player object (stable identity across re-spawns of the same type)
    if (!this.player || this.player.id !== typeId) this.player = this._makePlayer(typeId);
    const P = this.player;
    P.state = fm.state; P.velocity = fm.velocity; P.angularVelocity = fm.angularVelocity; P.flightModel = fm;
    this._defaultLights(spawn);
    fm.interpolate(1, P.pose.position, P.pose.quaternion);
    // visual model
    let model = this.models.get(typeId);
    if (!model) {
      model = await this._loadModel(typeId);
      if (seq !== this._spawnSeq) return;
      this.models.set(typeId, model);
    }
    for (const [id, m] of this.models) if (m?.object3d) { if (id === typeId) { if (!m.object3d.parent) engine.scene.add(m.object3d); } else m.object3d.removeFromParent(); }
    P.model = model;
    P.eye = model?.eye && model.eye.isVector3 ? model.eye : new THREE.Vector3().fromArray(FDM_CONFIGS[typeId].eye);
    this._placeModel(P, 0);
    this._crashEmitted = false;
    this.ready = true;
    engine.events.emit('aircraftLoaded', { id: typeId, trimmed: fm.trimmed });
  }

  reset() {
    if (!this.fm || !this.lastSpawn) return;
    const typeId = this.fm.typeId;
    const sp = this.engine.currentFlight?.spawn || this.lastSpawn;
    this.fm.setWind(this.engine.env?.wind || new THREE.Vector3(), this.engine.env?.weather?.turbulence ?? 0);
    this.fm.spawn(sp);
    this.controls.reset(this.fm);
    this._defaultLights(sp);
    this.fm.interpolate(1, this.player.pose.position, this.player.pose.quaternion);
    this._crashEmitted = false;
    this.engine.events.emit('reset', { id: typeId });
  }

  _makePlayer(typeId) {
    const self = this;
    const P = {
      id: typeId, type: AIRCRAFT_BY_ID[typeId],
      pose: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() },
      velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
      state: null, controls: this.controls.controls, autopilot: this.controls.autopilot,
      lights: { nav: true, beacon: true, strobe: true, landing: false, taxi: false, logo: false },
      model: null, eye: new THREE.Vector3(), flightModel: null,
      cg: new THREE.Vector3(),
      fdm: {
        /** Any JSBSim property ('fcs/left-aileron-pos-norm', '/fdm/jsbsim/...', FG absolute paths). NaN if missing. */
        get(path) { const f = self.fm?.fdm; if (!f) return NaN; return f.get(path.startsWith('/fdm/jsbsim/') ? path.slice(12) : path); },
        set(path, v) { const f = self.fm?.fdm; if (!f) return false; return f.set(path.startsWith('/fdm/jsbsim/') ? path.slice(12) : path, v); },
        handle(path) { return self.fm?.fdm?.handle(path) ?? -1; },
        getH(h) { return self.fm?.fdm?.getH(h) ?? NaN; },
        has(path) { return !!self.fm?.fdm?.has(path); },
        catalog() { return self.fm?.fdm?.catalog() ?? []; },
        get model() { return self.fm?.bundle?.model; },
      },
      /** body-frame vector (relative to the VRP) -> world position */
      bodyToWorld(v, out = new THREE.Vector3()) { return out.copy(v).applyQuaternion(P.pose.quaternion).add(P.pose.position); },
    };
    return P;
  }

  _defaultLights(spawn) {
    const L = this.player?.lights; if (!L) return;
    const night = (this.engine.env?.nightFactor ?? 0) > 0.3;
    L.nav = true; L.beacon = true; L.strobe = true;
    L.landing = !!spawn?.onGround || night; L.taxi = !!spawn?.onGround; L.logo = night;
  }

  async _loadModel(typeId) {
    try {
      const mod = await import('./models/index.js');
      if (mod?.loadAircraftModel) {
        const m = await mod.loadAircraftModel(typeId, this.engine);
        if (m?.object3d) return m;
      }
    } catch (err) {
      console.warn(`[aircraft] visual model for ${typeId} unavailable, using a placeholder:`, err?.message || err);
    }
    return makePlaceholder(typeId, this.fm);
  }

  // -------------------------------------------------------------------------------------------
  fixedUpdate(dt) {
    const fm = this.fm;
    if (!this.ready || !fm) return;
    if (fm.crash) return;
    const t0 = performance.now();
    this.controls.fixed(dt, fm);
    fm.step(dt);
    const us = (performance.now() - t0) * 1000;
    this.perf.stepUs += (us - this.perf.stepUs) * 0.02; this.perf.n++;
    if (fm.events.length) this._drainEvents();
  }

  _drainEvents() {
    const fm = this.fm, ev = this.engine.events, C = this.controls;
    for (const e of fm.events) {
      if (e.type === 'crash' && !this._crashEmitted) {
        this._crashEmitted = true;
        C.setAutopilot(false, fm, true);
        ev.emit('crash', { reason: e.reason, detail: e.detail, id: fm.typeId });
      } else if (e.type === 'touchdown') ev.emit('touchdown', { sink: e.sink, ias: e.ias });
      else if (e.type === 'hardlanding') C.toast('hard', { v: Math.round(e.sink / 0.00508) });
      else if (e.type === 'tailstrike') C.toast('tail');
      else if (e.type === 'enginesStarted') C.toast('started');
      else if (e.type === 'engineStartFailed') C.toast('startFail');
    }
    fm.events.length = 0;
  }

  update(dt) {
    const fm = this.fm, P = this.player, engine = this.engine;
    if (!fm || !P) return;
    const inp = engine.input;
    // reset: Shift+R any time, R when crashed or paused
    if (inp?.pressed('KeyR') && (inp.shift || fm.crash || engine.time.paused)) { this.reset(); return; }
    if (!this.ready) return;
    this.controls.update(dt, fm);
    this.controls.applyActions(fm, P);
    if (!engine.time.paused) fm.setWind(engine.env?.wind || fm.wind, engine.env?.weather?.turbulence ?? 0);
    fm.interpolate(fm.crash ? 1 : engine.time.alpha, P.pose.position, P.pose.quaternion);
    P.cg.copy(fm.cgWorld);
  }

  _updateVisual(dt) {
    const P = this.player;
    if (!P || !P.model) return;
    this._placeModel(P, dt);
  }

  _placeModel(P, dt) {
    const m = P.model; if (!m?.object3d) return;
    m.object3d.position.copy(P.pose.position);
    m.object3d.quaternion.copy(P.pose.quaternion);
    if (m.update) { try { m.update(P, dt); } catch (err) { if (!this._modelErr) { this._modelErr = true; console.error('[aircraft] model.update failed', err); } } }
  }

  /** Debug/test helper: advance the simulation n frames with the full engine loop (input -> update, physics -> fixedUpdate). */
  debugFrames(n = 1, dtFrame = 1 / 60) {
    const e = this.engine;
    for (let i = 0; i < n; i++) e.frame(e._last + dtFrame * 1000);
  }

  dispose() {
    for (const m of this.models.values()) m?.dispose?.();
    this.models.clear();
    this.fm?.dispose(); this.fm = null;
    this.engine.removeSystem(this.visual);
  }
}

// ---------------------------------------------------------------------------------------------
/**
 * Pure-JavaScript JSBSim (fdm/jsbsim-asm.js, ~4.5 MB) for pages whose CSP refuses WebAssembly. Kept out of app.js: loaded
 * with a runtime dynamic import of a page-relative URL (esbuild leaves non-literal imports alone); if that is refused too,
 * fetched as text and imported from a Blob URL.
 */
async function importJsBuild() {
  const path = 'fdm/jsbsim-asm.js';
  const url = new URL(path, document.baseURI).href;
  try {
    return (await import(/* @vite-ignore */ url)).default;
  } catch (err) {
    const text = await fetchText(path);
    const blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    try { return (await import(/* @vite-ignore */ blobUrl)).default; } finally { URL.revokeObjectURL(blobUrl); }
  }
}

// ---------------------------------------------------------------------------------------------
// Placeholder airframe when agent M's model is not available (VRP-relative, body frame).
function makePlaceholder(typeId, fm) {
  const dims = { c172p: { len: 8.3, span: 11.0, r: 0.62, tailH: 2.0 }, a320: { len: 37.6, span: 34.1, r: 2.0, tailH: 6.0 }, f16: { len: 15.0, span: 9.4, r: 0.75, tailH: 2.6 } }[typeId] || { len: 10, span: 10, r: 0.8, tailH: 2 };
  const g = new THREE.Group(); g.name = `aircraft-placeholder:${typeId}`;
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.45, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.6 });
  const cg = fm ? fm.structToBody(fm.cg0) : new THREE.Vector3();
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(dims.r, dims.len - 2 * dims.r, 6, 16), mat);
  fus.rotation.x = Math.PI / 2; fus.position.set(0, cg.y + dims.r * 0.3, cg.z);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(dims.span, dims.r * 0.18, dims.len * 0.14), mat);
  wing.position.set(0, cg.y + (typeId === 'c172p' ? dims.r * 1.1 : 0), cg.z);
  const htail = new THREE.Mesh(new THREE.BoxGeometry(dims.span * 0.34, dims.r * 0.12, dims.len * 0.08), mat);
  htail.position.set(0, cg.y + dims.r * 0.4, cg.z + dims.len * 0.44);
  const vtail = new THREE.Mesh(new THREE.BoxGeometry(dims.r * 0.12, dims.tailH, dims.len * 0.1), mat);
  vtail.position.set(0, cg.y + dims.r + dims.tailH * 0.45, cg.z + dims.len * 0.43);
  g.add(fus, wing, htail, vtail);
  if (fm) for (const c of fm.contacts) if (c.kind === 'gear') {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(dims.r * 0.3, dims.r * 0.3, dims.r * 0.2, 12), dark);
    const p = fm.structToBody(c.loc); w.rotation.z = Math.PI / 2; w.position.set(p.x, p.y + dims.r * 0.3, p.z);
    g.add(w);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { object3d: g, meta: { placeholder: true }, eye: new THREE.Vector3().fromArray(FDM_CONFIGS[typeId]?.eye || [0, 1, -2]), update() {}, setView() {}, dispose() { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); mat.dispose(); dark.dispose(); g.removeFromParent(); } };
}
