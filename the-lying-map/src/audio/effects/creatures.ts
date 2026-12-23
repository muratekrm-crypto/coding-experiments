// Those who live in the valley. A voice is a buzz sent through a mouth, and what makes "beh" of it is how the mouth moves.
import {
  blank, clamp, ease, filter, gain, glide, hit, lines, mix, pink, ring, shape, sum, swell, Tape, tone, voice, wander, white, type Curve, type Partial, type Wave,
} from '../engine/dsp.ts';
import type { Random } from '../engine/random.ts';
import type { Songbird } from './events.ts';
import { rustle, sheet, thump } from './grains.ts';
import { put } from './hand.ts';
import type { Makers } from './make.ts';
import { bubbling, rush, water } from './water.ts';

/** `size` stretches the throat; the bleat is a tremble of pitch and strength together. */
function bleat(r: Random, { pitch, size, seconds, tremble }: { pitch: number; size: number; seconds: number; tremble: number }): Wave {
  const s = seconds * r.near(1, 0.12);
  const p = pitch * r.near(1, 0.05);
  const beat = tremble * r.near(1, 0.06);
  const start = r.between(0, 6);
  const shake: Curve = (t) => Math.sin(start + t * beat * 6.283 + 0.6 * Math.sin(t * 9));
  const open = 0.085;
  const line = lines([0, 0.86], [0.09, 1.04], [s * 0.45, 1], [s, 0.83]);
  return voice(r, s + 0.03, {
    pitch: (t) => p * line(t) * (1 + 0.065 * ease(0.08, 0.2, t) * shake(t)),
    level: (t) => ease(0, 0.035, t) * mix(0.35, 1, ease(0.03, open, t)) * (1 - 0.66 * ease(0.1, 0.22, t) * (0.5 + 0.5 * shake(t))) * (1 - ease(s * 0.72, s, t)),
    // Lips shut, "b"; then the jaw drops, "eh"; then it tires and closes a little.
    formants: [
      { hertz: glide([0, 270 / size], [open, 640 / size], [s * 0.6, 600 / size], [s, 480 / size]), width: 95, gain: 1 },
      { hertz: glide([0, 950 / size], [open, 1780 / size], [s * 0.6, 1690 / size], [s, 1500 / size]), width: 150, gain: 0.62 },
      { hertz: glide([0, 2200 / size], [open, 2560 / size], [s, 2400 / size]), width: 230, gain: 0.26 },
      { hertz: 3500 / size, width: 380, gain: 0.07 },
    ],
    breath: 0.16,
    rough: 0.05,
  });
}

const FLOCK = [
  { pitch: 158, size: 1, seconds: 0.78, tremble: 7.4 },
  { pitch: 104, size: 1.16, seconds: 1.0, tremble: 6.2 },
  { pitch: 318, size: 0.8, seconds: 0.52, tremble: 9.2 },
];

function quack(r: Random, pitch: number, seconds: number): Wave {
  // A beak has no chest under it.
  return filter(voice(r, seconds + 0.02, {
    pitch: glide([0, pitch * 0.92], [seconds * 0.3, pitch * 1.08], [seconds, pitch * 0.8]),
    level: (t) => ease(0, 0.012, t) * (1 - ease(seconds * 0.5, seconds, t)),
    formants: [
      { hertz: glide([0, 620], [seconds * 0.35, 1120], [seconds, 820]), width: 170, gain: 1 },
      { hertz: glide([0, 1500], [seconds * 0.35, 2150], [seconds, 1850]), width: 260, gain: 0.55 },
      { hertz: 3100, width: 420, gain: 0.12 },
    ],
    breath: 0.22,
    rough: 0.13,
  }), 'high', 680, 0.9);
}

/** "A-honk": the voice breaks upwards halfway. */
function honk(r: Random, pitch: number): Wave {
  const s = r.between(0.24, 0.34);
  const b = s * r.between(0.28, 0.4);
  return filter(voice(r, s + 0.02, {
    pitch: glide([0, pitch], [b - 0.01, pitch * 1.06], [b + 0.012, pitch * 1.5], [s * 0.8, pitch * 1.42], [s, pitch * 1.15]),
    level: (t) => ease(0, 0.02, t) * mix(0.55, 1, ease(b - 0.01, b + 0.03, t)) * (1 - ease(s * 0.75, s, t)),
    formants: [
      { hertz: glide([0, 680], [b + 0.03, 1040], [s, 800]), width: 170, gain: 1 },
      { hertz: glide([0, 1500], [b + 0.03, 1900], [s, 1700]), width: 260, gain: 0.45 },
      { hertz: 2900, width: 380, gain: 0.1 },
    ],
    breath: 0.12,
    rough: 0.05,
  }), 'high', 480, 0.8);
}

