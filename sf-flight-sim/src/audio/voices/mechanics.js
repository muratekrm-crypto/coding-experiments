// Gear / flap actuation: hydraulic pump whine + fluid hiss (jets: gear and flaps), electric flap
// motor (light aircraft). Motors "spin up": pitch follows activity with a short lag. Both are
// gated (asleep unless something is moving).
import { VoiceBase, Param } from '../nodes.js';
import { getModulators } from '../buffers.js';

export function createMechanicsVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const mods = getModulators(ac);

  // hydraulic pump + actuators
  const pump = v.osc({ type: 'sawtooth', frequency: 250 });
  const vib = v.gain(5);
  mods.fast.connect(vib).connect(pump.frequency);
  const pumpBp = v.filter('bandpass', 950, 1.2);
  const pumpLevel = v.gain(0.5);
  pump.connect(pumpBp).connect(pumpLevel);
  const white = v.noise(B.white, { offset: 0.31 });
  const hissBp = v.filter('bandpass', 4200, 0.9);
  const hissLevel = v.gain(0.4);
  const hydraulic = v.gated([v.trim(0.9, v.intOut), v.trim(0.25, v.extOut)], { tau: 0.08 });
  pumpLevel.connect(hydraulic.node);
  white.connect(hissBp).connect(hissLevel).connect(hydraulic.node);

  // electric flap motor
  const motor = v.osc({ type: 'sawtooth', frequency: 120 });
  const motor2 = v.osc({ type: 'square', frequency: 240 });
  const m2Level = v.gain(0.3);
  motor2.connect(m2Level);
  const motBp = v.filter('bandpass', 760, 1.6);
  motor.connect(motBp);
  m2Level.connect(motBp);
  const motAm = v.gain(0.8);
  const motDepth = v.gain(0.2);
  mods.fast.connect(motDepth).connect(motAm.gain);
  const electric = v.gated([v.intOut, v.trim(0.2, v.extOut)]);
  motBp.connect(motAm).connect(electric.node);

  const P = {
    pumpHz: new Param(pump.frequency, { tau: 0.18 }),
    motorHz: new Param(motor.frequency, { tau: 0.12 }),
    motor2Hz: new Param(motor2.frequency, { tau: 0.12 }),
  };

  /** p: { hydraulicLevel 0..1, electricLevel 0..1 } */
  v.update = (p, t, snap = false) => {
    const h = p.hydraulicLevel;
    const e = p.electricLevel;
    hydraulic.gate.set(0.5 * h, t, snap);
    P.pumpHz.set(250 + 140 * Math.min(1, h * 1.5), t, snap);
    electric.gate.set(0.45 * e, t, snap);
    const mf = 120 + 70 * Math.min(1, e * 1.5);
    P.motorHz.set(mf, t, snap);
    P.motor2Hz.set(mf * 2.006, t, snap);
  };
  return v;
}
