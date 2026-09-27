// AudioEngine: owns the WebAudio graph for one (Offline)AudioContext — shared buffers, mixer and
// every voice — and applies a mapping frame (see mapping.js) to it. Knows nothing about ctx,
// the bus or the camera, so the offline render tests drive exactly the code the game runs.
import { getNoiseBank } from './buffers.js';
import { getWaveBank } from './waves.js';
import { Mixer } from './mixer.js';
import { createPistonVoice } from './voices/piston.js';
import { createTurbofanVoice } from './voices/turbofan.js';
import { createFighterVoice } from './voices/fighter.js';
import { createAirframeVoice } from './voices/airframe.js';
import { createMechanicsVoice } from './voices/mechanics.js';
import { createWarningsVoice } from './voices/warnings.js';
import { createRadioVoice } from './voices/radio.js';
import { createTrafficVoice, createAmbientVoice } from './voices/world.js';
import { playTouchdown, playClunk, playWhump, playCrash } from './voices/oneshots.js';
import { playRing, playMissionComplete, playMissionFail, nextRingStep, UI_SOUNDS } from './voices/ui.js';

export const TRAFFIC_VOICES = 3;

const ENGINE_FACTORIES = {
  piston: createPistonVoice,
  turbofan: createTurbofanVoice,
  fighter: createFighterVoice,
};

export class AudioEngine {
  /**
   * @param {BaseAudioContext} ac
   * @param {{destination?: AudioNode, traffic?: number}} [opts]
   */
  constructor(ac, { destination = ac.destination, traffic = TRAFFIC_VOICES } = {}) {
    this.ac = ac;
    this.bank = { buffers: getNoiseBank(ac), waves: getWaveBank(ac) };
    this.mixer = new Mixer(ac, destination);
    const m = this.mixer;
    this.dests = { ext: m.extIn, int: m.intIn };
    this.airframe = createAirframeVoice(ac, this.bank).connect(m.extIn, m.intIn);
    this.mech = createMechanicsVoice(ac, this.bank).connect(m.extIn, m.intIn);
    this.warn = createWarningsVoice(ac, this.bank).connect(m.warnIn, null);
    this.radio = createRadioVoice(ac, this.bank).connect(m.radioIn, null);
    this.radio.fade(1, ac.currentTime, true);
    this.ambient = createAmbientVoice(ac, this.bank).connect(m.worldIn, null);
    this.traffic = [];
    for (let i = 0; i < traffic; i++) this.traffic.push(createTrafficVoice(ac, this.bank).connect(m.worldIn, null));
    this.engine = null;
    this.engineType = null;
    this.profile = null;
    this.duck = 1;
    this.ringPrev = null;
  }

  /** Selects the aircraft profile; swaps the engine voice (old one fades out) when needed. */
  setProfile(profile) {
    this.profile = profile;
    if (profile.engine !== this.engineType) {
      this.engine?.dispose(0.3);
      const make = ENGINE_FACTORIES[profile.engine] ?? createPistonVoice;
      this.engine = make(this.ac, this.bank, profile).connect(this.mixer.extIn, this.mixer.intIn);
      this.engineType = profile.engine;
    }
  }

  /**
   * Applies one mapping frame at context time t. snap = jump instantly (first frame after a
   * spawn / aircraft change, while the voices are still silent).
   */
  update(frame, t, snap = false) {
    this.engine?.update(frame.engine, t, snap);
    this.airframe.update(frame.airframe, t, snap);
    this.mech.update(frame.mech, t, snap);
    this.warn.update(frame.warn, t, snap);
    this.ambient.update(frame.ambient, t, snap);
    this.radio.update(null, t);
    const mix = frame.mix;
    if (this.duck !== 1) {
      mix.extGain *= this.duck;
      mix.intGain *= this.duck;
      mix.warnGain *= this.duck;
    }
    this.mixer.setView(mix, t, snap);
  }

  /** Fades the aircraft voices in (after a snap) or out. */
  fadeVoices(level, t, snap = false, tau = 0.12) {
    for (const v of [this.engine, this.airframe, this.mech, this.warn]) v?.fade(level, t, snap, tau);
  }

  /**
   * Spawn / aircraft change / reset: dip the aircraft voices (~20 ms), jump every parameter to
   * the new state while silent, then fade back in — engines are "already running" at their new
   * rpm, with no pitch glide from the previous flight and no click.
   */
  respawn(frame, t) {
    const tSnap = t + 0.09;
    this.fadeVoices(0, t, false, 0.02);
    this.update(frame, tSnap, true);
    this.fadeVoices(1, tSnap + 0.005, false, 0.12);
  }

  /**
   * UI / mission sound on the UI bus: 'ring' ({step?} — omitted: consecutive rings climb a
   * pentatonic scale), 'missionComplete', 'missionFail'. Returns the context time it ends.
   */
  ui(name, opts = {}, t = this.ac.currentTime) {
    const dest = this.mixer.uiIn;
    switch (name) {
      case 'ring': {
        this.ringPrev = Number.isInteger(opts.step) ? { step: opts.step, t } : nextRingStep(this.ringPrev, t);
        return playRing(this.ac, dest, t, { ...opts, step: this.ringPrev.step });
      }
      case 'missionComplete':
        this.ringPrev = null;
        return playMissionComplete(this.ac, dest, t, opts);
      case 'missionFail':
        this.ringPrev = null;
        return playMissionFail(this.ac, dest, t, opts);
      default:
        return t;
    }
  }

  /** Discrete sounds. opts depend on the event. */
  event(name, opts = {}, t = this.ac.currentTime) {
    const b = this.bank;
    const d = this.dests;
    if (UI_SOUNDS.includes(name)) return this.ui(name, opts, t);
    switch (name) {
      case 'touchdown':
        return playTouchdown(this.ac, b, d, t, opts);
      case 'gearDownLock':
        return playClunk(this.ac, b, d, t, { level: 0.8, metal: 0.7 });
      case 'gearUpLock':
        return playClunk(this.ac, b, d, t, { level: 0.6, pitch: 0.8, metal: 0.25 });
      case 'gearRelease':
        return playClunk(this.ac, b, d, t, { level: 0.35, pitch: 1.3, metal: 1 });
      case 'abLight':
        return playWhump(this.ac, b, d, t, opts);
      case 'crash':
        return playCrash(this.ac, b, d, t, { level: 1.5, ...opts });
      default:
        return undefined;
    }
  }

  radioOpen(level = 1) {
    this.radio.open(this.ac.currentTime, level);
  }

  radioClose(level = 1) {
    this.radio.close(this.ac.currentTime, level);
  }

  /** Traffic voice i: { level, cutoffHz, toneHz, toneLevel, pan, prop }. */
  setTraffic(i, p, t, snap = false) {
    this.traffic[i]?.update(p, t, snap);
  }

  dispose() {
    for (const v of [this.engine, this.airframe, this.mech, this.warn, this.radio, this.ambient, ...this.traffic]) v?.dispose(0.1);
  }
}
