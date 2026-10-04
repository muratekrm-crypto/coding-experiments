// AI traffic fly-by voices (a small pool, assigned to the nearest AI aircraft around the camera):
// cheap generic jet / prop / helicopter sources with distance attenuation, air absorption,
// stereo position and an explicit doppler shift on the tonal parts and filter centres.
import { Voice, gain, filter } from '../voice.js';
import { clamp, distanceGain, airAbsorptionHz } from '../curves.js';

/** Maps an ambient aircraft `type` string to a sound kind. */
export function trafficKind(type = '') {
  const t = String(type).toLowerCase();
  if (/heli|copter|h125|ec1|as3|r44|bell/.test(t)) return 'heli';
  if (/c1[0-9]{2}|cessna|piper|pa-?\d|prop|sr2\d|cirrus|ga\b|dash|q400|atr|king ?air|caravan|skyhawk/.test(t)) return 'prop';
  return 'jet';
}

export class TrafficVoice extends Voice {
  constructor(engine, dest, index) {
    super(engine, dest, `traffic${index}`);
    this.sleepAfter = 0.8;
    this.target = { active: false, kind: 'jet', distance: 1e9, pan: 0, doppler: 1, power: 0.6, id: null };
  }

  build() {
    const ac = this.ac;
    this.pan = ac.createStereoPanner();
    this.pan.connect(this.out);
    this.dist = gain(ac, 0, this.pan);
    this.absorb = filter(ac, 'lowpass', 8000, 0.5, this.dist);
    this.roarGain = gain(ac, 0, this.absorb);
    // roar → chop VCA (helicopter blade slap modulates it; constant for the others)
    this.chopVca = gain(ac, 1, this.roarGain);
    this.chopDepth = gain(ac, 0, this.chopVca.gain);
    this.roarLP = filter(ac, 'lowpass', 900, 0.6, this.chopVca);
    this.whineGain = gain(ac, 0, this.absorb);
    this.propGain = gain(ac, 0, this.absorb);
    this.propLP = filter(ac, 'lowpass', 900, 0.8, this.propGain);
  }

  start() {
    const bank = this.engine.bank;
    this.loop(bank.pink(), this.roarLP);
    this.whine = this.osc('sine', 1900, this.whineGain);
    this.prop = this.osc(bank.wave('prop', 30), 85, this.propLP);
    this.chop = this.osc('sine', 19, this.chopDepth);
  }

  level(t) {
    if (!t.active) return 0;
    return distanceGain(t.distance, 120, 1.1);
  }

  apply(t) {
    const d = t.distance;
    const dop = clamp(t.doppler, 0.5, 2);
    const g = distanceGain(d, 120, 1.1);
    const kind = t.kind;
    const p = clamp(t.power, 0.2, 1);
    this.set(this.dist.gain, g, 0.08);
    this.set(this.absorb.frequency, airAbsorptionHz(d), 0.1);
    this.set(this.pan.pan, clamp(t.pan, -0.9, 0.9), 0.08);
    if (kind === 'jet') {
      // calibrated: an airliner climbing out 150 m overhead ≈ 10 dB louder than the C172 idling
      this.set(this.roarLP.frequency, (450 + 1100 * p) * dop, 0.1);
      this.set(this.roarGain.gain, 1.35 * p * p + 0.15, 0.1);
      this.set(this.whine.frequency, (900 + 1100 * p) * dop, 0.05);
      this.set(this.whineGain.gain, 0.05 + 0.03 * (1 - p), 0.1);
      this.set(this.propGain.gain, 0, 0.1);
      this.set(this.chopDepth.gain, 0, 0.1);
    } else if (kind === 'prop') {
      this.set(this.roarLP.frequency, 700 * dop, 0.1);
      this.set(this.roarGain.gain, 0.15, 0.1);
      this.set(this.whineGain.gain, 0, 0.1);
      this.set(this.prop.frequency, (60 + 22 * p) * dop, 0.05);
      this.set(this.propLP.frequency, 1600 * dop, 0.1);
      this.set(this.propGain.gain, 0.35 * p, 0.1);
      this.set(this.chopDepth.gain, 0, 0.1);
    } else {
      // helicopter: main-rotor blade slap = noise chopped at ~19 Hz × doppler
      this.set(this.roarLP.frequency, 1100 * dop, 0.1);
      this.set(this.roarGain.gain, 0.6, 0.1);
      this.set(this.chop.frequency, 19 * dop, 0.05);
      this.set(this.chopDepth.gain, 0.5, 0.1);
      this.set(this.whine.frequency, 2400 * dop, 0.05);
      this.set(this.whineGain.gain, 0.012, 0.1);
      this.set(this.propGain.gain, 0, 0.1);
    }
    this.set(this.chopVca.gain, kind === 'heli' ? 0.55 : 1, 0.1);
    this.set(this.out.gain, 1, 0.1);
  }
}
