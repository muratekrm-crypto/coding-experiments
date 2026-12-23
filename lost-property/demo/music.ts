/**
 * A page to hear all the music, and the bench on which it is measured (demo/music.steps.mjs).
 *   node tools/demo.mjs music --serve      then open the address that it prints
 */
import { asCue, createMusic, IDS, type Music, type Played, type PhraseId, type Mood } from '../src/audio/music/index.ts';
import { PHRASES } from '../src/audio/music/piece.ts';
import type { Cue } from '../src/audio/types.ts';

const load = async (f: string): Promise<ArrayBuffer> => { const r = await fetch('assets/audio/music/' + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.arrayBuffer(); };
const SR = 44100;

// ───────────────────────────────────────────────────────────── the bench
export interface Result { left: Float32Array; right: Float32Array; notes: Played[]; marks: Record<string, number> }
type Act = [time: number, what: string, ...args: unknown[]];
let last: Result | null = null;
/** Renders without waiting. script: what the host would call, and when. only: these parts, the others are silent. */
async function render(seconds: number, script: Act[], seed = 1, only?: string[]): Promise<{ notes: Played[]; marks: Record<string, number> }> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * SR), SR), notes: Played[] = [], marks: Record<string, number> = {}, music = createMusic(ctx, ctx.destination, load, { seed, onNote: n => { if (only && !only.includes(n.of ?? '')) return false; notes.push({ ...n }); return undefined; } }); await music.ready;
  const times = new Set<number>(), taken = new Set<number>(), acts = [...script].sort((a, b) => a[0] - b[0]), due = (t: number): void => { while (acts.length && acts[0]![0] <= t + 1e-4) { const [, what, ...args] = acts.shift()!; marks[what] = ctx.currentTime; if (what === 'cutMiddle') { let c = ctx.currentTime + music.toMiddle(); while (taken.has(Math.ceil(c * SR / 128))) c += 128 / SR; void ctx.suspend(c).then(() => { marks['cut'] = ctx.currentTime; music.cut(); void ctx.resume(); }); } else (music as unknown as Record<string, (...a: unknown[]) => void>)[what]!(...args); } music.tick(1); };
  due(0); for (let t = .25; t < seconds; t += .25) times.add(t); for (const [t] of script) if (t > 0) times.add(t); for (const t of [...times].sort((a, b) => a - b)) { const q = Math.ceil(t * SR / 128 - 1e-6); if (t >= seconds || taken.has(q)) continue; taken.add(q); void ctx.suspend(t).then(() => { due(t); void ctx.resume(); }); }
  const b = await ctx.startRendering(); last = { left: b.getChannelData(0), right: b.getChannelData(1), notes, marks }; return { notes, marks };
}
/** K-weighting of ITU-R BS.1770. */
function kWeight(x: Float32Array): Float32Array {
  const run = (v: Float32Array, b: number[], a: number[]): Float32Array => { const y = new Float32Array(v.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < v.length; i++) { const u = v[i]!, o = b[0]! * u + b[1]! * x1 + b[2]! * x2 - a[0]! * y1 - a[1]! * y2; x2 = x1; x1 = u; y2 = y1; y1 = o; y[i] = o; } return y; };
  let K = Math.tan(Math.PI * 1681.974450955533 / SR), Q = .7071752369554196; const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** .4996667741545416; let n = 1 + K / Q + K * K; const y = run(x, [(Vh + Vb * K / Q + K * K) / n, 2 * (K * K - Vh) / n, (Vh - Vb * K / Q + K * K) / n], [2 * (K * K - 1) / n, (1 - K / Q + K * K) / n]);
  K = Math.tan(Math.PI * 38.13547087602444 / SR); Q = .5003270373238773; n = 1 + K / Q + K * K; return run(y, [1, -2, 1], [2 * (K * K - 1) / n, (1 - K / Q + K * K) / n]);
}
interface Loud { peak: number; /** gated, whole */ lufs: number; /** loudest three seconds */ short: number; /** every second: three seconds round it */ curve: number[] }
function measure(from = 0, to = Infinity): Loud {
  const cut = (x: Float32Array): Float32Array => x.subarray(Math.round(from * SR), Math.min(x.length, Math.round(Math.min(to, 1e6) * SR))), l = cut(last!.left), r = cut(last!.right); let peak = 0; for (const x of [l, r]) for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]!); if (a > peak) peak = a; }
  const kl = kWeight(l), kr = kWeight(r), hop = SR / 10, e: number[] = []; for (let i = 0; i + hop <= kl.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j++) s += kl[j]! ** 2 + kr[j]! ** 2; e.push(s / hop); }
  const L = (p: number): number => -.691 + 10 * Math.log10(p + 1e-12), mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / (a.length || 1), blocks: number[] = []; for (let i = 0; i + 4 <= e.length; i++) blocks.push(mean(e.slice(i, i + 4)));
  let on = blocks.filter(p => L(p) > -70); const g = L(mean(on)) - 10; on = on.filter(p => L(p) > g); const curve: number[] = []; for (let i = 0; i < e.length; i += 10) curve.push(Math.round(L(mean(e.slice(Math.max(0, i - 15), i + 15))) * 10) / 10); return { peak: 20 * Math.log10(peak + 1e-9), lufs: L(mean(on)), short: Math.max(...curve), curve };
}
/** Highest sample in a window, in dB. */
const top = (from: number, to: number): number => { let m = 0; for (const x of [last!.left, last!.right]) for (let i = Math.round(from * SR); i < Math.min(x.length, Math.round(to * SR)); i++) m = Math.max(m, Math.abs(x[i]!)); return 20 * Math.log10(m + 1e-9); };
/** 16-bit stereo wav as base64, for files and spectrograms. */
function wav(from = 0, to = Infinity, gain = 1): string {
  const a = Math.round(from * SR), b = Math.min(last!.left.length, Math.round(Math.min(to, 1e6) * SR)), n = b - a, u = new Uint8Array(44 + n * 4), d = new DataView(u.buffer), s = (o: number, t: string): void => { for (let i = 0; i < t.length; i++) u[o + i] = t.charCodeAt(i); }; s(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, SR, true); d.setUint32(28, SR * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); s(36, 'data'); d.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { d.setInt16(44 + i * 4, Math.max(-1, Math.min(1, last!.left[a + i]! * gain)) * 32767, true); d.setInt16(46 + i * 4, Math.max(-1, Math.min(1, last!.right[a + i]! * gain)) * 32767, true); } let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t);
}
/** Is there a stretch of `win` seconds that comes back? Highest correlation of any window with any other place, at 1 kHz. */
function returns(win = 4): { best: number; at: number; again: number; windows: number } {
  const q = 44, n = Math.floor(last!.left.length / q), x = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < q; j++) s += last!.left[i * q + j]! + last!.right[i * q + j]!; x[i] = s; } const rate = SR / q, w = Math.round(win * rate); let N = 1; while (N < n + w) N <<= 1;
  const fft = (re: Float64Array, im: Float64Array, back: boolean): void => { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } } for (let l = 2; l <= N; l <<= 1) { const a = (back ? 1 : -1) * 2 * Math.PI / l, h = l / 2, c = new Float64Array(h), s = new Float64Array(h); for (let k = 0; k < h; k++) { c[k] = Math.cos(a * k); s[k] = Math.sin(a * k); } for (let i = 0; i < N; i += l) for (let k = 0; k < h; k++) { const p = i + k, z = p + h, u = re[z]! * c[k]! - im[z]! * s[k]!, v = re[z]! * s[k]! + im[z]! * c[k]!; re[z] = re[p]! - u; im[z] = im[p]! - v; re[p]! += u; im[p]! += v; } } };
  const R = new Float64Array(N), I = new Float64Array(N); R.set(x); fft(R, I, false); const e = new Float64Array(n + 1); for (let i = 0; i < n; i++) e[i + 1] = e[i]! + x[i]! ** 2; const loud = e[n]! / n * .5; let best = 0, at = 0, again = 0, windows = 0;
  for (let a = 0; a + w < n; a += w) { const ea = e[a + w]! - e[a]!; if (ea / w < loud) continue; windows++; const r = new Float64Array(N), i2 = new Float64Array(N); for (let i = 0; i < w; i++) r[i] = x[a + i]!; fft(r, i2, false); for (let i = 0; i < N; i++) { const p = R[i]! * r[i]! + I[i]! * i2[i]!, s = I[i]! * r[i]! - R[i]! * i2[i]!; r[i] = p; i2[i] = s; } fft(r, i2, true); for (let i = 0; i + w < n; i++) { if (Math.abs(i - a) < w) continue; const eb = e[i + w]! - e[i]!; if (eb / w < loud * .2) continue; const c = Math.abs(r[i]! / N) / Math.sqrt(ea * eb); if (c > best) { best = c; at = a / rate; again = i / rate; } } }
  return { best, at, again, windows };
}
/** One sheet cannot be loaded: the others play. */
async function lost(): Promise<{ ok: boolean; text: string }> { const ctx = new OfflineAudioContext(2, 12 * SR, SR); let n = 0; const m = createMusic(ctx, ctx.destination, f => f === 'vibes.mp3' ? Promise.reject(new Error('gone')) : load(f), { onNote: () => { n++; } }); m.gather(IDS); await m.ready; m.tick(12); const b = await ctx.startRendering(), d = b.getChannelData(0); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); return { ok: n > 20 && p > .02, text: `${n} notes, peak ${(20 * Math.log10(p)).toFixed(1)} dB` }; }
/** The way the sound engine starts and stops it. */
async function cue(): Promise<{ notes: number; peak: number; after: number }> { const ctx = new OfflineAudioContext(1, 12 * SR, SR); let n = 0, m: Music | null = null; const c: Cue = asCue(load, x => { m = x; }, { onNote: () => { n++; } }), run = c.start(ctx, ctx.destination, 0); const got = m as Music | null; got!.title(); await got!.ready; got!.tick(6); void ctx.suspend(6).then(() => { run.stop(8); void ctx.resume(); }); const d = (await ctx.startRendering()).getChannelData(0), top = (a: number, b: number): number => d.subarray(a * SR, b * SR).reduce((q, v) => Math.max(q, Math.abs(v)), 0); return { notes: n, peak: top(0, 6), after: top(9, 12) }; }
Object.assign(window, { bench: { cue, render, measure, curve: () => measure().curve, top, wav, returns, lost, IDS } });

