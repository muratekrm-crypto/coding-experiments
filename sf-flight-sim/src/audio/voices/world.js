// Sounds of the world around the listener:
//   traffic voice  — one distant aircraft (AI traffic): jet roar or prop drone + a faint tone,
//                    air-absorption low-pass, stereo pan; a small pool is shared by the nearest AI.
//   ambient voice  — gentle outdoor wind bed for spectator cameras (tower, fly-by).
import { VoiceBase, Param } from '../nodes.js';

let trafficSeed = 0;

/** One distant aircraft. p: { level, cutoffHz, toneHz, toneLevel, pan, prop 0|1 } */
export function createTrafficVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const k = trafficSeed++ % 7;

  const pink = v.noise(B.pink, { offset: 0.13 * k + 0.05, rate: 0.97 + 0.01 * k });
  const roarLp = v.filter('lowpass', 900, 0.5);
  const roarPk = v.filter('peaking', 300, 0.8, 4);
  const roar = v.gain(1);
  pink.connect(roarLp).connect(roarPk).connect(roar);

  const tone = v.osc({ wave: W.fan, frequency: 1200 });
  const toneLevel = v.gain(0);
  tone.connect(toneLevel);

  const prop = v.osc({ wave: W.prop, frequency: 80 });
  const propLp = v.filter('lowpass', 700, 0.6);
  const propLevel = v.gain(0);
  prop.connect(propLp).connect(propLevel);

  const sum = v.gain(1);
  roar.connect(sum);
  toneLevel.connect(sum);
  propLevel.connect(sum);
  const air = v.filter('lowpass', 4000, 0.5);
  const level = v.gain(0);
  const pan = v.panner(0);
  sum.connect(air).connect(level).connect(pan).connect(v.extOut);

  const P = {
    level: new Param(level.gain, { tau: 0.15 }),
    air: new Param(air.frequency, { tau: 0.15 }),
    roarHz: new Param(roarLp.frequency, { tau: 0.15 }),
    roar: new Param(roar.gain, { tau: 0.2 }),
    toneHz: new Param(tone.frequency, { tau: 0.08, rel: 0.001 }),
    tone: new Param(toneLevel.gain, { tau: 0.15 }),
    propHz: new Param(prop.frequency, { tau: 0.08, rel: 0.001 }),
    prop: new Param(propLevel.gain, { tau: 0.15 }),
    pan: new Param(pan.pan, { tau: 0.1, eps: 0.01 }),
  };

  v.update = (p, t, snap = false) => {
    const isProp = p.prop ? 1 : 0;
    P.level.set(p.level, t, snap);
    P.air.set(p.cutoffHz, t, snap);
    P.roarHz.set(isProp ? 600 : 1400, t, snap);
    P.roar.set(isProp ? 0.35 : 1, t, snap);
    P.toneHz.set(p.toneHz, t, snap);
    P.tone.set(isProp ? 0 : p.toneLevel, t, snap);
    P.propHz.set(p.propHz ?? 80, t, snap);
    P.prop.set(isProp ? 0.5 : 0, t, snap);
    P.pan.set(p.pan, t, snap);
  };
  v.fade(1, ac.currentTime, true);
  return v;
}

/** Outdoor wind bed. p: { level } */
export function createAmbientVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const pink = v.noise(B.pink, { offset: 0.71, rate: 0.9 });
  const lp = v.filter('lowpass', 480, 0.5);
  const am = v.gain(0.6);
  const gustSrc = v.noise(B.wander, { rate: 0.12, offset: 0.33 });
  const gust = v.gain(0.4);
  gustSrc.connect(gust).connect(am.gain);
  const level = v.gain(0);
  pink.connect(lp).connect(am).connect(level).connect(v.extOut);
  const P = { level: new Param(level.gain, { tau: 0.4 }) };
  v.update = (p, t, snap = false) => P.level.set(p.level, t, snap);
  v.fade(1, ac.currentTime, true);
  return v;
}