/** One stroke of big wings. */
const wingbeat = (r: Random): Wave => shape(filter(pink(r, 0.24), 'band', lines([0, 210], [0.09, 460], [0.24, 190]), 0.8), (t) => ease(0, 0.08, t) * (1 - ease(0.08, 0.23, t)));

interface Note { at: number; long: number; pitch: Curve; level?: number }

/** Birds whistle with two throats and no buzz: nearly pure tones that move. */
function sing(notes: readonly Note[], edge = 0.05): Wave {
  const out = blank(notes.reduce((t, n) => Math.max(t, n.at + n.long), 0) + 0.03);
  for (const { at, long, pitch, level = 1 } of notes) {
    put(out, tone(long, pitch, (t) => ease(0, Math.min(0.014, long * 0.3), t) * (1 - ease(long * 0.55, long, t)), edge), at, level);
  }
  return out;
}

const SONGS: Record<Songbird, (r: Random) => Wave> = {
  // Unhurried and round, as if thought up on the spot; then a careless scribble at the top.
  blackbird(r) {
    const notes: Note[] = [];
    const steps = [1560, 1740, 1960, 2200, 2360];
    let t = 0;
    for (let k = r.whole(4, 6); k > 0; k--) {
      const f = r.pick(steps) * r.near(1, 0.01);
      const g = r.chance(0.5) ? f * r.between(0.84, 1.16) : f;
      const long = r.between(0.12, 0.26);
      const warble = r.chance(0.35) ? 0.025 : 0;
      notes.push({ at: t, long, pitch: (u) => mix(f, g, ease(0.02, long, u)) * (1 + warble * Math.sin(u * 6.283 * 24)), level: r.between(0.75, 1) });
      t += long + r.between(0.015, 0.07);
    }
    for (let k = r.whole(4, 7); k > 0; k--) {
      const f = r.between(3300, 4700);
      const long = r.between(0.03, 0.05);
      notes.push({ at: t, long, pitch: lines([0, f], [long * 0.5, f * r.between(0.8, 1.25)], [long, f * 0.95]), level: 0.12 });
      t += long + r.between(0.006, 0.02);
    }
    return sing(notes);
  },
  // Runs downhill, faster and faster, and jumps the ditch at the bottom.
  chaffinch(r) {
    const notes: Note[] = [];
    let t = 0;
    let gap = r.between(0.125, 0.14);
    const n = r.whole(9, 12);
    const top = r.near(3900, 0.04);
    for (let k = 0; k < n; k++) {
      const f = top * 0.55 ** (k / n);
      const long = gap * 0.62;
      notes.push({ at: t, long, pitch: glide([0, f * 1.16], [long * 0.35, f], [long, f * 0.76]), level: mix(0.5, 1, k / n) });
      t += gap;
      gap *= 0.945;
    }
    notes.push({ at: t + 0.01, long: 0.09, pitch: glide([0, 3300], [0.09, 1850]), level: 0.9 });
    notes.push({ at: t + 0.115, long: 0.13, pitch: glide([0, 2050], [0.06, 2900], [0.13, 2350]), level: 0.9 });
    return sing(notes);
  },
  // Two notes like a dry pump, over and over.
  tit(r) {
    const high = r.near(3050, 0.03);
    const low = high * 0.76;
    return sing(Array.from({ length: r.whole(4, 6) }, (_, k) => [
      { at: k * 0.29, long: 0.095, pitch: () => high, level: 0.62 },
      { at: k * 0.29 + 0.115, long: 0.13, pitch: glide([0, low * 1.04], [0.13, low]), level: 1 },
    ]).flat(), 0.1);
  },
  // Thin, silver and a little sad: long slides, then a handful of beads.
  robin(r) {
    const notes: Note[] = [];
    let t = 0;
    for (let k = r.whole(3, 4); k > 0; k--) {
      const f = r.between(2300, 3300);
      const long = r.between(0.16, 0.3);
      notes.push({ at: t, long, pitch: glide([0, f], [long * 0.4, f * r.between(1.08, 1.3)], [long, f * r.between(0.72, 0.95)]), level: r.between(0.6, 0.9) });
      t += long + r.between(0.02, 0.06);
      for (let j = r.whole(2, 6), g = r.between(2600, 4300); j > 0; j--, g *= r.between(0.86, 1.02)) {
        const bead = r.between(0.035, 0.055);
        const f0 = g;
        notes.push({ at: t, long: bead, pitch: glide([0, f0 * 1.12], [bead, f0 * 0.88]), level: 0.42 });
        t += bead + 0.012;
      }
      t += r.between(0.02, 0.09);
    }
    return sing(notes);
  },
  // Not a singer, but it will not be told. Five hoots, the second the longest: "my TOE hurts, Bet-ty".
  pigeon(r) {
    const f = r.near(455, 0.03);
    const out = sing(([[0, 0.17, 0.96, 0.6], [0.24, 0.36, 1.05, 1], [0.66, 0.3, 1.02, 0.9], [1.08, 0.15, 0.97, 0.6], [1.27, 0.18, 0.93, 0.5]] as const)
      .map(([at, long, k, level]) => ({ at, long, pitch: glide([0, f * k * 0.94], [long * 0.3, f * k], [long, f * k * 0.95]), level })), 0.16);
    const purr = wander(r, 22);
    return shape(out, (t) => 1 + 0.18 * purr(t));
  },
};

