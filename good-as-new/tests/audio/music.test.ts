/**
 * Listens to the band: the scores are played, then notes are looked for in the sound alone, and
 * only after that compared with what was written.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAGLAMA, LA } from '../../src/audio/dsp/strings-builds.ts';
import { STROKES } from '../../src/audio/dsp/drums-bodies.ts';
import type { StrokeId } from '../../src/audio/dsp/drums-bodies.ts';
import { Strings } from '../../src/audio/dsp/strings.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { Band } from '../../src/audio/music/band.ts';
import { Music, seats } from '../../src/audio/music/music.ts';
import { perform } from '../../src/audio/music/player.ts';
import type { Due, Performance } from '../../src/audio/music/player.ts';
import { Radio } from '../../src/audio/music/radio-voice.ts';
import { RadioSet } from '../../src/audio/music/radio.ts';
import type { RadioParams } from '../../src/audio/music/radio-voice.ts';
import { readScore } from '../../src/audio/music/score.ts';
import { BAND_OUTPUTS } from '../../src/audio/music/take.ts';
import type { PartId } from '../../src/audio/music/take.ts';
import { OLD_SONG } from '../../src/content/music/old-song.ts';
import { SKETCHES } from '../../src/content/music/sketches.ts';
import { STATIONS } from '../../src/content/music/stations.ts';
import { THEME_SLOW } from '../../src/content/music/theme-slow.ts';
import { THEME } from '../../src/content/music/theme.ts';
import { TITLE } from '../../src/content/music/title.ts';
import { band, dB, numbers, spectrum, thirds } from '../../tools/audio/analyse.ts';
import { cost } from '../../tools/audio/perform.ts';

const RATE = 48000;

/** Only some sections of a score. */
const only = (score: string, form: string): string => score.replace(/^form:.*$/m, `form: ${form}`);

function play({ take }: Performance, from = 0, seconds = take.seconds - from): Record<PartId, Float32Array> {
  const voice = new Band(RATE);
  voice.set({ take: { id: 1, ...take }, from });
  const length = Math.ceil((seconds * RATE) / 128) * 128;
  const outs = BAND_OUTPUTS.map(() => new Float32Array(length));
  for (let at = 0; at < length; at += 128) voice.render(outs.map((x) => x.subarray(at, at + 128)), 128);
  return Object.fromEntries(BAND_OUTPUTS.map((part, i) => [part, outs[i]!])) as Record<PartId, Float32Array>;
}

const together = (parts: Record<PartId, Float32Array>): Float32Array => {
  const all = Object.values(parts);
  return all[0]!.map((_, i) => all.reduce((sum, x) => sum + x[i]!, 0));
};

/** Seconds at which something new begins: where the spectrum suddenly grows. */
function onsets(x: Float32Array, factor = 1.7): number[] {
  const size = 1024;
  const hop = 240;
  const bins = 180;
  let last = new Float64Array(bins);
  const flux: number[] = [];
  for (let at = 0; at + size <= x.length; at += hop) {
    const { power } = spectrum(x.subarray(at, at + size), RATE, size);
    const now = Float64Array.from({ length: bins }, (_, k) => Math.log1p(1e4 * Math.sqrt(power[k + 2]!)));
    flux.push(now.reduce((sum, v, k) => sum + Math.max(0, v - last[k]!), 0));
    last = now;
  }
  const found: number[] = [];
  flux.forEach((v, i) => {
    const around = flux.slice(Math.max(0, i - 24), i + 25).sort((a, b) => a - b);
    const usual = around[around.length >> 1]!;
    const near = flux.slice(Math.max(0, i - 6), i + 7);
    if (v === Math.max(...near) && v > usual * factor + 4) found.push((i * hop + size * 0.62) / RATE);
  });
  return found;
}

