// Low-bypass afterburning turbofan pair (F/A-18: two F404s).
//
//   whine      two slightly detuned compressor tones (1–4 kHz with N1), forward radiated
//   roar       broadband jet noise, low-passed with thrust (aft radiated)
//   tear       mid-band "tearing" noise that grows fast with thrust
//   hiss       high turbine hiss
//   rumble     low-frequency rumble
//   afterburner: deep rumble + crackle (sparse impulse texture) + extra mid roar
import { VoiceBase, Param } from '../nodes.js';

export function createFighterVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;

  const w1 = v.osc({ wave: W.fan });
  const w2 = v.osc({ wave: W.fan });
  const whineMix = v.gain(0.5);
  w1.connect(whineMix);
  w2.connect(whineMix);
  const whine = v.gain(0);
  whineMix.connect(whine);

  const pink = v.noise(B.pink, { offset: 0.33 });
  const roarLp = v.filter('lowpass', 1500, 0.5);
  const roarPk = v.filter('peaking', 380, 0.7, 3);
  const roar = v.gain(0);
  pink.connect(roarLp).connect(roarPk).connect(roar);

  const white = v.noise(B.white, { offset: 0.47 });
  const tearBp = v.filter('bandpass', 2300, 0.5);
  const tearAm = v.gain(0.65);
  const tearMod = v.noise(B.wander, { rate: 6, offset: 0.12 });
  const tearDepth = v.gain(0.35);
  tearMod.connect(tearDepth).connect(tearAm.gain);
  white.connect(tearBp).connect(tearAm);
  const tear = v.gain(0);
  tearAm.connect(tear);

  const hissHp = v.filter('highpass', 5000, 0.6);
  const hiss = v.gain(0);
  white.connect(hissHp).connect(hiss);

  const brown = v.noise(B.brown, { offset: 0.72 });
  const rumLp = v.filter('lowpass', 110, 0.8);
  const rumble = v.gain(0);
  brown.connect(rumLp).connect(rumble);

  // afterburner
  const abLp = v.filter('lowpass', 200, 0.9);
  const abRumble = v.gain(0);
  brown.connect(abLp).connect(abRumble);
  const crackle = v.noise(B.crackle, { rate: 1, offset: 0.3 });
  const crBp = v.filter('bandpass', 900, 0.7);
  const abCrackle = v.gain(0);
  crackle.connect(crBp).connect(abCrackle);
  const abBp = v.filter('bandpass', 420, 0.6);
  const abRoar = v.gain(0);
  pink.connect(abBp).connect(abRoar);

  for (const n of [whine, roar, tear, hiss, rumble, abRumble, abCrackle, abRoar]) n.connect(v.extOut);
  const route = (node, g) => node.connect(v.gain(g)).connect(v.intOut);
  route(whine, 0.3);
  route(roar, 0.4);
  route(tear, 0.15);
  route(rumble, 1.1);
  route(abRumble, 1.0);
  route(abRoar, 0.45);
  route(abCrackle, 0.2);

  const P = {
    w1: new Param(w1.frequency, { tau: 0.05, rel: 0.001 }),
    w2: new Param(w2.frequency, { tau: 0.05, rel: 0.001 }),
    whine: new Param(whine.gain),
    roarHz: new Param(roarLp.frequency, { tau: 0.08 }),
    roar: new Param(roar.gain),
    tear: new Param(tear.gain),
    hiss: new Param(hiss.gain),
    rumble: new Param(rumble.gain),
    abRumble: new Param(abRumble.gain, { tau: 0.08 }),
    abCrackle: new Param(abCrackle.gain, { tau: 0.08 }),
    abRoar: new Param(abRoar.gain, { tau: 0.08 }),
    crackleRate: new Param(crackle.playbackRate, { tau: 0.2 }),
  };

  /** Applies fighter parameters (see mapping.fighterParams). */
  v.update = (p, t, snap = false) => {
    const d = p.doppler ?? 1;
    P.w1.set(p.whineHz * d, t, snap);
    P.w2.set(p.whineHz * (1 + p.detune) * d, t, snap);
    P.whine.set(p.whineGain, t, snap);
    P.roarHz.set(p.roarHz * d, t, snap);
    P.roar.set(p.roarGain, t, snap);
    P.tear.set(p.tearGain, t, snap);
    P.hiss.set(p.hissGain, t, snap);
    P.rumble.set(p.rumbleGain, t, snap);
    P.abRumble.set(p.abRumbleGain, t, snap);
    P.abCrackle.set(p.abCrackleGain, t, snap);
    P.abRoar.set(p.abRoarGain, t, snap);
    P.crackleRate.set(p.crackleRate * d, t, snap);
  };
  return v;
}