const BIRDS: readonly Songbird[] = ['blackbird', 'chaffinch', 'tit', 'robin'];

/** A hoot: a tone with breath round it. */
function hoot(r: Random, seconds: number, pitch: Curve, level: Curve, breath = 0.16): Wave {
  const out = tone(seconds, pitch, level, 0.14);
  const air = filter(white(r, seconds), 'band', pitch, 7);
  return sum(out, gain(shape(air, level), breath * 6));
}

function croak(r: Random, size: number): Wave {
  const f = 640 / size;
  const pulse = (k: number) => ring([
    { hertz: f * k, decay: 0.007, gain: 1 }, { hertz: f * 2.1 * k, decay: 0.004, gain: 0.5 }, { hertz: f * 0.5, decay: 0.008, gain: 0.35 },
  ], 0.06, 0.0006);
  const low = pulse(1);
  const high = pulse(1.28);
  const out = blank(0.52);
  // Two breaths, "cro-ak": a purr with the mouth shut, then open.
  for (let k = 0, t = 0; k < 9; k++, t += r.near(0.0165, 0.06) * size) put(out, low, t, 0.35 + 0.05 * k);
  for (let k = 0, t = 0.2 * size; k < 11; k++, t += r.near(0.0138, 0.06) * size) put(out, high, t, Math.sin(((k + 1.5) / 13) * Math.PI));
  return out;
}

// Hum, prime, minor third, fifth, octave and what lies above: a bell is a chord the founder tuned.
const BELL: readonly (readonly [ratio: number, decay: number, gain: number])[] = [
  [0.5, 1.9, 0.34], [1, 1.25, 0.5], [1.19, 1.0, 0.52], [1.506, 0.55, 0.18], [2, 0.75, 0.62], [2.52, 0.34, 0.2], [2.67, 0.3, 0.18], [3.01, 0.26, 0.2], [4.17, 0.16, 0.12], [5.43, 0.1, 0.06],
];

function strike(r: Random, hertz: number): Wave {
  const partials: Partial[] = BELL.flatMap(([k, decay, g]) => [
    { hertz: hertz * k, decay, gain: g },
    { hertz: hertz * k * r.between(1.0015, 1.004), decay: decay * 0.93, gain: g * 0.55 }, // no bell is quite round
  ]);
  const out = ring(partials, 4.6, 0.0012);
  put(out, filter(shape(white(r, 0.03), hit(0.0004, 0.004)), 'band', 1500, 0.8), 0, 0.3);
  return shape(out, (t) => 1 - ease(3.6, 4.6, t));
}

