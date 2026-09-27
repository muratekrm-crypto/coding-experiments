// User settings + graphics quality presets. Persisted in localStorage (best effort).
// Subsystems read values with settings.get(key) and react to engine.events 'settings'.

export const QUALITY_PRESETS = {
  low: {
    renderScale: 0.75,      // multiplier on min(devicePixelRatio, 2)
    msaa: 0,                // 0 | 4 (MSAA samples on the main HDR target)
    shadows: 'off',         // 'off' | 'low' | 'high' | 'ultra'
    shadowDistance: 600,    // meters covered by sun shadows around the camera
    clouds: 'low',          // 'off' | 'low' | 'medium' | 'high' | 'ultra'
    water: 'low',           // 'low' | 'high' | 'ultra'   (ultra may enable planar/SSR reflections)
    terrainDetail: 0,       // 0..3 (clipmap resolution / detail texturing)
    cityRadius: 2000,       // m: radius with full-detail buildings
    cityFarRadius: 9000,    // m: radius with simplified/tall-only buildings
    treeDensity: 0.35,      // 0..1
    lightsDensity: 0.5,     // 0..1 night street lights
    traffic: 0.3,           // 0..1 ambient traffic density
    postfx: 'low',          // 'low' | 'high' (bloom quality, lens effects)
    maxPixels: 1.0e6,       // cap on drawing-buffer pixels (keeps Retina screens fast)
  },
  medium: {
    renderScale: 0.9, msaa: 0, shadows: 'low', shadowDistance: 1200, clouds: 'medium', water: 'high',
    terrainDetail: 1, cityRadius: 3000, cityFarRadius: 14000, treeDensity: 0.6, lightsDensity: 0.75,
    traffic: 0.6, postfx: 'high', maxPixels: 1.8e6,
  },
  high: {
    renderScale: 1.0, msaa: 4, shadows: 'high', shadowDistance: 2000, clouds: 'high', water: 'high',
    terrainDetail: 2, cityRadius: 4000, cityFarRadius: 20000, treeDensity: 0.85, lightsDensity: 1.0,
    traffic: 0.85, postfx: 'high', maxPixels: 2.6e6,
  },
  ultra: {
    renderScale: 1.0, msaa: 4, shadows: 'ultra', shadowDistance: 3500, clouds: 'ultra', water: 'ultra',
    terrainDetail: 3, cityRadius: 6000, cityFarRadius: 30000, treeDensity: 1.0, lightsDensity: 1.0,
    traffic: 1.0, postfx: 'high', maxPixels: 4.2e6,
  },
};

const DEFAULTS = {
  quality: 'high',
  ...QUALITY_PRESETS.high,
  language: 'tr',          // 'tr' | 'en'
  volume: 0.8,             // master 0..1
  invertPitch: false,
  units: 'aviation',       // kt / ft / fpm
  showHud: true,
  timeFlow: 1,             // 0 = frozen time of day, 1 = real time, >1 accelerated
  mouseSensitivity: 1.0,
  adaptiveResolution: true, // lower render resolution automatically when the frame rate drops
};

const STORAGE_KEY = 'sfsim.settings.v1';

export class Settings {
  constructor(events) {
    this.events = events;
    this.values = { ...DEFAULTS };
    let saved = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { Object.assign(this.values, JSON.parse(raw)); saved = true; }
    } catch { /* storage unavailable */ }
    // First run on a phone/tablet: start on the 'low' preset (mobile GPUs + thermal limits).
    if (!saved && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
      Object.assign(this.values, QUALITY_PRESETS.low, { quality: 'low' });
    }
  }

  get(key) { return this.values[key]; }

  set(key, value) {
    if (this.values[key] === value) return;
    this.values[key] = value;
    if (key === 'quality' && QUALITY_PRESETS[value]) {
      // (maxPixels and the other preset keys follow the preset)
      Object.assign(this.values, QUALITY_PRESETS[value]);
    }
    this._save();
    this.events?.emit('settings', { key, value, settings: this.values });
  }

  /** Apply several keys at once (one 'settings' event per key). */
  apply(obj) { for (const [k, v] of Object.entries(obj)) this.set(k, v); }

  _save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values)); } catch { /* ignore */ }
  }
}
