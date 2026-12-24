// Listens to the band with numbers: is the exhale on the beat, does it stand out, is everybody in tune, is it as loud as it should be?
//   node tools/audio/music.mjs            about six minutes
import { openAudio } from './render.mjs';

let failed = 0;
const say = (ok, name, note = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`);
};
const median = (x) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)];
const f1 = (x) => x.toFixed(1);

/** Both ears together, from the WAV. */
function mono(b64) {
  const b = Buffer.from(b64, 'base64'), v = new Int16Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length));
  return Float64Array.from({ length: v.length / 2 }, (_, i) => (v[2 * i] + v[2 * i + 1]) / 65536);
}
/** Running energy: `sum(a, b)` in seconds. */
function energy(x, sr) {
  const c = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) c[i + 1] = c[i] + x[i] ** 2;
  const at = (t) => c[Math.max(0, Math.min(x.length, Math.round(t * sr)))];
  return (a, b) => (at(b) - at(a)) / Math.max(1, (b - a) * sr);
}
/** Without the lows: `twice` 12 dB per octave from `hz`. What a laptop leaves, or, with a very high `hz`, only the attacks. */
function high(x, sr, hz) {
  let y = x;
  for (let pass = 0; pass < 2; pass++) {
    const k = 1 / (1 + (2 * Math.PI * hz) / sr), z = new Float64Array(y.length);
    for (let i = 1; i < y.length; i++) z[i] = k * (z[i - 1] + y[i] - y[i - 1]);
    y = z;
  }
  return y;
}
/** Seconds from `t` to the moment the attack nearest to it begins. */
function onset(e, t) {
  const w = 0.002, h = 0.0005, level = (at) => Math.sqrt(e(at, at + w));
  const base = median(Array.from({ length: 60 }, (_, i) => level(t - 0.06 + i * h)));
  let top = 0, peak = t;
  for (let at = t - 0.03; at < t + 0.05; at += h) if (level(at) > top) (top = level(at)), (peak = at);
  // Back from the peak to the foot of it: a reed that shimmers beforehand is not an attack.
  let at = peak;
  while (at > t - 0.03 && level(at - h) > base + 0.3 * (top - base)) at -= h;
  return at + w * 0.7 - t;
}
/** Cents away from `hz`: the best comb of five harmonics. */
function off(x, sr, hz, a, b) {
  const from = Math.round(a * sr), n = Math.round((b - a) * sr);
  const at = (f) => {
    const w = (2 * Math.PI * f) / sr, k = 2 * Math.cos(w);
    let p = 0, q = 0;
    for (let i = 0; i < n; i++) [p, q] = [x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)) + k * p - q, p];
    return Math.sqrt(Math.max(0, p * p + q * q - k * p * q));
  };
  const score = (c) => [1, 2, 3, 4, 5].reduce((s, h) => s + at(hz * h * 2 ** (c / 1200)), 0);
  let best = 0;
  for (const [span, step] of [[60, 10], [10, 2], [2, 0.5]]) {
    let top = -1, was = best;
    for (let c = was - span; c <= was + span; c += step) {
      const v = score(c);
      if (v > top) (top = v), (best = c);
    }
  }
  return best;
}

const audio = await openAudio();
const SR = 48000;
try {
  const start = await audio.call('band', 3);
  say(start.worst < 50, 'the kit is made a little per frame', `${start.total} ms in ${start.frames} frames, ready to begin after ${start.first} ms, longest frame ${f1(start.worst)} ms, ${start.mb} MB`);

  /** The last stretch of a scenario in which there is no beat to keep: a menu is open, or time flies. */
  const QUIET = { gasp: [23.9, 30.5], menu: [8, 16.1] };
  /** On the beat, and louder than the rest of the bar. `both`: the first beat, where they start to breathe in, is a signal as well. */
  async function beats(act, scenarios, both) {
    const worst = [], stands = [], messy = [], calls = [];
    for (const scenario of scenarios) {
      const d = await audio.render({ scenario }, { wishes: true }), x = mono(d.wav), clicks = energy(high(x, SR, 9000), SR);
      if (d.report.bad || d.report.clipped || Math.abs(d.report.dc) > 0.002) messy.push(scenario);
      const quiet = QUIET[scenario] ?? [0, 0];
      const heard = (t, i) => i > 0 && !(t > quiet[0] && t < quiet[1]) && t < x.length / SR - 0.2;
      const exact = (times) => {
        const errors = times.map((t) => onset(clicks, t) * 1000), far = Math.max(...errors.map(Math.abs));
        return { errors, far, mean: errors.reduce((a, b) => a + b, 0) / errors.length };
      };
      const beats = d.exhales.filter(heard), out = exact(beats);
      worst.push([scenario, out.far, out.mean, beats.length]);
      if (!(out.far < 10)) say(false, `${scenario}: exhale within 10 ms`, out.errors.map(f1).join(' '));
      if (scenario in QUIET) continue;
      const row = [38, 220].map((hz) => {
        const e = energy(high(x, SR, hz), SR);
        return beats.slice(1).map((t, i) => {
          const bar = (t - beats[i]) / 9, inhale = Array.from({ length: 12 }, (_, k) => e(t - (k + 1) * bar * 0.5, t - (k + 1) * bar * 0.5 + 0.12));
          return 10 * Math.log10(e(t, t + 0.12) / Math.max(...inhale));
        });
      });
      stands.push([scenario, ...row.map(median), ...row.map((r) => Math.min(...r))]);
      if (!both) continue;
      // The call: on time, and up where nothing else is, louder than anything between it and the long beat.
      const firsts = d.inhales.filter(heard), into = exact(firsts), bright = energy(high(x, SR, 3000), SR);
      const over = firsts.map((t) => {
        const eighth = ((d.exhales.find((z) => z > t) ?? t + 2) - t) / 6;
        return 10 * Math.log10(bright(t, t + 0.12) / Math.max(...[1, 2, 3, 4, 5].map((k) => bright(t + k * eighth - 0.02, t + k * eighth + 0.1))));
      });
      calls.push([scenario, into.far, into.mean, median(over), Math.min(...over)]);
      if (!(into.far < 10)) say(false, `${scenario}: inhale within 10 ms`, into.errors.map(f1).join(' '));
    }
    say(worst.every(([, far]) => far < 10), `${act}: the exhale is heard within 10 ms of the breath`, worst.map(([s, far, mean, n]) => `${s} worst ${f1(far)}, mean ${f1(mean)}, ${n} bars`).join('; '));
    say(stands.every(([, a, b, c, d]) => a > 4 && b > 3 && c > 1.5 && d > 1), 'and is the loudest moment of every bar', stands.map(([s, a, b, c, d]) => `${s} +${f1(a)} dB, laptop +${f1(b)}, least +${f1(c)}/+${f1(d)}`).join('; '));
    if (both) say(calls.every(([, far, , m]) => far < 10 && m > 1), 'the inhale has its own signal, on time and brighter than what follows', calls.map(([s, far, mean, m, l]) => `${s} worst ${f1(far)}, mean ${f1(mean)} ms, +${f1(m)} dB, least ${f1(l)}`).join('; '));
    say(!messy.length, 'no clipping, DC or broken samples', messy.join(' '));
  }
  await beats('Act I', ['alone', 'light', 'packed', 'nervous', 'ride', 'tempo', 'menu', 'gasp', 'form'], false);
  await beats('Act II', ['alone-2', 'light-2', 'packed-2', 'nervous-2', 'ride-2', 'quick-2', 'form-2'], true);

  // In the street, in the belly, and in the belly of that: the ear is elsewhere, the beat is not.
  await beats('Act III', ['alone-3', 'light-3', 'packed-3', 'nervous-3', 'ride-3', 'quick-3'], true);
  await beats('Act III from inside', ['alone-3-in', 'light-3-in', 'packed-3-in', 'nervous-3-in', 'packed-3-deep'], true);

  // In tune: [player, octave they are written in, how close]
  for (const [scenario, tonic, bar, chairs] of [
    ['packed', 293.66, 2.6, [['lute', 1, 6], ['reed', 1, 6], ['bass', 0.25, 6]]],
    // The accordion's reeds are tuned apart on purpose; what is measured is their middle.
    ['packed-2', 261.63, 3, [['box', 1, 13], ['tuba', 0.5, 15]]],
    ['packed-3-in', 349.23, 2.7, [['comb', 2, 6]]],
  ]) for (const [chair, base, limit] of chairs) {
    const d = await audio.render({ scenario, solo: [chair] }, { wishes: true }), x = mono(d.wav), cents = [];
    for (const w of d.wishes) {
      const secs = (w.len * bar) / 9;
      if (w.t < 1 || w.chair !== chair || (w.pitch.length !== 1 && chair !== 'box') || w.what || w.marks.replace('tied', '').trim() || secs < 0.12 || w.t > 60) continue;
      cents.push(off(x, SR, tonic * base * 2 ** (w.pitch[0] / 1200), w.t + 0.035, w.t + Math.min(secs, chair === 'bass' || chair === 'tuba' ? 0.45 : 0.32) - 0.01));
    }
    const far = cents.map(Math.abs).sort((a, b) => a - b);
    say(far[Math.floor(far.length * 0.95)] < limit, `${chair} in tune with what is written`, `${far.length} notes, median ${f1(median(cents))} cents, 95% within ${f1(far[Math.floor(far.length * 0.95)])}, worst ${f1(far.at(-1))}`);
  }

  // In the bus
  const both = await audio.render({ scenario: 'evening' }, { full: false }), music = await audio.render({ scenario: 'band' }, { full: false }), band = await audio.render({ scenario: 'packed' }, { full: false }), pier = await audio.render({ scenario: 'packed-2' }, { full: false });
  const street = await audio.render({ scenario: 'packed-3' }, { full: false }), belly = await audio.render({ scenario: 'packed-3-in' }, { full: false });
  say(!both.report.clipped && !both.report.bad && both.report.peak < -1, 'two minutes with all effects: nothing clips', `peak ${f1(both.report.peak)} dBFS, ${both.report.clipped} clipped, whole ${f1(both.report.lufs)} LUFS`);
  let main = 0;
  const MAIN = ['pop', 'thud', 'burst', 'fanfare', 'total', 'horn', 'raspberry', 'scream'];
  for (const sound of MAIN) main += (await audio.render({ sound }, { full: false })).report.lufs / MAIN.length;
  // Near enough to be the clock that one pushes by, far enough to leave the pop on top.
  for (const [act, b] of [['I', band], ['II', pier], ['III', street], ['III from inside', belly]]) {
    const under = main - b.report.lufs;
    say(under > 4 && under < (b === belly ? 9 : 7), `Act ${act}: the whole band lies 4 to ${b === belly ? 9 : 7} LU under the main effects`, `${f1(under)} LU; effects ${f1(main)}, band ${f1(b.report.lufs)} LUFS`);
  }
  say(both.load.nodes < 500 && music.load.nodes < 200, 'nodes and work are bounded', `music ${music.load.nodes}, with effects ${both.load.nodes}, left ${both.load.left}, ${Math.round(music.load.cost)} ms per second of music`);
} finally {
  await audio.close();
}
console.log(failed ? `${failed} FAILED` : 'All good');
process.exitCode = failed ? 1 : 0;
