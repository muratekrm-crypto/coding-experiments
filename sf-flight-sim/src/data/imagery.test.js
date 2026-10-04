// Imagery metadata tests (public/data/imagery.json + the two JPEGs, built by tools/data/imagery.py).
// Pixel content is checked by the Python quick-looks (tools/data/quicklook.py); here: the contract.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WORLD_BOUNDS, HI_BOUNDS, WORLD_LATLON, HI_LATLON } from '../core/geo.js';

const DATA = fileURLToPath(new URL('../../public/data/', import.meta.url));
const has = existsSync(DATA + 'imagery.json');

/** Width/height from a JPEG's SOF0/SOF2 marker. */
function jpegSize(buf) {
  let o = 2;
  while (o < buf.length) {
    if (buf[o] !== 0xff) throw new Error('bad JPEG marker');
    const m = buf[o + 1];
    const len = buf.readUInt16BE(o + 2);
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) return { height: buf.readUInt16BE(o + 5), width: buf.readUInt16BE(o + 7), progressive: m === 0xc2 };
    o += 2 + len;
  }
  throw new Error('no SOF marker');
}

describe.skipIf(!has)('imagery (real data)', () => {
  const meta = has ? JSON.parse(readFileSync(DATA + 'imagery.json', 'utf8')) : null;

  it('describes base (WORLD @ ~20 m) and hi (HI @ ~10 m) on the shared local grid', () => {
    for (const [key, bounds, ll, px] of [['base', WORLD_BOUNDS, WORLD_LATLON, 20], ['hi', HI_BOUNDS, HI_LATLON, 10]]) {
      const m = meta[key];
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) expect(m.bounds[k]).toBeCloseTo(bounds[k], 3);
      expect(m.latlon).toEqual({ ...ll });
      expect(m.pixelSizeX).toBeCloseTo(px, 0);
      expect(m.pixelSizeZ).toBeCloseTo(px, 0);
      expect((m.bounds.maxX - m.bounds.minX) / m.width).toBeCloseTo(m.pixelSizeX, 6);
      const buf = readFileSync(DATA + m.file);
      const size = jpegSize(buf);
      expect(size.width).toBe(m.width);
      expect(size.height).toBe(m.height);
      expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(4096);
      expect(statSync(DATA + m.file).size).toBeLessThanOrEqual(10e6);
    }
  });

  it('carries attribution, dates (late summer / autumn 2025) and the raster convention', () => {
    expect(meta.attribution).toBe('Contains modified Copernicus Sentinel data 2025');
    expect(meta.dates.length).toBeGreaterThanOrEqual(3);
    for (const d of meta.dates) expect(d).toMatch(/^2025-(08|09|10)-\d\d$/);
    expect([...meta.dates].sort()).toEqual(meta.dates);
    expect(meta.convention).toMatch(/row 0 = north/);
    expect(meta.colorSpace).toBe('srgb');
  });
});
