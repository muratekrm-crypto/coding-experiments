// Jet engines — one parameterised voice for the 737's CFM56 pair (high-bypass turbofan) and the
// Hornet's F404 pair (low-bypass, afterburning).
//
//   fan blade-pass tone (engine 1 + engine 2 offset by ~0.6 Hz → slow "wow-wow" beating) + 2nd
//       harmonic, with a little random frequency wander                          ─┐ forward-radiated
//   buzzsaw: shaft-order comb (PeriodicWave, irregular blade amplitudes) above ~80 % N1 ─┘ (inlet)
//   core whine: narrow band of noise (+ a faint sine) at the N2 compressor tone
//   roar: pink noise → low-pass opening with thrust → low-mid peak, random "rumble" AM ─┐ rear-radiated
//   hiss: high-passed noise ∝ N1²                                                       │ (exhaust)
//   afterburner: deep brown-noise rumble with random AM + N-wave crackle (shocklets)   ─┘
import { Voice, gain, filter } from '../voice.js';
import { jetLevels, fanBladePassHz, fanShaftHz } from '../curves.js';

export class JetVoice extends Voice {
  /**
   * @param {{all: AudioNode, tone: AudioNode, rear: AudioNode, crack: AudioNode}} buses the engine
   *   stems by radiation pattern (the mixer weights them by listener direction after the delay)
   * @param {object} profile one of JET_PROFILES
   */
  constructor(engine, buses, profile, name) {
    super(engine, buses.all, name);
    this.p = profile;
    this.mix = 1;
    this.t = 0;
    this.L = {}; // reused level object (no per-frame allocation)
    // forward (inlet tones), aft (exhaust) and afterburner-crackle outputs; this.out = all-round
    this.toneOut = this.output(buses.tone);
    this.rearOut = this.output(buses.rear);
    if (profile.afterburner) this.crackOut = this.output(buses.crack);
  }

  build() {
    const ac = this.ac;
    const bank = this.engine.bank;
    const fighter = this.p.afterburner;
    this.fanGain = gain(ac, 0, this.toneOut);
    this.fanHGain = gain(ac, 0.22, this.fanGain);
    this.buzzGain = gain(ac, 0, this.toneOut);
    this.buzzBP = filter(ac, 'bandpass', 900, 0.55, this.buzzGain);
    // core whine and hiss radiate all round with a forward-weighted part: split 60/40 (whine) and
    // 50/50 (hiss) between the all-round and the forward stem
    this.whineGain = gain(ac, 0, gain(ac, 0.6, this.out), gain(ac, 0.4, this.toneOut));
    this.whineSine = gain(ac, 0.3, this.whineGain);
    // white noise through a Q-22 band-pass keeps ~1 % of its power: make up ~14 dB
    this.whineBP = filter(ac, 'bandpass', 5000, 22, gain(ac, 5, this.whineGain));
    this.roarGain = gain(ac, 0, this.rearOut);
    this.roarVca = gain(ac, 1, this.roarGain);
    this.roarPeak = filter(ac, 'peaking', fighter ? 420 : 300, 0.8, this.roarVca, fighter ? 4 : 5);
    this.roarLP = filter(ac, 'lowpass', 800, 0.6, this.roarPeak);
    this.rumbleLfo = gain(ac, 1); // smooth random AM ("rumble") of roar and afterburner
    this.rumbleDepth = gain(ac, 0.2, this.roarVca.gain);
    this.rumbleLfo.connect(this.rumbleDepth);
    this.hissGain = gain(ac, 0, gain(ac, 0.5, this.out), gain(ac, 0.5, this.toneOut));
    this.hissBP = filter(ac, 'bandpass', fighter ? 3800 : 5200, 0.5, this.hissGain);
    if (fighter) {
      this.abGain = gain(ac, 0, this.rearOut);
      this.abVca = gain(ac, 1, this.abGain);
      this.abLP = filter(ac, 'lowpass', 150, 0.8, this.abVca);
      this.abDepth = gain(ac, 0.55, this.abVca.gain);
      this.rumbleLfo.connect(this.abDepth);
      this.crackGain = gain(ac, 0, this.crackOut);
      this.crackHP = filter(ac, 'highpass', 500, 0.7, this.crackGain);
    }
    this.buzzWave = bank.wave('buzzsaw', 72, fighter ? 9 : 5);
    this.buzzWave2 = bank.wave('buzzsaw', 72, fighter ? 10 : 6); // the other engine's blades differ
  }