// ───────────────────────────────────────────────────────────── the page
let music: Music | null = null, ctx: AudioContext | null = null; const on = (): Music => { if (!music) { ctx = new AudioContext(); music = createMusic(ctx, ctx.destination, load, { seed: Date.now() % 1e6 }); setInterval(() => { music!.tick(1.5); const n = music!.now; status.textContent = `${n.programme}${n.playing ? `, ${n.label}, bar ${n.bar}` : ', silence'}${together.size ? ` · together: ${[...together].join(', ')}` : ''}`; }, 200); } void ctx!.resume(); return music; };
const together = new Set<PhraseId>(), css = document.createElement('style'); css.textContent = 'body{background:#1d2426;color:#e9e0c9;font:17px/1.5 Georgia,serif;padding:28px 40px;box-sizing:border-box}h2{font-size:18px;font-weight:normal;margin:22px 0 6px;color:#c9a86a}button{font:inherit;background:#2c3a3d;color:inherit;border:1px solid #55686b;padding:5px 12px;margin:3px}button:hover{background:#3b4d50}button.in{background:#c9a86a;color:#1d2426}p{margin:4px 0;max-width:1000px}'; document.head.append(css);
const status = document.createElement('p'); const row = (title: string, items: [string, (b: HTMLButtonElement) => void][]): void => { const h = document.createElement('h2'); h.textContent = title; document.body.append(h); for (const [t, f] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => f(b); document.body.append(b); } };
document.body.append(status); status.textContent = 'silence';
const M = (t: string, m: Mood): [string, () => void] => [t, () => { on().quiet(); on().fade(.4); on().mood(m); }];
row('Days (each begins after a few seconds, then plays, then leaves one to three minutes of silence)', [M('day 1, morning', { day: 1, hour: 9 }), M('day 1, noon', { day: 1, hour: 13 }), M('day 1, evening', { day: 1, hour: 18 }), M('day 2, morning', { day: 2, hour: 9 }), M('day 3, morning', { day: 3, hour: 9 }), M('day 4, rain', { day: 4, hour: 17, weather: 'rain' }), M('day 5, fog', { day: 5, hour: 10, weather: 'fog' }), M('day 8, evening', { day: 8, hour: 19 }), M('nobody comes', { day: 10, hour: 14, empty: true }), M('Sunday', { day: 1, hour: 11, sunday: true })]);
row('Title and credits', [['title', () => on().title()], ['credits', () => on().credits()]]);
row('One phrase alone', IDS.map(id => [id, () => on().phrase(id)]));
row('Put them together, in any order', IDS.map(id => [id, b => { together.add(id); b.classList.add('in'); on().gather([id]); }]));
row('The whole piece', [['run', () => on().run()], ['cut', () => { on().cut(); together.clear(); document.querySelectorAll('.in').forEach(b => b.classList.remove('in')); }], ['cut in the middle of a bar', () => { const m = on(), t = ctx!.currentTime + m.toMiddle(); const f = (): void => { if (ctx!.currentTime >= t - .004) m.cut(); else setTimeout(f, 2); }; f(); }], ['fade in five seconds', () => on().fade(5)], ['quiet', () => on().quiet()]]);
const p = document.createElement('p'); p.textContent = `The phrases: ${IDS.map(id => `${id} ${PHRASES[id].text.replace(/[|]/g, '').replace(/[:,][\d.]+[!p]?/g, '').replace(/\s+/g, ' ')}`).join(' · ')}`; document.body.append(p);
