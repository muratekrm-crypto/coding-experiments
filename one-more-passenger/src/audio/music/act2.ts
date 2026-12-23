import type { SongText } from './song.ts';

/**
 * Act II, The Dough: "Biraz Daha" (a little more), a slow nine-eight for a band on a pier after lunch.
 *
 * On C, a tone below Act I, in nihavent: a minor that would rather lie in the sun. Every bar is a call and an answer. On the first beat
 * the finger cymbals say "ting" and somebody leans into a tune in three pushes: breathe in, knead, knead, knead. On the long beat the big
 * drum and the tuba say "dum", and the tune sinks down on a held note: breathe out, shove. High is in, low is out.
 *
 *   A   the dough: 1-2, 1-3, 1-4, five! The thumb stays where it is and the hand reaches further with every push. The next bar folds it
 *       back the same way. Twice; the second time it reaches the ninth, runs down and is home
 *   A2  the mandolin trembles it out over the water, slowly; the accordion answers
 *   K   kürdi, a darker corner in the shade: the clarinet, low, always sinking to the flat second
 *   P   pockets: the tuba has the tune and cannot keep it in. Everybody else is on tiptoe
 *   S   the sun comes out: C major, a ferry song that everybody's aunt knows. The ferry knows it too
 *   R   the lute remembers Act I: it knocks, and it runs
 *   A3  the dough again with everybody in it; from bar 5 on it rises, and does not stop where it should
 *
 * `road` leads here from Act I: its first tune where it was, then the same tune on the G below, and there C is only one step away.
 */
