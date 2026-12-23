import type { Breath } from '../../src/audio/engine.ts';
import { ACT_2 } from '../../src/audio/music/index.ts';
import type { Bubble, Knead, Leaving, Sfx } from '../../src/audio/sfx/index.ts';
import type { Rng } from '../../src/engine/rng.ts';
import type { Scenario } from './scenarios.ts';

// Act II: its band and, further down, its sounds.

/** Lazier than Act I. */
export const BAR_2 = 3;
const steady = (period: number) => (t: number): Partial<Breath> => ({ phase: (t / period) % 1, period });
const band = (about: string, bars: number, mood: (t: number) => Parameters<import('../../src/audio/music/index.ts').Music['set']>[0], bar = BAR_2): Scenario =>
  ({ about, seconds: bars * bar, music: true, song: ACT_2, breath: steady(bar), frame: ({ music, t }) => music.set(mood(t)) });

/** Every short sound of Act II, for hammering. */
export const poke = (sfx: Sfx, r: Rng): (() => unknown)[] => [
  () => sfx.pocket({ size: r.next() }), () => sfx.pfft({ size: r.next(), through: r.pick(['vent', 'door'] as const) }), () => sfx.leak({ size: r.next() }), () => sfx.wobble({ size: r.next() }),
  () => sfx.slosh(), () => sfx.rubber({ strain: r.next() }), () => sfx.vent({ open: r.chance(0.5) }), () => sfx.patch(), () => sfx.whistle({ mood: r.pick(['ready', 'go', 'stop', 'tired'] as const) }),
  () => sfx.shout({ call: r.pick(['hop', 'heave', 'go', 'full', 'pack'] as const) }), () => sfx.heft({ voice: true }), () => sfx.boards({ group: r.pick(['family', 'team', 'wedding', 'brass'] as const) }),
  () => sfx.burst({ people: 40, belly: r.next() }),
  () => sfx.knead({ pressure: r.next(), speed: r.next() })?.release(), () => sfx.bubble({ speed: r.next(), size: r.next() })?.release(r.chance(0.5)),
];

