import type { AudioEngine, Breath } from '../../src/audio/engine.ts';
import type { Music, SongText } from '../../src/audio/music/index.ts';
import type { Sfx, SoundInfo } from '../../src/audio/sfx/index.ts';
import type { Squeeze } from '../../src/audio/sfx/loops.ts';
import { poke, SEASIDE } from './scenarios-act2.ts';
import { BELLY } from './scenarios-act3.ts';
import { defaults } from '../../src/audio/sfx/catalogue.ts';

/** What a script sees 60 times a second. `t` is in seconds. */
export interface Stage {
  t: number;
  dt: number;
  audio: AudioEngine;
  sfx: Sfx;
  /** Only in scenarios with `music: true`. */
  music: Music;
  /** True once, in the frame that reaches `at`. */
  at(at: number): boolean;
  /** True every `gap` seconds, from `from` to `to`. */
  every(gap: number, from?: number, to?: number): boolean;
  /** Any memory the script wants. */
  mem: Record<string, unknown>;
}
export interface Scenario {
  about: string;
  seconds: number;
  /** When the sound to be timed is asked for. */
  called?: number;
  music?: boolean;
  /** What the band begins with. Default: Act I. */
  song?: SongText;
  /** Default: 2.4 s, steady. */
  breath?(t: number): Partial<Breath>;
  frame(s: Stage): void;
}

const ramp = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const CALL = 0.1;

/** How to show one sound of the catalogue: a shot is called once, a hold and a state are swept through their range. */
export function demo(info: SoundInfo, over: Record<string, unknown>, seconds?: number): Scenario {
  const p = defaults(info, over);
  const f = (s: Stage): ((p: unknown) => unknown) => (s.sfx[info.id] as (p: unknown) => unknown).bind(s.sfx);
  const about = `${info.id} ${Object.entries(p).map(([k, v]) => `${k}=${v}`).join(' ')}`;
  if (info.kind === 'hold') {
    const swept = info.sweep ?? 'force';
    return {
      about: `${about}; ${swept} 0 to 1 in 1.2 s, then in`, seconds: seconds ?? 1.9, called: CALL,
      frame: (s) => {
        if (s.at(CALL)) s.mem['h'] = f(s)({ ...p, [swept]: swept in over ? over[swept] : 0.05 });
        const h = s.mem['h'] as Pick<Squeeze, 'release'> & { set(p: Record<string, number>): void } | undefined;
        if (!(swept in over)) h?.set({ [swept]: ramp(s.t, CALL, CALL + 1.2) });
        if (s.at(CALL + 1.4)) h?.release(true);
      },
    };
  }
  if (info.kind === 'state') {
    const key = info.id === 'crowd' ? 'mood' : info.id === 'motor' ? 'rev' : info.id === 'dive' ? 'depth' : 'strain', end = seconds ?? 5;
    return {
      about: `${about}; ${key in over ? 'steady' : `${key} 0 to 1`}`, seconds: end, called: CALL,
      frame: (s) => {
        if (s.t < CALL) return;
        // From within, of course.
        if (info.id === 'hull') s.audio.dive(1);
        if (info.id === 'dive') return void s.sfx.dive({ depth: key in over ? Number(over[key]) : 2 * ramp(s.t, 0.4, 2.1) - 2 * ramp(s.t, 2.7, 4.2) });
        if (s.t > end - 0.4) return void f(s)(info.id === 'motor' ? null : { ...p, people: 0, strain: 0 });
        f(s)({ ...p, [key]: key in over ? over[key] : ramp(s.t, info.id === 'crowd' ? 2.4 : CALL, end - 0.8) });
      },
    };
  }
  const len: Record<string, number> = { burst: 4.4, driveOff: 4.4, fanfare: 3, purchase: 1.8, total: 2.8, hubcap: 2.4, snore: 2.1, rivet: 1.4, brake: 1.6, pfft: 5.5, wobble: 1.8, slosh: 1.8, shout: 1.6, boards: 2.6, arrives: 1.9, fold: 1.8, folding: 1.7, relief: 2.4, shaken: 2.8, parcels: 2.4, tube: 2.2, doorbell: 2.6, calling: 2.2 };
  return { about, seconds: seconds ?? len[info.id] ?? 1.3, called: CALL, frame: (s) => void (s.at(CALL) && f(s)(p)) };
}

