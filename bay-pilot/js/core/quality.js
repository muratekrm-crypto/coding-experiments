// Quality presets, the first guess for a device, and the tuner that finds out in flight what it can really do.
import { clamp } from './geo.js';
// ao: taps of the corner shading, mp: most pixels (in millions) drawn in 3D
export const PRESETS = {
  low: { name: 'Düşük', scrubR: 110, siteR: 0.45, samples: 2, mp: 1.6, ao: 0, shadowRes: 1024, shadowEvery: [1, 2, 4, 12], terrainR0: 800, useHi: true, aniso: 4, clip: 1536, nearCity: 3000, carR: 260, carNear: 60, houseR: 260, farCity: 16000, nearShadow: 1000, cityRows: [900, 704, 480], loadR: 10000, treeDist: 1500, treeRows: 500, cloudDiv: 4, cloudSteps: 18, noise3: 32, lights: 0.4, cars: 250, gauge: 256 },
  medium: { name: 'Orta', scrubR: 190, siteR: 0.75, samples: 4, mp: 2.6, ao: 8, shadowRes: 1536, shadowEvery: [1, 1, 3, 9], terrainR0: 950, useHi: true, aniso: 8, clip: 2048, nearCity: 4800, carR: 420, carNear: 90, houseR: 460, farCity: 24000, nearShadow: 2000, cityRows: [1280, 1024, 704], loadR: 15000, treeDist: 2300, treeRows: 900, cloudDiv: 3, cloudSteps: 28, noise3: 64, lights: 0.7, cars: 500, gauge: 384 },
  high: { name: 'Yüksek', scrubR: 290, siteR: 1, samples: 4, mp: 4.2, ao: 10, shadowRes: 2048, shadowEvery: [1, 1, 2, 6], terrainR0: 1150, useHi: true, aniso: 12, clip: 2048, nearCity: 7500, carR: 600, carNear: 120, houseR: 680, farCity: 34000, nearShadow: 3200, cityRows: [1408, 1088, 768], loadR: 24000, treeDist: 3600, treeRows: 1600, cloudDiv: 2, cloudSteps: 40, noise3: 64, lights: 1, cars: 900, gauge: 512 },
  ultra: { name: 'Çok yüksek', scrubR: 420, siteR: 1.3, samples: 4, mp: 8.4, ao: 14, shadowRes: 3072, shadowEvery: [1, 1, 1, 4], terrainR0: 1500, useHi: true, aniso: 16, clip: 2048, nearCity: 11000, carR: 760, carNear: 150, houseR: 900, farCity: 45000, nearShadow: 5500, cityRows: [1408, 1088, 768], loadR: 40000, treeDist: 5200, treeRows: 2400, cloudDiv: 2, cloudSteps: 64, noise3: 96, lights: 1, cars: 1400, gauge: 512 },
};
export const NAMES = Object.keys(PRESETS);
// what may change while flying; the rest is sized once, for the highest detail this device may reach
export const LIVE = ['samples', 'ao', 'shadowRes', 'shadowEvery', 'terrainR0', 'aniso', 'nearCity', 'houseR', 'carR', 'carNear', 'siteR', 'scrubR', 'farCity', 'nearShadow', 'loadR', 'treeDist', 'cloudDiv', 'cloudSteps', 'lights'];

