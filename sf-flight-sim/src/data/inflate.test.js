import { describe, it, expect } from 'vitest';
import { deflateSync, deflateRawSync, constants } from 'node:zlib';
import { inflateZlib, inflateRaw } from './inflate.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function samples() {
  const r = rng(42);
  const out = [];
  out.push(new Uint8Array(0));
  out.push(new Uint8Array([1, 2, 3]));
  const random = new Uint8Array(200000);
  for (let i = 0; i < random.length; i++) random[i] = (r() * 256) | 0;
  out.push(random);
  const text = new TextEncoder().encode('San Francisco Bay Area flight simulator — ' .repeat(5000));
  out.push(text);
  const smooth = new Uint8Array(300000); // small integers, long runs (like shuffled rasters)
  for (let i = 0; i < smooth.length; i++) smooth[i] = (Math.sin(i / 300) * 20 + 30 + (r() < 0.05 ? r() * 9 : 0)) | 0;
  out.push(smooth);
  const runs = new Uint8Array(70000).fill(7); // distance-1 overlapping copies
  out.push(runs);
  return out;
}

describe('inflate', () => {
  const data = samples();
  it('round-trips zlib streams at every level', () => {
    for (const d of data) {
      for (const level of [0, 1, 6, 9]) {
        const z = deflateSync(d, { level });
        const out = inflateZlib(new Uint8Array(z.buffer, z.byteOffset, z.byteLength));
        expect(out.length).toBe(d.length);
        expect(Buffer.from(out).equals(Buffer.from(d))).toBe(true);
      }
    }
  });
  it('handles fixed-Huffman blocks and size hints', () => {
    for (const d of data) {
      const z = deflateSync(d, { strategy: constants.Z_FIXED });
      const out = inflateZlib(new Uint8Array(z), d.length);
      expect(Buffer.from(out).equals(Buffer.from(d))).toBe(true);
      const raw = deflateRawSync(d, { level: 9 });
      const out2 = inflateRaw(new Uint8Array(raw), 0, 16); // undersized hint: must grow
      expect(Buffer.from(out2).equals(Buffer.from(d))).toBe(true);
    }
  });
  it('rejects garbage', () => {
    expect(() => inflateZlib(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});