/** Every pitch that explains what sounds here, in Hz, the best first. */
function pitches(x: Float32Array, at: number, { low = 100, high = 1100, size = 8192 } = {}): { hz: number; weight: number }[] {
  const from = Math.max(0, Math.round(at * RATE));
  const { power, step } = spectrum(x.subarray(from, from + size), RATE, size);
  const peaks: { hz: number; size: number }[] = [];
  const top = Math.max(...power.subarray(4, 900));
  for (let k = 4; k < 900; k++) {
    const [a, b, c] = [power[k - 1]!, power[k]!, power[k + 1]!];
    if (b < a || b < c || b < top * 1e-4) continue;
    const [la, lb, lc] = [Math.log(a), Math.log(b), Math.log(c)];
    peaks.push({ hz: (k + (0.5 * (la - lc)) / (la - 2 * lb + lc)) * step, size: Math.sqrt(b / top) });
  }
  const found: { hz: number; weight: number }[] = [];
  for (let cents = 0; cents < 1200 * Math.log2(high / low); cents += 12) {
    const f = low * 2 ** (cents / 1200);
    let weight = 0;
    let sum = 0;
    let voters = 0;
    for (let h = 1; h <= 8; h++) {
      const near = peaks.filter((p) => Math.abs(1200 * Math.log2(p.hz / (h * f))) < 26).sort((a, b) => b.size - a.size)[0];
      if (!near) continue;
      const share = near.size ** 0.6 / h ** 0.35;
      weight += share;
      sum += (near.hz / h) * share * h;
      voters += share * h;
    }
    if (weight > 0) found.push({ hz: sum / voters, weight });
  }
  found.sort((a, b) => b.weight - a.weight);
  const distinct: { hz: number; weight: number }[] = [];
  for (const f of found) if (!distinct.some((d) => Math.abs(1200 * Math.log2(f.hz / d.hz)) < 45)) distinct.push(f);
  return distinct.slice(0, 5);
}

const centsAbove = (hz: number, base: number): number => 1200 * Math.log2(hz / base);

/** How many notes of a part sound with their pitch, and the average error in cents. */
function heard(x: Float32Array, due: readonly Due[], { la = LA, octaves = false, tries = 2, tolerance = 30, low = 100, high = 1100 } = {}) {
  const missed: string[] = [];
  const errors: number[] = [];
  for (const { at, until, cents, section, bar, place } of due) {
    // The middle of the note: ornaments sit on its beginning.
    const wide = until - at > 0.36 ? 8192 : 6144;
    const from = at + Math.min(0.5 * (until - at), Math.max(0.03, until - at - wide / RATE));
    const found = pitches(x, from, { low, high, size: 8192 }).slice(0, tries).map(({ hz }) => {
      const off = centsAbove(hz, la) - cents[0]!;
      return octaves ? off - 1200 * Math.round(off / 1200) : off;
    });
    const best = found.sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? Infinity;
    if (Math.abs(best) < tolerance) errors.push(best);
    else missed.push(`${section} bar ${bar + 1} at ${place}: ${best.toFixed(0)} cents off`);
  }
  return { share: errors.length / due.length, missed, mean: errors.reduce((a, b) => a + b, 0) / errors.length };
}