export const gpuName = gl => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); };
// drawn by the processor, because the browser does not use the graphics card
export const software = gl => /swiftshader|llvmpipe|software|basic render/i.test(gpuName(gl));
// the card's name as people know it
export const gpuLabel = s => { const m = /ANGLE \([^,]*, *(.*)\)$/.exec(s); return (m ? m[1] : s).replace(/^ANGLE Metal Renderer: /, '').replace(/,? (Direct3D|OpenGL|Vulkan|Unspecified)[^]*$/, '').replace(/ ?\(0x[^)]*\)/, '').replace(/\((R|TM)\)/gi, '').replace(/ +/g, ' ').trim(); };
export const handheld = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
// first guess: detail to start with and highest detail to try, millions of pixels to start with and at most, size of the ground picture
export function guess(name, touch, mem = 8) {
  const g = (d, top, now, most, clip = 2048) => ({ d, floor: 0, top, now, most, clip }), has = r => r.test(name);
  if (has(/swiftshader|llvmpipe|software|basic render/i)) return g(0, 0, 0.4, 1, 1024);
  if (touch) {
    if (has(/apple/i)) return g(1, 1, 0.9, 2.6, 1536);
    if (has(/adreno \(tm\) ([78]\d\d|6[4-9]\d)|immortalis|mali-g(7[1-9]\d|6[1-9]\d|7[78])|xclipse|nvidia|intel/i)) return g(1, 1, 0.72, 2.2, 1536);
    return g(0, 1, 0.52, 1.6, 1024);
  }
  if (has(/rtx|radeon(\(tm\))? rx [5-9]\d{3}|rx 9|arc\(tm\) [ab][5-7]|m[1-9] (pro|max|ultra)/i)) return g(2, 3, 3.6, 8.4);
  if (has(/apple/i)) return g(2, 2, 2, 5);
  if (has(/nvidia|geforce|quadro|radeon rx|radeon pro/i)) return g(2, 3, 2, 5);
  if (has(/iris|arc|radeon(\(tm\))? [678]\d\dm|adreno/i)) return g(1, 2, 1, 3.7);
  if (has(/intel|uhd|vega|radeon|mali/i) || mem <= 4) return g(0, 1, 0.75, 2.6, 1536);
  return g(1, 2, 1.05, 3.7);
}
// quality: a preset by name, or auto; seen: what the tuner found out on this machine last time
// (WORLD goes up when the same picture has become more work; what was found out before then counts for less)
export const WORLD = 2;
// fragile: how many times in a row the browser ran out of memory here lately, so ask for less
export function choose(quality, name, touch, mem, seen, fragile = 0) {
  const k = NAMES.indexOf(quality), g = guess(name, touch, mem);
  if (k >= 0) { const { mp, clip } = PRESETS[quality]; return { d: k, floor: k, top: k, now: mp, most: mp, clip: touch ? Math.min(clip, 1536) : clip }; }
  if (fragile) { g.clip = 1024; g.most = Math.min(g.most, fragile > 1 ? 1.1 : 1.8); g.now = Math.min(g.now, g.most); if (fragile > 1) g.d = g.top = touch ? 0 : Math.min(g.top, 1); }
  if (seen && seen.gpu === name) { g.d = clamp(seen.d | 0, 0, g.top); g.now = clamp((+seen.mp || g.now) * (seen.w === WORLD ? 1 : 0.65), 0.4, g.most); } return g;
}

