// The audio engine: one graph per (Offline)AudioContext. It owns the buses, the listener model and
// the continuous voices, and is driven once per frame with a plain "audio frame" (see frame.js)
// plus a view description — no ctx access, so the exact same code renders offline for tests.
//
//  player aircraft:  extBus (engines, wind, rolling) → interior muffling LP ─┐
//                    bodyBus (gear, flaps, touchdown, crash, thumps) ────────┤→ delay (d/c: real
//                    doppler) → cut fade → distance gain → air absorption LP → stereo pan → simBus
//  alertBus (horn, shaker, clacker) ── simBus     trafficBus (AI fly-bys) ── simBus
//  radioBus (squelch, hiss bed) ────── simBus     simBus (muted while paused) ──┐
//  uiBus (chimes; plays while paused) ──────────────────────────────────────────┴→ master (volume)
//  → limiter → destination
import { gain, filter, setSmooth, Voice } from './voice.js';
import { createBank } from './buffers.js';
import { OneShots } from './oneshots.js';
import { PistonVoice } from './voices/piston.js';
import { JetVoice } from './voices/jet.js';
import { AirframeVoice } from './voices/airframe.js';
import { GroundVoice } from './voices/ground.js';
import { MechanicsVoice } from './voices/mechanics.js';
import { AlertVoice } from './voices/alerts.js';
import { TrafficVoice } from './voices/traffic.js';
import { JET_PROFILES, INTERIOR_MIX, distanceGain, airAbsorptionHz, travelDelay, touchdownIntensity, lerp, clamp } from './curves.js';

/** Touchdown loudness by aircraft class (tyre count, mass). */
const TOUCHDOWN_WEIGHT = { piston: 0.8, turbofan: 1.6, fighter: 1.1 };
const MAX_DELAY = 4.2; // s: covers travelDelay()'s soft cap (4 s)

/** Radio hiss bed under ATC transmissions. */
class RadioVoice extends Voice {
  constructor(engine, dest) {
    super(engine, dest, 'radio');
    this.keyed = 0;
    this.sleepAfter = 0.5;
  }
  build() {
    this.bp = filter(this.ac, 'bandpass', 1900, 0.55, this.out);
  }
  start() {
    this.loop(this.engine.bank.pink(), this.bp);
  }
  level() {
    return this.keyed;
  }
  apply() {
    this.set(this.out.gain, this.keyed * 0.045, 0.02);
  }
}

let SAFETY = null;
/** WaveShaper curve over inputs [-2, 2] (fed through a ×0.5 gain): identity below 0.8, soft knee to 0.99. */
export function safetyCurve(n = 2048) {
  if (SAFETY) return SAFETY;
  SAFETY = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 2;
    const ax = Math.abs(x);
    SAFETY[i] = Math.sign(x) * (ax < 0.8 ? ax : 0.8 + 0.19 * Math.tanh((ax - 0.8) / 0.19));
  }
  return SAFETY;
}

export class AudioEngine {
  /**
   * @param {BaseAudioContext} ac
   * @param {{volume?: number}} [opts]
   */
  constructor(ac, { volume = 0.7 } = {}) {
    this.ac = ac;
    this.bank = createBank(ac);
    this.counters = { wakes: 0, events: 0 };
    this.time = 0;
    this.lastTouchdownAt = -10;
    this.paused = false;
    this.pausedFor = 0;
    this.prevAb = 0;
    this.type = null;

    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.22;
    // safety soft clipper after the limiter: transparent below 0.8, never exceeds ±0.99
    this.clipPre = gain(ac, 0.5);
    this.clipper = ac.createWaveShaper();
    this.clipper.curve = safetyCurve();
    limiter.connect(this.clipPre);
    this.clipPre.connect(this.clipper);
    this.clipper.connect(ac.destination);
    this.limiter = limiter;
    this.master = gain(ac, this._volGain(volume), limiter);
    this.uiBus = gain(ac, 0.9, this.master);
    this.simBus = gain(ac, 1, this.master);
    this.alertBus = gain(ac, 1, this.simBus);
    this.radioBus = gain(ac, 1, this.simBus);
    this.trafficBus = gain(ac, 0.8, this.simBus);

    // player aircraft chain
    this.panner = ac.createStereoPanner();
    this.panner.connect(this.simBus);
    this.absorb = filter(ac, 'lowpass', 20000, 0.5, this.panner);
    this.distGain = gain(ac, 1, this.absorb);
    // the cut fade sits AFTER the delay line: it must silence what is heard while the delay jumps
    this.fade = gain(ac, 1, this.distGain);
    this.delay = ac.createDelay(MAX_DELAY + 0.1);
    this.delay.delayTime.value = 0;
    this.delay.connect(this.fade);
    this.acSum = gain(ac, 1, this.delay);
    this.interiorLP = filter(ac, 'lowpass', 20000, 0.5, this.acSum);
    this.extBus = gain(ac, 1, this.interiorLP);
    this.bodyBus = gain(ac, 1, this.acSum);

    this.oneShots = new OneShots(this);
    this.engines = {}; // created lazily per type: piston | turbofan | fighter
    this.engineList = [];
    this.airframe = new AirframeVoice(this, this.extBus);
    this.ground = new GroundVoice(this, this.extBus, this.bodyBus);
    this.mechanics = new MechanicsVoice(this, this.bodyBus);
    this.alerts = new AlertVoice(this, this.alertBus);
    this.radio = new RadioVoice(this, this.radioBus);
    this.traffic = [0, 1, 2].map((i) => new TrafficVoice(this, this.trafficBus, i));
  }

