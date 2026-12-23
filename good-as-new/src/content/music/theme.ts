/**
 * The theme. An engine with one dead cylinder goes *pat pat, nothing, pat*, and a bar of nine has
 * four beats as well: two, two, two and a long one. So the third beat of the tune is missing.
 * Everybody in the street tries to fill the gap with what he has in his hand. In the second part a
 * window opens. Then the engine dies, is cranked, and catches, and now the gap is a note: *mi*,
 * the one that opened the window. The clarinet plays the second part on top of the first.
 */
export const THEME = `
title:  Good as New
makam:  karcigar
meter:  2+2+2+3
tempo:  250
limp:   1.45
fancy:  0.3
mix:    saz=1.35 reed=1.2 bass=1.35 drum=1.35 metal=2.1
form:   intro A A2 B stall crank A3 end

[intro] loud=mf
metal | I . I . . . O . . | I . I . . . O . . | i . i . Y . o . . | i . i . Y . . . .
drum  | . . . . . . . . . | D . t . . . T . k | D . t . . . T . k | D . t . . . T t k
bass  | z9                | z9                | d,,2 d,,2 z2 d,,3 | d,,2 d,,2 z2 a,, b,, c,,
saz   | z9                | z9                | z6 d3+            | z6 @< a =b c

[A] loud=mf
saz   | @f d2! d2 z2 ~f2 e | d2 d2 z2 ~e2 c    | b2 c2 d =e d =c b       | a2+ a2 z2 a3+
saz   | d2! d2 z2 ~f2 e    | d2 d2 z2 ~a'2! g  | f =e d c b c d =c b     | a2+ a2 z2 a3+
bass  | d,,2 d,,2 z2 d,,3  | c,,2 c,,2 z2 c,,3 | g,,,2 z2 g,,,2 g,,,2 b,,| a,,2 a,,2 z2 a,,3
bass  | d,,2 d,,2 z2 d,,3  | d,,2 d,,2 z2 c,,3 | g,,,2 z2 g,,,2 g,,,2 b,,| a,,2 a,,2 z2 a,,3
drum  | D . t . . . T . k  | D . t . . . T . k | D . t k D . T . k       | D . t . . . T . .
drum  | D . t . . . T . k  | D . t . . . T . k | D . t k D . T k t       | D . t . . . T (tk) t
metal | . . . . I . . . .  | . . . . I . . . . | . . . . . . . . .       | . . . . O . . . .
metal | . . . . I . . . .  | . . . . I . . . . | . . . . . . . . .       | . . . . Y . . . .

[A2] loud=mf
saz   | @f d! d d2 z2 ~f2 e | d d d2 z2 ~e2 c  | b c d c d =e d =c b     | a+ a a2+ z2 a+ a a
saz   | d! d d2 z2 ~f2 e   | d d d2 z2 ~a'2! g  | f =e d c b c d =c b     | a+ a a2+ z2 a3+
reed  | z6 ~f2 e           | z6 ~e2 c           | @< b2 c2 *d2 d c b      | @f a4 z2 a3
reed  | @mf z4 a' g ~f2 e  | d4 z2 ~a'2 g       | f2 d2 b2 d2 b           | @mp a9
bass  | d,,2 d,,2 z2 d,,3  | c,,2 c,,2 z2 c,,3  | g,,,2 d,,2 g,,,2 g,,,2 b,, | a,,2 a,,2 z2 a,,3
bass  | d,,2 a,,2 z2 d,,3  | d,,2 a,,2 z2 c,,3  | g,,,2 d,,2 g,,,2 g,,,2 b,, | a,,2 a,,2 z2 a,,3
drum  | D . t k . . T . k  | D . t k . . T k t  | D . t k D . T . k       | D . t k . . T k .
drum  | D . t k . . T . k  | D . t k . . T k t  | D . t k D k T k t       | D . t . S . . . .
metal | . . . . (Ss) . . . . | . . . . G . . . . | s . s . s . s . s      | . . . . Y . . . .
metal | . . . . N . . . .  | . . . . (OI) . . . . | s . s . s . s . s      | . . . . . . . . .

[B] makam=neva loud=mf pace=0.985
reed  | ~a'4 g2 f3         | g4 f2 e3           | @< f2 g2 a'2 b'3        | @f a'6 z3
reed  | ~c'4 b'2 a'3      | a'4 g2 f3          | @mf g2 f2 e2 e&3        | @mp d6 z3
saz   | @p d, d a d d, d a d a | g, c e c g, c e c e | d, d a d d, d a d a | d, d a d d, d @mf e f g
saz   | @p a c e c a c e c e | d, d a d d, d a d a | g, c e c g, c e& c g, | d, d a d d,2 z3
bass  | @mp d,,4 a,,2 d,,3 | c,,4 g,,,2 c,,3    | d,,4 a,,2 d,,3         | d,,6 c,,2 b,,
bass  | a,,4 a,,2 c,,3     | d,,4 a,,2 d,,3     | c,,4 g,,,2 c,,3         | d,,6 z3
drum  | @p; D . t . D . T . k | D . t . D . T k t | D . t . D . T . k     | D . t . D . (tk) t k
drum  | D . t . D . T . k  | D . t . D . T k t  | d . t . d . t . .       | d . . . . . . . .
metal | . . s . . . s . .  | . . s . . . s . .  | . . s . . . s . s       | . . s . . . g . g
metal | . . s . . . s . .  | . . s . . . s . .  | . . . . . . g . .       | . . . . . . . . .

[stall] loud=p pace=0.93..0.84
saz   | d2 d2 z2 ~f2 e     | d2. d. z6
drum  | . . . . . . . . .  | . . . . . . . . .
metal | . . . . i . . . .  | . . . . . . . g .

[crank] loud=mp pace=0.82..1.12
saz   | a+ @< a a a+ a a a+ a a | @f a+ b c d en f g a' b'
bass  | a,,3 a,,3 a,,3     | a,,3 a,,3 g,,, a,, c,,
drum  | @p; D . . D . . D . . | @f; D . . D . k (tk) (tk) (tktk)
metal | . . . . . . . . .  | . . . i . . i i (iii)

[A3] loud=f pace=1.03
saz   | d2!+ d2 en2 ~f2 e  | d2+ d2 f2 ~e2 c    | b2 c2 d =e d =c b       | a2+ a2 b2 a3+
saz   | d2!+ d2 en2 ~f3    | f2+ f2 g2 ~a'3     | a' =g f e d c d =c b    | a2+ a2 g,2 a3+
reed  | @mf ~a'4 g2 f3     | g4 f2 e3           | f2 g2 a'2 b'3           | a'6 z3
reed  | ~c'4 b'2 a'3      | a'4 g2 f3          | a'2 f2 d2 d2 b          | a6 z3
bass  | d,,2 a,,2 c,,2 d,,3 | c,,2 g,,,2 d,,2 c,,3 | g,,,2 a,,2 b,,2 g,,,3 | a,,2 a,,2 g,,,2 a,,3
bass  | d,,2 a,,2 c,,2 d,,3 | d,,2 d,,2 c,,2 d,,3 | g,,,2 a,,2 b,,2 g,,,3 | a,,2 a,,2 g,,,2 a,,3
drum  | D . T k D . T k t  | D . T k D . T k t  | D . T k D k T k t       | D . T k D . T (tk) (tk)
drum  | D . T k D . T k t  | D . T k D . T k t  | D . T k D k T k t       | D . T . S . r r r
metal | I . i . Y . O . i  | I . i . Y . O . i  | s . s . s . s . s       | I . i . Y . O . .
metal | I . i . Y . O . i  | I . i . Y . O . i  | s . s . s . s . s       | I . i . Y . O . .

[end] loud=f pace=0.99..0.74
saz   | f =e d c b c d =c b | a2+ a2. z5        | z6 a3!+
reed  | f2 d2 b2 d2 b      | a2 a2. z5          | z9
bass  | g,,,2 a,,2 b,,2 g,,,3 | a,,2 a,,2. z5    | z6 a,,3
drum  | D . T k D . T . k  | D . T . . . . . .  | . . . . . . D . .
metal | s . s . s . s . .  | . . . . . . . . .  | . . . . I . . . .
`;
