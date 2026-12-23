/** The way from a sound to the loudspeaker: buses, the small room around everything, the limiter at the end. */
import type { Bus } from './types.ts';

const db = (d: number) => 10 ** (d / 20);
export const mulberry = (s: number) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** The office as an impulse response: 7 by 5 by 3 m of wood, paper and coats. Early knocks from the walls, then a tail that gets darker, gone after a third of a second. */
export function roomResponse(ctx: BaseAudioContext, seconds = .38): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.round(seconds * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const r = mulberry(1926 + c), o = b.getChannelData(c); let low = 0, last = 0, energy = 0;
    for (const [ms, g] of [[7.1, .8], [11.3, -.55], [16.7, .5], [23.9, -.38], [31.7, .3], [43.1, -.2]] as const) { const at = Math.round((ms + c * (.6 + ms * .02)) * sr / 1000); for (let i = 0; i < 24 && at + i < n; i++) o[at + i]! += g * Math.exp(-i / 5) * (i ? r() * 2 - 1 : 1); }
    for (let i = Math.round(.006 * sr); i < n; i++) { const t = i / sr; o[i]! += (r() * 2 - 1) * .3 * Math.min(1, t / .02) * Math.exp(-6.9 * t / .3); }
    for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-2 * Math.PI * (6500 * Math.exp(-t / .09) + 900) / sr); low += k * (o[i]! - low); const v = low - last * .985; last += (low - last) * .02; o[i] = v * Math.min(1, (n - i) / (.03 * sr)); energy += o[i]! ** 2; }
    for (let i = 0; i < n; i++) o[i]! /= Math.sqrt(energy);
  }
  return b;
}

/** Leaves everything up to -2 dB alone and bends the rest, so that nothing ever passes -0.3 dB. */
function lastResort(): Float32Array<ArrayBuffer> { const n = 4097, c = new Float32Array(n), knee = .794, top = .966; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } return c; }

const WET: Record<Exclude<Bus, 'all'>, number> = { hands: db(-13), room: db(-20), music: 0 };
const THRESHOLD = -4, RATIO = 10;

export class Mix {
  readonly in: Record<Exclude<Bus, 'all'>, GainNode>;
  /** Pressed down for a moment while the stamp falls. Only the room goes through it. */
  readonly duck: GainNode;
  private sum: GainNode; private set: Record<Bus, number> = { all: 1, hands: 1, room: 1, music: 1 };
  constructor(readonly ctx: BaseAudioContext, volumes: Record<Bus, number>) {
    const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.sum = gain(1); this.duck = gain(1);
    const wall = ctx.createConvolver(); wall.normalize = false; wall.buffer = roomResponse(ctx); wall.connect(this.sum);
    this.in = { hands: gain(1), room: gain(1), music: gain(1) };
    this.in.hands.connect(this.sum); this.in.music.connect(this.sum); this.in.room.connect(this.duck).connect(this.sum);
    for (const [from, amount] of [[this.in.hands, WET.hands], [this.duck, WET.room]] as const) from.connect(gain(amount)).connect(wall);
    const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = THRESHOLD; squeeze.knee.value = 0; squeeze.ratio.value = RATIO; squeeze.attack.value = .002; squeeze.release.value = .14;
    // A compressor of a browser makes everything louder again by a fixed amount, 0.6 of what it takes from full level. Undone here; half the scale for the curve of the last stage.
    const stop = ctx.createWaveShaper(); stop.curve = lastResort();
    this.sum.connect(squeeze).connect(gain(db(.6 * THRESHOLD * (1 - 1 / RATIO)) / 2)).connect(stop).connect(ctx.destination);
    for (const b of Object.keys(volumes) as Bus[]) this.volume(b, volumes[b], true);
  }
  /** The slider is squared: the middle of it sounds like half. */
  volume(bus: Bus, v: number, now = false) {
    const g = Math.max(0, Math.min(1, v)) ** 2, p = bus === 'all' ? this.sum.gain : this.in[bus].gain; if (this.set[bus] === g) return; this.set[bus] = g;
    p.cancelScheduledValues(this.ctx.currentTime); if (now) p.value = g; else p.setTargetAtTime(g, this.ctx.currentTime, .03);
  }
  under(at: number) { const g = this.duck.gain; g.cancelScheduledValues(at); g.setTargetAtTime(.35, at, .012); g.setTargetAtTime(1, at + .25, .2); }
}
