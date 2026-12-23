import type { SongText } from './song.ts';

/**
 * Act I, The Stop: "Bir Kişi Daha" (one more person), a heavy nine-eight for a band that has already been to one wedding today.
 *
 * On D. Every bar is one breath: three short beats climb or shuffle towards the long one, and on the long one the tune arrives, the
 * harmony changes and the big drum speaks. So the last note before a slash below is where to shove.
 *
 *   A   the tune: up to the fifth like somebody climbing in, then the same turn three times, a step lower each time, and home;
 *       again, but over the top to the octave, and down with a sigh (6b to 5: the sigh is on the breath)
 *   A2  the clarinet has it, low and lazy; the lute strums and comments
 *   B   the high part: long notes, a run, a fall. Peaks at bar 6, stutters down in bar 7
 *   A3  everybody, clarinet an octave up; second half moves the tune up a fifth
 *   C   goes to the quarter-tone mode: one, two, three, FOUR, as simple as counting; from bar 7 on in thirds
 *   E   knocking on the door, and the clarinet knocks back
 *   D   low riff over a droning string; bar 7 stops dead for the drum, bar 8 runs up two octaves to start again
 */
export const ACT_1: SongText = {
  id: 'act1',
  tonic: 293.66,
  needs: ['sazHard', 'dum', 'tek', 'ka'],
  bar: 2.6,

  modes: {
    // The second a shade high, the third a shade low: tighter than a piano's, and that is what makes it ache.
    hicaz: { steps: [0, 1.13, 3.85, 4.98, 7.02, 8.9, 9.96], flat: { 6: 7.92 } },
    // The second lies between the keys. It always wants to sink.
    ussak: { steps: [0, 1.5, 2.94, 4.98, 7.02, 7.92, 9.96] },
    huseyni: { steps: [0, 1.62, 2.94, 4.98, 7.02, 8.7, 9.96] },
    rast: { steps: [0, 2.04, 3.85, 4.98, 7.02, 9.06, 10.86] },
  },
  chords: {
    I: '1 3 5', ii: "2 4 6b", iv: "4 6b 1'", vii: '7, 2 4',
    i: '1 3 5', III: '3 5 7', iv6: "4 6 1'", VII: '7, 4', g: "4 1'",
    IV: "4 6 1'", V: "5, 7, 2",
  },

  sections: {
    A: {
      mode: 'hicaz', lead: 'lute', swap: true, pad: '00001111',
      lute: `1. (12)3 4. 5__        | 5(45) (6b5)4 3(45) 4__   | 4(34) (54)3 2(34) 3__     | 3(23) (43)2 7,(12) 1__
           | 1. (12)3 4. 5__        | 5(45) (67)1' 7(67) 1'__  | 1'(71') (2'1')7 5(6b7) ~6b_5 | 5(45) (43)2 (34)(32) 1_(5,7,)`,
      reed: `.. .. .. ~1'>__        | .. .. .. ~6b>__          | .. .. .. ~5>__            | .. .. .. .(2'1')(76b)
           | 5_ .. .. ~1'>__        | .. .. .. ~4'>__          | .. .. .. ...              | .. .. .. .(54)(32)`,
      chords: 'I>I   I>iv   ii>I   vii>I   I>I   I>iv   iv>I   vii>I',
      bass: `1. 5. 7,. 1_5          | 1. 3. 5. 4_.             | 2. 4. 2. 1_1              | 7,. 2. 7,. 1_.
           | 1. 5. 7,. 1_5          | 1. 3. 5. 4_4             | 4. 3. 2. 1_5              | 7,. 2. (34)2 1_.`,
    },
    A2: {
      mode: 'hicaz', lead: 'reed',
      reed: `~1_ (12)3 4_ ~5__      | 5%_ (6b5)4 3(45) ~4>__   | 4%_ (54)3 2(34) ~3>__     | 3(23) (43)2 7,(12) 1__
           | 1_ (12)3 4(56b) ~7__   | 7(6b7) (1'2')3' 2'(1'2') ~1'>__ | 1'(2'1') 7(1'7) 5(6b7) ~6b_5 | 5(6b5) (43)2 (34)(32) 1__`,
      lute: `x. xx .x X(56b)5       | x. xx .x X(45)4          | x. xx .x X(34)3           | x. xx .x X(5,7,)1
           | x. xx .x X(1'7)6b      | x. xx .x X(56b)5         | x. xx .x X_x              | 5(45) (43)2 (34)(32) 1_(5,7,)`,
      chords: 'I>I   I>iv   ii>I   vii>I   I>vii   vii>iv   iv>I   vii>I',
      bass: `1. 5. 7,. 1_5          | 1. 3. 5. 4_.             | 2. 4. 2. 1_1              | 7,. 2. 7,. 1_.
           | 1. 1. 2. 7,_7,         | 7,. 2. 3. 4_4            | 4. 3. 2. 1_5              | 7,. 2. (34)2 1_.`,
    },
    B: {
      mode: 'hicaz', lead: 'reed',
      reed: `5_ __ (56b)(71') ~2'>__ | 1'(2'1') 7(1'7) 6b(76b) 5__ | 4_ __ (45)(6b7) ~1'>__  | 7(1'7) 6b(76b) 5(6b5) 4__
           | 5_ __ (56b)(71') ~3'__  | 4'(3'2') 3'(2'1') 2'(1'7) 1'>__ | (1'7)(1'7) (6b5)(6b5) (43)(43) 2__ | (23)4 (34)5 (43)2 1__`,
      lute: `x. xx .x X_x            | x. xx .x X(56b)5         | x. xx .x X_x              | x. xx .x X(45)4
           | x. xx .x X_x            | x. xx .x X(56b)(71')     | (1'7)(1'7) (6b5)(6b5) (43)(43) 2__ | (23)4 (34)5 (43)2 1_(5,7,)`,
      chords: 'I>ii   iv>I   vii>iv   iv>vii   I>I   ii>iv   iv>ii   vii>I',
      bass: `1. .1 3. 2_2            | 4. .4 3. 1_.             | 7,. .7, 2. 4_4            | 4. .4 2. 7,_.
           | 1. .1 7,. 1_1           | 2. .2 3. 4_.             | 4. 3. 4. 2_.              | 7,. 2. 3. 1_.`,
    },
    A3: {
      mode: 'hicaz', lead: 'lute',
      lute: `1. (12)3 4. 5^__        | 5(45) (6b5)4 3(45) 4__   | 4(34) (54)3 2(34) 3__     | 3(23) (43)2 7,(12) 1_.
           | 5. (56b)7 1'. 2'^__     | 2'(1'2') (3'2')1' 7(1'2') 1'__ | 1'(71') (2'1')7 6b(71') 7__ | 6b(56b) (54)2 (34)(32) 1_.`,
      reed: `1'. (1'2')3' 4'. 5'>__  | 5'(4'5') (6b'5')4' 3'(4'5') 4'>__ | 4'(3'4') (5'4')3' 2'(3'4') 3'>__ | 3'(2'3') (4'3')2' 7(1'2') 1'_.
           | 5. (56b)7 1'. ~2'>__    | 2'(1'2') (3'2')1' 7(1'2') 1'>__ | 1'(71') (2'1')7 6b(71') 7%__ | 6b(56b) (54)2 (34)(32) 1_.`,
      chords: 'I>I   I>iv   ii>I   vii>I   I>ii   ii>iv   iv>vii   vii>I',
      bass: `1. 5. 7,. 1_5           | 1. 3. 5. 4_.             | 2. 4. 2. 1_1              | 7,. 2. 7,. 1_.
           | 1. 1. 3. 2_2            | 2. 4. 2. 4_.             | 4. 2. 4. 7,_7,            | 7,. 2. (34)2 1_.`,
    },
    C: {
      mode: 'ussak', lead: 'lute', swap: true, pad: '00001111',
      lute: `1*. 2*. 3*. 4__         | (54)3 4. (32)1 ~2__      | 1*. 2*. 3*. 4_(54)        | 3(43) 2(32) 7,(12) 1__
           | 4*. 5*. 6*. 7__         | (1'7)6 7. (65)4 5__      | (54)(34) (43)(23) (32)(12) 3_2 | 7,(12) 3(21) 7,(12) 1__`,
      reed: `.. .. .. .(56)(54)      | .. .. .. .(43)(21)       | .. .. .. ~1'>__           | .. .. .. .(12)(34)
           | ~5_ .. .. ~1'>__        | .. .. .. .(67)(65)       | (76)(56) (65)(45) (54)(34) 5_4 | 2(34) 5(43) 2(34) ~1'>__`,
      chords: 'i>iv6   iv6>VII   i>iv6   VII>i   iv6>III   III>i   iv6>VII   VII>i',
      bass: `1. 1. 3. 4_.            | 4. 3. 1. 7,_7,           | 1. 1. 3. 4_4              | 7,. 4. 7,. 1_5
           | 4. 5. 4. 3_.            | 3. 5. 7,. 1_1            | 4. 3. 1. 7,_7,            | 7,. 4. 7,. 1_.`,
    },
    E: {
      mode: 'huseyni', lead: 'lute', swap: true, pad: '00010001',
      lute: `5*5* 5(65) 4(54) 5__    | 5*5* (56)7 6(76) 5__     | 4*4* 4(54) 3(43) 4__      | 3*3* 3(43) 2(32) 1__
           | 1'*1'* 1'(2'1') 7(1'7) 1'__ | 7*7* 7(1'7) 6(76) 5__ | (54)(34) (54)(34) (54)(32) 3_2 | 7,(12) 3(21) 7,(12) 1_(5,7,)`,
      reed: `.. .. .. .5*5*          | .. .. .. ~1'>__          | .. .. .. .4*4*            | .. .. .. .(34)(56)
           | 1'*1'* 1'(2'1') 7(1'7) 1'__ | 7*7* 7(1'7) 6(76) ~5>__ | (76)(56) (76)(56) (76)(54) 5_4 | 2(34) 5(43) 2(34) 1__`,
      chords: 'i>i   III>i   VII>g   III>i   i>g   III>i   g>VII   VII>i',
      bass: `1. 1. 7,. 1_5           | 3. 3. 5. 1_.             | 7,. 7,. 3. 4_4            | 3. 3. 2. 1_.
           | 1. 1. 3. 4_.            | 3. 3. 7,. 1_1            | 4. 3. 1. 7,_.             | 7,. 4. 7,. 1_.`,
    },
    D: {
      mode: 'hicaz', lead: 'lute', groove: 'stop', pad: '00001101',
      lute: `3(11) 4(11) 5(11) ~6b_5 | 5(11) 4(11) 3(11) 2__    | 2(7,7,) 3(7,7,) 4(7,7,) 5_4 | 4(7,7,) 3(7,7,) 2(7,7,) 1__
           | 3(11) 4(11) 5(11) ~6b_5 | 5(11) 4(11) 3(11) 2__    | .. .. .. 1^__             | (5,6b,)(7,1) (23)(45) (67)(1'2') 3'__`,
      reed: `.. .. .. ...            | .. .. .. .(6b5)(43)      | .. .. .. ...              | .. .. .. .(56b)(71')
           | ~2'_ 1'_ 7_ ~1'>__      | 7(1'7) 6b_ 5_ ~6b>__     | .. .. .. 1'^__            | .. (23)(45) (67)(1'2') 3'%__`,
      chords: 'I>iv   I>ii   vii>vii   vii>I   I>iv   I>ii   I>I   vii>I',
      bass: `1. .1 5. 4_.            | 1. .1 3. 2_2             | 7,. .7, 2. 7,_7,          | 7,. 2. 7,. 1_.
           | 1. .1 5. 4_4            | 1. .1 3. 2_.             | .. .. .. 1^__             | 5. 4. 2. 1__`,
    },

    /** Before anything has happened: the lute player is early, and plays for the cat. */
    title: {
      mode: 'hicaz', lead: 'lute',
      lute: `5,_ 1_ 2_ ~3__          | (43)2 3_ 2_ 1__          | 1_ 3_ 4_ 5__              | (6b5)4 5_ 4_ 3__
           | 5_ 6b_ 7_ 1'__          | (1'7)6b 7_ 6b_ 5__       | 4(54) 3_ 2_ 3_2           | 7,_ 2_ 7,_ 1__`,
      reed: `.. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. .. .(56b)5
           | .. .. .. ~4'>__         | .. .. .. ...             | .. .. .. ...              | .. .. .. .5,1`,
      chords: 'vii>I   ii>I   I>I   ii>I   iv>iv   vii>I   iv>ii   vii>I',
      bass: `.. .. .. 1__            | .. .. .. 1__             | .. .. .. 1__              | .. .. .. 1__
           | .. .. .. 4__            | .. .. .. 1__             | .. .. .. 2__              | .. .. .. 1__`,
    },
    /** On the road with the windows open: the tune of A, but in the bright mode, and nobody pushes. */
    ride: {
      mode: 'rast', lead: 'lute',
      lute: `1. (12)3 4. 5__         | 5(45) (65)4 3(45) 4__    | 4(34) (54)3 2(34) 3__     | 3(23) (43)2 7,(12) 1__
           | 5_ (56)7 1'_ 6__        | 6(56) (76)5 4(56) 5__    | 4(34) (54)3 2(34) 3_2     | 7,(12) 3(21) 7,(12) 1__`,
      reed: `.. .. .. ~3'>__         | .. .. .. ~1'>__          | .. .. .. ~5>__            | .. .. .. .(56)(71')
           | ~2'_ __ 7_ ~1'>__       | .. .. .. ~3'>__          | .. .. .. ~7>__            | .. .. .. ~1'>__`,
      chords: 'I>I   I>IV   V>I   V>I   I>IV   IV>I   IV>V   V>I',
      bass: `1. 5. 3. 1_5            | 1. 3. 5. 4_.             | 5. 4. 2. 1_.              | 5. 4. 7,. 1_.
           | 1. 2. 3. 4_4            | 4. 5. 7,. 1_.            | 4. 3. 4. 5_5              | 5. 4. 7,. 1_.`,
    },
    /** In the garage: on tiptoe between the tools. */
    shop: {
      mode: 'hicaz', lead: 'lute',
      lute: `1*. 5,*. 1*. 2_1        | 3*. 2*. 1*. 7,__         | 7,*. 2*. 3*. 4_3          | (43)2 3*. 2*. 1__
           | 5*. 4*. 3*. 4__         | 4*. 3*. 2*. 3__          | (34)5 4*. 3*. 2__         | 7,*. (12)3 2*. 1__`,
      reed: `.. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. .. .(56b)5
           | .. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. .. .(56b)5`,
      chords: 'I>I   I>vii   vii>I   ii>I   I>iv   iv>I   iv>ii   vii>I',
      bass: `.. .. .. 1__            | .. .. .. 7,__            | .. .. .. 1__              | .. .. .. 1__
           | .. .. .. 4__            | .. .. .. 1__             | .. .. .. 2__              | .. .. .. 1__`,
    },
    /** After a burst. The drum counts, the lute looks for its strings, the bass is in, and the clarinet has found its mouthpiece. */
    again: {
      mode: 'hicaz', lead: 'lute', groove: 'again',
      lute: `.. .. .. ...            | 5,. .5, 1. ~5__          | 1. (12)3 4. 5__           | 5(45) (43)2 (34)(32) 1_(5,7,)`,
      reed: `.. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. (34)(56b) ~1'>__`,
      chords: 'I>I   I>I   I>I   vii>I',
      bass: `.. .. .. ...            | .. .. .. ...             | 1. 5. 7,. 1_5             | 7,. 2. 3. 1_.`,
    },
  },

  grooves: {
    // The three short beats are light and even, so that the ear counts to the fourth, which is the heavy one.
    alone: { drum: `t. t. t. D..   | t. t. tk D..   | t. t. t. D..   | t. tk t. D.t   | t. t. t. D..   | t. t. tk D..   | t. t. t. D..   | t. tk tk D(kk)t` },
    light: {
      drum: `d. T. T. D.T    | d. Tk T. D.T   | d. T. T. D.T   | d. Tk T. D(kk)T | d. T. Tk D.T   | d. Tk T. D.T   | d. T. Tk D.T   | d. (Tk)k (Tk)k D(kk)(TT)`,
      jingle: '.j .j .j S..',
    },
    full: {
      drum: `d(.k) T(kk) T(.k) D(.k)T | d(.k) T(kk) T(kk) D(kk)T | d(.k) T(kk) T(.k) D(.k)T | d(.k) T(kk) (Tk)(Tk) D(kk)(TT)
           | d(.k) T(kk) T(.k) D(.k)T | d(.k) T(kk) T(kk) D(kk)T | d(.k) P(kk) T(.k) D(.k)T | d(kk) (Tk)(Tk) (Tk)(Tk) D(TT)(TkT)`,
      jingle: 'j(.z) j(.z) j(.z) S.j',
      hands: '........ .',
    },
    packed: {
      drum: `d(kk) T(kk) T(kk) D(kk)(TT) | d(kk) P(kk) T(kk) D(kk)(Tk) | d(kk) T(kk) T(kk) D(kk)(TT) | d(kk) (Tk)(Tk) (Tk)(TT) D(TT)(TkT)
           | d(kk) T(kk) P(kk) D(kk)(TT) | d(kk) P(kk) T(kk) D(kk)(Tk) | d(kk) T(kk) T(kk) D(kk)(TT) | (dk)(kk) (TkT)(kkk) (TkT)(TTT) D(Tkk)(TkT)`,
      jingle: 'j(jz) j(jz) j(jz) S(.z)(jz)',
      hands: 'c. c. c. C..',
    },
    // Fidgets while they breathe in; hits, and holds its own breath, while they breathe out.
    nervous: { drum: 'd(kk) (Tk)(kk) (Tk)(Tk) D(.k)(kk) | (dk)(kk) (Tk)(kk) (Tk)(TT) D(.k)T', jingle: '(jz)(jz) (jz)(jz) (jz)(jj) S..' },
    frantic: { drum: 'd(kkk) (Tkk)(kkk) (Tkk)(TTT) D.. | (dkk)(kkk) (Tkk)(Tkk) (TkT)(TTT) D..', jingle: '(jzz)(jzz) (jzz)(jzz) (jjz)(jjj) S..', hands: 'c. c. c. C..' },
    stop: {
      drum: `d(.k) T(kk) T(.k) D(.k)T | d(.k) T(kk) T(kk) D(kk)T | d(.k) T(kk) T(.k) D(.k)T | d(.k) T(kk) (Tk)(Tk) D(kk)(TT)
           | d(.k) T(kk) T(.k) D(.k)T | d(.k) T(kk) T(kk) D(.k)T | (DT)(kT) (kk)T (TkT)(kTk) D.. | t. t. (TT)(TT) D(kk)(TT)`,
      jingle: `j(.z) j(.z) j(.z) S.j | j(.z) j(.z) j(.z) S.j | j(.z) j(.z) j(.z) S.j | j(.z) j(.z) j(.z) S.j | j(.z) j(.z) j(.z) S.j | j(.z) j(.z) j(.z) S.j | .. .. .. S.. | j. j. (jj)(jj) S..`,
    },
    title: { drum: '.. .. .. d..' },
    shop: { drum: 'k. k. k. d.. | k. kk k. d..' },
    ride: { drum: 'd. k(kk) T. D.(kk) | d. k(kk) T. D.T', jingle: 'jz jz jz S.z' },
    again: { drum: 'T. T. T. D..  | t. t. t. D.. | t. t. tk D.. | t. tk tk D(kk)(TT)' },
  },

  scenes: {
    title: { form: ['title'], joins: { lute: 0, bass: 0, drum: 0, reed: 0 }, grooves: [[0, 'title']], gain: -1 },
    board: {
      form: ['A', 'A2', 'B', 'A3', 'C', 'E', 'D'],
      joins: { lute: 0, drum: 0, bass: 0.12, jingle: 0.27, reed: 0.42, pad: 0.6, voices: 0.72, hands: 0.86 },
      grooves: [[0, 'alone'], [0.2, 'light'], [0.5, 'full'], [0.82, 'packed']],
    },
    ride: { form: ['ride'], joins: { lute: 0, drum: 0, bass: 0, jingle: 0, reed: 0, pad: 0 }, grooves: [[0, 'ride']], gain: -1 },
    shop: { form: ['shop'], joins: { lute: 0, bass: 0, drum: 0, reed: 0 }, grooves: [[0, 'shop']], gain: -3 },
  },

  strain: {
    grooves: [[0.55, 'nervous'], [0.78, 'frantic']],
    from: 0.7,
    // Climbs a step with every beat, then falls off the edge.
    reed: "2'%_ 3'%_ 4'%_ 5'>__ | 5'%_ 4'%_ 3'%_ 1'>__ | 2'%_ 3'%_ 4'%_ 5'>__ | 4'%_ 3'%_ 2'%_ 1'>__",
  },
  scream: '2',
  restart: 'again',
  cadence: {
    lute: '(54)(32) 1^__ ....', reed: "(1'7)(65) ~1'>__ ....", bass: '5. 1^__ ....', drum: '(TT)(TT) D.. ....', jingle: '(jj)(jj) S.. ....', chords: 'g>I',
  },
};
