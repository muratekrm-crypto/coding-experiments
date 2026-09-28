// User settings + graphics quality presets (persisted in localStorage when available).
// Subsystems read settings.get(key) and react to the engine 'settings' event.

export const QUALITY_PRESETS = {
  low:    { renderScale: 0.75, maxPixels: 1.0e6, msaa: 0, taa: false, ao: 'off',  shadows: 'off',   shadowDistance: 600,  clouds: 'low',    water: 'low',   terrainDetail: 0, imageryCache: 48,  cityRadius: 2000, cityFarRadius: 9000,  treeDensity: 0.35, lightsDensity: 0.5,  traffic: 0.3,  postfx: 'low' },
  medium: { renderScale: 0.9,  maxPixels: 1.8e6, msaa: 0, taa: true,  ao: 'low',  shadows: 'low',   shadowDistance: 1200, clouds: 'medium', water: 'high',  terrainDetail: 1, imageryCache: 96,  cityRadius: 3000, cityFarRadius: 14000, treeDensity: 0.6,  lightsDensity: 0.75, traffic: 0.6,  postfx: 'high' },
  high:   { renderScale: 1.0,  maxPixels: 2.6e6, msaa: 4, taa: false, ao: 'high', shadows: 'high',  shadowDistance: 2000, clouds: 'high',   water: 'high',  terrainDetail: 2, imageryCache: 160, cityRadius: 4000, cityFarRadius: 20000, treeDensity: 0.85, lightsDensity: 1.0,  traffic: 0.85, postfx: 'high' },
  ultra:  { renderScale: 1.0,  maxPixels: 4.2e6, msaa: 4, taa: false, ao: 'high', shadows: 'ultra', shadowDistance: 3500, clouds: 'ultra',  water: 'ultra', terrainDetail: 3, imageryCache: 256, cityRadius: 6000, cityFarRadius: 30000, treeDensity: 1.0,  lightsDensity: 1.0,  traffic: 1.0,  postfx: 'high' },
};

const DEFAULTS = {
  quality: 'high',
  ...QUALITY_PRESETS.high,
  language: 'en',            // 'en' | 'tr'
  volume: 0.8,
  invertPitch: false,
  showHud: true,
  hudTapes: false,           // compact PFD overlay in external views (off by default: clean MSFS-like view)
  timeFlow: 1,               // 0 frozen, 1 real time, >1 accelerated
  mouseSensitivity: 1.0,
  adaptiveResolution: true,
  photoreal: false,          // Google Photorealistic 3D Tiles mode (requires googleApiKey + network)
  googleApiKey: '',
};

const STORAGE_KEY = 'sfflight.settings.v2';

export class Settings {
  constructor(events) {
    this.events = events;
    this.values = { ...DEFAULTS };
    let saved = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { Object.assign(this.values, JSON.parse(raw)); saved = true; }
    } catch { /* storage unavailable (private mode / sandbox) */ }
    if (!saved && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
      Object.assign(this.values, QUALITY_PRESETS.low, { quality: 'low' }); // phones/tablets start on 'low'
    }
  }
  get(key) { return this.values[key]; }
  set(key, value) {
    if (this.values[key] === value) return;
    this.values[key] = value;
    if (key === 'quality' && QUALITY_PRESETS[value]) Object.assign(this.values, QUALITY_PRESETS[value]);
    this._save();
    this.events?.emit('settings', { key, value, settings: this.values });
  }
  apply(obj) { for (const [k, v] of Object.entries(obj)) this.set(k, v); }
  _save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values)); } catch { /* ignore */ } }
}