  _volGain(v) {
    const x = clamp(Number.isFinite(v) ? v : 0.7);
    return x * x;
  }

  setVolume(v) {
    setSmooth(this.master.gain, this._volGain(v), this.ac, 0.05);
  }

  /** Smoothly mutes the simulation sounds (UI chimes keep playing). */
  setPaused(p) {
    if (p === this.paused) return;
    this.paused = p;
    this.pausedFor = 0;
    setSmooth(this.simBus.gain, p ? 0 : 1, this.ac, p ? 0.06 : 0.08);
  }

  _engineVoice(type) {
    if (!this.engines[type]) {
      this.engines[type] = type === 'piston' ? new PistonVoice(this, this.extBus) : new JetVoice(this, this.extBus, JET_PROFILES[type] ?? JET_PROFILES.turbofan, type);
      this.engineList.push(this.engines[type]);
    }
    return this.engines[type];
  }

  /** All continuous voices (for stats / sleeping). */
  voices() {
    return [...this.engineList, this.airframe, this.ground, this.mechanics, this.alerts, this.radio, ...this.traffic];
  }

  /** Puts every voice to sleep (stops all sources). */
  sleepAll() {
    for (const v of this.voices()) v.sleep();
  }

  /**
   * Per-frame update.
   * @param {object} f audio frame (frame.js) — augmented here with toneW/rearW/interior
   * @param {{interior:number, distance:number, pan:number, front:number, jump:boolean, dRef:number}} view
   * @param {number} dt simulation seconds (0 while paused)
   * @param {number} [realDt] wall-clock seconds (for fades/sleeps while paused)
   */
  update(f, view, dt, realDt = dt) {
    if (this.paused) {
      this.pausedFor += realDt;
      if (this.pausedFor > 0.7 && !this._sleptForPause) {
        this.sleepAll();
        this._sleptForPause = true;
      }
      this.radio.tick(f, realDt);
      return;
    }
    this._sleptForPause = false;
    this.time += dt;
    const ac = this.ac;
    const interior = clamp(view.interior);
    const mix = INTERIOR_MIX[f.type] ?? INTERIOR_MIX.piston;

    // directional radiation: fan/prop tones forward, exhaust roar backward
    const fwd = (clamp(view.front, -1, 1) + 1) / 2;
    f.interior = interior;
    f.toneW = lerp(lerp(0.55, 1.35, fwd), mix.tone ?? 1, interior);
    f.rearW = lerp(lerp(1.3, 0.75, fwd), 1, interior);

    // listener model
    const ext = 1 - interior;
    setSmooth(this.interiorLP.frequency, Math.exp(lerp(Math.log(20000), Math.log(mix.lp), interior)), ac, 0.08);
    const g = lerp(distanceGain(view.distance, view.dRef || 15), 1, interior);
    setSmooth(this.distGain.gain, g, ac, 0.06);
    setSmooth(this.absorb.frequency, ext > 0.5 ? airAbsorptionHz(view.distance) : 20000, ac, 0.1);
    setSmooth(this.panner.pan, clamp(view.pan * 0.85 * ext, -0.9, 0.9), ac, 0.06);
    setSmooth(this.alertBus.gain, lerp(0.45, 1, interior), ac, 0.1);
    const delay = interior > 0.5 ? 0 : Math.min(MAX_DELAY, travelDelay(view.distance));
    if (view.jump) {
      // camera cut / mode switch: fade out (−78 dB within 72 ms), jump the delay line while silent,
      // fade back in — no doppler swoop, no click
      const t = ac.currentTime;
      this.fade.gain.cancelScheduledValues(t);
      this.fade.gain.setTargetAtTime(0, t, 0.008);
      this.delay.delayTime.cancelScheduledValues(t);
      this.delay.delayTime.setValueAtTime(delay, t + 0.072);
      this.delay.delayTime.__last = delay;
      this.fade.gain.setTargetAtTime(1, t + 0.075, 0.04);
    } else {
      setSmooth(this.delay.delayTime, delay, ac, 0.08);
    }

    // continuous voices
    const ev = this._engineVoice(f.type);
    for (const v of this.engineList) {
      v.mix = v === ev ? lerp(1, mix.engine, interior) : 0;
      if (v.awake || v === ev) v.tick(f, dt);
    }
    this.airframe.mix = lerp(0.6, mix.wind, interior);
    this.airframe.tick(f, dt);
    this.ground.mix = lerp(1, mix.ground, interior);
    this.ground.tick(f, dt);
    this.mechanics.tick(f, dt);
    this.alerts.tick(f, dt);
    this.radio.tick(f, dt);

    // afterburner light-off thump
    if (f.type === 'fighter' && !f.crashed && this.prevAb < 0.05 && f.ab >= 0.05) this.oneShots.abLight(this.extBus, 0.55);
    this.prevAb = f.ab;
    this.type = f.type;
  }

