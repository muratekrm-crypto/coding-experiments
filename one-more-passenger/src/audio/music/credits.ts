import { ACT_1 } from './act1.ts';
import { ACT_2 } from './act2.ts';
import { ACT_3 } from './act3.ts';
import { ACT_4 } from './act4.ts';
import type { Chair, SectionText, SongText } from './song.ts';

/**
 * Under the names: "Hep Beraber" (all together), what everybody has played since the first stop, on one tonic, in the order in which they got in.
 *
 *   dawn   the lute alone: Act I's first line
 *   one    Act I, with its small band
 *   two    the dough of Act II
 *   three  Act III, and the music box is out in the open for once
 *   four   the avenue
 *   all    in rast, where everybody can: one bar of each act after the other, and nobody notices the joins
 *   home   the lute has its first line back; and then all of them, once, "dum"
 *
 * It keeps its own time, is played once, and is over: `Music.credits`, `Music.over`.
 */

const ACTS = { a: ACT_1, b: ACT_2, c: ACT_3, d: ACT_4 } as const;
type Id = keyof typeof ACTS;

/** Everything of an act under a name of its own, for they all have an `i` and mean something else by it. */
const own = <T>(pick: (act: SongText) => Record<string, T>): Record<string, T> =>
  Object.fromEntries((Object.keys(ACTS) as Id[]).flatMap((id) => Object.entries(pick(ACTS[id])).map(([name, x]) => [`${id}.${name}`, x])));
function quote(id: Id, name: string, groove: string, only: readonly Chair[], more: Partial<SectionText> = {}): SectionText {
  const { sea: _, swap: __, comb: ___, ...s } = ACTS[id].sections[name]!;
  return { ...s, mode: `${id}.${s.mode}`, chords: s.chords.replace(/[^\s|>]+/g, (c) => `${id}.${c}`), groove: `${id}.${groove}`, only, ...more };
}

const SMALL = ['lute', 'reed', 'bass', 'drum', 'jingle', 'pad'] as const, PIER = ['box', 'mandolin', 'tuba', 'lute', 'bass', 'drum', 'jingle', 'reed'] as const;
const ALL = ['lute', 'reed', 'bass', 'pad', 'drum', 'jingle', 'hands', 'voices', 'box', 'mandolin', 'tuba', 'brass', 'kanun', 'extra', 'bell'] as const;
/** The first four bars of the first song. */
const FIRST = '1. (12)3 4. 5__ | 5(45) (6b5)4 3(45) 4__ | 4(34) (54)3 2(34) 3__ | 3(23) (43)2 7,(12) 1__';

