/** The band: loads the notes, puts them on the air. Knows nothing of the piece. */
import { near, rng, type Inst, type Rng } from './notation.ts';
import table from './notes.json';

type Row = readonly [midi: number, start: number, length: number, gain: number, lag: number];
export type Load = (file: string) => Promise<ArrayBuffer>;
const NOTES = table.notes as unknown as Record<Inst | 'hands', readonly Row[]>, SHEETS = table.sheets as Record<Inst | 'hands', string>;

/**
 * How each one sits in the room. level and room in dB (room: how much of it comes back from the walls); dark: cutoff in Hz at full strength; key: how much the cutoff follows the pitch;
 * off: time constant of the damper; late: how unevenly it comes in, ms; draw: how late it is as a habit, ms; cents: how unsteady the pitch.
 */
interface Seat { level: number; room: number; dark: number; key: number; off: number; late: number; draw: number; cents: number; pan: number }
const SEATS: Record<Inst, Seat> = {
  piano: { level: .6, room: -13, dark: 2900, key: .35, off: .085, late: 8, draw: 0, cents: 2, pan: -.08 },
  vibes: { level: -3, room: -10, dark: 3600, key: .4, off: .2, late: 10, draw: 2, cents: 1.5, pan: .16 },
  zither: { level: -1, room: -12, dark: 4200, key: .3, off: .1, late: 9, draw: 0, cents: 3.5, pan: -.24 },
  bars: { level: -3.5, room: -9, dark: 7000, key: .2, off: .3, late: 9, draw: 0, cents: 2.5, pan: .3 },
  tin: { level: -4.8, room: -11, dark: 7500, key: .2, off: .12, late: 7, draw: -4, cents: 5, pan: .24 },
  reed: { level: -2, room: -10, dark: 2300, key: .3, off: .045, late: 14, draw: 6, cents: 3.5, pan: -.16 },
  horn: { level: -5, room: -3, dark: 2100, key: .3, off: .06, late: 18, draw: 22, cents: 4, pan: -.34 },
  pipe: { level: -5, room: -6, dark: 3600, key: .3, off: .05, late: 15, draw: 8, cents: 5, pan: .34 },
  fiddle: { level: -5.5, room: -7, dark: 2300, key: .3, off: .08, late: 18, draw: 10, cents: 5, pan: -.42 },
};
const BLOWN = new Set<Inst>(['reed', 'horn', 'pipe', 'fiddle']);
const dB = (v: number): number => 10 ** (v / 20);

export interface Played { inst: Inst; midi: number; /** audio time of the attack */ time: number; /** seconds */ len: number; vel: number; /** dB */ gain?: number; pan?: number; of?: string }

/** The recordings, once for all. */
export class Notes {
  private sheets = new Map<string, { buffer: AudioBuffer; shift: number }>(); private last = new Map<string, number>(); readonly missing: string[] = [];
  async fetch(ctx: BaseAudioContext, load: Load): Promise<void> {
    await Promise.all(Object.entries(SHEETS).map(async ([name, file]) => {
      try { const buffer = await ctx.decodeAudioData(await load(file)), d = buffer.getChannelData(0); let k = 0; const n = Math.min(d.length, Math.round(.2 * buffer.sampleRate)); for (let i = 0; i < n; i++) if (Math.abs(d[i]!) > Math.abs(d[k]!)) k = i; this.sheets.set(name, { buffer, shift: k / buffer.sampleRate - table.mark }); } // the mark at the beginning shows how much silence the decoder put in front
      catch { this.missing.push(name); }
    }));
  }
  /** Mostly the nearest recording, but not the same one twice if a neighbour will do: no two strokes are alike. */
  choose(inst: Inst | 'hands', midi: number, r: Rng): { buffer: AudioBuffer; start: number; length: number; gain: number; lag: number; rate: number } | null {
    const s = this.sheets.get(inst); if (!s) return null; const rows = NOTES[inst]; let near = Infinity; for (const n of rows) near = Math.min(near, Math.abs(n[0] - midi));
    const id = `${inst}${midi}`, before = this.last.get(id), can = rows.map((n, i) => i).filter(i => { const d = Math.abs(rows[i]![0] - midi); return d === near || (d <= 3.1 && d <= near + 3) || (inst === 'hands'); });
    const other = can.filter(i => i !== before), best = can.reduce((a, b) => Math.abs(rows[a]![0] - midi) <= Math.abs(rows[b]![0] - midi) ? a : b), i = before === best && other.length ? other[Math.floor(r() * other.length)]! : inst === 'hands' ? can[Math.floor(r() * can.length)]! : best; this.last.set(id, i);
    const n = rows[i]!, rate = inst === 'hands' ? 1 : 2 ** ((midi - n[0]) / 12); return { buffer: s.buffer, start: n[1] + s.shift, length: n[2], gain: n[3], lag: n[4] / rate, rate };
  }
}