test('every score can be read, and every bar is as long as its meter says', () => {
  for (const text of [THEME, THEME_SLOW, TITLE, OLD_SONG, ...SKETCHES.map(({ score }) => score)]) assert.doesNotThrow(() => readScore(text));
  const theme = readScore(THEME);
  assert.deepEqual(theme.meter, [2, 2, 2, 3]);
  assert.throws(() => readScore(THEME.replace('b2 c2 d =e d =c b ', 'b2 c2 d =e d =c ')), /A, saz, bar 3: has 8 eighths instead of 9/);
  assert.throws(() => readScore(THEME.replace('~f2 e', '~h2 e')), /can't read/);
  const seconds = (text: string) => perform(readScore(text), { seed: 1 }).take.seconds;
  assert.ok(Math.abs(seconds(THEME) - 95) < 8, `the theme takes ${seconds(THEME)}`);
  assert.ok(Math.abs(seconds(OLD_SONG) - 130) < 12, `the old song takes ${seconds(OLD_SONG)}`);
  const title = perform(readScore(TITLE), { seed: 1 }).bars.at(-1)!.eighths.at(-1)!;
  assert.ok(title > 3.5 && title < 4.6, `the title takes ${title}`);
});

test('the bağlama plays what is written, and the third beat stays empty', () => {
  const show = perform(readScore(only(THEME, 'A')), { seed: 3, parts: ['saz'] });
  const { saz } = play(show);
  const { share, missed, mean } = heard(saz, show.due, { octaves: true, tries: 1 });
  assert.ok(share > 0.95, `${(share * 100).toFixed(0)} % found, not ${missed.join('; ')}`);
  // Half a semitone beside it nothing may be found, or the ear above hears whatever it likes.
  const beside = show.due.map((due) => ({ ...due, cents: [due.cents[0]! + 50] }));
  assert.equal(heard(saz, beside, { octaves: true, tries: 1 }).share, 0);
  assert.ok(Math.abs(mean) < 6, `${mean.toFixed(1)} cents off on average`);
  // The second of the scale lies where no piano has a key, and the sixth a little below one.
  const between = (low: number, high: number) => show.due.filter(({ cents }) => cents[0]! > low && cents[0]! < high).length;
  assert.ok(between(130, 181) === 4 && between(195, 210) === 0, 'segâh, not a piano\'s b');

  const starts = onsets(saz);
  const struck = show.due.filter(({ marks }) => !marks.includes('='));
  const late = struck.map(({ at }) => starts.map((t) => t - at).sort((a, b) => Math.abs(a) - Math.abs(b))[0]!);
  const found = late.filter((t) => Math.abs(t) < 0.045);
  assert.ok(found.length / struck.length > 0.93, `${found.length} of ${struck.length} strokes have an onset`);

  // Beat three of the bars with the hole in them: almost nothing, compared with beat two.
  const power = (from: number, to: number) => saz.subarray(from * RATE, to * RATE).reduce((sum, v) => sum + v * v, 0) / ((to - from) * RATE);
  for (const k of [0, 1, 3, 4, 5, 7]) {
    const { eighths } = show.bars[k]!;
    const quieter = dB(power(eighths[5]!, eighths[6]! - 0.02)) - dB(power(eighths[2]!, eighths[3]!));
    assert.ok(quieter < -18, `bar ${k + 1}: the hole is only ${quieter.toFixed(0)} dB deep`);
  }
});

test('nine eighths, counted as two, two, two and a limp', () => {
  const show = perform(readScore(only(THEME, 'A')), { seed: 5, parts: ['saz'] });
  const starts = onsets(play(show).saz);
  const near = (t: number) => starts.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
  const limps: number[] = [];
  for (const k of [0, 1, 4, 5]) {
    const { eighths } = show.bars[k]!;
    const [one, two, four, next] = [0, 2, 6, 9].map((place) => near(eighths[place]!)) as [number, number, number, number];
    limps.push((next - four) / (two - one));
    assert.ok(Math.abs((four - one) / (two - one) - 3) < 0.3, `bar ${k + 1}: the long beat begins after three short ones`);
  }
  const mean = limps.reduce((a, b) => a + b, 0) / limps.length;
  assert.ok(mean > 1.3 && mean < 1.62, `the long beat is ${mean.toFixed(2)} short ones`);
  assert.ok(Math.max(...limps) - Math.min(...limps) > 0.01, 'and not the same in every bar');
});

test('clarinet and bass play what is written', () => {
  const b = perform(readScore(only(THEME, 'B')), { seed: 3, parts: ['reed', 'bass'] });
  const { reed, bass } = play(b);
  const part = (id: PartId) => b.due.filter((due) => due.part === id);
  const sung = heard(reed, part('reed'), { tries: 1, tolerance: 45, low: 200 });
  assert.ok(sung.share > 0.95, `clarinet ${(sung.share * 100).toFixed(0)} %: ${sung.missed.join('; ')}`);
  assert.ok(Math.abs(sung.mean) < 12, `clarinet ${sung.mean.toFixed(1)} cents off`);
  const deep = heard(bass, part('bass'), { octaves: true, tries: 2, tolerance: 45, low: 50, high: 300 });
  assert.ok(deep.share > 0.9, `bass ${(deep.share * 100).toFixed(0)} %: ${deep.missed.join('; ')}`);
});

/** dB of one narrow range over time, one value every 20 ms. */
function trace(x: Float32Array, hz: number, seconds: number): number[] {
  const size = 4096;
  return Array.from({ length: Math.floor(seconds * 50) }, (_, i) => {
    const from = Math.round(i * 0.02 * RATE);
    return dB(band(spectrum(x.subarray(from, from + size), RATE, size), hz * 0.97, hz * 1.03));
  });
}

test('a doubled course beats, dies in two stages, and the treble goes first', () => {
  const saz = new Strings(RATE, BAGLAMA);
  const x = new Float32Array(RATE * 5);
  const hz = LA * 2 ** (498 / 1200);
  saz.pluck({ course: 0, hz, force: 0.8, place: 0.13, up: false });
  for (let at = 0; at + 64 <= x.length; at += 64) saz.render(x, at, 64);
  const slope = (curve: number[], from: number, to: number) => (curve[to * 50 - 1]! - curve[Math.round(from * 50)]!) / (to - from);
  const low = trace(x, hz, 4.5);
  const [early, late] = [slope(low, 0.1, 1), slope(low, 2, 4)];
  assert.ok(early < -8 && early > -40, `${early.toFixed(1)} dB in the first second`);
  assert.ok(late > early * 0.8, `later slower: ${late.toFixed(1)} against ${early.toFixed(1)} dB per second`);
  const high = trace(x, hz * 7, 1.5);
  assert.ok(slope(high, 0.1, 1) < early - 8, 'the seventh partial dies much faster');
  // Two strings a few cents apart: a partial swells again while it dies.
  const dips = [2, 3, 4, 5].filter((h) => {
    const curve = trace(x, hz * h, 2);
    return curve.some((v, i) => i > 3 && i < 90 && Math.max(...curve.slice(i + 1, i + 40)) > v + 2.5);
  });
  assert.ok(dips.length >= 2, `partials that beat: ${dips.join()}`);
});

test('no two strokes sound alike', () => {
  const all = (Object.keys(STROKES) as StrokeId[]).map((stroke) => {
    const outs = play({ take: { deeds: [{ at: 0.01, do: 'strike', stroke, force: 0.8 }], seconds: 0.4, mix: {} }, bars: [], due: [] });
    const x = together(outs);
    const levels = thirds(x, RATE).filter(({ hz }) => hz > 60 && hz < 12000).map(({ db }) => db);
    const top = Math.max(...levels);
    return { stroke, centre: numbers(x, RATE).centre, levels: levels.map((level) => Math.max(-40, level - top)) };
  });
  const centre = (id: StrokeId) => all.find(({ stroke }) => stroke === id)!.centre;
  assert.ok(centre('dum') < 130, `düm ${centre('dum')}`);
  assert.ok(centre('ka') > 4 * centre('dum') && centre('tek') > 1.6 * centre('ka'), 'düm, ka, tek climb');
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) {
    const apart = Math.sqrt(a.levels.reduce((sum, level, k) => sum + (level - b.levels[k]!) ** 2, 0) / a.levels.length);
    assert.ok(apart > 5, `${a.stroke} and ${b.stroke} are only ${apart.toFixed(1)} dB apart`);
  }
});

