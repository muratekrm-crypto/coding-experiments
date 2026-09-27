// Synthesized engine voices — one instance per physical engine. Every node is created once and
// left running; only gain/frequency automation changes per frame (setTargetAtTime = smooth,
// zero-allocation parameter ramps, the standard WebAudio idiom).
import { createNoiseBuffer } from './noise.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Piston (C172): sawtooth firing tone + slight detune roughness + RPM tremolo + prop whoosh. */
export class PistonEngineSound {
  constructor(ctx) {
    this.ctx = ctx;
    this.output = ctx.createGain(); this.output.gain.value = 0;

    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth'; this.osc1.frequency.value = 20;
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'sawtooth'; this.osc2.frequency.value = 20.2;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 500; this.lp.Q.value = 0.6;
    this.tremGain = ctx.createGain(); this.tremGain.gain.value = 0.85;
    this.osc1.connect(this.lp); this.osc2.connect(this.lp);
    this.lp.connect(this.tremGain).connect(this.output);
    this.trem = ctx.createOscillator(); this.trem.type = 'sine'; this.trem.frequency.value = 8;
    this.tremDepth = ctx.createGain(); this.tremDepth.gain.value = 0.16;
    this.trem.connect(this.tremDepth).connect(this.tremGain.gain);

    this.whooshSrc = ctx.createBufferSource(); this.whooshSrc.buffer = createNoiseBuffer(ctx, 2, 'pink'); this.whooshSrc.loop = true;
    this.whooshFilter = ctx.createBiquadFilter(); this.whooshFilter.type = 'bandpass'; this.whooshFilter.Q.value = 0.7; this.whooshFilter.frequency.value = 300;
    this.whooshGain = ctx.createGain(); this.whooshGain.gain.value = 0;
    this.whooshSrc.connect(this.whooshFilter).connect(this.whooshGain).connect(this.output);

    for (const n of [this.osc1, this.osc2, this.trem, this.whooshSrc]) n.start();
  }

  update(eng) {
    const t = this.ctx.currentTime;
    const rpm = eng?.rpm || 0;
    const running = eng?.running !== false && rpm > 5;
    const f0 = clamp((rpm / 60) * 2, 6, 50);
    this.osc1.frequency.setTargetAtTime(f0, t, 0.06);
    this.osc2.frequency.setTargetAtTime(f0 * 1.011, t, 0.06);
    this.lp.frequency.setTargetAtTime(280 + rpm * 1.05, t, 0.1);
    this.trem.frequency.setTargetAtTime(Math.max(2, f0 * 0.5), t, 0.12);
    const level = running ? clamp(0.16 + (rpm / 2700) * 0.5, 0, 0.62) : 0;
    this.output.gain.setTargetAtTime(level, t, 0.15);
    this.whooshFilter.frequency.setTargetAtTime(220 + rpm * 0.55, t, 0.18);
    this.whooshGain.gain.setTargetAtTime(running ? clamp(rpm / 2700, 0, 1) * 0.16 : 0, t, 0.2);
  }

  dispose() { for (const n of [this.osc1, this.osc2, this.trem, this.whooshSrc]) { try { n.stop(); } catch { /* already stopped */ } } }
}

/** Turbofan (A320): spooled broadband roar + fan tone + high-N1 buzz-saw + idle whine. */
export class TurbofanEngineSound {
  constructor(ctx) {
    this.ctx = ctx; this._n1 = 0;
    this.output = ctx.createGain(); this.output.gain.value = 0;

    this.roarSrc = ctx.createBufferSource(); this.roarSrc.buffer = createNoiseBuffer(ctx, 2.4, 'brown'); this.roarSrc.loop = true;
    this.roarFilter = ctx.createBiquadFilter(); this.roarFilter.type = 'bandpass'; this.roarFilter.Q.value = 0.55;
    this.roarGain = ctx.createGain(); this.roarGain.gain.value = 0;
    this.roarSrc.connect(this.roarFilter).connect(this.roarGain).connect(this.output);

    this.fanOsc = ctx.createOscillator(); this.fanOsc.type = 'sawtooth';
    this.fanGain = ctx.createGain(); this.fanGain.gain.value = 0;
    this.fanOsc.connect(this.fanGain).connect(this.output);

    this.buzzOsc = ctx.createOscillator(); this.buzzOsc.type = 'square';
    this.buzzGain = ctx.createGain(); this.buzzGain.gain.value = 0;
    this.buzzOsc.connect(this.buzzGain).connect(this.output);

    this.whineOsc = ctx.createOscillator(); this.whineOsc.type = 'sine';
    this.whineGain = ctx.createGain(); this.whineGain.gain.value = 0;
    this.whineOsc.connect(this.whineGain).connect(this.output);

    for (const n of [this.roarSrc, this.fanOsc, this.buzzOsc, this.whineOsc]) n.start();
  }

