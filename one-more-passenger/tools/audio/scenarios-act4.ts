import type { Breath } from '../../src/audio/engine.ts';
import { ACT_3, ACT_4, type MusicState } from '../../src/audio/music/index.ts';
import { ENDING_SOUND, GESTURES, type GiantKind, type RuleSound, type Sfx } from '../../src/audio/sfx/index.ts';
import type { Rng } from '../../src/engine/rng.ts';
import { poke } from './scenarios-act2.ts';
import { parcelPoke } from './scenarios-act3.ts';
import { pace } from './pace.ts';
import type { Scenario, Stage } from './scenarios.ts';

// Act IV: whole buildings, ten districts, ten rules; and then the street is empty.

export const BAR_4 = 3;
const steady = (period: number) => (t: number): Partial<Breath> => ({ phase: (t / period) % 1, period });
const ramp = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));
/** The districts in the order of the map, and who stands at the door there. */
export const DISTRICTS: Record<string, GiantKind> = {
  pier: 'ferry', bazaar: 'market', 'wedding-street': 'wedding-hall', campus: 'campus', bathhouse: 'hamam', stadium: 'stadium', factory: 'factory', ministry: 'ministry', airport: 'airliner', 'high-rise': 'tower',
};
const KINDS = Object.values(DISTRICTS), PLACES = Object.keys(DISTRICTS);
const board = (fill: number, district: string, more: MusicState = {}): MusicState => ({ scene: 'board', fill, strain: 0, district, gone: 0.1, ...more });
const band = (about: string, bars: number, mood: (t: number) => MusicState, bar = BAR_4): Scenario => ({
  about: `Act IV, ${about}, ${bars} bars`, seconds: bars * bar, music: true, song: ACT_4, breath: steady(bar), frame: ({ music, t }) => music.set(mood(t)),
});

/** What the rule of a district does while nobody plays: enough to hear it in `seconds`. */
export function ruleAt(kind: string, b: Breath, t: number, seconds: number): Partial<RuleSound> {
  const u = Math.min(1, Math.max(0, t / seconds)), bar = t / b.period;
  switch (kind) {
    case 'ferry': return { lean: Math.sin(Math.PI * bar) * (0.4 + 0.6 * u) };
    case 'market': return { carpet: bar % 1 < 0.4 ? 1 - (bar % 1) / 0.4 : bar % 1 < 0.72 ? -((bar % 1) - 0.4) / 0.32 : 0 };
    case 'campus': return { noise: u, awake: 0 };
    case 'hamam': return { dry: Math.min(1, u * 1.25), sticks: u > 0.8 };
    case 'stadium': return { laps: Math.min(4, Math.floor(bar)), wave: (b.phase - b.exhale + 1) % 1 };
    case 'factory': return { whistle: 3 - (bar % 3), stack: u };
    case 'airliner': return { lag: 12 * (1 - u) };
    default: return { floors: Math.floor(u * 7), loose: (bar * 5) % 1 > 0.5 };
  }
}

/** Every short sound of Act IV, for hammering. */
export const cityPoke = (sfx: Sfx, r: Rng): (() => unknown)[] => {
  const kind = r.pick(KINDS);
  return [
    () => sfx.bite({ kind, part: r.next(), grade: r.pick(['dull', 'good', 'perfect'] as const), streak: r.int(9) }), () => sfx.bite({ kind, light: true }), () => sfx.rebound({ kind }), () => sfx.wedged({ free: r.chance(0.5) }),
    () => sfx.swallowed({ size: r.next() }), () => sfx.packed({ size: r.next() }), () => sfx.jam({ free: r.chance(0.5) }), () => sfx.spat({ kind, back: r.chance(0.5) }), () => sfx.district({ what: r.pick(['opens', 'emptied'] as const), kind }),
    () => sfx.gesture({ what: r.pick(GESTURES), n: r.int(6) }), () => sfx.gesture({ what: r.pick(GESTURES), n: r.int(6) }), () => sfx.stamp({ on: r.chance(0.7), n: r.int(5) }), () => sfx.stamp({ dry: true }),
  ];
};

