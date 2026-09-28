// Audio (agent H) -> engine.audio, ORDER.AUDIO. Web Audio engine/environment sound for the player aircraft.
//  * AudioContext is created on the first user gesture (autoplay policy); sounds are decoded in the background
//    (OfflineAudioContext) after 'ready' or on unlock, so nothing blocks loading.
//  * Engine layers cross-faded + pitch-shifted by rpm / N1 / N2 / afterburner (profiles.js, from FlightGear XML).
//  * Cockpit vs external: separate interior sets (A320, F-16) or a muffled interior path (C172); external sound
//    is spatialized at the aircraft with distance attenuation, air absorption (low-pass), front/rear weighting
//    and Doppler (relative velocity of aircraft and camera).
//  * Wind by airspeed, tyre rumble, touchdown squeal, gear/flaps motors, trim wheel, speedbrake airflow, stall
//    warning, crash, autopilot disconnect, A320 GPWS altitude callouts.
//  * Master volume = settings 'volume' x !settings 'muted'. Silent while paused. Never throws on missing data.
import * as THREE from 'three';
import { ORDER } from '../core/engine.js';
import { AIRCRAFT_BY_ID } from '../aircraft/types.js';
import { SoundBank } from './bank.js';
import { profileFor, COMMON_SOUNDS } from './profiles.js';

const C_SOUND = 343, KT = 0.514444;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const arr = (v, i) => (Array.isArray(v) ? fin(v[i] ?? v[0], NaN) : fin(v, NaN));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const GPWS = [2500, 1000, 500, 400, 300, 200, 100, 50, 40, 30, 20, 10];

