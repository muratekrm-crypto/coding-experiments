import type { AudioEngine } from '../../src/audio/engine.ts';
import type { Sfx, SoundInfo } from '../../src/audio/sfx/index.ts';
import type { Squeeze } from '../../src/audio/sfx/loops.ts';
import { defaults } from '../../src/audio/sfx/catalogue.ts';

/** What a script sees 60 times a second. `t` is in seconds. */
export interface Stage {
  t: number;
  dt: number;
  audio: AudioEngine;
  sfx: Sfx;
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
    return {
      about: `${about}; force 0 to 1 in 1.2 s, then in`, seconds: seconds ?? 1.9, called: CALL,
      frame: (s) => {
        if (s.at(CALL)) s.mem['h'] = f(s)({ ...p, force: 'force' in over ? over['force'] : 0.05 });
        const h = s.mem['h'] as Squeeze | undefined;
        if (!('force' in over)) h?.set({ force: ramp(s.t, CALL, CALL + 1.2) });
        if (s.at(CALL + 1.4)) h?.release(true);
      },
    };
  }
  if (info.kind === 'state') {
    const key = info.id === 'crowd' ? 'mood' : info.id === 'motor' ? 'rev' : 'strain', end = seconds ?? 5;
    return {
      about: `${about}; ${key in over ? 'steady' : `${key} 0 to 1`}`, seconds: end, called: CALL,
      frame: (s) => {
        if (s.t < CALL) return;
        if (s.t > end - 0.4) return void f(s)(info.id === 'motor' ? null : { ...p, people: 0, strain: 0 });
        f(s)({ ...p, [key]: key in over ? over[key] : ramp(s.t, info.id === 'crowd' ? 2.4 : CALL, end - 0.8) });
      },
    };
  }
  const len: Record<string, number> = { burst: 4.4, driveOff: 4.4, fanfare: 3, purchase: 1.8, total: 2.8, hubcap: 2.4, snore: 2.1, rivet: 1.4, brake: 1.6 };
  return { about, seconds: seconds ?? len[info.id] ?? 1.3, called: CALL, frame: (s) => void (s.at(CALL) && f(s)(p)) };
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
      sfx.crowd({ people: 1 + (t * 9) % 150, mood: (t * 0.13) % 1 });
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
      ];
      r.pick(shots)();
    },
  },
};