/** Echo of a small panelled room: seven walls and shelves, then a short soft tail. Made by arithmetic, the same every time. */
function walls(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.round(.85 * sr), b = ctx.createBuffer(2, n, sr), first = [[6.8, .62], [10.9, -.5], [15.7, .46], [21.4, -.36], [28.3, .34], [36.9, -.25], [47.1, .2]] as const;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), r = rng(61 + c), low = new Float32Array(n), mid = new Float32Array(n); let l = 0, m = 0; const kl = 1 - Math.exp(-2 * Math.PI * 420 / sr), km = 1 - Math.exp(-2 * Math.PI * 2100 / sr);
    for (let i = 0; i < n; i++) { const w = r() * 2 - 1; l += kl * (w - l); m += km * (w - m); low[i] = l; mid[i] = m - l; }
    for (let i = 0; i < n; i++) { const t = i / sr, rise = 1 - Math.exp(-t / .014); d[i] = rise * (low[i]! * 1.5 * Math.exp(-6.9 * t / .62) + mid[i]! * .8 * Math.exp(-6.9 * t / .46)); }
    for (const [ms, g] of first) { const at = Math.round((ms * (c ? 1.07 : 1) + (r() - .5)) / 1000 * sr), w = Math.round(.00018 * sr) + 2; for (let i = 0; i < w * 4; i++) if (at + i < n) d[at + i]! += g * .55 * Math.exp(-i / w) * (c ? .92 : 1); }
    let e = 0; for (let i = 0; i < n; i++) e += d[i]! * d[i]!; const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i]! *= k * Math.min(1, (n - i) / (.1 * sr));
  } return b;
}