export const SEASIDE: Record<string, Scenario> = {
  'alone-2': band('Act II, an empty bus: accordion, finger cymbals, soft drum, 16 bars', 16, () => ({ scene: 'board', fill: 0, strain: 0 })),
  'light-2': band('Act II, fill 0.4: with lute, bass and mandolin, 16 bars', 16, () => ({ scene: 'board', fill: 0.4, strain: 0 })),
  'packed-2': band('Act II, fill 1, calm, 32 bars', 32, () => ({ scene: 'board', fill: 1, strain: 0.3 })),
  'nervous-2': band('Act II, fill 0.9; strain 0.6 for 8 bars, then 0.9 for 8', 16, (t) => ({ scene: 'board', fill: 0.9, strain: t < 8 * BAR_2 ? 0.6 : 0.9 })),
  'ride-2': band('Act II, along the coast, 8 bars', 8, () => ({ scene: 'ride' })),
  'title-2': band('Act II, nobody there, 8 bars', 8, () => ({ scene: 'title' })),
  'shop-2': band('Act II, garage and pause, 8 bars', 8, () => ({ scene: 'shop' })),
  'form-2': band('the whole of Act II once round, 56 bars of 3 s, for a bus that is nearly full', 56, () => ({ scene: 'board', fill: 0.85, strain: 0.2 })),
  'quick-2': band('Act II at Act I\'s pace and faster: 2 s a bar', 24, () => ({ scene: 'board', fill: 1, strain: 0.2 }), 2),
  arrive: {
    about: 'from Act I to Act II: the old tune, asked to change at 9 s; its tune on D, on G, and home on C; the flourish; an empty bus that fills up. The breath slows from 2.6 to 3 s',
    seconds: 60, music: true,
    breath: (() => {
      let last = 0, phase = 0;
      return (t: number) => {
        if (t < last) last = phase = 0;
        const period = 2.6 + 0.4 * Math.min(1, Math.max(0, (t - 10) / 8));
        for (; last + 1 / 120 <= t + 1e-9; last += 1 / 120) phase += 1 / 120 / period;
        return { phase: phase % 1, period };
      };
    })(),
    frame(s) {
      s.music.set({ scene: 'board', fill: s.t < 10 ? 0.95 : Math.min(1, Math.max(0, (s.t - 28) / 28)), strain: 0 });
      if (s.at(9)) s.music.play(ACT_2);
    },
  },
  dough: {
    about: 'a round of Act II with band and effects: groups board to a whistle, the hand kneads on every inhale and shoves on the exhale, a pocket is pushed to the vent, 150 people become 1,600, and then it lets go',
    seconds: 66, music: true, song: ACT_2, breath: steady(BAR_2),
    frame(s) {
      const { sfx, music, t } = s, m = s.mem as { k?: Knead | null; b?: Bubble | null; air?: Leaving | null };
      const bar = Math.floor(t / BAR_2), v = t % BAR_2, end = 51.4, on = t < end, full = Math.min(1, t / 48), x = 1100 + 120 * Math.sin(t * 5);
      if (t < 1) music.set({ scene: 'board', fill: 0.3, strain: 0 });
      if (on) {
        music.set({ scene: 'board', fill: 0.35 + 0.65 * full, strain: Math.max(0, full - 0.45) * 1.7 });
        sfx.crowd({ people: 150 * 11 ** full, mood: Math.max(0, full * 1.3 - 0.75) });
        sfx.motor({ rev: 0, load: full });
        sfx.kettle({ strain: Math.max(0, full - 0.7) * 3 });
        if (t > 30 && s.every(3.7)) sfx.rubber({ strain: full, x: 1300 });
        if (t > 24 && s.every(2.6)) sfx.leak({ size: full - 0.3, x: 1500 });
      }
      if (s.at(0.3)) sfx.whistle({ mood: 'ready', x: 500 });
      [[1.2, 'family'], [13.2, 'team'], [25.2, 'wedding'], [37.2, 'brass']].forEach(([at, group]) => s.at(at as number) && sfx.boards({ group: group as 'family', x: 420 }));
      if (on && bar >= 2) {
        // In: the hand kneads. Every fourth time there is air in it, which goes to the vent instead.
        const air = bar % 4 === 3;
        if (v < 1.75 && v > 0.15 && !m.k && !m.b) {
          if (air) (sfx.pocket({ size: 0.3 + 0.7 * full, x: 1000 }), (m.b = sfx.bubble({ speed: 0.3, size: 0.3 + 0.6 * full, x: 1000 })));
          else m.k = sfx.knead({ pressure: 0.2, speed: 0.2, strain: full, x });
        }
        const push = Math.sin(Math.PI * Math.min(1, v / 1.8));
        m.k?.set({ pressure: 0.25 + 0.7 * push, speed: 0.15 + 0.8 * Math.abs(Math.sin(t * 4.4)), strain: full, x });
        m.b?.set({ speed: 0.35 + 0.5 * Math.abs(Math.sin(t * 6)), near: v / 1.8, x: 1000 + 300 * v });
        if (v >= 1.75) {
          m.k?.release();
          m.b?.release(true);
          if (m.b) m.air = sfx.pfft({ size: 0.25 + 0.7 * full, x: 1540 });
          m.k = m.b = null;
        }
        // Out: the shove, exactly on the long beat; the conductor on the short one after it.
        if (!air && s.every(BAR_2, 2.02, end)) {
          sfx.pop({ grade: 'perfect', streak: 1 + (bar % 4), x: 640 });
          sfx.ripple({ x: 640, force: 0.8 });
          sfx.wobble({ size: full, force: 0.5 + 0.5 * full, delay: 0.09 });
        }
        if (s.every(BAR_2 * 2, 8.67, end)) sfx.heft({ voice: true, who: bar % 3, x: 420 });
      }
      if (s.at(49.6)) sfx.scream({ people: 100 });
      if (s.at(end)) {
        m.k?.release();
        m.b?.release();
        m.k = m.b = null;
        music.burst();
        sfx.motor(null);
        sfx.burst({ people: 100, strain: 1, belly: 1 });
      }
      if (s.at(57)) sfx.patch({ x: 1200 });
      if (s.at(59)) sfx.whistle({ mood: 'tired', x: 500 });
    },
  },
  'worst-2': {
    about: 'the loudest moment of Act II: 2,000 people, kettle, rattle, four hands in the dough, three pffffts, conductors, a brass band, and the belly bursts with a fanfare on top',
    seconds: 9,
    frame({ sfx, t, at, every }) {
      if (t < 2) (sfx.crowd({ people: 2000, mood: 1 }), sfx.kettle({ strain: 1 }), sfx.tremble({ strain: 1 }));
      if (t < 5) sfx.motor({ rev: t < 2 ? 1 : 0.3, load: 1 });
      if (at(0.3)) for (const x of [500, 1400]) (sfx.knead({ pressure: 1, speed: 1, strain: 1, x }), sfx.bubble({ speed: 1, size: 0.8, x }));
      if (at(0.4)) sfx.squeeze({ force: 1, strain: 1, x: 960 });
      if (every(0.1, 0.4, 2)) {
        sfx.pop({ grade: 'perfect', streak: 8 });
        sfx.heft({ force: 1, voice: true });
        sfx.wobble({ size: 1, force: 1 });
        sfx.rubber({ strain: 1 });
      }
      if (every(0.4, 0.4, 2)) (sfx.pfft({ size: 1, through: 'door' }), sfx.whistle({ mood: 'stop' }), sfx.patch(), sfx.slosh({ force: 1 }), sfx.boards({ group: 'brass' }), sfx.boards({ group: 'team' }));
      if (at(1.4)) sfx.scream({ people: 100 });
      if (at(2)) (sfx.burst({ people: 100, strain: 1, belly: 1 }), sfx.horn({ mood: 'proud' }));
      if (at(2.4)) (sfx.fanfare({ tier: 3 }), sfx.pfft({ size: 1 }));
      if (every(0.05, 2.5, 5)) sfx.coin({ step: Math.round(t * 20), value: 1 });
    },
  },
  masses: {
    about: 'a crowd grows from 100 to 2,000 in 12 s, calm, then 4 s of worry', seconds: 17, breath: steady(BAR_2),
    frame: ({ sfx, t }) => sfx.crowd({ people: t > 16.6 ? 0 : 100 * 20 ** Math.min(1, t / 12), mood: t < 12 ? 0 : Math.min(1, (t - 12) / 2) }),
  },
};
