// The frame tools behind the reduced-flashing tests: the PNG reader for
// captured frames (tools/png.ts) and the flash meter (tools/flash.ts), checked
// on frames made here whose flashes are known.

import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { FLASHES_PER_SECOND, FLASH_SHARE, FlashMeter, FullScreenMeter, luminance } from '../../tools/flash.ts';
import { decodePng } from '../../tools/png.ts';

/** A PNG of the given pixels (RGB or RGBA), each row with the next of the five filters in turn. */
function encodePng(width: number, height: number, channels: 3 | 4, px: Uint8Array): Uint8Array {
  const stride = width * channels;
  const raw = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const filter = y % 5;
    raw[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const v = px[y * stride + x];
      const a = x >= channels ? px[y * stride + x - channels] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? px[(y - 1) * stride + x - channels] : 0;
      let pred = 0;
      if (filter === 1) pred = a;
      else if (filter === 2) pred = b;
      else if (filter === 3) pred = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      raw[y * (stride + 1) + 1 + x] = (v - pred) & 255;
    }
  }
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    // the reader does not check CRCs; zero is as good as any here
    return out;
  };
  const ihdr = new Uint8Array(13);
  const hv = new DataView(ihdr.buffer);
  hv.setUint32(0, width);
  hv.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = channels === 3 ? 2 : 6;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const png = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    png.set(p, at);
    at += p.length;
  }
  return png;
}

const W = 512;
const H = 384;
// the 10-degree field at this size: a third of the width, a third of the height, as 341 x 256 is of 1024 x 768
const FIELD = { fieldW: 171, fieldH: 128, step: 8 };

/** A grey frame with a lighter rectangle in it (grey levels as sRGB bytes). */
function frame(base: number, rect: { x: number; y: number; w: number; h: number; level: number } | null): Uint8Array {
  const px = new Uint8Array(W * H * 4).fill(base);
  for (let i = 3; i < px.length; i += 4) px[i] = 255;
  if (rect) {
    for (let y = rect.y; y < rect.y + rect.h; y++) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        const q = (y * W + x) * 4;
        px[q] = px[q + 1] = px[q + 2] = rect.level;
      }
    }
  }
  return px;
}

/** Two seconds at 60 frames a second of a rectangle that goes on and off `hz` times a second. */
function blink(hz: number, rect: { x: number; y: number; w: number; h: number; level: number }, base = 40) {
  const m = new FlashMeter(W, H, 60, FIELD);
  const on = frame(base, rect);
  const off = frame(base, null);
  for (let f = 0; f < 120; f++) m.push(Math.floor((f * hz * 2) / 60) % 2 === 1 ? on : off);
  return m.report();
}

