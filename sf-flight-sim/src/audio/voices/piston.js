// Piston engine + fixed-pitch propeller (Cessna 172S: Lycoming IO-360, 4 cylinders, 2-blade prop).
//
// One control signal — the engine-cycle frequency (rpm / 120, one 4-stroke cycle = 2 revolutions)
// plus a little random cycle-to-cycle jitter — drives every pitched component, so the exhaust
// pulses, the combustion rasp gating, the propeller blade-pass and the cockpit rumble stay
// phase-locked like the real thing:
//   exhaust   two PeriodicWaves holding one full cycle of 4 uneven blow-down pulses (idle / power
//             shapes, cross-faded by load) → soft saturation → fixed stack/cowling resonances → LP
//   rasp      band-passed noise amplitude-gated by the firing pulses ("brapp")
//   prop      buzzy blade-pass harmonic series + pink noise "thrum" modulated by it
//   rumble    sines at firing and crank rate (structure-borne; only reaches the cockpit bus)
// Every component sits behind a Gate, so a stopped engine costs no DSP.
import { VoiceBase, Param } from '../nodes.js';
import { softClipCurve } from '../waves.js';
import { getModulators } from '../buffers.js';

/**
 * @param {BaseAudioContext} ac
 * @param {{buffers: object, waves: object}} bank shared buffers / PeriodicWaves
 * @param {{cylinders?: number, propBlades?: number}} [profile]
 */
export function createPistonVoice(ac, bank, profile = {}) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const mods = getModulators(ac);
  const cylinders = profile.cylinders ?? 4;
  const blades = profile.propBlades ?? 2;

  // --- control signals --------------------------------------------------------------------
  const cycle = v.constant(0);
  const freq = v.gain(1);
  cycle.connect(freq);
  const jitter = v.gain(0);
  mods.fast.connect(jitter).connect(freq);
  const firing = v.gain(cylinders); // firing frequency = cylinders × cycle
  freq.connect(firing);
  const blade = v.gain(2 * blades); // blade-pass = blades × rev/s = 2·blades × cycle
  freq.connect(blade);
  const crank = v.gain(2); // crankshaft rotation
  freq.connect(crank);

  const intExhaust = v.trim(1.1, v.intOut);
  const intRasp = v.trim(0.5, v.intOut);
  const intProp = v.trim(1.3, v.intOut);

  // --- exhaust tone -------------------------------------------------------------------------
  const oIdle = v.osc({ wave: W.pistonIdle });
  const oPower = v.osc({ wave: W.pistonPower });
  freq.connect(oIdle.frequency);
  freq.connect(oPower.frequency);
  const gIdle = v.gain(0);
  const gPower = v.gain(0);
  oIdle.connect(gIdle);
  oPower.connect(gPower);
  const drive = v.gain(0.5);
  gIdle.connect(drive);
  gPower.connect(drive);
  const shaper = v.shaper(softClipCurve(2.5));
  drive.connect(shaper);
  // Fixed resonances ring after every pulse (they do not move with rpm, like a real exhaust
  // stack and cowling), which is what gives the note its body between the firing harmonics.
  const subCut = v.filter('lowshelf', 38, 0.7, -5); // keep idle chuff audible, not just felt
  const res1 = v.filter('peaking', 170, 1.4, 6); // exhaust stacks
  const res2 = v.filter('peaking', 420, 2.5, 6); // cowling cavity
  const res3 = v.filter('peaking', 1150, 3, 5); // sheet metal / exhaust rasp
  const exLp = v.filter('lowpass', 2500, 0.6);
  const exhaust = v.gated([v.extOut, intExhaust]);
  shaper.connect(subCut).connect(res1).connect(res2).connect(res3).connect(exLp).connect(exhaust.node);

  // --- combustion rasp: noise gated by the firing pulses ----------------------------------
  const white = v.noise(B.white, { offset: 0.13 });
  const raspBp = v.filter('bandpass', 1700, 0.7);
  const raspAm = v.gain(W.means.pistonEnv);
  const env = v.osc({ wave: W.pistonEnv });
  freq.connect(env.frequency);
  env.connect(raspAm.gain);
  const rasp = v.gated([v.extOut, intRasp]);
  white.connect(raspBp).connect(raspAm).connect(rasp.node);

  // --- propeller ------------------------------------------------------------------------------
  const oProp = v.osc({ wave: W.prop });
  blade.connect(oProp.frequency);
  const propLp = v.filter('lowpass', 2600, 0.5);
  const prop = v.gated([v.extOut, intProp]);
  oProp.connect(propLp).connect(prop.node);
  // "thrum": pink noise amplitude-modulated by the blade-pass waveform itself
  const pink = v.noise(B.pink, { offset: 0.61 });
  const thrumLp = v.filter('lowpass', 900, 0.6);
  const thrumAm = v.gain(0.55);
  const bladeDepth = v.gain(0.45);
  oProp.connect(bladeDepth).connect(thrumAm.gain);
  const thrum = v.gated([v.extOut, intProp]);
  pink.connect(thrumLp).connect(thrumAm).connect(thrum.node);

  // --- structure-borne rumble (cockpit bus only: not processed while outside) --------------
  const oFire = v.osc({ type: 'sine' });
  firing.connect(oFire.frequency);
  const oCrank = v.osc({ type: 'sine' });
  crank.connect(oCrank.frequency);
  const crankMix = v.gain(0.5);
  oCrank.connect(crankMix);
  const rumble = v.gated([v.intOut], { tau: 0.06 });
  oFire.connect(rumble.node);
  crankMix.connect(rumble.node);

  const P = {
    cycle: new Param(cycle.offset, { tau: 0.04, rel: 0.001 }),
    jitter: new Param(jitter.gain, { tau: 0.2 }),
    idle: new Param(gIdle.gain, { tau: 0.08 }),
    power: new Param(gPower.gain, { tau: 0.08 }),
    drive: new Param(drive.gain, { tau: 0.08 }),
    exLp: new Param(exLp.frequency, { tau: 0.08, rel: 0.01 }),
  };

  /** Applies piston parameters (see mapping.pistonParams). */
  v.update = (p, t, snap = false) => {
    const d = p.doppler ?? 1;
    P.cycle.set(p.cycleHz * d, t, snap);
    P.jitter.set(p.jitterHz * d, t, snap);
    P.idle.set(p.idleMix, t, snap);
    P.power.set(p.powerMix, t, snap);
    P.drive.set(p.drive, t, snap);
    P.exLp.set(p.lowpassHz * d, t, snap);
    exhaust.gate.set(p.exhaustGain, t, snap);
    rasp.gate.set(p.raspGain, t, snap);
    prop.gate.set(p.propGain, t, snap);
    thrum.gate.set(p.thrumGain, t, snap);
    rumble.gate.set(p.rumbleGain, t, snap);
  };
  return v;
}
