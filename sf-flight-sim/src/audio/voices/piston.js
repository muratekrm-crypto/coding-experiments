// Cessna 172 — Lycoming IO-360 flat-four + fixed-pitch 2-blade propeller.
//
//   firing pulse train (looped cycle buffers, 2 ch: pulses | envelope)  ×  playbackRate = rpm / bufferRpm
//     ch0 → fixed exhaust/cowl resonators → soft-clip (grit grows with power) → tone low-pass ─┐
//     ch1 → gates white noise through a band-pass  = exhaust rasp, synced to every firing ──────┤
//     ch1 → gates high-passed noise                = valve-train/tappet clatter ────────────────┤→ out
//   prop: blade-pass harmonic series (PeriodicWave) → low-pass opening with tip Mach ────────────┤
//   prop chop: pink noise amplitude-modulated at blade-pass ("whup-whup" at idle, buzz at 2700) ─┘
//
// The resonators stay at fixed frequencies while the firing rate follows rpm, like a real
// exhaust stack; two cycle buffers (lumpy idle, smoother power) cross-fade with rpm.
import { Voice, gain, filter, softClipCurve } from '../voice.js';
import { pistonLevels, pistonFiringHz, propBladePassHz, PISTON } from '../curves.js';

export class PistonVoice extends Voice {
  /**
   * @param {{all: AudioNode, tone: AudioNode}} buses engine stems: all-round (engine body, exhaust)
   *   and forward-radiated (propeller) — the mixer weights them by listener direction after the delay
   */
  constructor(engine, buses) {
    super(engine, buses.all, 'piston');
    this.mix = 1;
    this.L = {}; // reused level object (no per-frame allocation)
    this.toneOut = this.output(buses.tone);
  }

  build() {
    const ac = this.ac;
    const bank = this.engine.bank;
    this.idle = bank.pistonIdle();
    this.power = bank.pistonPower();
    this.body = gain(ac, 0, this.out);
    this.toneLP = filter(ac, 'lowpass', 1200, 0.6, this.body);
    this.post = gain(ac, 0.6, this.toneLP);
    this.shaper = ac.createWaveShaper();
    this.shaper.curve = softClipCurve();
    this.shaper.connect(this.post);
    this.drive = gain(ac, 1.2, this.shaper);
    // fixed resonators (exhaust stack / cowling / cabin)
    this.excSum = gain(ac, 1);
    for (const [f, q, g] of [
      [92, 1.6, 1.6],
      [205, 2.2, 1.0],
      [430, 2.6, 0.55],
      [880, 1.8, 0.28],
    ]) {
      const bp = filter(ac, 'bandpass', f, q);
      this.excSum.connect(bp);
      bp.connect(gain(ac, g, this.drive));
    }
    const direct = filter(ac, 'lowpass', 2600, 0.7);
    this.excSum.connect(direct);
    direct.connect(gain(ac, 0.22, this.drive));
    // per-buffer cross-fade gains (exc and env channels)
    this.splitIdle = ac.createChannelSplitter(2);
    this.splitPow = ac.createChannelSplitter(2);
    this.idleExc = gain(ac, 0, this.excSum);
    this.powExc = gain(ac, 0, this.excSum);
    this.envSum = gain(ac, 1);
    this.idleEnv = gain(ac, 0, this.envSum);
    this.powEnv = gain(ac, 0, this.envSum);
    this.splitIdle.connect(this.idleExc, 0);
    this.splitIdle.connect(this.idleEnv, 1);
    this.splitPow.connect(this.powExc, 0);
    this.splitPow.connect(this.powEnv, 1);
    // exhaust rasp: noise × firing envelope
    this.raspVca = gain(ac, 0, this.body);
    this.raspBP = filter(ac, 'bandpass', 1500, 0.8, this.raspVca);
    this.raspDepth = gain(ac, 0, this.raspVca.gain);
    this.envSum.connect(this.raspDepth);
    // valve-train clatter
    this.mechVca = gain(ac, 0, this.body);
    this.mechHP = filter(ac, 'highpass', 3600, 0.7, this.mechVca);
    this.mechDepth = gain(ac, 0, this.mechVca.gain);
    this.envSum.connect(this.mechDepth);
    // propeller (forward-radiated)
    this.propGain = gain(ac, 0, this.toneOut);
    this.propLP = filter(ac, 'lowpass', 600, 0.9, this.propGain);
    this.chopGain = gain(ac, 0, this.toneOut);
    this.chopVca = gain(ac, 0.55, this.chopGain);
    this.chopBP = filter(ac, 'bandpass', 620, 0.7, this.chopVca);
    this.chopDepth = gain(ac, 0.45, this.chopVca.gain);
  }

