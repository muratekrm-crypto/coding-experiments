// Quality presets, the first guess for a device, and the tuner that holds the frame rate.
import { clamp } from './geo.js';
export const PRESETS = {
  low: { name: 'Düşük', samples: 2, scale: 0.75, maxPix: 1.0e6, shadowRes: 1024, shadowEvery: [1, 2, 4, 12], terrainR0: 750, useHi: true, aniso: 4, clip: 1024, nearCity: 2800, farCity: 14000, nearShadow: 900, cityRows: [900, 704, 480], loadR: 9000, treeDist: 1300, treeRows: 420, cloudDiv: 4, cloudSteps: 18, noise3: 32, lights: 0.4, cars: 250, gauge: 256 },
  medium: { name: 'Orta', samples: 4, scale: 0.9, maxPix: 1.7e6, shadowRes: 1536, shadowEvery: [1, 1, 3, 9], terrainR0: 950, useHi: true, aniso: 8, clip: 2048, nearCity: 4800, farCity: 24000, nearShadow: 2000, cityRows: [1280, 1024, 704], loadR: 15000, treeDist: 2100, treeRows: 900, cloudDiv: 3, cloudSteps: 28, noise3: 64, lights: 0.7, cars: 500, gauge: 384 },
  high: { name: 'Yüksek', samples: 4, scale: 1, maxPix: 2.6e6, shadowRes: 2048, shadowEvery: [1, 1, 2, 6], terrainR0: 1150, useHi: true, aniso: 12, clip: 2048, nearCity: 7500, farCity: 34000, nearShadow: 3200, cityRows: [1408, 1088, 768], loadR: 24000, treeDist: 3200, treeRows: 1500, cloudDiv: 2, cloudSteps: 40, noise3: 64, lights: 1, cars: 900, gauge: 512 },
  ultra: { name: 'Çok yüksek', samples: 4, scale: 1, maxPix: 5.2e6, shadowRes: 3072, shadowEvery: [1, 1, 1, 4], terrainR0: 1500, useHi: true, aniso: 16, clip: 2048, nearCity: 11000, farCity: 45000, nearShadow: 5500, cityRows: [1408, 1088, 768], loadR: 40000, treeDist: 4800, treeRows: 2200, cloudDiv: 2, cloudSteps: 64, noise3: 96, lights: 1, cars: 1400, gauge: 512 },
};
const gpu = gl => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); };
// drawn by the processor, because the browser does not use the graphics card
export const software = gl => /swiftshader|llvmpipe|software|basic render/i.test(gpu(gl));
export function detect(gl) {
  const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  const name = gpu(gl); if (software(gl)) return 'low';
  if (touch) return /apple/i.test(name) && cores >= 6 ? 'medium' : 'low';
  if (/rtx|radeon rx [67-9]|rx 9|arc\(tm\) [ab][5-7]|m[1-9] (pro|max|ultra)/i.test(name)) return 'high';
  if (/apple/i.test(name)) return 'high';
  if (/nvidia|geforce|radeon rx/i.test(name)) return 'high';
  if (/intel|iris|uhd|vega|mali|adreno/i.test(name) || mem <= 4) return /iris|arc/i.test(name) ? 'medium' : 'low';
  return 'medium';
}

// Keeps the picture moving: trims resolution first, then asks for less detail.
// T is the screen's own pace in ms a frame; battery saving can make it 30 a second.
const LEVELS = [1, 0.86, 0.74, 0.63, 0.54], LAST = LEVELS.length - 1;
export class Tuner {
  constructor(scale, ease) {
    this.scale = scale; this.ease = ease; this.T = 16.7; this.ema = 16; this.n = this.i = this.long = 0; this.slow = this.good = this.bad = 0; // seconds spent slow, good, bad
    this.base = 1e9; this.age = 0; // frame time at full resolution, and how old that number is
    this.up = this.lock = 0; this.wait = 30; // a step up that failed is not tried again for a while
    this.free = this.hold = 0; this.rest = 30; // frame time that fewer pixels could not improve, and how long to live with it
  }
  go(i) { this.i = i; this.slow = this.good = 0; this.n = 20; this.scale(LEVELS[i]); }
  pace(T) { T = clamp(T, 16.7, 34); if (Math.abs(T - this.T) > 3) { this.go(0); this.ema = T; } this.T = T; }
  frame(raw) {
    if (raw <= 0.4) this.long = 0; else if (++this.long < 4) return; else raw = 0.4; // one long frame is a hitch, several in a row are a slow machine
    this.n += Math.max(1, raw * 20); if (this.n < 40) return; const i = this.i;
    this.ema += (raw * 1000 - this.ema) * clamp(raw * 3, 0.05, 0.15); this.T = clamp(this.ema, 16.7, this.T); this.up -= raw; this.lock -= raw; this.hold -= raw; this.age += raw; if (!i) { this.base = this.ema; this.age = 0; }
    this.slow = this.ema > Math.max(this.T * 1.38, this.hold > 0 ? this.free * 1.2 : 0) ? this.slow + raw : 0; this.good = this.ema < this.T * 1.055 ? this.good + raw : 0;
    if (i === LAST && this.ema > Math.max(36, this.T * 1.2)) { this.bad += raw; if (this.bad > 6) this.ease(this.ema); }
    if (this.slow > 1.4 && i < LAST) { if (this.up > 0) { this.lock = this.wait = Math.min(600, this.wait * 2); this.up = 0; } this.go(Math.min(LAST, i + (this.ema > this.T * 2.3 ? 2 : 1))); }
    else if (this.slow > 1.4 && this.age < 30 && this.ema > this.base * 0.93) { this.free = this.ema; this.hold = this.rest = Math.min(600, this.rest * 2); this.go(0); this.ease(this.ema); } // it is not the pixels: back to a sharp picture
    else if (this.good > 9 && i > 0 && this.lock <= 0) { this.go(i - 1); this.up = 6; }
  }
}