test('the same seed is the same evening, another one is not', () => {
  const score = readScore(THEME);
  const [one, same, other] = [1, 1, 2].map((seed) => perform(score, { seed }));
  assert.deepEqual(one!.take, same!.take);
  const moved = one!.due.map(({ at }, i) => Math.abs(at - other!.due[i]!.at));
  assert.ok(Math.max(...moved) > 0.03 && Math.max(...moved) < 1.5);
  assert.notEqual(one!.take.deeds.length, other!.take.deeds.length, 'other ornaments');
  // Nobody is exactly on the beat, and nobody is so late that it sounds like a mistake.
  const drums = one!.due.filter(({ part }) => part === 'drum');
  const off = drums.map(({ at }) => Math.min(...one!.take.deeds.filter((deed) => deed.do === 'strike').map((deed) => Math.abs(deed.at - at))));
  assert.ok(Math.max(...off) < 0.03);
  assert.ok(off.filter((t) => t > 0.001).length > drums.length * 0.6);
});

test('even loudness, no clipping, no clicks but the strokes themselves', () => {
  for (const [name, text, loud] of [
    ['theme', THEME, -28], ['slow', only(THEME_SLOW, 'open A close'), -34], ['title', TITLE, -29], ['old song', only(OLD_SONG, 'intro bridge end'), -31],
  ] as const) {
    const show = perform(readScore(text), { seed: 1 });
    const x = together(play(show));
    const { lufs, peak, dc, clicks } = numbers(x, RATE);
    assert.ok(Math.abs(lufs - loud) < 3, `${name}: ${lufs.toFixed(1)} LUFS`);
    assert.ok(peak < -5, `${name}: peak ${peak.toFixed(1)} dB`);
    assert.ok(Math.abs(dc) < 0.002, name);
    assert.ok(clicks <= 4, `${name}: ${clicks} clicks`);
    const quiet = x.subarray(x.length - 0.2 * RATE);
    assert.ok(numbers(quiet, RATE).peak < -45, `${name} has died away by its end`);
  }
});

