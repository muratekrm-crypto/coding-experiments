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
// Each component is gated: whatever is silent (on the ground: buffet; in the air: rolling; almost
// always: scrape) is disconnected and costs nothing.
import { VoiceBase, Param } from '../nodes.js';
import { getModulators } from '../buffers.js';

export function createAirframeVoice(ac, bank) {
  const v = new VoiceBase(ac);
  const B = bank.buffers;
  const W = bank.waves;
  const mods = getModulators(ac);
  const both = (g) => [v.extOut, v.trim(g, v.intOut)];

  const white = v.noise(B.white, { offset: 0.52 });
  const pink = v.noise(B.pink, { offset: 0.08 });
  const brown = v.noise(B.brown, { offset: 0.83 });
  const pink2 = v.noise(B.pink, { offset: 0.57 });
  const wRoll = v.noise(B.wander, { rate: 1, offset: 0.9 }); // rate follows ground speed

  // --- wind ----------------------------------------------------------------------------------
  const windBp = v.filter('bandpass', 600, 0.55);
  const windAm = v.gain(0.85);
  const gust = v.gain(0.15);
  mods.slow.connect(gust).connect(windAm.gain);
  const wind = v.gated(both(0.75), { tau: 0.08 });
  pink.connect(windBp).connect(windAm).connect(wind.node);

  const hissHp = v.filter('highpass', 3200, 0.5);
  const hiss = v.gated(both(0.5), { tau: 0.08 });
  white.connect(hissHp).connect(hiss.node);

  const lowLp = v.filter('lowpass', 220, 0.6);
  const windLow = v.gated([v.intOut], { tau: 0.08 });
  brown.connect(lowLp).connect(windLow.node);

  // --- buffet --------------------------------------------------------------------------------
  const bufLp = v.filter('lowpass', 95, 0.9);
  const bufRattle = v.filter('bandpass', 320, 1.2);
  const bufRattleLevel = v.gain(0.35);
  const bufAm = v.gain(0.5);
  const bufDepth = v.gain(0.5);
  mods.fast.connect(bufDepth).connect(bufAm.gain);
  brown.connect(bufLp).connect(bufAm);
  pink2.connect(bufRattle).connect(bufRattleLevel).connect(bufAm);
  const buffet = v.gated([v.intOut, v.trim(0.3, v.extOut)], { tau: 0.06 });
  bufAm.connect(buffet.node);

  // --- configuration drag rumble -------------------------------------------------------------
  const dragBp = v.filter('bandpass', 190, 0.8);
  const dragAm = v.gain(0.7);
  const dragDepth = v.gain(0.3);
  mods.slow.connect(dragDepth).connect(dragAm.gain);
  const drag = v.gated(both(0.8), { tau: 0.1 });
  pink2.connect(dragBp).connect(dragAm).connect(drag.node);

  // --- rolling -------------------------------------------------------------------------------
  const rollLp = v.filter('lowpass', 400, 0.7);
  const rollAm = v.gain(0.8);
  const rollDepth = v.gain(0.2);
  wRoll.connect(rollDepth).connect(rollAm.gain);
  const roll = v.gated(both(1), { tau: 0.05 });
  pink.connect(rollLp).connect(rollAm).connect(roll.node);

  const thumpLp = v.filter('lowpass', 75, 1.0);
  const thumpAm = v.gain(W.means.thumpEnv);
  const thumpOsc = v.osc({ wave: W.thumpEnv });
  thumpOsc.connect(thumpAm.gain);
  const thump = v.gated([v.intOut, v.trim(0.4, v.extOut)], { tau: 0.05 });
  brown.connect(thumpLp).connect(thumpAm).connect(thump.node);

  const swBp = v.filter('bandpass', 2400, 0.7);
  const swAm = v.gain(0.6);
  const swDepth = v.gain(0.4);
  wRoll.connect(swDepth).connect(swAm.gain);
  const swish = v.gated(both(0.6), { tau: 0.05 });
  white.connect(swBp).connect(swAm).connect(swish.node);

  // --- scrape --------------------------------------------------------------------------------
  const scSum = v.gain(1);
  for (const [f, q] of [
    [1850, 9],
    [3300, 11],
    [5200, 12],
  ]) {
    white.connect(v.filter('bandpass', f, q)).connect(scSum);
  }
  const crackle = v.noise(B.crackle, { rate: 1, offset: 0.61 });
  const scCrBp = v.filter('bandpass', 2500, 0.8);
  const scCrLevel = v.gain(0.5);
  crackle.connect(scCrBp).connect(scCrLevel).connect(scSum);
  const scAm = v.gain(0.6);
  const scDepth = v.gain(0.4);
  mods.fast.connect(scDepth).connect(scAm.gain);
  const scrape = v.gated(both(0.8), { tau: 0.03 });
  scSum.connect(scAm).connect(scrape.node);

  // --- cabin ambience (cockpit only) -----------------------------------------------------------
  const cabBp = v.filter('bandpass', 1400, 0.4);
  const cabin = v.gated([v.intOut], { tau: 0.3 });
  pink2.connect(cabBp).connect(cabin.node);

  const P = {
    windHz: new Param(windBp.frequency, { tau: 0.1, rel: 0.01 }),
    rollHz: new Param(rollLp.frequency, { tau: 0.08, rel: 0.01 }),
    rollDepth: new Param(rollDepth.gain, { tau: 0.1 }),
    rollRate: new Param(wRoll.playbackRate, { tau: 0.2, rel: 0.01 }),
    thumpHz: new Param(thumpOsc.frequency, { tau: 0.05, rel: 0.004 }),
  };

  /** Applies airframe parameters (see mapping.airframeParams). */
  v.update = (p, t, snap = false) => {
    const d = p.doppler ?? 1;
    P.windHz.set(p.windHz * d, t, snap);
    P.rollHz.set(p.rollHz * d, t, snap);
    P.rollDepth.set(p.roughness, t, snap);
    P.rollRate.set(p.roughRate, t, snap);
    P.thumpHz.set(p.thumpHz, t, snap);
    wind.gate.set(p.windGain, t, snap);
    hiss.gate.set(p.hissGain, t, snap);
    windLow.gate.set(p.windLowGain, t, snap);
    buffet.gate.set(p.buffetGain, t, snap);
    drag.gate.set(p.dragGain, t, snap);
    roll.gate.set(p.rollGain, t, snap);
    thump.gate.set(p.thumpGain, t, snap);
    swish.gate.set(p.swishGain, t, snap);
    scrape.gate.set(p.scrapeGain, t, snap);
    cabin.gate.set(p.cabinGain, t, snap);
  };
  return v;
}
