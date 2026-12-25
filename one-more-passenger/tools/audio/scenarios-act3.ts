import type { Breath } from '../../src/audio/engine.ts';
import { ACT_2, ACT_3, type MusicState } from '../../src/audio/music/index.ts';
import { TRICK_SOUNDS } from '../../src/audio/sfx/act3.ts';
import type { Sfx } from '../../src/audio/sfx/index.ts';
import type { Rng } from '../../src/engine/rng.ts';
import { poke } from './scenarios-act2.ts';
import type { Scenario, Stage } from './scenarios.ts';

// Act III: three bands and three streets, one inside the other, and the way between them.

export const BAR_3 = 2.7;
const steady = (period: number) => (t: number): Partial<Breath> => ({ phase: (t / period) % 1, period });
const ramp = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));
const level = (fill: number, strain = 0): { fill: number; strain: number } => ({ fill, strain });
const band = (about: string, bars: number, depth: number, mood: (t: number) => MusicState, bar = BAR_3): Scenario => ({
  about: `Act III, ${about}, heard at depth ${depth}, ${bars} bars`, seconds: bars * bar, music: true, song: ACT_3, breath: steady(bar),
  frame: ({ audio, music, t }) => (audio.dive(depth), music.set(mood(t))),
});
const full = (): MusicState => ({ scene: 'board', fill: 1, strain: 0.3, inside: [level(0.8), level(0.7)] });

/** Every short sound of Act III, for hammering. */
export const parcelPoke = (sfx: Sfx, r: Rng): (() => unknown)[] => [
  () => sfx.arrives({ level: 1 + r.int(2) }), () => sfx.folding({ tight: r.next() }), () => sfx.fold({ tight: r.next(), size: r.next(), coins: r.chance(0.5) }), () => sfx.fold({ tight: 1, level: 2 }),
  () => sfx.stack({ height: r.next() }), () => sfx.relief({ room: r.next() }), () => sfx.shaken({ shock: 0.2, chain: r.chance(0.5) }), () => sfx.parcels({ saved: 4, lost: 3 }), () => sfx.apprentice({ what: r.pick(['takes', 'learnt', 'masters'] as const) }),
  () => sfx.tube(), () => sfx.doorbell({ urgent: r.chance(0.5) }), () => sfx.calling({ first: true }), () => sfx.burst({ people: 30, level: 1 }), () => sfx.pop({ level: 1, grade: 'perfect', streak: r.int(9) }), () => sfx.pop({ level: 2, grade: 'good' }),
  () => sfx.thud({ level: 1 }), () => sfx.scream({ level: 1, people: 40 }), () => sfx.driveOff({ level: 1 }),
  () => sfx.trick({ what: r.pick(TRICK_SOUNDS), n: r.int(4), force: r.next() }),
];

/** Something steady on one level, to hear nothing but the way to it. */
function way(on: 0 | 1 | 2, depth: (t: number) => number, kind: 'noise' | 'tones', seconds: number): Scenario {
  return {
    about: `${kind} on level ${on} while the ear moves`, seconds,
    frame({ audio, t, at, mem }) {
      audio.dive(depth(t));
      if (!at(0.1)) return;
      const ctx = audio.ctx!, g = new GainNode(ctx, { gain: 0.1 });
      if (kind === 'tones') {
        for (const hz of [110, 330]) (mem[`o${hz}`] = new OscillatorNode(ctx, { frequency: hz })), (mem[`o${hz}`] as OscillatorNode).connect(g), (mem[`o${hz}`] as OscillatorNode).start();
      } else {
        const b = new AudioBuffer({ length: 2 * ctx.sampleRate, numberOfChannels: 2, sampleRate: ctx.sampleRate });
        for (const ch of [0, 1]) for (let i = 0, d = b.getChannelData(ch); i < d.length; i++) d[i] = audio.rng.range(-1, 1);
        const src = new AudioBufferSourceNode(ctx, { buffer: b, loop: true });
        src.connect(g);
        src.start();
      }
      for (const bus of ['effects', 'music', 'crowd'] as const) g.connect(audio.input(bus, false, on));
    },
  };
}
/** Down to the bottom in 2 s, a second there, and up again. */
const there = (t: number): number => 2 * ramp(t, 0.5, 2.5) - 2 * ramp(t, 3.5, 5.5);
/** A hand that cannot make up its mind: up and down four times a second, then in jumps from one frame to the next. */
const nervous = (t: number): number => (t < 2.5 ? 1 - Math.cos(t * 25) : [0, 2, 1, 0, 1, 2][Math.floor(t * 5) % 6]!);

