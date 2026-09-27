// High-bypass turbofan pair (Boeing 737-800, CFM56-7B: 24 fan blades, N1 100 % ≈ 5175 rpm).
//
//   fan       blade-pass tone (24 × N1 shaft rate: ~2 kHz at take-off, ~450 Hz at idle) from two
//             engines slightly out of sync → the slow "wow-wow" beating of a twin
//   buzzsaw   irregular engine-order tones at multiples of the shaft rate that appear once the
//             fan tips go supersonic (N1 > ~80 %); asleep below that
//   whine     thin high-pressure-compressor whistle (N2)
//   roar      broadband jet mixing noise, brighter and much louder with thrust (radiates aft)
//   hiss/rumble  turbine hiss and low-frequency rumble
// Forward-radiated parts (fan, buzzsaw, whine) and aft-radiated roar are balanced by the
// listener's position (directivity), which makes fly-bys "whine in, roar out".
import { VoiceBase, Param } from '../nodes.js';

export function createTurbofanVoice(ac, bank, profile = {}) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const blades = profile.fanBlades ?? 24;
  // Flight deck: the engines are far aft and outboard — a low roar, a faint whine.
  const both = (g) => [v.extOut, v.trim(g, v.intOut)];

  const shaft = v.constant(0); // N1 shaft rate (Hz)
  const mul1 = v.gain(blades);
  const mul2 = v.gain(blades); // second engine, slightly detuned
  shaft.connect(mul1);
  shaft.connect(mul2);
  const fan1 = v.osc({ wave: W.fan });
  const fan2 = v.osc({ wave: W.fan });
  mul1.connect(fan1.frequency);
  mul2.connect(fan2.frequency);
  const fanMix = v.gain(0.5);
  fan1.connect(fanMix);
  fan2.connect(fanMix);
  const fan = v.gated(both(0.12));
  fanMix.connect(fan.node);

  const buzz = v.osc({ wave: W.buzzsaw });
  shaft.connect(buzz.frequency);
  const buzzBp = v.filter('bandpass', 1100, 0.5);
  const buzzsaw = v.gated(both(0.15));
  buzz.connect(buzzBp).connect(buzzsaw.node);

  const oWhine = v.osc({ type: 'sine' });
  const whine = v.gated(both(0.1));
  oWhine.connect(whine.node);

  const pink = v.noise(B.pink, { offset: 0.21 });
  const roarLp = v.filter('lowpass', 1200, 0.5);
  const roarPk = v.filter('peaking', 250, 0.8, 4);
  const roar = v.gated(both(0.45));
  pink.connect(roarLp).connect(roarPk).connect(roar.node);

  const white = v.noise(B.white, { offset: 0.66 });
  const hissHp = v.filter('highpass', 3000, 0.6);
  const hiss = v.gated([v.extOut]);
  white.connect(hissHp).connect(hiss.node);

  const brown = v.noise(B.brown, { offset: 0.4 });
  const rumLp = v.filter('lowpass', 130, 0.8);
  const rumble = v.gated(both(1.0));
  brown.connect(rumLp).connect(rumble.node);

  const P = {
    shaft: new Param(shaft.offset, { tau: 0.05, rel: 0.0008 }),
    mul2: new Param(mul2.gain, { tau: 0.5, rel: 0.00005 }),
    whineHz: new Param(oWhine.frequency, { tau: 0.05, rel: 0.001 }),
    roarHz: new Param(roarLp.frequency, { tau: 0.08, rel: 0.01 }),
  };

  /** Applies turbofan parameters (see mapping.turbofanParams). */
  v.update = (p, t, snap = false) => {
    const d = p.doppler ?? 1;
    P.shaft.set(p.shaftHz * d, t, snap);
    P.mul2.set(blades * (1 + p.detune), t, snap);
    P.whineHz.set(p.whineHz * d, t, snap);
    P.roarHz.set(p.roarHz * d, t, snap);
    fan.gate.set(p.fanGain, t, snap);
    buzzsaw.gate.set(p.buzzGain, t, snap);
    whine.gate.set(p.whineGain, t, snap);
    roar.gate.set(p.roarGain, t, snap);
    hiss.gate.set(p.hissGain, t, snap);
    rumble.gate.set(p.rumbleGain, t, snap);
  };
  return v;
}
