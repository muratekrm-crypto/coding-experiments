// GameAudio - fully synthesised WebAudio engine for Piston Cup (no audio files, no network).
// Contract: docs/ARCHITECTURE.md "Audio contract". Design + measurements: docs/AUDIO.md.
//
//   engine voices : AudioWorklet 'v8-voice' (src/audio/engineWorklet.js), one per *voiced* car (nearest N + the player),
//                   each with its own propagation-delay line (physical Doppler), ITD/ILD panning and air-absorption low-pass.
//                   Fallback without AudioWorklet: oscillator voices (src/audio/fallbackVoice.js).
//   buses         : player EQ / cars EQ (camera-mode filtering) -> engine gain ; ambience (wind, road, crowd) ; sfx
//   master        : gain -> compressor (6:1, soft knee) -> soft clipper (output never exceeds ~ -0.8 dBFS)
//
// Everything public is wrapped so that it never throws and silently no-ops when WebAudio is missing.
import { SURFACE } from '../track/Track.js';
import { ENGINE_WORKLET_SOURCE } from './engineWorklet.js';
import { hashString, clamp, fin } from './dsp.js';
import * as SFX from './sfx.js';
import * as CROWD from './crowd.js';
import { OscVoice } from './fallbackVoice.js';

const SOUND_SPEED = 343;
const DIRT = [];
DIRT[SURFACE.ASPHALT] = 0; DIRT[SURFACE.APRON] = 0.12; DIRT[SURFACE.PIT] = 0; DIRT[SURFACE.GRASS] = 0.85; DIRT[SURFACE.SAND] = 1;

// Camera-mode profiles. eqP: filter chain on the player's own engine, eqO: on all other cars.
//   d0/roll: reference distance + roll-off exponent of the inverse-distance law, dop: Doppler emphasis (speed of sound / dop)
const EQ_FLAT = { hp: 30, lsF: 120, lsG: 0, p1F: 900, p1Q: 0.8, p1G: 0, p2F: 2500, p2Q: 1, p2G: 0, hsF: 4500, hsG: 0, lp: 19000, lpQ: 0.707, gain: 1 };
const eq = (o) => Object.assign({}, EQ_FLAT, o);
const MODES = {
  chase: {
    d0: 8, roll: 1.0, dop: 1.0, pGain: 1.0, oGain: 1.0, voiceLP: 17000, wind: 0.45, road: 0.55, amb: 1.0,
    eqP: eq({}), eqO: eq({}),
  },
  hood: {      // inside the cockpit: loud, boomy, muffled through the body, cabin resonances
    d0: 3, roll: 1.0, dop: 1.0, pGain: 1.5, oGain: 0.6, voiceLP: 12000, wind: 1.0, road: 1.0, amb: 0.7,
    eqP: eq({ hp: 28, lsF: 150, lsG: 5, p1F: 92, p1Q: 1.4, p1G: 7, p2F: 215, p2Q: 2.4, p2G: 4.5, hsF: 2400, hsG: -6, lp: 4300, lpQ: 0.9, gain: 1.0 }),
    eqO: eq({ hp: 60, lsF: 150, lsG: 0, p1F: 1200, p1G: 0, hsF: 1800, hsG: -7, lp: 2600, lpQ: 0.7, gain: 0.8 }),
  },
  bumper: {    // raw and close: bright, full bandwidth, intake/exhaust presence
    d0: 5, roll: 1.0, dop: 1.0, pGain: 1.3, oGain: 1.0, voiceLP: 19000, wind: 0.85, road: 0.8, amb: 0.9,
    eqP: eq({ hp: 55, lsF: 100, lsG: 0, p1F: 2800, p1Q: 1.0, p1G: 3.5, p2F: 450, p2Q: 1.2, p2G: 2, hsF: 6000, hsG: 1.5, lp: 20000, gain: 1.0 }),
    eqO: eq({ hp: 40 }),
  },
  tv: {        // distant broadcast camera: Doppler emphasised, roll-off flattened, band-limited "broadcast" tone
    d0: 30, roll: 0.8, dop: 1.35, pGain: 1.0, oGain: 1.0, voiceLP: 15000, wind: 0.0, road: 0.0, amb: 1.1,
    eqP: eq({ hp: 90, lsF: 180, lsG: -3, p1F: 1500, p1Q: 0.7, p1G: 2, hsF: 5000, hsG: -4, lp: 11000 }),
    eqO: eq({ hp: 90, lsF: 180, lsG: -3, p1F: 1500, p1Q: 0.7, p1G: 2, hsF: 5000, hsG: -4, lp: 11000 }),
  },
};
const ZONES = { stands: { gain: 1.0, lp: 6500 }, infield: { gain: 0.62, lp: 4600 }, back: { gain: 0.36, lp: 3000 } };

const PARAM_NAMES = ['rpm', 'throttle', 'load', 'skid', 'dirt', 'speed', 'gain', 'delay', 'drate', 'pan', 'front', 'lp', 'active', 'reset', 'shift', 'lod', 'seed', 'maxRpm', 'idleRpm', 'cyl'];

