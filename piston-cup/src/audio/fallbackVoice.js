// Fallback engine voice built only from standard WebAudio nodes (no AudioWorklet): used when the worklet cannot be loaded.
// Much simpler than the worklet voice: a harmonic-rich pulse oscillator at the firing frequency (rpm/15 for a V8) + half-order
// "burble" oscillator + band-passed intake noise -> soft clipper -> exhaust formants -> low-pass -> distance gain -> pan -> delay (Doppler).
// Same interface as WorkletVoice (apply / connect / reset / bumpShift).
const noiseCache = new WeakMap();

function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (b) return b;
  const n = Math.floor(ctx.sampleRate * 2);
  b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 12345, b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    const w = (s / 2147483648);
    b0 = 0.997 * b0 + w * 0.05; b1 = 0.96 * b1 + w * 0.25; b2 = 0.7 * b2 + w * 0.6;
    d[i] = (b0 + b1 + b2 + w * 0.3) * 0.5;
  }
  noiseCache.set(ctx, b);
  return b;
}

const waveCache = new WeakMap();
function pulseWave(ctx) {
  let w = waveCache.get(ctx);
  if (w) return w;
  const N = 48, re = new Float32Array(N), im = new Float32Array(N);
  for (let k = 1; k < N; k++) im[k] = Math.pow(k, -0.8) * (1 + 0.5 * Math.cos(k * 0.9));   // firing pulse: broad harmonic series
  w = ctx.createPeriodicWave(re, im);
  waveCache.set(ctx, w);
  return w;
}

export class OscVoice {
  constructor(ctx) {
    this.ctx = ctx; this.kind = 'osc'; this.state = 0; this.car = null; this.relT = 0; this.out = null;
    const mk = (type, f) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; return n; };
    this.o1 = ctx.createOscillator(); this.o1.setPeriodicWave(pulseWave(ctx)); this.o1.frequency.value = 66;
    this.o2 = ctx.createOscillator(); this.o2.type = 'sawtooth'; this.o2.frequency.value = 33;
    this.g1 = ctx.createGain(); this.g1.gain.value = 0.5; this.g2 = ctx.createGain(); this.g2.gain.value = 0.12;
    this.noise = ctx.createBufferSource(); this.noise.buffer = noiseBuffer(ctx); this.noise.loop = true;
    this.nbp = mk('bandpass', 400); this.nbp.Q.value = 1.2; this.ng = ctx.createGain(); this.ng.gain.value = 0;
    this.sum = ctx.createGain();
    this.drive = ctx.createGain(); this.drive.gain.value = 1.5;
    this.shaper = ctx.createWaveShaper();
    const N = 512, c = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1; c[i] = Math.tanh(x * 1.6) / 1.1; }
    this.shaper.curve = c;
    this.f1 = mk('peaking', 150); this.f1.Q.value = 3; this.f1.gain.value = 6;
    this.f2 = mk('peaking', 520); this.f2.Q.value = 2.5; this.f2.gain.value = 5;
    this.f3 = mk('peaking', 1800); this.f3.Q.value = 1.5; this.f3.gain.value = 3;
    this.tone = mk('lowpass', 6000);
    this.tyre = ctx.createGain(); this.tyre.gain.value = 0;
    this.tbp = mk('bandpass', 1200); this.tbp.Q.value = 14;
    this.vg = ctx.createGain(); this.vg.gain.value = 0;
    this.air = mk('lowpass', 18000);
    this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.delay = ctx.createDelay(1.4); this.delay.delayTime.value = 0;
    this.o1.connect(this.g1); this.o2.connect(this.g2); this.g1.connect(this.sum); this.g2.connect(this.sum);
    this.noise.connect(this.nbp); this.nbp.connect(this.ng); this.ng.connect(this.sum);
    this.sum.connect(this.drive); this.drive.connect(this.shaper); this.shaper.connect(this.f1); this.f1.connect(this.f2); this.f2.connect(this.f3);
    this.f3.connect(this.tone); this.tone.connect(this.vg);
    this.noise.connect(this.tbp); this.tbp.connect(this.tyre); this.tyre.connect(this.vg);
    this.vg.connect(this.air);
    let tail = this.air;
    if (this.pan) { tail.connect(this.pan); tail = this.pan; }
    tail.connect(this.delay); this.delay.connect(this.outGain = ctx.createGain());
    this.o1.start(); this.o2.start(); this.noise.start(0, Math.random());
    this.detune = 1; this.lastActive = 0;
  }
  connect(dest) { if (this.out === dest) return; try { this.outGain.disconnect(); } catch (e) { /* */ } this.outGain.connect(dest); this.out = dest; }
  reset(c) {
    const s = (c.seed >>> 3) % 1000 / 1000;
    this.detune = 0.95 + 0.1 * s;
    this.f1.frequency.value = 140 * this.detune; this.f2.frequency.value = 500 * this.detune;
    this.vg.gain.cancelScheduledValues(this.ctx.currentTime); this.vg.gain.value = 0;
  }
  bumpReset() { /* handled in reset */ }
  bumpShift() { const t = this.ctx.currentTime; this.g1.gain.cancelScheduledValues(t); this.g1.gain.setValueAtTime(0.15, t); this.g1.gain.linearRampToValueAtTime(0.5, t + 0.09); }
  apply(P) {
    const t = this.ctx.currentTime, tc = 0.02;
    if (P.rpm !== undefined) {
      const f = Math.max(5, P.rpm / 15), load = P.load, rn = Math.min(1.2, Math.max(0, (P.rpm - 1000) / 8000));
      this.o1.frequency.setTargetAtTime(f, t, tc); this.o2.frequency.setTargetAtTime(f / 2, t, tc);
      this.drive.gain.setTargetAtTime(0.9 + 1.6 * load, t, 0.05);
      this.tone.frequency.setTargetAtTime(Math.min(P.lp, 2600 + 6000 * load), t, 0.05);
      this.nbp.frequency.setTargetAtTime(260 + 700 * rn, t, 0.05);
      this.ng.gain.setTargetAtTime(0.25 * P.throttle * (0.3 + 0.7 * rn), t, 0.05);
      const lvl = (0.25 + 0.75 * rn) * (0.3 + 0.7 * load);
      this.vg.gain.setTargetAtTime(P.active ? P.gain * lvl * 1.6 : 0, t, P.active ? 0.08 : 0.15);
      this.air.frequency.setTargetAtTime(P.lp, t, 0.05);
      if (this.pan) this.pan.pan.setTargetAtTime(P.pan, t, 0.04);
      this.delay.delayTime.setTargetAtTime(Math.min(1.3, P.delay), t, 0.03);
      const sq = Math.pow(P.skid, 1.4) * (1 - P.dirt);
      this.tbp.frequency.setTargetAtTime(700 + 5 * P.speed, t, 0.05);
      this.tyre.gain.setTargetAtTime(sq * 0.7 + P.dirt * Math.min(1, P.speed / 40) * 0.05, t, 0.05);
    }
  }
  dispose() { try { this.o1.stop(); this.o2.stop(); this.noise.stop(); this.outGain.disconnect(); } catch (e) { /* */ } }
}
