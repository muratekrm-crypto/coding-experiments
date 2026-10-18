// AI traffic fly-by voices (a small pool, assigned to the nearest AI aircraft around the camera):
// cheap generic jet / prop / helicopter sources with distance attenuation, air absorption,
// stereo position and an explicit doppler shift on the tonal parts and filter centres.
import { Voice, gain, filter, setNow } from '../voice.js';
import { clamp, distanceGain, airAbsorptionHz } from '../curves.js';

/** Maps an ambient aircraft `type` string to a sound kind. */
export function trafficKind(type = '') {
  const t = String(type).toLowerCase();
  if (/heli|copter|h125|ec1|as3|r44|bell/.test(t)) return 'heli';
  if (/c1[0-9]{2}|cessna|piper|pa-?\d|prop|sr2\d|cirrus|ga\b|dash|q400|atr|king ?air|caravan|skyhawk/.test(t)) return 'prop';
  return 'jet';
}

/** Fade time constants (s): release when an aircraft leaves/despawns, attack when one appears. */
const RELEASE_TAU = 0.25;
const ATTACK_TAU = 0.3;
/**
 * s: engine spool of an AI aircraft. Its power comes from the ambient flight phase, which flips
 * (approach → landing → rollout, reversers stowed below 40 m/s, go-around): the whine, roar and
 * prop follow it like a spooling engine instead of jumping within 50 ms.
 */
export const SPOOL_TAU = 1.5;
/** Power 0.2..1 a voice aims for (the target's phase power). */
const powerOf = (t) => clamp(Number.isFinite(t.power) ? t.power : 0.6, 0.2, 1);

export class TrafficVoice extends Voice {
  constructor(engine, dest, index) {
    super(engine, dest, `traffic${index}`);
    this.sleepAfter = 0.3;
    this.fade = 0; // control-rate copy of the fade gain (0..1)
    this.spool = 0.6; // spooled engine power 0.2..1 (see SPOOL_TAU)
    this.newcomer = false; // set by the engine: the (awake) voice was handed another aircraft
    this.lastT = 0;
    // parameter writers (bound once: no closure per frame)
    this._setNow = (param, v) => setNow(param, v, this.ac);
    this._setSmooth = (param, v, k) => this.set(param, v, k);
    this.target = { active: false, kind: 'jet', distance: 1e9, pan: 0, doppler: 1, power: 0.6, alpha: 1 };
  }

  build() {
    const ac = this.ac;
    this.pan = ac.createStereoPanner();
    this.pan.connect(this.out);
    // fade: follows the target's presence (inactive → 0) × the ambient visual fade (alpha)
    this.fadeG = gain(ac, 0, this.pan);
    this.dist = gain(ac, 0, this.fadeG);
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

  start(t) {
    const bank = this.engine.bank;
    this.loop(bank.pink(), this.roarLP);
    this.whine = this.osc('sine', 1900, this.whineGain);
    this.prop = this.osc(bank.wave('prop', 30), 85, this.propLP);
    this.chop = this.osc('sine', 19, this.chopDepth);
    // a (re)appearing aircraft starts silent and fades in; every other parameter jumps straight to
    // the new aircraft's values (no glide from whatever this voice played before it slept)
    this.fade = 0;
    this.spool = powerOf(t);
    this.lastT = this.ac.currentTime;
    setNow(this.fadeG.gain, 0, this.ac);
    this._params(t, this._setNow);
  }

  /** Fade goal: present and visible. */
  goal(t) {
    return t.active ? clamp(Number.isFinite(t.alpha) ? t.alpha : 1) : 0;
  }

  level(t) {
    // keep running until the release has decayed (the voice sleeps only once it is inaudible)
    return distanceGain(t.distance, 120, 1.1) * Math.max(this.goal(t), this.fade);
  }

  apply(t) {
    const goal = this.goal(t);
    const tau = goal > this.fade ? ATTACK_TAU : RELEASE_TAU;
    // track the fade gain on the audio clock (its ramp runs there), not on simulation time
    const now = this.ac.currentTime;
    const adt = Math.max(0, now - this.lastT);
    this.lastT = now;
    if (adt > 0) this.fade += (goal - this.fade) * (1 - Math.exp(-adt / tau));
    this.set(this.fadeG.gain, goal, tau);
    // an aircraft that is gone keeps its last position/tone while the release decays
    if (!t.active) return;
    if (adt > 0) this.spool += (powerOf(t) - this.spool) * (1 - Math.exp(-adt / SPOOL_TAU));
    this._params(t, this._setSmooth);
  }

  /** The slot has just been handed a new aircraft (this voice was idle): start from its values. */
  snapParams(t) {
    if (!t.active) return;
    this.spool = powerOf(t);
    this._params(t, this._setNow);
  }

  /**
   * Camera cut — called once the traffic bus's cut fade has closed: presence and every listener
   * parameter jump to the new view (no doppler swoop, no pan sweep, no attack from silence).
   * newcomer: the slot was handed another aircraft on the cut (its engine power too, not a spool).
   */
  jumpTo(t, newcomer = false) {
    const goal = this.goal(t);
    this.fade = goal;
    this.lastT = this.ac.currentTime;
    setNow(this.fadeG.gain, goal, this.ac);
    if (!t.active) return;
    if (newcomer) this.spool = powerOf(t);
    this._params(t, this._setNow);
  }

  /** Distance, pan, doppler-shifted tones and (spooled) power of the followed aircraft (set = writer). */
  _params(t, set) {
    const d = t.distance;
    const dop = clamp(t.doppler, 0.5, 2);
    const g = distanceGain(d, 120, 1.1);
    const kind = t.kind;
    const p = this.spool;
    set(this.dist.gain, g, 0.08);
    set(this.absorb.frequency, airAbsorptionHz(d), 0.1);
    set(this.pan.pan, clamp(t.pan, -0.9, 0.9), 0.08);
    if (kind === 'jet') {
      // calibrated: an airliner climbing out 150 m overhead ≈ 10 dB louder than the C172 idling
      set(this.roarLP.frequency, (450 + 1100 * p) * dop, 0.1);
      set(this.roarGain.gain, 1.35 * p * p + 0.15, 0.1);
      set(this.whine.frequency, (900 + 1100 * p) * dop, 0.05);
      set(this.whineGain.gain, 0.05 + 0.03 * (1 - p), 0.1);
      set(this.propGain.gain, 0, 0.1);
      set(this.chopDepth.gain, 0, 0.1);
    } else if (kind === 'prop') {
      set(this.roarLP.frequency, 700 * dop, 0.1);
      set(this.roarGain.gain, 0.15, 0.1);
      set(this.whineGain.gain, 0, 0.1);
      set(this.prop.frequency, (60 + 22 * p) * dop, 0.05);
      set(this.propLP.frequency, 1600 * dop, 0.1);
      set(this.propGain.gain, 0.35 * p, 0.1);
      set(this.chopDepth.gain, 0, 0.1);
    } else {
      // helicopter: main-rotor blade slap = noise chopped at ~19 Hz × doppler
      set(this.roarLP.frequency, 1100 * dop, 0.1);
      set(this.roarGain.gain, 0.6, 0.1);
      set(this.chop.frequency, 19 * dop, 0.05);
      set(this.chopDepth.gain, 0.5, 0.1);
      set(this.whine.frequency, 2400 * dop, 0.05);
      set(this.whineGain.gain, 0.012, 0.1);
      set(this.propGain.gain, 0, 0.1);
    }
    set(this.chopVca.gain, kind === 'heli' ? 0.55 : 1, 0.1);
    set(this.out.gain, 1, 0.1);
  }
}