export const creatures: Makers<'sheep' | 'duck' | 'geese' | 'songbird' | 'cuckoo' | 'owl' | 'bull' | 'frogs' | 'bell'> = {
  sheep: {
    takes: 4,
    same: ({ who = 0 }) => String(who),
    make: (r, { who = 0 }) => bleat(r, FLOCK[who] ?? FLOCK[0]),
  },
  duck: {
    takes: 3,
    same: () => '',
    make(r) {
      const out = blank(1.15);
      const pitch = r.near(212, 0.05);
      // She tells a joke, and laughs at it, less and less.
      for (let k = 0, t = 0, n = r.whole(4, 5); k < n; k++) {
        const s = (k === 0 ? 0.19 : 0.135) * r.near(1, 0.08);
        put(out, quack(r, pitch * 0.965 ** k * r.near(1, 0.02), s), t, k === 0 ? 0.8 : 0.84 ** (k - 1));
        t += s + r.near(k === 0 ? 0.07 : 0.055, 0.15);
      }
      return out;
    },
  },
  geese: {
    same: ({ on = 'water' }) => on,
    takes: 2,
    make(r, given) {
      const { on = 'water' } = given;
      const tape = new Tape(2.9);
      const down = 1.0;
      const flight: Curve = (t) => mix(-0.45, 0, ease(0, down + 0.4, t));
      // Heavy birds: the wings are heard before the birds are believed.
      for (let t = 0; t < down + 0.15; t += r.near(0.15, 0.1)) tape.add(wingbeat(r), t, 0.3 * mix(0.5, 1, t / down), flight(t) + r.swing() * 0.1);
      const flock = [r.near(292, 0.04), r.near(334, 0.04), r.near(262, 0.04)];
      for (let t = 0.02, k = 0; t < down + 0.9; t += r.between(0.14, 0.32), k++) tape.add(honk(r, flock[k % 3] * r.near(1, 0.03)), t, r.between(0.4, 0.85) * (t > down + 0.5 ? 0.55 : 1), flight(t) + (k % 3 - 1) * 0.1);
      for (let k = 0; k < 3; k++) {
        const at = down + k * r.between(0.15, 0.24);
        const where = (k - 1) * 0.12;
        const skid: Curve = (t) => ease(0, 0.03, t) * (1 - ease(0.1, 0.6, t));
        if (on === 'water') {
          // They put their feet down first and ski.
          tape.sweep(rush(r, 0.62, lines([0, 2300], [0.6, 900]), 260, skid), at, 0.5, (t) => where + 0.16 * (t - at));
          tape.add(water.splash.make(r, { ...given, size: 0.5 }) as Wave, at + 0.36, 0.5, where + 0.1);
          bubbling(r, tape, { from: at, to: at + 0.8, rate: () => 60, size: [1.5, 6], level: () => 0.1, pan: () => where + r.swing() * 0.15 });
        } else if (on === 'ice') {
          tape.sweep(sheet(r, 0.75, lines([0, 2400], [0.7, 1000]), (t) => ease(0, 0.01, t) * (1 - ease(0.15, 0.72, t)), 0.15), at, 0.3, (t) => where + 0.4 * (t - at));
          for (let j = 0, t = at; j < 4; j++, t += r.between(0.07, 0.17)) tape.add(thump(r, r.between(150, 230), 0.03, 0.3, 0.4), t, 0.6 * 0.75 ** j, where + 0.1 * j);
        } else {
          for (let j = 0, t = at; j < 5; j++, t += r.near(0.09, 0.15)) {
            tape.add(thump(r, r.between(105, 140), 0.02, 0.3, 1), t, 0.45 * 0.82 ** j, where + 0.03 * j);
            tape.add(rustle(r, 0.09, 1200, 1100, hit(0.004, 0.02)), t, 0.5 * 0.82 ** j, where + 0.03 * j);
          }
        }
      }
      // Offended.
      if (on === 'ice') for (let k = 0, t = down + 0.95; k < 3; k++, t += 0.2) tape.add(honk(r, 360 * r.near(1, 0.04)), t, 0.7 - 0.12 * k, 0.25);
      return tape;
    },
  },
  songbird: {
    takes: 3,
    same: ({ who }) => who ?? 'any',
    make: (r, { who }) => (SONGS[who ?? r.pick(BIRDS)] ?? SONGS.blackbird)(r),
  },
  cuckoo: {
    takes: 2,
    same: () => '',
    make(r) {
      const out = blank(1.75);
      const high = r.near(659, 0.012);
      const low = high * 2 ** (-r.between(3.4, 4) / 12);
      for (const at of [0, 1.02]) {
        put(out, hoot(r, 0.19, glide([0, high * 0.96], [0.03, high], [0.19, high * 0.985]), swell(0.022, 0.19, 0.09)), at, 0.92);
        put(out, hoot(r, 0.33, glide([0, low * 1.02], [0.05, low], [0.33, low * 0.975]), swell(0.03, 0.33, 0.2)), at + 0.29, 1);
      }
      return out;
    },
  },
  owl: {
    takes: 2,
    same: () => '',
    make(r) {
      const out = blank(3.2);
      const f = r.near(735, 0.03);
      put(out, hoot(r, 0.62, glide([0, f * 0.94], [0.12, f], [0.62, f * 0.9]), swell(0.09, 0.62, 0.25), 0.2), 0, 0.85);
      // A pause in which one waits for the rest.
      const again = 1.28 + r.between(0, 0.15);
      put(out, hoot(r, 0.13, () => f * 0.93, swell(0.03, 0.13, 0.07), 0.2), again, 0.4);
      const beat = r.near(8.5, 0.05);
      const s = 1.35;
      put(out, hoot(r, s, glide([0, f * 0.93], [0.6, f * 1.0], [s, f * 0.88]), (t) =>
        swell(0.12, s, 0.4)(t) * (1 - 0.78 * (1 - ease(0.45, 0.75, t)) * (0.5 + 0.5 * Math.cos(t * beat * 6.283))), 0.2), again + 0.3, 1);
      return out;
    },
  },
  bull: {
    takes: 3,
    same: ({ does = 'breathes' }) => does,
    louder: ({ does = 'breathes' }) => ({ breathes: 0, snorts: 7, lows: 9.5 })[does] ?? 0,
    make(r, { does = 'breathes' }) {
      if (does === 'lows') {
        const s = r.between(1.55, 1.9);
        const p = r.near(94, 0.04);
        const open = s * 0.3;
        return voice(r, s + 0.05, {
          pitch: glide([0, p * 0.82], [open, p * 1.14], [s * 0.6, p * 1.2], [s, p * 0.78]),
          level: (t) => ease(0, 0.14, t) * mix(0.45, 1, ease(open * 0.5, open * 1.4, t)) * (1 - ease(s * 0.7, s, t)),
          // "Mmm" through the nose, "oooh" as the mouth opens, and shut again.
          formants: [
            { hertz: glide([0, 215], [open * 0.7, 240], [open * 1.4, 455], [s * 0.7, 430], [s, 250]), width: 80, gain: 1 },
            { hertz: glide([0, 700], [open * 1.4, 890], [s * 0.7, 830], [s, 640]), width: 110, gain: 0.55 },
            { hertz: 2150, width: 260, gain: 0.07 },
            { hertz: 130, width: 90, gain: 0.5 }, // the chest
          ],
          breath: 0.1,
          rough: 0.045,
        });
      }
      const air = (seconds: number, low: Curve, high: number, level: Curve) => {
        const x = pink(r, seconds);
        const nose = filter(x.slice(), 'band', low, 2);
        return shape(sum(nose, gain(filter(x, 'band', high, 1.4), 0.4)), level);
      };
      if (does === 'snorts') {
        const s = r.between(0.4, 0.5);
        const beat = r.near(25, 0.08);
        const out = air(s, lines([0, 520], [0.08, 380], [s, 260]), 1350, (t) => ease(0, 0.008, t) * Math.exp(-t / 0.13) * (1 - 0.6 * ease(0.03, 0.1, t) * (0.5 + 0.5 * Math.sin(t * beat * 6.283))) * (1 - ease(s * 0.8, s, t)));
        put(out, thump(r, 82, 0.04, 0.4, 0.6), 0, 0.1);
        return out;
      }
      const out = blank(2.5);
      put(out, air(0.85, lines([0, 330], [0.8, 520]), 1250, swell(0.4, 0.85, 0.2)), 0, 0.6);
      put(out, air(1.25, lines([0, 420], [1.2, 230]), 980, (t) => ease(0, 0.06, t) * Math.exp(-t / 0.42) * (1 - ease(0.9, 1.25, t)) * (1 - 0.3 * Math.exp(-t / 0.12) * Math.sin(t * 130))), 1.12, 1);
      return out;
    },
  },
  frogs: {
    same: ({ duration = 1.8 }) => duration.toFixed(1),
    takes: 3,
    make(r, { duration = 1.8 }) {
      const tape = new Tape(duration + 0.6);
      const all = [1.12, 0.9, 1].map((size) => ({ size: r.near(size, 0.05), pan: r.swing() * 0.3, level: r.between(0.45, 1) }));
      // One begins, one answers, one always comes in late.
      for (let t = 0, k = 0; t < duration; t += r.between(0.26, 0.5), k++) {
        const f = all[k % (k > 3 ? 3 : 2)];
        tape.add(croak(r, f.size), t, f.level, f.pan);
      }
      return tape;
    },
  },
  bell: {
    same: ({ strokes = 1 }) => String(strokes),
    takes: 1,
    make(r, { strokes = 1 }) {
      const n = clamp(Math.round(strokes), 1, 12);
      const tape = new Tape(4.7 + 1.55 * (n - 1));
      const one = strike(r, 587.3);
      for (let k = 0; k < n; k++) tape.add(one, k * 1.55 + (k ? r.swing() * 0.03 : 0), r.between(0.85, 1));
      return tape;
    },
  },
};
