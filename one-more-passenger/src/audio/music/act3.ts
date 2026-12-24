import type { SongText } from './song.ts';

/**
 * Act III, The Dolmuş in the Dolmuş: "İçinde Bir Tane Daha" (there is another one in there), a nine-eight for three bands of which each fits into the
 * belly of the one before.
 *
 * On F, in nikriz: the very notes of Act II's garden on C, seen from another floor, and that is all it takes to walk in. A minor with one raised step
 * in the middle, 3 to 4, like a stair that is higher than the rest: the tune always trips on it and is always pleased. A little quicker than Act II
 * and with hardly any swing, for clockwork does not sway; the music box in the belly plays the same page.
 *
 *   A   winding up: home, up a fifth, and the fifth stays as others go round it. Bars 5 to 8 the same, turned inside out
 *   A2  the mandolin tells it slowly; the accordion answers from the next room
 *   M   F major: the lullaby that the music box was sold with
 *   K   neveser, a dark cupboard: the clarinet goes round and round in a minor third, and out by the major seventh
 *   W   clockwork: the tuba is wound up and walks; everybody else holds their breath to see how far it gets
 *   S   two by two: mandolin and accordion hand in hand, an answer in every bar
 *   A3  A again, over the top, with everybody
 *
 * `road` leads here from Act II: its dough, "1-2, 1-3, 1-4, five", once more where it was, and through the wall something very small plays it after
 * them. Then the same on F, and again it knows it. `open` is the lid.
 */