export const ACT_2: SongText = {
  id: 'act2',
  tonic: 261.63,
  bar: 3,
  first: 'box',
  needs: ['musette', 'zil', 'doum', 'rim', 'ring'],
  swing: 0.085,
  call: 0.82,
  arrive: ['road', 'open'],
  trembles: 'mandolin',

  modes: {
    nihavent: { steps: [0, 2.04, 2.94, 4.98, 7.02, 7.92, 9.96] },
    // The second is on the floor already, a shade lower than a piano has it.
    kurdi: { steps: [0, 0.92, 2.94, 4.98, 7.02, 7.92, 9.96] },
    mahur: { steps: [0, 2.04, 3.88, 4.98, 7.02, 9.06, 10.9] },
    // Act I's hicaz on D, seen from C.
    road: { steps: [0, 2, 3.13, 5.85, 7, 9.02, 9.96] },
  },
  chords: {
    i: '1 3 5', III: '3 5 7', iv: "4 6 1'", V: '5, 7#, 2', v: '5, 7, 2', VI: "6, 1 3", VII: '7, 2 4', ii: '2 4 6',
    I: '1 3 5', IV: "4 6 1'", D: '5, 7, 2',
  },

  sections: {
    A: {
      mode: 'nihavent', lead: 'box', sea: '.......g',
      box: `12 13 14 ~5>__          | 54 53 52 3__             | 23 24 25 ~6>__            | 65 64 63 ~2>__
          | 12 13 14 ~5>__          | 56 57 51' ~2'>__         | (1'2')(1'7) (67)(65) (56)(54) 4_3 | 2(34) 3(21) 7#,(12) 1__`,
      reed: `.. .. .. .(5'4')(3'2')  | .. .. .. ~7>__           | .. .. .. .(4'3')(2'1')    | .. .. .. ~7#>__
          | .. .. .. .(34)(56)      | .. .. .. ~4'>__          | .. .. .. ~1'>__           | .. .. .. .(56)(71')`,
      mandolin: `.. .. .. 3'__       | .. .. .. 5'__            | .. .. .. 1'__             | .. .. .. 2'__
          | .. .. .. 3'__           | .. .. .. 4'__            | .. .. .. 1'__             | .5* .5* .5* 3'__`,
      lute: `.x .x .x X_x           | .x .x .x X_(54)          | .x .x .x X_x              | .x .x .x X(23)2
          | .x .x .x X_x            | .x .x .x X_(76)          | .x .x .x X_x              | .x .x .x X(5,7#,)1`,
      chords: 'i>i   i>III   VII>iv   iv>V   i>i   i>VII   III>iv   V>i',
      tuba: `1. 5,. 1. 1__          | 1. 5,. 1. 3,>__          | 7,. 2. 7,. 4,__           | 4,. 6,. 4,. 5,>__
          | 1. 5,. 1. 1__           | 1. 1. 3. 7,>__           | 3. 5,. 3. 4,__            | 5,. 5,. 7#,. 1>__`,
      bass: `1. .. 5. 1_5           | 1. .. 5. 3_.             | 7,. .. 2. 4_4             | 4. .. 1. 5_.
          | 1. .. 5. 1_5            | 1. .. 3. 7,_7,           | 3. .. 5. 4_.              | 5. .. 7#,. 1_.`,
    },
    A2: {
      mode: 'nihavent', lead: 'mandolin',
      mandolin: `3'_ 2'_ 1'_ 5'__    | 4'_ 3'_ 2'_ 3'__         | 2'_ 1'_ 7_ 1'__           | 7_ 6_ 5_ 2'__
          | 3'_ 2'_ 1'_ 5'__        | 6'_ 5'_ 3'_ 4'__         | 3'(4'3') 2'_ 1'_ 6__      | 7#_ 1'_ 2'_ 1'__`,
      box: `.. .. .. .(54)(32)      | .. .. .. .(34)(54)       | .. .. .. .(43)(21)        | .. .. .. .(7#,1)(23)
          | .. .. .. .(54)(32)      | .. .. .. .(45)(67)       | .. .. .. .(65)(43)        | .. .. .. ~5>__`,
      reed: `.. .. .. ...           | .. .. .. ~5>__           | .. .. .. ...              | .. .. .. ~7#,__
          | .. .. .. ...            | .. .. .. ~2>__           | .. .. .. ...              | .. .. .. .(56)(71')`,
      lute: `x. .x .x X_x           | x. .x .x X_x             | x. .x .x X_x              | x. .x .x X(23)2
          | x. .x .x X_x            | x. .x .x X_x             | x. .x .x X_x              | x. .x .x X(5,7#,)1`,
      chords: 'i>i   VII>III   VII>iv   iv>V   i>i   iv>VII   III>iv   V>i',
      tuba: `1. .. 5,. 1__          | 7,. .. 7,. 3,__          | 7,. .. 2. 4,__            | 4,. .. 4,. 5,>__
          | 1. .. 5,. 1__           | 4,. .. 6,. 7,__          | 3. .. 3. 4,__             | 5,. .. 7#,. 1>__`,
      bass: `1. .. 5. 1_5           | 7,. .. 2. 3_.            | 7,. .. 2. 4_4             | 4. .. 6. 5_.
          | 1. .. 5. 1_5            | 4. .. 4. 7,_7,           | 3. .. 5. 4_.              | 5. .. 7#,. 1_.`,
    },
    K: {
      mode: 'kurdi', lead: 'reed', pad: '01010101',
      reed: `5_ (45)(65) 4_ ~5>__   | 5(67) 6(54) 4(56) 4__    | 4_ (34)(54) 3_ ~4>__      | 3(45) 4(32) 2(34) 2__
          | 1(23) 2(34) 3(45) ~4__  | 5(45) 6(56) 7(67) ~1'>__ | 1'(71') 7(67) 6(56) 5_4   | 3(43) 2(32) 1(21) 1__`,
      box: `.. .. .. .(15).          | .. .. .. .(43)(21)       | .. .. .. .(7,4).          | .. .. .. .(65)(42)
          | .. .. .. .(24).         | .. .. .. .(5'4')(3'2')   | .. .. .. .(75).           | .. .. .. 5,__`,
      mandolin: `.5* .5* .5* ...     | .5* .5* .5* 1'__         | .4* .4* .4* ...           | .4* .4* .4* 6__
          | .4* .4* .4* ...         | .5* .5* .5* 3'__         | .5* .5* .5* ...           | .4* .4* .4* 1'__`,
      lute: `x. x. .x X_x           | x. x. .x X_x             | x. x. .x X_x              | x. x. .x X(21)1
          | x. x. .x X_x            | x. x. .x X_x             | x. x. .x X_x              | x. x. .x X(5,1)1`,
      chords: 'i>i   i>iv   iv>VII   VII>ii   ii>VII   VII>i   i>III   ii>i',
      tuba: `1_ .. 1. 1__           | 1_ .. 3. 4,__            | 4,_ .. 4,. 7,__           | 7,_ .. 4,. 2>__
          | 2_ .. 2. 7,__           | 7,_ .. 2. 1__            | 1_ .. 5,. 3,__            | 2_ .. 2. 1>__`,
      bass: `1. .. 1. 1_1           | 1. .. 3. 4_.             | 4. .. 4. 7,_7,            | 7,. .. 4. 2_.
          | 2. .. 2. 7,_.           | 7,. .. 2. 1_1            | 1. .. 5. 3_.              | 2. .. 2. 1_.`,
    },
    P: {
      mode: 'nihavent', lead: 'tuba', groove: 'tiptoe', pad: '00000000', sea: '...g....',
      tuba: `1*. 1*. 1(23) 5,>__    | 1*. 1*. 1(23) 4,>__      | 4,*. 5,*. 6,*. 5,>__      | 5,*. 7#,*. 2(32) 1__
          | 1*. 1*. (12)3 5,>__     | 3*. 3*. (34)5 1>__       | (43)(21) (32)(17,) (21)(7,6,) 5,>__ | 5,*5,* 7#,*. 2*. 1,>__`,
      box: `.. .. .. .(5'4')(3'2')  | .. .. .. ..(1'1')        | .. .. .. .(4'3')(2'7#)    | .. .. .. .(56)(71')
          | .. .. .. .(5'4')(3'2')  | .. .. .. ..(5'5')        | .. .. .. ...              | .. .. .. .(1'1')1'*`,
      mandolin: `.3'* .3'* .5* ..5'* | .3'* .3'* .5* ..1'*      | .1'* .1'* .1'* ..2'*      | .2'* .2'* .4'* ..3'*
          | .3'* .3'* .5* ..5'*     | .5'* .5'* .5'* ..3'*     | .1'* .1'* .1'* ..7#*      | .2'* .2'* .4'* 1'__`,
      reed: `.. .. .. ...           | .. .. .. ...             | .. .. .. ~7#>__           | .. .. .. ...
          | .. .. .. ...            | .. .. .. ...             | .. .. .. ~2>__            | .. .. .. ~1'>__`,
      lute: `.x .x .x X..           | .x .x .x X..             | .x .x .x X..              | .x .x .x X(5,7#,)1
          | .x .x .x X..            | .x .x .x X..             | .x .x .x X..              | .x .x .x X(5,7#,)1`,
      chords: 'i>v   i>iv   iv>V   V>i   i>v   III>i   iv>V   V>i',
      bass: `1*. .. .. 5_.          | 1*. .. .. 4_.            | 4*. .. .. 5_.             | 5*. .. .. 1_.
          | 1*. .. .. 5_.           | 3*. .. .. 1_.            | 4*. .. .. 5_.             | 5*. .. .. 1_.`,
    },
    S: {
      mode: 'mahur', lead: 'box', sea: '...h..g.',
      box: `5_ 6_ 5_ ~3'>__         | 2'1' 7_ 6_ 7__           | 4_ 5_ 4_ ~2'>__           | 1'7 6_ 5_ 3__
          | 5_ 6_ 5_ ~4'>__         | 3'2' 1'_ 2'_ 3'__        | (2'3')2' (1'2')1' (71')7 6_7 | 7_ 2'_ 4_ 1'__`,
      reed: `.. .. .. .(5'6')5'     | .. .. .. ~2'>__          | .. .. .. .(4'5')4'        | .. .. .. ~1'>__
          | 3_ 4_ 3_ ~6>__          | 5_ 5_ 7_ 1'__            | 6_ 6_ 5_ 4__              | 2_ 7_ 2_ 3__`,
      mandolin: `.. .. .. 5'__       | .. .. .. 5'__            | .. .. .. 7__              | .. .. .. 5'__
          | .. .. .. 6'__           | .. .. .. 5'__            | .. .. .. 4'__             | .. .. .. 3'__`,
      lute: `.x .x .x X_x           | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X(35)5
          | .x .x .x X_x            | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X(5,7,)1`,
      chords: 'I>I   I>D   D>D   D>I   I>IV   IV>I   I>ii   D>I',
      tuba: `1. 5,. 5,. 1__         | 1. 5,. 5,. 5,__          | 5,. 7,. 7,. 5,>__         | 5,. 7,. 7,. 1__
          | 1. 5,. 5,. 4,__         | 4,. 6,. 6,. 1>__         | 1. 5,. 5,. 2__            | 5,. 7,. 7,. 1>__`,
      bass: `1. .. 5. 1_5           | 1. .. 3. 5_.             | 5. .. 2. 5_5              | 5. .. 7,. 1_.
          | 1. .. 3. 4_4            | 4. .. 3. 1_.             | 1. .. 1. 2_2              | 5. .. 7,. 1_.`,
    },
    R: {
      mode: 'nihavent', lead: 'lute', pad: '00010001',
      lute: `5,. 1(23) 2(34) ~3_(21) | 5,. 1(23) 4(56) 5_(43)  | 4(34) 5(45) 6(56) 7__     | 6(76) 5(65) 4(54) 5_(67#)
          | 1'*1'* 1'(2'1') 7(1'7) 1'__ | 7*7* 7(1'7) 6(76) 5__ | 6(76) 5(65) 4(54) 3_2    | 7#,(12) 3(21) 7#,(12) 1_(5,7#,)`,
      box: `.. .. .. .(55).         | .. .. .. .(1'7)(65)      | .. .. .. ~4'>__           | .. .. .. .(7#1')(2'4')
          | .. .. .. ~4'>__         | .. .. .. .(7*5*)3        | .. .. .. ~5>__            | .. .. .. .(56)(71')`,
      mandolin: `.. .. .. ...        | .. .. .. 5__             | .. .. .. ...              | .. .. .. 2'__
          | 5'*5'* .. .. 1'__       | 4'*4'* .. .. 3'__        | .. .. .. ...              | .. .. .. 3'__`,
      reed: `.. .. .. ...           | .. .. .. ...             | .. .. .. ~2'>__           | .. .. .. ...
          | 1'*1'* 1'(2'1') 7(1'7) 1'__ | 7*7* 7(1'7) 6(76) ~5>__ | .. .. .. .(32)(17,)    | .. .. .. 1__`,
      chords: 'i>III   i>i   iv>VII   iv>V   i>iv   VII>III   iv>III   V>i',
      tuba: `1. 1. 1. 3,__          | 1. 1. 1. 1>__            | 4,. 4,. 6,. 7,__          | 4,. 4,. 6,. 5,>__
          | 1. 1. 3. 4,__           | 7,. 7,. 2. 3,>__         | 4,. 4,. 6,. 3,__          | 5,. 5,. 7#,. 1>__`,
      bass: `1. 1. 1. 3_.           | 1. 1. 1. 1_5             | 4. 4. 6. 7,_.             | 4. 4. 6. 5_.
          | 1. 1. 3. 4_4            | 7,. 7,. 2. 3_.           | 4. 4. 6. 3_.              | 5. 5. 7#,. 1_.`,
    },
    A3: {
      mode: 'nihavent', lead: 'box', sea: '........',
      box: `1(12) 1(23) 1(34) ~5>__ | 5(54) 5(43) 5(32) 3__    | 2(23) 2(34) 2(45) ~6>__   | 6(65) 6(54) 6(43) 2__
          | 4(45) 4(56) 4(67) ~1'>__ | 1'(1'7) 1'(76) 1'(65) 5__ | (56)(71') (67)(1'2') (71')(2'3') ~4'>__ | (3'2')(1'7) (1'7)(65) (54)(32) 1__`,
      reed: `.. .. .. .(34)(56)     | 1'_ 1'_ 1'_ ~7>__        | .. .. .. .(34)(56)        | 1'_ 1'_ 1'_ ~7#>__
          | 6_ 6_ 6_ ~4'>__         | 3'_ 3'_ 3'_ ~3'>__       | 3_ 4_ 5_ ~6'>__           | (5'4')(3'2') (3'2')(1'7) 7#_ 1'__`,
      mandolin: `5'_ .. .. 3'__      | .. .. .. 5'__            | 4'_ .. .. 1'__            | .. .. .. 2'__
          | 6'_ .. .. 4'__          | .. .. .. 5'__            | 7_ 1'_ 2'_ 6'__           | 5'_ 4'_ 2'_ 3'__`,
      lute: `x. .x .x X_x           | x. .x .x X_(54)          | x. .x .x X_x              | x. .x .x X(23)2
          | x. .x .x X_x            | x. .x .x X_(76)          | x. .x .x X_x              | x. .x .x X(5,7#,)1`,
      chords: 'i>i   i>III   VII>iv   iv>V   iv>iv   iv>III   VII>iv   v>i',
      tuba: `1. 5,. 1. 1>__         | 1. 5,. 1. 3,__           | 7,. 2. 7,. 4,>__          | 4,. 6,. 4,. 5,__
          | 4,. 6,. 1. 4,>__        | 4,. 6,. 1. 3,__          | 7,. 2. 4. 4,>__           | 5,. 5,. 5,. 1>__`,
      bass: `1. .5 5. 1_5           | 1. .5 5. 3_3             | 7,. .2 2. 4_4             | 4. .1 1. 5_5
          | 4. .1 1. 4_4            | 4. .1 1. 3_3             | 7,. .2 2. 4_4             | 5. .5 5. 1_.`,
    },

    /** The end of the town. The lute plays what it has always played; the accordion takes it out of its hands. */
    road: {
      mode: 'road', lead: 'box', groove: 'road', pad: '0111',
      lute: `2. (23)4 5. 6__        | .x .x .x X_x             | .x .x .x X_x              | .. .. .. X..`,
      box: `.. .. .. .(65)(43)      | 5. (56b)7# 1'. ~2'__     | 2'(3'2') 1'(2'1') 7#(1'7#) ~1'>__ | 5*. 6b*. 7#*. 1^*..`,
      reed: `.. .. .. ~2'>__        | .. .. .. ...             | .. .. .. ~3'>__           | .. .. .. ...`,
      mandolin: `.. .. .. ...        | .. .. .. 5'__            | .. .. .. 5'__             | .. .. .. ...`,
      chords: 'ii>ii   V>V   V>i   V>i',
      tuba: `.. .. .. 2,__          | 5,. 5,. 5,. 5,__         | 5,. 5,. 7#,. 1__          | 5,*. 6b,*. 7#,*. 1>__`,
      bass: `2. .. 5. 2_2           | 5. .. 2. 5_5             | 5. .. 7#,. 1_.            | 5. 6b. 7#,. 1_.`,
    },
    /** The curtain: a run up two octaves over a rolling drum, three knocks, and the sea lies there. */
    open: {
      mode: 'nihavent', lead: 'box', groove: 'open',
      box: `(5,6,)(7#,1) (23)(45) (67#)(1'2') 3'%__ | 5'^_ 4'^_ 2'^_ 1'^__`,
      reed: `(5,6,)(7#,1) (23)(45) (67#)(1'2') ~5'__ | 3'^_ 2'^_ 7#^_ ~3'__`,
      mandolin: `.. .. .. 5'__       | 5'_ 4'_ 2'_ 3'__`,
      lute: `X. X. X. X__           | X. X. X. X__`,
      chords: 'V>i   V>i',
      tuba: `5,_ __ __ 1__          | 5,. 5,. 7#,. 1,>__`,
      bass: `5. .. .. 1__           | 5. 5. 7#,. 1__`,
      sea: '.h',
    },

    /** Nobody aboard, nobody in a hurry: the accordion hums to itself on the pier. */
    title: {
      mode: 'nihavent', lead: 'box', sea: '...g...h',
      box: `5,_ 1_ 2_ ~3>__         | (43)2 3_ 2_ 1__          | 1_ 3_ 4_ ~5>__            | (65)4 5_ 4_ 3__
          | 5_ 6_ 5_ ~1'>__         | (1'7)6 7_ 6_ 5__         | 4(54) 3_ 4_ 2__           | 7#,_ 2_ 7#,_ 1__`,
      mandolin: `.. .. .. ...        | .. .. .. 5__             | .. .. .. ...              | .. .. .. 5__
          | .. .. .. 4'__           | .. .. .. ...             | .. .. .. ...              | .. .. .. 3'__`,
      lute: `.. .. .. x..           | .. .. .. x..             | .. .. .. x..              | .. .. .. x..
          | .. .. .. x..            | .. .. .. x..             | .. .. .. x..              | .. .. .. x..`,
      reed: `.. .. .. ...           | .. .. .. ...             | .. .. .. ...              | .. .. .. ...
          | .. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. .. ...`,
      chords: 'V>III   III>i   i>i   iv>III   i>iv   III>i   iv>V   V>i',
      bass: `.. .. .. 3__           | .. .. .. 1__             | .. .. .. 1__              | .. .. .. 3__
          | .. .. .. 4__            | .. .. .. 1__             | .. .. .. 5__              | .. .. .. 1__`,
    },
    /** Along the coast with the windows open and everybody's elbows outside. The dough, in the sun: 1-2, 1-3, 1-4, five. */
    ride: {
      mode: 'mahur', lead: 'box', sea: '.....g..',
      box: `12 13 14 5__            | 56 57 51' ~3'>__         | 2'1' 7_ 6_ 5__            | 65 64 63 2__
          | 12 13 14 ~6>__          | 1'7 6_ 7_ 1'__           | (3'2')1' (2'1')7 (1'7)6 5_4 | 3_ 2_ 7,_ 1__`,
      reed: `.. .. .. .(5'4')(3'2') | .. .. .. ~5'>__          | .. .. .. .(5'4')(2'7)     | .. .. .. ~7>__
          | .. .. .. ~4'>__         | .. .. .. ~3'>__          | .. .. .. ~2'>__           | .. .. .. .(34)(56)`,
      mandolin: `.3* .3* .3* 3'__    | .3* .3* .3* 1'__         | .4* .4* .4* 2'__          | .4* .4* .4* 2'__
          | .3* .3* .3* 1'__        | .4* .4* .4* 3'__         | .3* .3* .3* 2'__          | .4* .4* .4* 1'__`,
      lute: `.x .x .x X_x           | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X_x
          | .x .x .x X_x            | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X(5,7,)1`,
      chords: 'I>I   I>I   D>D   D>D   I>IV   IV>I   I>D   D>I',
      tuba: `1. 5,. 1. 1__          | 1. 5,. 1. 1__            | 5,. 2. 7,. 5,__           | 5,. 2. 7,. 5,>__
          | 1. 5,. 1. 4,__          | 4,. 6,. 4,. 1__          | 1. 5,. 1. 5,__            | 5,. 5,. 7,. 1>__`,
      bass: `1. .. 5. 1_5           | 1. .. 5. 1_.             | 5. .. 2. 5_5              | 5. .. 2. 5_.
          | 1. .. 3. 4_4            | 4. .. 3. 1_.             | 1. .. 3. 5_.              | 5. .. 7,. 1_.`,
    },
    /** In the garage: the mandolin on tiptoe, the tuba snores under the bench. */
    shop: {
      mode: 'nihavent', lead: 'mandolin', pad: '00000000',
      mandolin: `1'*. 5*. 1'*. 2'_1'* | 3'*. 2'*. 1'*. 7#__     | 7#*. 2'*. 3'*. 4'_3'*    | (4'3')2' 3'*. 2'*. 1'__
          | 5'*. 4'*. 3'*. 4'__     | 4'*. 3'*. 2'*. 3'__      | (3'4')5' 4'*. 3'*. 2'__   | 7#*. (1'2')3' 2'*. 1'__`,
      box: `1*. 5,*. 1*. 2_1*       | 3*. 2*. 1*. 7#,__        | 7#,*. 2*. 3*. 4_3*        | (43)2 3*. 2*. 1__
          | 5*. 4*. 3*. 4__         | 4*. 3*. 2*. 3__          | (34)5 4*. 3*. 2__         | 7#,*. (12)3 2*. 1__`,
      lute: `.. .. .. x..           | .. .. .. x..             | .. .. .. x..              | .. .. .. x..
          | .. .. .. x..            | .. .. .. x..             | .. .. .. x..              | .. .. .. x..`,
      reed: `.. .. .. ...           | .. .. .. ...             | .. .. .. ...              | .. .. .. ...
          | .. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. .. ...`,
      chords: 'i>v   i>V   V>iv   iv>i   i>iv   iv>III   iv>V   V>i',
      tuba: `.. .. .. ...           | .. .. .. ...             | .. .. .. ...              | .. .. .. 1,>__
          | .. .. .. ...            | .. .. .. ...             | .. .. .. ...              | .. .. .. ...`,
      bass: `.. .. .. 5__           | .. .. .. 5__             | .. .. .. 4__              | .. .. .. 1__
          | .. .. .. 4__            | .. .. .. 3__             | .. .. .. 5__              | .. .. .. 1__`,
    },
    /** After a burst: the drum counts, the accordion finds only air and then a note, the bass is in, and the tuba says sorry. */
    again: {
      mode: 'nihavent', lead: 'box', groove: 'again',
      box: `.. .. .. ...            | 5,_ .. 7#,_ ~1>__        | 12 13 14 ~5>__            | 5(65) (43)2 (32)(17#,) 1__`,
      lute: `.. .. .. ...           | .. .. .. ...             | .x .x .x X_x              | .x .x .x X(5,7#,)1`,
      reed: `.. .. .. ...           | .. .. .. ...             | .. .. .. ...              | .. .. (34)(56) ~1'>__`,
      mandolin: `.. .. .. ...        | .. .. .. ...             | .. .. .. 3'__             | .5* .5* .5* 3'__`,
      chords: 'i>i   V>i   i>i   V>i',
      tuba: `.. .. .. ...           | .. .. .. ...             | .. .. .. ...              | .. .. .. 1>__`,
      bass: `.. .. .. ...           | .. .. .. ...             | 1. .. 5. 1_5              | 5. .. 7#,. 1_.`,
    },
  },

  grooves: {
    // "Ting" and three light pushes, "dum" and out. The middle of each push drags its feet: that is the sway.
    alone: {
      drum: `k. t. t. D..   | k. t. tk D..   | k. t. t. D.t   | k. tk tk D..   | k. t. t. D..   | k. t. tk D..   | k. t. t. D.t   | k. tk tk D(.k)t`,
      jingle: 'I. .. .. j..',
    },
    light: {
      drum: `t.  T. tk D.T   | tk T. tk D.T   | t. T. tk D.T   | tk T(.k) tk D(.k)T | t. T. tk D.T   | tk T. tk D.T   | t. T. tk D.T   | tk T(.k) (Tk)k D(.k)(TT)`,
      jingle: 'I. .i .i i..',
    },
    full: {
      drum: `t(.k) T(kk) t(.k) D(.k)T | t(.k) T(kk) T(.k) D(kk)T | t(.k) T(kk) t(.k) D(.k)T | t(.k) T(kk) (Tk)(TT) D(kk)(TT)
           | t(.k) T(kk) t(.k) D(.k)T | t(.k) T(kk) T(.k) D(kk)T | t(.k) P(kk) t(.k) D(.k)T | t(kk) (Tk)(Tk) (Tk)(TT) D(TT)(TkT)`,
      jingle: 'I(.z) i(.z) i(.z) S.j',
    },
    packed: {
      drum: `T(kk) T(kk) T(kk) D(kk)(TT) | T(kk) P(kk) T(kk) D(kk)(Tk) | T(kk) T(kk) T(kk) D(kk)(TT) | T(kk) (Tk)(Tk) (Tk)(TT) D(TT)(TkT)
           | T(kk) T(kk) P(kk) D(kk)(TT) | T(kk) P(kk) T(kk) D(kk)(Tk) | T(kk) T(kk) T(kk) D(kk)(TT) | (Tk)(kk) (TkT)(kkk) (TkT)(TTT) D(Tkk)(TkT)`,
      jingle: 'I(jz) i(jz) i(jz) S(.z)(jz)',
      hands: '.. c. c. C..',
    },
    tiptoe: { drum: 't. k. k. D..  | t. k. k. D.k  | t. k. k. D..  | t. k. tk D.T', jingle: 'I. .. .. ...' },
    nervous: { drum: 't(kk) (Tk)(kk) (Tk)(Tk) D(.k)(kk) | (tk)(kk) (Tk)(kk) (Tk)(TT) D(.k)T', jingle: 'I(jz) (jz)(jz) (jz)(jj) S..' },
    frantic: { drum: 't(kkk) (Tkk)(kkk) (Tkk)(TTT) D.. | (tkk)(kkk) (Tkk)(Tkk) (TkT)(TTT) D..', jingle: 'I(jzz) (jzz)(jzz) (jjz)(jjj) S..', hands: 'c. c. c. C..' },
    road: { drum: `k. t. tk D.T  | t. T. tk D.T  | t(.k) T(kk) T(.k) D(kk)T | T. T. T. D..`, jingle: '.. .. .. S..  | I. .. .. S.. | I. i. i. S.. | .. .. .. S..' },
    open: { drum: '(tt)(tt) (TT)(TT) (TTT)(TTT) D(kk)(TT) | T(kk) T(kk) T(TT) D(TT)(TkT)', jingle: 'I(zz) (zz)(zz) (jj)(jj) S(.z)j | I. I. I. S..' },
    title: { drum: '.. .. .. d..', jingle: 'i. .. .. ...' },
    shop: { drum: 'k. k. k. d.. | k. kk k. d..', jingle: 'i. .. .. ...' },
    ride: { drum: 't. T(kk) t. D.(kk) | t. T(kk) tk D.T', jingle: 'I(.z) iz iz S.z' },
    again: { drum: 'T. T. T. D..  | t. t. t. D.. | t. t. tk D.. | t. tk tk D(.k)(TT)', jingle: 'I. .. .. ...' },
  },

  scenes: {
    title: { form: ['title'], joins: { box: 0, bass: 0, drum: 0, jingle: 0, mandolin: 0, lute: 0, sea: 0 }, grooves: [[0, 'title']], gain: -1 },
    board: {
      form: ['A', 'A2', 'K', 'P', 'S', 'R', 'A3'],
      joins: { box: 0, drum: 0, jingle: 0, sea: 0, bass: 0.1, lute: 0.2, mandolin: 0.32, tuba: 0.45, reed: 0.57, pad: 0.68, voices: 0.78, hands: 0.88 },
      grooves: [[0, 'alone'], [0.2, 'light'], [0.5, 'full'], [0.82, 'packed']],
    },
    ride: { form: ['ride'], joins: { box: 0, drum: 0, jingle: 0, bass: 0, lute: 0, mandolin: 0, tuba: 0, reed: 0, pad: 0, sea: 0 }, grooves: [[0, 'ride']], gain: -1 },
    shop: { form: ['shop'], joins: { mandolin: 0, bass: 0, drum: 0, jingle: 0, tuba: 0, lute: 0 }, grooves: [[0, 'shop']], gain: -3 },
  },

  strain: {
    grooves: [[0.55, 'nervous'], [0.78, 'frantic']],
    from: 0.7,
    reed: "3'%_ 4'%_ 5'%_ 6'>__ | 6'%_ 5'%_ 4'%_ 2'>__ | 3'%_ 4'%_ 5'%_ 6'>__ | 5'%_ 4'%_ 2'%_ 1'>__",
  },
  scream: "2'",
  restart: 'again',
  cadence: {
    lute: '(54)(32) 1^__ ....', reed: "(1'7)(65) ~1'>__ ....", bass: '5. 1^__ ....', drum: '(TT)(TT) D.. ....', jingle: '(jj)(jj) S.. ....', chords: 'v>i',
    // The last word is the tuba's, and it comes a little late.
    box: "(54)(32) 1'^__ ....", mandolin: "(5'4')(3'2') 1'^__ ....", tuba: '5,. 1. 1,>_ ...',
  },
  tone: { drum: { as: 'darbuka' }, lute: { gain: -2.5 }, reed: { gain: -1.5 }, pad: { gain: -1.5 }, jingle: { gain: 2 } },
};