/** The same with the ear on another level (Act III). It gets there first. */
export function at(d: Scenario, depth: number): Scenario {
  const lead = 0.3999;
  return {
    ...d, about: `${d.about}, heard at depth ${depth}`, seconds: d.seconds + lead, called: (d.called ?? 0) + lead,
    frame: (s) => {
      if (s.at(0)) s.audio.dive(depth);
      s.t -= lead;
      if (s.t >= 0) d.frame(s);
      s.t += lead;
    },
  };
}

/** The same heard from inside the bus. The muffle gets time to close first. */
export function muffled(d: Scenario): Scenario {
  // Not a whole number of frames, or rounding would let a cue fall between two of them.
  const lead = 0.595;
  return {
    ...d, about: `${d.about}, muffled`, seconds: d.seconds + lead, called: (d.called ?? 0) + lead,
    frame: (s) => {
      if (s.at(0)) s.audio.muffle(1);
      s.t -= lead;
      if (s.t >= 0) d.frame(s);
      s.t += lead;
    },
  };
}

export const SCENARIOS: Record<string, Scenario> = {
  shift: {
    about: 'one round as it will be played: idle, boarding, shoves on and off the breath, strain, saved by the horn, fares; then again until it bursts',
    seconds: 40,
    frame(s) {
      const { sfx, t } = s, second = t > 21, u = second ? t - 21 : t, m = s.mem as { people?: number; h?: Squeeze | null; scream?: { stop(): void } };
      m.people ??= 6;
      if (s.at(0.2) || s.at(20.4)) sfx.brake({ x: 900 });
      const strain = second ? ramp(u, 1, 13.4) : ramp(u, 3, 15) * 0.86;
      const gone = second ? u > 14.2 : u > 15.8;
      if (!gone) {
        sfx.motor({ rev: 0, load: strain });
        sfx.crowd({ people: m.people, mood: Math.max(0, strain * 1.3 - 0.35) });
        sfx.tremble({ strain: ramp(strain, 0.7, 1) });
        sfx.kettle({ strain: ramp(strain, 0.6, 1) });
        if (s.every(1.7, second ? 24 : 6)) sfx.creak({ strain, x: 700 + 500 * Math.sin(t * 7) });
        if (strain > 0.4 && s.every(2.3)) sfx.stretch({ strain, x: 1200 });
        if (strain > 0.5 && s.every(2.9)) sfx.glass({ force: strain, x: 1100 });
        if (strain > 0.7 && s.every(1.3)) sfx.rivet({ x: 800 + 300 * Math.sin(t * 5) });
      }
      if (s.at(1.2)) sfx.patter({ count: 6, time: 1.4, x: 500 });
      // A shove every 1.4 s: two good ones on the exhale, then one that is not.
      const k = Math.floor((u - 3) / 1.4), v = (u - 3) % 1.4;
      if (u > 3 && k < 8) {
        if (v < 0.017) m.h = sfx.squeeze({ force: 0.1, strain, x: 640 });
        if (v < 0.45) m.h?.set({ force: v / 0.45, strain });
        if (v >= 0.45 && v < 0.467) {
          m.h?.release(true);
          m.h = null;
          m.people += 3 + k;
          if (k % 3 === 2) sfx.thud({ force: 0.8, x: 640 });
          else sfx.pop({ grade: k % 3 === 0 ? 'perfect' : 'good', streak: 1 + k, x: 640 });
          sfx.ripple({ x: 640, force: 0.7 });
        }
      }
      if (s.at(15)) m.scream = sfx.scream({ people: 40 });
      if (s.at(15.4)) {
        m.scream?.stop();
        sfx.horn();
      }
      if (s.at(15.8)) {
        sfx.kettle({ strain: 0 });
        sfx.tremble({ strain: 0 });
        sfx.crowd({ people: 0 });
        sfx.driveOff({ load: 0.8 });
      }
      if (t > 17.6 && t < 19.3 && s.every(0.075)) sfx.coin({ step: Math.round((t - 17.6) / 0.075), x: 700 + (t - 17.6) * 200 });
      if (s.at(19.4)) sfx.total({ cram: 2.8 });
      if (s.at(34.4)) sfx.scream({ people: 60 });
      if (s.at(35.05)) {
        sfx.burst({ people: 60, strain: 1 });
        sfx.motor(null);
      }
      if (s.at(39)) sfx.scold();
    },
  },
  worst: {
    about: 'the loudest moment possible: 100 people, kettle, rattle, scream, three hands, and a burst with a fanfare and fares on top',
    seconds: 7,
    frame({ sfx, t, at, every, mem }) {
      if (t < 2) {
        sfx.crowd({ people: 150, mood: 1 });
        sfx.kettle({ strain: 1 });
        sfx.tremble({ strain: 1 });
      }
      if (t < 5) sfx.motor({ rev: t < 2 ? 1 : 0.3, load: 1 });
      if (at(0.4)) mem['h'] = [400, 960, 1500].map((x) => sfx.squeeze({ force: 1, strain: 1, x }));
      if (every(0.1, 0.4, 2)) {
        sfx.rivet({ x: 900 });
        sfx.creak({ strain: 1 });
        sfx.pop({ grade: 'perfect', streak: 8 });
        sfx.thud({ force: 1 });
        sfx.ripple({ force: 1, count: 9 });
      }
      if (at(1.4)) sfx.scream({ people: 100 });
      if (at(2)) {
        sfx.burst({ people: 100, strain: 1 });
        sfx.horn({ mood: 'proud' });
      }
      if (at(2.4)) sfx.fanfare({ tier: 3 });
      if (at(2.6)) sfx.total({ cram: 3 });
      if (every(0.05, 2.5, 5)) sfx.coin({ step: Math.round(t * 20), value: 1 });
    },
  },
  desk: {
    about: 'the mixing desk, one step a second: left, right, middle, muffled, muffled but inside, paused, paused button, then a tone on the music bus, ducked by a burst',
    seconds: 10,
    frame({ sfx, audio, at, mem }) {
      const pop = (o = {}): void => sfx.pop({ grade: 'perfect', ...o });
      if (at(0.1)) pop({ x: 0 });
      if (at(1)) pop({ x: 1920 });
      if (at(2)) pop();
      if (at(2.7)) audio.muffle(1);
      if (at(3)) pop();
      if (at(4)) pop({ inside: true });
      if (at(4.7)) (audio.muffle(0), audio.pause(true));
      if (at(5)) pop();
      if (at(6)) sfx.press({});
      if (at(6.8)) {
        audio.pause(false);
        const o = new OscillatorNode(audio.ctx!, { frequency: 6000 });
        o.connect(new GainNode(audio.ctx!, { gain: 0.1 })).connect(audio.input('music'));
        o.start();
        mem['o'] = o;
      }
      if (at(8)) sfx.burst({ people: 1, landings: false, gain: -40 });
    },
  },
  breath: {
    about: '60 people, calm, four breaths of 2.4 s; the exhale starts at 1.6 s of each',
    seconds: 10,
    frame: ({ sfx }) => sfx.crowd({ people: 60, mood: 0 }),
  },
  hammer: {
    about: 'every sound of the catalogue over and over, 25 calls a second, for a minute, then 6 s of silence: nodes must not grow, and all must go',
    seconds: 66,
    frame(s) {
      const { sfx, t, audio } = s, r = audio.rng;
      if (s.at(60)) sfx.silence();
      if (t >= 60) return;
      sfx.crowd({ people: 1 + (t * 9) % 150 + (t > 30 ? 60 * (t - 30) : 0), mood: (t * 0.13) % 1 });
      sfx.kettle({ strain: (t * 0.31) % 1 });
      sfx.tremble({ strain: (t * 0.23) % 1 });
      sfx.motor({ rev: (t * 0.17) % 1, load: 0.5 });
      if (s.every(0.2)) {
        (s.mem['h'] as Squeeze | undefined)?.release(r.chance(0.5));
        s.mem['h'] = sfx.squeeze({ force: r.next(), strain: r.next() });
      }
      if (!s.every(0.04)) return;
      const shots = [
        () => sfx.pop({ grade: 'perfect', streak: r.int(9) }), () => sfx.pop({ grade: 'good' }), () => sfx.thud({}), () => sfx.ripple({}), () => sfx.coin({ step: r.int(40) }),
        () => sfx.rivet(), () => sfx.creak({ strain: r.next() }), () => sfx.landing(), () => sfx.hover(), () => sfx.press(), () => sfx.horn(), () => sfx.ay(),
        () => sfx.giggle(), () => sfx.purchase(), () => sfx.total({ cram: 3 }), () => sfx.burst({ people: 40 }), () => sfx.fanfare({ tier: 3 }), () => sfx.patter(), () => sfx.driveOff(),
        () => sfx.scream(), () => sfx.brake(), () => sfx.stretch({ strain: 1 }), () => sfx.glass(), () => sfx.cannotAfford(),
        ...poke(sfx, r),
      ];
      r.pick(shots)();
    },
  },
};

