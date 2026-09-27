// Synthesized flight audio (WebAudio only — no sample files). Engine drone per aircraft category,
// wind, runway rumble + touchdown chirp, gear/flap motors, stall horn, overspeed/gear warnings,
// crash, cockpit-vs-exterior lowpass filtering, master volume, mute on pause/hidden-tab.
// The AudioContext is created lazily on the first user gesture (browsers require this).
import { ORDER } from '../core/engine.js';
import { KT } from '../core/geo.js';
import { createEngineVoice } from './engines.js';
import { createNoiseBuffer } from './noise.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class AudioSystem {
  constructor(engine) {
    this.engine = engine;
    this.name = 'audio';
    this.order = ORDER.AUDIO;
    this.ctx = null;
    this._muted = false;
    this._voiceKey = null;
    this._voices = [];
    this._pans = [];
    this._prevGearPos = 1;
    this._gearMotorT = 0;
    this._prevFlapsPos = 0;
    this._flapMotorT = 0;
    this._lastSpeech = -10;

    const onGesture = () => { this._ensureContext(); this._removeGestureListeners(); };
    this._removeGestureListeners = () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      window.removeEventListener('touchstart', onGesture);
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture);
    window.addEventListener('touchstart', onGesture, { passive: true });

    engine.events.on('pause', () => this._applyVolume());
    engine.events.on('resume', () => this._applyVolume());
    engine.events.on('crash', () => this._onCrash());
    engine.events.on('touchdown', (info) => { if (this.ctx) this._touchdownChirp(clamp(Math.abs(info?.vs || 0) / 4, 0, 1)); });
    engine.events.on('spawn', () => {
      if (this.ctx) this.exteriorBus?.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3);
    });
    document.addEventListener('visibilitychange', () => this._applyVolume());
    engine.events.on('settings', ({ key }) => { if (key === 'volume') this._applyVolume(); });
  }

  _ensureContext() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { console.warn('[audio] WebAudio unavailable'); return; }
    try {
      this.ctx = new AC();
      this._build();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (err) { console.warn('[audio] failed to create AudioContext', err); }
  }

  _build() {
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    this.cockpitFilter = ctx.createBiquadFilter(); this.cockpitFilter.type = 'lowpass'; this.cockpitFilter.frequency.value = 18000;
    this.cockpitFilter.connect(this.master);
    this.exteriorBus = ctx.createGain(); this.exteriorBus.gain.value = 1;
    this.exteriorBus.connect(this.cockpitFilter);
    this.warnBus = ctx.createGain(); this.warnBus.gain.value = 1; this.warnBus.connect(this.master);

    // Wind
    this.windSrc = ctx.createBufferSource(); this.windSrc.buffer = createNoiseBuffer(ctx, 3, 'pink'); this.windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'lowpass'; this.windFilter.frequency.value = 300;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.exteriorBus); this.windSrc.start();

    // Runway rumble
    this.rumbleSrc = ctx.createBufferSource(); this.rumbleSrc.buffer = createNoiseBuffer(ctx, 2, 'brown'); this.rumbleSrc.loop = true;
    this.rumbleFilter = ctx.createBiquadFilter(); this.rumbleFilter.type = 'lowpass'; this.rumbleFilter.frequency.value = 140;
    this.rumbleGain = ctx.createGain(); this.rumbleGain.gain.value = 0;
    this.rumbleSrc.connect(this.rumbleFilter).connect(this.rumbleGain).connect(this.exteriorBus); this.rumbleSrc.start();

    // Gear + flap motors
    this.gearSrc = ctx.createBufferSource(); this.gearSrc.buffer = createNoiseBuffer(ctx, 1.5, 'white'); this.gearSrc.loop = true;
    this.gearFilter = ctx.createBiquadFilter(); this.gearFilter.type = 'bandpass'; this.gearFilter.frequency.value = 900; this.gearFilter.Q.value = 1.1;
    this.gearGain = ctx.createGain(); this.gearGain.gain.value = 0;
    this.gearSrc.connect(this.gearFilter).connect(this.gearGain).connect(this.exteriorBus); this.gearSrc.start();

    this.flapSrc = ctx.createBufferSource(); this.flapSrc.buffer = createNoiseBuffer(ctx, 1.5, 'white'); this.flapSrc.loop = true;
    this.flapFilter = ctx.createBiquadFilter(); this.flapFilter.type = 'bandpass'; this.flapFilter.frequency.value = 620; this.flapFilter.Q.value = 1.3;
    this.flapGain = ctx.createGain(); this.flapGain.gain.value = 0;
    this.flapSrc.connect(this.flapFilter).connect(this.flapGain).connect(this.exteriorBus); this.flapSrc.start();

    // Stall horn
    this.stallOsc = ctx.createOscillator(); this.stallOsc.type = 'square'; this.stallOsc.frequency.value = 520;
    this.stallGain = ctx.createGain(); this.stallGain.gain.value = 0;
    this.stallOsc.connect(this.stallGain).connect(this.warnBus); this.stallOsc.start();

    // Overspeed clacker + gear warning beep (oscillator amplitude-toggled by a square LFO)
    const makeClacker = (freq, rate) => {
      const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = freq;
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = rate;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0;
      const gain = ctx.createGain(); gain.gain.value = 0;
      lfo.connect(lfoGain).connect(gain.gain);
      osc.connect(gain).connect(this.warnBus);
      osc.start(); lfo.start();
      return { osc, lfo, lfoGain, gain };
    };
    this.overspeed = makeClacker(1250, 8);
    this.gearWarn = makeClacker(880, 2.2);

    this._applyVolume();
  }

  _applyVolume() {
    if (!this.ctx || !this.master) return;
    const muted = this.engine.time.paused || document.hidden;
    const vol = clamp(this.engine.settings.get('volume') ?? 0.8, 0, 1);
    this.master.gain.setTargetAtTime(muted ? 0 : vol, this.ctx.currentTime, 0.18);
  }

  setVolume(v) { this.engine.settings.set('volume', clamp(v, 0, 1)); }

  _ensureVoices(p) {
    const key = `${p.typeId}:${p.def.geometry.engines?.length || 1}`;
    if (this._voiceKey === key) return;
    this._voiceKey = key;
    for (const v of this._voices) v.dispose();
    for (const pan of this._pans) { try { pan?.disconnect(); } catch { /* ignore */ } }
    this._voices = []; this._pans = [];
    const engines = p.def.geometry.engines?.length ? p.def.geometry.engines : [{ position: [0, 0, 0] }];
    for (const e of engines) {
      const voice = createEngineVoice(this.ctx, p.def.category);
      let pan = null;
      if (this.ctx.createStereoPanner) { pan = this.ctx.createStereoPanner(); pan.pan.value = clamp((e.position?.[0] || 0) / 6, -0.85, 0.85); voice.output.connect(pan).connect(this.exteriorBus); }
      else voice.output.connect(this.exteriorBus);
      this._voices.push(voice); this._pans.push(pan);
    }
  }

  _touchdownChirp(intensity) {
    const ctx = this.ctx, t = ctx.currentTime;
    const g = ctx.createGain(); g.gain.value = 0; g.connect(this.exteriorBus);
    const noise = ctx.createBufferSource(); noise.buffer = createNoiseBuffer(ctx, 0.3, 'white');
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1700; nf.Q.value = 0.8;
    noise.connect(nf).connect(g);
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(650, t); osc.frequency.exponentialRampToValueAtTime(110, t + 0.22);
    osc.connect(g);
    const peak = clamp(0.14 + intensity * 0.55, 0.1, 0.95);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    noise.start(t); noise.stop(t + 0.32); osc.start(t); osc.stop(t + 0.32);
  }

  _onCrash() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    this.exteriorBus.gain.setTargetAtTime(0, t, 0.06);
    this.windGain.gain.setTargetAtTime(0, t, 0.06);
    const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(this.master);
    const noise = ctx.createBufferSource(); noise.buffer = createNoiseBuffer(ctx, 1.4, 'white');
    const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 2200;
    noise.connect(nf).connect(g);
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t); osc.frequency.exponentialRampToValueAtTime(35, t + 1.0);
    const og = ctx.createGain(); og.gain.value = 0.85; osc.connect(og).connect(g);
    g.gain.linearRampToValueAtTime(1.0, t + 0.045); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    noise.start(t); noise.stop(t + 1.4); osc.start(t); osc.stop(t + 1.4);
  }

  _silence(dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this._voices) v.update({ running: false }, dt);
    for (const g of [this.windGain, this.rumbleGain, this.stallGain, this.gearGain, this.flapGain]) g.gain.setTargetAtTime(0, t, 0.25);
    for (const c of [this.overspeed, this.gearWarn]) { c.gain.gain.setTargetAtTime(0, t, 0.2); c.lfoGain.gain.setTargetAtTime(0, t, 0.2); }
  }

  update(dt) {
    if (!this.ctx) return;
    const p = this.engine.aircraft?.player;
    const cockpitView = this.engine.cameraRig?.mode === 'cockpit';
    this.cockpitFilter.frequency.setTargetAtTime(cockpitView ? 1150 : 18000, this.ctx.currentTime, 0.25);
    if (!p?.state || !p?.def) { this._silence(dt); return; }
    this._ensureVoices(p);
    const { state } = p;
    const t = this.ctx.currentTime;

    for (let i = 0; i < this._voices.length; i++) this._voices[i].update(state.engine, dt);

    const iasKt = (state.ias || 0) / KT;
    const c = state.controls || {};
    const flapGearNoise = (c.flapsPos ?? 0) * 0.05 + (c.gearPos ?? 0) * 0.04;
    this.windGain.gain.setTargetAtTime(0.02 + clamp(iasKt / 160, 0, 1) * 0.22 + flapGearNoise, t, 0.3);
    this.windFilter.frequency.setTargetAtTime(240 + clamp(iasKt / 160, 0, 1) * 2200, t, 0.35);

    // Touchdown chirp is triggered by the 'touchdown' event (fires once, exactly on contact);
    // here we only drive the continuous rolling rumble, textured a little by the surface type.
    const onGround = !!state.onGround;
    const gsKt = (state.gs || 0) / KT;
    const paved = state.groundType === 'runway' || state.groundType === 'taxiway' || state.groundType === 'apron';
    this.rumbleGain.gain.setTargetAtTime(onGround ? clamp(gsKt / 90, 0, 1) * (paved ? 0.2 : 0.28) : 0, t, 0.15);
    this.rumbleFilter.frequency.setTargetAtTime((paved ? 90 : 65) + clamp(gsKt, 0, 150) * (paved ? 1.3 : 0.9), t, 0.2);

    const gearPos = c.gearPos ?? 1;
    if (Math.abs(gearPos - this._prevGearPos) > 0.0006) this._gearMotorT = 0.35;
    else this._gearMotorT = Math.max(0, this._gearMotorT - dt);
    this._prevGearPos = gearPos;
    this.gearGain.gain.setTargetAtTime(this._gearMotorT > 0 ? 0.11 : 0, t, 0.05);

    const flapsPos = c.flapsPos ?? c.flaps ?? 0;
    if (Math.abs(flapsPos - this._prevFlapsPos) > 0.0006) this._flapMotorT = 0.35;
    else this._flapMotorT = Math.max(0, this._flapMotorT - dt);
    this._prevFlapsPos = flapsPos;
    this.flapGain.gain.setTargetAtTime(this._flapMotorT > 0 ? 0.09 : 0, t, 0.05);

    const w = state.warnings || {};
    // stallWarning (0..1, "how close/insistent") gives a more authentic ramping horn than a flat bool.
    const stallLevel = state.stallWarning ?? (w.stall ? 1 : 0);
    this.stallGain.gain.setTargetAtTime(stallLevel * 0.09, t, 0.06);
    this.overspeed.gain.gain.setTargetAtTime(w.overspeed ? 0.055 : 0, t, 0.04);
    this.overspeed.lfoGain.gain.setTargetAtTime(w.overspeed ? 0.055 : 0, t, 0.04);
    this.gearWarn.gain.gain.setTargetAtTime(w.gear ? 0.05 : 0, t, 0.04);
    this.gearWarn.lfoGain.gain.setTargetAtTime(w.gear ? 0.05 : 0, t, 0.04);

    if (w.pullUp && t - this._lastSpeech > 1.6 && 'speechSynthesis' in window) {
      this._lastSpeech = t;
      try {
        const u = new SpeechSynthesisUtterance('PULL UP');
        u.rate = 1.15; u.pitch = 0.7; u.volume = clamp(this.engine.settings.get('volume') ?? 0.8, 0, 1);
        window.speechSynthesis.speak(u);
      } catch { /* speech synthesis unavailable in this environment */ }
    }
  }

  dispose() {
    this._removeGestureListeners();
    for (const v of this._voices) v.dispose();
    try { this.ctx?.close(); } catch { /* ignore */ }
  }
}

export async function create(engine, { onProgress } = {}) {
  onProgress?.(1);
  return new AudioSystem(engine);
}
