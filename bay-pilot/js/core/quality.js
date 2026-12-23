// Quality presets. "auto" picks one from the device and then trims resolution
// to hold the frame rate.
export const PRESETS = {
  low: { name: 'Düşük', samples: 0, scale: 0.75, maxPix: 1.0e6, shadowRes: 1024, shadowEvery: [1, 2, 4, 12], terrainR0: 750, useHi: true, aniso: 4, clip: 1024, nearCity: 2800, farCity: 14000, nearShadow: 900, cityRows: [900, 704, 480], loadR: 9000, treeDist: 1300, treeRows: 420, cloudDiv: 4, cloudSteps: 18, noise3: 32, lights: 0.4, cars: 250, gauge: 256 },
  medium: { name: 'Orta', samples: 2, scale: 0.9, maxPix: 1.7e6, shadowRes: 1536, shadowEvery: [1, 1, 3, 9], terrainR0: 950, useHi: true, aniso: 8, clip: 2048, nearCity: 4800, farCity: 24000, nearShadow: 2000, cityRows: [1280, 1024, 704], loadR: 15000, treeDist: 2100, treeRows: 900, cloudDiv: 3, cloudSteps: 28, noise3: 64, lights: 0.7, cars: 500, gauge: 384 },
  high: { name: 'Yüksek', samples: 4, scale: 1, maxPix: 2.6e6, shadowRes: 2048, shadowEvery: [1, 1, 2, 6], terrainR0: 1150, useHi: true, aniso: 12, clip: 2048, nearCity: 7500, farCity: 34000, nearShadow: 3200, cityRows: [1408, 1088, 768], loadR: 24000, treeDist: 3200, treeRows: 1500, cloudDiv: 2, cloudSteps: 40, noise3: 64, lights: 1, cars: 900, gauge: 512 },
  ultra: { name: 'Çok yüksek', samples: 4, scale: 1, maxPix: 5.2e6, shadowRes: 3072, shadowEvery: [1, 1, 1, 4], terrainR0: 1500, useHi: true, aniso: 16, clip: 2048, nearCity: 11000, farCity: 45000, nearShadow: 5500, cityRows: [1408, 1088, 768], loadR: 40000, treeDist: 4800, treeRows: 2200, cloudDiv: 2, cloudSteps: 64, noise3: 96, lights: 1, cars: 1400, gauge: 512 },
};
export function detect(gl) {
  const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  let name = ''; const e = gl.getExtension('WEBGL_debug_renderer_info'); if (e) name = String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL) || '');
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low';
  if (touch) return /apple/i.test(name) && cores >= 6 ? 'medium' : 'low';
  if (/rtx|radeon rx [67-9]|rx 9|arc\(tm\) [ab][5-7]|m[1-9] (pro|max|ultra)/i.test(name)) return 'high';
  if (/apple/i.test(name)) return 'high';
  if (/nvidia|geforce|radeon rx/i.test(name)) return 'high';
  if (/intel|iris|uhd|vega|mali|adreno/i.test(name) || mem <= 4) return /iris|arc/i.test(name) ? 'medium' : 'low';
  return 'medium';
}