// Holds the frame rate and otherwise gives the picture everything the machine can carry. It has two
// handles: i, how many pixels are drawn (0 = all of them, each step a fifth fewer), and d, how much
// detail stands in the world. T is the screen's own pace in ms a frame; battery saving can make it 30 a second.
const STEP = 1.26, LEAST = 0.36e6, SHARP = 3;
export class Tuner {
  constructor(apply) {
    this.apply = apply; this.T = 16.7; this.ema = 16; this.n = this.long = 0; this.slow = this.good = 0; // seconds spent slow and good
    this.full = LEAST; this.i = this.last = 0; this.d = this.floor = this.top = 0; this.trial = null; // a step up that is still being judged
    this.lock = { i: 0, d: 0 }; this.wait = { i: 20, d: 40 }; this.ref = null; // where the present trouble began
    this.free = this.hold = 0; this.rest = 30; // frame time that nothing could improve, and how long to live with it
    this.r1 = this.r2 = 0.016; this.stuck = null; // the two frames before; called when nothing helped, to measure the screen's pace again
  }
  // full: pixels at the sharpest step, now: pixels to start with; d, floor, top: detail now, at least, at most
  plan(full, now, { d, floor, top }) { this.d = d; this.floor = floor; this.top = top; this.trial = this.ref = null; this.fit(full, now); }
  fit(full, now = this.pixels) { this.full = full; this.last = clamp(Math.round(Math.log(full / LEAST) / Math.log(STEP)), 0, 14); this.set(Math.round(Math.log(full / now) / Math.log(STEP)), this.d); }
  get scale() { return STEP ** (-this.i / 2); }
  get pixels() { return this.full * this.scale ** 2; }
  set(i, d) { this.i = clamp(i, 0, this.last); this.d = clamp(d, this.floor, this.top); this.slow = this.good = 0; this.n = 20; this.apply(this.scale, this.d); }
  pace(T) { T = clamp(T, 16.7, 34); if (Math.abs(T - this.T) > 3) { this.ema = T; this.ref = null; this.hold = 0; } this.T = T; }
  rise(k, i, d) { this.trial = { k, i: this.i, d: this.d, t: k === 'd' ? 16 : this.wait.i > 20 ? 5 : 1.5 }; this.set(i, d); }
  // raw: seconds since the last frame
  frame(raw) {
    if (raw <= 0.4) this.long = 0; else if (++this.long < 4) return; else raw = 0.4; // one long frame is a hitch, several in a row are a slow machine
    this.n += Math.max(1, raw * 20); if (this.n < 40) return; const { i, d, lock, wait } = this;
    const x = Math.max(Math.min(this.r1, this.r2), Math.min(Math.max(this.r1, this.r2), raw)); this.r1 = this.r2; this.r2 = raw; // the middle one of three, so a single hitch does not count
    this.ema += (x * 1000 - this.ema) * clamp(raw * 3, 0.05, 0.15); const ms = this.ema; this.T = clamp(ms, 16.7, this.T); lock.i -= raw; lock.d -= raw; this.hold -= raw; if (this.trial && (this.trial.t -= raw) < 0) this.trial = null; const live = this.hold > 0 ? this.free : 0;
    this.slow = ms > Math.max(this.T * 1.38, live * 1.2) ? this.slow + raw : 0; this.good = ms < Math.max(this.T * 1.055, live < 45 ? live * 1.06 : 0) ? this.good + raw : 0;
    if (this.slow > (this.trial ? 0.5 : 1.4)) {
      const t = this.trial; if (t) { lock[t.k] = wait[t.k] = Math.min(900, wait[t.k] * 2); this.trial = null; this.set(t.i, t.d); return; }
      const r = this.ref ||= { i, ms }, helps = i === r.i || ms < r.ms * 0.93; lock.i = Math.max(lock.i, 9);
      if (i >= SHARP && d > this.floor) { this.ref = null; lock.d = wait.d = Math.min(900, wait.d * 2); this.set(i - 1, d - 1); } // half the pixels are gone: a blurred picture is worse than a plainer world
      else if (i < this.last && (helps || i - r.i < 3)) this.set(i + (ms > this.T * 2.3 ? 2 : 1), d);
      else if (d > this.floor) { this.ref = null; lock.d = wait.d = Math.min(900, wait.d * 2); this.set(helps ? i : r.i, d - 1); } // it is not the pixels: less detail, and a sharp picture again
      else { this.free = ms; this.hold = this.rest = Math.min(600, this.rest * 2); this.ref = null; this.slow = 0; if (!helps) this.set(r.i, d); this.stuck?.(); }
    } else if (this.good > (wait.i > 20 || wait.d > 40 ? 8 : 1.2)) {
      this.ref = null; if (this.trial) return;
      if (i > 0) { if (lock.i <= 0) this.rise('i', i - 1, d); } else if (d < this.top && lock.d <= 0 && !live) this.rise('d', 0, d + 1);
    }
  }
}
