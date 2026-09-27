// Mix buses and master chain.
//
//   extIn  ─ air-absorption LP ─ distance gain ─ stereo pan ─┐   (aircraft heard from outside)
//   intIn  ─ cockpit LP ─ cockpit gain ──────────────────────┤   (aircraft heard from the seat)
//   warnIn ─ warning gain ───────────────────────────────────┤   (horn / shaker / clacker)
//   worldIn ─ world LP (muffled in the cockpit) ─ gain ──────┤   (AI traffic, outdoor ambience)
//   radioIn ─ radio gain ────────────────────────────────────┤   (squelch / static, "headset")
//                                                            └─ sum ─ limiter ─ volume ─ mute ─┐
//   uiIn ─ ui volume (master volume, but no view effects and no pause mute) ──────────────────┴─ clip ─ out
//
// View changes only move gains (smoothly) — filters are not swept abruptly — so switching
// between cockpit and outside views cross-fades cleanly. The exterior, cockpit, warning and world
// paths are Gates: a path that stays silent disconnects, and every voice component that only
// feeds it (e.g. the cockpit-only rumble while you watch from the tower) stops being processed.
import { Param, Gate } from './nodes.js';

/** WaveShaper curve over inputs ±2 (fed at half level): linear to 0.7, soft knee to 0.98. */
export function safetyClipCurve(n = 4097) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 2;
    const a = Math.abs(x);
    const y = a <= 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28);
    c[i] = Math.sign(x) * y;
  }
  return c;
}

export class Mixer {
  /** @param {BaseAudioContext} ac @param {AudioNode} [destination] */
  constructor(ac, destination = ac.destination) {
    this.ac = ac;
    const g = (v = 1) => {
      const n = ac.createGain();
      n.gain.value = v;
      return n;
    };
    const lp = (f, q = 0.5) => {
      const n = ac.createBiquadFilter();
      n.type = 'lowpass';
      n.frequency.value = f;
      n.Q.value = q;
      return n;
    };
    this.sum = g(1);

    this.extIn = g(1);
    this.extAir = lp(20000, 0.5);
    this.extGain = g(0);
    this.extPan = ac.createStereoPanner();
    this.extIn.connect(this.extAir).connect(this.extGain);
    this.extPan.connect(this.sum);

    this.intIn = g(1);
    this.intLp = lp(2500, 0.6);
    this.intGain = g(0);
    this.intIn.connect(this.intLp).connect(this.intGain);

    this.warnIn = g(1);
    this.warnGain = g(1);
    this.warnIn.connect(this.warnGain);

    this.worldIn = g(1);
    this.worldLp = lp(20000, 0.5);
    this.worldGain = g(1);
    this.worldIn.connect(this.worldLp).connect(this.worldGain);

    this.radioIn = g(1);
    this.radioGain = g(1);
    this.radioIn.connect(this.radioGain).connect(this.sum);

    // Safety limiter: catches overlapping peaks (crash + engine + fly-by). Note the spec'd
    // compressor applies a fixed make-up gain (~+3 dB with these settings).
    this.limiter = ac.createDynamicsCompressor();
    this.limiter.threshold.value = -6;
    this.limiter.knee.value = 4;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.25;
    this.volume = g(0.7);
    this.mute = g(0);
    // Last line of defence against digital clipping (the compressor's attack lets the odd
    // transient through): transparent below 0.7, soft knee up to ±0.98.
    this.clipPre = g(0.5);
    this.clip = ac.createWaveShaper();
    this.clip.curve = safetyClipCurve();
    this.sum.connect(this.limiter).connect(this.volume).connect(this.mute).connect(this.clipPre).connect(this.clip).connect(destination);
    // UI / mission sounds: same volume curve, but heard in every view and while paused.
    this.uiIn = g(1);
    this.uiVolume = g(0.49);
    this.uiIn.connect(this.uiVolume).connect(this.clipPre);

    this.P = {
      extAir: new Param(this.extAir.frequency, { tau: 0.1, rel: 0.01 }),
      extGain: new Gate(this.extGain, [this.extPan], { tau: 0.06, idle: 1 }),
      pan: new Param(this.extPan.pan, { tau: 0.06, eps: 0.005 }),
      intLp: new Param(this.intLp.frequency, { tau: 0.3 }),
      intGain: new Gate(this.intGain, [this.sum], { tau: 0.08, idle: 1 }),
      warnGain: new Gate(this.warnGain, [this.sum], { tau: 0.1, idle: 1 }),
      worldLp: new Param(this.worldLp.frequency, { tau: 0.15, rel: 0.01 }),
      worldGain: new Gate(this.worldGain, [this.sum], { tau: 0.15, idle: 1 }),
      radioGain: new Param(this.radioGain.gain, { tau: 0.1 }),
      volume: new Param(this.volume.gain, { tau: 0.05 }),
      uiVolume: new Param(this.uiVolume.gain, { tau: 0.05 }),
      mute: new Param(this.mute.gain, { tau: 0.05 }),
    };
  }

  /** Applies view mix parameters (see mapping.mixParams). */
  setView(m, t, snap = false) {
    const P = this.P;
    P.extAir.set(m.airHz, t, snap);
    P.extGain.set(m.extGain, t, snap);
    P.pan.set(m.pan, t, snap);
    P.intLp.set(m.cockpitHz, t, snap);
    P.intGain.set(m.intGain, t, snap);
    P.warnGain.set(m.warnGain, t, snap);
    P.worldLp.set(m.worldHz, t, snap);
    P.worldGain.set(m.worldGain, t, snap);
    P.radioGain.set(m.radioGain ?? 1, t, snap);
  }

  /**
   * Master volume (0..1 user setting, perceptual curve) and mute (pause / hidden tab).
   * Mute fades out in ~0.15 s and back in over ~0.35 s.
   */
  setMaster(volume, muted, t, snap = false) {
    const v = Math.max(0, Math.min(1, volume));
    this.P.volume.set(v * v, t, snap);
    this.P.uiVolume.set(v * v, t, snap);
    this.P.mute.set(muted ? 0 : 1, t, snap, muted ? 0.04 : 0.1);
  }
}
