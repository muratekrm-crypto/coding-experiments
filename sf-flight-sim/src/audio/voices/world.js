// Sounds of the world around the listener:
//   traffic voice  — one distant aircraft (AI traffic): jet roar or prop / rotor drone + a faint
//                    tone, air-absorption low-pass, stereo pan; a small pool is shared by the
//                    nearest AI. Asleep (no DSP) while unassigned.
//   ambient voice  — gentle outdoor wind bed for spectator cameras (tower, fly-by).
import { VoiceBase, Param } from '../nodes.js';
import { getModulators } from '../buffers.js';

let trafficSeed = 0;

/** One distant aircraft. p: { level, cutoffHz, toneHz, toneLevel, pan, prop 0|1, propHz } */
export function createTrafficVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const k = trafficSeed++ % 7;

  const sum = v.gain(1);
  const pink = v.noise(B.pink, { offset: 0.13 * k + 0.05 });
  const roarLp = v.filter('lowpass', 900, 0.5);
  const roar = v.gain(1);
  pink.connect(roarLp).connect(roar).connect(sum);

  const tone = v.osc({ wave: W.fan, frequency: 1200 });
  const toneLevel = v.gated([sum], { tau: 0.15 });
  tone.connect(toneLevel.node);

  const prop = v.osc({ wave: W.prop, frequency: 80 });
  const propLp = v.filter('lowpass', 700, 0.6);
  const propLevel = v.gated([sum], { tau: 0.15 });
  prop.connect(propLp).connect(propLevel.node);

  const air = v.filter('lowpass', 4000, 0.5);
  const pan = v.panner(0);
  const level = v.gated([pan], { tau: 0.15 });
  sum.connect(air).connect(level.node);
  pan.connect(v.extOut);

  const P = {
    air: new Param(air.frequency, { tau: 0.15, rel: 0.02 }),
    roarHz: new Param(roarLp.frequency, { tau: 0.15, rel: 0.02 }),
    roar: new Param(roar.gain, { tau: 0.2 }),
    toneHz: new Param(tone.frequency, { tau: 0.08, rel: 0.002 }),
    propHz: new Param(prop.frequency, { tau: 0.08, rel: 0.002 }),
    pan: new Param(pan.pan, { tau: 0.1, eps: 0.01 }),
  };

  v.update = (p, t, snap = false) => {
    const isProp = p.prop ? 1 : 0;
    level.gate.set(p.level, t, snap);
    P.air.set(p.cutoffHz, t, snap);
    P.roarHz.set(isProp ? 700 : 2400, t, snap);
    P.roar.set(isProp ? 0.35 : 1, t, snap);
    P.toneHz.set(p.toneHz, t, snap);
    toneLevel.gate.set(p.level > 0 && !isProp ? p.toneLevel : 0, t, snap);
    P.propHz.set(p.propHz ?? 80, t, snap);
    propLevel.gate.set(p.level > 0 && isProp ? 0.5 : 0, t, snap);
    P.pan.set(p.pan, t, snap);
  };
  v.fade(1, ac.currentTime, true);
  return v;
}

/** Outdoor wind bed. p: { level } */
export function createAmbientVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const mods = getModulators(ac);
  const pink = v.noise(B.pink, { offset: 0.71 });
  const lp = v.filter('lowpass', 480, 0.5);
  const am = v.gain(0.6);
  const gust = v.gain(0.4);
  mods.slow.connect(gust).connect(am.gain);
  const level = v.gated([v.extOut], { tau: 0.4 });
  pink.connect(lp).connect(am).connect(level.node);
  v.update = (p, t, snap = false) => level.gate.set(p.level, t, snap);
  v.fade(1, ac.currentTime, true);
  return v;
}
