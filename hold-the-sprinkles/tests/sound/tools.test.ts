// The tools by ear (docs/SPEC.md, "In the hand": "Each tool has its own silhouette, colour accent and sound
// so that the player knows what they are holding without reading"; M6-5). Each tool is used through the
// game's own sound path (audio/sfx.ts) with a recording engine; what it plays is its sound. Then the sound
// bank is rendered offline (audio/synth.ts) and the tools' sounds compared by where their energy lies.

import { describe, expect, it } from 'vitest';
import type { AudioEngine, LoopHandle } from '../../src/audio/engine.ts';
import { cueOf } from '../../src/audio/cues.ts';
import { Sfx } from '../../src/audio/sfx.ts';
import { SAMPLE_RATE, buildAll, type SoundName } from '../../src/audio/synth.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { BTN_USE, SRC_BRUSH, SRC_RIDE, SRC_SCRAPER, SRC_VAC, type Sim } from '../../src/sim/state.ts';
import { newSim } from '../rules/helpers.ts';

/**
 * What each tool's use sounds like: every one-shot played and every loop left running above silence, apart
 * from the ambience bus (the room's hum runs under everything while the world does: no tool's sound).
 */
function heard(use: (sfx: Sfx, sim: Sim) => void): string[] {
  const played: string[] = [];
  const loops: { name: string; gain: number; stopped: boolean }[] = [];
  const fake = {
    play: (name: string) => void played.push(name),
    loop: (name: string): LoopHandle => {
      const l = { name, gain: 0, stopped: false };
      loops.push(l);
      return { setGain: (g) => void (l.gain = g), setRate: () => undefined, stop: () => void (l.stopped = true) };
    },
  } as unknown as AudioEngine;
  const sfx = new Sfx(fake);
  const sim = newSim();
  sfx.frame(sim, 0.1, true);
  use(sfx, sim);
  return [...new Set([...played, ...loops.filter((l) => !l.stopped && l.gain > 0).map((l) => l.name)])].filter((n) => cueOf(n).bus !== 'ambience').sort();
}

/** Ten frames of a tool at work: `src`'s count of sprinkles taken rises `per` a frame. */
const working = (tool: number, src: number, per: number, held = false) => (sfx: Sfx, sim: Sim) => {
  const p = sim.s.p;
  p.tool = tool;
  if (held) p.prevButtons = BTN_USE;
  for (let i = 0; i < 10; i++) {
    if (src >= 0) sim.s.removedBy[src] += per;
    sfx.frame(sim, 0.1, true);
  }
};

const USES: [string, (sfx: Sfx, sim: Sim) => void][] = [
  ['tweezers', (sfx, sim) => sfx.event({ t: 'pluck', cell: 0, slot: 0, u: 0, v: 0, zone: 1, variant: 0, index: 0, toPouch: true }, sim)],
  ['brush', working(TOOL_BRUSH, SRC_BRUSH, 3)],
  ['scraper', working(TOOL_SCRAPER, SRC_SCRAPER, 30)],
  ['vac', working(TOOL_VAC, SRC_VAC, 80, true)],
  ['glazier', working(TOOL_RIDE, SRC_RIDE, 300)],
  ['remote', (sfx, sim) => sfx.event({ t: 'gust', u: 0, v: 0, yaw: 0, len: 30, wid: 6, run: 30 }, sim)],
  ['fork', (sfx) => sfx.forkTick(0.5)],
];

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k);
        const s = Math.sin(a * k);
        const h = i + k + len / 2;
        const xr = re[h] * c - im[h] * s;
        const xi = re[h] * s + im[h] * c;
        re[h] = re[i + k] - xr;
        im[h] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

/** Half-octave bands from 62.5 Hz to 16 kHz. */
const BANDS = 16;

/** The share of a sound's energy in each band, over the whole sound. */
function profile(buf: Float32Array): number[] {
  const N = 2048;
  const p = new Array<number>(BANDS).fill(0);
  for (let o = 0; o + N <= buf.length; o += N / 2) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = buf[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const b = Math.floor(2 * Math.log2((k * SAMPLE_RATE) / N / 62.5));
      if (b >= 0 && b < BANDS) p[b] += re[k] * re[k] + im[k] * im[k];
    }
  }
  const total = p.reduce((a, x) => a + x, 0);
  return p.map((x) => x / total);
}

describe('the tools by ear', () => {
  const sounds = new Map(USES.map(([n, use]) => [n, heard(use)]));

  it('gives every tool its own sound on use, and no two tools the same one', () => {
    // nothing plays for a tool merely held at rest on foot
    expect(heard(working(TOOL_TWEEZERS, -1, 0))).toEqual([]);
    expect(heard(working(TOOL_FAN, -1, 0))).toEqual([]);
    const owner = new Map<string, string>();
    for (const [n, names] of sounds) {
      expect(names.length, `${n} is silent`).toBeGreaterThan(0);
      for (const name of names) {
        const key = name.startsWith('tick') ? 'tick' : name;
        expect(owner.get(key) ?? n, `${key} is ${owner.get(key)}'s and ${n}'s`).toBe(n);
        owner.set(key, n);
      }
    }
    expect(Object.fromEntries(sounds)).toEqual({
      tweezers: ['tick0'],
      brush: ['brush'],
      scraper: ['scrape'],
      vac: ['vac', 'vacMotor'],
      glazier: ['deck', 'engine'],
      remote: ['gust'],
      fork: ['dowse'],
    });
  });

  it("keeps the tools' sounds apart: no two share more than 60% of their energy across the spectrum", () => {
    const bank = buildAll();
    const mix = (names: string[]): Float32Array => {
      const bufs = names.map((n) => bank.get(n as SoundName)!);
      const out = new Float32Array(Math.max(...bufs.map((b) => b.length)));
      for (const b of bufs) for (let i = 0; i < b.length; i++) out[i] += b[i] / bufs.length;
      return out;
    };
    const prof = [...sounds].map(([n, names]) => [n, profile(mix(names))] as const);
    for (let i = 0; i < prof.length; i++) {
      for (let j = i + 1; j < prof.length; j++) {
        // the share of energy the two do not have in common (total variation between the two profiles)
        const apart = 0.5 * prof[i][1].reduce((a, x, k) => a + Math.abs(x - prof[j][1][k]), 0);
        expect(apart, `${prof[i][0]} and ${prof[j][0]}`).toBeGreaterThanOrEqual(0.4);
      }
    }
  });
});