describe('the frame tools', () => {
  it('reads PNGs as the browser writes them: RGB and RGBA, every row filter', () => {
    const w = 37;
    const h = 11;
    for (const channels of [3, 4] as const) {
      const px = new Uint8Array(w * h * channels);
      for (let i = 0; i < px.length; i++) px[i] = (i * 73 + ((i / 7) | 0) * 29) & 255;
      const img = decodePng(encodePng(w, h, channels, px));
      expect([img.width, img.height]).toEqual([w, h]);
      for (let p = 0; p < w * h; p++) {
        expect(img.rgba[p * 4]).toBe(px[p * channels]);
        expect(img.rgba[p * 4 + 1]).toBe(px[p * channels + 1]);
        expect(img.rgba[p * 4 + 2]).toBe(px[p * channels + 2]);
        expect(img.rgba[p * 4 + 3]).toBe(channels === 4 ? px[p * channels + 3] : 255);
      }
    }
    expect(() => decodePng(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow(/not a PNG/);
  });

  it('measures relative luminance in linear light', () => {
    expect(luminance(0, 0, 0)).toBe(0);
    expect(luminance(255, 255, 255)).toBeCloseTo(1, 6);
    expect(luminance(128, 128, 128)).toBeCloseTo(0.21586, 5);
    expect(luminance(0, 255, 0)).toBeCloseTo(0.7152, 6);
  });

  it('counts a large area blinking as flashes, and holds the line at three a second', () => {
    const big = { x: 100, y: 80, w: 220, h: 170, level: 255 };
    const fast = blink(10, big);
    expect(fast.flashesPerSecond).toBeGreaterThanOrEqual(9);
    expect(fast.maxShare).toBe(1);
    const four = blink(4, big);
    expect(four.flashesPerSecond).toBeGreaterThan(FLASHES_PER_SECOND);
    const two = blink(2, big);
    expect(two.flashesPerSecond).toBeGreaterThan(0);
    expect(two.flashesPerSecond).toBeLessThanOrEqual(FLASHES_PER_SECOND);
  });

  it('does not count a blink smaller than a quarter of the field, nor a swing under 10% of full luminance', () => {
    // 70 x 70 is under a quarter of a 171 x 128 field (5,472 px)
    const small = blink(10, { x: 100, y: 80, w: 70, h: 70, level: 255 });
    expect(small.maxSwings).toBe(0);
    expect(small.maxShare).toBeLessThan(FLASH_SHARE);
    // grey 128 to 150 is a swing of about 0.09 of full luminance
    expect(luminance(150, 150, 150) - luminance(128, 128, 128)).toBeLessThan(0.1);
    const faint = blink(10, { x: 0, y: 0, w: W, h: H, level: 150 }, 128);
    expect(faint.maxSwings).toBe(0);
  });

  it('does not count a change that happens once, at once or spreading, as a flash', () => {
    // the whole view brightens once and stays: one swing, half a flash at most
    const once = new FlashMeter(W, H, 60, FIELD);
    for (let f = 0; f < 90; f++) once.push(frame(f < 30 ? 40 : 230, null));
    expect(once.report().maxSwings).toBe(1);
    // a cleared patch spreading ring by ring, every pixel changing once
    const wave = new FlashMeter(W, H, 60, FIELD);
    for (let f = 0; f < 90; f++) {
      const r = f * 4;
      const px = frame(60, null);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (Math.hypot(x - W / 2, y - H / 2) < r) {
            const q = (y * W + x) * 4;
            px[q] = px[q + 1] = px[q + 2] = 220;
          }
        }
      }
      wave.push(px);
    }
    expect(wave.report().maxSwings).toBeLessThanOrEqual(1);
    // a card sliding in once: in the same frame half the field goes lighter and the other half darker; each
    // pixel's change counts once, so this is a swing each way at most, not one every frame while the change is recent
    const card = new FlashMeter(W, H, 60, FIELD);
    const half = { x: 0, y: 0, w: W >> 1, h: H, level: 220 };
    for (let f = 0; f < 60; f++) {
      const px = frame(120, f < 20 ? half : { ...half, x: W >> 1 });
      if (f >= 20) for (let y = 0; y < H; y++) for (let x = 0; x < W >> 1; x++) px[(y * W + x) * 4] = px[(y * W + x) * 4 + 1] = px[(y * W + x) * 4 + 2] = 20;
      card.push(px);
    }
    expect(card.report().maxSwings).toBeLessThanOrEqual(2);
    expect(card.report().maxShare).toBeGreaterThan(FLASH_SHARE);
  });

  it('counts the view going bright and back as a full-screen flash, and not a picture of sprinkles shaking', () => {
    // most of the view lighter for a fifth of a second: a pair of swings of its light
    const lit = new FullScreenMeter(W, H, 60);
    for (let f = 0; f < 60; f++) lit.push(frame(40, f >= 20 && f < 32 ? { x: 0, y: 0, w: W, h: (H * 3) >> 2, level: 230 } : null));
    expect(lit.report().maxSwings).toBe(2);
    // a sixth of it is not
    const corner = new FullScreenMeter(W, H, 60);
    for (let f = 0; f < 60; f++) corner.push(frame(40, f >= 20 && f < 32 ? { x: 0, y: 0, w: W >> 1, h: H / 3, level: 230 } : null));
    expect(corner.report().maxSwings).toBe(0);
    // dark pieces (11 x 3 px) strewn on light glaze, two fifths of it covered, the picture moved 8 px back and forth 7
    // times a second (the largest tier at 100%, on a view of 800 lines; this one is 384): every edge crosses
    // the pixels by it, so pixel by pixel it flickers (the reduced-flashing measure counts it), but its light does not
    const pieces = (dx: number, dy: number): Uint8Array => {
      const px = frame(225, null);
      for (let k = 0; k < 2400; k++) {
        const cx = ((k * 7919) % W) + dx;
        const cy = ((k * 104729) % H) + dy;
        for (let y = cy - 1; y < cy + 2; y++) {
          for (let x = cx - 5; x < cx + 6; x++) {
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            const q = (y * W + x) * 4;
            px[q] = px[q + 1] = px[q + 2] = 35;
          }
        }
      }
      return px;
    };
    const whole = new FullScreenMeter(W, H, 60);
    const fields = new FlashMeter(W, H, 60, FIELD);
    for (let f = 0; f < 60; f++) {
      const a = f >= 10 && f < 34 ? Math.round(8 * Math.cos(((f - 10) / 60) * 7 * 2 * Math.PI)) : 0;
      const px = pieces(a, a >> 1);
      whole.push(px);
      fields.push(px);
    }
    expect(fields.report().flashesPerSecond).toBeGreaterThan(FLASHES_PER_SECOND);
    expect(whole.report().maxSwings).toBe(0);
  });
});
