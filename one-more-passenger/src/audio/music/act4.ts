import type { SongText } from './song.ts';

/**
 * Act IV, The Whole City: "Şehrin Hepsi" (all of the city), a nine-eight for a town band that nobody can count any more, because it gets in one after the other.
 *
 * On E, in hicazkâr: the step that Act I ached on is here twice, below the tonic and above it, and the second lies so close to home that every bar falls into it.
 * Act III's F is that second, so one only has to sit down. The tune is broad enough to be led by anybody, because everybody will: `colours` has for each district who
 * takes the accordion's pages and what the neighbours beat time with. As the city gets in (`leaves`) the band does, too: brass and choir first, the drum nearly at the
 * end, and then there is one lute, and it still knows all of it (`lone`).
 *
 *   A   the avenue: up to the fifth and back, further, up to the octave and back; then over the top and home through both narrow steps
 *   B   hüseyni, an open quarter: question and answer over the roofs
 *   A2  the mandolin, with the zither in the next window
 *   C   the clarinet walks home alone, slowly
 *   D   the tuba looks for a parking space
 *   E   E major: the avenue on a holiday, brass and everybody
 *   A3  A over the top
 *
 * `road` leads here: Act III's tune once more where it was, `step` sits down on E, `open` lets everybody out on the street.
 */

/** Roots and fifths for the bottom, by chord. Whoever writes nine sections for a tuba writes the same thing nine times. */
const LOW: Record<string, readonly [string, string, string]> = {
  // root, what goes with it, and the root an octave down
  I: ['1', '5,', '1,'], i: ['1', '5,', '1,'], iv: ['4', '1', '4,'], IV: ['4', '1', '4,'], II: ['2', '6,', '2,'], vii: ['7,', '4', '7,,'], VII: ['7,', '4', '7,,'], v: ['5,', '2', '5,,'], V: ['5,', '2', '5,,'], vi: ['6,', '3', '6,,'], III: ['3', '7', '3,'],
};
const down = (n: string): string => (n.endsWith("'") ? n.slice(0, -1) : `${n},`);
const bars = (chords: string, bar: (a: string, b: string, k: number, last: boolean) => string): string => {
  const all = chords.trim().split(/\s+/).map((c) => c.split('>') as [string, string]);
  return all.map(([a, b], k) => bar(a, b, k, k === all.length - 1)).join(' | ');
};
const bass = (chords: string): string => bars(chords, (a, b, k) => `${LOW[a]![0]}. .${k % 2 ? LOW[a]![0] : '.'} ${LOW[a]![1]}. ${LOW[b]![0]}_${k % 2 ? '.' : LOW[b]![0]}`);
const tuba = (chords: string): string => bars(chords, (a, b, k, last) => `${LOW[a]![2]}. ${down(LOW[a]![1])}. ${LOW[a]![2]}. ${LOW[b]![2]}${k % 4 === 1 || last ? '>' : ''}__`);
/** Off the beat, whole hand on the long one, and at the end of a line a word of its own. */
const strum = (chords: string): string => bars(chords, (_, __, k, last) => `.x .x .x X${last ? '(5,7,)1' : k === 3 ? '(23)2' : '_x'}`);
const quiet = (chords: string, what = '.. .. .. ...'): string => bars(chords, () => what);

const A = 'I>I iv>I iv>iv vii>II I>I iv>I iv>II vii>I', B = 'i>i IV>i i>VII VII>v v>IV IV>VII VII>i v>i', A2 = 'I>I II>I iv>iv II>I I>II iv>iv I>II vii>I', C = 'i>i i>IV IV>IV i>v v>VII VII>IV IV>i v>i';
const D = 'I>I II>I I>iv iv>I I>II II>I iv>II vii>I', E = 'I>I IV>V V>IV V>I I>vi vi>IV I>V V>I', RIDE = 'I>I IV>I IV>V V>V I>I IV>IV I>V V>I', TITLE = 'I>I iv>iv II>I vii>II I>I II>iv iv>II vii>I';