// The band

const BAR = 2.6;
const steady = (period: number) => (t: number): Partial<Breath> => ({ phase: (t / period) % 1, period });

/** The breath when its length changes: `[from second, seconds of a bar]`, ramped if a third number says how long that takes. */
export function pace(steps: readonly (readonly [number, number, number?])[]): (t: number) => Partial<Breath> {
  const at = (t: number): number => {
    let p = steps[0]![1];
    for (const [from, to, ramp = 0] of steps) if (t >= from) p = ramp > 0 ? p + (to - p) * Math.min(1, (t - from) / ramp) : to;
    return p;
  };
  // As the game does it: a step at a time.
  let last = 0, phase = 0;
  return (t) => {
    if (t < last) last = phase = 0;
    for (; last + 1 / 120 <= t + 1e-9; last += 1 / 120) phase += 1 / 120 / at(last);
    return { phase: phase % 1, period: at(t) };
  };
}

/** One evening in two minutes: empty, filling up, full, strained, the scream, the burst, picking up the pieces, one good trip, away. */
function evening(effects: boolean): Scenario {
  return {
    about: `the band in two minutes${effects ? ', with the effects of a real trip' : ''}: empty to 10 s, full from 62 s, strain from 75 s, scream at 88, burst at 88.6, back by 102, pays out at 112`,
    seconds: 121, music: true, breath: steady(BAR),
    frame(s) {
      const { t, music, sfx } = s, m = s.mem as { h?: Squeeze | null; people?: number; row?: number };
      const second = t > 88.6;
      const fill = second ? ramp(t, 95, 112) * 0.75 : ramp(t, 9, 62), strain = second ? ramp(t, 100, 112) * 0.5 : ramp(t, 40, 75) * 0.35 + ramp(t, 75, 87.5) * 0.65;
      if (t < 112) music.set({ scene: 'board', fill, strain, scream: t >= 88 && !second });
      if (s.at(88.6)) {
        music.burst();
        // As the burst's own sound does.
        if (!effects) s.audio.duck('music', -14, 2.2);
      }
      if (s.at(112)) music.payout();
      m.people ??= 7;
      m.row ??= 0;
      const boarding = (t > 5 && t < 88) || (t > 94 && t < 111);
      // A shove in every bar, on the long beat; every fifth goes wrong. While it gets tight, two bars out of three.
      const bar = Math.floor(t / BAR), into = t - bar * BAR, wrong = bar % 5 === 4, mark = wrong ? 0.9 : BAR * (6 / 9) + 0.12;
      const now = boarding && !(bar % 3 === 2 && strain > 0.6);
      if (now && into >= mark && into - s.dt < mark) {
        m.row = wrong ? 0 : m.row + 1;
        m.people += 2;
        music.streak(m.row);
        if (effects) {
          m.h?.release(true);
          m.h = null;
          if (wrong) sfx.thud({ force: 0.8, x: 640 });
          else sfx.pop({ grade: 'perfect', streak: m.row, x: 640 });
          sfx.ripple({ x: 640, force: 0.7 });
        }
      }
      if (!effects) return;
      if (now && into >= mark - 0.45 && into - s.dt < mark - 0.45) m.h = sfx.squeeze({ force: 0.1, strain, x: 640 });
      if (m.h && into < mark) m.h.set({ force: Math.min(1, (into - mark + 0.45) / 0.45), strain });
      if (t < 88.6 || (t > 94 && t < 113)) {
        sfx.motor({ rev: 0, load: strain });
        sfx.crowd({ people: m.people, mood: Math.max(0, strain * 1.3 - 0.4) });
        sfx.kettle({ strain: ramp(strain, 0.6, 1) });
        sfx.tremble({ strain: ramp(strain, 0.7, 1) });
        if (s.every(1.7, 20)) sfx.creak({ strain, x: 900 });
        if (strain > 0.7 && s.every(1.3)) sfx.rivet({ x: 1100 });
      }
      if (s.at(88)) sfx.scream({ people: 60 });
      if (s.at(88.6)) (sfx.burst({ people: 60, strain: 1 }), sfx.motor(null), (m.people = 7));
      if (s.at(111.9)) sfx.horn();
      if (s.at(113)) (sfx.crowd({ people: 0 }), sfx.driveOff({ load: 0.5 }));
      if (t > 113.2 && t < 114.9 && s.every(0.075)) sfx.coin({ step: Math.round((t - 113.2) / 0.075), x: 700 });
      if (s.at(115)) sfx.total({ cram: 2.2 });
    },
  };
}