  update(eng, dt) {
    const t = this.ctx.currentTime;
    const running = eng?.running !== false;
    const targetN1 = (eng?.n1 ?? 0) / 100;
    const tau = targetN1 > this._n1 ? 3.2 : 1.7; // spool-up slower than spool-down
    this._n1 += (targetN1 - this._n1) * (1 - Math.exp(-dt / tau));
    const n1 = this._n1;
    this.roarFilter.frequency.setTargetAtTime(160 + n1 * 900, t, 0.1);
    this.roarGain.gain.setTargetAtTime(running ? Math.pow(n1, 1.3) * 0.55 : 0, t, 0.15);
    this.fanOsc.frequency.setTargetAtTime(120 + n1 * 420, t, 0.1);
    this.fanGain.gain.setTargetAtTime(running ? Math.pow(n1, 1.6) * 0.22 : 0, t, 0.15);
    const buzz = Math.max(0, (n1 - 0.82) / 0.18);
    this.buzzOsc.frequency.setTargetAtTime(180 + n1 * 260, t, 0.05);
    this.buzzGain.gain.setTargetAtTime(running ? buzz * 0.16 : 0, t, 0.08);
    const whine = Math.max(0, 0.6 - n1) * 0.5 + 0.04;
    this.whineOsc.frequency.setTargetAtTime(2600 + n1 * 900, t, 0.2);
    this.whineGain.gain.setTargetAtTime(running ? whine * 0.045 : 0, t, 0.2);
  }

  dispose() { for (const n of [this.roarSrc, this.fanOsc, this.buzzOsc, this.whineOsc]) { try { n.stop(); } catch { /* already stopped */ } } }
}

/** Afterburning turbofan (F/A-18): aggressive roar + low rumble + afterburner thump. */
export class MilitaryJetSound {
  constructor(ctx) {
    this.ctx = ctx; this._n1 = 0; this._ab = 0;
    this.output = ctx.createGain(); this.output.gain.value = 0;

    this.roarSrc = ctx.createBufferSource(); this.roarSrc.buffer = createNoiseBuffer(ctx, 2.4, 'brown'); this.roarSrc.loop = true;
    this.roarFilter = ctx.createBiquadFilter(); this.roarFilter.type = 'bandpass'; this.roarFilter.Q.value = 0.5;
    this.roarGain = ctx.createGain(); this.roarGain.gain.value = 0;
    this.roarSrc.connect(this.roarFilter).connect(this.roarGain).connect(this.output);

    this.rumbleSrc = ctx.createBufferSource(); this.rumbleSrc.buffer = createNoiseBuffer(ctx, 2.4, 'brown'); this.rumbleSrc.loop = true;
    this.rumbleFilter = ctx.createBiquadFilter(); this.rumbleFilter.type = 'lowpass'; this.rumbleFilter.frequency.value = 150;
    this.rumbleGain = ctx.createGain(); this.rumbleGain.gain.value = 0;
    this.rumbleSrc.connect(this.rumbleFilter).connect(this.rumbleGain).connect(this.output);

    this.abPulse = ctx.createOscillator(); this.abPulse.type = 'sine'; this.abPulse.frequency.value = 11;
    this.abPulseGain = ctx.createGain(); this.abPulseGain.gain.value = 0;
    this.abPulse.connect(this.abPulseGain).connect(this.rumbleGain.gain);

    for (const n of [this.roarSrc, this.rumbleSrc, this.abPulse]) n.start();
  }

  update(eng, dt) {
    const t = this.ctx.currentTime;
    const running = eng?.running !== false;
    const targetN1 = (eng?.n1 ?? (eng?.thrust ? 70 : 0)) / 100;
    this._n1 += (targetN1 - this._n1) * (1 - Math.exp(-dt / 1.3));
    const abOn = !!eng?.afterburner;
    this._ab += ((abOn ? 1 : 0) - this._ab) * (1 - Math.exp(-dt / 0.22));
    const n1 = this._n1;
    this.roarFilter.frequency.setTargetAtTime(220 + n1 * 1500, t, 0.08);
    this.roarGain.gain.setTargetAtTime(running ? Math.pow(n1, 1.2) * 0.6 + this._ab * 0.25 : 0, t, 0.1);
    this.rumbleGain.gain.setTargetAtTime(running ? 0.08 + n1 * 0.25 + this._ab * 0.5 : 0, t, 0.12);
    this.abPulseGain.gain.setTargetAtTime(this._ab * 0.18, t, 0.15);
  }

  dispose() { for (const n of [this.roarSrc, this.rumbleSrc, this.abPulse]) { try { n.stop(); } catch { /* already stopped */ } } }
}

export function createEngineVoice(ctx, category) {
  if (category === 'jet') return new TurbofanEngineSound(ctx);
  if (category === 'fighter') return new MilitaryJetSound(ctx);
  return new PistonEngineSound(ctx);
}