export const ACT_4: SongText = {
  id: 'act4',
  tonic: 329.63,
  bar: 3,
  first: 'lute',
  needs: ['sazHard', 'musette', 'dum', 'tek', 'ka', 'zil'],
  swing: 0.03,
  call: 0.84,
  arrive: ['road', 'step', 'open'],
  trembles: 'mandolin',

  modes: {
    hicazkar: { steps: [0, 1.1, 3.88, 4.98, 7.02, 8, 10.9] },
    huseyni: { steps: [0, 1.8, 2.94, 4.98, 7.02, 8.9, 9.96] },
    buselik: { steps: [0, 2.04, 3.88, 4.98, 7.02, 9.06, 10.9] },
    // Act III's nikriz on F, seen from E.
    before: { steps: [1, 3.04, 3.94, 6.9, 8.02, 10.06, 10.96] },
  },
  chords: {
    I: '1 3 5', II: '2 4 6', iv: "4 6 1'", vii: '7, 2 4',
    i: '1 3 5', IV: "4 6 1'", VII: '7, 2 4', v: '5, 7, 2', V: '5, 7, 2', vi: '6, 1 3', ii: '2 4 6',
  },

  sections: {
    A: {
      mode: 'hicazkar', lead: 'box', chords: A, bass: bass(A), tuba: tuba(A), lute: strum(A),
      box: `1_ 1(23) 3(45) ~5__      | 6(54) 5_ 4(32) 3__       | 4_ 4(56) 5(67) ~1'__     | 7(65) 6_ 5(43) 2__
          | 1_ 1(23) 3(45) 5__       | 1'_ 1'(2'1') 7(1'2') ~3'__ | 4'(3'2') 3'(2'1') 2'(1'7) 6__ | 5(65) 4(32) 2(17,) 1__`,
      reed: `.. .. .. .(1'7)(65)     | .. .. .. ~1'>__           | .. .. .. .(65)(43)       | .. .. .. ~4>__
          | .. .. .. .(34)(56)       | .. .. .. ~5'>__           | .. .. .. .(43)(21)       | .. .. .. .(56)(71')`,
      mandolin: `.5* .5* .5* 1'__    | .6* .6* .6* 5__           | .6* .6* .1'* 4'__        | .4* .4* .4* 6__
          | .5* .5* .5* 1'__         | .4'* .4'* .4'* 5'__       | .1'* .1'* .1'* 4'__      | .4* .4* .4* 3'__`,
    },
    B: {
      mode: 'huseyni', lead: 'box', chords: B, bass: bass(B), tuba: tuba(B), lute: strum(B),
      box: `5_ 5(67) 1'(76) ~5__     | 6(54) 3_ 4(56) 5__       | 5_ 1'(2'1') 7(65) ~4__   | 3(45) 4(32) 3(21) 2__
          | 5(45) 6(56) 7(67) ~1'__  | 2'(1'7) 1'(76) 7(65) 4__ | 3(43) 5(43) 4(32) ~3__   | 2(34) 3(21) 7,(12) 1__`,
      reed: `.. .. .. .(3'2')(1'7)   | .. .. .. ~3'>__          | .. .. .. .(2'1')(76)     | .. .. .. ~7>__
          | .. .. .. .(4'3')(2'1')   | .. .. .. ~2'>__          | .. .. .. .(56)(71')      | .. .. .. ~1'>__`,
      mandolin: `.1'* .1'* .1'* 3'__ | .1'* .1'* .1'* 1'__      | .3'* .3'* .3'* 2'__      | .2'* .2'* .2'* 2'__
          | .2'* .2'* .2'* 4'__      | .1'* .1'* .1'* 2'__      | .2'* .2'* .2'* 1'__      | .5* .5* .5* 3'__`,
    },
    A2: {
      mode: 'hicazkar', lead: 'mandolin', chords: A2, bass: bass(A2), tuba: tuba(A2), lute: strum(A2), pad: '01010101',
      mandolin: `5'_ 4'(3'2') 3'_ ~1'__ | 2'_ 1'(76) 7_ 5__     | 6_ 1'(2'1') 2'_ ~4'__    | 3'(4'3') 2'_ 1'(76) 5__
          | 3'_ 5'(4'3') 4'_ ~2'__   | 1'_ 7(65) 6_ 4__         | 5(67) 1'(2'3') 2'(1'7) ~6__ | 5_ 2'_ 7_ 1'__`,
      box: `.. .. .. .(54)(32)       | .. .. .. .(34)(56)       | .. .. .. .(65)(43)       | .. .. .. .(12)(34)
          | .. .. .. .(65)(43)       | .. .. .. .(45)(67)       | .. .. .. .(43)(21)       | .. .. .. ~5>__`,
      reed: `.. .. .. ...            | .. .. .. ~3>__           | .. .. .. ...             | .. .. .. ~1>__
          | .. .. .. ...             | .. .. .. ~1>__           | .. .. .. ...             | .. .. .. .(56)(71')`,
    },
    C: {
      mode: 'huseyni', lead: 'reed', chords: C, bass: bass(C), tuba: tuba(C), lute: strum(C), pad: '00001111', swap: false,
      reed: `1_ 2(34) 3_ ~5__        | 5(65) 4(34) 3_ ~4>__      | 4_ 5(67) 6(54) ~6__      | 5(43) 4(32) 3(23) ~2>__
          | 5_ 6(71') 7_ ~2'__       | 1'(2'1') 7(65) 6(71') ~1'>__ | 7(65) 5(43) 4(56) ~5__ | 4(32) 3(21) 2(17,) 1__`,
      box: `.. .. .. .(32).          | .. .. .. .(1'7)(65)       | .. .. .. .(1'7)(65)      | .. .. .. .(7,1)(23)
          | .. .. .. .(76)(54)       | .. .. .. .(65)(43)        | .. .. .. .(32)(17,)      | .. .. .. 5,__`,
      mandolin: `.. .. .. 1'__       | .. .. .. 6__              | .. .. .. 1'__            | .. .. .. 7__
          | .5* .5* .5* 4'__         | .4'* .4'* .4'* 4'__       | .1'* .1'* .1'* 1'__      | .5* .5* .5* 3'__`,
    },
    D: {
      mode: 'hicazkar', lead: 'tuba', groove: 'tiptoe', chords: D, bass: bass(D), pad: '00000000', lute: bars(D, (_, __, k) => (k % 4 === 3 ? '.x .x .x X(5,7,)1' : '.x .x .x X..')),
      tuba: `1,*. 1,*. (1,2,)3, 5,,>__ | 2,*. 2,*. (4,3,)2, 1,__ | 3,*. 4,*. (5,4,)3, 4,__  | 4,*. 3,*. 2,(1,7,,) 5,,>__
          | 1,*. (2,3,)4, 5,(4,3,) 2,__ | 6,,*. (7,,1,)2, 4,(3,2,) 1,>__ | 4,*4,* 3,*3,* 2,*1,* 2,__ | 5,,*. 7,,*. (2,1,)(7,,6,,) 1,>__`,
      box: `.. .. .. .(5'4')(3'2')   | .. .. .. ..(1'1')         | .. .. .. .(4'3')(2'1')   | .. .. .. ..(55)
          | .. .. .. .(6'5')(4'3')   | .. .. .. ..(33)           | .. .. .. .(4'3')(2'1')   | .. .. .. .(5'5')1'*`,
      mandolin: `.3'* .3'* .5* ..5'* | .2'* .2'* .4* ..3'*       | .3'* .3'* .5* ..1'*      | .1'* .1'* .6* ..1'*
          | .3'* .3'* .5* ..4'*      | .4'* .4'* .2'* ..3'*      | .1'* .1'* .6* ..4'*      | .2'* .2'* .4* 3'__`,
      reed: `.. .. .. ...            | .. .. .. ...              | .. .. .. ~4'>__          | .. .. .. ...
          | .. .. .. ...             | .. .. .. ...              | .. .. .. ~6>__           | .. .. .. ~1'>__`,
    },
    E: {
      mode: 'buselik', lead: 'box', groove: 'feast', chords: E, bass: bass(E), tuba: tuba(E), lute: strum(E),
      box: `5_ 1'(71') 2'(1'7) ~3'__ | 4'(3'2') 3'_ 2'(1'7) 2'__ | 2'_ 2'(3'4') 3'(2'1') ~6__ | 7(65) 1'_ 7(67) 5__
          | 3'_ 3'(4'5') 4'(3'2') ~1'__ | 6(71') 2'(1'6) 4(56) 6__ | 5(67) 1'(2'3') 4'(3'2') ~5'__ | 4'(3'2') 2'(1'7) 5(67) 1'__`,
      reed: `.. .. .. .(56)(71')     | .. .. .. ~5'>__           | .. .. .. .(1'2')(3'4')   | .. .. .. ~3'>__
          | .. .. .. .(6'5')(4'3')   | .. .. .. ~4'>__           | .. .. .. .(2'1')(76)     | .. .. .. .(34)(56)`,
      mandolin: `.3'* .3'* .3'* 5'__ | .1'* .1'* .1'* 5'__       | .2'* .2'* .2'* 4'__      | .4'* .4'* .4'* 3'__
          | .5'* .5'* .5'* 3'__      | .3'* .3'* .3'* 4'__       | .3'* .3'* .3'* 2'__      | .4'* .4'* .4'* 5'__`,
    },
    A3: {
      mode: 'hicazkar', lead: 'box', groove: 'feast', chords: A, bass: bass(A), tuba: tuba(A), lute: strum(A),
      box: `1'_ 1'(2'3') 3'(4'5') ~5'__ | 4'(3'2') 3'_ 2'(1'7) 3'__ | 4'_ 4'(3'2') 1'(76) ~1'__ | 7(1'2') 4'(3'2') 1'(76) 2'__
          | (11)(23) 1'(2'3') 3'(4'5') ~5'>__ | 3'_ 5'(4'3') 2'(1'7) ~3'__ | (4'3')(2'1') (3'2')(1'7) (2'1')(76) 6__ | 5(65) 4(32) 2(17,) 1__`,
      reed: `.. .. .. .(3'2')(1'7)   | .. .. .. ~5'>__           | .. .. .. .(4'3')(2'1')   | .. .. .. ~4'>__
          | .. .. .. .(5'4')(3'2')   | .. .. .. ~1'>__           | .. .. .. .(43)(21)       | (45)(67) (1'2')(1'7) 5_ ~1'__`,
      mandolin: `.3'* .3'* .3'* 3'__ | .6* .6* .6* 5'__          | .1'* .1'* .1'* 4'__      | .4'* .4'* .4'* 4'__
          | .3'* .3'* .3'* 3'__      | .4'* .4'* .4'* 5'__       | .4'* .4'* .4'* 2'__      | .4'* .4'* .4'* 3'__`,
    },

    /** Everybody has got in. Somebody has to mind the tune. */
    lone: {
      mode: 'hicazkar', lead: 'lute', groove: 'hush', only: ['lute', 'drum'], chords: A, bass: quiet(A), reed: quiet(A),
      lute: `1_ .. 3(45) ~5__        | 5_ .. 4(32) 3__           | 4_ .. 5(67) ~1'__        | 7(65) 6_ 5(43) 2__
          | 1_ .. 3(45) 5__          | 1'_ .. 7(1'2') ~3'__      | 4'(3'2') 3'(2'1') 2'(1'7) 6__ | 5_ 4(32) 2(17,) 1__`,
    },

    /** Early; the lute sits on the kerb, and the city is still asleep behind it. */
    title: {
      mode: 'hicazkar', lead: 'lute', chords: TITLE,
      lute: `1_ 3_ 4(32) ~5__        | 6(54) 5_ 3_ 4__           | 4(56) 4_ 2_ ~3__         | 2(34) 3_ 7,_ 2__
          | 5_ 1'_ 7(65) ~5__        | 4(56) 6_ 5_ ~1'__         | 7(65) 5_ 4(32) 2__       | 2(34) 3(21) 7,_ 1__`,
      box: `.. .. .. ...             | .. .. .. 1__              | .. .. .. ...             | .. .. .. 6__
          | .. .. .. ...             | .. .. .. 6__              | .. .. .. ...             | .. .. .. 5__`,
      mandolin: `.. .. .. ...        | .. .. .. ...              | .. .. .. 5'__            | .. .. .. ...
          | .. .. .. 3'__            | .. .. .. ...              | .. .. .. 4'__            | .. .. .. ...`,
      reed: quiet(TITLE), bass: bars(TITLE, (_, b) => `.. .. .. ${LOW[b]![0]}__`),
    },
    /** From one district to the next. */
    ride: {
      mode: 'buselik', lead: 'box', chords: RIDE, bass: bass(RIDE), tuba: tuba(RIDE), lute: strum(RIDE),
      box: `1_ 1(23) 5(43) 5__       | 6(54) 4(56) 1'(76) 5__    | 4_ 4(56) 2(34) ~5__      | 7(65) 5(43) 4(32) 2__
          | 1_ 1(23) 5(67) ~1'__     | 2'(1'7) 6_ 4(56) ~6__     | 5(65) 3_ 2(34) 5__       | 4(32) 2(17,) 5,(7,2) 1__`,
      reed: `.. .. .. .(5'4')(3'2')  | .. .. .. ~3'>__           | .. .. .. .(2'1')(76)     | .. .. .. ~2'>__
          | .. .. .. .(3'2')(1'7)    | .. .. .. ~4'>__           | .. .. .. .(56)(71')      | .. .. .. ~1'>__`,
      mandolin: `.3'* .3'* .3'* 3'__ | .1'* .1'* .1'* 1'__       | .1'* .1'* .1'* 2'__      | .4'* .4'* .4'* 2'__
          | .3'* .3'* .3'* 5'__      | .4'* .4'* .4'* 1'__       | .3'* .3'* .3'* 2'__      | .4'* .4'* .4'* 3'__`,
    },
    /** In the garage: the zither is being tuned, and it is not a bad tune. */
    shop: {
      mode: 'hicazkar', lead: 'mandolin', pad: '00000000', chords: A2,
      mandolin: `3'*. 5'*. 4'*. 3'_1'* | 2'*. 6*. 7*. 5__        | 6*. 1'*. 4'*. 6'_4'*     | 4'(3'2') 1'*. 6*. 1'__
          | 3'*. 1'*. 5'*. 4'_2'*    | 1'*. 6*. 4*. 6__          | 5*. 3'*. 1'*. 2'__       | 5*. 4'*. 2'*. 1'__`,
      lute: quiet(A2, '.. .. .. x..'), reed: quiet(A2), bass: bars(A2, (_, b) => `.. .. .. ${LOW[b]![0]}__`), tuba: `${bars('I>I I>I I>I I>I I>I I>I I>I', () => '.. .. .. ...')} | .. .. .. 1,>__`,
    },
    /** After a burst: the drum counts, and one after the other finds the avenue again. */
    again: {
      mode: 'hicazkar', lead: 'lute', groove: 'again', chords: 'I>I vii>I I>I vii>I',
      lute: `.. .. .. ...            | 5,_ .. 7,(12) ~1__        | 1_ 1(23) 3(45) ~5__      | 5(65) 4(32) 2(17,) 1__`,
      box: `.. .. .. ...             | .. .. .. ...              | 1_ 1(23) 3(45) ~5__      | 5(65) 4(32) 2(17,) 1__`,
      reed: `.. .. .. ...            | .. .. .. ...              | .. .. .. .(1'7)(65)      | .. .. (45)(67) ~1'>__`,
      mandolin: `.. .. .. ...        | .. .. .. ...              | .. .. .. 3'__            | .4* .4* .4* 3'__`,
      tuba: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. .. 1,>__`,
      bass: `.. .. .. ...            | .. .. .. ...              | 1. .. 5,. 1_1            | 7,. .. 7,. 1_.`,
    },

    /** Act III's tune where it was, with nobody in the belly any more to answer. */
    road: {
      mode: 'before', lead: 'box', groove: 'road', pad: '0101', chords: 'i>i i>i v>v ii>i',
      box: `1_ 5(54) 3(34) 5__       | .. .. .. ...              | 6(67) 5(56) 4(45) ~5__   | 5(54) 3(32) 2(34) 1__`,
      reed: `.. .. .. ...            | .. .. .. .(5'4')(3'2')    | .. .. .. ...             | .. .. .. ~1'__`,
      mandolin: `.. .. .. ...        | .. .. .. 3'__             | .. .. .. 2'__            | .. .. .. 3'__`,
      lute: `.x .x .x X_x            | .. .. .. X..              | .x .x .x X_x             | .x .x .x X_x`,
      tuba: `1,. 5,,. 1,. 1,__       | .. .. .. ...              | 5,,. 7,,. 5,,. 5,,__     | 2,. 5,,. 7,,. 1,__`,
      bass: `1. .. 5,. 1_5,          | .. .. .. 1__              | 5,. .. 7,. 5,_5,         | 2. .. 7,. 1__`,
    },
    /** That note was only the one above. One sits down, looks round, and sits down again. */
    step: {
      mode: 'hicazkar', lead: 'lute', groove: 'step', pad: '11', chords: 'II>I vii>I',
      lute: `2_ __ __ ~1__           | 2_ (23)(21) 7,_ ~1__`,
      box: `.. .. .. ...             | .. .. .. ~5__`,
      reed: `2'_ __ __ ~1'>__        | .. .. .. .(54)(32)`,
      mandolin: `.. .. .. 3'__       | .. .. .. 1'__`,
      tuba: `2,. .. 2,. 1,>__        | 7,,. .. 7,,. 1,>__`,
      bass: `2_ .. .. 1__            | 7,_ .. .. 1__`,
    },
    /** All doors open at once. */
    open: {
      mode: 'hicazkar', lead: 'box', groove: 'open', chords: 'I>I vii>I',
      box: `(5,6,)(7,1) (23)(45) (67)(1'2') 3'%__ | 4'^_ 2'^_ 7^_ ~1'^__`,
      reed: `(5,6,)(7,1) (23)(45) (67)(1'2') ~5'__ | 6'^_ 4'^_ 2'^_ ~3'__`,
      mandolin: `.. .. .. 5'__       | 4'_ 2'_ 4'_ 5'__`,
      lute: `X. X. X. X__            | X. X. X. X__`,
      tuba: `1,_ __ __ 1,__          | 7,,. 5,,. 7,,. 1,>__`,
      bass: `1. .. .. 1__            | 7,. 5,. 7,. 1__`,
    },
  },

  grooves: {
    alone: { drum: 'k. .. .. D..   | k. .. .k D..', jingle: 'I. .. .. ...' },
    light: { drum: 't. kT kT D.T   | t(.k) kT kT D(.k)T | t. kT kT D.T | tk kT (tk)T D(.k)(TT)', jingle: 'I. .z .z S.i' },
    full: {
      drum: 'T(.k) kT T(kk) D(.k)T | T(kk) kT T(TT) D(kk)T | T(.k) kT T(kk) D(.k)T | T(kk) (Tk)T (Tk)(TT) D(kk)(TT)',
      jingle: 'I(.z) z(.z) z(.z) S.j',
    },
    packed: {
      drum: 'T(kk) T(kk) T(TT) D(kk)(TT) | T(kk) P(kk) T(kk) D(kk)(Tk) | T(kk) (Tk)(kk) T(TT) D(kk)(TT) | (Tk)(kk) (Tk)(Tk) (TkT)(TT) D(TT)(TkT)',
      jingle: 'I(.z) z(jz) z(jz) S(.z)(jz)', hands: '.. c. c. C..',
    },
    feast: {
      drum: 'T(kk) P. T(kk) D(kk)T | T(kk) P. T(TT) D(TT)T | T(kk) P. T(kk) D(kk)T | (TT)(TT) P(TT) (TkT)(TT) D(kk)(TT)',
      jingle: 'I(.z) z(jz) z(jz) S(jz)(jj)', hands: '.. C. .. C..',
    },
    tiptoe: { drum: 't. k. k. D..  | t. k. k. D.k  | t. k. k. D..  | t. k. tk D.T', jingle: 'I. .. .. ...' },
    nervous: { drum: 't(kk) (Tk)(kk) (Tk)(Tk) D(.k)(kk) | (tk)(kk) (Tk)(kk) (Tk)(TT) D(.k)T', jingle: 'I(.z) (jz)(zz) (jz)(jj) S..' },
    frantic: { drum: 't(kkk) (Tkk)(kkk) (Tkk)(TTT) D.. | (tkk)(kkk) (Tkk)(Tkk) (TkT)(TTT) D..', jingle: 'I(jzz) (jzz)(jzz) (jjz)(jjj) S..', hands: 'c. c. c. C..' },
    road: { drum: 'k. t. tk D.T  | .. .. .. D..  | t(.k) T(kk) T(.k) D(kk)T | t. t. tk D..', jingle: 'I. .. .. S..  | i. .. .. ... | I. i. i. S.. | i. .. .. ...' },
    step: { drum: 'k. .. .. D..  | k. k. tk D..', jingle: 'I. .. .. ... | I. .. .. ...' },
    open: { drum: '(tt)(tt) (TT)(TT) (TTT)(TTT) D(kk)(TT) | T(kk) T(kk) T(TT) D(TT)(TkT)', jingle: 'I(zz) (zz)(zz) (jj)(jj) S(.z)j | I. I. I. S..' },
    title: { drum: '.. .. .. d..', jingle: 'i. .. .. ...' },
    hush: { drum: 'k. .. .. d..' },
    shop: { drum: 'k. k. k. d.. | k. kk k. d..', jingle: 'i. .. .. ...' },
    ride: { drum: 't. kT kT D.(kk) | t. kT (tk)T D.T', jingle: 'I(.z) zz zz S.z' },
    again: { drum: 'T. T. T. D..  | t. t. t. D.. | t. t. tk D.. | t. tk tk D(.k)(TT)', jingle: 'I. .. .. ...' },

    // The neighbours. The letters are what `kit` says they are. No deep one while they breathe in.
    glasses: { drum: 't. .t .t T.t | t. .t (tt)t T(.t)t' },
    spoons: { drum: 'T(tt) .t T(tt) T.(tt) | T(tt) .t (tt)(tt) T(.t)T' },
    wedding: { drum: 't. (.t)t t. D.t | t. (.t)t tt D(.t)(tt)' },
    fingers: { drum: '.. t. t. ... | .. t. t. ..t' },
    steam: { drum: '.. .t .. T.. | .t .. .t T.t' },
    stands: { drum: '.. T. T. D.. | .. T. T(TT) D.T' },
    works: { drum: 't. .t t. K.. | t. .t tt K.t' },
    office: { drum: 't(tt) tt t. D(tt)t | t(tt) tt (tt). D(tt)(tt)' },
    trolley: { drum: 't. .z .z T.z | t. .z zz T.(zz)' },
    stairs: { drum: 't. t. t. T.t | t. t. tt T(.t)t' },
  },

  colours: {
    // Tea glasses, and the accordion that belongs to every landing stage.
    pier: { lead: 'box', layer: 'glasses', kit: { T: 'shake' }, bell: { take: 'glass', figure: [[1, 1], [3, 2], [5, 0], [6, 2], [8, 1]] } },
    // Spoons and zither: something can always be had for a little less.
    bazaar: { lead: 'kanun', manner: 'turn', layer: 'spoons', kit: { T: 'spoon' }, bell: { take: 'glass', figure: [[7, 2], [8, 1]] } },
    // Clarinet up on the table, big drum in front of it; and on the long beat all glasses, however fast it gets.
    'wedding-street': { lead: 'reed', manner: 'slide', layer: 'wedding', kit: { D: 'davul', T: 'clap' }, bell: { take: 'glass', figure: [[6, 0], [6, 2]] } },
    // Tiptoe: one lute, two fingers. Somebody might wake up.
    campus: { lead: 'lute', manner: 'short', hush: 0.62, layer: 'fingers', kit: { T: 'snapper' } },
    // The clarinet an octave down, where the dome answers; a copper bowl, a drop.
    bathhouse: { lead: 'reed', oct: -1, manner: 'slide', layer: 'steam', kit: { T: 'drip' }, bell: { take: 'bowl', figure: [[0, 0], [6, 2]] } },
    // Brass, forty thousand feet, and then hands.
    stadium: { lead: 'brass', oct: -1, layer: 'stands', kit: { D: 'stomp', T: 'clap' } },
    // Whoever works at the boiler has a tuba at home.
    factory: { lead: 'tuba', oct: -1, layer: 'works', kit: { T: 'typing', K: 'hiss' }, bell: { take: 'anvil', figure: [[0, 0], [2, 1], [4, 1], [6, 2]] } },
    // The lute in triplicate, to the typewriter, and the stamp is for the long beat; at the end of every line somebody pushes back the carriage.
    ministry: { lead: 'lute', manner: 'short', hush: 0.85, layer: 'office', kit: { D: 'stomp', T: 'typing' }, bell: { take: 'carriage', figure: [[8, 2]] } },
    // The mandolin is on another time, and trembles.
    airport: { lead: 'mandolin', manner: 'slide', layer: 'trolley', kit: { T: 'wheels', Z: 'shake' }, bell: { take: 'bing', figure: [[6, 2], [7, 0]] } },
    // Up the stairs, one block for each floor, and at the top the lift is there.
    'high-rise': { lead: 'box', manner: 'turn', layer: 'stairs', kit: { T: 'snapper' }, bell: { take: 'block', figure: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]] } },
  },
  leaves: { hands: 0.3, voices: 0.38, brass: 0.45, kanun: 0.55, pad: 0.62, mandolin: 0.68, reed: 0.76, tuba: 0.84, jingle: 0.89, extra: 0.93, bell: 0.95, box: 0.965, bass: 0.975, drum: 0.985 },
  lone: { from: 0.985, form: ['lone'] },

  scenes: {
    title: { form: ['title'], joins: { lute: 0, box: 0, bass: 0, drum: 0, jingle: 0, mandolin: 0 }, grooves: [[0, 'title']], gain: -1 },
    board: {
      form: ['A', 'B', 'A2', 'C', 'D', 'E', 'A3'],
      // Fifty thousand are there already: this is a big band from the first bar on.
      joins: { lute: 0, box: 0, bass: 0, drum: 0, jingle: 0, extra: 0, bell: 0.08, tuba: 0.16, mandolin: 0.24, kanun: 0.24, reed: 0.32, pad: 0.42, brass: 0.55, voices: 0.7, hands: 0.85 },
      grooves: [[0, 'alone'], [0.12, 'light'], [0.42, 'full'], [0.8, 'packed']],
    },
    ride: { form: ['ride'], joins: { lute: 0, box: 0, bass: 0, drum: 0, jingle: 0, tuba: 0, mandolin: 0, reed: 0, pad: 0, brass: 0 }, grooves: [[0, 'ride']], gain: -1 },
    shop: { form: ['shop'], joins: { mandolin: 0, kanun: 0, bass: 0, drum: 0, jingle: 0, lute: 0, tuba: 0 }, grooves: [[0, 'shop']], gain: -3 },
  },

  strain: {
    grooves: [[0.55, 'nervous'], [0.78, 'frantic']],
    from: 0.7,
    reed: "2'%_ 3'%_ 4'%_ 2'>__ | 5'%_ 4'%_ 3'%_ 1'>__ | 2'%_ 3'%_ 4'%_ 5'>__ | 4'%_ 3'%_ 2'%_ 1'>__",
  },
  scream: "2'",
  restart: 'again',
  cadence: {
    lute: '(43)(21) 1^__ ....', reed: "(4'3')(2'1') ~1'>__ ....", bass: '7,. 1^__ ....', drum: '(TT)(TT) D.. ....', jingle: '(jj)(jj) S.. ....', chords: 'vii>I',
    box: "(4'3')(2'1') 1'^__ ....", mandolin: "(4'3')(2'1') 1'^__ ....", tuba: '7,,. 1,. 1,>_ ...',
  },
  tone: { lute: { gain: -1 }, reed: { gain: -1.5 }, pad: { gain: -2.5 }, jingle: { gain: 4 }, box: { gain: -1.5, dull: 4400 }, drum: { gain: 1.5 }, mandolin: { gain: -1 } },
};