  start(f) {
    const bank = this.engine.bank;
    const n1 = Math.max(0.02, f.rpm);
    const bpf = fanBladePassHz(n1, this.p);
    this.fan1 = this.osc('sine', bpf, this.fanGain);
    this.fan2 = this.osc('sine', bpf + this.p.beatHz, this.fanGain);
    this.fanH = this.osc('triangle', bpf * 2, this.fanHGain);
    // random wander (Hz) of the fan tones; per-wake node so sleep() drops its param connections
    this.fanJitter = gain(this.ac, bpf * 0.004);
    this.sources.push(this.fanJitter);
    this.fanJitter.connect(this.fan1.frequency);
    this.fanJitter.connect(this.fan2.frequency);
    this.loop(bank.brown(), this.fanJitter, 0.5);
    this.buzz = this.osc(this.buzzWave, fanShaftHz(n1, this.p), this.buzzBP);
    this.buzz2 = this.osc(this.buzzWave2, fanShaftHz(n1, this.p) + this.p.beatHz / this.p.fanBlades, this.buzzBP);
    this.whine = this.osc('sine', this.p.n2ToneHz * (0.55 + 0.45 * n1), this.whineSine);
    this.loop(bank.white(), this.whineBP, 1);
    this.loop(bank.pink(), this.roarLP);
    this.loop(bank.lfo(), this.rumbleLfo, 1.3);
    this.loop(bank.white(), this.hissBP);
    if (this.p.afterburner) {
      this.loop(bank.brown(), this.abLP, 0.7);
      this.crack = this.loop(bank.crackle(), this.crackHP);
    }
  }

  level(f) {
    if (f.crashed) return 0;
    return jetLevels(f.rpm, f.thrust, f.ab, this.p, this.L).running * this.mix;
  }

  apply(f, dt) {
    this.t += dt;
    const p = this.p;
    const n1 = Math.max(0.02, f.rpm);
    const L = jetLevels(n1, f.thrust, f.ab, p, this.L);
    const bpf = fanBladePassHz(n1, p);
    this.set(this.fan1.frequency, bpf, 0.04);
    this.set(this.fan2.frequency, bpf + p.beatHz * (1 + 0.3 * Math.sin(this.t * 0.11)), 0.04);
    this.set(this.fanH.frequency, bpf * 2, 0.04);
    this.set(this.fanJitter.gain, bpf * 0.004, 0.2);
    this.set(this.fanGain.gain, L.fan, 0.06);
    const shaft = fanShaftHz(n1, p);
    this.set(this.buzz.frequency, shaft, 0.04);
    this.set(this.buzz2.frequency, shaft + p.beatHz / p.fanBlades, 0.04);
    this.set(this.buzzBP.frequency, 600 + 700 * n1, 0.1);
    this.set(this.buzzGain.gain, L.buzz, 0.08);
    const n2Hz = p.n2ToneHz * (0.55 + 0.45 * n1);
    this.set(this.whine.frequency, n2Hz, 0.05);
    this.set(this.whineBP.frequency, n2Hz, 0.05);
    this.set(this.whineGain.gain, L.whine, 0.08);
    this.set(this.roarLP.frequency, L.roarCutoff, 0.1);
    this.set(this.rumbleDepth.gain, L.rumbleDepth, 0.2);
    this.set(this.roarGain.gain, L.roar, 0.08);
    this.set(this.hissGain.gain, L.hiss, 0.08);
    if (p.afterburner) {
      this.set(this.abGain.gain, L.abRumble * 1.4, 0.12);
      // crackle: shock cells behind the nozzle (the mixer keeps it mostly outside)
      this.set(this.crackGain.gain, L.abCrackle * 0.5, 0.12);
      // wander the crackle loop's playback rate so its 3.7 s pattern never repeats audibly
      this.set(this.crack.playbackRate, 1 + 0.12 * Math.sin(this.t * 0.37) + 0.06 * Math.sin(this.t * 1.13), 0.3);
    }
    const kill = f.crashed ? 0 : 1;
    // source loudness: a 737 pair at take-off power, a Hornet pair in afterburner (limiter-catching)
    // (directivity and the cockpit/exterior balance are applied after the delay lines by the mixer;
    // on = this is the current aircraft's engine)
    this.setOuts((p.afterburner ? 1.1 : 0.7) * (this.on ?? 1) * kill, f.crashed ? 0.04 : 0.08);
  }
}
