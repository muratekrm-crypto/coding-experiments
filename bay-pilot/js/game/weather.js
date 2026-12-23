import { U } from '../render/uniforms.js';
import { KT, DEG, clamp, lerp } from '../core/geo.js';

// Weather presets and the air the aeroplane actually flies through: wind that
// grows with height, gusts, and air pushed up and down by the hills.
export const WEATHER = {
  acik: { name: 'Açık', note: 'Görüş 40 km, hafif batı rüzgârı', haze: [1.1, 0, 0.3], cloud: { cover: 0, fogTop: 0 }, wind: [285, 7], gust: 1, turb: 0.22, wave: 0.30, cirrus: 0.55, over: 0, wet: 0 },
  bulutlu: { name: 'Parçalı bulutlu', note: 'Bulut tabanı 3.400 ft, hafif sarsıntı', haze: [1.3, 0, 0.3], cloud: { cover: 0.36, base: 1040, top: 1800, dens: 0.045, cell: 5200, stratus: 0, detail: 0.34, fogTop: 0 }, wind: [280, 12], gust: 3, turb: 0.5, wave: 0.42, cirrus: 0.6, over: 0.1, wet: 0 },
  sis: { name: 'Körfez sisi', note: 'Sis Golden Gate’ten içeri süzülüyor', haze: [1.5, 0.004, 0.3], cloud: { cover: 0, fogTop: 158, fogDens: 0.016, billow: 145, reach: 14500 }, wind: [268, 11], gust: 2, turb: 0.28, wave: 0.38, cirrus: 0.25, over: 0, wet: 0 },
  yagmur: { name: 'Kapalı ve yağmurlu', note: 'Bulut tabanı 1.900 ft, ıslak pist', haze: [5, 0.03, 0.7], cloud: { cover: 0.97, base: 590, top: 1250, dens: 0.028, cell: 6400, stratus: 1, detail: 0.25, fogTop: 0 }, wind: [195, 16], gust: 5, turb: 0.75, wave: 0.62, cirrus: 0, over: 0.85, wet: 0.9, rain: 1 },
  ruzgar: { name: 'Sert rüzgâr', note: '26 knot, hamleli; dağların ardı çalkantılı', haze: [0.9, 0, 0.3], cloud: { cover: 0.2, base: 1300, top: 1800, dens: 0.04, cell: 4300, stratus: 0, detail: 0.4, fogTop: 0 }, wind: [298, 26], gust: 9, turb: 1.25, wave: 0.85, cirrus: 0.8, over: 0, wet: 0 },
  alcak: { name: 'Alçak bulut', note: 'Bulut tabanı 400 ft, aletle yaklaşma', haze: [3.2, 0.05, 0.25], cloud: { cover: 1, base: 125, top: 520, dens: 0.032, cell: 5600, stratus: 1, detail: 0.2, fogTop: 0 }, wind: [290, 7], gust: 1, turb: 0.2, wave: 0.28, cirrus: 0, over: 0.9, wet: 0.35, hidden: true },
};
export const windVec = (dir, kt) => [-Math.sin(dir * DEG) * kt * KT, Math.cos(dir * DEG) * kt * KT];

export class Air {
  constructor(engine) { this.e = engine; this.key = ''; this.w = WEATHER.acik; this.base = [0, 0]; this.t = 0; this.g = 0; this.lift = 0; this.lt = 0; this.dirS = 0; }
  set(key, over = {}) {
    const w = this.w = { ...WEATHER[key], ...over }, e = this.e; this.key = key; this.base = windVec(...w.wind); e.atmo.setHaze(...w.haze); e.clouds.set({ cover: 0, fogTop: 0, ...w.cloud }); U.uWind.value.set(this.base[0], this.base[1]); U.uWave.value = w.wave; U.uWet.value = w.wet; U.uOver.value = w.over; e.atmo.overcast = w.over; e.atmo.dirty = true; if (e.sky.mat.uniforms.uCirrus) e.sky.mat.uniforms.uCirrus.value = w.cirrus;
  }
  update(dt, f) { // slow parts once per frame
    this.t += dt; const t = this.t, w = this.w; this.g = (Math.sin(t * 0.61) + Math.sin(t * 0.37 + 1.3) + Math.sin(t * 1.13 + 4) * 0.6) / 2.6 * w.gust * KT; this.dirS = Math.sin(t * 0.21) * 0.06 * (1 + w.gust * 0.12); f.turb = w.turb * (0.8 + 0.35 * Math.sin(t * 0.13)); const [x, y, z] = f.pos, G = this.e.world.ground, d = 90, gx = (G(x + d, z) - G(x - d, z)) / (2 * d), gz = (G(x, z + d) - G(x, z - d)) / (2 * d), agl = Math.max(0, y - G(x, z)); this.lift = clamp((this.base[0] * gx + this.base[1] * gz) * Math.exp(-agl / 260) * 0.8, -5, 5); this.agl = agl;
  }
  wind(x, y, z, o) { const k = lerp(0.62, 1.22, clamp(Math.log((this.agl || 0) + 3) / 6.6, 0, 1)), s = Math.hypot(this.base[0], this.base[1]) || 1, v = k * (1 + this.g / s), c = Math.cos(this.dirS), q = Math.sin(this.dirS); o[0] = (this.base[0] * c - this.base[1] * q) * v; o[2] = (this.base[1] * c + this.base[0] * q) * v; o[1] = this.lift; return o; }
}
