// Checks the sound: the effects and the worst mixes offline, then the real thing on the lab page.
//   node tools/audio/check.mjs             every sound once, the worst mix of every act, the desk, and the lab page: a minute
//   node tools/audio/check.mjs --act 4     one act in depth, offline: its levels, its own tricks, a round, hammering. 1, 2, 3, 4; `4` has the ending with it
//   node tools/audio/check.mjs --live 60   the lab page alone, with so many seconds of hammering (default 60)
//   node tools/audio/check.mjs --all       everything, one after the other
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from '../build.mjs';
import { STRICT_CSP } from '../shot.mjs';
import { openAudio, problems } from './render.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), after = (flag) => (args.includes(flag) ? Number(args[args.indexOf(flag) + 1]) : undefined);
const ALL = args.includes('--all'), ACT = after('--act'), LIVE = args.includes('--live');
if (args.includes('--act') && ![1, 2, 3, 4].includes(ACT)) throw new Error('--act 1, 2, 3 or 4');
const SHORT = !ALL && !ACT && !LIVE, HAMMER = (LIVE && after('--live')) || (SHORT ? 12 : 60);
/** Is this act to be looked at closely? */
const act = (n) => ALL || ACT === n;
let failed = 0;
const say = (ok, name, note = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`);
};

/** The loudest moment above 5 kHz from second `a` to `b`, in dB below the peak of the whole. */
function clicks(wav, a, b) {
  const w = Buffer.from(wav, 'base64'), v = new Int16Array(w.buffer.slice(w.byteOffset + 44, w.byteOffset + w.length)), k = 1 / (1 + (2 * Math.PI * 5000) / 48000);
  let x = Float64Array.from({ length: v.length / 2 }, (_, i) => v[2 * i] + v[2 * i + 1]);
  const peak = (y, from, to) => y.reduce((m, s, i) => (i >= from && i < to ? Math.max(m, Math.abs(s)) : m), 1e-9), top = peak(x, 0, x.length);
  for (let pass = 0; pass < 4; pass++) for (let i = 0, p = 0, q = 0; i < x.length; i++) [p, q, x[i]] = [k * (p + x[i] - q), x[i], k * (p + x[i] - q)];
  return 20 * Math.log10(peak(x, a * 48000, b * 48000) / top);
}

const ROMAN = ['I', 'II', 'III', 'IV'];

// Offline: numbers
if (!LIVE) await offline();
async function offline() {
  const audio = await openAudio();
  try {
    // Which act a sound came with, by its group; the rest is Act I.
    const LATER = { 'Dough': 2, 'Conductors and groups': 2, 'The bus inside': 3, 'The city': 4, 'Paper': 4, 'The end': 4 };
    const sounds = (await audio.call('sounds')).filter((s) => !ACT || (LATER[s.group] ?? 1) === ACT);
    // Answers to the hand: these must be heard within 10 ms of audio time, compressor included.
    const prompt = ['squeeze', 'pop', 'thud', 'press', 'hover', 'coin', 'horn', 'ripple', 'cannotAfford', 'purchase', 'burst', 'scream', 'step', 'rivet',
      'knead', 'bubble', 'pocket', 'pfft', 'heft', 'vent', 'patch', 'wobble', 'shout', 'whistle',
      'folding', 'fold', 'stack', 'relief', 'doorbell',
      'giant', 'bite', 'rebound', 'wedged', 'swallowed', 'packed', 'jam', 'gesture', 'stamp', 'lastShove'];
    const loud = {}, bad = [], late = [];
    let slowest = 0;
    for (const s of sounds) {
      const d = await audio.render({ sound: s.id }, { full: false }), p = problems(d);
      if (p.length) bad.push(`${s.id}: ${p.join(', ')}`);
      loud[s.id] = d.report.loud;
      if (prompt.includes(s.id)) {
        slowest = Math.max(slowest, d.report.first);
        if (!(d.report.first < 10)) late.push(`${s.id} ${d.report.first.toFixed(1)}`);
      }
    }
    say(!bad.length, `${sounds.length} sounds render clean`, bad.join('; '));
    say(!late.length, 'press to sound under 10 ms', late.join(', ') || `slowest ${slowest.toFixed(1)} ms`);
    const range = (ids, lo, hi) => {
      ids = ids.filter((id) => id in loud);
      if (!ids.length) return;
      const out = ids.filter((id) => !(loud[id] >= lo && loud[id] <= hi)).map((id) => `${id} ${loud[id].toFixed(1)}`);
      say(!out.length, `level ${lo} to ${hi} LUFS: ${ids.join(' ')}`, out.join(', '));
    };
    range(['burst', 'fanfare', 'pop', 'thud', 'total', 'scream', 'horn', 'raspberry'], -18.5, -12);
    range(['squeeze', 'oof', 'ay', 'hmm', 'eh', 'giggle', 'scold', 'sigh', 'hiccup', 'meow', 'purchase', 'rivet', 'coin', 'slideWhistle', 'landing', 'hubcap', 'brake'], -24, -16);
    range(['ripple', 'snore', 'creak', 'stretch', 'glass', 'crowd', 'kettle', 'tremble', 'motor', 'driveOff', 'press', 'cannotAfford'], -27, -19);
    range(['hover', 'step', 'patter'], -30, -24);
    // Act II: the joke in front, the hand's own work next, everybody else behind.
    range(['pfft', 'patch', 'knead', 'vent'], -19, -12.5);
    range(['bubble', 'pocket', 'heft', 'shout', 'wobble', 'boards', 'rubber', 'slosh', 'whistle', 'organ'], -24, -18);
    range(['leak'], -28, -22);
    // Act III, each heard where it happens: the fold is as loud as the best shove, the rest is help and news.
    range(['fold'], -16.5, -12.5);
    range(['relief', 'shaken', 'parcels'], -19, -14.5);
    range(['dive', 'hull', 'arrives', 'folding', 'stack', 'apprentice', 'tube', 'doorbell', 'calling'], -23, -16);
    // Act IV: a building is no louder than a passenger, only bigger; the news behind it, what one hears all the time far behind.
    range(['bite', 'swallowed', 'packed', 'spat', 'stamp'], -17, -12.5);
    // Paper: a new stamp has to be a joy, and a wish as well.
    range(['album'], -18, -12.5);
    range(['night'], -21, -14);
    range(['rebound', 'wedged', 'jam', 'district', 'gesture', 'giant'], -22, -15);
    range(['rule', 'breeze', 'rolling', 'pouring'], -33, -23);
    // The ending: two things are near. The one voice is the smallest sound that means anything.
    range(['lastShove', 'million', 'sighOfAMillion'], -17.5, -13.5);
    range(['inecekVar', 'bag', 'driver'], -28.5, -21);

    if (act(2)) {
      // From inside the bus: all of it still there, all of it further away, and the treble gone.
      const act2 = sounds.filter((s) => ['Dough', 'Conductors and groups'].includes(s.group)).map((s) => s.id), odd = [];
      const jobs = [...act2.filter((id) => id !== 'boards').map((sound) => ({ sound })), ...['family', 'team', 'wedding', 'brass'].map((group) => ({ sound: 'boards', params: { group } }))];
      const heard = [];
      // The two that come in by the window are a thin tone near 2.3 kHz; the measure of treble is a gentle filter and counts some of it.
      const thin = { whistle: 0.1, leak: 0.03 };
      for (const job of jobs) {
        const near = (await audio.render(job, { full: false })).report, d = await audio.render({ ...job, muffle: true }, { full: false }), far = d.report;
        heard.push(far.loud);
        if (problems(d).length || !(far.loud > -44 && far.loud < near.loud - 7 && far.harsh < (thin[job.sound] ?? 0.012))) odd.push(`${job.params?.group ?? job.sound} ${near.loud.toFixed(1)} to ${far.loud.toFixed(1)}, ${(far.harsh * 100).toFixed(1)}% treble`);
      }
      say(!odd.length, 'Act II from inside the bus: audible, further away, dull', odd.join('; ') || `${Math.min(...heard).toFixed(0)} to ${Math.max(...heard).toFixed(0)} LUFS`);

      // The best joke has to stay one: length and level by size.
      const puffs = [];
      for (const size of [0, 0.25, 0.5, 0.75, 1]) puffs.push((await audio.render({ sound: 'pfft', params: { size, through: 'door', character: 'plain', react: false }, seconds: 6 }, { full: false })).report);
      say(puffs.every((p, i) => !i || (p.duration > puffs[i - 1].duration && p.loud > puffs[i - 1].loud - 0.3)), 'pfffft: bigger is longer and louder', puffs.map((p) => `${p.duration.toFixed(1)} s ${p.loud.toFixed(0)}`).join(', '));
      const mass = [];
      for (const people of [100, 400, 1000, 2000]) mass.push((await audio.render({ sound: 'crowd', params: { people, mood: 0.1 }, seconds: 9 }, { full: false })).report);
      say(mass.every((m) => m.loud < -18.5 && m.harsh < 0.03) && mass[3].lufs > mass[0].lufs && mass[3].lufs < mass[0].lufs + 6, 'a crowd of 100, 400, 1,000, 2,000: fuller, never a wall', mass.map((m) => `${m.lufs.toFixed(1)}`).join(', ') + ' LUFS');
    }
    if (act(3)) {
      // Act III. The same noise on each of the three levels while the ear goes down to the bottom in 2 s, stays, and comes back.
      const looks = [[0.2, 0.5], [1.4, 1.6], [2.6, 3.4], [4.4, 4.6], [5.75, 5.95]], db = (p) => Math.max(p.left, p.right);
      const [w0, w1, w2] = await Promise.all([0, 1, 2].map(async (l) => (await audio.render({ scenario: `way-${l}` }, { full: false, parts: looks })).parts));
      const order = (p, ...at) => at.every((x, i) => !i || db(p[at[i - 1]]) > db(p[x]) + 4);
      say(order(w0, 0, 1, 2) && order(w0, 4, 3, 2) && order(w1, 1, 2) && order(w1, 1, 0) && order(w2, 2, 1, 0) && db(w0[2]) > -50 && db(w1[0]) > -50, 'three levels: each is loudest where it is, further away at every wall, and never gone next door',
        [w0, w1, w2].map((w, l) => `level ${l}: ${w.map((p) => db(p).toFixed(0)).join(' ')}`).join('; ') + ' LUFS');
      say([w0, w1, w2].every((w) => Math.abs(db(w[1]) - db(w[3])) < 2.5 && Math.abs(db(w[0]) - db(w[4])) < 1), 'the way out is the way in backwards, but for the 28 ms that the desk takes to follow');
      say(w0[2].harsh < 0.004 && w0[1].harsh < 0.01 && w0[0].harsh > 0.3 && w1[1].harsh > 0.2 && w1[0].harsh < 0.06, 'and the wall takes the treble', `street ${[0, 1, 2].map((i) => (w0[i].harsh * 100).toFixed(1)).join(', ')}%, belly from outside ${(w1[0].harsh * 100).toFixed(1)}%`);
      // Two low notes, and an ear that runs up and down four times a second and then jumps: whatever is above 5 kHz is a click.
      const restless = [];
      for (const l of [0, 1, 2]) {
        const d = await audio.render({ scenario: `dither-${l}` });
        restless.push(problems(d).length ? 0 : clicks(d.wav, 0.4, 5.8));
      }
      say(restless.every((x) => x < -70), 'no click, however fast the ear changes its mind', `loudest above 5 kHz ${restless.map((x) => x.toFixed(0)).join(', ')} dB under the tones`);
      // From the next level: there, further away, dull.
      const away = [], from = [];
      for (const [sound, params, depth] of [['pop', { level: 1 }, 0], ['burst', { level: 1 }, 0], ['fold', {}, 0], ['scream', { level: 1 }, 0], ['pop', {}, 1], ['burst', {}, 1], ['horn', {}, 1], ['scream', {}, 1], ['fold', {}, 2]]) {
        const near = (await audio.render({ sound, params }, { full: false })).report, d = await audio.render({ sound, params, depth }, { full: false }), far = d.report;
        from.push(`${sound}${depth ? ` at ${depth}` : ''} ${near.loud.toFixed(0)} to ${far.loud.toFixed(0)}`);
        if (problems(d).length || !(far.loud > -46 && far.loud < near.loud - 4)) away.push(from.at(-1));
      }
      say(!away.length, 'through a wall: heard, and far', (away.length ? away : from).join(', '));
      // The three tricks: all of them clean and about as loud as the rest; and whoever is in there still hears the clock, but as through a wall.
      const tricks = (await audio.call('sounds')).find((s) => s.id === 'trick').params.what.options, wrong = [], heard = [];
      for (const what of tricks) {
        const params = { what, n: 1 }, near = await audio.render({ sound: 'trick', params }, { full: false }), far = await audio.render({ sound: 'trick', params, depth: 1 }, { full: false });
        const at = `${what} ${near.report.loud.toFixed(0)}, inside ${far.report.loud.toFixed(0)}`;
        if (problems(near).length || problems(far).length || !(near.report.loud > -29 && near.report.loud < -13)) wrong.push(`${at} ${[...problems(near), ...problems(far)].join(', ')}`);
        if (['tick', 'rings', 'lands'].includes(what)) heard.push([at, far.report.loud > -34 && far.report.loud < near.report.loud - 1]);
      }
      say(!wrong.length && heard.every(([, ok]) => ok), `${tricks.length} sounds of the three tricks, clean, and the clock is heard through the wall`, [...wrong, ...heard.map(([at]) => at)].join('; '));
    }
    if (ACT !== 2 && ACT !== 3 && ACT !== 4) {
      const cut = (n, from = 0.05, to = 0.9) => [n + from, n + to];
      const [l, r, mid, dull, inside, paused, button, tone, ducked] = (await audio.render({ scenario: 'desk' }, {
        full: false, parts: [[0.05, 0.9], cut(1, 0), cut(2, 0, 0.6), cut(3, 0, 0.6), cut(4, 0, 0.6), cut(5, 0), cut(6, 0, 0.7), [7.4, 7.9], [8.6, 9.5]],
      })).parts;
      say(l.left > l.right + 4 && r.right > r.left + 4 && Math.abs(mid.left - mid.right) < 1, 'left is left, right is right, both ears always hear it',
        `left ${l.left.toFixed(0)}/${l.right.toFixed(0)}, right ${r.left.toFixed(0)}/${r.right.toFixed(0)} LUFS`);
      say(dull.left < mid.left - 8 && Math.abs(inside.left - mid.left) < 2, 'muffle takes the street away and leaves what is inside', `${mid.left.toFixed(0)}, muffled ${dull.left.toFixed(0)}, inside ${inside.left.toFixed(0)} LUFS`);
      say(paused.left < -60 && button.left > -30, 'paused: the street is silent, buttons are not', `${paused.left.toFixed(0)} and ${button.left.toFixed(0)} LUFS`);
      say(ducked.rms < tone.rms - 10, 'a burst ducks the music', `${(ducked.rms - tone.rms).toFixed(0)} dB`);
      const breaths = (await audio.render({ scenario: 'breath' }, { full: false, parts: [1, 2, 3].flatMap((k) => [[k * 2.4 + 0.5, k * 2.4 + 1.2], [k * 2.4 + 1.75, k * 2.4 + 2.35]]) })).parts;
      const level = (odd) => breaths.filter((_, i) => i % 2 === odd).reduce((s, p) => s + p.rms, 0) / 3;
      say(level(1) > level(0) + 2.5, 'the crowd hushes on the inhale and speaks on the exhale', `${(level(1) - level(0)).toFixed(1)} dB louder`);
    }
    if (act(4)) {
      const KINDS = ['ferry', 'market', 'wedding-hall', 'campus', 'hamam', 'stadium', 'factory', 'ministry', 'airliner', 'tower'], odd = [], spread = [];
      // Each out of its own stuff, all of them equally much in the way. The band is the rule of the wedding: there is nothing to be heard but the band.
      for (const [sound, params] of [['bite', { cry: false }], ['giant', { force: 1 }], ['rebound', {}], ['spat', {}], ['district', {}], ['rule', {}]]) {
        const all = [];
        for (const kind of KINDS) {
          if (sound === 'rule' && kind === 'wedding-hall') continue;
          const d = await audio.render({ sound, params: { kind, ...params } }, { full: false });
          if (problems(d).length) odd.push(`${sound} ${kind}: ${problems(d).join(', ')}`);
          all.push(d.report.loud);
        }
        spread.push([sound, Math.min(...all), Math.max(...all)]);
      }
      say(!odd.length && spread.every(([s, a, b]) => b - a < (s === 'rule' ? 11 : 2.5)), 'ten giants, equally heavy', odd.join('; ') || spread.map(([s, a, b]) => `${s} ${a.toFixed(0)} to ${b.toFixed(0)}`).join(', '));
      const gestures = (await audio.call('sounds')).find((s) => s.id === 'gesture').params.what.options, wrong = [];
      for (const what of gestures) {
        const d = await audio.render({ sound: 'gesture', params: { what, n: 1 } }, { full: false });
        if (problems(d).length || !(d.report.loud > -25 && d.report.loud < -13)) wrong.push(`${what} ${d.report.loud.toFixed(1)} ${problems(d).join(', ')}`);
      }
      say(!wrong.length, `${gestures.length} gestures of the rules, clean and at -25 to -13 LUFS`, wrong.join('; '));
      // A lap more is louder, higher and brighter; soap that dries out gets louder; two pulses are one at last.
      const wave = [];
      for (const laps of [0, 2, 4]) wave.push((await audio.render({ sound: 'rule', params: { kind: 'stadium', laps } }, { full: false })).report);
      say(wave.every((r, i) => !i || r.loud > wave[i - 1].loud + 1.5), 'the wave grows with every lap', wave.map((r) => r.loud.toFixed(1)).join(', ') + ' LUFS');
      const mass = [];
      for (const people of [2000, 20000, 100000, 1000000]) mass.push((await audio.render({ sound: 'crowd', params: { people, mood: 0.1 }, seconds: 9 }, { full: false })).report);
      say(mass.every((m) => m.lufs < mass[0].lufs + 1 && m.lufs > mass[0].lufs - 5), 'a million is another sound than 2,000, not a louder one', mass.map((m) => m.lufs.toFixed(1)).join(', ') + ' LUFS');

      // The ending, by the clock of its scenario: the last shove at 22 s, then as `ENDING_SOUND` has it.
      const end = await audio.render({ scenario: 'ending' }, { full: false, parts: [[6.8, 7.9], [22, 22.4], [24.6, 27], [29.6, 31.8], [37.9, 38.9], [39, 40.4], [41.6, 45], [47, 57]] });
      const [street, shove, out, silence, wheels, voice, sigh, credits] = end.parts.map((p) => Math.max(p.left, p.right));
      say(!problems(end).length && shove > street + 8 && out > silence + 15 && silence < -36 && voice > wheels + 2 && voice < sigh - 8 && sigh > -20 && credits < sigh, 'the ending: a shove, a breath, nothing; wheels, a voice, a sigh, a song',
        `street ${street.toFixed(0)}, last shove ${shove.toFixed(0)}, a million ${out.toFixed(0)}, silence ${silence.toFixed(0)}, wheels ${wheels.toFixed(0)}, "Inecek var!" ${voice.toFixed(0)}, sigh ${sigh.toFixed(0)}, credits ${credits.toFixed(0)} LUFS`);
    }
    // The loudest that can happen, the round as it is played, and a mad hand.
    const LOUDEST = ['worst', 'worst-2', 'worst-3', 'worst-4'], ROUND = ['evening', 'dough', 'belly', 'city'];
    for (const [i, scenario] of LOUDEST.entries()) {
      if (ACT && ACT !== i + 1) continue;
      const d = await audio.render({ scenario }, { full: false });
      say(!problems(d).length && d.report.peak < -0.5 && d.load.nodes < 500, `the loudest mix of Act ${ROMAN[i]} does not clip`, `peak ${d.report.peak.toFixed(1)} dBFS, loudest ${d.report.loud.toFixed(1)} LUFS, ${d.load.nodes} nodes`);
    }
    for (const [i, scenario] of ROUND.entries()) {
      // Whoever is in a hurry gets the round of the last act only.
      if (!act(i + 1) && !(SHORT && i === 3)) continue;
      const d = await audio.render({ scenario }, { full: false });
      say(!problems(d).length && d.report.peak < -0.5 && d.load.nodes < 500 && d.report.lufs < -17, `a round of Act ${ROMAN[i]} with band and effects`, `peak ${d.report.peak.toFixed(1)} dBFS, whole ${d.report.lufs.toFixed(1)} LUFS, ${d.load.nodes} nodes, ${d.load.cost.toFixed(0)} ms of work per second`);
    }
    if (act(1)) {
      const hammer = await audio.render({ scenario: 'hammer' }, { full: false }), h = hammer.load;
      say(!problems(hammer).length && h.nodes < 500 && h.halves[1] < h.halves[0] * 1.2 && h.left === h.idle, 'a minute of hammering: bounded, and nothing is left',
        `${h.voices} voices, ${h.halves.join(' and ')} nodes in each half, ${h.left} at the end, ${h.cost.toFixed(0)} ms of work per second`);
    }
    // What stays: the desk, the two desks more of Act III (39), and the chairs of the bands.
    for (const n of [3, 4]) {
      if (!act(n)) continue;
      const d = await audio.render({ scenario: `hammer-${n}` }, { full: false }), h = d.load;
      say(!problems(d).length && h.nodes < 680 && h.left < 150, `every sound of Act ${ROMAN[n - 1]} for 20 s: bounded, and nothing is left`, `${h.voices} voices, ${h.halves.join(' and ')} nodes, ${h.left} at the end`);
    }
  } finally {
    await audio.close();
  }
}

// Live: the page, a strict CSP, the browser's own rules for sound, real clicks
if (!ACT) await live();
async function live() {
  const file = await build('lab-audio');
  const dir = mkdtempSync(join(tmpdir(), 'omp-lab-'));
  const browser = await chromium.launch({ args: ['--mute-audio'] });
  try {
    writeFileSync(join(dir, 'lab.html'), readFileSync(file, 'utf8').replace(/<head>/i, (h) => `${h}<meta http-equiv="Content-Security-Policy" content="${STRICT_CSP}">`));
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const noise = [];
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && noise.push(m.text()));
    page.on('pageerror', (e) => noise.push(String(e.stack ?? e)));
    page.on('request', (r) => /^(file|data|blob):/.test(r.url()) || noise.push(`outside request ${r.url()}`));
    await page.goto(pathToFileURL(join(dir, 'lab.html')).href);
    await page.waitForFunction(() => window.__lab);
    const state = () => page.evaluate(() => window.__lab.audio.stats());
    const running = () => page.waitForFunction(() => window.__lab.audio.stats().state === 'running', null, { timeout: 3000 }).then(() => true, () => false);

    await page.waitForTimeout(300);
    say((await state()).state === 'silent' && !noise.length, 'before the first click: no sound card touched, no warning', noise.join('; '));
    await page.locator('[data-sound=pop]').click();
    say(await running(), 'the first click starts the sound');
    say(await page.evaluate(() => window.__lab.audio.now) >= 0 && (await state()).nodes > 37, 'and that same click is heard');

    await page.evaluate(() => window.__lab.audio.ctx.suspend());
    const n0 = (await state()).voices;
    await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 450));
      for (let i = 0; i < 20; i++) window.__lab.sfx.thud({});
    });
    say((await state()).voices <= n0, 'sounds asked for while the system sleeps are dropped, not saved up');
    await page.locator('[data-sound=thud]').click();
    say(await running(), 'a click wakes it after the system suspended it');

    const hide = (v) => page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, v);
    await hide(true);
    say(await page.waitForFunction(() => window.__lab.audio.ctx.state === 'suspended', null, { timeout: 3000 }).then(() => true, () => false), 'a hidden page falls silent');
    await hide(false);
    say(await running(), 'and comes back when it is shown');

    for (const b of await page.locator('[data-sound]').all()) await b.click();
    for (const id of ['motor', 'crowd', 'kettle', 'tremble']) await page.locator(`[data-sound=${id}]`).click();
    const box = await page.locator('#shove').boundingBox();
    await page.mouse.move(box.x + 50, box.y + 50);
    for (let i = 0; i < 4; i++) {
      await page.mouse.down();
      await page.waitForTimeout(300);
      await page.mouse.up();
      await page.waitForTimeout(150);
    }
    say(!noise.length, 'every pad pressed and four shoves, no error or warning', noise.join('; '));
    await page.waitForFunction(() => window.__lab.audio.bank.progress === 1, null, { timeout: 60000 });
    const made = await state();
    console.log(`      all takes made: ${made.cost} ms of work, 3 ms a frame`);

    // The hammer in real time: does the sound card keep up, and what does a frame cost?
    const keeps = await page.evaluate(async (seconds) => {
      const { audio, sfx, clock } = window.__lab, r = audio.rng, ids = ['pop', 'thud', 'ripple', 'rivet', 'burst', 'fanfare', 'purchase', 'total', 'horn', 'giggle', 'driveOff', 'patter', 'scream', 'coin',
        'pfft', 'pocket', 'leak', 'wobble', 'slosh', 'rubber', 'vent', 'patch', 'whistle', 'shout', 'heft', 'boards',
        'arrives', 'folding', 'fold', 'stack', 'relief', 'shaken', 'parcels', 'apprentice', 'tube', 'doorbell', 'calling',
        'bite', 'rebound', 'swallowed', 'packed', 'jam', 'spat', 'district', 'stamp', 'gesture', 'inecekVar'];
      const old = audio.update.bind(audio);
      let work = 0, frames = 0, worst = 0, nodes = 0, squeeze = null, hand = null;
      audio.update = (f) => {
        const t = performance.now();
        old(f);
        sfx.crowd({ people: 1 + (f.time * 90) % 2000, mood: (f.time * 0.13) % 1 });
        sfx.kettle({ strain: (f.time * 0.31) % 1 });
        sfx.motor({ rev: (f.time * 0.17) % 1 });
        // The ear runs up and down as well.
        window.__lab.ear.at = window.__lab.ear.to = 1 - Math.cos(f.time * 1.3);
        sfx.hull({ strain: (f.time * 0.21) % 1 });
        if (frames % 3 === 0) sfx[r.pick(ids)]({ grade: 'perfect', step: r.int(40), force: 1, tier: 3, cram: 3, ...(r.chance(0.3) && { what: r.pick(['wakes', 'slipped', 'whistle', 'folds', 'crest']) }) });
        if (frames % 12 === 0) (squeeze?.release(), (squeeze = sfx.squeeze({ force: r.next() })));
        if (frames % 20 === 0) (hand?.release(), (hand = sfx[r.pick(['knead', 'bubble'])]({ pressure: r.next(), speed: r.next(), size: r.next() })));
        else hand?.set({ speed: r.next() });
        const d = performance.now() - t;
        work += d;
        worst = Math.max(worst, d);
        nodes = Math.max(nodes, audio.stats().nodes);
        frames++;
      };
      const a0 = audio.now, t0 = performance.now();
      await new Promise((done) => setTimeout(done, seconds * 1000));
      const real = (performance.now() - t0) / 1000, sound = audio.now - a0;
      audio.update = old;
      sfx.silence();
      window.__lab.ear.at = window.__lab.ear.to = 0;
      // The rush of the last dive needs that long to be sure that it is over.
      await new Promise((done) => setTimeout(done, 2000));
      return { real, sound, mean: work / frames, worst, nodes, left: audio.stats().nodes, frames, running: clock.running };
    }, HAMMER);
    say(keeps.sound > keeps.real * 0.97 && keeps.nodes < 540 && keeps.left <= 37 + 39, `${HAMMER} s of hammering in real time`,
      `sound clock ran ${((keeps.sound / keeps.real) * 100).toFixed(1)}%, most nodes ${keeps.nodes}, left ${keeps.left}, per frame ${keeps.mean.toFixed(2)} ms, worst ${keeps.worst.toFixed(1)} ms, ${keeps.frames} frames`);

    // The band in real time (its score, tuning and levels: tools/audio/music.mjs)
    const button = (name) => page.locator('button:not([data-sound])').getByText(name, { exact: true }).click();
    const band = () => page.evaluate(() => window.__lab.music.stats());
    await page.waitForFunction(() => window.__lab.music.kit.progress === 1, null, { timeout: 60000 });
    await page.evaluate(() => {
      const { audio, music } = window.__lab, start = AudioBufferSourceNode.prototype.start, was = audio.update.bind(audio);
      const log = (window.__log = { drums: [], beats: [], starts: [], work: 0, worst: 0, frames: 0 });
      AudioBufferSourceNode.prototype.start = function (t = 0, ...rest) {
        log.starts.push(Math.round((t - audio.now) * 1000));
        if ([0, 1, 2].some((i) => this.buffer === music.kit.ready('dum', i))) log.drums.push(t + audio.latency);
        return start.call(this, t, ...rest);
      };
      let before = 0;
      audio.update = (f) => {
        const t0 = performance.now();
        was(f);
        const d = performance.now() - t0, { phase, period, exhale } = audio.breath;
        log.work += d;
        log.worst = Math.max(log.worst, d);
        log.frames++;
        if (before < exhale && phase >= exhale) log.beats.push(audio.time.toAudio(f.time) - (phase - exhale) * period);
        before = phase;
      };
    });
    await button('Boarding');
    await page.waitForTimeout(13000);
    const { drums, beats: exhales, work, worst: slow, frames } = await page.evaluate(() => window.__log);
    const misses = exhales.slice(1).map((t) => Math.min(...drums.map((d) => Math.abs(d - t))) * 1000);
    say(misses.length >= 3 && misses.every((x) => x < 15), 'live, the big drum meets the exhale', `${misses.map((x) => x.toFixed(1)).join(', ')} ms; ${(work / frames).toFixed(2)} ms per frame, worst ${slow.toFixed(1)}`);
    await hide(true);
    await page.waitForTimeout(1500);
    await page.evaluate(() => void (window.__log.starts = []));
    await hide(false);
    await running();
    await page.waitForTimeout(150);
    const burst = await page.evaluate(() => window.__log.starts);
    say(burst.filter((ms) => ms < 20).length < 12, 'back from a hidden page: no pile of missed notes', `${burst.length} planned, ms ahead: ${burst.join(' ')}`);
    await page.waitForTimeout(1500);
    await button('Burst');
    await page.waitForTimeout(6200);
    say((await band()).section === 'again', 'after a burst the band picks itself up', JSON.stringify(await band()));
    await button('Pull away');
    await page.waitForTimeout(4000);
    say((await band()).section === 'ride', 'pulling away ends the tune and goes for a ride');
    await button('Silence');
    await page.waitForTimeout(1500);
    const end = await band();
    say(end.notes === 0 && end.cues === 0, 'silence is silence', JSON.stringify(end));
    await page.evaluate(() => void (window.__lab.audio.breath.period = 2.4));
    await button('The credits (2 min)');
    await page.waitForTimeout(3500);
    say((await band()).section === 'dawn', 'the rounds of the page play', JSON.stringify(await band()));
    await button('Everybody out');
    say(!noise.length, 'still no error or warning', noise.join('; '));
  } finally {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
console.log(failed ? `${failed} FAILED` : 'All good');
process.exitCode = failed ? 1 : 0;