test('the fullest bars cost less than six percent of a core, also through the radio', () => {
  const { take } = perform(readScore(only(THEME, 'A3')), { seed: 1 });
  const full = cost('band', { take: { id: 1, ...take }, from: 0 });
  assert.ok(full < 6, `band ${full.toFixed(1)} %`);
  const radio = cost('radio', { take: { id: 1, ...take }, from: 0, volume: 0.6, worn: 1 });
  assert.ok(radio < 6, `radio ${radio.toFixed(1)} %`);
});

/** A radio with somebody at its knobs, sixty times a second. */
function listen(seed: number, seconds: number, act: (radio: RadioSet, t: number) => void, dial = STATIONS[0]!.dial): Float32Array {
  const voice = new Radio(RATE);
  const radio = new RadioSet({ seed, dial, volume: 0.6, send: (params: Partial<RadioParams>) => voice.set(params) });
  const x = new Float32Array(Math.ceil((seconds * RATE) / 800) * 800);
  for (let at = 0; at < x.length; at += 800) {
    radio.tick(1 / 60);
    act(radio, at / RATE);
    voice.render([x.subarray(at, at + 800)], 800);
  }
  return x;
}

const loudness = (x: Float32Array, from: number, to: number): number => numbers(x.subarray(from * RATE, to * RATE), RATE).rms;

test('the radio is small, makes room for the rod, and comes back softly', () => {
  const x = listen(4, 16, (radio, t) => radio.hush(t >= 5 && t < 8));
  const before = loudness(x, 2, 5);
  assert.ok(before > -42 && before < -26, `${before.toFixed(1)} dB`);
  assert.ok(loudness(x, 6, 8) < before - 45, 'silent while the rod is on the metal');
  assert.ok(loudness(x, 8, 9.5) < before - 40, 'and a moment longer');
  assert.ok(loudness(x, 9.8, 10.4) < before - 6, 'comes back softly');
  assert.ok(loudness(x, 14, 16) > before - 9, 'but it does come back');
  const spec = spectrum(x.subarray(2 * RATE, 4.7 * RATE), RATE, 8192);
  const middle = dB(band(spec, 250, 3500));
  assert.ok(dB(band(spec, 20, 90)) < middle - 25, 'no bass from a cone as wide as a hand');
  assert.ok(dB(band(spec, 6000, 16000)) < middle - 30, 'and no treble');
});

