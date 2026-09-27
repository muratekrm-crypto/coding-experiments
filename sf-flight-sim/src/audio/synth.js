// Fully synthesized aircraft sounds (WebAudio): noise buffers, engine voices, one-shots.
// Every voice exposes `set(params, now)` (smoothed AudioParam targets) and `dispose()`.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Pre-computed looping noise buffers. */
export function createNoiseBuffers(ac) {
  const sr = ac.sampleRate;
  const make = (seconds, fill) => {
    const buf = ac.createBuffer(1, Math.floor(sr * seconds), sr);
    fill(buf.getChannelData(0));
    return buf;
  };
  const white = make(2, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });
  const pink = make(4, (d) => {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  });
  const brown = make(4, (d) => {
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
  });
  // sparse pops for afterburner crackle
  const crackle = make(2, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = 0;
    let i = 0;
    while (i < d.length) {
      i += Math.floor(sr * (0.004 + Math.random() * 0.03));
      const len = Math.floor(sr * (0.001 + Math.random() * 0.004));
      const amp = 0.3 + Math.random() * 0.7;
      for (let k = 0; k < len && i + k < d.length; k++) d[i + k] += amp * (Math.random() * 2 - 1) * (1 - k / len);
    }
  });
  return { white, pink, brown, crackle };
}

function loop(ac, buffer) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.start(0, Math.random() * buffer.duration);
  return src;
}

function filter(ac, type, freq, Q = 0.7) {
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = Q;
  return f;
}

function gain(ac, v = 0) {
  const g = ac.createGain();
  g.gain.value = v;
  return g;
}

function osc(ac, type, freq) {
  const o = ac.createOscillator();
  if (typeof type === 'string') o.type = type;
  else o.setPeriodicWave(type);
  o.frequency.value = freq;
  o.start();
  return o;
}

function softClip(ac, amount = 2.5) {
  const ws = ac.createWaveShaper();
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  ws.curve = curve;
  ws.oversample = '2x';
  return ws;
}

const TC = 0.06; // default smoothing time constant (s)
const setp = (param, v, now, tc = TC) => param.setTargetAtTime(v, now, tc);