  /** AI traffic voices: targets = [{active, kind, distance, pan, doppler, power}] (≤ pool size). */
  updateTraffic(targets, dt) {
    for (let i = 0; i < this.traffic.length; i++) {
      const v = this.traffic[i];
      const t = targets[i];
      if (t) Object.assign(v.target, t);
      else v.target.active = false;
      if (!this.paused) v.tick(v.target, dt);
    }
  }

  /** Aircraft events: 'touchdown' {sink, groundSpeed, scale}, 'crash' {water, size}, 'gear' {down, type}. */
  event(name, data = {}) {
    this.counters.events++;
    switch (name) {
      case 'touchdown': {
        const I = touchdownIntensity(data.sink ?? 1, data.groundSpeed ?? 40);
        this.oneShots.touchdown(this.bodyBus, I, data.scale ?? 1, this.ac.currentTime, data.weight ?? TOUCHDOWN_WEIGHT[this.type] ?? 1);
        this.lastTouchdownAt = this.time;
        return I;
      }
      case 'crash':
        if (data.water) this.oneShots.splash(this.bodyBus, data.size ?? 1);
        else this.oneShots.crash(this.bodyBus, data.size ?? 1);
        return true;
      case 'gear':
        this.mechanics.startGearTimer(!!data.down, data.type ?? this.type);
        return true;
      case 'reset':
        this.mechanics.reset();
        this.prevAb = 0;
        return true;
      default:
        return false;
    }
  }

  /** Named UI/one-shot sound on the UI bus (plays even while paused). */
  play(name) {
    if (name === 'whoop') return this.oneShots.ui('whoop', this.alertBus);
    return this.oneShots.ui(name, this.uiBus);
  }

  /** Radio transmission start/end: squelch + hiss bed. */
  radioKey(on, amp = 1) {
    if (on) this.oneShots.squelchOpen(this.radioBus, amp);
    else this.oneShots.squelchClose(this.radioBus, amp);
    this.radio.keyed = on ? amp : 0;
    this.radio.tick({}, 0);
  }

  stats() {
    return {
      state: this.ac.state,
      sampleRate: this.ac.sampleRate,
      awake: this.voices()
        .filter((v) => v.awake)
        .map((v) => v.name),
      oneShots: this.oneShots.active,
      wakes: this.counters.wakes,
      events: this.counters.events,
    };
  }
}