export const CREDITS: SongText = {
  id: 'credits',
  tonic: 293.66,
  bar: 2.4,
  first: 'lute',
  ends: true,
  needs: ['sazHard', 'dum', 'tek', 'ka', 'bass', 'musette'],
  swing: 0.04,
  call: 0.8,

  modes: { ...own((a) => a.modes), rast: { steps: [0, 2.04, 3.88, 4.98, 7.02, 9.06, 10.9] } },
  chords: { ...own((a) => a.chords), I: '1 3 5', IV: "4 6 1'", V: '5, 7, 2' },
  grooves: {
    ...own((a) => a.grooves),
    none: { drum: '.. .. .. ... | .. .. .. ... | .. .. .. ... | k. k. tk D..' },
    end: { drum: '.. .. .. d.. | .. .. .. d.. | t. t. tk D.. | (tt)(tt) (TT)(TT) (TTT)(TTT) D..', jingle: '.. .. .. ... | .. .. .. ... | I. .. .. S.. | I(zz) (zz)(zz) (jj)(jj) S..' },
  },

  sections: {
    dawn: {
      mode: 'a.hicaz', lead: 'lute', groove: 'none', only: ['lute', 'drum'], chords: 'a.I>a.I a.I>a.iv a.ii>a.I a.vii>a.I',
      lute: FIRST, reed: '.. .. .. ... | .. .. .. ... | .. .. .. ... | .. .. .. ...', bass: '.. .. .. ... | .. .. .. ... | .. .. .. ... | .. .. .. ...',
    },
    one: quote('a', 'A', 'full', SMALL),
    two: quote('b', 'A', 'full', PIER),
    three: quote('c', 'A', 'full', [...PIER, 'pad', 'bell'], { colour: 'box' }),
    four: quote('d', 'A', 'packed', ALL, { colour: 'avenue' }),
    all: {
      mode: 'rast', lead: 'box', groove: 'd.feast', only: ALL, colour: 'everybody',
      //       Act I, climbing in         Act II, the dough          Act III, winding up        Act IV, the avenue
      box: `1_ (12)3 4_ ~5__          | 12 13 14 ~5__            | 1'_ 7(76) 5(56) 6__      | 1_ 1(23) 3(45) ~5__
          | 5(45) (65)4 3(45) ~6__    | 5'4' 5'3' 5'2' ~1'__     | 4'(3'2') 1'(76) 5(67) ~2'__ | (5'4')(3'2') (3'2')(1'7) (65)(67) 1'__`,
      reed: `.. .. .. .(5'4')(3'2')   | .. .. .. ~3'>__          | .. .. .. .(4'3')(2'1')   | .. .. .. ~3'>__
          | .. .. .. .(6'5')(4'3')    | .. .. .. ~3'>__          | .. .. .. .(56)(71')      | .. .. (45)(67) ~3'__`,
      mandolin: `.3'* .3'* .3'* 3'__ | .5* .5* .5* 3'__          | .3'* .3'* .3'* 4'__      | .3'* .3'* .3'* 5'__
          | .3'* .3'* .3'* 4'__       | .5* .5* .5* 5'__         | .4'* .4'* .4'* 5'__      | .4'* .4'* .4'* 5'__`,
      lute: `.x .x .x X_x             | .x .x .x X_x             | .x .x .x X_x             | .x .x .x X(23)2
          | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X_x             | .x .x .x X(5,7,)1`,
      chords: 'I>I   I>I   I>IV   I>I   I>IV   I>I   IV>V   V>I',
      tuba: `1,. 5,,. 1,. 1,>__       | 1,. 5,,. 1,. 1,__        | 1,. 3,. 1,. 4,>__        | 1,. 5,,. 3,. 1,__
          | 1,. 3,. 1,. 4,>__         | 1,. 5,,. 3,. 1,__        | 4,. 1,. 4,. 5,,>__       | 5,,. 5,,. 7,,. 1,>__`,
      bass: `1. .1 5,. 1_1            | 1. .1 5,. 1_.            | 1. .1 3. 4_4             | 1. .1 5,. 1_.
          | 1. .1 3. 4_4              | 1. .1 3. 1_.             | 4. .4 4. 5,_5,           | 5,. .5, 7,. 1_.`,
    },
    home: {
      mode: 'rast', lead: 'lute', groove: 'end', pad: '0001', only: ALL, chords: 'I>I I>IV IV>I V>I',
      lute: `1_ (12)3 4_ ~5__         | 5(45) (65)4 3(45) 4__    | 4(34) (54)3 2(34) 3__    | (5,6,)(7,1) (23)(45) (67)(1'2') 1'^__`,
      box: `.. .. .. ...              | .. .. .. ...             | .. .. .. ~5__            | (5,6,)(7,1) (23)(45) (67)(1'2') 1'^__`,
      reed: `.. .. .. ...             | .. .. .. ...             | .. .. .. .(54)(32)       | .. .. (23)(45) ~3'__`,
      mandolin: `.. .. .. ...         | .. .. .. ...             | .. .. .. 1'__            | .. .. .. 5'__`,
      tuba: `.. .. .. ...             | .. .. .. ...             | .. .. .. ...             | 5,,. 5,,. 7,,. 1,__`,
      bass: `.. .. .. 1__             | .. .. .. 4__             | .. .. .. 1__             | 5,. 5,. 7,. 1__`,
    },
  },

  colours: {
    box: { lead: 'box', layer: 'd.glasses', kit: {}, bell: { take: 'comb', figure: 'tune' } },
    avenue: { lead: 'box', layer: 'd.wedding', kit: { D: 'davul', T: 'clap' }, bell: { take: 'glass', figure: [[1, 1], [3, 2], [5, 0], [6, 2], [8, 1]] } },
    everybody: { lead: 'box', layer: 'd.stands', kit: { D: 'stomp', T: 'clap' }, bell: { take: 'comb', figure: 'tune' } },
  },

  scenes: Object.fromEntries((['title', 'board', 'ride', 'shop'] as const).map((scene) => [scene, {
    form: ['dawn', 'one', 'two', 'three', 'four', 'all', 'home'], joins: Object.fromEntries(ALL.map((c) => [c, 0])), grooves: [[0, 'end']],
  }])) as unknown as SongText['scenes'],
  strain: { grooves: [], from: 2, reed: '.. .. .. ...' },
  scream: '2',
  restart: 'home',
  cadence: { ...ACT_4.cadence, chords: 'V>I' },
  tone: { lute: { gain: -1 }, reed: { gain: -1.5 }, pad: { gain: -2 }, jingle: { gain: 1 }, box: { gain: -1.5, dull: 4400 }, drum: { gain: 1 } },
};