  start(f) {
    const bank = this.engine.bank;
    const rpm = Math.max(0.05, f.rpm) * PISTON.maxRpm;
    this.srcIdle = this.loop(this.idle.buffer, this.splitIdle, rpm / this.idle.rpm);
    this.srcPow = this.loop(this.power.buffer, this.splitPow, rpm / this.power.rpm);
    this.loop(bank.white(), this.raspBP);
    this.loop(bank.white(), this.mechHP);
    this.loop(bank.pink(), this.chopBP);
    const bp = propBladePassHz(Math.max(0.05, f.rpm));
    this.prop = this.osc(bank.wave('prop', 40), bp, this.propLP);
    this.chopLfo = this.osc('sine', bp, this.chopDepth);
    // slow random rpm wander (±0.3 %: mixture, gusts on the prop) — per-wake nodes, so sleep()
    // drops their connections into this wake's sources
    this.wanderRate = this.ac.createGain();
    this.wanderHz = this.ac.createGain();
    this.sources.push(this.wanderRate, this.wanderHz);
    const lfo = this.loop(bank.lfo(), this.wanderRate, 0.22);
    lfo.connect(this.wanderHz);
    for (const src of [this.srcIdle, this.srcPow]) this.wanderRate.connect(src.playbackRate);
    this.wanderHz.connect(this.prop.frequency);
    this.wanderHz.connect(this.chopLfo.frequency);
  }

  level(f) {
    return f.crashed ? 0 : pistonLevels(f.rpm, f.power, this.L).running * this.mix;
  }

  apply(f, dt) {
    const L = pistonLevels(f.rpm, f.power, this.L);
    const rpm = Math.max(0.05, f.rpm) * PISTON.maxRpm;
    const fast = 0.03;
    this.set(this.srcIdle.playbackRate, rpm / this.idle.rpm, fast);
    this.set(this.srcPow.playbackRate, rpm / this.power.rpm, fast);
    // equal-power cross-fade idle ↔ power cycle buffers
    const x = ((1 - L.idleMix) * Math.PI) / 2;
    const wi = Math.cos(x);
    const wp = Math.sin(x);
    this.set(this.idleExc.gain, wi, 0.1);
    this.set(this.idleEnv.gain, wi, 0.1);
    this.set(this.powExc.gain, wp, 0.1);
    this.set(this.powEnv.gain, wp, 0.1);
    this.set(this.drive.gain, L.drive, 0.1);
    this.set(this.post.gain, 0.75 / Math.tanh(L.drive * 0.8), 0.1);
    this.set(this.toneLP.frequency, L.toneCutoff, 0.08);
    this.set(this.body.gain, L.body, 0.06);
    this.set(this.raspDepth.gain, L.rasp, 0.06);
    this.set(this.mechDepth.gain, L.mech, 0.1);
    const bp = propBladePassHz(Math.max(0.05, f.rpm));
    this.set(this.wanderRate.gain, 0.003 * (rpm / this.power.rpm), 0.2);
    this.set(this.wanderHz.gain, 0.003 * bp, 0.2);
    this.set(this.prop.frequency, bp, fast);
    this.set(this.chopLfo.frequency, bp, fast);
    this.set(this.propLP.frequency, L.propCutoff, 0.08);
    this.set(this.propGain.gain, L.prop, 0.06);
    this.set(this.chopGain.gain, L.chop, 0.06);
    const kill = f.crashed ? 0 : 1;
    // (directivity and the cockpit/exterior balance are applied after the delay lines by the mixer;
    // on = this is the current aircraft's engine)
    this.setOuts(0.5 * (this.on ?? 1) * kill, f.crashed ? 0.04 : 0.08);
  }
}

export { pistonFiringHz };
