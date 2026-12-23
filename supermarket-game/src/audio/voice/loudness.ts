/** How loud a short sound is, in LUFS: the needle of a sound level meter set to "fast", at its loudest moment. The same rule as in art/sound/lib/measure.py. */
import { VOICE_RATE } from './synth';

type Filter = readonly [number, number, number, number, number];

/** The two filters of ITU-R BS.1770: how ears weigh high and low tones. */
function weighting(): [Filter, Filter] {
  let k = Math.tan((Math.PI * 1681.974450955533) / VOICE_RATE);
  let q = 0.7071752369554196;
  const vh = 10 ** (3.999843853973347 / 20);
  const vb = vh ** 0.4996667741545416;
  let a0 = 1 + k / q + k * k;
  const shelf: Filter = [(vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  k = Math.tan((Math.PI * 38.13547087602444) / VOICE_RATE);
  q = 0.5003270373238773;
  a0 = 1 + k / q + k * k;
  return [shelf, [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0]];
}
const FILTERS = weighting();
const FAST = Math.exp(-1 / (0.125 * VOICE_RATE));

export function loudest(samples: Float32Array): number {
  const [[a, b, c, d, e], [f, g, h, i, j]] = FILTERS;
  let [x1, x2, y1, y2, z1, z2, needle, most] = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let n = 0; n < samples.length; n++) {
    const x = samples[n] as number;
    const y = a * x + b * x1 + c * x2 - d * y1 - e * y2;
    const z = f * y + g * y1 + h * y2 - i * z1 - j * z2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    z2 = z1;
    z1 = z;
    needle = needle * FAST + z * z * (1 - FAST);
    if (needle > most) most = needle;
  }
  return -0.691 + 10 * Math.log10(Math.max(most, 1e-12));
}