Object.assign(SCENARIOS, {
  band: evening(false),
  evening: evening(true),
  form: {
    about: 'the whole of Act I, twice round, 112 bars of 2.6 s, for a bus that is nearly full; the second time lute and clarinet change places in A, C and E', seconds: 112 * BAR + 2, music: true, breath: steady(BAR),
    frame: ({ music }) => music.set({ scene: 'board', fill: 0.8, strain: 0.2 }),
  },
  alone: { about: 'an empty bus: lute and soft drum, 16 bars', seconds: 16 * BAR, music: true, breath: steady(BAR), frame: ({ music }) => music.set({ scene: 'board', fill: 0, strain: 0 }) },
  light: { about: 'fill 0.35: with bass and tambourine, 16 bars', seconds: 16 * BAR, music: true, breath: steady(BAR), frame: ({ music }) => music.set({ scene: 'board', fill: 0.35, strain: 0 }) },
  packed: { about: 'fill 1, calm, 24 bars', seconds: 24 * BAR, music: true, breath: steady(BAR), frame: ({ music }) => music.set({ scene: 'board', fill: 1, strain: 0.3 }) },
  nervous: { about: 'fill 0.9; strain 0.6 for 8 bars, then 0.9 for 8', seconds: 16 * BAR, music: true, breath: steady(BAR), frame: ({ music, t }) => music.set({ scene: 'board', fill: 0.9, strain: t < 8 * BAR ? 0.6 : 0.9 }) },
  title: { about: 'title and idle, 8 bars of 3 s', seconds: 24, music: true, breath: steady(3), frame: ({ music }) => music.set({ scene: 'title' }) },
  ride: { about: 'on the road, 8 bars', seconds: 8 * BAR, music: true, breath: steady(BAR), frame: ({ music }) => music.set({ scene: 'ride' }) },
  shop: { about: 'garage and pause, 8 bars', seconds: 8 * BAR, music: true, breath: steady(BAR), frame: ({ music }) => music.set({ scene: 'shop' }) },
  tempo: {
    about: 'a full bus whose breath changes: 2.6 s; at once 1.6 s at 15 s; slowly to 4 s from 28 to 38 s; at once 2.2 s in the middle of a bar at 51.3 s',
    seconds: 64, music: true, breath: pace([[0, 2.6], [15, 1.6], [28, 4, 10], [51.3, 2.2]]), frame: ({ music }) => music.set({ scene: 'board', fill: 0.7, strain: 0.1 }),
  },
  gasp: {
    about: 'the megaphone: at 6.2 s, 11.4 s and 17 s the rest of the inhale takes 0.2 s; from 24 s time runs ten times as fast for 4 s',
    seconds: 34, music: true,
    breath: (() => {
      let phase = 0, last = 0, rush = false;
      return (t: number) => {
        if (t < last) phase = last = 0;
        let rate = 1 / BAR;
        for (; last + 1 / 120 <= t + 1e-9; last += 1 / 120) {
          for (const at of [6.2, 11.4, 17]) if (last < at && last + 1 / 120 >= at) rush = phase < 6 / 9;
          if (phase >= 6 / 9) rush = false;
          rate = rush ? 1 / 0.45 : last > 24 && last < 28 ? 10 / BAR : 1 / BAR;
          phase = (phase + rate / 120) % 1;
        }
        return { phase, period: 1 / rate };
      };
    })(),
    frame: ({ music }) => music.set({ scene: 'board', fill: 0.7, strain: 0.1 }),
  },
  menu: {
    about: 'the breath stands still from 8 s to 16 s (a menu): thin music goes on by itself, then the band is back',
    seconds: 26, music: true, breath: (t: number) => ({ phase: ((t < 8 ? t : t < 16 ? 8 : t - 8) / BAR) % 1, period: BAR }),
    frame: ({ music, t }) => music.set({ scene: t >= 8 && t < 16 ? 'shop' : 'board', fill: 0.7, strain: 0 }),
  },
} satisfies Record<string, Scenario>);
Object.assign(SCENARIOS, SEASIDE, BELLY);