test('between two stations there is noise, and a station is where it was', () => {
  const [first, second] = STATIONS;
  const x = listen(4, 6, (radio, t) => radio.tune(t < 3 ? (first!.dial + second!.dial) / 2 : first!.dial));
  assert.ok(loudness(x, 1, 3) > -44 && loudness(x, 1, 3) < -26, `noise ${loudness(x, 1, 3).toFixed(1)} dB`);
  // Noise fills every third of the range, music leaves gaps.
  const noisy = spectrum(x.subarray(RATE, 3 * RATE), RATE, 4096);
  assert.ok(dB(band(noisy, 2300, 3300)) > dB(band(noisy, 250, 3500)) - 14);

  const sent: Partial<RadioParams>[] = [];
  const radio = new RadioSet({ seed: 9, send: (params) => sent.push(params) });
  const takes = () => sent.flatMap(({ take, from }) => (take ? [{ id: take.id, from: from! }] : []));
  const start = takes()[0]!.from;
  assert.ok(start > 0, 'the day began before the shutter went up');
  radio.tune(second!.dial);
  for (let t = 0; t < 10; t += 0.1) radio.tick(0.1);
  radio.tune(first!.dial);
  const back = takes().at(-1)!;
  assert.ok(Math.abs(back.from - start - 10) < 0.2, 'the song went on meanwhile');
  for (let t = 0; t < 5; t++) radio.tick(1);
  radio.catchUp();
  assert.ok(Math.abs(takes().at(-1)!.from - start - 15) < 0.2, 'and waited for nobody to unlock the sound');
  assert.ok(new Set(takes().map(({ id }) => id)).size === takes().length);
});

test('after a piece one to four minutes of nothing, and never the same beginning twice', () => {
  const froms = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const sent: Partial<RadioParams>[] = [];
    const radio = new RadioSet({ seed, send: (params) => sent.push(params) });
    froms.add(sent.find(({ take }) => take)!.from!.toFixed(1));
    let silent = 0;
    let pauses = 0;
    for (let t = 0; t < 1500; t++) {
      radio.tick(1);
      if (radio.onAir!.piece === null) silent++;
      else if (silent > 0) {
        assert.ok(silent >= 59 && silent <= 241, `silent for ${silent} s`);
        silent = 0;
        pauses++;
      }
    }
    assert.ok(pauses >= 3);
  }
  assert.equal(froms.size, 12);
});

test('a silent station leaves the shop its own sounds', () => {
  let quiet = Infinity;
  const x = listen(4, 36, (radio, t) => {
    const air = radio.onAir;
    if (quiet === Infinity && air && air.piece === null) quiet = t;
    // Nobody waits for the end of a song in a test.
    if (t > 1 && air?.piece && air.left > 6) radio.tick(air.left - 5);
  });
  assert.ok(loudness(x, quiet + 5, quiet + 20) < -58, `${loudness(x, quiet + 5, quiet + 20).toFixed(1)} dB`);
});

test('the band sits in front of whoever looks, and plays into nothing without complaint', () => {
  const places = seats([2, 1, 3], [1, 0, 0]);
  for (const [x] of Object.values(places)) assert.ok(x > 2.9, 'ahead is along x here');
  assert.ok(places.saz[2] < 3 && places.reed[2] > 3, 'the saz to the left, the clarinet to the right');
  const music = new Music(new AudioGraph());
  const { take, bars } = music.play(TITLE, { seed: 1, spots: places, parts: ['saz'] });
  assert.equal(bars.length, 2);
  assert.ok(take.deeds.every((deed) => 'who' in deed && deed.who === 'saz'));
  music.loud(0.3, 1);
  music.stop();
});

test('off is off', () => {
  const x = listen(4, 3, (radio, t) => radio.turn(t < 1 ? 0.6 : 0));
  assert.ok(loudness(x, 0.3, 1) > -45);
  assert.equal(x.subarray(2 * RATE).findIndex((v) => v !== 0), -1);
});
