// Piston engine + fixed-pitch propeller (Cessna 172S: Lycoming IO-360, 4 cylinders, 2-blade prop).
//
// One control signal — the engine-cycle frequency (rpm / 120, one 4-stroke cycle = 2 revolutions)
// plus a little random cycle-to-cycle jitter — drives every pitched component, so the exhaust
// pulses, the combustion rasp gating, the propeller blade-pass and the cockpit rumble stay
// phase-locked like the real thing:
//   exhaust   two PeriodicWaves holding one full cycle of 4 uneven blow-down pulses (idle / power
//             shapes, cross-faded by load) → soft saturation → fixed stack/cowling resonances → LP
//   rasp      band-passed noise amplitude-gated by the firing pulses ("brapp")
//   prop      buzzy blade-pass harmonic series + pink noise "thrum" modulated at blade-pass rate
//   rumble    sines at firing and crank rate (structure-borne, cockpit only)
import { VoiceBase, Param } from '../nodes.js';
import { softClipCurve } from '../waves.js';

/**
 * @param {BaseAudioContext} ac
 * @param {{buffers: object, waves: object}} bank shared buffers / PeriodicWaves
 * @param {{cylinders?: number, propBlades?: number}} [profile]
 */
export function createPistonVoice(ac, bank, profile = {}) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const cylinders = profile.cylinders ?? 4;
  const blades = profile.propBlades ?? 2;

  // --- control signals --------------------------------------------------------------------
  const cycle = v.constant(0);
  const freq = v.gain(1);
  cycle.connect(freq);
  const jitterSrc = v.noise(B.wander, { rate: 2.2, offset: 0.37 });
  const jitter = v.gain(0);
  jitterSrc.connect(jitter).connect(freq);
  const firing = v.gain(cylinders); // firing frequency = cylinders × cycle
  freq.connect(firing);
  const blade = v.gain(2 * blades); // blade-pass = blades × rev/s = 2·blades × cycle
  freq.connect(blade);
  const crank = v.gain(2); // crankshaft rotation
  freq.connect(crank);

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
  shaper.connect(subCut).connect(res1).connect(res2).connect(res3).connect(exLp);
  const exhaust = v.gain(0);
  exLp.connect(exhaust);

  // --- combustion rasp: noise gated by the firing pulses ----------------------------------
  const white = v.noise(B.white, { offset: 0.13 });
  const raspBp = v.filter('bandpass', 1700, 0.7);
  const raspAm = v.gain(W.means.pistonEnv);
  const env = v.osc({ wave: W.pistonEnv });
  freq.connect(env.frequency);
  env.connect(raspAm.gain);
  white.connect(raspBp).connect(raspAm);
  const rasp = v.gain(0);
  raspAm.connect(rasp);

  // --- propeller ------------------------------------------------------------------------------
  const oProp = v.osc({ wave: W.prop });
  blade.connect(oProp.frequency);
  const propLp = v.filter('lowpass', 2600, 0.5);
  const prop = v.gain(0);
  oProp.connect(propLp).connect(prop);
  const pink = v.noise(B.pink, { offset: 0.61 });
  const thrumLp = v.filter('lowpass', 900, 0.6);
  const thrumAm = v.gain(0.55);
  const oBlade = v.osc({ type: 'sine' });
  blade.connect(oBlade.frequency);
  const bladeDepth = v.gain(0.45);
  oBlade.connect(bladeDepth).connect(thrumAm.gain);
  pink.connect(thrumLp).connect(thrumAm);
  const thrum = v.gain(0);
  thrumAm.connect(thrum);

  // --- structure-borne rumble (cockpit only) ------------------------------------------------
  const oFire = v.osc({ type: 'sine' });
  firing.connect(oFire.frequency);
  const oCrank = v.osc({ type: 'sine' });
  crank.connect(oCrank.frequency);
  const crankMix = v.gain(0.5);
  oCrank.connect(crankMix);
  const rumble = v.gain(0);
  oFire.connect(rumble);
  crankMix.connect(rumble);

  // --- routing --------------------------------------------------------------------------------
  exhaust.connect(v.extOut);
  rasp.connect(v.extOut);
  prop.connect(v.extOut);
  thrum.connect(v.extOut);
  const intExhaust = v.gain(1.1);
  const intRasp = v.gain(0.5);
  const intProp = v.gain(1.3);
  exhaust.connect(intExhaust).connect(v.intOut);
  rasp.connect(intRasp).connect(v.intOut);
  prop.connect(intProp);
  thrum.connect(intProp);
  intProp.connect(v.intOut);
  rumble.connect(v.intOut);

  const P = {
    cycle: new Param(cycle.offset, { tau: 0.04, rel: 0.001 }),
    jitter: new Param(jitter.gain, { tau: 0.2 }),
    idle: new Param(gIdle.gain, { tau: 0.08 }),
    power: new Param(gPower.gain, { tau: 0.08 }),
    drive: new Param(drive.gain, { tau: 0.08 }),
    exLp: new Param(exLp.frequency, { tau: 0.08 }),
    exhaust: new Param(exhaust.gain, { tau: 0.05 }),
    rasp: new Param(rasp.gain, { tau: 0.05 }),
    prop: new Param(prop.gain, { tau: 0.05 }),
    thrum: new Param(thrum.gain, { tau: 0.05 }),
    rumble: new Param(rumble.gain, { tau: 0.06 }),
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
    P.exhaust.set(p.exhaustGain, t, snap);
    P.rasp.set(p.raspGain, t, snap);
    P.prop.set(p.propGain, t, snap);
    P.thrum.set(p.thrumGain, t, snap);
    P.rumble.set(p.rumbleGain, t, snap);
  };
  return v;
}