class AudioSystem {
  constructor(engine) {
    this.name = 'audio'; this.order = ORDER.AUDIO; this.engine = engine;
    this.bank = new SoundBank(); this.ctx = null; this.profile = null; this.set = null; this.env = null;
    this.loading = false; this.dop = 1; this.abS = 0; this.intMix = 0;
    this._camPrev = new THREE.Vector3(); this._camVel = new THREE.Vector3(); this._haveCam = false;
    this._rel = new THREE.Vector3(); this._u = new THREE.Vector3(); this._fwd = new THREE.Vector3(); this._camF = new THREE.Vector3(); this._camU = new THREE.Vector3();
    this.w = this._freshWatch();
    this._off = [];
    const on = (t, f) => this._off.push(engine.events.on(t, f));
    on('settings', ({ key }) => { if (key === 'volume' || key === 'muted') this._master(); });
    on('crash', (p) => this._onCrash(p?.reason));
    on('reset', () => { this.w = this._freshWatch(); });
    on('spawn', () => { this.w = this._freshWatch(); this._ensureProfile(); });
    on('aircraftLoaded', () => this._ensureProfile());
    on('ready', () => { if (!engine.params?.test) setTimeout(() => this._ensureProfile(), 1500); });
    this._gesture = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, this._gesture, { capture: true, passive: true });
  }
  _freshWatch() { return { init: false, air: 0, vsMin: 0, flaps: null, gear: null, trim: null, ap: null, run: null, crashed: false, stallT: 0, gpws: new Set(), aglPrev: null, agl0: null, retardT: 0, moveF: 0, moveG: 0, moveT: 0 }; }

  // ------------------------------------------------------------------ public API
  get unlocked() { return !!this.ctx && this.ctx.state === 'running'; }
  get muted() { return !!this.engine.settings.get('muted'); }
  setMuted(m) { this.engine.settings.set('muted', !!m); }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this._build(new AC({ latencyHint: 'interactive' }));
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.ctx.state !== 'closed') for (const ev of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(ev, this._gesture, { capture: true });
      this._ensureProfile();
    } catch (err) { console.warn('[audio] unlock failed', err); }
  }
  /** Play a one-shot by name: { gain, rate, where: 'int'|'ext'|'ui' }. */
  play(name, { gain = 1, rate = 1, where = 'ui' } = {}) {
    if (!this.ctx) return null;
    const buf = this.bank.get(name);
    if (!buf) { if (this.bank.has(name)) this.bank.load([name]); return null; }
    try {
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
      const g = this.ctx.createGain(); g.gain.value = gain;
      src.connect(g); g.connect(where === 'int' ? this.intBus : where === 'ext' ? this.extIn : this.uiBus);
      src.start();
      src.onended = () => { try { g.disconnect(); } catch { /**/ } };
      return src;
    } catch (err) { console.warn('[audio] play', name, err); return null; }
  }
  debug() {
    return { unlocked: this.unlocked, state: this.ctx?.state, profile: this.profile?.id, loaded: this.bank.buffers.size, layers: this.set?.layers.length || 0,
      intMix: +this.intMix.toFixed(2), doppler: +this.dop.toFixed(3), active: this.set?.layers.filter((l) => l.lastVol > 0.01).map((l) => `${l.def.snd}:${l.lastVol.toFixed(2)}@${l.lastRate.toFixed(2)}`) };
  }

  // ------------------------------------------------------------------ graph
  _build(ctx) {
    this.ctx = ctx;
    const g = () => ctx.createGain();
    this.master = g(); this.limiter = ctx.createDynamicsCompressor();
    const L = this.limiter;
    L.threshold.value = -9; L.knee.value = 8; L.ratio.value = 5; L.attack.value = 0.004; L.release.value = 0.25;
    this.sim = g(); this.uiBus = g(); this.intBus = g(); this.envBus = g();
    this.intMuffle = ctx.createBiquadFilter(); this.intMuffle.type = 'lowpass'; this.intMuffle.frequency.value = 3400; this.intMuffle.Q.value = 0.5;
    this.extIn = g(); this.extAir = ctx.createBiquadFilter(); this.extAir.type = 'lowpass'; this.extAir.frequency.value = 18000; this.extAir.Q.value = 0.4;
    this.extPan = ctx.createPanner();
    Object.assign(this.extPan, { panningModel: 'equalpower', distanceModel: 'linear', refDistance: 1, maxDistance: 1e6, rolloffFactor: 0, coneInnerAngle: 360, coneOuterAngle: 360 });
    this.extDist = g();
    this.intMuffle.connect(this.intBus);
    this.extIn.connect(this.extAir); this.extAir.connect(this.extPan); this.extPan.connect(this.extDist); this.extDist.connect(this.sim);
    this.intBus.connect(this.sim); this.envBus.connect(this.sim);
    this.sim.connect(L); this.uiBus.connect(L); L.connect(this.master); this.master.connect(ctx.destination);
    this.sim.gain.value = 0; this.intBus.gain.value = 0; this.extIn.gain.value = 0;
    this._master();
  }
  _master() {
    if (!this.ctx) return;
    const s = this.engine.settings, v = s.get('muted') ? 0 : clamp(fin(s.get('volume'), 0.8), 0, 1);
    this.master.gain.setTargetAtTime(v * v * 1.1, this.ctx.currentTime, 0.05);
  }
  _ensureProfile() {
    const pl = this.engine.aircraft?.player;
    const typeId = pl?.id || pl?.type?.id || this.engine.currentFlight?.aircraft;
    if (!typeId) return;
    const prof = profileFor(typeId, AIRCRAFT_BY_ID[typeId]?.category || pl?.type?.category);
    if (this.profile === prof && (this.set || this.loading)) return;
    this.profile = prof;
    this.loading = true;
    this.bank.load([...COMMON_SOUNDS, ...prof.sounds]).then(() => {
      this.loading = false;
      if (this.ctx && this.profile === prof) this._buildSet(prof);
      else if (this.profile === prof) this._pendingSet = prof;
    }).catch((err) => { this.loading = false; console.warn('[audio] load', err); });
    if (this.ctx && this.set && this.set.profile !== prof) this._dropSet();
  }
  _loop(name, dests) {
    const buf = this.bank.get(name);
    if (!buf || !this.ctx) return null;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const gains = dests.map((d) => { const gg = this.ctx.createGain(); gg.gain.value = 0; src.connect(gg); gg.connect(d); return gg; });
    src.start(0, Math.random() * buf.duration);
    return { src, gains, lastVol: 0, lastRate: 1 };
  }
  _buildSet(prof) {
    this._dropSet();
    const ctx = this.ctx, intDest = prof.intLowpass ? this.intMuffle : this.intBus;
    if (prof.intLowpass) this.intMuffle.frequency.value = prof.intLowpass;
    const layers = [];
    const nEng = prof.perEngineInt ? 2 : 1;
    for (const def of prof.layers) {
      if (def.view === 'int' && prof.perEngineInt) {
        for (let e = 0; e < nEng; e++) {
          let dest = intDest;
          if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = e ? 0.55 : -0.55; p.connect(intDest); dest = p; }
          const l = this._loop(def.snd, [dest]); if (l) layers.push(Object.assign(l, { def, eng: e, mode: 'int' }));
        }
      } else {
        const dests = def.view === 'int' ? [intDest] : def.view === 'ext' ? [this.extIn] : [intDest, this.extIn];
        const l = this._loop(def.snd, dests); if (l) layers.push(Object.assign(l, { def, eng: -1, mode: def.view }));
      }
    }
    const envLoop = (name, both = true) => (name ? this._loop(name, both ? [intDest, this.extIn] : [this.intBus]) : null);
    this.env = {
      wind: this._loop('wind', [this.intBus, this.envBus]), rush: prof.rush ? this._loop('wind-rush', [this.intBus, this.envBus]) : null,
      rumble: envLoop(prof.rumble), flaps: envLoop(prof.flaps), gear: prof.gear ? envLoop('gear-transit') : null, trim: prof.trim ? envLoop(prof.trim, false) : null,
      airbrake: prof.airbrake ? envLoop('airbrake') : null, crank: prof.crank ? envLoop(prof.crank) : null,
      stall: prof.stall?.loop ? this._loop(prof.stall.snd, [this.intBus, this.extIn]) : null,
    };
    this.set = { profile: prof, layers };
  }
  _dropSet() {
    const kill = (l) => { if (!l) return; try { const t = this.ctx.currentTime; for (const g of l.gains) g.gain.setTargetAtTime(0, t, 0.05); l.src.stop(t + 0.3); } catch { /**/ } };
    if (this.set) for (const l of this.set.layers) kill(l);
    if (this.env) for (const l of Object.values(this.env)) kill(l);
    this.set = null; this.env = null;
  }
  _p(param, v, tc = 0.06) {
    if (param._v !== undefined && Math.abs(param._v - v) <= 0.002 * Math.max(0.05, Math.abs(v))) return;
    param._v = v;
    param.setTargetAtTime(v, this.ctx.currentTime, tc);
  }
  _vol(l, i, v, tc) { if (l?.gains[i]) this._p(l.gains[i].gain, v, tc); }
  _rate(l, r) { if (l) { this._p(l.src.playbackRate, clamp(r, 0.2, 4), 0.05); l.lastRate = r; } }

  _onCrash(reason) {
    if (this.w.crashed) return;
    this.w.crashed = true;
    const water = /water|ditch|sea|bay/i.test(String(reason || '')) || this.engine.aircraft?.player?.state?.crashReason?.match?.(/water/i);
    const ext = this.engine.cameraRig?.mode !== 'cockpit';
    this.play(water ? 'splash' : this.profile?.crash || 'crash', { gain: 1.2, where: ext ? 'ext' : 'int' });
  }

  // ------------------------------------------------------------------ per-frame
  update(dt) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this._pendingSet && !this.set) { const p = this._pendingSet; this._pendingSet = null; if (p === this.profile) this._buildSet(p); }
    const e = this.engine, pl = e.aircraft?.player, s = pl?.state, cam = e.camera;
    dt = Math.max(1e-3, Math.min(dt, 0.1));
    // camera velocity (for Doppler)
    if (this._haveCam) this._camVel.copy(cam.position).sub(this._camPrev).divideScalar(dt); else this._camVel.set(0, 0, 0);
    this._camPrev.copy(cam.position); this._haveCam = true;
    const live = !!(pl && s && this.set && pl.pose?.position);
    const crashed = this.w.crashed || !!s?.crashed;
    this._p(this.sim.gain, live && !e.time.paused ? 1 : 0, e.time.paused ? 0.08 : 0.25);
    if (!live) return;
    const prof = this.profile, mode = e.cameraRig?.mode || 'chase', interior = mode === 'cockpit';
    const movingCam = mode === 'cockpit' || mode === 'chase' || mode === 'orbit';
    // --- listener + spatial
    const L = ctx.listener;
    cam.getWorldDirection(this._camF); this._camU.set(0, 1, 0).applyQuaternion(cam.quaternion);
    try {
      if (L.forwardX) { this._p(L.forwardX, this._camF.x, 0.02); this._p(L.forwardY, this._camF.y, 0.02); this._p(L.forwardZ, this._camF.z, 0.02); this._p(L.upX, this._camU.x, 0.02); this._p(L.upY, this._camU.y, 0.02); this._p(L.upZ, this._camU.z, 0.02); }
      else L.setOrientation?.(this._camF.x, this._camF.y, this._camF.z, this._camU.x, this._camU.y, this._camU.z);
    } catch { /**/ }
    const rel = this._rel.copy(pl.pose.position).sub(cam.position), d = Math.max(0.5, rel.length());
    try {
      const P = this.extPan;
      if (P.positionX) { this._p(P.positionX, rel.x, 0.02); this._p(P.positionY, rel.y, 0.02); this._p(P.positionZ, rel.z, 0.02); } else P.setPosition?.(rel.x, rel.y, rel.z);
    } catch { /**/ }
    const u = this._u.copy(rel).multiplyScalar(-1 / d);                 // aircraft -> listener
    const vs = pl.velocity?.isVector3 ? pl.velocity : null;
    let f = 1;
    if (!e.time.paused) { const a = vs ? vs.dot(u) : 0, b = this._camVel.dot(u); f = clamp((C_SOUND - b) / Math.max(40, C_SOUND - a), 0.5, 2); }
    this.dop += (f - this.dop) * (1 - Math.exp(-dt * 6));
    this._fwd.set(0, 0, -1).applyQuaternion(pl.pose.quaternion);
    const cosF = this._fwd.dot(u), frontW = smooth(-0.3, 0.85, cosF), rearW = smooth(0.3, -0.85, cosF);
    const farW = smooth(120, 900, d);
    const ref = prof.refDist || 20;
    this.intMix += ((interior ? 1 : 0) - this.intMix) * (1 - Math.exp(-dt * 12));
    this._p(this.intBus.gain, this.intMix * (prof.intGain ?? 1) * (prof.gain ?? 1), 0.03);
    this._p(this.extIn.gain, (1 - this.intMix) * (prof.extGain ?? 1) * (prof.gain ?? 1), 0.03);
    this._p(this.extDist.gain, clamp(ref / Math.max(ref, d), 0.004, 1), 0.05);
    this._p(this.extAir.frequency, clamp(19000 / (1 + d / 380), 600, 19000), 0.08);
    // --- engine layers
    const nEng = Math.max(1, Array.isArray(s.n1) ? s.n1.length : Array.isArray(s.rpm) ? s.rpm.length : 1);
    const thr = clamp(fin(Array.isArray(s.throttle) ? s.throttle[0] : s.throttle, fin(pl.controls?.throttle, 0)), 0, 1);
    const abT = typeof s.afterburner === 'number' ? clamp(s.afterburner, 0, 1) : s.afterburner ? 1 : 0;
    this.abS += (abT - this.abS) * (1 - Math.exp(-dt * 5));
    const params = this._params || (this._params = [{}, {}, {}, {}]);
    for (let i = 0; i < Math.min(4, nEng); i++) {
      const run = Array.isArray(s.engineRunning) ? !!(s.engineRunning[i] ?? s.engineRunning[0]) : null;
      let rpm = arr(s.rpm, i), n1 = arr(s.n1, i), n2 = arr(s.n2, i);
      if (!Number.isFinite(rpm)) rpm = run === false ? 0 : 700 + 1700 * thr;
      if (!Number.isFinite(n1)) n1 = run === false ? 0 : 20 + 78 * thr;
      if (!Number.isFinite(n2)) n2 = 0;
      const p = params[i]; p.rpm = crashed ? 0 : rpm; p.n1 = crashed ? 0 : n1; p.n2 = crashed ? 0 : n2; p.ab = crashed ? 0 : this.abS; p.run = run;
    }
    for (const l of this.set.layers) {
      const p = params[l.eng >= 0 ? Math.min(l.eng, nEng - 1) : 0];
      let v = 0, r = 1;
      try { v = clamp(fin(l.def.vol(p)), 0, 1.5); r = fin(l.def.pitch(p), 1); } catch { v = 0; }
      if (l.eng >= 0 && nEng < 2) v *= 0.75;
      let vExt = v;
      if (l.def.dir === 'front') vExt *= 0.3 + 0.7 * frontW; else if (l.def.dir === 'rear') vExt *= 0.3 + 0.7 * rearW;
      vExt *= l.def.far ? 0.25 + 0.75 * farW : 1 - 0.45 * farW;
      if (l.mode === 'both') { this._vol(l, 0, v, 0.05); this._vol(l, 1, vExt, 0.05); }
      else this._vol(l, 0, l.mode === 'ext' ? vExt : v, 0.05);
      l.lastVol = l.mode === 'int' ? v * this.intMix : l.mode === 'ext' ? vExt * (1 - this.intMix) : v;
      this._rate(l, r * (l.mode === 'int' ? 1 : this.dop));
    }
    this._envUpdate(dt, s, pl, prof, interior, movingCam, crashed);
  }

  _envUpdate(dt, s, pl, prof, interior, movingCam, crashed) {
    const E = this.env, w = this.w, paused = this.engine.time.paused;
    if (!E) return;
    const tas = fin(s.tas, fin(s.ias)), ias = fin(s.ias, tas), gs = fin(s.gs, ias), onG = !!s.onGround;
    const pk = prof.wind || { int: 0.2, ext: 0.1 };
    // wind: heard where the camera moves with the aircraft
    const wv = crashed ? 0 : Math.pow(clamp((tas - 10) / 75, 0, 1), 1.4);
    this._vol(E.wind, 0, wv * pk.int, 0.1); this._vol(E.wind, 1, movingCam && !interior ? wv * pk.ext : 0, 0.1);
    this._rate(E.wind, 0.7 + clamp(tas, 0, 250) / 150);
    if (E.rush) { const rv = crashed ? 0 : clamp((tas - 90) / 170, 0, 1) * (prof.rush || 0.25); this._vol(E.rush, 0, rv, 0.1); this._vol(E.rush, 1, movingCam && !interior ? rv * 0.6 : 0, 0.1); this._rate(E.rush, 0.8 + clamp(tas, 0, 400) / 450); }
    // tyre rumble
    const rum = onG && !crashed ? Math.pow(clamp(gs / 26, 0, 1), 0.6) * (prof.rumbleGain || 1) : 0;
    this._vol(E.rumble, 0, rum, 0.05); this._vol(E.rumble, 1, rum * 0.8, 0.05); this._rate(E.rumble, 0.75 + clamp(gs, 0, 90) / 75);
    // touchdown squeal: first ground contact after >0.8 s airborne
    const vsNow = fin(s.verticalSpeed);
    if (!onG) { w.air += dt; w.vsMin = Math.min(w.vsMin * Math.exp(-dt * 2), vsNow); }
    else {
      if (w.init && w.air > 0.8 && gs > 12 && !crashed && !paused) {
        const g = clamp(0.35 + Math.abs(w.vsMin) / 2.5 + gs / 90, 0.3, 1.3);
        this.play(prof.touchdown || 'touchdown', { gain: g, rate: 0.92 + Math.random() * 0.12, where: interior ? 'int' : 'ext' });
      }
      w.air = 0; w.vsMin = 0;
    }
    // flaps / gear motors, trim wheel (in-transit sounds)
    const fp = fin(s.flapsPos, fin(s.flapsCmd, NaN)), gp = fin(s.gearPos, s.gearDown === undefined ? NaN : s.gearDown ? 1 : 0), tr = fin(s.elevatorTrim, NaN);
    if (w.init && !paused) {
      if (Number.isFinite(fp) && w.flaps !== null && Math.abs(fp - w.flaps) > 1e-4) w.moveF = 0.25;
      if (Number.isFinite(gp) && w.gear !== null && Math.abs(gp - w.gear) > 1e-4) {
        w.moveG = 0.2;
        if ((gp >= 0.999 && w.gear < 0.999) || (gp <= 0.001 && w.gear > 0.001)) if (prof.gear) this.play('gear-lock', { gain: 0.9, where: interior ? 'int' : 'ext' });
      }
      if (Number.isFinite(tr) && w.trim !== null && Math.abs(tr - w.trim) > 1e-4) w.moveT = 0.15;
    }
    w.flaps = Number.isFinite(fp) ? fp : null; w.gear = Number.isFinite(gp) ? gp : null; w.trim = Number.isFinite(tr) ? tr : null;
    w.moveF = Math.max(0, w.moveF - dt); w.moveG = Math.max(0, w.moveG - dt); w.moveT = Math.max(0, w.moveT - dt);
    this._vol(E.flaps, 0, w.moveF > 0 ? 0.8 : 0, 0.08); this._vol(E.flaps, 1, w.moveF > 0 ? 0.5 : 0, 0.08);
    this._vol(E.gear, 0, w.moveG > 0 ? 0.7 : 0, 0.1); this._vol(E.gear, 1, w.moveG > 0 ? 0.9 : 0, 0.1);
    this._vol(E.trim, 0, w.moveT > 0 ? 1 : 0, 0.05);
    // speedbrake airflow
    const sb = crashed ? 0 : clamp(fin(s.speedbrake), 0, 1) * clamp(ias / 110, 0, 1) * 0.55;
    this._vol(E.airbrake, 0, sb, 0.1); this._vol(E.airbrake, 1, sb * 0.7, 0.1); this._rate(E.airbrake, 0.8 + clamp(ias, 0, 250) / 300);
    // piston cranking + start/stop one-shots
    const run = Array.isArray(s.engineRunning) ? !!s.engineRunning[0] : null;
    const rpm0 = arr(s.rpm, 0);
    const cranking = prof.crank && run === false && Number.isFinite(rpm0) && rpm0 > 40 && !crashed;
    this._vol(E.crank, 0, cranking ? 0.8 : 0, 0.05); this._vol(E.crank, 1, cranking ? 0.6 : 0, 0.05);
    if (w.init && run !== null && w.run !== null && run !== w.run && !crashed) {
      if (run && prof.start) this.play(prof.start, { gain: 0.9, where: interior ? 'int' : 'ext' });
      if (!run && prof.cut) this.play(prof.cut, { gain: 0.8, where: interior ? 'int' : 'ext' });
    }
    w.run = run;
    // stall warning
    const st = prof.stall;
    let stall = !!s.stallWarning && !crashed && !paused;
    if (st?.alpha) stall = !crashed && !paused && (fin(s.alpha) > 15 || !!s.stallWarning);
    if (st?.loop) {
      const sv = stall ? (st.alpha ? clamp((fin(s.alpha, 16) - 12) * 0.08, 0.2, 1) : 1) * (st.gain || 0.6) : 0;
      this._vol(E.stall, 0, sv, 0.04); this._vol(E.stall, 1, st.alpha ? sv * 0.5 : sv * 0.15, 0.04);
    } else if (st && stall) {
      w.stallT -= dt;
      if (w.stallT <= 0) { this.play(st.snd, { gain: st.gain || 0.8, where: interior ? 'int' : 'ext' }); w.stallT = st.every || 2; }
    } else w.stallT = 0;
    // autopilot disconnect
    const ap = !!(s.autopilot ?? pl.autopilot?.engaged ?? pl.autopilot?.enabled);
    if (w.init && w.ap === true && !ap && prof.apOff && !crashed) this.play(prof.apOff, { gain: 0.5, where: 'int' });
    w.ap = ap;
    // A320 GPWS radio-altitude callouts on approach
    if (prof.gpws && !crashed) this._gpws(dt, s, onG, interior);
    w.init = true;
  }
  _gpws(dt, s, onG, interior) {
    const w = this.w, agl = fin(s.altitudeAGL, NaN);
    if (!Number.isFinite(agl)) return;
    if (onG) { w.agl0 = w.agl0 === null ? agl : w.agl0 + (agl - w.agl0) * 0.2; w.gpws.clear(); w.aglPrev = null; return; }
    const ft = (agl - (w.agl0 ?? 2.5)) / 0.3048;
    if (ft > 2600) w.gpws.clear();
    const prev = w.aglPrev; w.aglPrev = ft;
    if (prev === null || fin(s.verticalSpeed) > -0.5 || this.engine.time.paused) return;
    for (const th of GPWS) if (prev > th && ft <= th && !w.gpws.has(th)) { w.gpws.add(th); this.play(`gpws-${th}`, { gain: 0.8, where: interior ? 'int' : 'ext' }); break; }
    const thr = Array.isArray(s.throttle) ? Math.max(...s.throttle.map((x) => fin(x))) : fin(s.throttle);
    w.retardT -= dt;
    if (ft < 20 && thr > 0.08 && w.retardT <= 0) { this.play('gpws-retard', { gain: 0.8, where: interior ? 'int' : 'ext' }); w.retardT = 1.3; }
  }
  dispose() {
    for (const f of this._off) f();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(ev, this._gesture, { capture: true });
    try { this.ctx?.close(); } catch { /**/ }
  }
}

export async function create(engine, { onProgress } = {}) {
  let sys = null;
  try { sys = new AudioSystem(engine); sys.bank.init(); } catch (err) { console.error('[audio] init failed', err); return null; }
  onProgress?.(1);
  return sys;
}
