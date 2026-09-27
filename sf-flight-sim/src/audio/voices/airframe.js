// Aerodynamic and ground-contact sounds shared by every aircraft:
//   wind      band-passed pink "whoosh" (centre rises with airspeed) with gusty flutter
//   hiss      high canopy/airframe hiss (∝ speed³)
//   windLow   low air roar (cockpit)
//   buffet    low shaking rumble near the stall / at high AoA (irregular AM)
//   drag      configuration rumble from extended gear, flaps and speedbrake
//   roll      tyre rolling rumble (brightness and roughness by speed and surface)
//   thump     nose-wheel over centre-line lights / slab joints (rate = ground speed / spacing)
//   swish     grass swish when rolling on unpaved ground
//   scrape    metallic grinding (belly / wingtip scrape)
//   cabin     avionics fans / air-conditioning packs (cockpit only)
import { VoiceBase, Param } from '../nodes.js';

export function createAirframeVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;

  const white = v.noise(B.white, { offset: 0.52 });
  const pink = v.noise(B.pink, { offset: 0.08 });
  const brown = v.noise(B.brown, { offset: 0.83 });
  const pink2 = v.noise(B.pink, { offset: 0.57, rate: 0.93 });
  const wSlow = v.noise(B.wander, { rate: 0.3, offset: 0.61 });
  const wFast = v.noise(B.wander, { rate: 1.6, offset: 0.23 });
  const wRoll = v.noise(B.wander, { rate: 1, offset: 0.9 });

  // --- wind ----------------------------------------------------------------------------------
  const windBp = v.filter('bandpass', 600, 0.55);
  const windAm = v.gain(0.85);
  const gust = v.gain(0.15);
  wSlow.connect(gust).connect(windAm.gain);
  pink.connect(windBp).connect(windAm);
  const wind = v.gain(0);
  windAm.connect(wind);

  const hissHp = v.filter('highpass', 3200, 0.5);
  const hiss = v.gain(0);
  white.connect(hissHp).connect(hiss);

  const lowLp = v.filter('lowpass', 220, 0.6);
  const windLow = v.gain(0);
  brown.connect(lowLp).connect(windLow);

  // --- buffet --------------------------------------------------------------------------------
  const bufLp = v.filter('lowpass', 95, 0.9);
  const bufRattle = v.filter('bandpass', 320, 1.2);
  const bufRattleLevel = v.gain(0.35);
  const bufAm = v.gain(0.5);
  const bufDepth = v.gain(0.5);
  wFast.connect(bufDepth).connect(bufAm.gain);
  brown.connect(bufLp).connect(bufAm);
  pink2.connect(bufRattle).connect(bufRattleLevel).connect(bufAm);
  const buffet = v.gain(0);
  bufAm.connect(buffet);

  // --- configuration drag rumble -------------------------------------------------------------
  const dragBp = v.filter('bandpass', 190, 0.8);
  const dragAm = v.gain(0.7);
  const dragDepth = v.gain(0.3);
  wSlow.connect(dragDepth).connect(dragAm.gain);
  pink2.connect(dragBp).connect(dragAm);
  const drag = v.gain(0);
  dragAm.connect(drag);

  // --- rolling -------------------------------------------------------------------------------
  const rollLp = v.filter('lowpass', 400, 0.7);
  const rollAm = v.gain(0.8);
  const rollDepth = v.gain(0.2);
  wRoll.connect(rollDepth).connect(rollAm.gain);
  pink.connect(rollLp).connect(rollAm);
  const roll = v.gain(0);
  rollAm.connect(roll);

  const thumpLp = v.filter('lowpass', 75, 1.0);
  const thumpAm = v.gain(W.means.thumpEnv);
  const thumpOsc = v.osc({ wave: W.thumpEnv });
  thumpOsc.connect(thumpAm.gain);
  brown.connect(thumpLp).connect(thumpAm);
  const thump = v.gain(0);
  thumpAm.connect(thump);

  const swBp = v.filter('bandpass', 2400, 0.7);
  const swAm = v.gain(0.6);
  const swDepth = v.gain(0.4);
  wRoll.connect(swDepth).connect(swAm.gain);
  white.connect(swBp).connect(swAm);
  const swish = v.gain(0);
  swAm.connect(swish);

  // --- scrape --------------------------------------------------------------------------------
  const scSum = v.gain(1);
  for (const [f, q] of [
    [1850, 9],
    [3300, 11],
    [5200, 12],
  ]) {
    white.connect(v.filter('bandpass', f, q)).connect(scSum);
  }
  const crackle = v.noise(B.crackle, { rate: 1.3, offset: 0.61 });
  const scCrBp = v.filter('bandpass', 2500, 0.8);
  const scCrLevel = v.gain(0.5);
  crackle.connect(scCrBp).connect(scCrLevel).connect(scSum);
  const scAm = v.gain(0.6);
  const scDepth = v.gain(0.4);
  wFast.connect(scDepth).connect(scAm.gain);
  scSum.connect(scAm);
  const scrape = v.gain(0);
  scAm.connect(scrape);

  // --- cabin ambience ------------------------------------------------------------------------
  const cabBp = v.filter('bandpass', 1400, 0.4);
  const cabin = v.gain(0);
  pink2.connect(cabBp).connect(cabin);

  // --- routing -------------------------------------------------------------------------------
  const ext = (node, g) => node.connect(v.gain(g)).connect(v.extOut);
  const int = (node, g) => node.connect(v.gain(g)).connect(v.intOut);
  wind.connect(v.extOut);
  hiss.connect(v.extOut);
  drag.connect(v.extOut);
  roll.connect(v.extOut);
  swish.connect(v.extOut);
  scrape.connect(v.extOut);
  ext(thump, 0.4);
  ext(buffet, 0.3);
  int(wind, 0.75);
  int(hiss, 0.5);
  windLow.connect(v.intOut);
  buffet.connect(v.intOut);
  int(drag, 0.8);
  roll.connect(v.intOut);
  thump.connect(v.intOut);
  int(swish, 0.6);
  int(scrape, 0.8);
  cabin.connect(v.intOut);

  const P = {
    windHz: new Param(windBp.frequency, { tau: 0.1 }),
    wind: new Param(wind.gain, { tau: 0.08 }),
    hiss: new Param(hiss.gain, { tau: 0.08 }),
    windLow: new Param(windLow.gain, { tau: 0.08 }),
    buffet: new Param(buffet.gain, { tau: 0.06 }),
    drag: new Param(drag.gain, { tau: 0.1 }),
    roll: new Param(roll.gain, { tau: 0.05 }),
    rollHz: new Param(rollLp.frequency, { tau: 0.08 }),
    rollDepth: new Param(rollDepth.gain, { tau: 0.1 }),
    rollRate: new Param(wRoll.playbackRate, { tau: 0.2 }),
    thumpHz: new Param(thumpOsc.frequency, { tau: 0.05, rel: 0.004 }),
    thump: new Param(thump.gain, { tau: 0.05 }),
    swish: new Param(swish.gain, { tau: 0.05 }),
    scrape: new Param(scrape.gain, { tau: 0.03 }),
    cabin: new Param(cabin.gain, { tau: 0.3 }),
  };

  /** Applies airframe parameters (see mapping.airframeParams). */
  v.update = (p, t, snap = false) => {
    const d = p.doppler ?? 1;
    P.windHz.set(p.windHz * d, t, snap);
    P.wind.set(p.windGain, t, snap);
    P.hiss.set(p.hissGain, t, snap);
    P.windLow.set(p.windLowGain, t, snap);
    P.buffet.set(p.buffetGain, t, snap);
    P.drag.set(p.dragGain, t, snap);
    P.roll.set(p.rollGain, t, snap);
    P.rollHz.set(p.rollHz * d, t, snap);
    P.rollDepth.set(p.roughness, t, snap);
    P.rollRate.set(p.roughRate, t, snap);
    P.thumpHz.set(p.thumpHz, t, snap);
    P.thump.set(p.thumpGain, t, snap);
    P.swish.set(p.swishGain, t, snap);
    P.scrape.set(p.scrapeGain, t, snap);
    P.cabin.set(p.cabinGain, t, snap);
  };
  return v;
}
