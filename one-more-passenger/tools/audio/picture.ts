import { INK, PAPER, PINK, SUNFLOWER, TOMATO, css, mix, rgb } from '../../src/render/palette.ts';
import { spectrum } from './analysis.ts';

/** Waveform above, spectrogram below (50 Hz to 16 kHz, equal height per octave, 75 dB from paper to ink). */
export function draw(
  g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, ch: readonly Float32Array[], sr: number, title: string, sub: string,
  marks: readonly number[] = [],
): void {
  const n = ch[0]!.length, dur = n / sr;
  const left = 34, top = 30, wave = Math.round((h - top - 18) * 0.26), gap = 5;
  const W = w - left - 6, H = h - top - 18 - wave - gap, sx = x0 + left, sy = y0 + top + wave + gap;
  g.fillStyle = css(PAPER);
  g.fillRect(x0, y0, w, h);
  g.fillStyle = css(INK);
  g.font = 'bold 12px sans-serif';
  g.fillText(title, x0 + 6, y0 + 13, w - 12);
  g.font = '10px sans-serif';
  g.fillText(sub, x0 + 6, y0 + 26, w - 12);

  const mid = y0 + top + wave / 2;
  g.fillStyle = css(mix(PAPER, INK, 0.08));
  g.fillRect(sx, y0 + top, W, wave);
  ch.forEach((x, c) => {
    g.fillStyle = css(c === 0 ? INK : TOMATO);
    g.globalAlpha = c === 0 ? 1 : 0.55;
    for (let px = 0; px < W; px++) {
      let lo = 0, hi = 0;
      for (let i = Math.floor((px / W) * n); i < Math.floor(((px + 1) / W) * n); i++) {
        const v = x[i]!;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      g.fillRect(sx + px, mid - (hi * wave) / 2, 1, Math.max(1, ((hi - lo) * wave) / 2));
    }
  });
  g.globalAlpha = 1;

  const mono = new Float32Array(n);
  for (const x of ch) for (let i = 0; i < n; i++) mono[i]! += x[i]! / ch.length;
  // Short sounds need a short window to show how they move, long ones a long window to show their notes.
  const win = Math.round(sr * (dur < 0.5 ? 0.009 : dur < 1.6 ? 0.018 : 0.03)), size = 4096;
  const lo = 50, hi = 16000, ramp = [PAPER, SUNFLOWER, PINK, TOMATO, INK].map(rgb);
  const img = g.createImageData(W, H);
  const cols: Float32Array[] = [];
  let max = -200;
  for (let px = 0; px < W; px++) {
    const s = spectrum(mono, ((px + 0.5) / W) * n, win, size);
    cols.push(s);
    for (const v of s) if (v > max) max = v;
  }
  for (let py = 0; py < H; py++) {
    const f0 = lo * (hi / lo) ** (1 - (py + 1) / H), f1 = lo * (hi / lo) ** (1 - py / H);
    const b0 = Math.min(size / 2 - 1, Math.floor((f0 * size) / sr)), b1 = Math.min(size / 2 - 1, Math.max(b0, Math.floor((f1 * size) / sr)));
    for (let px = 0; px < W; px++) {
      let v = -200;
      for (let b = b0; b <= b1; b++) v = Math.max(v, cols[px]![b]!);
      const t = Math.min(0.9999, Math.max(0, 1 + (v - max) / 75)) * (ramp.length - 1), k = t | 0, p = (py * W + px) * 4;
      for (let c = 0; c < 3; c++) img.data[p + c] = 255 * (ramp[k]![c]! + (ramp[k + 1]![c]! - ramp[k]![c]!) * (t - k));
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, sx, sy);

  g.font = '9px sans-serif';
  g.textAlign = 'right';
  for (const f of [100, 200, 500, 1000, 2000, 5000, 10000]) {
    const y = sy + H * (1 - Math.log(f / lo) / Math.log(hi / lo));
    g.fillStyle = css(INK);
    g.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, sx - 3, y + 3);
    g.globalAlpha = 0.25;
    g.fillRect(sx, y, W, 1);
    g.globalAlpha = 1;
  }
  const step = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].find((s) => (s / dur) * W > 44) ?? 20;
  g.textAlign = 'center';
  for (let t = 0; t < dur - step * 0.3; t += step) g.fillText(t < 1 && step < 0.5 ? `${Math.round(t * 1000)} ms` : `${+t.toFixed(1)} s`, sx + Math.max(8, (t / dur) * W), y0 + h - 6);
  g.textAlign = 'left';
  for (const m of marks) g.fillRect(sx + (m / dur) * W, y0 + top, 1, wave);
}