/** Keeps track of nodes so a voice can be torn down cleanly. */
class Voice {
  constructor(ac) {
    this.ac = ac;
    this.nodes = [];
  }
  n(node) {
    this.nodes.push(node);
    return node;
  }
  dispose() {
    for (const node of this.nodes) {
      try {
        node.stop?.();
      } catch {
        /* already stopped */
      }
      try {
        node.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.nodes.length = 0;
  }
}

/** Lycoming-style 4-cylinder piston engine + 2-blade propeller. */
export class PistonVoice extends Voice {
  constructor(ac, out, buffers, { maxRpm = 2700, cylinders = 4, blades = 2 } = {}) {
    super(ac);
    this.maxRpm = maxRpm;
    this.cyl = cylinders;
    this.blades = blades;
    // harmonic-rich firing pulse
    const N = 24;
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    for (let k = 1; k < N; k++) {
      im[k] = (k % 2 ? 1 : 0.7) / Math.pow(k, 0.85);
      re[k] = k % 3 === 0 ? 0.25 / k : 0;
    }
    const wave = ac.createPeriodicWave(re, im);
    this.out = this.n(gain(ac, 0));
    this.lp = this.n(filter(ac, 'lowpass', 900, 0.9));
    const shaper = this.n(softClip(ac, 2.2));
    const mix = this.n(gain(ac, 1));
    this.fire = this.n(osc(ac, wave, 40));
    const fireG = this.n(gain(ac, 0.5));
    this.half = this.n(osc(ac, 'sawtooth', 20)); // cam/"lope" half-order
    const halfG = this.n(gain(ac, 0.18));
    // pulsed exhaust noise: brown noise amplitude-modulated at the firing frequency
    const exNoise = this.n(loop(ac, buffers.brown));
    const exBp = this.n(filter(ac, 'bandpass', 320, 0.8));
    this.am = this.n(gain(ac, 0.5));
    this.amLfo = this.n(osc(ac, 'square', 40));
    const amDepth = this.n(gain(ac, 0.45));
    this.amLfo.connect(amDepth).connect(this.am.gain);
    const exG = this.n(gain(ac, 0.9));
    exNoise.connect(exBp).connect(this.am).connect(exG).connect(mix);
    this.fire.connect(fireG).connect(mix);
    this.half.connect(halfG).connect(mix);
    mix.connect(shaper).connect(this.lp).connect(this.out);
    // propeller: blade-pass tone + broadband swish
    this.prop = this.n(osc(ac, 'triangle', 90));
    this.propToneG = this.n(gain(ac, 0));
    this.prop.connect(this.propToneG).connect(this.out);
    const pn = this.n(loop(ac, buffers.pink));
    this.propBp = this.n(filter(ac, 'bandpass', 500, 0.6));
    this.propNoiseG = this.n(gain(ac, 0));
    pn.connect(this.propBp).connect(this.propNoiseG).connect(this.out);
    this.out.connect(out);
  }
  set({ rpm, throttle, doppler = 1, level = 1 }, now) {
    const r = clamp(rpm, 0, 1.1);
    const rpmAbs = r * this.maxRpm;
    const fireHz = Math.max(8, ((rpmAbs / 60) * this.cyl) / 2) * doppler;
    const running = r > 0.08 ? 1 : 0;
    setp(this.fire.frequency, fireHz, now);
    setp(this.amLfo.frequency, fireHz, now);
    setp(this.half.frequency, fireHz / 2, now);
    setp(this.lp.frequency, 380 + 2300 * throttle + 900 * r, now, 0.1);
    setp(this.out.gain, running * level * (0.22 + 0.42 * throttle) * (0.6 + 0.4 * r), now, 0.08);
    const bladeHz = (rpmAbs / 60) * this.blades * doppler;
    setp(this.prop.frequency, Math.max(10, bladeHz), now);
    setp(this.propToneG.gain, running * 0.1 * r * r, now);
    setp(this.propBp.frequency, 250 + bladeHz * 6, now);
    setp(this.propNoiseG.gain, running * (0.1 + 0.3 * throttle) * r * r, now);
  }
}

/** Twin turbofan (airliner) or low-bypass turbofan with afterburner (fighter). */
export class JetVoice extends Voice {
  constructor(ac, out, buffers, { fighter = false } = {}) {
    super(ac);
    this.fighter = fighter;
    this.out = this.n(gain(ac, 0));
    // fan whine: two slightly detuned engines
    this.w1 = this.n(osc(ac, 'sine', 1000));
    this.w2 = this.n(osc(ac, 'triangle', 1006));
    this.w3 = this.n(osc(ac, 'sine', 2000));
    this.whineG = this.n(gain(ac, 0));
    const w2g = this.n(gain(ac, 0.5));
    const w3g = this.n(gain(ac, 0.25));
    this.w1.connect(this.whineG);
    this.w2.connect(w2g).connect(this.whineG);
    this.w3.connect(w3g).connect(this.whineG);
    this.whineG.connect(this.out);
    // fan "buzz-saw" (shaft-order tones), only noticeable at high N1
    this.buzz = this.n(osc(ac, 'sawtooth', 80));
    this.buzzBp = this.n(filter(ac, 'bandpass', 700, 1.8));
    this.buzzG = this.n(gain(ac, 0));
    this.buzz.connect(this.buzzBp).connect(this.buzzG).connect(this.out);
    // roar
    const pn = this.n(loop(ac, buffers.pink));
    this.roarLp = this.n(filter(ac, 'lowpass', 800, 0.5));
    this.roarG = this.n(gain(ac, 0));
    pn.connect(this.roarLp).connect(this.roarG).connect(this.out);
    // low rumble
    const bn = this.n(loop(ac, buffers.brown));
    this.rumbleLp = this.n(filter(ac, 'lowpass', 160, 0.7));
    this.rumbleG = this.n(gain(ac, 0));
    bn.connect(this.rumbleLp).connect(this.rumbleG).connect(this.out);
    if (fighter) {
      // afterburner: deep roar + crackle + sub thump
      const ab = this.n(loop(ac, buffers.brown));
      this.abLp = this.n(filter(ac, 'lowpass', 420, 0.6));
      this.abG = this.n(gain(ac, 0));
      ab.connect(this.abLp).connect(this.abG).connect(this.out);
      const cr = this.n(loop(ac, buffers.crackle));
      const crBp = this.n(filter(ac, 'bandpass', 1400, 0.5));
      this.crG = this.n(gain(ac, 0));
      cr.connect(crBp).connect(this.crG).connect(this.out);
      this.sub = this.n(osc(ac, 'sine', 38));
      this.subG = this.n(gain(ac, 0));
      this.sub.connect(this.subG).connect(this.out);
    }
    this.out.connect(out);
  }
  set({ rpm, throttle, thrustFrac = null, ab = 0, doppler = 1, level = 1, cockpit = false }, now) {
    const n1 = clamp(rpm, 0, 1.1);
    const power = thrustFrac == null ? throttle : clamp(thrustFrac, 0, 1);
    const running = n1 > 0.05 ? 1 : 0;
    const f = this.fighter;
    const whineHz = ((f ? 1500 : 850) + (f ? 3000 : 2700) * n1) * doppler;
    setp(this.w1.frequency, whineHz, now, 0.15);
    setp(this.w2.frequency, whineHz * 1.007, now, 0.15);
    setp(this.w3.frequency, whineHz * 2.01, now, 0.15);
    // interior: the whine dominates less, roar is muffled by the caller's cabin filter
    setp(this.whineG.gain, running * (f ? 0.035 : 0.06) * (0.3 + n1) * (cockpit ? 0.5 : 1), now, 0.15);
    setp(this.buzz.frequency, n1 * 86 * doppler, now, 0.15);
    setp(this.buzzG.gain, running * Math.max(0, n1 - 0.72) * (f ? 0.05 : 0.22), now, 0.2);
    setp(this.roarLp.frequency, 300 + 3200 * Math.pow(n1, 1.5) * doppler, now, 0.15);
    setp(this.roarG.gain, running * (0.05 + (f ? 0.6 : 0.45) * n1 * n1 + 0.2 * power), now, 0.15);
    setp(this.rumbleG.gain, running * ((f ? 0.4 : 0.25) * n1 * n1 + (f ? 0.2 : 0.12) * power), now, 0.15);
    setp(this.out.gain, level, now, 0.1);
    if (f) {
      const a = clamp(ab, 0, 1);
      setp(this.abLp.frequency, 260 + 500 * a, now, 0.2);
      setp(this.abG.gain, a * 1.1, now, a > 0 ? 0.12 : 0.3);
      setp(this.crG.gain, a * 0.35, now, 0.15);
      setp(this.subG.gain, a * 0.3, now, 0.2);
    }
  }
}

/** Airflow noise rising with airspeed (+ random gusts). */
export class WindVoice extends Voice {
  constructor(ac, out, buffers) {
    super(ac);
    const pn = this.n(loop(ac, buffers.pink));
    this.bp = this.n(filter(ac, 'bandpass', 400, 0.55));
    this.hp = this.n(filter(ac, 'highpass', 120, 0.7));
    this.g = this.n(gain(ac, 0));
    pn.connect(this.hp).connect(this.bp).connect(this.g).connect(out);
    this.gust = 0;
  }
  set({ airspeed, sideslip = 0, dt = 0.016 }, now) {
    this.gust += (Math.random() - 0.5) * dt * 3;
    this.gust *= 1 - dt * 0.8;
    const v = Math.max(0, airspeed);
    const lvl = clamp((v / 75) ** 2, 0, 1.4) * (1 + clamp(this.gust, -0.25, 0.25)) + clamp(Math.abs(sideslip) / 15, 0, 0.3) * (v / 80);
    setp(this.bp.frequency, 260 + v * 9, now, 0.2);
    setp(this.g.gain, lvl * 0.2, now, 0.15);
  }
}

/** Tyre/runway rumble while rolling on the ground. */
export class RollVoice extends Voice {
  constructor(ac, out, buffers) {
    super(ac);
    const bn = this.n(loop(ac, buffers.brown));
    this.lp = this.n(filter(ac, 'lowpass', 180, 0.8));
    this.g = this.n(gain(ac, 0));
    bn.connect(this.lp).connect(this.g).connect(out);
  }
  set({ onGround, groundSpeed, paved = true }, now) {
    const v = onGround ? clamp(groundSpeed / 45, 0, 1) : 0;
    setp(this.lp.frequency, 110 + 260 * v + (paved ? 0 : 150), now, 0.1);
    setp(this.g.gain, v * (paved ? 0.45 : 0.7) * (0.85 + Math.random() * 0.3), now, 0.05);
  }
}

/** Metal/fuselage scraping on the ground (belly, wingtip, tail). */
export class ScrapeVoice extends Voice {
  constructor(ac, out, buffers) {
    super(ac);
    const n = this.n(loop(ac, buffers.white));
    this.bp1 = this.n(filter(ac, 'bandpass', 1300, 6));
    const bp2 = this.n(filter(ac, 'bandpass', 3100, 9));
    const low = this.n(loop(ac, buffers.brown));
    const lowLp = this.n(filter(ac, 'lowpass', 300, 0.8));
    this.g = this.n(gain(ac, 0));
    const mix2 = this.n(gain(ac, 0.6));
    n.connect(this.bp1).connect(this.g);
    n.connect(bp2).connect(mix2).connect(this.g);
    low.connect(lowLp).connect(this.g);
    this.g.connect(out);
  }
  set({ on, speed = 0 }, now) {
    const v = on ? clamp(speed / 40, 0.15, 1) : 0;
    setp(this.bp1.frequency, 900 + 900 * v + Math.random() * 300, now, 0.03);
    setp(this.g.gain, v * (0.35 + Math.random() * 0.25), now, on ? 0.03 : 0.12);
  }
}

/** Stall warning: reed horn (light aircraft) or stick shaker (jets). */
export class StallVoice extends Voice {
  constructor(ac, out, buffers, { kind = 'horn' } = {}) {
    super(ac);
    this.g = this.n(gain(ac, 0));
    if (kind === 'horn') {
      const a = this.n(osc(ac, 'sawtooth', 1040));
      const b = this.n(osc(ac, 'square', 1560));
      const bg = this.n(gain(ac, 0.3));
      const bp = this.n(filter(ac, 'bandpass', 1250, 2.5));
      const vib = this.n(osc(ac, 'sine', 7));
      const vibG = this.n(gain(ac, 14));
      vib.connect(vibG);
      vibG.connect(a.frequency);
      vibG.connect(b.frequency);
      a.connect(bp);
      b.connect(bg).connect(bp);
      bp.connect(this.g);
    } else {
      // stick shaker: low rattling motor, amplitude-modulated
      const m = this.n(osc(ac, 'square', 30));
      const lp = this.n(filter(ac, 'lowpass', 260, 1));
      const n = this.n(loop(ac, buffers.white));
      const nbp = this.n(filter(ac, 'bandpass', 180, 1.2));
      const am = this.n(gain(ac, 0.5));
      const lfo = this.n(osc(ac, 'square', 15));
      const depth = this.n(gain(ac, 0.5));
      lfo.connect(depth).connect(am.gain);
      m.connect(lp).connect(am);
      n.connect(nbp).connect(am);
      am.connect(this.g);
    }
    this.g.connect(out);
    this.level = kind === 'horn' ? 0.12 : 0.4;
  }
  set({ on }, now) {
    setp(this.g.gain, on ? this.level : 0, now, 0.03);
  }
}

/** Overspeed clacker (jets). */
export class ClackerVoice extends Voice {
  constructor(ac, out) {
    super(ac);
    const o = this.n(osc(ac, 'square', 9));
    const hp = this.n(filter(ac, 'highpass', 2200, 0.7));
    this.g = this.n(gain(ac, 0));
    o.connect(hp).connect(this.g).connect(out);
  }
  set({ on }, now) {
    setp(this.g.gain, on ? 0.5 : 0, now, 0.02);
  }
}

/** Electric/hydraulic motor whine (gear & flaps). */
export class MotorVoice extends Voice {
  constructor(ac, out, buffers, { hz = 180, type = 'sawtooth', cutoff = 900, level = 0.05 } = {}) {
    super(ac);
    this.o = this.n(osc(ac, type, hz));
    this.hz = hz;
    const lp = this.n(filter(ac, 'lowpass', cutoff, 1.2));
    const n = this.n(loop(ac, buffers.pink));
    const nlp = this.n(filter(ac, 'bandpass', cutoff * 0.8, 0.9));
    const ng = this.n(gain(ac, 0.5));
    this.g = this.n(gain(ac, 0));
    this.o.connect(lp).connect(this.g);
    n.connect(nlp).connect(ng).connect(this.g);
    this.g.connect(out);
    this.level = level;
  }
  set({ on }, now) {
    setp(this.g.gain, on ? this.level : 0, now, on ? 0.08 : 0.15);
    setp(this.o.frequency, this.hz * (on ? 1 : 0.7), now, 0.4);
  }
}

// ---------------------------------------------------------------------------------- one-shots

/** Tyre chirp (two mains ~30 ms apart). intensity 0..1 */
export function playChirp(ac, out, buffers, intensity = 0.5) {
  const now = ac.currentTime;
  for (let k = 0; k < 2; k++) {
    const t0 = now + k * (0.02 + Math.random() * 0.03);
    const src = ac.createBufferSource();
    src.buffer = buffers.white;
    const bp = filter(ac, 'bandpass', 2600, 5);
    const g = gain(ac, 0);
    src.connect(bp).connect(g).connect(out);
    bp.frequency.setValueAtTime(2700 + Math.random() * 300, t0);
    bp.frequency.exponentialRampToValueAtTime(1100, t0 + 0.22);
    const peak = 0.25 + 0.7 * intensity;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak * (k ? 0.8 : 1), t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18 + 0.25 * intensity);
    src.start(t0, Math.random());
    src.stop(t0 + 0.6);
    src.onended = () => g.disconnect();
  }
}

/** Low thump (hard touchdown, gear clunk). */
export function playThump(ac, out, { freq = 70, level = 0.5, decay = 0.25 } = {}) {
  const t0 = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'sine';
  const g = gain(ac, 0);
  o.connect(g).connect(out);
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(freq * 0.55, t0 + decay);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(level, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + decay);
  o.start(t0);
  o.stop(t0 + decay + 0.05);
  o.onended = () => g.disconnect();
}

/** Mechanical clunk (gear locking). */
export function playClunk(ac, out, buffers, level = 0.35) {
  const t0 = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = buffers.brown;
  const lp = filter(ac, 'lowpass', 500, 1.5);
  const g = gain(ac, 0);
  src.connect(lp).connect(g).connect(out);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(level, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
  src.start(t0, Math.random() * 2);
  src.stop(t0 + 0.25);
  src.onended = () => g.disconnect();
  playThump(ac, out, { freq: 110, level: level * 0.8, decay: 0.12 });
}

/** Crash: explosion boom + rumble tail. */
export function playBoom(ac, out, buffers) {
  const t0 = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = buffers.brown;
  const lp = filter(ac, 'lowpass', 2400, 0.7);
  const shaper = softClip(ac, 3);
  const g = gain(ac, 0);
  src.connect(lp).connect(shaper).connect(g).connect(out);
  lp.frequency.setValueAtTime(2600, t0);
  lp.frequency.exponentialRampToValueAtTime(120, t0 + 2.2);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(1.3, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 3.5);
  src.start(t0);
  src.stop(t0 + 3.6);
  src.onended = () => g.disconnect();
  const w = ac.createBufferSource();
  w.buffer = buffers.white;
  const wg = gain(ac, 0);
  const wlp = filter(ac, 'lowpass', 5000, 0.5);
  w.connect(wlp).connect(wg).connect(out);
  wg.gain.setValueAtTime(0.9, t0);
  wg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
  w.start(t0);
  w.stop(t0 + 0.7);
  w.onended = () => wg.disconnect();
  playThump(ac, out, { freq: 58, level: 1.2, decay: 1.4 });
}