class WorkletVoice {
  constructor(ctx) {
    this.node = new AudioWorkletNode(ctx, 'v8-voice', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
    this.p = {}; this.cache = {};
    for (const n of PARAM_NAMES) this.p[n] = this.node.parameters.get(n);
    this.state = 0; this.car = null; this.relT = 0; this.resets = 0; this.out = null; this.kind = 'worklet';
  }
  connect(dest) { if (this.out === dest) return; try { this.node.disconnect(); } catch (e) { /* not connected */ } this.node.connect(dest); this.out = dest; }
  set(name, x) { if (this.cache[name] !== x) { this.cache[name] = x; this.p[name].value = x; } }
  /** P: plain object with the worklet param names. */
  apply(P) { for (let i = 0; i < PARAM_NAMES.length; i++) { const n = PARAM_NAMES[i]; if (P[n] !== undefined) this.set(n, P[n]); } }
  bumpReset() { this.resets++; this.set('reset', this.resets); }
  bumpShift() { this.shifts = (this.shifts || 0) + 1; this.set('shift', this.shifts); }
  dispose() { try { this.node.disconnect(); } catch (e) { /* */ } }
}

export class GameAudio {
  /**
   * @param {object} [opts]  { context?: BaseAudioContext (e.g. OfflineAudioContext for tests), maxVoices=8, forceFallback=false }
   */
  constructor(opts = {}) {
    this.opts = opts;
    this.ctx = opts.context || null;
    this.ownsContext = !opts.context;
    this.maxVoices = clamp(Math.floor(fin(opts.maxVoices, 8)), 1, 16);
    this.running = false; this.ready = false; this.muted = false; this.workletOk = false;
    this.volumes = { master: 0.85, engine: 1, ambience: 1, sfx: 1 };
    this.mode = 'chase'; this.zone = 'stands';
    this.cars = new Map(); this.carList = []; this.sel = []; this.frame = 0; this.time = 0;
    this.voices = [];
    this.lis = { px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0, rx: 1, ry: 0, rz: 0, speed: 0 };
    this.cfg = Object.assign({}, MODES.chase); this.cfgT = MODES.chase;
    this._amb = { wind: 0, road: 0, crowd: 0, cheer: 0, swellT: 0, gasp: 0 };
    this._buf = {}; this._startPromise = null; this._loaded = null; this._listeners = [];
    this._P = {}; this._PA = {};
    this.loaded = new Promise((res) => { this._resolveLoaded = res; });
    this.stats = { voiced: 0, cars: 0, fallback: false };
  }

  // ------------------------------------------------------------------ lifecycle
  /** Create the context / graph (call from a user gesture). Idempotent. Resolves true when audio is available. */
  start() {
    if (!this._startPromise) this._startPromise = this._start().catch((e) => { this._err = e; return false; });
    return this._startPromise;
  }

