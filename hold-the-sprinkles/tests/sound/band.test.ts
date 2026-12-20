// Verification layer 10, music half (VER-046; docs/SPEC.md, "Sound and music"):
// the jukebox's band is rendered offline in Node exactly as the browser plays
// it (the same composer, kit and tape; only the audio clock is missing), ten
// minutes at each level of progress that brings in a part, and checked: not
// silent, no clipping, no constant offset, as long as intended, at a tempo
// heard in the onsets of 70 to 84 beats a minute, bars joined without a click.
// An hour of each level is composed and checked for a stretch that comes back
// note for note. A part coming in is checked to come in gently.

import { describe, expect, it } from 'vitest';
import { MOODS, type LayerId, type MoodRow } from '../../src/content/music.ts';
import { KitBuilder, buildKit } from '../../src/audio/kit.ts';
import { Composer, FADE_BARS, OVERLAP, renderBand, type BandProgress, type BarScore, type Inst } from '../../src/audio/band.ts';
import { PEAK_LIMIT } from '../../src/audio/synth.ts';

const SR = 48_000;
const kit = buildKit();
const db = (v: number): number => 20 * Math.log10(Math.max(v, 1e-12));
const mean = (a: readonly number[]): number => a.reduce((x, y) => x + y, 0) / a.length;

/** Seconds in one of a row's bars. */
const barSecs = (row: MoodRow): number => 240 / row.bpm;

/** The levels of progress at which a part comes in (zones certified), and the last with the party's new records. */
function levels(row: MoodRow): { name: string; p: BandProgress }[] {
  const zones = [...new Set(row.layers.map((l) => l.zones))].sort((a, b) => a - b);
  const out = zones.map((z) => ({ name: `zones ${z} (${row.layers.filter((l) => l.zones <= z).map((l) => l.id).join(', ')})`, p: { zones: z, records: false } }));
  const top = zones[zones.length - 1];
  out.push({ name: `zones ${top} and the new records`, p: { zones: top, records: true } });
  return out;
}

/** RMS of each bar. */
function barRms(x: Float32Array, barFrames: number, bars: number): number[] {
  const out: number[] = [];
  for (let b = 0; b < bars; b++) {
    let s = 0;
    for (let i = b * barFrames; i < (b + 1) * barFrames; i++) s += x[i] * x[i];
    out.push(Math.sqrt(s / barFrames));
  }
  return out;
}

/**
 * The tempo heard in the music: onsets (rises in loudness from one 10.7 ms frame to the next), and the beat
 * period whose echoes (one, two and four beats on) line up with them best, searched from 50 to 110 beats a
 * minute. (Rises in amplitude, not in decibels: in decibels the hiss of a quiet brush sweep counts as much as
 * a chord.)
 */
function tempoOf(x: Float32Array, sr: number): number {
  const hop = 512;
  const n = Math.floor(x.length / hop);
  const e = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < hop; j++) s += x[i * hop + j] * x[i * hop + j];
    e[i] = Math.sqrt(s / hop);
  }
  const o = new Float32Array(n);
  for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1]);
  const m = mean([...o]);
  const R = (lag: number): number => {
    const l0 = Math.floor(lag);
    const f = lag - l0;
    let s = 0;
    for (let i = 0; i + l0 + 1 < n; i++) s += (o[i] - m) * ((o[i + l0] - m) * (1 - f) + (o[i + l0 + 1] - m) * f);
    return s;
  };
  const fps = sr / hop;
  let best = 0;
  let bestR = -Infinity;
  for (let bpm = 50; bpm <= 110; bpm += 0.25) {
    const lag = (60 / bpm) * fps;
    const r = R(lag) + 0.5 * R(2 * lag) + 0.25 * R(4 * lag);
    if (r > bestR) {
      bestR = r;
      best = bpm;
    }
  }
  return best;
}

/** A bar's pitched notes (piano, bass, vibraphone) as written: which, what pitch, where on a 1/12-beat grid. */
function fingerprint(s: BarScore): string {
  return s.notes
    .filter((n) => n.inst === 'keys' || n.inst === 'bass' || n.inst === 'vibes')
    .map((n) => `${n.inst[0]}${Math.round(n.at * 12)}:${n.midi}`)
    .sort()
    .join(',');
}

/** The instruments each part plays. */
const INSTS: Record<LayerId, readonly Inst[]> = { keys: ['keys'], bass: ['bass'], brushes: ['sweep', 'tap'], walk: ['bass'], vibes: ['vibes'], kit: ['kick', 'ride'] };

/** The hardest a part strikes in a bar. */
const hardest = (s: BarScore, id: LayerId): number => Math.max(0, ...s.notes.filter((n) => INSTS[id].includes(n.inst)).map((n) => n.vel));

/** Stretches of `k` bars that come back note for note (the second and later times each is heard). */
function repeats(prints: readonly string[], k: number): number {
  const seen = new Set<string>();
  let n = 0;
  for (let i = 0; i + k <= prints.length; i++) {
    const key = prints.slice(i, i + k).join('|');
    if (seen.has(key)) n++;
    else seen.add(key);
  }
  return n;
}