export const BELLY: Record<string, Scenario> = {
  'alone-3': band('an empty bus with an empty one in it', 16, 0, () => ({ scene: 'board', fill: 0, strain: 0, inside: [level(0)] })),
  'light-3': band('fill 0.4, inside 0.3', 16, 0, () => ({ scene: 'board', fill: 0.4, strain: 0, inside: [level(0.3)] })),
  'packed-3': band('everybody', 24, 0, full),
  'alone-3-in': band('an empty bus in an empty one', 8, 1, () => ({ scene: 'board', fill: 0, strain: 0, inside: [level(0)] })),
  'light-3-in': band('fill 0.4, inside 0.4', 8, 1, () => ({ scene: 'board', fill: 0.4, strain: 0, inside: [level(0.4)] })),
  'packed-3-in': band('everybody', 16, 1, full),
  'packed-3-deep': band('everybody', 12, 2, full),
  'nervous-3': band('strain 0.6 for 8 bars, then 0.9; inside 0.9', 16, 0, (t) => ({ scene: 'board', fill: 0.9, strain: t < 8 * BAR_3 ? 0.6 : 0.9, inside: [level(0.9, 0.9)] })),
  'nervous-3-in': band('strain 0.9 inside, calm outside', 8, 1, () => ({ scene: 'board', fill: 0.9, strain: 0.2, inside: [level(0.9, 0.9), level(0.9, 0.9)] })),
  'ride-3': band('on the road', 8, 0, () => ({ scene: 'ride', inside: [level(0.5)] })),
  'title-3': band('nobody there but the music box', 8, 0, () => ({ scene: 'title', inside: [] }), 3),
  'shop-3': band('garage and pause', 8, 0, () => ({ scene: 'shop', inside: [] })),
  'quick-3': band('at two seconds a bar', 16, 0, full, 2),
  'form-3': band('the whole form once round', 56, 0, () => ({ scene: 'board', fill: 0.85, strain: 0.2, inside: [level(0.7), level(0.4)] })),
  'arrive-3': {
    about: 'from Act II to Act III: asked to change at 9 s; the dough once more, and the box in the belly knows it; the lid; then the ear goes in at 36 s and out at 47',
    seconds: 56, music: true, song: ACT_2, breath: steady(BAR_3),
    frame(s) {
      s.music.set({ scene: 'board', fill: s.t < 10 ? 0.95 : 0.5 + 0.4 * ramp(s.t, 28, 56), strain: 0, inside: s.t < 10 ? [] : [level(ramp(s.t, 25, 50))] });
      if (s.at(9)) s.music.play(ACT_3);
      s.sfx.dive({ depth: ramp(s.t, 36, 36.9) - ramp(s.t, 47, 47.7) });
    },
  },
  'way-0': way(0, there, 'noise', 6),
  'way-1': way(1, there, 'noise', 6),
  'way-2': way(2, there, 'noise', 6),
  'dither-0': way(0, nervous, 'tones', 6),
  'dither-1': way(1, nervous, 'tones', 6),
  'dither-2': way(2, nervous, 'tones', 6),
  belly: {
    about: 'a round of Act III with bands and effects, wired as the game would: a call at 3 s, in at 4, a bus arrives, shoves on the long beat, folds at 16, 21 and 26, the bell at 29, out at 31, in again and down to the third at 35, a fold there, then too much: a scream, a burst in the belly, and it sets off the big one at 54',
    seconds: 64, music: true, song: ACT_3, breath: steady(BAR_3),
    frame(s) {
      const { t, sfx, music } = s, end = 54, gone = t > end, bar = Math.floor(t / BAR_3), into = t - bar * BAR_3;
      const depth = gone ? 0 : ramp(t, 4, 4.9) - ramp(t, 31, 31.7) + ramp(t, 33.5, 34.4) + ramp(t, 35, 35.9) - ramp(t, 45, 45.7), here = Math.round(depth);
      const outer = gone ? 0 : 0.35 + 0.65 * ramp(t, 0, 52), inner = t < 5.5 ? 0 : ramp(((t - 6) % 5) + (t > 45 ? 2 * (t - 45) : 0), 0, 5);
      sfx.dive({ depth });
      sfx.hull({ strain: here === 2 ? inner : outer, beyond: here === 2 ? outer : 0 });
      const last = t > 51 && !gone;
      music.set({ scene: 'board', fill: outer, strain: ramp(outer, 0.4, 1), scream: last && t > 52.5, inside: gone || t < 5.5 ? [] : [{ ...level(inner, ramp(inner, 0.5, 1)), scream: last }, ...(t > 34 ? [level(0.5)] : [])] });
      if (!gone) {
        sfx.motor({ rev: 0, load: outer });
        sfx.crowd({ people: 1200, mood: ramp(outer, 0.7, 1) });
        sfx.crowd({ people: t < 5.5 ? 0 : 5 + 60 * inner, mood: ramp(inner, 0.7, 1), level: 1 });
        sfx.kettle({ strain: ramp(outer, 0.8, 1) });
      }
      if (s.at(3)) sfx.calling({ first: true });
      if (s.at(5.5)) sfx.arrives();
      if (s.at(34.6)) sfx.arrives({ level: 2 });
      if (t > 7 && t < 50 && into >= 1.8 && into - s.dt < 1.8) (sfx.pop({ grade: 'perfect', streak: 1 + (bar % 4), level: here }), sfx.ripple({ force: 0.7, level: here }));
      for (const [k, at] of [16, 21, 26, 39, 43].entries()) {
        const l = at > 35 ? 2 : 1;
        if (s.at(at - 1.222)) sfx.folding({ tight: 0.3 + 0.17 * k, level: l });
        if (s.at(at)) (sfx.fold({ tight: 0.3 + 0.17 * k, size: 0.2 + 0.15 * k, level: l }), sfx.relief({ room: 0.1 + 0.05 * k, level: l - 1 }), sfx.stack({ height: 0.2 * k, level: l, delay: 1.222 }));
      }
      if (s.at(24)) sfx.apprentice({ what: 'learnt', skill: 0.5 });
      if (s.at(29)) sfx.doorbell({ urgent: true });
      if (s.at(41)) sfx.tube({ level: 2 });
      if (s.at(51)) sfx.scream({ people: 60, level: 1 });
      if (s.at(52.5)) (sfx.burst({ people: 60, level: 1, chain: true }), sfx.shaken({ shock: 0.18, chain: true }), music.stumble(1), sfx.scream({ people: 100, seconds: 1.5 }));
      if (s.at(end)) (music.burst(), sfx.motor(null), sfx.burst({ people: 100, strain: 1, belly: 1, chain: true }), sfx.parcels({ saved: 3, lost: 2, delay: 0.9 }));
    },
  },
  'worst-3': {
    about: 'the loudest moment of Act III: 2,000 people and their kettle, a full bus in the belly, everything folds at once, the inner bus bursts and sets off the big one, with a fanfare on top; the ear goes from 1 to 0 in the middle of it', seconds: 9,
    frame({ sfx, t, at, every }) {
      sfx.dive({ depth: t < 1.6 ? 1 : 1 - ramp(t, 1.6, 2) });
      if (t < 2) (sfx.crowd({ people: 2000, mood: 1 }), sfx.crowd({ people: 80, mood: 1, level: 1 }), sfx.kettle({ strain: 1 }), sfx.kettle({ strain: 1, level: 1 }), sfx.tremble({ strain: 1 }), sfx.hull({ strain: 1, beyond: 1 }));
      if (t < 5) sfx.motor({ rev: t < 2 ? 1 : 0.3, load: 1 });
      if (every(0.12, 0.3, 2)) (sfx.fold({ tight: 1, size: 1, coins: true }), sfx.pop({ grade: 'perfect', streak: 8, level: 1 }), sfx.stack({ size: 1, height: 1 }), sfx.relief({ room: 0.4 }), sfx.thud({ force: 1 }));
      if (every(0.4, 0.4, 2)) (sfx.tube({}), sfx.doorbell({ urgent: true }), sfx.parcels({ saved: 5, lost: 3 }), sfx.apprentice({ what: 'masters' }));
      if (at(1.2)) (sfx.scream({ people: 60, level: 1 }), sfx.scream({ people: 100 }));
      if (at(1.6)) (sfx.burst({ people: 60, level: 1, chain: true }), sfx.shaken({ shock: 0.2, chain: true }));
      if (at(2.4)) (sfx.burst({ people: 100, strain: 1, belly: 1, chain: true }), sfx.parcels({ saved: 5, lost: 3 }), sfx.horn({ mood: 'proud' }));
      if (at(2.8)) sfx.fanfare({ tier: 3 });
      if (every(0.05, 2.9, 5)) sfx.coin({ step: Math.round(t * 20), value: 1 });
    },
  },
  'hammer-3': {
    about: 'every sound of Acts II and III, 25 a second, while the ear runs up and down between all three levels and the bands play, for 20 s; then 6 s of silence: nodes must not grow, and all must go',
    seconds: 26, music: true, song: ACT_3, breath: steady(BAR_3),
    frame(s: Stage) {
      const { sfx, t, audio, music } = s, r = audio.rng;
      if (s.at(20)) (sfx.silence(), music.end());
      if (t >= 20) return void sfx.dive({ depth: 0 });
      const depth = 1 - Math.cos(t * 1.7);
      music.set({ scene: 'board', fill: 1, strain: 0.5, inside: [level(1, 0.7), level(1, 0.7)] });
      sfx.dive({ depth });
      sfx.hull({ strain: (t * 0.21) % 1, beyond: 0.5 });
      for (const l of [0, 1, 2]) (sfx.crowd({ people: 1 + (t * 37 + l * 20) % 90, mood: (t * 0.13) % 1, level: l }), sfx.kettle({ strain: (t * 0.31 + l * 0.3) % 1, level: l }));
      sfx.motor({ rev: (t * 0.17) % 1 });
      if (s.every(3.1)) music.stumble(1 + r.int(2));
      if (s.every(0.04)) r.pick([...parcelPoke(sfx, r), ...poke(sfx, r)])();
    },
  },
};
