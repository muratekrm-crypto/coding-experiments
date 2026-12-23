import { clamp, damp } from '../core/geo.js';
import { store } from './store.js';

// All sound is made here from oscillators and noise: a four-cylinder engine,
// the two-bladed propeller, the wind, tyres, stall reed, flap motor and rain.
export class Sound {
  constructor() { this.ctx = null; this.on = false; this.muted = false; this.tickT = 0; this.last = {}; }

  // must be called from a click or key press
  start() {
    if (this.ctx) { this.ctx.resume?.().catch(() => { }); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx; c.resume?.().catch(() => { });
    this.master = c.createGain(); this.master.gain.value = 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.18; this.master.connect(lim); lim.connect(c.destination);
    this.world = c.createGain(); this.world.gain.value = 0; this.world.connect(this.master); this.ui = c.createGain(); this.ui.gain.value = 0.9; this.ui.connect(this.master);
    const n = c.sampleRate * 3, white = this.white = c.createBuffer(1, n, c.sampleRate), pink = this.pink = c.createBuffer(1, n, c.sampleRate), w = white.getChannelData(0), p = pink.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; w[i] = r; b0 = 0.99765 * b0 + r * 0.0990460; b1 = 0.963 * b1 + r * 0.2965164; b2 = 0.57 * b2 + r * 1.0526913; p[i] = (b0 + b1 + b2 + r * 0.1848) * 0.16; }
    for (const d of [w, p]) for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } // seamless loop
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, F = (type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }, N = (buf, to, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * 2); return s; };
    // engine: one crank turn is the base pitch; four cylinders fire twice per turn, slightly unevenly
    const wave = amps => { const re = new Float32Array(amps.length), im = new Float32Array(amps.length); amps.forEach((a, i) => { const ph = i * 2.4; re[i] = a * Math.cos(ph); im[i] = a * Math.sin(ph); }); return c.createPeriodicWave(re, im); };
    this.cabin = F('lowpass', 900, 0.5, this.world); this.body = F('peaking', 140, 0.8, this.cabin); this.body.gain.value = 5; this.eng = G(0, this.body); this.osc = c.createOscillator(); this.osc.setPeriodicWave(wave([0, 0.10, 0.16, 0.12, 1, 0.10, 0.22, 0.09, 0.62, 0.07, 0.14, 0.06, 0.40, 0.05, 0.08, 0.05, 0.27, 0.03, 0.05, 0.03, 0.18, 0, 0.03, 0, 0.12, 0, 0, 0, 0.08, 0, 0, 0, 0.05])); this.osc.frequency.value = 10; this.osc.connect(this.eng); this.osc.start();
    this.osc2 = c.createOscillator(); this.osc2.setPeriodicWave(wave([0, 1, 0.55, 0.42, 0.3, 0.22, 0.15, 0.1, 0.07, 0.05])); this.osc2.frequency.value = 20; this.prop = G(0, this.body); this.osc2.connect(this.prop); this.osc2.start();
    // blade chop: noise opened and closed by the propeller
    this.chopF = F('bandpass', 420, 0.7, this.cabin); this.chop = G(0, this.chopF); this.chopM = G(0, this.chop.gain); this.osc2.connect(this.chopM); N(this.pink, this.chop);
    this.windF = F('bandpass', 500, 0.45, this.world); this.wind = G(0, this.windF); N(this.pink, this.wind, 0.9); this.hissF = F('highpass', 2200, 0.4, this.world); this.hiss = G(0, this.hissF); N(this.white, this.hiss);
    this.rumbleF = F('lowpass', 95, 0.9, this.world); this.rumble = G(0, this.rumbleF); N(this.pink, this.rumble, 0.6);
    this.hornO = c.createOscillator(); this.hornO.setPeriodicWave(wave([0, 1, 0.7, 0.85, 0.5, 0.42, 0.3, 0.2, 0.15])); this.hornO.frequency.value = 780; this.horn = G(0, F('bandpass', 1500, 0.8, this.world)); this.hornO.connect(this.horn); this.hornO.start();
    this.flapO = c.createOscillator(); this.flapO.type = 'sawtooth'; this.flapO.frequency.value = 212; this.flap = G(0, F('bandpass', 640, 1.4, this.world)); this.flapO.connect(this.flap); this.flapO.start();
    this.rainF = F('bandpass', 3400, 0.35, this.world); this.rain = G(0, this.rainF); N(this.white, this.rain, 0.8); this.markO = c.createOscillator(); this.markO.frequency.value = 400; this.mark = G(0, this.ui); this.markO.connect(this.mark); this.markO.start();
    this.on = true; this.fl = 0;
  }
  set(p, v, t = 0.05) { if (Number.isFinite(v)) p.setTargetAtTime(v, this.ctx.currentTime, t); }

  // f: Flight; view: cockpit or outside; dist: metres from camera to aeroplane; doppler: pitch factor
  update(dt, f, { inside, dist = 10, doppler = 1, playing, rain = 0, marker = 0 }) {
    if (!this.on) return; const vol = this.muted ? 0 : store.get('volume'); this.set(this.master.gain, vol * vol, 0.08); this.set(this.world.gain, playing ? 1.75 : 0, playing ? 0.15 : 0.25); if (!playing) { this.set(this.mark.gain, 0); return; }
    const n = f.rpm / 60, x = clamp(f.rpm / 2700, 0, 1.2), load = clamp(f.powerK || 0, 0, 1), lit = f.running && f.rpm > 200 ? 1 : 0, V = f.tas || 0, far = inside ? 1 : clamp(11 / Math.max(dist, 11), 0, 1) ** 0.9; if (f.crashed) { for (const g of [this.eng, this.prop, this.chop, this.chopM, this.wind, this.hiss, this.rumble, this.horn, this.flap]) this.set(g.gain, 0, 0.05); this.set(this.rain.gain, rain * 0.05); return; }
    const jit = 1 + (Math.random() - 0.5) * 0.006; this.set(this.osc.frequency, Math.max(1, n / 2) * doppler * jit, 0.03); this.set(this.osc2.frequency, Math.max(1, n * 2) * doppler, 0.03);
    this.set(this.eng.gain, lit * (0.055 + 0.16 * x * x * (0.55 + 0.45 * load)) * far * (inside ? 1 : 1.15)); this.set(this.prop.gain, (0.02 + 0.17 * x ** 2.4) * (n > 1 ? 1 : 0) * far * (inside ? 0.8 : 1.3)); this.set(this.chop.gain, 0.10 * x * x * far * (inside ? 0.8 : 2.1)); this.set(this.chopM.gain, 0.14 * x * x * far * (inside ? 0.7 : 1.5)); this.set(this.chopF.frequency, 260 + 520 * x);
    this.set(this.cabin.frequency, inside ? 620 + 700 * x : 1500 + 3800 * far * x + 400, 0.1); this.set(this.body.frequency, inside ? 130 : 190);
    const q = clamp(V / 70, 0, 1.6), air = q * q, bf = f.buffet; this.set(this.windF.frequency, 260 + 620 * q + 200 * Math.abs(f.beta || 0) * 6); this.set(this.wind.gain, (inside ? 0.42 : 0.16) * air * (1 + bf * 1.8 * Math.random()) + (inside ? f.flap / 30 * 0.10 * air : 0)); this.set(this.hiss.gain, (inside ? 0.020 : 0.008) * air);
    const roll = f.onGround ? clamp(f.gs / 30, 0, 1) : 0; this.set(this.rumble.gain, roll * (inside ? 1.5 : 0.5) * (0.7 + 0.6 * Math.random()), 0.03); this.set(this.rumbleF.frequency, 60 + 90 * roll);
    this.set(this.horn.gain, f.horn > 0.05 ? (0.03 + 0.09 * f.horn) * (inside ? 1 : 0.25 * far) : 0, 0.03); this.set(this.hornO.frequency, 640 + 260 * f.horn + Math.random() * 14, 0.02); const mv = Math.abs(f.flap - this.fl) > 0.004; this.fl = f.flap; this.set(this.flap.gain, mv ? (inside ? 0.05 : 0.008) : 0, 0.04); this.set(this.rain.gain, rain * (inside ? 0.11 * (1 + q) : 0.035));
    this.set(this.markO.frequency, marker === 2 ? 1300 : 400, 0.01); const t = performance.now() / 1000; this.set(this.mark.gain, marker === 1 ? ((t * 2) % 1 < 0.65 ? 0.05 : 0) : marker === 2 ? ((t * 1.55) % 1 < 0.18 || ((t * 1.55) % 1 > 0.35 && (t * 1.55) % 1 < 0.8) ? 0.05 : 0) : 0, 0.006);
  }
  // one-shot helpers
  burst(buf, type, f0, f1, q, gain, len, delay = 0, out = this.ui) { if (!this.on) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(1e-4, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + 0.05); }
  tone(f, gain, len, delay = 0, type = 'sine') { if (!this.on) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(1e-4, t + len); o.connect(g); g.connect(this.ui); o.start(t); o.stop(t + len + 0.05); }
  play(name, k = 1) {
    if (!this.on) return; const { white: W, pink: P } = this;
    if (name === 'tyre') { this.burst(W, 'bandpass', 1500, 900, 6, 0.35 * k, 0.28, 0, this.world); this.burst(W, 'bandpass', 2300, 1700, 9, 0.16 * k, 0.2, 0.02, this.world); this.burst(P, 'lowpass', 160, 60, 1, 1.3 * k, 0.25, 0, this.world); }
    else if (name === 'crash') { this.burst(P, 'lowpass', 900, 60, 0.6, 2.2, 1.6); this.burst(W, 'bandpass', 2600, 500, 0.8, 0.5, 0.9, 0.03); this.burst(P, 'lowpass', 120, 40, 1, 2, 2.4, 0.05); }
    else if (name === 'splash') { this.burst(W, 'lowpass', 3600, 300, 0.5, 0.8, 1.7); this.burst(P, 'lowpass', 220, 50, 1, 1.8, 0.8); }
    else if (name === 'gate') { this.tone(660, 0.13, 0.22); this.tone(990, 0.12, 0.35, 0.09); }
    else if (name === 'miss') { this.tone(220, 0.16, 0.3, 0, 'triangle'); this.tone(185, 0.14, 0.4, 0.13, 'triangle'); }
    else if (name === 'step') { this.tone(740, 0.09, 0.16); this.tone(880, 0.08, 0.22, 0.07); }
    else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, 0.12, 0.6, i * 0.12, 'triangle'); this.tone(f * 2, 0.03, 0.5, i * 0.12); });
    else if (name === 'click') this.burst(W, 'bandpass', 2600, 2000, 3, 0.10, 0.035);
    else if (name === 'lever') { this.burst(P, 'bandpass', 700, 400, 2, 0.5, 0.06); this.burst(W, 'bandpass', 2100, 1500, 4, 0.07, 0.03, 0.01); }
    else if (name === 'cough') for (let i = 0; i < 5; i++) this.burst(P, 'lowpass', 300, 90, 1, 1.1 - i * 0.15, 0.13, i * 0.17 + Math.random() * 0.05);
  }
}