export const ACT_3: SongText = {
  id: 'act3',
  tonic: 349.23,
  bar: 2.7,
  first: 'box',
  needs: ['musette', 'comb', 'pom', 'dum', 'tek', 'ka', 'zil'],
  swing: 0.02,
  call: 0.8,
  arrive: ['road', 'open'],
  trembles: 'mandolin',

  modes: {
    nikriz: { steps: [0, 2.04, 2.94, 5.9, 7.02, 9.06, 9.96], flat: { 4: 4.98 } },
    cargah: { steps: [0, 2.04, 3.88, 4.98, 7.02, 9.06, 10.9] },
    neveser: { steps: [0, 2.04, 2.94, 5.9, 7.02, 7.92, 10.9] },
  },
  chords: {
    i: '1 3 5', ii: '2 4 6', IV: "4b 6 1'", v: '5, 7, 2', VII: '7, 2 4b', vi: '6, 1 3',
    I: '1 3 5', S: "4 6 1'", V: '5, 7, 2',
  },

  sections: {
    A: {
      mode: 'nikriz', lead: 'box', pad: '01010101',
      box: `1_ 5(54) 3(34) 5__       | 5(56) 7_ 6(65) ~4__       | 6_ 5(54) 4(43) 3__       | 2_ 3(21) 7,(12) 1__
          | 1_ 5(54) 3(23) ~5__      | 1'_ 7(76) 5(56) 7__       | 6(67) 5(56) 4(45) ~6__   | 5(54) 3(32) 2(34) 1__`,
      comb: `1 5 1' 5 3 (34) 5_ 3'   | 5 3 7 5 6 (65) 4_ 2'      | 6 4 5 (54) 4 (43) 3_ 1'  | 2 4 3 (21) 2 (34) 1_ 5
          | 1 5 1' 5 3 (34) 5_ 2'    | 1' 5 7 (76) 5 (56) 7_ 2'  | 6 (67) 5 (56) 4 (45) 6_ 4' | 5 (54) 3 (32) 2 (34) 1_ (5,1)`,
      reed: `.. .. .. .(5'4')(3'2') | .. .. .. ~2'>__           | .. .. .. .(4'3')(2'1')   | .. .. .. ~5>__
          | .. .. .. .(56)(71')      | .. .. .. ~2'>__           | .. .. .. ~4'>__          | .. .. .. .(34)(56)`,
      mandolin: `.. .. .. 3'__       | .. .. .. 4'__             | .. .. .. 5'__            | .. .. .. 3'__
          | .. .. .. 2'__            | .. .. .. 7__              | .. .. .. 2'__            | .5* .5* .4* 3'__`,
      lute: `.x .x .x X_x            | .x .x .x X_(54)           | .x .x .x X_x             | .x .x .x X(23)2
          | .x .x .x X_x             | .x .x .x X_(76)           | .x .x .x X_x             | .x .x .x X(5,7,)1`,
      chords: 'i>i   i>ii   ii>i   ii>i   i>v   v>VII   v>ii   ii>i',
      tuba: `1,. 5,,. 1,. 1,__       | 1,. 5,,. 3,. 2,>__        | 2,. 6,,. 2,. 1,__        | 2,. 5,,. 7,,. 1,>__
          | 1,. 3,. 1,. 5,,__        | 5,,. 7,,. 2,. 7,,>__      | 5,,. 7,,. 5,,. 2,__      | 2,. 5,,. 7,,. 1,>__`,
      bass: `1. .. 5,. 1_5,          | 1. .. 3. 2_2              | 2. .. 4. 1_1             | 2. .. 5,. 1_.
          | 1. .. 3. 5,_5,           | 5,. .. 2. 7,_7,           | 5,. .. 7,. 2_2           | 2. .. 7,. 1_.`,
    },
    A2: {
      mode: 'nikriz', lead: 'mandolin',
      mandolin: `1'_ 5_ 3'_ ~5'__    | 4b'_ 2'_ 1'_ 4'__         | 6'_ 4'_ 2'_ 5'__         | 4b'_ 3'_ 2'_ 3'__
          | 1'_ 5_ 3'_ 6'__          | 5'_ 4b'_ 3'_ 2'__         | 3'(2'1') 7_ 5_ 6__       | 4_ 5_ 2'_ 1'__`,
      box: `.. .. .. .(54)(32)       | .. .. .. .(34)(54)        | .. .. .. .(67)(54)       | .. .. .. .(12)(34)
          | .. .. .. .(54b)(31)      | .. .. .. .(23)(4b5)       | .. .. .. .(65)(43)       | .. .. .. ~5>__`,
      reed: `.. .. .. ...            | .. .. .. ~2>__            | .. .. .. ...             | .. .. .. ~3>__
          | .. .. .. ...             | .. .. .. ~7,__            | .. .. .. ...             | .. .. .. .(56)(71')`,
      lute: `x. .x .x X_x            | x. .x .x X_x              | x. .x .x X_x             | x. .x .x X(23)2
          | x. .x .x X_x             | x. .x .x X_x              | x. .x .x X_x             | x. .x .x X(5,7,)1`,
      chords: 'i>i   VII>ii   ii>v   v>i   i>IV   IV>VII   v>ii   ii>i',
      tuba: `1,. .. 5,,. 1,__        | 7,,. .. 7,,. 2,__         | 2,. .. 4,. 5,,>__        | 5,,. .. 7,,. 1,>__
          | 1,. .. 1,. 4b,__         | 4b,. .. 4b,. 7,,__        | 5,,. .. 7,,. 2,__        | 2,. .. 5,,. 1,>__`,
      bass: `1. .. 5,. 1_5,          | 7,. .. 4b. 2_.            | 2. .. 6,. 5,_5,          | 5,. .. 7,. 1_.
          | 1. .. 3. 4b_4b           | 4b. .. 6,. 7,_7,          | 5,. .. 7,. 2_.           | 2. .. 5,. 1_.`,
    },
    M: {
      mode: 'cargah', lead: 'box',
      box: `3_ 5(54) 3(45) 5__       | 1'(71') 6_ 5(43) 2__      | 2_ 4(43) 2(34) 5__       | 7(67) 5_ 4(32) 3__
          | 3_ 5(56) 1'(71') ~6__    | 4'(3'2') 1'_ 6(71') 5__   | 3'(2'1') 7_ 6(54) ~2__   | 5,(7,2) 4(32) 3(27,) 1__`,
      reed: `.. .. .. ...            | .. .. .. .(71')(2'3')     | .. .. .. ~2'>__          | .. .. .. .(5'4')(3'2')
          | .. .. .. ~4'__           | .. .. .. .(3'2')(1'7)     | .. .. .. ~4'>__          | .. .. .. ~1'>__`,
      mandolin: `.. .. .. 3'__       | .. .. .. 7__              | .. .. .. 2'__            | .. .. .. 1'__
          | .. .. .. 1'__            | .. .. .. 3'__             | .. .. .. 4'__            | .. .. .. 3'__`,
      lute: `.x .x .x X_x            | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X(35)5
          | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X(5,7,)1`,
      chords: 'I>I   I>V   V>V   V>I   I>S   S>I   vi>ii   V>I',
      tuba: `1,. 5,,. 5,,. 1,__      | 1,. 5,,. 3,. 5,,__        | 5,,. 7,,. 2,. 5,,>__     | 5,,. 7,,. 5,,. 1,__
          | 1,. 3,. 1,. 4,__         | 4,. 1,. 6,,. 1,>__        | 6,,. 1,. 6,,. 2,__       | 5,,. 5,,. 7,,. 1,>__`,
      bass: `1. .. 5,. 1_5,          | 1. .. 3. 5,_.             | 5,. .. 2. 5,_5,          | 5,. .. 7,. 1_.
          | 1. .. 3. 4_4             | 4. .. 3. 1_.              | 6,. .. 1. 2_2            | 5,. .. 7,. 1_.`,
    },
    K: {
      mode: 'neveser', lead: 'reed', pad: '01010101',
      reed: `1_ (23)(21) 7,_ ~1__    | 3_ (45)(43) 4_ ~6>__      | 6_ (54)(32) 3_ ~4__      | 4_ (56)(54) 3(24) ~5>__
          | 7_ (1'7)(65) 4(56) ~5__  | 1'_ (2'1')(76) 5(67) ~1'>__ | 6(71') 7(65) 4(34) ~2>__ | 7,(12) 3(21) 2(17,) 1__`,
      box: `.. .. .. .(15).          | .. .. .. .(1'6)(31)       | .. .. .. .(43)(21)       | .. .. .. .(5,7,)(24)
          | .. .. .. .(31).          | .. .. .. .(6'5')(4'3')    | .. .. .. .(54)(32)       | .. .. .. 5,__`,
      mandolin: `.5* .5* .5* ...     | .5* .5* .5* 3'__          | .6* .6* .6* ...          | .6* .6* .4* 2'__
          | .7* .7* .7* ...          | .5* .5* .5* 3'__          | .6* .6* .6* ...          | .7* .7* .7* 3'__`,
      lute: `x. x. .x X_x            | x. x. .x X_x              | x. x. .x X_x             | x. x. .x X(21)7,
          | x. x. .x X_x             | x. x. .x X_x              | x. x. .x X_x             | x. x. .x X(5,1)1`,
      chords: 'i>i   i>vi   vi>ii   ii>v   v>i   i>vi   vi>v   v>i',
      tuba: `1,_ .. 1,. 1,__         | 1,_ .. 3,. 6,,__          | 6,,_ .. 1,. 2,__         | 2,_ .. 2,. 5,,>__
          | 5,,_ .. 7,,. 1,__        | 1,_ .. 1,. 6,,__          | 6,,_ .. 6,,. 5,,__       | 5,,_ .. 7,,. 1,>__`,
      bass: `1. .. 1. 1_1            | 1. .. 3. 6,_.             | 6,. .. 1. 2_2            | 2. .. 4. 5,_.
          | 5,. .. 7,. 1_1           | 1. .. 5,. 6,_.            | 6,. .. 3. 5,_5,          | 5,. .. 7,. 1_.`,
    },
    W: {
      mode: 'nikriz', lead: 'tuba', groove: 'tiptoe', pad: '00000000',
      tuba: `1,*. 1,*. 3,(2,1,) 5,,>__ | 5,,*. 7,,*. 2,(1,7,,) 1,__ | 1,*. 3,*. 5,(4b,3,) 4b,__ | 4b,*. 3,*. 2,(1,7,,) 5,,>__
          | 1,*. (2,3,)4, 5,(4,3,) 2,__ | 7,,*. (1,2,)3, 4b,(3,2,) 1,>__ | 4b,*4b,* 3,*3,* 2,*1,* 2,__ | 5,,*. 7,,*. (2,1,)(7,,6,,) 1,>__`,
      box: `.. .. .. .(5'4')(3'2')   | .. .. .. ..(1'1')         | .. .. .. .(4b'3')(2'1')  | .. .. .. ..(55)
          | .. .. .. .(5'4')(3'2')   | .. .. .. ..(33)           | .. .. .. .(4'3')(2'1')   | .. .. .. .(5'5')1'*`,
      mandolin: `.3'* .3'* .5* ..5'* | .2'* .2'* .5* ..3'*       | .3'* .3'* .5* ..1'*      | .1'* .1'* .6* ..2'*
          | .3'* .3'* .5* ..5'*      | .4b'* .4b'* .2'* ..3'*    | .1'* .1'* .6* ..4'*      | .2'* .2'* .5* 3'__`,
      reed: `.. .. .. ...            | .. .. .. ...              | .. .. .. ~4b'>__         | .. .. .. ...
          | .. .. .. ...             | .. .. .. ...              | .. .. .. ~6>__           | .. .. .. ~1'>__`,
      lute: `.x .x .x X..            | .x .x .x X..              | .x .x .x X..             | .x .x .x X(5,7,)1
          | .x .x .x X..             | .x .x .x X..              | .x .x .x X..             | .x .x .x X(5,7,)1`,
      chords: 'i>v   v>i   i>IV   IV>v   i>v   VII>i   IV>ii   v>i',
      bass: `1*. .. .. 5,_.          | 5,*. .. .. 1_.            | 1*. .. .. 4b_.           | 4b*. .. .. 5,_.
          | 1*. .. .. 5,_.           | 7,*. .. .. 1_.            | 4b*. .. .. 2_.           | 5,*. .. .. 1_.`,
    },
    S: {
      mode: 'cargah', lead: 'mandolin',
      mandolin: `5_ 1'(2'1') 5_ ~1'__ | 3'_ 2'(1'7) 6_ ~1'__     | 4'_ 3'(2'1') 2'_ 3'__    | 5'_ 3'_ 1'_ 2'__
          | 2'(3'2') 7_ 5_ ~3'__     | 4'(5'4') 3'_ 1'_ 5'__     | 6'(5'4') 4'(3'2') 2'(1'7) ~2'__ | 5_ 7_ 2'_ 1'__`,
      box: `3_ 5_ 3_ ~3__            | 1'_ 7_ 6_ ~6__            | 6_ 1'_ 6_ 5__            | 3_ 1'_ 5_ 7__
          | 7_ 5_ 2_ ~1'__           | 6_ 1'_ 6_ 1'__            | 4_ 6_ 4_ ~5__            | 2_ 4_ 7_ 3__`,
      reed: `.. .. .. ...            | .. .. .. .(4'3')(2'1')    | .. .. .. ~5__            | .. .. .. .(2'3')(4'2')
          | .. .. .. ...             | .. .. .. ~3>__            | .. .. .. .(76)(54)       | .. .. .. ~1'>__`,
      lute: `.x .x .x X_x            | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X(57)5
          | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X(5,7,)1`,
      chords: 'I>vi   vi>S   S>I   I>V   V>vi   S>I   ii>V   V>I',
      tuba: `1,. 5,,. 3,. 6,,__      | 6,,. 1,. 6,,. 4,>__       | 4,. 1,. 4,. 1,__         | 1,. 3,. 1,. 5,,>__
          | 5,,. 7,,. 5,,. 6,,__     | 4,. 1,. 6,,. 1,>__        | 2,. 4,. 2,. 5,,__        | 5,,. 5,,. 7,,. 1,>__`,
      bass: `1. .. 3. 6,_6,          | 6,. .. 1. 4_.             | 4. .. 6,. 1_1            | 1. .. 3. 5,_.
          | 5,. .. 7,. 6,_6,         | 4. .. 6,. 1_.             | 2. .. 4. 5,_5,           | 5,. .. 7,. 1_.`,
    },
    A3: {
      mode: 'nikriz', lead: 'box',
      box: `1'(71') 5(67) 1'(2'1') ~3'>__ | 3'(2'1') 2'(1'7) 1'(76) ~2'>__ | 4(56) 6(71') 2'(1'7) ~5__ | 7(1'2') 3'(2'1') 7(65) 5__
          | 1'(2'3') 4b'(3'2') 3'(2'1') ~4b'__ | 6(71') 4b'(3'2') 1'(71') ~7>__ | (5'4')(3'2') (3'2')(1'7) (65)(67) ~6__ | 4(54) 3(21) 2(17,) 1__`,
      reed: `.. .. .. .(54)(32)      | 1_ 1_ 3_ ~2>__            | .. .. .. .(71')(2'4')    | 5_ 5_ 7_ ~3'>__
          | .. .. .. ~6>__           | 1'_ 1'_ 6_ ~2'>__         | .. .. .. .(4'3')(2'1')   | (45)(67) (1'7)(65) 4_ ~1'__`,
      mandolin: `5'_ .. .. 1'__      | .. .. .. 4'__             | 6_ .. .. 2'__            | .. .. .. 3'__
          | 5'_ .. .. 1'__           | .. .. .. 4b'__            | 5_ 7_ 2'_ 4'__           | 6'_ 4'_ 2'_ 3'__`,
      lute: `x. .x .x X_x            | x. .x .x X_(54)           | x. .x .x X_x             | x. .x .x X(23)2
          | x. .x .x X_x             | x. .x .x X_(76)           | x. .x .x X_x             | x. .x .x X(5,7,)1`,
      chords: 'i>i   i>ii   ii>v   v>i   i>IV   IV>VII   v>ii   ii>i',
      tuba: `1,. 5,,. 1,. 1,>__      | 1,. 5,,. 3,. 2,__         | 2,. 6,,. 2,. 5,,>__      | 5,,. 7,,. 5,,. 1,__
          | 1,. 3,. 1,. 4b,>__       | 4b,. 1,. 6,,. 7,,__       | 5,,. 7,,. 5,,. 2,>__     | 2,. 2,. 5,,. 1,>__`,
      bass: `1. .1 5,. 1_5,          | 1. .1 3. 2_2              | 2. .2 6,. 5,_5,          | 5,. .5, 7,. 1_1
          | 1. .1 3. 4b_4b           | 4b. .4b 6,. 7,_7,         | 5,. .5, 7,. 2_2          | 2. .2 5,. 1_.`,
    },

    /** The dough of Act II where it was, then a step to the side. And both times something in the belly knows it already. */
    road: {
      mode: 'nikriz', lead: 'box', groove: 'road', pad: '1010',
      box: `56 57 51' ~2'>__         | .. .. .. ...              | 12 13 14b ~5>__          | .. .. .. ...`,
      comb: `.. .. .. ...            | 56 57 51' 2'__            | .. .. .. ...             | 12 13 14b 5__`,
      reed: `.. .. .. .(4b'3')(2'1') | .. .. .. ...              | .. .. .. ~3'>__          | .. .. .. ...`,
      mandolin: `.. .. .. 5__        | .. .. .. ...              | .. .. .. 3'__            | .. .. .. ...`,
      lute: `.x .x .x X_x            | .. .. .. ...              | .x .x .x X_x             | .. .. .. ...`,
      chords: 'v>v   v>v   i>i   i>i',
      tuba: `5,,. 2,. 5,,. 5,,__     | .. .. .. ...              | 1,. 5,,. 1,. 1,>__       | .. .. .. ...`,
      bass: `5,. .. 2. 5,_5,         | .. .. .. 5,__             | 1. .. 5,. 1_5,           | .. .. .. 1__`,
    },
    /** The lid: a run up two octaves in every band, and out jumps the tune. */
    open: {
      mode: 'nikriz', lead: 'box', groove: 'open',
      box: `(5,6,)(7,1) (23)(45) (67)(1'2') 3'%__ | 5'^_ 4'^_ 2'^_ 1'^__`,
      comb: `15 1'5 35 1'__          | 5'3' 1'5 2'7 1'__`,
      reed: `(5,6,)(7,1) (23)(45) (67)(1'2') ~5'__ | 3'^_ 2'^_ 7^_ ~3'__`,
      mandolin: `.. .. .. 5'__       | 5'_ 4b'_ 2'_ 3'__`,
      lute: `X. X. X. X__            | X. X. X. X__`,
      chords: 'v>i   v>i',
      tuba: `5,,_ __ __ 1,__         | 5,,. 5,,. 7,,. 1,>__`,
      bass: `5,. .. .. 1__           | 5,. 5,. 7,. 1__`,
    },

    /** Nobody there but the music box, and an accordion that hums along with it. */
    title: {
      mode: 'nikriz', lead: 'box',
      box: `5,_ 1_ 2_ ~3__           | 4(32) 3_ 1_ 2__           | 2_ 4b_ 3_ ~5__           | 5(43) 3_ 5_ 4__
          | 5_ 1'_ 7_ ~6__           | 1'(76) 6_ 4b_ 5__         | 4(54) 2_ 4_ 5__          | 7,_ 2_ 5,_ 1__`,
      mandolin: `.. .. .. ...        | .. .. .. 5__              | .. .. .. ...             | .. .. .. 2'__
          | .. .. .. 1'__            | .. .. .. ...              | .. .. .. ...             | .. .. .. 3'__`,
      lute: `.. .. .. x..            | .. .. .. x..              | .. .. .. x..             | .. .. .. x..
          | .. .. .. x..             | .. .. .. x..              | .. .. .. x..             | .. .. .. x..`,
      reed: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. .. ...
          | .. .. .. ...             | .. .. .. ...              | .. .. .. ...             | .. .. .. ...`,
      chords: 'v>i   i>v   VII>i   i>ii   i>IV   IV>i   ii>v   v>i',
      bass: `.. .. .. 1__            | .. .. .. 5,__             | .. .. .. 1__             | .. .. .. 2__
          | .. .. .. 4b__            | .. .. .. 1__              | .. .. .. 5,__            | .. .. .. 1__`,
    },
    /** On the road, and in the belly somebody sings along. */
    ride: {
      mode: 'cargah', lead: 'box',
      box: `1_ 5(54) 3(34) 5__       | 1'(71') 6(71') 5(43) 5__  | 2_ 5(54) 2(34) 5__       | 7(67) 5(65) 4(32) 2__
          | 1_ 5(54) 3(45) ~6__      | 1'(71') 6(54) 4(56) 5__   | 3'(2'1') 2'(1'7) 6(54) ~5__ | 4(32) 2(17,) 5,(7,2) 1__`,
      reed: `.. .. .. .(5'4')(3'2')  | .. .. .. ~3'>__           | .. .. .. .(2'1')(76)     | .. .. .. ~2'>__
          | .. .. .. ~4'>__          | .. .. .. .(3'2')(1'7)     | .. .. .. ~2'>__          | .. .. .. .(34)(56)`,
      mandolin: `.3* .3* .3* 3'__    | .3* .3* .3* 1'__          | .4* .4* .4* 2'__         | .4* .4* .4* 7__
          | .3* .3* .3* 1'__         | .4* .4* .4* 3'__          | .3* .3* .3* 2'__         | .4* .4* .4* 1'__`,
      lute: `.x .x .x X_x            | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X_x
          | .x .x .x X_x             | .x .x .x X_x              | .x .x .x X_x             | .x .x .x X(5,7,)1`,
      chords: 'I>I   I>I   V>V   V>V   I>S   S>I   I>V   V>I',
      tuba: `1,. 5,,. 1,. 1,__       | 1,. 5,,. 1,. 1,__         | 5,,. 7,,. 2,. 5,,__      | 5,,. 7,,. 2,. 5,,>__
          | 1,. 5,,. 1,. 4,__        | 4,. 1,. 6,,. 1,__         | 1,. 3,. 1,. 5,,__        | 5,,. 5,,. 7,,. 1,>__`,
      bass: `1. .. 5,. 1_5,          | 1. .. 5,. 1_.             | 5,. .. 2. 5,_5,          | 5,. .. 2. 5,_.
          | 1. .. 3. 4_4             | 4. .. 3. 1_.              | 1. .. 3. 5,_.            | 5,. .. 7,. 1_.`,
    },
    /** In the garage: the mandolin picks out what the box in there is playing. */
    shop: {
      mode: 'nikriz', lead: 'mandolin', pad: '00000000',
      mandolin: `1'*. 5*. 3'*. 2'_1'* | 7*. 5*. 2'*. 3'__        | 3'*. 1'*. 5*. 4b'_3'*    | 4b'(3'2') 1'*. 6*. 2'__
          | 5'*. 3'*. 1'*. 5__       | 6*. 7*. 1'*. 2'_1'*       | (3'2')1' 7*. 5*. 6__     | 4*. 5*. 2'*. 1'__`,
      lute: `.. .. .. x..            | .. .. .. x..              | .. .. .. x..             | .. .. .. x..
          | .. .. .. x..             | .. .. .. x..              | .. .. .. x..             | .. .. .. x..`,
      reed: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. .. ...
          | .. .. .. ...             | .. .. .. ...              | .. .. .. ...             | .. .. .. ...`,
      chords: 'i>v   v>i   i>IV   IV>ii   i>i   ii>v   v>ii   ii>i',
      tuba: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. .. ...
          | .. .. .. ...             | .. .. .. ...              | .. .. .. ...             | .. .. .. 1,>__`,
      bass: `.. .. .. 5,__           | .. .. .. 1__              | .. .. .. 4b__            | .. .. .. 2__
          | .. .. .. 1__             | .. .. .. 5,__             | .. .. .. 2__             | .. .. .. 1__`,
    },
    /** After the big bang: the drum counts, the accordion finds the handle. */
    again: {
      mode: 'nikriz', lead: 'box', groove: 'again',
      box: `.. .. .. ...             | 5,_ .. 2_ ~1>__           | 1_ 5(54) 3(34) 5__       | 4(54) 3(21) 2(17,) 1__`,
      comb: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. .. ...`,
      lute: `.. .. .. ...            | .. .. .. ...              | .x .x .x X_x             | .x .x .x X(5,7,)1`,
      reed: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. (34)(56) ~1'>__`,
      mandolin: `.. .. .. ...        | .. .. .. ...              | .. .. .. 3'__            | .5* .5* .5* 3'__`,
      chords: 'i>i   v>i   i>i   v>i',
      tuba: `.. .. .. ...            | .. .. .. ...              | .. .. .. ...             | .. .. .. 1,>__`,
      bass: `.. .. .. ...            | .. .. .. ...              | 1. .. 5,. 1_5,           | 5,. .. 7,. 1_.`,
    },
  },

  grooves: {
    // The three short beats tick; the second half of each is nearer to the next, like a ratchet. And then the spring lets go: "dum".
    alone: { drum: 'k. .k k. D..   | k. .k tk D..   | k. .k k. D.k   | k. tk (tk)k D(.k)t', jingle: 'I. .. .. S..' },
    light: { drum: 't. kT kT D.T   | tk .T kT D.T   | t. kT kT D(.k)T | tk kT (tk)T D(.k)(TT)', jingle: 'I. .i .i i.i' },
    full: {
      drum: 'T(.k) kT k(TT) D(.k)T | T(kk) kT T(kk) D(kk)T | T(.k) kT k(TT) D(.k)T | T(kk) (Tk)T (Tk)(TT) D(kk)(TT)',
      jingle: 'I(.z) i(.z) i(.z) S.j',
    },
    packed: {
      drum: 'T(kk) T(kk) T(TT) D(kk)(TT) | T(kk) P(kk) T(kk) D(kk)(Tk) | T(kk) (Tk)(kk) T(TT) D(kk)(TT) | (Tk)(kk) (Tk)(Tk) (TkT)(TT) D(TT)(TkT)',
      jingle: 'I(jz) i(jz) i(jz) S(.z)(jz)', hands: '.. c. c. C..',
    },
    tiptoe: { drum: 't. k. k. D..  | t. k. k. D.k  | t. k. k. D..  | t. k. tk D.T', jingle: 'I. .. .. ...' },
    nervous: { drum: 't(kk) (Tk)(kk) (Tk)(Tk) D(.k)(kk) | (tk)(kk) (Tk)(kk) (Tk)(TT) D(.k)T', jingle: 'I(jz) (jz)(jz) (jz)(jj) S..' },
    frantic: { drum: 't(kkk) (Tkk)(kkk) (Tkk)(TTT) D.. | (tkk)(kkk) (Tkk)(Tkk) (TkT)(TTT) D..', jingle: 'I(jzz) (jzz)(jzz) (jjz)(jjj) S..', hands: 'c. c. c. C..' },
    road: { drum: 'k. t. tk D.T  | .. .. .. D..  | t(.k) T(kk) T(.k) D(kk)T | .. .. .. D..', jingle: 'I. .. .. S..  | i. .. .. ... | I. i. i. S.. | i. .. .. ...' },
    open: { drum: '(tt)(tt) (TT)(TT) (TTT)(TTT) D(kk)(TT) | T(kk) T(kk) T(TT) D(TT)(TkT)', jingle: 'I(zz) (zz)(zz) (jj)(jj) S(.z)j | I. I. I. S..' },
    title: { drum: '.. .. .. d..', jingle: 'i. .. .. ...' },
    shop: { drum: 'k. k. k. d.. | k. kk k. d..', jingle: 'i. .. .. ...' },
    ride: { drum: 't. kT kT D.(kk) | t. kT (tk)T D.T', jingle: 'I(.z) iz iz S.z' },
    again: { drum: 'T. T. T. D..  | t. t. t. D.. | t. t. tk D.. | t. tk tk D(.k)(TT)', jingle: 'I. .. .. ...' },

    // In the belly. D felt ball, T and K two fingers and one, I the cat's bell, J a cog.
    toy: { drum: 'k. .. .. D..', jingle: 'I. .. .. ...' },
    toys: { drum: 'k. kk kk D.k  | k. kk kk Dkk', jingle: 'I. .. .. j..' },
    toyfull: { drum: 't. kt kt D.t  | tk kt kt Dkt', jingle: 'I. jj jj j.j' },
    toypacked: { drum: 'tk tk tt D(kk)t | tk (tk)k t(tt) Dtt', jingle: 'I(jj) jj jj j.j' },
    toynervous: { drum: 't(kk) t(kk) t(kk) D.. | t(kk) (tk)(kk) (tk)(tt) D.t', jingle: 'I(jj) (jj)(jj) (jj)(jj) j..' },
  },

  toys: {
    grooves: [[0, 'toy'], [0.25, 'toys'], [0.5, 'toyfull'], [0.8, 'toypacked']],
    strain: [[0.6, 'toynervous']],
    from: 0.6,
  },

  scenes: {
    title: { form: ['title'], joins: { comb: 0, box: 0, bass: 0, drum: 0, jingle: 0, mandolin: 0, lute: 0 }, grooves: [[0, 'title']], gain: -1 },
    board: {
      form: ['A', 'A2', 'M', 'K', 'W', 'S', 'A3'],
      joins: {
        box: 0, drum: 0, jingle: 0, bass: 0.1, lute: 0.2, mandolin: 0.32, tuba: 0.45, reed: 0.57, pad: 0.68, voices: 0.78, hands: 0.88,
        comb: 0, felt: 0, uke: 0.35, speck: 0,
      },
      grooves: [[0, 'alone'], [0.2, 'light'], [0.5, 'full'], [0.82, 'packed']],
    },
    ride: { form: ['ride'], joins: { box: 0, drum: 0, jingle: 0, bass: 0, lute: 0, mandolin: 0, tuba: 0, reed: 0, pad: 0, comb: 0, felt: 0, uke: 0, speck: 0 }, grooves: [[0, 'ride']], gain: -1 },
    shop: { form: ['shop'], joins: { mandolin: 0, bass: 0, drum: 0, jingle: 0, tuba: 0, lute: 0, comb: 0 }, grooves: [[0, 'shop']], gain: -3 },
  },

  strain: {
    grooves: [[0.55, 'nervous'], [0.78, 'frantic']],
    from: 0.7,
    reed: "3'%_ 4'%_ 5'%_ 2'>__ | 6'%_ 5'%_ 4'%_ 2'>__ | 3'%_ 4'%_ 5'%_ 6'>__ | 5'%_ 4'%_ 2'%_ 1'>__",
  },
  scream: "2'",
  restart: 'again',
  cadence: {
    lute: '(54)(32) 1^__ ....', reed: "(1'7)(65) ~1'>__ ....", bass: '5,. 1^__ ....', drum: '(TT)(TT) D.. ....', jingle: '(jj)(jj) S.. ....', chords: 'v>i',
    box: "(54)(32) 1'^__ ....", mandolin: "(5'4')(3'2') 1'^__ ....", tuba: '5,,. 1,. 1,>_ ...',
    // And the toys have the very last one, because nobody told them.
    comb: "(5'4')(3'2') 1'_. 5. 1'.", felt: '(tt)(tt) D.. ....',
  },
  tone: { lute: { gain: -2.5 }, reed: { gain: -2 }, pad: { gain: -1.5 }, jingle: { gain: 2 }, box: { gain: -1.5, dull: 4200 }, drum: { gain: 1.2 } },
};
