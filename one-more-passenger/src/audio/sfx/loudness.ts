// Loudness as an ear would put it: K-weighting from ITU-R BS.1770, but over 100 ms, because most sounds here are short.

interface Biquad {
  b0: number; b1: number; b2: number; a1: number; a2: number;
}

function shelf(sr: number): Biquad {
  const K = Math.tan((Math.PI * 1681.974450955533) / sr);
  const Q = 0.7071752369554196;
  const Vh = 10 ** (3.999843853973347 / 20);
  const Vb = Vh ** 0.4996667741545416;
  const a0 = 1 + K / Q + K * K;
  return {
    b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0,
  };
}

function rumble(sr: number): Biquad {
  const K = Math.tan((Math.PI * 38.13547087602444) / sr);
  const Q = 0.5003270373238773;
  const a0 = 1 + K / Q + K * K;
  return { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
}

export interface Loudness {
  /** The loudest 100 ms, in LUFS. */
  max: number;
  /** All of it, leaving out what is more than 10 dB below the rest (as BS.1770 does), in LUFS. */
  whole: number;
}

export function loudness(channels: readonly Float32Array[], sr: number, window = 0.1): Loudness {
  const p = shelf(sr);
  const q = rumble(sr);
  const hop = Math.round((sr * window) / 4);
  const n = channels[0]?.length ?? 0;
  const parts = new Float64Array(Math.ceil(n / hop) + 3);
  for (const x of channels) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < n; i++) {
      const v = x[i]!;
      const y = p.b0 * v + p.b1 * x1 + p.b2 * x2 - p.a1 * y1 - p.a2 * y2;
      const z = y - 2 * y1 + y2 - q.a1 * z1 - q.a2 * z2;
      x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z;
      parts[(i / hop) | 0]! += z * z;
    }
  }
  const size = hop * 4;
  const lufs = (e: number): number => (e > 0 ? -0.691 + 10 * Math.log10(e) : -120);
  const blocks: number[] = [];
  let max = 0;
  for (let i = -3; i + 3 < parts.length; i++) {
    let e = 0;
    for (let j = Math.max(0, i); j < i + 4; j++) e += parts[j]!;
    e /= size;
    blocks.push(e);
    if (e > max) max = e;
  }
  const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const loud = blocks.filter((e) => lufs(e) > -70);
  const gate = mean(loud) * 0.1;
  return { max: Math.max(-120, lufs(max)), whole: Math.max(-120, lufs(mean(loud.filter((e) => e > gate)))) };
}
