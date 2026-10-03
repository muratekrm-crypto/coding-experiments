// One-shot sounds built from short-lived nodes (garbage-collected after they end): touchdown chirp
// and thump, clunks, crash boom + debris, splash, radio squelch, GPWS whoop and the UI chimes.
// Each function schedules everything at `when` (defaults to now) and returns the end time.
import { clamp } from './curves.js';

/** Tracks live one-shots so a burst of events can never pile up hundreds of nodes. */
export class OneShots {
  constructor(engine) {
    this.engine = engine;
    this.ac = engine.ac;
    this.active = 0;
    this.max = 28;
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
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(amp, when + attack);
    g.gain.setTargetAtTime(0, when + attack, decay);
    s.connect(f).connect(g).connect(dest);
    const end = when + attack + decay * 6 + 0.02;
    s.start(when, Math.random() * 2);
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
    const end = when + attack + decay * 6 + 0.02;
    o.start(when);
    o.stop(end);
    this._track([o, g], o);
    return end;
  }

  // --- aircraft events ----------------------------------------------------------------------

  /** Tyre spin-up chirp + gear thump. I = touchdownIntensity(); scale for nose/one wheel. */
  touchdown(dest, I, scale = 1, when = this.ac.currentTime) {
    const c = I.chirp * scale;
    if (c > 0.01) {
      this.burst(dest, 0.32 * c, { freq: 2300 + 500 * Math.random(), q: 2.2, decay: 0.05 + 0.06 * c, when });
      this.ping(dest, 0.1 * c, { freq: 1500 + 250 * Math.random(), to: 1050, type: 'triangle', decay: 0.04 + 0.05 * c, when });
      this.burst(dest, 0.1 * c, { freq: 700, q: 0.7, decay: 0.12 + 0.1 * c, when: when + 0.01, kind: 'pink' });
    }
    this.thump(dest, 0.55 * I.thump * scale, { freq: 58, drop: 0.55, decay: 0.09 + 0.08 * I.thump, when });
    if (I.rattle > 0.02) {
      this.clunk(dest, 0.5 * I.rattle * scale, true, when + 0.02);
      for (let i = 0; i < 4; i++) this.burst(dest, 0.12 * I.rattle * scale, { freq: 1200 + 1800 * Math.random(), q: 9, decay: 0.05, when: when + 0.05 + i * 0.045 * Math.random() });
    }
  }

  /** Mechanical clunk (gear lock, flap stop, speedbrake): thump + short low-passed noise + ring. */
  clunk(dest, amp, heavy = false, when = this.ac.currentTime) {
    this.thump(dest, amp * (heavy ? 0.9 : 0.6), { freq: heavy ? 72 : 110, drop: 0.7, decay: heavy ? 0.08 : 0.05, when });
    this.burst(dest, amp * 0.5, { freq: heavy ? 700 : 1200, type: 'lowpass', q: 0.8, decay: heavy ? 0.03 : 0.02, when });
    this.burst(dest, amp * 0.18, { freq: heavy ? 1450 : 2300, q: 12, decay: 0.06, when: when + 0.003 });
  }

  /** Crash on land: boom (pressure wave + falling sub rumble) and a shower of metal debris. */
  crash(dest, size = 1, when = this.ac.currentTime) {
    const a = clamp(size, 0.3, 1.2);
    this.burst(dest, 0.9 * a, { freq: 3500, type: 'lowpass', q: 0.5, attack: 0.001, decay: 0.03, when });
    this.burst(dest, 1.1 * a, { freq: 1400, sweepTo: 90, type: 'lowpass', q: 0.9, attack: 0.004, decay: 0.45, when, kind: 'brown' });
    this.thump(dest, 0.95 * a, { freq: 52, drop: 0.45, decay: 0.55, when });
    this.burst(dest, 0.35 * a, { freq: 260, type: 'lowpass', q: 0.6, attack: 0.08, decay: 0.9, when: when + 0.05, kind: 'brown' });
    let t = when + 0.08;
    for (let i = 0; i < 16; i++) {
      t += 0.04 + Math.random() * 0.22;
      const fall = Math.exp(-(t - when) / 1.4);
      const f = 500 + Math.random() * 3200;
      this.burst(dest, (0.08 + 0.18 * Math.random()) * fall * a, { freq: f, q: 7 + Math.random() * 10, decay: 0.03 + Math.random() * 0.1, when: t });
      if (Math.random() < 0.4) this.thump(dest, 0.25 * fall * a, { freq: 80 + Math.random() * 60, decay: 0.05, when: t });
    }
    return t;
  }

  /** Ditching/crash into water: impact thump, spray roar sweeping down, then droplets. */
  splash(dest, size = 1, when = this.ac.currentTime) {
    const a = clamp(size, 0.3, 1.2);
    this.thump(dest, 0.8 * a, { freq: 48, drop: 0.5, decay: 0.3, when });
    this.burst(dest, 0.75 * a, { freq: 5200, sweepTo: 500, type: 'lowpass', q: 0.4, attack: 0.01, decay: 0.38, when, kind: 'white' });
    this.burst(dest, 0.45 * a, { freq: 900, sweepTo: 250, type: 'bandpass', q: 0.5, attack: 0.03, decay: 0.55, when: when + 0.04, kind: 'pink' });
    let t = when + 0.35;
    for (let i = 0; i < 26; i++) {
      t += 0.03 + Math.random() * 0.09;
      const fall = Math.exp(-(t - when) / 1.1);
      this.ping(dest, (0.03 + 0.05 * Math.random()) * fall * a, { freq: 900 + Math.random() * 2600, to: 1800 + Math.random() * 2600, decay: 0.015 + Math.random() * 0.02, when: t });
    }
    return t;
  }

  /** Afterburner light-off "whoomp". */
  abLight(dest, amp, when = this.ac.currentTime) {
    this.thump(dest, amp * 0.7, { freq: 46, drop: 0.7, decay: 0.16, when });
    this.burst(dest, amp * 0.5, { freq: 420, type: 'lowpass', q: 0.7, attack: 0.02, decay: 0.12, when, kind: 'brown' });
  }

  // --- radio ------------------------------------------------------------------------------------

  /** Mic key click + short squelch hiss at the start of a transmission. */
  squelchOpen(dest, amp = 1, when = this.ac.currentTime) {
    this.ping(dest, 0.12 * amp, { freq: 1900, type: 'square', attack: 0.001, decay: 0.004, when });
    this.burst(dest, 0.18 * amp, { freq: 2100, q: 0.6, attack: 0.004, decay: 0.035, when: when + 0.005 });
  }

  /** Squelch tail ("kshhh") at the end of a transmission. */
  squelchClose(dest, amp = 1, when = this.ac.currentTime) {
    this.burst(dest, 0.32 * amp, { freq: 2400, q: 0.5, attack: 0.006, decay: 0.07, when });
    this.ping(dest, 0.07 * amp, { freq: 1200, type: 'square', attack: 0.001, decay: 0.005, when: when + 0.2 });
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
