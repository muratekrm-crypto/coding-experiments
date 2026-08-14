import { clamp, lerp } from './util.js';

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this._lastGear = 1;
    this._shiftCut = 0;
  }

  start() {
    if (this.started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.started = true;

    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(ctx.destination);

    // player engine: two saws + sub + intake noise
    this.eGain = ctx.createGain(); this.eGain.gain.value = 0;
    const eFilter = ctx.createBiquadFilter();
    eFilter.type = 'lowpass'; eFilter.frequency.value = 2600; eFilter.Q.value = 0.8;
    this.eGain.connect(eFilter); eFilter.connect(this.master);
    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth';
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'sawtooth'; this.osc2.detune.value = 9;
    this.sub = ctx.createOscillator(); this.sub.type = 'square';
    const g1 = ctx.createGain(); g1.gain.value = 0.5;
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    const g3 = ctx.createGain(); g3.gain.value = 0.55;
    this.osc1.connect(g1); this.osc2.connect(g2); this.sub.connect(g3);
    g1.connect(this.eGain); g2.connect(this.eGain); g3.connect(this.eGain);
    this.osc1.start(); this.osc2.start(); this.sub.start();

    const noiseBuf = this._noise(2);
    // intake / exhaust rasp
    this.rasp = ctx.createBufferSource(); this.rasp.buffer = noiseBuf; this.rasp.loop = true;
    this.raspBP = ctx.createBiquadFilter(); this.raspBP.type = 'bandpass'; this.raspBP.Q.value = 1.2;
    this.raspGain = ctx.createGain(); this.raspGain.gain.value = 0;
    this.rasp.connect(this.raspBP); this.raspBP.connect(this.raspGain); this.raspGain.connect(this.master);
    this.rasp.start();
    // wind
    this.wind = ctx.createBufferSource(); this.wind.buffer = noiseBuf; this.wind.loop = true;
    const windHP = ctx.createBiquadFilter(); windHP.type = 'highpass'; windHP.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.wind.connect(windHP); windHP.connect(this.windGain); this.windGain.connect(this.master);
    this.wind.start();
    // scrape
    this.scr = ctx.createBufferSource(); this.scr.buffer = noiseBuf; this.scr.loop = true;
    const scrHP = ctx.createBiquadFilter(); scrHP.type = 'highpass'; scrHP.frequency.value = 2400;
    this.scrGain = ctx.createGain(); this.scrGain.gain.value = 0;
    this.scr.connect(scrHP); scrHP.connect(this.scrGain); this.scrGain.connect(this.master);
    this.scr.start();
    // crowd + distant pack hum
    this.crowd = ctx.createBufferSource(); this.crowd.buffer = noiseBuf; this.crowd.loop = true;
    const crLP = ctx.createBiquadFilter(); crLP.type = 'lowpass'; crLP.frequency.value = 420;
    this.crowdGain = ctx.createGain(); this.crowdGain.gain.value = 0.018;
    this.crowd.connect(crLP); crLP.connect(this.crowdGain); this.crowdGain.connect(this.master);
    this.crowd.start();
    this.opp = ctx.createOscillator(); this.opp.type = 'sawtooth';
    const oppLP = ctx.createBiquadFilter(); oppLP.type = 'lowpass'; oppLP.frequency.value = 900;
    this.oppGain = ctx.createGain(); this.oppGain.gain.value = 0;
    this.opp.connect(oppLP); oppLP.connect(this.oppGain); this.opp.start();
  }

  _noise(sec) {
    const n = this.ctx.sampleRate * sec;
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      d[i] = (w * 0.5 + last * 2.2) * 0.5;
    }
    return buf;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  update(car, dt, running, nearestOppDist, nearestOppV) {
    if (!this.started || this.muted) return;
    const t = this.ctx.currentTime;
    // V8: 4 firing events per rev
    const rpm = 1900 + car.rpm * 7300;
    const f = rpm / 60 * 4;
    if (car.gear !== this._lastGear) {
      this._shiftCut = car.gear > this._lastGear ? 0.09 : 0.05;
      this._lastGear = car.gear;
    }
    this._shiftCut = Math.max(0, this._shiftCut - dt);
    const cut = this._shiftCut > 0 ? 0.25 : 1;
    this.osc1.frequency.setTargetAtTime(f, t, 0.02);
    this.osc2.frequency.setTargetAtTime(f * 1.5, t, 0.02);
    this.sub.frequency.setTargetAtTime(f * 0.5, t, 0.02);
    const load = running ? clamp(0.3 + car.rpm * 0.75, 0, 1) : 0;
    const eng = (0.05 + load * 0.16) * cut * (running ? 1 : 0.4);
    this.eGain.gain.setTargetAtTime(eng, t, 0.04);
    this.raspBP.frequency.setTargetAtTime(clamp(f * 2.2, 300, 3600), t, 0.03);
    this.raspGain.gain.setTargetAtTime(load * 0.05 * cut, t, 0.05);
    const sp = clamp(Math.abs(car.v) / 92, 0, 1);
    this.windGain.gain.setTargetAtTime(sp * sp * sp * 0.14, t, 0.08);
    this.scrGain.gain.setTargetAtTime(clamp(car.scrape, 0, 1) * 0.16, t, 0.02);
    if (nearestOppDist < 80) {
      const g = clamp(1 - nearestOppDist / 80, 0, 1);
      this.oppGain.gain.setTargetAtTime(g * g * 0.05, t, 0.1);
      this.opp.frequency.setTargetAtTime(60 + nearestOppV * 3.4, t, 0.1);
      if (!this._oppOn) { this.oppGain.connect(this.master); this._oppOn = true; }
    } else if (this._oppOn) {
      this.oppGain.gain.setTargetAtTime(0, t, 0.2);
    }
  }

  thud(strength = 1) {
    if (!this.started || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(clamp(0.5 * strength, 0.1, 0.7), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.25);
  }

  crowdSwell() {
    if (!this.started || this.muted) return;
    const t = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(t);
    this.crowdGain.gain.setValueAtTime(0.10, t);
    this.crowdGain.gain.setTargetAtTime(0.018, t + 1.6, 1.4);
  }
}
