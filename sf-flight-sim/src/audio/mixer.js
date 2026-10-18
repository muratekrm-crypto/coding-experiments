// The audio engine: one graph per (Offline)AudioContext. It owns the buses, the listener model and
// the continuous voices, and is driven once per frame with a plain "audio frame" (see frame.js)
// plus a view description — no ctx access, so the exact same code renders offline for tests.
//
//  player aircraft — what the aircraft EMITS goes through the delay lines (d/c: real doppler); what
//  depends on where the LISTENER is (cockpit balance and weights, directivity, hull muffling,
//  distance, pan) comes after them, so a camera cut never replays the previous view's mix out of
//  the delay line. Every voice is listener-independent; it feeds the stems by radiation pattern:
//    engineBus (all-round: piston body, core whine/hiss, AB light-off) → delay → × engine balance ─┐
//    toneBus (fan, buzzsaw, prop: forward)  → delay → × engine balance × tone weight ───────────────┤
//    rearBus (roar, AB rumble: aft)         → delay → × engine balance × rear weight ───────────────┤
//    crackBus (AB crackle: exterior)        → delay → × engine balance × rear weight × exterior ─────┼→ interior
//    airBus (wind, drag rumble)             → delay → × wind balance ────────────────────────────────┤  muffling LP ─┐
//    groundBus (tyres, spray, scrape)       → delay → × ground balance ──────────────────────────────┘              │
//    bodyBus (gear, flaps, touchdown, crash, buffet, rough ground) → delay (structure-borne, never muffled) ────────┤
//    cabinBus (what only the cabin feels: rough-ground drumming, joint thumps) → delay → × interior ────────────────┴→
//    cut fade → distance gain → air absorption LP → stereo pan → simBus
//  alertBus (horn, shaker, clacker) ── simBus     trafficBus (AI fly-bys) → traffic cut fade → simBus
//  radioBus (squelch, hiss bed) ────── simBus     simBus (muted while paused) ──┐
//  uiBus (chimes; plays while paused) ──────────────────────────────────────────┴→ master (volume)
//  → limiter → destination
import { gain, filter, setSmooth, holdAt, Voice } from './voice.js';
import { createBank, rawAvailable } from './buffers.js';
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
/** s: the delay-line ramps run this far ahead of the audio clock (see _rampDelays). */
export const DELAY_LEAD = 0.06;
/** s of audio time into a pause: the muted voices fade at the source (the delay lines are full)… */
export const PAUSE_FADE = MAX_DELAY;
/** … and sleep (every source stopped: no audio work while the menu is open). */
export const PAUSE_SLEEP = MAX_DELAY + 0.3;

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
   * @param {{volume?: number, random?: () => number, warmup?: boolean}} [opts] random: RNG for
   *   every random variation (loop offsets, bumps, debris…) — seeded in the offline checks so
   *   renders repeat; warmup: build the source material and voice graphs a little per frame (live
   *   contexts) instead of all at once on the first frame / the first switch to each aircraft
   */
  constructor(ac, { volume = 0.7, random = Math.random, warmup = false } = {}) {
    this.ac = ac;
    this.random = random;
    this.warm = warmup ? null : []; // pending warm-up steps (null: not planned yet)
    this.ready = !warmup; // essentials built: the aircraft voices may run
    this.pendingJump = false;
    // voice starts allowed this frame (live: 1 — waking several voices at once costs a few ms;
    // a voice that has to wait starts one frame later, which is inaudible)
    this.wakesPerFrame = warmup ? 1 : Infinity;
    this.wakesLeft = this.wakesPerFrame;
    this.bank = createBank(ac);
    this.counters = { wakes: 0, events: 0 };
    this.time = 0;
    this.lastTouchdownAt = -10;
    this.paused = false;
    this.pausedAt = 0;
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
    // AI fly-bys: a camera cut closes this fade, the voices jump to the new view, it re-opens
    this.trafficFade = gain(ac, 1, this.simBus);
    this.trafficBus = gain(ac, 0.8, this.trafficFade);
    this._trafficCutAt = 0; // audio time at which the fly-by voices jump (0: no cut pending)
    this._trafficCutReq = false;

    // player aircraft chain (see the diagram above)
    this.panner = ac.createStereoPanner();
    this.panner.connect(this.simBus);
    this.absorb = filter(ac, 'lowpass', 20000, 0.5, this.panner);
    this.distGain = gain(ac, 1, this.absorb);
    // the cut fade sits AFTER the delay lines: it must silence what is heard while they jump. It
    // starts shut: the first frame the aircraft sounds is always a cut (AudioSystem's initial view
    // jump, kept through the warm-up and the start menu's pause), which sets the delay lines and
    // opens it — nothing leaks out before the delay lines hold their first target
    this.fade = gain(ac, 0, this.distGain);
    this.acSum = gain(ac, 1, this.fade);
    this.interiorLP = filter(ac, 'lowpass', 20000, 0.5, this.acSum);
    this.delays = [];
    const stem = (to) => {
      const bus = gain(ac, 1);
      const d = ac.createDelay(MAX_DELAY + 0.1);
      d.delayTime.value = 0;
      const post = gain(ac, 1, to);
      bus.connect(d).connect(post);
      this.delays.push(d);
      return { bus, post };
    };
    this.stems = {
      engine: stem(this.interiorLP),
      tone: stem(this.interiorLP),
      rear: stem(this.interiorLP),
      crack: stem(this.interiorLP),
      air: stem(this.interiorLP),
      ground: stem(this.interiorLP),
      body: stem(this.acSum),
      cabin: stem(this.acSum),
    };
    this.stems.cabin.post.gain.value = 0; // exterior until the first frame says otherwise
    this.engineBus = this.stems.engine.bus;
    this.toneBus = this.stems.tone.bus;
    this.rearBus = this.stems.rear.bus;
    this.crackBus = this.stems.crack.bus;
    this.extBus = this.engineBus; // exterior one-shots (afterburner light-off)
    this.airBus = this.stems.air.bus;
    this.groundBus = this.stems.ground.bus;
    this.bodyBus = this.stems.body.bus;
    this.cabinBus = this.stems.cabin.bus;
    /** Current target of the delay lines (s): what an event emitted now takes to be heard. */
    this.delayTarget = 0;
    this._delayT = -1; // audio time of the last scheduled delay-ramp point (-1: no chain yet)
    /**
     * Listener parameter write: glides normally; on a camera cut (jumpAt > 0) it holds still while
     * the cut fade goes down and jumps to the new value at jumpAt, under silence.
     */
    this._listen = (param, value, tau, jumpAt) => {
      if (jumpAt) {
        const t = ac.currentTime;
        param.cancelScheduledValues(t);
        param.setValueAtTime(param.value, t);
        param.setValueAtTime(value, jumpAt);
        param.__last = value;
      } else setSmooth(param, value, ac, tau);
    };

    this.oneShots = new OneShots(this);
    this.engines = {}; // created lazily per type: piston | turbofan | fighter
    this.engineList = [];
    this.airframe = new AirframeVoice(this, this.airBus, this.bodyBus);
    this.ground = new GroundVoice(this, this.groundBus, this.bodyBus, this.cabinBus);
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

  /**
   * Warm-up plan: shared noise beds + this aircraft's engine material and voices first (the
   * "essentials" — the aircraft is silent for the few frames they take), then everything else in
   * the background, so a later switch to another aircraft or the first warning costs no hitch.
   */
  _warmPlan(type) {
    const b = this.bank;
    const build = (v) => () => {
      if (!v.built) {
        v.build();
        v.built = true;
      }
    };
    // a step that wraps a worker-synthesized buffer waits for it (see rawAvailable)
    const raw = (key) => Object.assign(() => b[key](), { needs: key });
    const material = {
      piston: [raw('pistonIdle'), raw('pistonPower'), () => b.wave('prop', 40)],
      turbofan: [() => b.wave('buzzsaw', 72, 5), () => b.wave('buzzsaw', 72, 6)],
      fighter: [() => b.wave('buzzsaw', 72, 9), () => b.wave('buzzsaw', 72, 10), raw('crackle')],
    };
    const t0 = material[type] ? type : 'piston';
    // the browser builds an oscillator type's band-limited wavetables on its first use in a context
    // (a few ms each, like every createPeriodicWave): do it here, one type per step
    const oscType = (kind) => () => {
      const o = this.ac.createOscillator();
      o.type = kind;
    };
    const q = [raw('white'), raw('pink'), raw('brown'), raw('lfo'), oscType('sine'), ...material[t0], build(this._engineVoice(t0)), build(this.airframe), build(this.ground), 'ready'];
    // background: what the next likely sounds need (AI fly-bys, other aircraft, warnings, motors)
    q.push(oscType('triangle'), () => b.wave('prop', 30), oscType('sawtooth'), oscType('square'));
    for (const t of Object.keys(material)) if (t !== t0) q.push(...material[t], () => build(this._engineVoice(t))());
    q.push(raw('clacker'), raw('shaker'), () => b.wave('horn', 12), () => b.wave('motor', 24));
    for (const v of [this.mechanics, this.alerts, this.radio, ...this.traffic]) q.push(build(v));
    return q;
  }

  /** A voice may start now (see wakesPerFrame). */
  takeWake() {
    if (this.wakesLeft <= 0) return false;
    this.wakesLeft--;
    return true;
  }

  /**
   * Runs warm-up steps for up to ~budgetMs (at least one that is due). A step whose buffer the
   * worker is still synthesizing ends the frame's warm-up: it runs on a later frame instead of
   * synthesizing the same material again on the main thread (a long hitch on a slow machine).
   */
  _warmStep(budgetMs) {
    const t0 = performance.now();
    while (this.warm.length) {
      const step = this.warm[0];
      if (step !== 'ready' && step.needs && !rawAvailable(step.needs)) return;
      this.warm.shift();
      if (step === 'ready') this.ready = true;
      else step();
      if (performance.now() - t0 >= budgetMs) return;
    }
  }

  /** Smoothly mutes the simulation sounds (UI chimes keep playing). */
  setPaused(p) {
    if (p === this.paused) return;
    this.paused = p;
    const t = this.ac.currentTime;
    this.pausedAt = t;
    const g = this.simBus.gain;
    // from wherever the sim bus is now: a pause right after a resume must also drop that resume's
    // delayed re-open (still scheduled), or the sound would come back on in the pause menu
    holdAt(g, t);
    if (p) g.setTargetAtTime(0, t, 0.06);
    else {
      // the camera may have moved anywhere while paused: resume like a cut (listener parameters
      // set under silence) — and open the sim bus only when that cut fade re-opens
      this.pendingJump = true;
      g.setTargetAtTime(1, t + 0.075, 0.08);
    }
    g.__last = p ? 0 : 1;
    g.__t = t;
  }

  _engineVoice(type) {
    if (!this.engines[type]) {
      const buses = { all: this.engineBus, tone: this.toneBus, rear: this.rearBus, crack: this.crackBus };
      this.engines[type] = type === 'piston' ? new PistonVoice(this, buses) : new JetVoice(this, buses, JET_PROFILES[type] ?? JET_PROFILES.turbofan, type);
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
   * @param {object} f audio frame (frame.js): what the aircraft does — listener-independent
   * @param {{interior:number, distance:number, pan:number, front:number, jump:boolean, dRef:number}} view
   * @param {number} dt simulation seconds (0 while paused)
   * @param {number} [realDt] wall-clock seconds (for fades/sleeps while paused)
   */
  update(f, view, dt, realDt = dt) {
    this.wakesLeft = this.wakesPerFrame;
    if (!this.ready) {
      this.warm ??= this._warmPlan(f.type);
      this._warmStep(2.5);
      if (!this.ready) {
        this.pendingJump ||= !!view.jump; // a cut requested meanwhile still applies
        return;
      }
    }
    if (this.paused) {
      // muted (simBus) — but the voices keep feeding the delay lines with the frozen moment for as
      // long as the longest delay: whatever the camera's distance, the sound after a resume then
      // plays straight on out of them, no hole. A longer pause fades the voices at the source (so
      // the delay lines hold a fade, never a hard stop) and puts them to sleep (audio clock)
      const since = this.ac.currentTime - this.pausedAt;
      if (since > PAUSE_FADE && !this._fadedForPause) {
        for (const v of this.voices()) if (v.awake) v.setOuts(0, 0.03);
        this._fadedForPause = true;
      }
      if (since > PAUSE_SLEEP && !this._sleptForPause) {
        this.sleepAll();
        this._sleptForPause = true;
      }
      this.radio.tick(f, realDt);
      return;
    }
    this._sleptForPause = false;
    this._fadedForPause = false;
    this.time += dt;
    const ac = this.ac;
    const interior = clamp(view.interior);
    const mix = INTERIOR_MIX[f.type] ?? INTERIOR_MIX.piston;

    // directional radiation: fan/prop tones forward, exhaust roar backward (view.front is judged
    // from where the aircraft was when it emitted what is heard now — see AudioSystem._computeView);
    // inside, the cabin's own balance of tones and roar. These are stem gains AFTER the delay lines:
    // the voices themselves never see the listener (nothing in the frame describes it)
    const fwd = (clamp(view.front, -1, 1) + 1) / 2;
    const toneW = lerp(lerp(0.55, 1.35, fwd), mix.tone ?? 1, interior);
    const rearW = lerp(lerp(1.3, 0.75, fwd), 1, interior);

    // listener model. A camera cut / mode switch fades out (−78 dB within 72 ms), moves every
    // listener parameter and the delay lines while silent, and fades back in — no doppler swoop,
    // no click, no stale balance; otherwise everything glides.
    const ext = 1 - interior;
    const t = ac.currentTime;
    const jump = view.jump || this.pendingJump;
    this.pendingJump = false;
    const jumpAt = jump ? t + 0.072 : 0;
    if (jump) {
      this.fade.gain.cancelScheduledValues(t);
      this.fade.gain.setTargetAtTime(0, t, 0.008);
      this.fade.gain.setTargetAtTime(1, t + 0.075, 0.04);
      this._trafficCutReq = true; // the AI fly-bys are heard from the new place too
    }
    const L = this._listen;
    const engBal = lerp(1, mix.engine, interior);
    L(this.interiorLP.frequency, Math.exp(lerp(Math.log(20000), Math.log(mix.lp), interior)), 0.08, jumpAt);
    L(this.distGain.gain, lerp(distanceGain(view.distance, view.dRef || 15), 1, interior), 0.06, jumpAt);
    L(this.absorb.frequency, ext > 0.5 ? airAbsorptionHz(view.distance) : 20000, 0.1, jumpAt);
    L(this.panner.pan, clamp(view.pan * 0.85 * ext, -0.9, 0.9), 0.06, jumpAt);
    L(this.stems.engine.post.gain, engBal, 0.08, jumpAt);
    L(this.stems.tone.post.gain, engBal * toneW, 0.08, jumpAt);
    L(this.stems.rear.post.gain, engBal * rearW, 0.08, jumpAt);
    // afterburner crackle: shock cells behind the nozzle — an exterior sound (−14 dB inside)
    L(this.stems.crack.post.gain, engBal * rearW * (1 - 0.8 * interior), 0.08, jumpAt);
    L(this.stems.air.post.gain, lerp(0.6, mix.wind, interior), 0.08, jumpAt);
    L(this.stems.ground.post.gain, lerp(1, mix.ground, interior), 0.08, jumpAt);
    L(this.stems.cabin.post.gain, interior, 0.08, jumpAt);
    setSmooth(this.alertBus.gain, lerp(0.45, 1, interior), ac, 0.1);
    const delay = interior > 0.5 ? 0 : Math.min(MAX_DELAY, travelDelay(view.distance));
    this.delayTarget = delay;
    if (jumpAt) {
      for (let i = 0; i < this.delays.length; i++) L(this.delays[i].delayTime, delay, 0, jumpAt);
      this._delayT = jumpAt; // the ramp chain continues from the jump
    } else this._rampDelays(delay, t, realDt);

    // continuous voices
    const ev = this._engineVoice(f.type);
    for (const v of this.engineList) {
      // mix: the balance (only used for level/sleep estimates — the gain itself is applied after
      // the delay line); on: 0 fades a previous aircraft's engine out
      v.on = v === ev ? 1 : 0;
      v.mix = v.on * lerp(1, mix.engine, interior);
      if (v.awake || v === ev) v.tick(f, dt);
    }
    // (mix: the balances, only used for the voices' level/sleep estimates)
    this.airframe.mix = lerp(0.6, mix.wind, interior);
    this.airframe.tick(f, dt);
    this.ground.mix = lerp(1, mix.ground, interior);
    this.ground.tick(f, dt);
    this.mechanics.tick(f, dt);
    this.alerts.tick(f, dt);
    this.radio.tick(f, dt);

    // background warm-up (after the essentials): only in frames where no voice had to start
    if (this.warm.length && this.wakesLeft > 0) this._warmStep(1.2);

    // afterburner light-off thump
    if (f.type === 'fighter' && !f.crashed && this.prevAb < 0.05 && f.ab >= 0.05) this.oneShots.abLight(this.extBus, 0.55);
    this.prevAb = f.ab;
    this.type = f.type;
  }

  /**
   * Sound-travel delay automation. The delay's RATE of change IS the doppler shift, so it must not
   * ripple: re-targeting a setTargetAtTime every frame turns a steady approach into a staircase
   * whose exponential smoothing saw-tooths the delay rate at the frame rate (±10 % of the doppler
   * shift → a 60 Hz FM growl on every tone). Instead consecutive frames' targets are joined by
   * linear ramps on a timeline that advances with the real frame time, DELAY_LEAD ahead of the
   * audio clock: constant-velocity motion gives a constant pitch shift. After a stall, a pause or
   * a clock drift the chain restarts from the current value (no jump, no click).
   * @param {number} value target delay (s)
   * @param {number} now ac.currentTime
   * @param {number} realDt real seconds since the previous frame
   */
  _rampDelays(value, now, realDt) {
    let T = this._delayT;
    if (!(T > now + 0.01) || T > now + 0.3) {
      for (let i = 0; i < this.delays.length; i++) {
        const p = this.delays[i].delayTime;
        p.cancelScheduledValues(now);
        p.setValueAtTime(p.value, now);
      }
      T = now + DELAY_LEAD;
    } else T += clamp(realDt, 0.002, 0.1);
    for (let i = 0; i < this.delays.length; i++) this.delays[i].delayTime.linearRampToValueAtTime(value, T);
    this._delayT = T;
  }

  /** true when fly-by voice i is silent enough to be handed to another aircraft. */
  trafficIdle(i) {
    const v = this.traffic[i];
    return !v || !v.awake || v.fade < 0.02;
  }

  /**
   * AI traffic voices: targets = [{active, kind, distance, pan, doppler, power, alpha, fresh}]
   * (≤ pool size; fresh = the slot was just handed a new aircraft). A camera cut (`cut`, or a cut of
   * the player's view in update()) closes the traffic fade; once it is shut every voice jumps to
   * its new target — presence, distance, pan, doppler — and the fade re-opens.
   */
  updateTraffic(targets, dt, cut = false) {
    if (!this.ready) return;
    const ac = this.ac;
    if (cut || this._trafficCutReq) {
      this._trafficCutReq = false;
      const t = ac.currentTime;
      const g = this.trafficFade.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, 0.008);
      this._trafficCutAt = t + 0.07;
    }
    const jump = this._trafficCutAt > 0 && ac.currentTime >= this._trafficCutAt;
    for (let i = 0; i < this.traffic.length; i++) {
      const v = this.traffic[i];
      const t = targets[i];
      if (t) Object.assign(v.target, t);
      else v.target.active = false;
      if (this.paused) continue;
      const wasAwake = v.awake;
      v.tick(v.target, dt);
      if (!v.awake) continue;
      // a slot just handed to another aircraft starts from its values (a voice that wakes for it
      // does so in start()); outside a cut its voice was idle — but on a cut it may still be
      // playing the previous one: then the jump does it, once the fade is shut
      if (v.target.fresh) v.newcomer = wasAwake;
      if (jump) {
        v.jumpTo(v.target, !!v.newcomer);
        v.newcomer = false;
      } else if (v.newcomer && !(this._trafficCutAt > 0)) {
        v.snapParams(v.target);
        v.newcomer = false;
      }
    }
    if (jump) {
      const t = ac.currentTime;
      const g = this.trafficFade.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(1, t, 0.03);
      this._trafficCutAt = 0;
    }
  }

  /** Aircraft events: 'touchdown' {sink, groundSpeed, scale, groundType}, 'crash' {water, size}, 'gear' {down, type}. */
  event(name, data = {}) {
    this.counters.events++;
    switch (name) {
      case 'touchdown': {
        const I = touchdownIntensity(data.sink ?? 1, data.groundSpeed ?? 40);
        this.oneShots.touchdown(this.bodyBus, I, data.scale ?? 1, this.ac.currentTime, data.weight ?? TOUCHDOWN_WEIGHT[this.type] ?? 1, data.groundType ?? 'runway');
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
