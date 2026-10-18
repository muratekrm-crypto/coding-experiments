// One-shot sounds built from short-lived nodes (garbage-collected after they end): touchdown chirp
// and thump, clunks, crash boom + debris, splash, radio squelch, GPWS whoop and the UI chimes.
// Each function schedules everything at `when` (defaults to now) and returns the end time.
import { clamp } from './curves.js';

/**
 * Make-up gain for filtered noise so a burst's `amp` means roughly the same loudness whatever the
 * filter: a narrow band keeps only a sliver of white noise's power (Q 2.6 at 2.3 kHz ≈ 4 %).
 * White: by the fraction of the spectrum kept; pink: by the octaves kept; brown: none.
 */
export function noiseMakeup(kind, type, freq, q, sampleRate = 44100) {
  const nyq = sampleRate / 2;
  if (kind === 'white') {
    let frac = 1;
    if (type === 'bandpass') frac = freq / Math.max(q, 0.1) / nyq;
    else if (type === 'lowpass') frac = freq / nyq;
    else if (type === 'highpass') frac = 1 - freq / nyq;
    return Math.min(8, Math.max(1, 0.35 / Math.sqrt(Math.min(1, Math.max(frac, 1e-4)))));
  }
  if (kind === 'pink') {
    let oct = 10;
    if (type === 'bandpass') oct = (2 * Math.asinh(1 / (2 * Math.max(q, 0.1)))) / Math.LN2;
    else if (type === 'lowpass') oct = Math.log2(Math.max(freq, 40) / 20);
    return Math.min(4, Math.max(1, 0.55 / Math.sqrt(oct / 10)));
  }
  return 1;
}

/** Unpaved surfaces (and water): no tyre squeal on touchdown. */
export function isSoftSurface(type) {
  return type === 'ground' || type === 'grass' || type === 'dirt' || type === 'water';
}

/** Tracks live one-shots so a burst of events can never pile up hundreds of nodes. */
export class OneShots {
  constructor(engine) {
    this.engine = engine;
    this.ac = engine.ac;
    this.active = 0;
    this.max = 28;
  }

  /** Engine RNG (seedable: the offline checks render deterministically). */
  rand() {
    return this.engine.random();
  }

  /** Registers a set of nodes that all end at `end`; disconnects them afterwards. */
  _track(nodes, last) {
    this.active++;
    last.onended = () => {
      this.active--;
      for (const n of nodes) n.disconnect();
    };
  }

  _ok() {
    return this.active < this.max;
  }

  _noise(kind = 'white') {
    const s = this.ac.createBufferSource();
    s.buffer = this.engine.bank[kind]();
    s.loop = true;
    return s;
  }