describe('the kit', () => {
  it('is built in small steps (one sample each), and holds a few megabytes', () => {
    const b = new KitBuilder();
    const steps: number[] = [];
    for (;;) {
      const t = performance.now();
      const more = b.step();
      steps.push(performance.now() - t);
      if (!more) break;
    }
    const k = b.kit!;
    expect(k).not.toBeNull();
    expect(steps.length).toBeGreaterThan(20);
    expect(k.bytes).toBeLessThan(4 * 1024 * 1024);
    console.log(`kit: ${steps.length} steps, ${mean(steps).toFixed(1)} ms each on average, longest ${Math.max(...steps).toFixed(1)} ms, ${b.ms.toFixed(0)} ms in all; ${(k.bytes / 1e6).toFixed(2)} MB`);
  });
});

for (const row of MOODS) {
  describe(`the band, ${row.id}`, () => {
    const bars = Math.ceil(600 / barSecs(row));

    for (const [li, level] of levels(row).entries()) {
      it(`plays ten minutes at ${level.name}: sound in every bar, no clipping, no offset, as long as intended, at its tempo`, () => {
        const t = performance.now();
        const { samples, scores, tape } = renderBand(row, kit, 9100 + li, SR, bars, () => level.p);
        const ms = performance.now() - t;
        const L = tape.barFrames;
        expect(L).toBe(Math.round(barSecs(row) * SR));
        // as long as intended: every bar its full length, laid end to end (plus the last bar's fade out)
        expect(samples.length).toBe(bars * L + OVERLAP);
        expect(bars * barSecs(row)).toBeGreaterThanOrEqual(600);
        // not silent: every bar is heard (the quietest well above -40 dBFS)
        const rms = barRms(samples, L, bars);
        expect(Math.min(...rms)).toBeGreaterThan(0.01);
        // no clipping: under -1 dBFS before the limiter, and the soft knee in front of it never touched
        let peak = 0;
        let sum = 0;
        let sq = 0;
        for (const v of samples) {
          const a = Math.abs(v);
          if (a > peak) peak = a;
          sum += v;
          sq += v * v;
        }
        expect(peak).toBeLessThan(PEAK_LIMIT);
        expect(tape.bent).toBe(0);
        // no constant offset, over the whole and minute by minute
        expect(Math.abs(sum / samples.length)).toBeLessThan(1e-3);
        for (let a = 0; a + 60 * SR <= samples.length; a += 60 * SR) {
          let s = 0;
          for (let i = a; i < a + 60 * SR; i++) s += samples[i];
          expect(Math.abs(s / (60 * SR))).toBeLessThan(1e-3);
        }
        // bars meet without a click: no step where they overlap (faded across) bigger than the biggest elsewhere
        let inside = 0;
        let joins = 0;
        for (let i = 1; i < bars * L; i++) {
          const d = Math.abs(samples[i] - samples[i - 1]);
          if (i % L <= OVERLAP + 1) joins = Math.max(joins, d);
          else inside = Math.max(inside, d);
        }
        expect(joins).toBeLessThanOrEqual(inside);
        // the tempo, as heard in the onsets
        const bpm = tempoOf(samples, SR);
        expect(bpm).toBeGreaterThanOrEqual(70);
        expect(bpm).toBeLessThanOrEqual(84);
        expect(Math.abs(bpm - row.bpm)).toBeLessThanOrEqual(1);
        // the parts the level asks for are all there
        const want = new Set(row.layers.filter((l) => level.p.zones >= l.zones).map((l) => l.id));
        const has = (inst: string): number => scores.filter((s) => s.notes.some((n) => n.inst === inst)).length;
        if (want.has('keys')) expect(has('keys')).toBeGreaterThan(bars * 0.8);
        if (want.has('bass')) expect(has('bass')).toBe(bars);
        expect(has('sweep') > 0).toBe(want.has('brushes'));
        expect(has('ride') > 0).toBe(want.has('kit'));
        expect(has('vibes') > bars * 0.05).toBe(want.has('vibes'));
        const walking = scores.filter((s) => s.notes.filter((n) => n.inst === 'bass').length >= 4).length;
        if (want.has('walk')) expect(walking).toBe(bars);
        else expect(walking).toBeLessThan(bars * 0.05);
        // the new records: a bridge in another key now and then, coming home by its turnaround; none without them
        const bridges = scores.filter((s) => s.bridge);
        if (level.p.records) {
          expect(bridges.length).toBeGreaterThan(bars * 0.1);
          expect(bridges.some((s) => s.chord.key === row.records.bridgeShift)).toBe(true);
          for (const s of scores) if (s.bridge && s.inCycle === row.cycleBars - 1) expect(s.chord.key).toBe(0);
        } else expect(bridges.length).toBe(0);
        console.log(
          `${row.id}, ${level.name}: ${bars} bars (${((bars * L) / SR / 60).toFixed(1)} min) in ${ms.toFixed(0)} ms (${(ms / bars).toFixed(1)} ms a bar); ` +
            `peak ${db(peak).toFixed(1)} dBFS, RMS ${db(Math.sqrt(sq / samples.length)).toFixed(1)} dBFS, quietest bar ${db(Math.min(...rms)).toFixed(1)} dBFS, ` +
            `offset ${(sum / samples.length).toExponential(1)}, tempo ${bpm} bpm`,
        );
      });
    }

    it('does not repeat a stretch of four bars note for note within an hour, at any level, for any of several seeds', () => {
      const hour = Math.ceil(3600 / barSecs(row));
      const lines: string[] = [];
      for (const level of levels(row)) {
        const counts: string[] = [];
        for (const seed of [1, 2, 3, 4]) {
          const c = new Composer(row, seed * 7919);
          const prints: string[] = [];
          const cycles = new Set<string>();
          let names: string[] = [];
          for (let i = 0; i < hour; i++) {
            const s = c.next(level.p);
            prints.push(fingerprint(s));
            names.push(`${s.chord.name}${s.chord.key}`);
            if (s.inCycle === row.cycleBars - 1) {
              cycles.add(names.join(' '));
              names = [];
            }
          }
          expect(repeats(prints, 4)).toBe(0);
          // the harmony moves on too: many different chord cycles in the hour
          expect(cycles.size).toBeGreaterThan(hour / row.cycleBars / row.plays / 2);
          counts.push(`${repeats(prints, 2)}/${cycles.size}`);
        }
        lines.push(`${level.name}: two-bar repeats / chord cycles ${counts.join(', ')}`);
      }
      console.log(`${row.id}, an hour (${hour} bars) of each level:\n  ${lines.join('\n  ')}`);
    });

    // A part coming in: the same seed rendered without it (A) and with it from a bar on (B). Each part draws
    // its own chance, so everything else plays the same, and B - A is the part alone.
    const entries = levels(row)
      .filter((l) => !l.p.records)
      .slice(1)
      .map((l, i, all) => ({ to: l.p.zones, from: i === 0 ? levels(row)[0].p.zones : all[i - 1].p.zones }));
    for (const { from, to } of entries) {
      const ids = row.layers.filter((l) => l.zones === to).map((l) => l.id);
      it(`brings in ${ids.join(' and ')} gently (zones ${from} to ${to})`, () => {
        const n = 48;
        const asked = 20;
        const lines: string[] = [];
        const shifts: number[] = [];
        for (const seed of [11, 12, 13, 14]) {
          const A = renderBand(row, kit, seed, SR, n, () => ({ zones: from, records: false }));
          const B = renderBand(row, kit, seed, SR, n, (b) => ({ zones: b >= asked ? to : from, records: false }));
          const L = A.tape.barFrames;
          // it waits for the next cycle to start, then fades up over FADE_BARS bars
          const e = Math.ceil(asked / row.cycleBars) * row.cycleBars;
          for (const id of ids) {
            for (let k = 0; k <= FADE_BARS; k++) expect(B.scores[e + k].parts[id as LayerId]).toBeCloseTo(k / FADE_BARS, 6);
            expect(B.scores[e - 1].parts[id as LayerId]).toBe(0);
          }
          const ra = barRms(A.samples, L, n).map(db);
          const rb = barRms(B.samples, L, n).map(db);
          if (ids.includes('walk')) {
            // the bass starts to walk (and the piano livens up) at the cycle's start: the level holds
            const shift = mean(rb.slice(e, e + 16)) - mean(rb.slice(e - 16, e));
            expect(Math.abs(shift)).toBeLessThan(1.5);
            shifts.push(shift);
            lines.push(`seed ${seed}: ${shift.toFixed(2)} dB`);
            continue;
          }
          const gain = rb.map((v, i) => v - ra[i]);
          // nothing changes before (but for notes leaning across the bar line into the bar before)
          for (let b = 0; b < e - 1; b++) expect(Math.abs(gain[b])).toBeLessThan(0.01);
          // in its first bar it strikes at most half as hard as it will (the fade), and once in it adds little to the level
          for (const id of ids) {
            const after = Math.max(...B.scores.slice(e + FADE_BARS).map((s) => hardest(s, id as LayerId)));
            expect(hardest(B.scores[e], id as LayerId)).toBeLessThanOrEqual(0.55 * after);
          }
          const later = mean(gain.slice(e + FADE_BARS));
          expect(later).toBeLessThan(1.5);
          lines.push(`seed ${seed}: +${gain[e].toFixed(2)}, +${gain[e + 1].toFixed(2)}, then +${later.toFixed(2)} dB`);
        }
        if (shifts.length > 0) expect(Math.abs(mean(shifts))).toBeLessThan(1);
        console.log(`${row.id}, ${ids.join(' and ')} coming in (the mix's level, bar by bar from the cycle's start): ${lines.join('; ')}`);
      });
    }
  });
}