/** One way from the players to the ear. After a cut it is thrown away together with everything still in it. */
export class Hall {
  readonly gate: GainNode; readonly dry: GainNode; readonly wet: GainNode; private static echo = new WeakMap<BaseAudioContext, AudioBuffer>();
  constructor(readonly ctx: BaseAudioContext, out: AudioNode) {
    this.gate = ctx.createGain(); this.dry = ctx.createGain(); this.wet = ctx.createGain(); let e = Hall.echo.get(ctx); if (!e) { e = walls(ctx); Hall.echo.set(ctx, e); }
    const c = ctx.createConvolver(); c.normalize = false; c.buffer = e; const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 130; this.wet.connect(h).connect(c).connect(this.gate); this.dry.connect(this.gate); this.gate.connect(out);
  }
}
/** A set of players that can be faded as one. */
export class Take {
  readonly level: GainNode; private echo: GainNode; private seats = new Map<Inst, { dry: AudioNode }>(); private live = new Set<AudioBufferSourceNode>(); ending = Infinity;
  constructor(private hall: Hall, private notes: Notes, private r: Rng, dbLevel: number, private log?: (n: Played) => void | false) { const c = hall.ctx; this.level = c.createGain(); this.echo = c.createGain(); this.level.gain.value = this.echo.gain.value = dB(dbLevel); this.level.connect(hall.dry); this.echo.connect(hall.wet); }
  private seat(inst: Inst): AudioNode { let s = this.seats.get(inst); if (!s) { const c = this.hall.ctx, q = SEATS[inst], g = c.createGain(), e = c.createGain(); g.gain.value = dB(q.level); e.gain.value = dB(q.room); g.connect(this.level); g.connect(e).connect(this.echo); s = { dry: g }; this.seats.set(inst, s); } return s.dry; }
  play(n: Played): void {
    const c = this.hall.ctx, q = SEATS[n.inst], r = this.r, cents = near(r) * q.cents * .6, s = this.notes.choose(n.inst, n.midi, r); if (this.log?.(n) === false || !s) return;
    const rate = s.rate * 2 ** (cents / 1200), at = Math.max(c.currentTime, n.time + (q.draw + near(r) * q.late * .6) / 1000 - Math.min(.09, s.lag)), v = Math.max(.08, Math.min(1, n.vel)), lasts = s.length / rate, end = Math.min(lasts, n.len + s.lag);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), top = s.gain * v ** 1.55 * dB(n.gain ?? 0); src.buffer = s.buffer; src.playbackRate.value = rate;
    f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = Math.min(16000, q.dark * 2 ** ((n.midi - 64) / 12 * q.key) * 2 ** ((v - .8) * 2.4)); p.pan.value = Math.max(-1, Math.min(1, q.pan + (n.pan ?? 0) * .5 + near(r) * .015));
    if (BLOWN.has(n.inst)) { const m = Math.min(end * .45, .7); g.gain.setValueAtTime(top * .8, at); g.gain.linearRampToValueAtTime(top, at + m); g.gain.linearRampToValueAtTime(top * .72, at + Math.max(m + .01, end)); if (n.inst === 'pipe') { src.detune.setValueAtTime(-38, at); src.detune.setTargetAtTime(0, at + .01, .035); } } else g.gain.setValueAtTime(top, at); // a breath swells and sinks; a whistle finds its note from below
    if (end < lasts - .05) g.gain.setTargetAtTime(0, at + Math.max(.03, end), q.off); src.connect(f).connect(g).connect(p).connect(this.seat(n.inst)); src.start(at, Math.max(0, s.start), lasts * rate); src.stop(at + Math.min(lasts, end + q.off * 9)); this.live.add(src); src.onended = () => { this.live.delete(src); p.disconnect(); };
    if (n.inst === 'piano' && end < lasts - .3 && r() < .4) this.finger(at + end, v);
  }
  /** A key comes up, a damper settles. */
  private finger(at: number, v: number): void { const c = this.hall.ctx, s = this.notes.choose('hands', 0, this.r); if (!s) return; const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = .3; src.buffer = s.buffer; src.playbackRate.value = .8 + this.r() * .3; g.gain.value = s.gain * (.3 + .5 * this.r()) * (.5 + .5 * v); src.connect(f).connect(g).connect(this.seat('piano')); src.start(at, Math.max(0, s.start), s.length); this.live.add(src); src.onended = () => { this.live.delete(src); g.disconnect(); }; }
  fade(seconds: number): void { const t = this.hall.ctx.currentTime; if (t + seconds >= this.ending) return; this.ending = t + seconds; for (const g of [this.level.gain, this.echo.gain]) { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.setTargetAtTime(0, t, seconds / 6); g.setValueAtTime(0, t + seconds); } for (const s of this.live) try { s.stop(t + seconds + .05); } catch { /* has not begun or is over */ } }
  /** Nothing of this can be heard after `seconds`. */
  stop(seconds: number): void { const t = this.hall.ctx.currentTime + seconds; this.ending = Math.min(this.ending, t); for (const s of this.live) try { s.stop(t); } catch { /* over */ } }
  get silent(): boolean { return this.live.size === 0; }
  drop(): void { this.level.disconnect(); this.echo.disconnect(); }
}
