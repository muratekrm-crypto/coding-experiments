// Cockpit warnings: pneumatic reed stall horn (light aircraft), stick shaker (jets), overspeed
// clacker. Gated with short attack / release time constants (no clicks). Single output (extOut),
// routed to the mixer's warning bus.
import { VoiceBase, Param } from '../nodes.js';

export function createWarningsVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;

  // --- stall horn -----------------------------------------------------------------------------
  const horn = v.osc({ wave: W.reed, frequency: 1250 });
  const vibSrc = v.noise(B.wander, { rate: 3, offset: 0.17 });
  const vib = v.gain(14);
  vibSrc.connect(vib).connect(horn.frequency);
  const hornBp = v.filter('bandpass', 1500, 0.8);
  const hornLevel = v.gain(0);
  horn.connect(hornBp).connect(hornLevel);
  const white = v.noise(B.white, { offset: 0.77 });
  const breathBp = v.filter('bandpass', 1600, 2);
  const breath = v.gain(0.15);
  white.connect(breathBp).connect(breath).connect(hornLevel);

  // --- stick shaker ---------------------------------------------------------------------------
  const shk = v.osc({ wave: W.shaker, frequency: 22 });
  const shkLp = v.filter('lowpass', 1600, 0.7);
  const shaker = v.gain(0);
  shk.connect(shkLp).connect(shaker);
  const pink = v.noise(B.pink, { offset: 0.29 });
  const rattleBp = v.filter('bandpass', 700, 0.8);
  const rattleAm = v.gain(0.5);
  const rattleDepth = v.gain(0.5);
  shk.connect(rattleDepth).connect(rattleAm.gain);
  pink.connect(rattleBp).connect(rattleAm).connect(shaker);

  // --- overspeed clacker ----------------------------------------------------------------------
  const clk = v.osc({ wave: W.clacker, frequency: 8.5 });
  const clkHi = v.filter('bandpass', 2600, 3.5);
  const clkLo = v.filter('bandpass', 1200, 2);
  const clacker = v.gain(0);
  clk.connect(clkHi).connect(clacker);
  clk.connect(clkLo).connect(clacker);

  hornLevel.connect(v.extOut);
  shaker.connect(v.extOut);
  clacker.connect(v.extOut);

  const P = {
    horn: new Param(hornLevel.gain, { tau: 0.02 }),
    shaker: new Param(shaker.gain, { tau: 0.02 }),
    clacker: new Param(clacker.gain, { tau: 0.02 }),
  };
  const gate = (param, on, level, t, snap) => param.set(on ? level : 0, t, snap, on ? 0.012 : 0.05);

  /** p: { horn 0|1, shaker 0|1, clacker 0|1 } */
  v.update = (p, t, snap = false) => {
    gate(P.horn, p.horn > 0, 0.32 * p.horn, t, snap);
    gate(P.shaker, p.shaker > 0, 0.55 * p.shaker, t, snap);
    gate(P.clacker, p.clacker > 0, 1.4 * p.clacker, t, snap);
  };
  return v;
}