  /** Low sine "thump" with a falling pitch (gear contact, joints, clunks). */
  thump(dest, amp, { freq = 62, drop = 0.6, decay = 0.11, when = this.ac.currentTime } = {}) {
    if (!this._ok() || amp < 1e-4) return when;
    const ac = this.ac;
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, when);
    o.frequency.exponentialRampToValueAtTime(freq * drop, when + decay * 2);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(amp, when + 0.004);
    g.gain.setTargetAtTime(0, when + 0.006, decay / 2.5);
    o.connect(g).connect(dest);
    const end = when + decay * 3 + 0.05;
    o.start(when);
    o.stop(end);
    this._track([o, g], o);
    return end;
  }

  /** Filtered noise burst (attack a, decay tau) through `type` filter at `freq`. */
  burst(dest, amp, { freq = 1000, q = 0.8, type = 'bandpass', attack = 0.002, decay = 0.08, when = this.ac.currentTime, kind = 'white', sweepTo = 0, rate = 1 } = {}) {
    if (!this._ok() || amp < 1e-4) return when;
    const ac = this.ac;
    const s = this._noise(kind);
    s.playbackRate.value = rate;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, when);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, when + decay * 3);
    f.Q.value = q;
    const g = ac.createGain();
    const a = amp * noiseMakeup(kind, type, freq, q, ac.sampleRate);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(a, when + attack);
    g.gain.setTargetAtTime(0, when + attack, decay);
    s.connect(f).connect(g).connect(dest);
    const end = when + attack + decay * 8 + 0.02; // e^-8: inaudible when the source stops
    s.start(when, this.rand() * 2);
    s.stop(end);
    this._track([s, f, g], s);
    return end;
  }

  /** Short tonal ping (sine/triangle) with exponential decay; used for squeals, bells, droplets. */
  ping(dest, amp, { freq = 1000, to = 0, type = 'sine', attack = 0.003, decay = 0.2, when = this.ac.currentTime, detune = 0 } = {}) {
    if (!this._ok() || amp < 1e-4) return when;
    const ac = this.ac;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(to, when + decay * 2.5);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(amp, when + attack);
    g.gain.setTargetAtTime(0, when + attack, decay);
    o.connect(g).connect(dest);
    const end = when + attack + decay * 8 + 0.02; // e^-8: inaudible when the source stops
    o.start(when);
    o.stop(end);
    this._track([o, g], o);
    return end;
  }

  // --- aircraft events ----------------------------------------------------------------------

  /**
   * Touchdown. Paved (runway/taxiway/apron, the default): tyre spin-up squeal + smoke puff + gear
   * thump. Soft ground (grass/dirt/ground) or water: no squeal — the tyres spin up silently in the
   * soil — but a duller, longer thud, a grass/soil swish and a couple of clods rattling the gear.
   * I = touchdownIntensity(); scale for nose/one wheel; weight = aircraft class (C172 0.8, Hornet 1,
   * 737 1.6: more tyres, more mass); surface = the frame's groundType at contact.
   */
  touchdown(dest, I, scale = 1, when = this.ac.currentTime, weight = 1, surface = 'runway') {
    const w = Math.max(0.5, weight);
    const soft = isSoftSurface(surface);
    const c = soft ? 0 : I.chirp * scale;
    if (c > 0.01) {
      const len = 0.06 + 0.07 * c * w; // heavier → longer squeal (more tyres spinning up)
      this.burst(dest, 0.42 * c * w, { freq: 2100 + 500 * this.rand(), q: 2.6, decay: len, when, attack: 0.004 });
      this.burst(dest, 0.2 * c * w, { freq: 3400 + 400 * this.rand(), q: 4, decay: len * 0.6, when: when + 0.006, attack: 0.003 });
      // rubber stick-slip screech: a falling partial
      this.ping(dest, 0.07 * c * w, { freq: 1250 + 300 * this.rand(), to: 700, type: 'triangle', attack: 0.004, decay: len * 0.7, when });
      // smoke puff
      this.burst(dest, 0.18 * c * w, { freq: 650, q: 0.6, type: 'lowpass', attack: 0.01, decay: 0.12 + 0.08 * w, when: when + 0.01, kind: 'pink' });
    }
    if (soft) {
      // the speed part of the chirp intensity says how fast the wheels meet the ground
      const sw = (0.35 + 0.65 * I.chirp) * scale * w;
      const water = surface === 'water';
      this.burst(dest, 0.3 * sw, { freq: water ? 1600 : 950, sweepTo: water ? 700 : 450, q: 0.7, attack: 0.012, decay: water ? 0.2 : 0.12, when, kind: 'pink' });
      for (let i = 0; i < 2; i++) {
        this.thump(dest, 0.18 * I.thump * scale * w, { freq: 70 + 40 * this.rand(), drop: 0.6, decay: 0.04, when: when + 0.04 + 0.08 * this.rand() });
      }
    }
    // soil absorbs the impact: a lower, longer, softer thud than on concrete
    const thud = soft ? 0.8 : 1;
    this.thump(dest, Math.min(1, 0.7 * thud * I.thump * scale * w), { freq: (50 + 10 / w) * (soft ? 0.85 : 1), drop: 0.55, decay: (0.1 + 0.06 * w + 0.08 * I.thump) * (soft ? 1.3 : 1), when });
    this.burst(dest, 0.25 * thud * I.thump * scale * w, { freq: soft ? 140 : 180, type: 'lowpass', q: 0.7, attack: 0.003, decay: soft ? 0.08 : 0.05, when, kind: 'brown' });
    if (I.rattle > 0.02) {
      this.clunk(dest, 0.5 * I.rattle * scale, true, when + 0.02);
      for (let i = 0; i < 4; i++) this.burst(dest, 0.12 * I.rattle * scale, { freq: 1200 + 1800 * this.rand(), q: 9, decay: 0.05, when: when + 0.05 + i * 0.045 * this.rand() });
    }
  }

  /** Mechanical clunk (gear lock, flap stop, speedbrake): thump + short low-passed noise + ring. */
  clunk(dest, amp, heavy = false, when = this.ac.currentTime) {
    this.thump(dest, amp * (heavy ? 0.9 : 0.6), { freq: heavy ? 72 : 110, drop: 0.7, decay: heavy ? 0.08 : 0.05, when });
    this.burst(dest, amp * 0.5, { freq: heavy ? 700 : 1200, type: 'lowpass', q: 0.8, decay: heavy ? 0.03 : 0.02, when });
    this.burst(dest, amp * 0.18, { freq: heavy ? 1450 : 2300, q: 12, decay: 0.06, when: when + 0.003 });
  }

  /**
   * A temporary gain stage for a big event (crash, splash): its parts are written at "unit" level
   * and the stage makes them as loud as an aircraft hitting the ground should be relative to the
   * engines (the limiter + soft clipper on the master catch the peaks). Disconnected afterwards.
   */
  _stage(dest, level, seconds) {
    const g = this.ac.createGain();
    g.gain.value = level;
    g.connect(dest);
    setTimeout(() => g.disconnect(), (seconds + 1) * 1000);
    return g;
  }

  /**
   * Runs a big, rare event (crash, splash) with a larger part budget: the routine cap (`max`) is
   * there to stop bursts of small events from piling up nodes, not to cut a crash's debris tail.
   */
  _important(fn) {
    const cap = this.max;
    this.max = cap + 48;
    try {
      return fn();
    } finally {
      this.max = cap;
    }
  }

  /** Crash on land: boom (pressure wave + falling sub rumble), secondary impacts, metal debris. */
  crash(out, size = 1, when = this.ac.currentTime) {
    return this._important(() => this._crash(out, size, when));
  }

  _crash(out, size, when) {
    const a = clamp(size, 0.3, 1.2);
    const dest = this._stage(out, 5, 6);
    this.burst(dest, 1.0 * a, { freq: 4000, type: 'lowpass', q: 0.5, attack: 0.001, decay: 0.035, when });
    this.burst(dest, 1.6 * a, { freq: 1600, sweepTo: 80, type: 'lowpass', q: 0.9, attack: 0.004, decay: 0.5, when, kind: 'brown' });
    this.thump(dest, 1.0 * a, { freq: 48, drop: 0.45, decay: 0.6, when });
    this.thump(dest, 0.6 * a, { freq: 85, drop: 0.5, decay: 0.25, when: when + 0.01 });
    this.burst(dest, 0.7 * a, { freq: 300, type: 'lowpass', q: 0.6, attack: 0.06, decay: 1.1, when: when + 0.04, kind: 'brown' });
    // tumbling: secondary impacts
    let t = when;
    for (let i = 0; i < 3; i++) {
      t += 0.25 + this.rand() * 0.35;
      const f = Math.exp(-(t - when) / 1.2);
      this.thump(dest, 0.55 * f * a, { freq: 55 + this.rand() * 30, drop: 0.5, decay: 0.2, when: t });
      this.burst(dest, 0.5 * f * a, { freq: 900, sweepTo: 150, type: 'lowpass', q: 0.7, attack: 0.003, decay: 0.15, when: t, kind: 'brown' });
    }
    t = when + 0.08;
    for (let i = 0; i < 18; i++) {
      t += 0.04 + this.rand() * 0.2;
      const fall = Math.exp(-(t - when) / 1.4);
      const f = 500 + this.rand() * 3200;
      this.burst(dest, (0.1 + 0.2 * this.rand()) * fall * a, { freq: f, q: 7 + this.rand() * 10, decay: 0.03 + this.rand() * 0.1, when: t });
      if (this.rand() < 0.4) this.thump(dest, 0.3 * fall * a, { freq: 80 + this.rand() * 60, decay: 0.05, when: t });
    }
    return t;
  }

  /** Ditching/crash into water: impact thump, spray roar sweeping down, then droplets. */
  splash(out, size = 1, when = this.ac.currentTime) {
    return this._important(() => this._splash(out, size, when));
  }

  _splash(out, size, when) {
    const a = clamp(size, 0.3, 1.2);
    const dest = this._stage(out, 2.6, 5);
    this.thump(dest, 0.8 * a, { freq: 48, drop: 0.5, decay: 0.3, when });
    this.burst(dest, 0.75 * a, { freq: 5200, sweepTo: 500, type: 'lowpass', q: 0.4, attack: 0.01, decay: 0.38, when, kind: 'white' });
    this.burst(dest, 0.45 * a, { freq: 900, sweepTo: 250, type: 'bandpass', q: 0.5, attack: 0.03, decay: 0.55, when: when + 0.04, kind: 'pink' });
    let t = when + 0.35;
    for (let i = 0; i < 26; i++) {
      t += 0.03 + this.rand() * 0.09;
      const fall = Math.exp(-(t - when) / 1.1);
      this.ping(dest, (0.03 + 0.05 * this.rand()) * fall * a, { freq: 900 + this.rand() * 2600, to: 1800 + this.rand() * 2600, decay: 0.015 + this.rand() * 0.02, when: t });
    }
    return t;
  }

  /** Afterburner light-off "whoomp". */
  abLight(dest, amp, when = this.ac.currentTime) {
    this.thump(dest, amp * 0.7, { freq: 46, drop: 0.7, decay: 0.16, when });
    this.burst(dest, amp * 0.5, { freq: 420, type: 'lowpass', q: 0.7, attack: 0.02, decay: 0.12, when, kind: 'brown' });
  }

  // --- radio ------------------------------------------------------------------------------------

  /** Mic key-up: a soft band-limited "tk" and a short burst of carrier hiss (no hard edges). */
  squelchOpen(dest, amp = 1, when = this.ac.currentTime) {
    this.burst(dest, 0.1 * amp, { freq: 1300, q: 1.2, attack: 0.003, decay: 0.008, when });
    this.burst(dest, 0.13 * amp, { freq: 2100, q: 0.6, attack: 0.008, decay: 0.03, when: when + 0.004 });
  }

  /** Squelch tail ("kssh") at the end of a transmission. */
  squelchClose(dest, amp = 1, when = this.ac.currentTime) {
    this.burst(dest, 0.26 * amp, { freq: 2400, q: 0.5, attack: 0.008, decay: 0.06, when });
    this.burst(dest, 0.05 * amp, { freq: 900, q: 1.5, attack: 0.003, decay: 0.01, when: when + 0.19 });
  }

  // --- warnings / UI ------------------------------------------------------------------------------

  /** Boeing GPWS "whoop" siren sweep (two of them precede "PULL UP"). */
  whoop(dest, amp = 1, when = this.ac.currentTime) {
    for (let i = 0; i < 2; i++) {
      const t = when + i * 0.42;
      const o = this.ac.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(380, t);
      o.frequency.exponentialRampToValueAtTime(1300, t + 0.32);
      const lp = this.ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16 * amp, t + 0.02);
      g.gain.setValueAtTime(0.16 * amp, t + 0.3);
      g.gain.linearRampToValueAtTime(0, t + 0.34);
      o.connect(lp).connect(g).connect(dest);
      o.start(t);
      o.stop(t + 0.36);
      this._track([o, lp, g], o);
    }
    return when + 0.84;
  }

  /** Bell-like tone: two inharmonic partials (1, 2.76) + soft attack transient. */
  bell(dest, freq, amp, when, decay = 0.6) {
    this.ping(dest, amp, { freq, type: 'sine', attack: 0.004, decay, when });
    this.ping(dest, amp * 0.35, { freq: freq * 2.756, type: 'sine', attack: 0.002, decay: decay * 0.45, when });
    this.ping(dest, amp * 0.12, { freq: freq * 5.4, type: 'sine', attack: 0.001, decay: decay * 0.15, when });
  }

  /** Named UI sounds. Returns false for an unknown name. */
  ui(name, dest, when = this.ac.currentTime) {
    switch (name) {
      case 'ring': // checkpoint ring passed: bright rising two-note chime
        this.bell(dest, 1318.5, 0.2, when, 0.35);
        this.bell(dest, 1975.5, 0.2, when + 0.085, 0.5);
        return true;
      case 'missionComplete': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => this.bell(dest, f, 0.16, when + i * 0.13, i === 3 ? 1.1 : 0.45));
        this.bell(dest, 1318.5, 0.08, when + 0.52, 1.0);
        return true;
      }
      case 'missionFail': {
        this.ping(dest, 0.16, { freq: 392, type: 'triangle', decay: 0.28, when });
        this.ping(dest, 0.16, { freq: 311.1, type: 'triangle', decay: 0.32, when: when + 0.22 });
        this.ping(dest, 0.18, { freq: 233.1, type: 'triangle', decay: 0.7, when: when + 0.44 });
        this.ping(dest, 0.07, { freq: 116.5, type: 'sine', decay: 0.8, when: when + 0.44 });
        return true;
      }
      case 'chime': // cabin "bing"
        this.bell(dest, 987.8, 0.14, when, 0.7);
        return true;
      case 'click':
        this.ping(dest, 0.08, { freq: 2600, type: 'triangle', attack: 0.001, decay: 0.006, when });
        return true;
      case 'select':
        this.ping(dest, 0.07, { freq: 1760, type: 'sine', attack: 0.002, decay: 0.03, when });
        this.ping(dest, 0.05, { freq: 2637, type: 'sine', attack: 0.002, decay: 0.04, when: when + 0.04 });
        return true;
      case 'warning':
        for (let i = 0; i < 3; i++) this.ping(dest, 0.12, { freq: 880, type: 'square', attack: 0.004, decay: 0.05, when: when + i * 0.2 });
        return true;
      case 'whoop':
        this.whoop(dest, 1, when);
        return true;
      default:
        return false;
    }
  }
}
