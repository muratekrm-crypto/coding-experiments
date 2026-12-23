/**
 * The five first ideas for the theme, four bars each, all played by the same three people. The
 * first one won; why is told in `README.md`. They stay so that the next tune can be held against
 * them.
 */
const HEAD = (title: string, makam: string): string => `
title:  ${title}
makam:  ${makam}
meter:  2+2+2+3
tempo:  250
fancy:  0.15
form:   count tune
[count] loud=mp
drum  | D . t . . . T . k
[tune] loud=f
bass  | d,,2 d,,2 z2 d,,3 | c,,2 c,,2 z2 c,,3 | g,,,2 z2 g,,,2 a,,3 | a,,2 a,,2 z2 a,,3
drum  | @mf; D . t . . . T . k | D . t . . . T . k | D . t k D . T . k | D . t . . . T . .
`;

export const SKETCHES: readonly { name: string; score: string }[] = [
  { name: 'Dead cylinder', score: `${HEAD('Dead cylinder', 'karcigar')}saz | d2 d2 z2 f2 e | d2 d2 z2 e2 c | b2 c2 d e d c b | a2 a2 z2 a3` },
  { name: 'Stairs', score: `${HEAD('Stairs', 'karcigar')}saz | a d d2 z2 e d c | g, c c2 z2 d c b | a b c d e d c b a | b a a2 z2 a3` },
  { name: 'The wink', score: `${HEAD('The wink', 'karcigar')}saz | f2 e d c2 z2 c | f2 e d b2 z2 b | c d e f g2 f e d | c b a4 z3` },
  { name: 'Tea spoon', score: `${HEAD('Tea spoon', 'neva')}saz | g, b d2 d2 e d b | c a c2 c2 d c a | b2 a2 g,2 b a g, | a2 g,2 z2 g,3` },
  { name: 'Seven leagues', score: `${HEAD('Seven leagues', 'karcigar')}saz | a2 a'2 g f e d c | d2 e d c2 b c b | a2 a'2 g f e d c | b2 b c a2 a3` },
];
