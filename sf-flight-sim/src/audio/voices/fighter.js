// Low-bypass afterburning turbofan pair (F/A-18: two F404s).
//
//   whine      two slightly detuned compressor tones (1–4 kHz with N1), forward radiated
//   roar       broadband jet noise, low-passed with thrust (aft radiated)
//   tear       mid-band "tearing" noise that grows fast with thrust
//   hiss       high turbine hiss
//   rumble     low-frequency rumble
//   afterburner: deep rumble + crackle (sparse impulse texture) + extra mid roar — asleep while
//              the burners are off
import { VoiceBase, Param } from '../nodes.js';
import { getModulators } from '../buffers.js';

export function createFighterVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const mods = getModulators(ac);
  const both = (g) => [v.extOut, v.trim(g, v.intOut)];

  const w1 = v.osc({ wave: W.fan });
  const w2 = v.osc({ wave: W.fan });
  const whineMix = v.gain(0.5);
  w1.connect(whineMix);
  w2.connect(whineMix);
  const whine = v.gated(both(0.3));
  whineMix.connect(whine.node);

  const pink = v.noise(B.pink, { offset: 0.33 });
  const roarLp = v.filter('lowpass', 1500, 0.5);
  const roarPk = v.filter('peaking', 380, 0.7, 3);
  const roar = v.gated(both(0.4));
  pink.connect(roarLp).connect(roarPk).connect(roar.node);

  const white = v.noise(B.white, { offset: 0.47 });
  const tearBp = v.filter('bandpass', 2300, 0.5);
  const tearAm = v.gain(0.65);
  const tearDepth = v.gain(0.35);
  mods.fast.connect(tearDepth).connect(tearAm.gain);
  const tear = v.gated(both(0.15));
  white.connect(tearBp).connect(tearAm).connect(tear.node);

  const hissHp = v.filter('highpass', 5000, 0.6);
  const hiss = v.gated([v.extOut]);
  white.connect(hissHp).connect(hiss.node);

  const brown = v.noise(B.brown, { offset: 0.72 });
  const rumLp = v.filter('lowpass', 110, 0.8);
  const rumble = v.gated(both(1.1));
  brown.connect(rumLp).connect(rumble.node);

  // afterburner
  const abLp = v.filter('lowpass', 200, 0.9);
  const abRumble = v.gated(both(1.0), { tau: 0.08 });
  brown.connect(abLp).connect(abRumble.node);
  const crackle = v.noise(B.crackle, { rate: 1, offset: 0.3 });
  const crBp = v.filter('bandpass', 900, 0.7);
  const abCrackle = v.gated(both(0.2), { tau: 0.08 });
  crackle.connect(crBp).connect(abCrackle.node);
  const abBp = v.filter('bandpass', 420, 0.6);
  const abRoar = v.gated(both(0.45), { tau: 0.08 });
  pink.connect(abBp).connect(abRoar.node);

  const P = {
    w1: new Param(w1.frequency, { tau: 0.05, rel: 0.001 }),
    w2: new Param(w2.frequency, { tau: 0.05, rel: 0.001 }),
    roarHz: new Param(roarLp.frequency, { tau: 0.08, rel: 0.01 }),
    crackleRate: new Param(crackle.playbackRate, { tau: 0.2, rel: 0.01 }),
  };

  /** Applies fighter parameters (see mapping.fighterParams). */
  v.update = (p, t, snap = false) => {
    const d = p.doppler ?? 1;
    P.w1.set(p.whineHz * d, t, snap);
    P.w2.set(p.whineHz * (1 + p.detune) * d, t, snap);
    P.roarHz.set(p.roarHz * d, t, snap);
    P.crackleRate.set(p.crackleRate * d, t, snap);
    whine.gate.set(p.whineGain, t, snap);
    roar.gate.set(p.roarGain, t, snap);
    tear.gate.set(p.tearGain, t, snap);
    hiss.gate.set(p.hissGain, t, snap);
    rumble.gate.set(p.rumbleGain, t, snap);
    abRumble.gate.set(p.abRumbleGain, t, snap);
    abCrackle.gate.set(p.abCrackleGain, t, snap);
    abRoar.gate.set(p.abRoarGain, t, snap);
  };
  return v;
}