/** The rule of the wedding is the band itself: from 3 s a bar to 1.3 s, step by step as the core does it, and back. */
const speeding = (gestures: boolean): Scenario => ({
  about: `the wedding band plays faster and faster, from 3 s a bar to 1.3 s, and falls back to 3 s at 34 s${gestures ? ', with what the core has to say about it' : ''}`, seconds: 42, music: true, song: ACT_4,
  breath: pace([[0, 3], [9, 2.5, 0.4], [16.5, 2, 0.4], [22.5, 1.6, 0.4], [28, 1.3, 0.4], [34, 3]]),
  frame(s) {
    s.music.set(board(0.8, 'wedding-street'));
    if (!gestures) return;
    for (const [n, at] of [9, 16.5, 22.5, 28].entries()) if (s.at(at)) s.sfx.gesture({ what: 'faster', n: n + 1 });
    if (s.at(34)) s.sfx.gesture({ what: 'stumbles', n: 4 });
  },
});

export const CITY_SCENES: Record<string, Scenario> = {
  'alone-4': band('an empty bus on the pier', 8, () => board(0, 'pier')),
  'light-4': band('fill 0.35 on the pier', 8, () => board(0.35, 'pier')),
  'packed-4': band('everybody, at the stadium', 16, () => board(1, 'stadium', { strain: 0.3 })),
  'nervous-4': band('strain 0.6 for 8 bars, then 0.9, in the factory', 16, (t) => board(0.9, 'factory', { strain: t < 8 * BAR_4 ? 0.6 : 0.9 })),
  'ride-4': band('from one district to the next', 8, () => ({ scene: 'ride', gone: 0.2 })),
  'title-4': band('early, on the kerb', 8, () => ({ scene: 'title' })),
  'shop-4': band('garage and pause', 8, () => ({ scene: 'shop' })),
  'quick-4': band('at 1.8 seconds a bar', 16, () => board(0.9, 'wedding-street'), 1.8),
  'form-4': band('the whole form once round, on the pier', 56, () => board(0.85, 'pier', { strain: 0.2 })),
  'districts': band('one district after the other, four bars each', 40, (t) => board(0.8, PLACES[Math.min(9, Math.floor(t / (4 * BAR_4)))]!)),
  'thin-4': band('the city empties: from a third gone to nobody left', 28, (t) => board(0.9, 'high-rise', { gone: 0.3 + 0.7 * ramp(t, 0, 24 * BAR_4) })),
  'lone-4': band('nobody left but the lute', 8, () => board(1, 'high-rise', { gone: 1 })),
  ...Object.fromEntries(PLACES.map((d) => [`colour-${d}`, band(d, 8, () => board(0.8, d))])),
  'faster-4': speeding(false),
  'wedding-4': speeding(true),
  'arrive-4': {
    about: 'from Act III to Act IV: asked to change at 9 s; the little tune once more, sit down, and all doors open', seconds: 51, music: true, song: ACT_3, breath: steady(BAR_4),
    frame(s) {
      s.music.set({ scene: 'board', fill: 0.9, strain: 0, inside: s.t < 9 ? [{ fill: 0.6, strain: 0 }] : [], ...(s.t >= 9 && { district: 'pier', gone: 0.05 }) });
      if (s.at(9)) s.music.play(ACT_4);
    },
  },

  city: {
    about: 'a round of Act IV with band and effects, wired as the game would: a ferry in six shoves, stuck at 13, in at 23; the stadium in six; the apprentices stuck at 45, free at 48; the market from 51, too much: a scream, a burst at 65, and it spits out the market, which walks back',
    seconds: 72, music: true, song: ACT_4, breath: steady(BAR_4),
    frame(s) {
      const { t, sfx, music, mem } = s, bar = Math.floor(t / BAR_4), into = t - bar * BAR_4, crash = 65, gone = t > crash;
      const at = t < 25 ? 0 : t < 50 ? 5 : 1, kind = KINDS[at]!, from = [1, 0, 0, 0, 0, 9][at === 1 ? 0 : at]! + (at === 1 ? 16 : 0), k = bar - from;
      const fill = gone ? 0.1 : 0.2 + 0.8 * ramp(t, 0, 62), strain = ramp(fill, 0.75, 1);
      music.set(board(fill, PLACES[at]!, { strain, scream: t > 63.6 && !gone, gone: 0.1 + 0.4 * ramp(t, 0, 60) }));
      if (!gone) {
        sfx.motor({ rev: 0, load: fill });
        sfx.crowd({ people: 40000 * (1 + 8 * fill), mood: ramp(strain, 0.4, 1) });
        sfx.kettle({ strain: ramp(strain, 0.4, 1) });
        sfx.hull({ strain: fill });
      } else if (s.at(crash)) (sfx.motor(null), sfx.crowd({ people: 0 }), sfx.kettle({ strain: 0 }));
      // From the short beats on it is pushed, on the long one some of it is in.
      const pushes = !gone && k >= 0 && k < 6 && !(t > 44 && t < 49), h = mem['h'] as ReturnType<Sfx['giant']> | undefined;
      if (pushes && into >= 0.9 && into - s.dt < 0.9) mem['h'] = sfx.giant({ kind, force: 0.2, x: 700 });
      h?.set({ force: ramp(into, 0.9, 1.9), strain, door: Math.sin((Math.PI * (k + 0.5)) / 6) });
      if (into >= 2 && into - s.dt < 2 && h) {
        h.release(true);
        mem['h'] = undefined;
        sfx.bite({ kind, part: 0.4 + 0.1 * k, grade: k === 3 ? 'good' : 'perfect', streak: 1 + (k % 5), x: 700 });
        music.streak(1 + (k % 5));
        if (k === 5) sfx.swallowed({ size: 0.4 + at * 0.1, x: 700 });
      }
      if (pushes && k === 5 && into >= 2.35 && into - s.dt < 2.35) sfx.packed({ size: 0.4 + at * 0.1 });
      sfx.rule({ kind, held: Boolean(h), x: 700, ...ruleAt(kind, s.audio.breath, Math.max(0, t - from * BAR_4), 18), off: gone || k < 0 || k > 5 });
      if (s.at(0.4) || s.at(25.2) || s.at(50.2)) sfx.district({ kind });
      if (s.at(13)) sfx.wedged({ x: 700 });
      if (s.at(14.02)) sfx.wedged({ free: true, x: 700 });
      if (s.at(23.8)) sfx.district({ what: 'emptied', kind });
      if (s.at(45)) sfx.jam();
      if (s.at(48)) sfx.jam({ free: true });
      if (s.at(63.6)) sfx.scream({ people: 100 });
      if (s.at(crash)) (music.burst(), sfx.burst({ people: 100, strain: 1, belly: 1, chain: true }), sfx.spat({ kind, size: 1 }));
      if (s.at(68.4)) sfx.spat({ kind, back: true });
    },
  },
  'worst-4': {
    about: 'the loudest moment of Act IV: a million people and their kettle, two giants under two hands, every rule breaks, bites, a giant swallowed and packed, a scream, a burst that spits out the stadium, with a fanfare on top', seconds: 9,
    frame({ sfx, t, at, every, mem }) {
      if (t < 2) (sfx.crowd({ people: 1e6, mood: 1 }), sfx.kettle({ strain: 1 }), sfx.tremble({ strain: 1 }), sfx.hull({ strain: 1 }), sfx.rule({ kind: 'ferry', lean: Math.sin(t * 5) }));
      if (t < 5) sfx.motor({ rev: t < 2 ? 1 : 0.3, load: 1 });
      if (at(0.2)) mem['h'] = [sfx.giant({ kind: 'tower', force: 1, strain: 1, door: 1, x: 500 }), sfx.giant({ kind: 'stadium', force: 1, strain: 1, door: 1, x: 1400 })];
      if (every(0.14, 0.3, 2)) (sfx.bite({ kind: 'stadium', part: 1, grade: 'perfect', streak: 8, cry: true }), sfx.gesture({ what: 'slipped', n: 4 }), sfx.stamp({ n: 4 }));
      if (every(0.5, 0.4, 2)) (sfx.swallowed({ size: 1 }), sfx.packed({ size: 1 }), sfx.jam(), sfx.gesture({ what: 'whistle' }), sfx.gesture({ what: 'folds' }));
      if (at(1.2)) sfx.scream({ people: 100 });
      if (at(2)) {
        for (const h of mem['h'] as { release(gone?: boolean): void }[]) h.release(true);
        sfx.rule({ kind: 'ferry', off: true });
        sfx.burst({ people: 100, strain: 1, belly: 1, chain: true });
        sfx.spat({ kind: 'stadium', size: 1 });
        sfx.horn({ mood: 'proud' });
      }
      if (at(2.4)) sfx.fanfare({ tier: 3 });
      if (every(0.05, 2.5, 5)) sfx.coin({ step: Math.round(t * 20), value: 1 });
    },
  },
  'hammer-4': {
    about: 'every sound of Acts II, III and IV, 25 a second, over a rule that is another one every two seconds, a giant always under the hand and the band in its thickest bars, for 20 s; then 6 s of silence: nodes must not grow, and all must go',
    seconds: 26, music: true, song: ACT_4, breath: steady(BAR_4),
    frame(s: Stage) {
      const { sfx, t, audio, music, mem } = s, r = audio.rng;
      if (s.at(20)) (sfx.silence(), music.end());
      if (t >= 20) return;
      const n = Math.floor(t / 2), kind = KINDS[n % 10]!;
      music.set(board(1, PLACES[n % 10]!, { strain: 0.5, gone: 0 }));
      sfx.rule({ kind, held: true, ...ruleAt(kind, audio.breath, t % 2, 2) });
      if (s.every(0.7)) (mem['h'] as ReturnType<Sfx['giant']>)?.release(r.chance(0.5)), (mem['h'] = sfx.giant({ kind, force: r.next() }));
      sfx.crowd({ people: 1e6 * r.next(), mood: (t * 0.13) % 1 });
      sfx.kettle({ strain: (t * 0.31) % 1 });
      sfx.motor({ rev: (t * 0.17) % 1 });
      if (s.every(0.04)) r.pick([...cityPoke(sfx, r), ...cityPoke(sfx, r), ...parcelPoke(sfx, r), ...poke(sfx, r)])();
    },
  },

  ending: {
    about: 'the ending, as `ENDING_SOUND` has it: the band stops at 6 s; wind, a bag, a cat; the driver gets out at 11 and walks round, joins the queue; the last shove at 22; a million breathe; silence; the bus rolls off at 32; "inecek var!" at 39; the sigh at 41.6; the door at 46, and the credits begin',
    seconds: 58, music: true, song: ACT_4, breath: steady(BAR_4),
    frame(s) {
      const { t, sfx, music } = s, shove = 22, e = (k: keyof typeof ENDING_SOUND): number => shove + ENDING_SOUND[k];
      if (t < 6) (music.set(board(1, 'high-rise', { gone: 1 })), sfx.crowd({ people: 1e6, mood: 0 }));
      if (s.at(6)) (music.end(1.2), sfx.motor(null), sfx.crowd({ people: 0 }));
      if (t > 6.5) sfx.breeze({ force: t < shove ? 0.35 + 0.15 * Math.sin(t * 0.7) : 0.2 * (1 - ramp(t, e('door'), e('door') + 2)) });
      if (s.at(8)) sfx.bag({ x: 300, toX: 800 });
      if (s.at(10)) sfx.meow({ x: 1500, gain: -8 });
      for (const [at, what] of [[11, 'brake'], [12, 'seat'], [13.2, 'door'], [14, 'down']] as const) if (s.at(at)) sfx.driver({ what, x: 1300 });
      if (t > 15.6 && t < 20 && s.every(0.55, 15.6, 20)) sfx.driver({ what: 'step', n: Math.round((t - 15.6) / 0.55), x: 1300 - (t - 15.6) * 130 });
      if (s.at(20.4)) sfx.driver({ what: 'jacket', x: 700 });
      if (s.at(shove)) (sfx.lastShove({ x: 700 }), sfx.million());
      if (t > e('rolls') && t < e('sigh')) sfx.rolling({ speed: 0.5 * ramp(t, e('rolls'), e('rolls') + 3) - 0.38 * ramp(t, e('calls') - 3.5, e('calls') - 1), x: 960 + 90 * (t - e('rolls')) });
      if (s.at(e('sigh'))) sfx.rolling({ speed: 0 });
      if (s.at(e('calls'))) sfx.inecekVar();
      if (s.at(e('sigh'))) sfx.sighOfAMillion();
      if (s.at(e('door'))) music.credits();
      if (t > e('door')) sfx.pouring({ flow: 0.8 - 0.4 * ramp(t, e('door') + 1, e('door') + 5) });
    },
  },
  credits: {
    about: 'the credits alone: all four acts, once through, and a proper end', seconds: 121, music: true, song: ACT_4, breath: steady(BAR_4),
    frame(s) {
      if (s.at(0.2)) s.music.credits();
    },
  },
};
