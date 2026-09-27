// Cockpit warnings: pneumatic reed stall horn (light aircraft), stick shaker (jets), overspeed
// clacker. Gated with short attack / release time constants (no clicks) — and asleep (no DSP)
// while silent. Single output (extOut), routed to the mixer's warning bus.
import { VoiceBase } from '../nodes.js';
import { getModulators } from '../buffers.js';

export function createWarningsVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const mods = getModulators(ac);

  // --- stall horn -----------------------------------------------------------------------------
  const horn = v.osc({ wave: W.reed, frequency: 1250 });
  const vib = v.gain(14);
  mods.fast.connect(vib).connect(horn.frequency);
  const hornBp = v.filter('bandpass', 1500, 0.8);
  const hornG = v.gated([v.extOut], { tau: 0.02 });
  horn.connect(hornBp).connect(hornG.node);
  const white = v.noise(B.white, { offset: 0.77 });
  const breathBp = v.filter('bandpass', 1600, 2);
  const breath = v.gain(0.15);
  white.connect(breathBp).connect(breath).connect(hornG.node);

  // --- stick shaker ---------------------------------------------------------------------------
  const shk = v.osc({ wave: W.shaker, frequency: 22 });
  const shkLp = v.filter('lowpass', 1600, 0.7);
  const shakerG = v.gated([v.extOut], { tau: 0.02 });
  shk.connect(shkLp).connect(shakerG.node);
  const pink = v.noise(B.pink, { offset: 0.29 });
  const rattleBp = v.filter('bandpass', 700, 0.8);
  const rattleAm = v.gain(0.5);
  const rattleDepth = v.gain(0.5);
  shk.connect(rattleDepth).connect(rattleAm.gain);
  pink.connect(rattleBp).connect(rattleAm).connect(shakerG.node);

  // --- overspeed clacker ----------------------------------------------------------------------
  const clk = v.osc({ wave: W.clacker, frequency: 8.5 });
  const clkHi = v.filter('bandpass', 2600, 3.5);
  const clkLo = v.filter('bandpass', 1200, 2);
  const clackerG = v.gated([v.extOut], { tau: 0.02 });
  clk.connect(clkHi).connect(clackerG.node);
  clk.connect(clkLo).connect(clackerG.node);

  const gate = (g, on, level, t, snap) => g.gate.set(on ? level : 0, t, snap, on ? 0.012 : 0.05);

  /** p: { horn 0|1, shaker 0|1, clacker 0|1 } */
  v.update = (p, t, snap = false) => {
    gate(hornG, p.horn > 0, 0.32 * p.horn, t, snap);
    gate(shakerG, p.shaker > 0, 0.55 * p.shaker, t, snap);
    gate(clackerG, p.clacker > 0, 1.4 * p.clacker, t, snap);
  };
  return v;
}