  async _start() {
    if (!this.ctx) {
      if (typeof window === 'undefined') return false;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { this.ctx = new AC(); }
    }
    const ctx = this.ctx;
    if (this.ownsContext) {
      // resume() may stay pending until a user gesture - never block start() on it.
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); await Promise.race([p, new Promise((r) => setTimeout(r, 300))]); } catch (e) { /* */ }
      this._installListeners();
    }
    this.workletOk = !this.opts.forceFallback && await this._loadWorklet();
    this.stats.fallback = !this.workletOk;
    this._buildGraph();
    this.ready = true; this.running = true;
    this._applyVolumes(true); this._applyMode(true);
    this._pregen();
    return true;
  }

  async _loadWorklet() {
    const ctx = this.ctx;
    if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return false;
    const src = ENGINE_WORKLET_SOURCE;
    const makers = [
      () => URL.createObjectURL(new Blob([src], { type: 'application/javascript' })),
      () => 'data:application/javascript;charset=utf-8,' + encodeURIComponent(src),     // file:// pages cannot load blob: worklets
    ];
    for (const mk of makers) {
      try {
        const url = mk();
        await ctx.audioWorklet.addModule(url);
        if (url.startsWith('blob:')) { try { URL.revokeObjectURL(url); } catch (e) { /* */ } }
        return true;
      } catch (e) { this._workletErr = e; }
    }
    return false;
  }

  _installListeners() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const resume = () => { try { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !document.hidden) { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* */ } };
    const vis = () => {
      try {
        if (!this.ctx || this.ctx.state === 'closed') return;
        if (document.hidden) { const p = this.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else resume();
      } catch (e) { /* */ }
    };
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); this._listeners.push([t, ev, fn, o]); };
    on(document, 'visibilitychange', vis);
    on(window, 'pointerdown', resume, true); on(window, 'keydown', resume, true); on(window, 'touchend', resume, true);
    on(window, 'focus', resume);
  }

  dispose() {
    try {
      for (const [t, ev, fn, o] of this._listeners) t.removeEventListener(ev, fn, o);
      this._listeners.length = 0;
      this.ready = false; this.running = false;
      for (const v of this.voices) v.dispose();
      if (this.ctx && this.ownsContext && this.ctx.state !== 'closed') this.ctx.close();
    } catch (e) { /* */ }
  }

  // ------------------------------------------------------------------ graph
  _buildGraph() {
    const ctx = this.ctx, now = ctx.currentTime;
    // ---- master chain: gain -> compressor -> soft clip -> out
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.comp = ctx.createDynamicsCompressor();       // soft-knee glue compressor with limiter-like ratio
    this.comp.threshold.value = -15; this.comp.knee.value = 18; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.2;
    this.preClip = ctx.createGain(); this.preClip.gain.value = 0.62;
    this.clip = ctx.createWaveShaper();
    const N = 2048, curve = new Float32Array(N), top = 0.97;
    for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1; curve[i] = top * Math.tanh(u / 0.62 / top); }
    this.clip.curve = curve;      // soft clipper: |y| <= ~0.91 whatever comes in (the compressor above makes it a rarely-used safety net)
    this.master.connect(this.comp); this.comp.connect(this.preClip); this.preClip.connect(this.clip); this.clip.connect(ctx.destination);

    // ---- buses
    this.engineGain = ctx.createGain(); this.ambGain = ctx.createGain(); this.sfxGain = ctx.createGain();
    this.engineGain.connect(this.master); this.ambGain.connect(this.master); this.sfxGain.connect(this.master);
    this.eqP = this._makeEQ(this.engineGain); this.eqO = this._makeEQ(this.engineGain);

    // ---- engine voices (+ spare nodes so a releasing voice can finish its crossfade)
    const nVoices = this.maxVoices + 4;
    for (let i = 0; i < nVoices; i++) {
      let v;
      try { v = this.workletOk ? new WorkletVoice(ctx) : new OscVoice(ctx); } catch (e) { v = null; }
      if (v) { v.connect(this.eqO.input); this.voices.push(v); }
    }

    // ---- ambience layers
    const sr = ctx.sampleRate;
    const mkLoop = (data) => { const b = ctx.createBuffer(1, data.length, sr); b.copyToChannel(data, 0); return b; };
    const loopSrc = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * buf.duration * 0.9); return s; };
    const pink = mkLoop(SFX.genNoiseLoop(sr, 5, 'pink', 71)), brown = mkLoop(SFX.genNoiseLoop(sr, 5, 'brown', 72));
    // wind
    this.windBP = ctx.createBiquadFilter(); this.windBP.type = 'bandpass'; this.windBP.frequency.value = 500; this.windBP.Q.value = 0.55;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.windMod = ctx.createGain(); this.windMod.gain.value = 1;      // turbulence flutter (multiplies, so zero wind stays silent)
    loopSrc(pink, 1).connect(this.windBP); this.windBP.connect(this.windMod); this.windMod.connect(this.windGain); this.windGain.connect(this.ambGain);
    this.hissHP = ctx.createBiquadFilter(); this.hissHP.type = 'highpass'; this.hissHP.frequency.value = 2600;
    this.hissGain = ctx.createGain(); this.hissGain.gain.value = 0;
    loopSrc(pink, 0.93).connect(this.hissHP); this.hissHP.connect(this.hissGain); this.hissGain.connect(this.ambGain);
    try {   // turbulence: slow random-ish gain flutter
      for (const [f, d] of [[0.83, 0.18], [2.7, 0.10]]) {
        const lfo = ctx.createOscillator(); lfo.frequency.value = f; const dg = ctx.createGain(); dg.gain.value = d;
        lfo.connect(dg); dg.connect(this.windMod.gain); lfo.start();
      }
    } catch (e) { /* */ }
    // road / aero rumble + tyre roar
    this.rumbleLP = ctx.createBiquadFilter(); this.rumbleLP.type = 'lowpass'; this.rumbleLP.frequency.value = 110;
    this.rumbleGain = ctx.createGain(); this.rumbleGain.gain.value = 0;
    loopSrc(brown, 1).connect(this.rumbleLP); this.rumbleLP.connect(this.rumbleGain); this.rumbleGain.connect(this.ambGain);
    this.roarBP = ctx.createBiquadFilter(); this.roarBP.type = 'bandpass'; this.roarBP.frequency.value = 650; this.roarBP.Q.value = 0.8;
    this.roarGain = ctx.createGain(); this.roarGain.gain.value = 0;
    loopSrc(pink, 1.07).connect(this.roarBP); this.roarBP.connect(this.roarGain); this.roarGain.connect(this.ambGain);
    // crowd bed (filled in by _pregen once generated)
    this.crowdLP = ctx.createBiquadFilter(); this.crowdLP.type = 'lowpass'; this.crowdLP.frequency.value = 6500; this.crowdLP.Q.value = 0.6;
    this.crowdGain = ctx.createGain(); this.crowdGain.gain.value = 0;
    this.crowdLP.connect(this.crowdGain); this.crowdGain.connect(this.ambGain);
    this.cheerGain = ctx.createGain(); this.cheerGain.gain.value = 1; this.cheerGain.connect(this.ambGain);
    // scrape layer
    this.scrapeGain = ctx.createGain(); this.scrapeGain.gain.value = 0;
    this.scrapeHP = ctx.createBiquadFilter(); this.scrapeHP.type = 'highpass'; this.scrapeHP.frequency.value = 280;
    this.scrapePan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.scrapeLP = ctx.createBiquadFilter(); this.scrapeLP.type = 'lowpass'; this.scrapeLP.frequency.value = 16000;
    this.scrapeHP.connect(this.scrapeLP); this.scrapeLP.connect(this.scrapeGain);
    if (this.scrapePan) { this.scrapeGain.connect(this.scrapePan); this.scrapePan.connect(this.sfxGain); } else this.scrapeGain.connect(this.sfxGain);
    this._scrape = { level: 0, hold: 0, started: false, rate: 1 };
  }

  _makeEQ(dest) {
    const ctx = this.ctx, mk = (type) => { const f = ctx.createBiquadFilter(); f.type = type; return f; };
    const hp = mk('highpass'), ls = mk('lowshelf'), p1 = mk('peaking'), p2 = mk('peaking'), hs = mk('highshelf'), lp = mk('lowpass'), g = ctx.createGain();
    hp.connect(ls); ls.connect(p1); p1.connect(p2); p2.connect(hs); hs.connect(lp); lp.connect(g); g.connect(dest);
    return { input: hp, hp, ls, p1, p2, hs, lp, g };
  }

  _applyEQ(e, c, tc) {
    const t = this.ctx.currentTime;
    const set = (param, v) => { if (tc <= 0) param.value = v; else param.setTargetAtTime(v, t, tc); };
    set(e.hp.frequency, c.hp); e.hp.Q.value = 0.707;
    set(e.ls.frequency, c.lsF); set(e.ls.gain, c.lsG);
    set(e.p1.frequency, c.p1F); set(e.p1.Q, c.p1Q); set(e.p1.gain, c.p1G);
    set(e.p2.frequency, c.p2F); set(e.p2.Q, c.p2Q); set(e.p2.gain, c.p2G);
    set(e.hs.frequency, c.hsF); set(e.hs.gain, c.hsG);
    set(e.lp.frequency, c.lp); set(e.lp.Q, c.lpQ);
    set(e.g.gain, c.gain);
  }

  _applyMode(immediate) {
    const m = MODES[this.mode] || MODES.chase;
    this.cfgT = m;
    this._applyEQ(this.eqP, m.eqP, immediate ? 0 : 0.06);
    this._applyEQ(this.eqO, m.eqO, immediate ? 0 : 0.06);
    if (immediate) this.cfg = Object.assign({}, m);
  }

  _applyVolumes(immediate) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, tc = immediate ? 0.001 : 0.03, v = this.volumes;
    const set = (p, x) => { try { p.setTargetAtTime(x, t, tc); } catch (e) { p.value = x; } };
    set(this.master.gain, this.muted ? 0 : v.master);
    set(this.engineGain.gain, v.engine * 0.5); set(this.ambGain.gain, v.ambience); set(this.sfxGain.gain, v.sfx);
  }

  // ------------------------------------------------------------------ public API
  setMuted(m) {
    try { this.muted = !!m; this._applyVolumes(false); if (this.muted) this._releaseAll(); } catch (e) { /* */ }
  }
  setVolumes(v) {
    try {
      if (v) for (const k of ['master', 'engine', 'ambience', 'sfx']) if (v[k] !== undefined) this.volumes[k] = clamp(fin(v[k], this.volumes[k]), 0, 2);
      this._applyVolumes(false);
    } catch (e) { /* */ }
  }
  setCameraMode(mode) {
    try {
      if (!MODES[mode]) return;
      this.mode = mode;
      if (this.ready) this._applyMode(false);
    } catch (e) { /* */ }
  }
  setZone(zone) { try { if (ZONES[zone]) this.zone = zone; } catch (e) { /* */ } }
  setMaxVoices(n) { this.maxVoices = clamp(Math.floor(fin(n, 8)), 1, this.voices.length ? this.voices.length - 2 : 16); }

  updateCar(id, st) {
    try {
      let c = this.cars.get(id);
      if (!c) {
        // (seed is 24-bit because AudioParams are float32)
        c = {
          id, rpm: 1000, throttle: 0, load: 0, speed: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, isPlayer: false, skid: 0, surface: 0,
          cyl: 8, idle: 1000, max: 9000, seed: (hashString(id) >>> 8) || 1, detune: 0, t: this.time - 1, prevRpm: -1, drop: 0, blip: 0, gear: undefined,
          voice: null, stamp: -1, dist: 0, score: 0, shiftN: 0,
        };
        this.cars.set(id, c); this.carList.push(c);
      }
      if (!st) return;
      const rpm = clamp(fin(st.rpm, c.rpm), 0, 30000);
      c.throttle = clamp(fin(st.throttle, c.throttle), 0, 1);
      c.load = clamp(fin(st.load, c.throttle), 0, 1);
      c.speed = fin(st.speed, c.speed);
      const p = st.pos, v = st.vel;
      if (p) { c.px = fin(p.x, c.px); c.py = fin(p.y, c.py); c.pz = fin(p.z, c.pz); }
      if (v) { c.vx = fin(v.x, 0); c.vy = fin(v.y, 0); c.vz = fin(v.z, 0); }
      if (st.isPlayer !== undefined) c.isPlayer = !!st.isPlayer;
      c.skid = clamp(fin(st.skid, 0), 0, 1);
      c.surface = st.surface | 0;
      const sp = st.spec;
      if (sp) { c.cyl = clamp(fin(sp.cylinders, 8), 2, 12); c.idle = clamp(fin(sp.idleRpm, 1000), 300, 6000); c.max = clamp(fin(sp.maxRpm, 9000), 3000, 30000); }
      c.detune = c.isPlayer ? 0 : ((c.seed >>> 8) % 1000 / 1000 - 0.5) * 0.016;
      // shift detection (optional `gear` field, else inferred from sharp rpm changes)
      const dtc = this.time - c.t;
      if (dtc > 0.004) {
        if (c.prevRpm >= 0 && dtc < 0.3) {
          const g = st.gear;
          if (g !== undefined && c.gear !== undefined && g !== c.gear && g > 0) { if (g > c.gear) c.shiftN++; else c.blip = 0.14; }
          else if (g === undefined) {
            c.drop = c.drop * Math.exp(-dtc / 0.12) + (rpm - c.prevRpm);
            if (c.drop < -850 && c.throttle > 0.15) { c.shiftN++; c.drop = 0; }
            else if (c.drop > 900 && c.throttle < 0.35) { c.blip = 0.14; c.drop = 0; }
          }
        }
        c.prevRpm = rpm; c.t = this.time;
      }
      if (st.gear !== undefined) c.gear = st.gear;
      c.rpm = rpm; c.seen = this.time;
      c.t = this.time;
    } catch (e) { /* never throw into the game loop */ }
  }

  removeCar(id) {
    try {
      const c = this.cars.get(id);
      if (!c) return;
      if (c.voice) this._release(c.voice);
      this.cars.delete(id);
      const i = this.carList.indexOf(c); if (i >= 0) this.carList.splice(i, 1);
    } catch (e) { /* */ }
  }

  /** Listener (camera) update - call once per frame after the updateCar calls. */
  update(dt, listener) {
    try {
      dt = clamp(fin(dt, 1 / 60), 0, 0.25);
      this.time += dt; this.frame++;
      const L = this.lis;
      if (listener) {
        const p = listener.pos, v = listener.vel, f = listener.forward, u = listener.up;
        if (p) { L.px = fin(p.x, L.px); L.py = fin(p.y, L.py); L.pz = fin(p.z, L.pz); }
        if (v) { L.vx = fin(v.x, 0); L.vy = fin(v.y, 0); L.vz = fin(v.z, 0); }
        if (f) { L.fx = fin(f.x, L.fx); L.fy = fin(f.y, L.fy); L.fz = fin(f.z, L.fz); }
        if (u) { L.ux = fin(u.x, L.ux); L.uy = fin(u.y, L.uy); L.uz = fin(u.z, L.uz); }
      }
      let fl = Math.hypot(L.fx, L.fy, L.fz) || 1; L.fx /= fl; L.fy /= fl; L.fz /= fl;
      L.rx = L.fy * L.uz - L.fz * L.uy; L.ry = L.fz * L.ux - L.fx * L.uz; L.rz = L.fx * L.uy - L.fy * L.ux;
      fl = Math.hypot(L.rx, L.ry, L.rz) || 1; L.rx /= fl; L.ry /= fl; L.rz /= fl;
      L.speed = Math.hypot(L.vx, L.vy, L.vz);
      if (!this.ready) return;
      // smooth mode config
      const k = 1 - Math.exp(-dt / 0.12), C = this.cfg, T = this.cfgT;
      for (const key of ['d0', 'roll', 'dop', 'pGain', 'oGain', 'voiceLP', 'wind', 'road', 'amb']) C[key] += (T[key] - C[key]) * k;
      this._updateVoices(dt);
      this._updateAmbience(dt);
    } catch (e) { this._err = e; }
  }

  // ------------------------------------------------------------------ voices
  _release(v) {
    if (!v || v.state === 0) return;
    v.state = 2; v.relT = this.time + 0.45;
    v.set('active', 0);
    if (v.car) { v.car.voice = null; v.car = null; }
  }
  _releaseAll() { for (const v of this.voices) if (v.state === 1) this._release(v); }

  _updateVoices(dt) {
    const L = this.lis, C = this.cfg, now = this.time, frame = this.frame, sel = this.sel, maxV = this.maxVoices;
    sel.length = 0;
    const list = this.carList;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (now - c.t > 2.0) { this.removeCar(c.id); continue; }          // forgotten car (no removeCar call)
      const dx = c.px - L.px, dy = c.py - L.py, dz = c.pz - L.pz;
      c.dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (c.isPlayer) c.score = -1;
      else if (c.dist > 520 || this.muted) continue;
      else c.score = c.dist * (c.voice ? 0.78 : 1);
      // insertion into the (short) sorted selection
      let j = sel.length;
      if (j >= maxV && c.score >= sel[j - 1].score) continue;
      if (j < maxV) sel.push(c); else { j--; sel[j] = c; }
      while (j > 0 && sel[j - 1].score > sel[j].score) { const t = sel[j - 1]; sel[j - 1] = sel[j]; sel[j] = t; j--; }
    }
    this.stats.cars = list.length;
    for (let i = 0; i < sel.length; i++) sel[i].stamp = frame;
    // release voices whose car dropped out of the selection; free finished ones
    for (const v of this.voices) {
      if (v.state === 1 && (!v.car || v.car.stamp !== frame)) this._release(v);
      else if (v.state === 2 && now >= v.relT) v.state = 0;
    }
    // acquire voices for new cars
    for (let i = 0; i < sel.length; i++) {
      const c = sel[i];
      if (c.voice) continue;
      let v = null;
      for (const w of this.voices) if (w.state === 0) { v = w; break; }
      if (!v) { let best = 1e9; for (const w of this.voices) if (w.state === 2 && w.relT < best) { best = w.relT; v = w; } }
      if (!v) continue;
      this._acquire(v, c);
    }
    // drive the voices
    let n = 0;
    const P = this._P;
    for (let i = 0; i < sel.length; i++) {
      const c = sel[i], v = c.voice;
      if (!v) continue;
      n++;
      if (c.shiftN !== v.shiftSeen) { v.shiftSeen = c.shiftN; if (v.bumpShift) v.bumpShift(); }
      if (c.blip > 0) c.blip -= dt;
      const thr = c.blip > 0 ? Math.max(c.throttle, 0.7) : c.throttle;
      const ld = c.blip > 0 ? Math.max(c.load, 0.6) : c.load;
      // --- geometry: retarded-time propagation delay (exact Doppler for constant velocity) ---
      const dx = c.px - L.px, dy = c.py - L.py, dz = c.pz - L.pz;
      const cE = SOUND_SPEED / C.dop;
      const vv = c.vx * c.vx + c.vy * c.vy + c.vz * c.vz;
      const aa = cE * cE - vv;
      const dist2 = dx * dx + dy * dy + dz * dz;
      let tau;
      if (aa > 0.2 * cE * cE) { const b = -(dx * c.vx + dy * c.vy + dz * c.vz); tau = (b + Math.sqrt(b * b + aa * dist2)) / aa; }
      else tau = Math.sqrt(dist2) / cE;
      const ex = -dx + c.vx * tau, ey = -dy + c.vy * tau, ez = -dz + c.vz * tau;     // emission point -> listener
      const el = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-6;
      const hx = ex / el, hy = ey / el, hz = ez / el;
      const vsd = c.vx * hx + c.vy * hy + c.vz * hz, vld = L.vx * hx + L.vy * hy + L.vz * hz;
      const tauRate = (vld - vsd) / (cE - vsd);
      // apparent direction = from where the sound was emitted
      let pan = -(hx * L.rx + hy * L.ry + hz * L.rz), front = -(hx * L.fx + hy * L.fy + hz * L.fz);
      const near = c.isPlayer ? clamp(el / 2.5, 0, 1) : clamp(el / 3, 0, 1);
      pan *= near; front = front * near + (1 - near);
      // --- level: inverse distance with mode-dependent reference, air absorption low-pass
      const d0 = C.d0, dEff = c.isPlayer ? Math.max(el, d0) : Math.max(el, d0 * 0.4);
      const g = (c.isPlayer ? C.pGain : C.oGain) * Math.pow(d0 / dEff, C.roll);
      const air = 21000 / (1 + el / 70);
      P.rpm = c.rpm * (1 + c.detune); P.throttle = thr; P.load = ld; P.skid = c.skid; P.dirt = DIRT[c.surface] || 0;
      P.speed = Math.abs(c.speed); P.gain = clamp(g, 0, 6); P.delay = clamp(tau, 0, 1.25); P.drate = clamp(tauRate, -0.9, 0.9);
      P.pan = clamp(pan, -1, 1); P.front = clamp(front, -1, 1); P.lp = clamp(Math.min(air, C.voiceLP), 400, 22000);
      P.active = 1; P.lod = i < 4 ? 1 : 0;
      v.apply(P);
    }
    this.stats.voiced = n;
  }

  _acquire(v, c) {
    v.car = c; c.voice = v; v.state = 1; v.shiftSeen = c.shiftN;
    v.connect(c.isPlayer ? this.eqP.input : this.eqO.input);
    const P = this._PA;
    P.seed = c.seed; P.maxRpm = c.max; P.idleRpm = c.idle; P.cyl = c.cyl;
    P.rpm = c.rpm; P.throttle = c.throttle; P.load = c.load; P.skid = 0; P.dirt = 0; P.speed = Math.abs(c.speed);
    P.gain = 0; P.delay = 0; P.drate = 0; P.pan = 0; P.front = 1; P.lp = 16000; P.active = 1; P.lod = 1;
    v.apply(P);
    if (v.reset) v.reset(c); else v.bumpReset();
    // first geometry pass happens in the same frame (delay is snapped by the worklet on a reset)
  }

  // ------------------------------------------------------------------ ambience
  _updateAmbience(dt) {
    const C = this.cfg, A = this._amb, L = this.lis, sp = L.speed;
    const sm = (cur, tgt, tc) => cur + (tgt - cur) * (1 - Math.exp(-dt / tc));
    const spN = clamp(sp / 90, 0, 1.3);
    const windT = C.wind * spN * spN * 0.55, roadT = C.road * Math.pow(spN, 1.2) * 0.45;
    A.wind = sm(A.wind, windT, 0.25); A.road = sm(A.road, roadT, 0.3);
    this.windGain.gain.value = A.wind;
    this.windBP.frequency.value = 260 + 1500 * spN;
    this.hissGain.gain.value = A.wind * 0.12;
    this.rumbleGain.gain.value = A.road * 1.3;
    this.roarGain.gain.value = A.road * 0.5;
    this.roarBP.frequency.value = 420 + 520 * spN;
    // crowd: constant bed that slowly swells; zone shapes level + tone; cheers add a temporary boost
    const z = ZONES[this.zone] || ZONES.stands;
    A.swellT += dt;
    const t = A.swellT;
    const swell = 1 + 0.16 * Math.sin(t * 0.21) + 0.10 * Math.sin(t * 0.53 + 1.3) + 0.06 * Math.sin(t * 1.3 + 4);
    A.cheer = Math.max(0, A.cheer - dt / 5);
    A.crowd = sm(A.crowd, z.gain * swell * (1 + 0.8 * A.cheer) * C.amb, 0.8);
    if (this.crowdOn) this.crowdGain.gain.value = A.crowd * 0.2;
    this.crowdLP.frequency.value = sm(this.crowdLP.frequency.value, z.lp, 0.6);
    // scrape layer: auto-release when not retriggered
    const S = this._scrape;
    if (S.started) {
      S.hold -= dt;
      const tgt = S.hold > 0 ? S.level : 0;
      const cur = this.scrapeGain.gain.value;
      this.scrapeGain.gain.value = cur + (tgt - cur) * (1 - Math.exp(-dt / (tgt > cur ? 0.03 : 0.07)));
    }
  }

  // ------------------------------------------------------------------ background generation of heavy buffers
  _pregen() {
    if (this._loaded) return this._loaded;
    const ctx = this.ctx;
    const toBuf = (ch, sr) => { const b = ctx.createBuffer(ch.length, ch[0].length, sr); for (let i = 0; i < ch.length; i++) b.copyToChannel(ch[i], i); return b; };
    const tick = () => new Promise((r) => setTimeout(r, 0));
    this._loaded = (async () => {
      try {
        const bed = await CROWD.genCrowdBed(16000, 14, 11);
        const buf = toBuf([bed.L, bed.R], 16000);
        for (const [rate, off] of [[1.0, 0], [0.947, 5.3]]) {
          const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
          const g = ctx.createGain(); g.gain.value = rate === 1 ? 0.7 : 0.5;
          s.connect(g); g.connect(this.crowdLP); s.start(0, off);
        }
        this.crowdOn = true;
        await tick();
        const cheer = await CROWD.genCheer(22050, 21); this._buf.cheer = toBuf([cheer.L, cheer.R], 22050);
        await tick();
        const gasp = await CROWD.genGasp(22050, 31); this._buf.gasp = toBuf([gasp.L, gasp.R], 22050);
        await tick();
        for (const k of ['gear', 'pit-gun', 'flag', 'scrape']) { this._sfxBuf(k); await tick(); }
        for (let i = 0; i < 3; i++) { this._sfxBuf('impact-wall', i); await tick(); this._sfxBuf('impact-car', i); await tick(); }
      } catch (e) { this._err = e; }
      this._resolveLoaded(true);
    })();
    return this._loaded;
  }

  /** Lazily build + cache a pre-rendered SFX AudioBuffer (or buffers). */
  _sfxBuf(name, variant = 0) {
    const key = name + ':' + variant;
    if (this._buf[key]) return this._buf[key];
    const ctx = this.ctx, sr = ctx.sampleRate;
    const mono = (x) => { const b = ctx.createBuffer(1, x.length, sr); b.copyToChannel(x, 0); return b; };
    let out;
    switch (name) {
      case 'impact-wall': { const r = SFX.genImpactWall(sr, 100 + variant * 17); out = { thud: mono(r.thud), crunch: mono(r.crunch) }; break; }
      case 'impact-car': { const r = SFX.genImpactCar(sr, 200 + variant * 13); out = { bump: mono(r.bump), metal: mono(r.metal) }; break; }
      case 'scrape': out = mono(SFX.genScrapeLoop(sr, 3)); break;
      case 'gear': out = mono(SFX.genGear(sr, 4 + variant)); break;
      case 'pit-gun': out = mono(SFX.genPitGun(sr, 5 + variant)); break;
      case 'flag': out = mono(SFX.genFlag(sr, 6 + variant)); break;
      default: return null;
    }
    this._buf[key] = out;
    return out;
  }

  // ------------------------------------------------------------------ SFX
  /** Spatial routing for a one-shot at world position `pos` (null = non-positional). */
  _route(pos, ref = 1) {
    const L = this.lis, r = { gain: 1, lp: 20000, pan: 0, delay: 0 };
    if (!pos) return r;
    const dx = fin(pos.x, L.px) - L.px, dy = fin(pos.y, L.py) - L.py, dz = fin(pos.z, L.pz) - L.pz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
    const C = this.cfg;
    r.gain = Math.pow(C.d0 / Math.max(dist, C.d0 * 0.4), C.roll) * ref;
    r.pan = clamp((dx * L.rx + dy * L.ry + dz * L.rz) / dist, -1, 1) * clamp(dist / 3, 0, 1);
    r.lp = clamp(21000 / (1 + dist / 70), 500, 20000);
    r.delay = Math.min(1.2, dist / (SOUND_SPEED / C.dop));
    return r;
  }

  /** Play one pre-rendered buffer through gain -> (lp) -> (pan) -> sfx bus. Returns {src, gain}. */
  _playBuf(buf, gain, rate, route, when = 0, dest = null) {
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain * route.gain;
    let node = g; src.connect(g);
    if (route.lp < 19000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = route.lp; f.Q.value = 0.5; node.connect(f); node = f; }
    if (ctx.createStereoPanner && Math.abs(route.pan) > 0.01) { const p = ctx.createStereoPanner(); p.pan.value = route.pan; node.connect(p); node = p; }
    node.connect(dest || this.sfxGain);
    const t0 = ctx.currentTime + when + route.delay;
    src.start(t0);
    src.onended = () => { try { src.disconnect(); g.disconnect(); node.disconnect(); } catch (e) { /* */ } };
    return { src, gain: g };
  }

  /** Short synthesized tone with an ADSR-ish envelope (UI beeps, horn). */
  _tone(freq, t, dur, { type = 'sine', gain = 0.3, attack = 0.004, release = 0.03, decay = 0, endFreq = 0, partials = null, dest = null, route = null } = {}) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    if (partials) { const re = new Float32Array(partials.length + 1), im = new Float32Array(partials.length + 1); for (let i = 0; i < partials.length; i++) im[i + 1] = partials[i]; o.setPeriodicWave(ctx.createPeriodicWave(re, im)); } else o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    if (decay > 0) g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.0005), t + attack + decay);
    else { g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release)); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) { /* */ } };
    return g;
  }

  /**
   * Play a sound effect. Names: 'impact-wall','impact-car','scrape','gear','pit-gun','horn','ui-click','ui-confirm',
   * 'countdown-beep','countdown-go','flag','crowd-cheer','crowd-gasp'.
   * opts: { intensity 0..1 (default .7), pos {x,y,z} (positional, with propagation delay), pitch (rate multiplier), duration (horn) }
   * 'scrape' is sustained: call it every frame while scraping (it fades out ~0.1 s after the last call). Returns a handle {stop()} or null.
   */
  playSfx(name, opts) {
    try {
      if (!this.ready || this.muted) return null;
      opts = opts || {};
      const I = clamp(fin(opts.intensity, 0.7), 0, 1), pitch = clamp(fin(opts.pitch, 1), 0.25, 4);
      const ctx = this.ctx, now = ctx.currentTime + 0.005;
      const route = this._route(opts.pos);
      const pv = () => pitch * (1 + (Math.random() - 0.5) * 0.06);
      switch (name) {
        case 'impact-wall': {
          const b = this._sfxBuf('impact-wall', (Math.random() * 3) | 0), r = pv();
          this._playBuf(b.thud, 0.35 + 0.65 * Math.pow(I, 0.8), r, route);
          if (I > 0.12) this._playBuf(b.crunch, 0.9 * Math.pow(I, 1.8), r * (0.96 + 0.08 * Math.random()), route, 0.004);
          return null;
        }
        case 'impact-car': {
          const b = this._sfxBuf('impact-car', (Math.random() * 3) | 0), r = pv();
          this._playBuf(b.bump, 0.3 + 0.7 * Math.pow(I, 0.8), r, route);
          if (I > 0.1) this._playBuf(b.metal, 0.75 * Math.pow(I, 1.5), r * (0.97 + 0.06 * Math.random()), route, 0.002);
          return null;
        }
        case 'scrape': return this._scrapeCall(I, pitch, route);
        case 'gear': this._playBuf(this._sfxBuf('gear', (Math.random() * 3) | 0), 0.22 + 0.5 * I, pv(), route); return null;
        case 'pit-gun': this._playBuf(this._sfxBuf('pit-gun', (Math.random() * 2) | 0), 0.5 + 0.5 * I, pitch * (1 + (Math.random() - 0.5) * 0.04), route); return null;
        case 'flag': this._playBuf(this._sfxBuf('flag', 0), 0.35 + 0.65 * I, pitch, route); return null;
        case 'crowd-cheer': if (this._buf.cheer) { this._playBuf(this._buf.cheer, 0.45 + 0.45 * I, pitch, route, 0, this.cheerGain); this._amb.cheer = Math.min(1, this._amb.cheer + 0.5 + 0.5 * I); } return null;
        case 'crowd-gasp': if (this._buf.gasp) this._playBuf(this._buf.gasp, 0.45 + 0.45 * I, pitch, route, 0, this.cheerGain); return null;
        case 'horn': {
          const dur = clamp(fin(opts.duration, 0.42), 0.08, 3), t = now + route.delay;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(6500, route.lp); lp.Q.value = 0.7;
          const out = ctx.createGain(); out.gain.value = 0.2 * route.gain * (0.5 + 0.5 * I);
          lp.connect(out); let tail = out;
          if (ctx.createStereoPanner && Math.abs(route.pan) > 0.01) { const p = ctx.createStereoPanner(); p.pan.value = route.pan; out.connect(p); tail = p; }
          tail.connect(this.sfxGain);
          const buzz = [1, 0.5, 0.62, 0.3, 0.38, 0.2, 0.22, 0.14, 0.12, 0.08];   // bright reedy spectrum
          this._tone(523.25 * pitch, t, dur, { partials: buzz, gain: 1, attack: 0.012, release: 0.05, dest: lp });
          this._tone(659.25 * pitch * 1.004, t, dur, { partials: buzz, gain: 0.9, attack: 0.012, release: 0.05, dest: lp });
          setTimeout(() => { try { lp.disconnect(); out.disconnect(); } catch (e) { /* */ } }, (dur + 0.5) * 1000 + route.delay * 1000);
          return null;
        }
        case 'ui-click': {
          this._tone(2300, now, 0.03, { gain: 0.12, attack: 0.001, decay: 0.02, endFreq: 1500 });
          this._tone(720, now, 0.05, { gain: 0.06, attack: 0.001, decay: 0.035, type: 'triangle' });
          return null;
        }
        case 'ui-confirm': {
          this._tone(659.25, now, 0.35, { gain: 0.16, attack: 0.004, decay: 0.28, type: 'triangle' });
          this._tone(1318.5, now, 0.3, { gain: 0.05, attack: 0.004, decay: 0.2 });
          this._tone(987.77, now + 0.085, 0.5, { gain: 0.17, attack: 0.004, decay: 0.4, type: 'triangle' });
          this._tone(1975.5, now + 0.085, 0.4, { gain: 0.05, attack: 0.004, decay: 0.3 });
          return null;
        }
        case 'countdown-beep': {
          this._tone(880, now, 0.2, { gain: 0.22, attack: 0.004, release: 0.03 });
          this._tone(1760, now, 0.2, { gain: 0.05, attack: 0.004, release: 0.03 });
          return null;
        }
        case 'countdown-go': {
          this._tone(1760, now, 0.85, { gain: 0.2, attack: 0.005, release: 0.18 });
          this._tone(2640, now, 0.85, { gain: 0.07, attack: 0.005, release: 0.18 });
          this._tone(3520, now, 0.6, { gain: 0.04, attack: 0.005, release: 0.15 });
          this._tone(880, now, 0.85, { gain: 0.08, attack: 0.005, release: 0.18, type: 'triangle' });
          return null;
        }
        default: return null;
      }
    } catch (e) { this._err = e; return null; }
  }

  _scrapeCall(I, pitch, route) {
    const S = this._scrape, ctx = this.ctx;
    if (!S.started) {
      const buf = this._sfxBuf('scrape', 0);
      if (!buf) return null;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(this.scrapeHP); src.start();
      S.src = src; S.started = true;
    }
    S.level = (0.25 + 0.75 * I) * 0.8 * route.gain; S.hold = 0.12;
    S.src.playbackRate.value = 0.85 + 0.3 * I + (pitch - 1) * 0.5;
    if (this.scrapePan) this.scrapePan.pan.value = route.pan;
    this.scrapeLP.frequency.value = route.lp;
    return { stop: () => { S.hold = 0; } };
  }

  // ------------------------------------------------------------------ introspection (dev / tests)
  getStats() {
    return { voiced: this.stats.voiced, cars: this.stats.cars, fallback: this.stats.fallback, mode: this.mode, state: this.ctx ? this.ctx.state : 'none', worklet: this.workletOk };
  }
}

export default GameAudio;
