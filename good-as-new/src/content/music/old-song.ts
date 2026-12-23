/**
 * An old song the way small orchestras in Ankara and Istanbul played them around 1966: slow
 * triplets, an electric organ, a wedding clarinet that has heard Italian records, and a bağlama
 * that is allowed to be a mandolin. Nobody ever tuned them together.
 */
export const OLD_SONG = `
title:  Last Dolmush
makam:  nihavent
meter:  3+3+3+3
tempo:  214
la:     218
fancy:  0.35
tune:   reed=-9 organ=8 saz=6 bass=-3
mix:    reed=0.95 saz=0.8 organ=0.8 drum=1.7 metal=2.6
form:   intro V V2 bridge V3 end

[intro] loud=mp pace=0.95
saz   | e9: f2: e          | c9: d2: c          | @< a6: d3: f3:          | @mf e6: z6
organ | @p [a c e]12       | [a c f]12          | [a d f]12               | [g#, b d]12
bass  | @mp a,,6 e,,3 a,,3 | f,,6 c,,3 f,,3     | d,,6 a,,3 d,,3          | e,,6 e,,3 g#,,,3
drum  | . . . . . . . . . . . . | . . . . . . . . . . . . | d . . . . . d . . . . . | d . . t . . d . . r . .

[V] loud=mf
reed  | e5 f e3 c3         | d6 z3 d2 e         | d5 e d3 b3              | c6 z3 a2 b
reed  | c3 ~a'4 g f e3     | d6 z3 d2 e         | f3 e2 d b3 ~g#,3        | a9 z3
organ | @p 12{[a c e].}    | 12{[a d f].}       | 12{[g#, b d].}          | 12{[a c e].}
organ | 12{[a c f].}       | 12{[a d f].}       | 12{[g#, b d].}          | 9{[a c e].} [a c e]3
bass  | @mf a,,5 a,, e,,3 a,,3 | d,,5 d,, a,,3 d,,3 | e,,5 e,, b,,3 e,,3   | a,,5 a,, e,,3 g,,3
bass  | f,,5 f,, c,,3 f,,3 | d,,5 d,, a,,3 d,,3 | e,,5 e,, b,,3 e,,3      | a,,5 e,, a,,3 z3
drum  | @mp; d . . t . k d . d t . . | % | % | % | % | % | % | d . . t . k d . . . . .
metal | @p; . . . n . . . . . n . . | % | % | % | % | % | % | %

[V2] loud=mf
reed  | e5 f e3 c3         | d6 z3 d2 e         | d5 e d3 b3              | c6 z3 a2 b
reed  | c3 ~a'4 g f e3     | d6 z3 d2 e         | f3 e2 d b3 ~g#,3        | a9 z3
saz   | @mp z12            | z6 a: d: f: a'3:   | z12                     | z6 e: a': g: e3:
saz   | z12                | z6 a: d: f: d3:    | z12                     | z6 a: b: c: @mf d2: e:
organ | @p 12{[a c e].}    | 12{[a d f].}       | 12{[g#, b d].}          | 12{[a c e].}
organ | 12{[a c f].}       | 12{[a d f].}       | 12{[g#, b d].}          | 6{[a c e].} [a c e]6
bass  | @mf a,,5 a,, e,,3 a,,3 | d,,5 d,, a,,3 d,,3 | e,,5 e,, b,,3 e,,3   | a,,5 a,, e,,3 g,,3
bass  | f,,5 f,, c,,3 f,,3 | d,,5 d,, a,,3 d,,3 | e,,5 e,, b,,3 e,,3      | a,,3 g,,3 f,,3 e,,3
drum  | @mp; d . . t . k d . d t . . | % | % | % | % | % | % | d . . t . k d . . r . .
metal | @p; . . . n . . . . . n . . | % | % | % | % | % | % | %

[bridge] loud=mf pace=1.02
saz   | a'3:! a'2: g f3: a'3: | g6: z3 g2: a'  | g3: e2: g c'6:         | b'3: a'6: z3
saz   | f5: g f3: d3:      | e6: z3 e2: d       | @mp d3: f2: d b&6:      | b6: g#,3: z3
reed  | @p z12             | z6 b'3 d'3        | c'6 z6                 | z6 @< c'3 ~a'3
reed  | @mp a'6 f6         | e6 c6              | d6 f6                   | ~e9 z3
organ | @mp [a c f]12      | [g, b d]12         | [g, c e]12              | [a c e]12
organ | [a d f]12          | [a c e]12          | [b& d f]12              | [g#, b d]9 z3
bass  | f,,5 f,, c,,3 f,,3 | g,,5 g,, d,,3 g,,3 | c,,5 c,, g,,,3 c,,3     | a,,5 a,, e,,3 a,,3
bass  | d,,5 d,, a,,3 d,,3 | a,,5 a,, e,,3 a,,3 | b&,,5 b&,, f,,3 b&,,3   | e,,5 e,, e,,3 z3
drum  | @mp; D . . t . k d . d t . k | % | % | % | % | % | d . . t . k d . d t . . | d . . t . . r r r . . .
metal | @p; . . . n . . . . . n . . | % | % | % | % | % | % | . . . . . . . . . . . .

[V3] loud=mf pace=0.98
reed  | e5 f e3 c3         | d6 z3 d2 e         | d5 e d3 b3              | c6 z3 a2 b
reed  | c3 ~a'4 g f e3     | d6 z3 d2 e         | f3 e2 d b3 ~g#,3        | a9 z3
saz   | @mp c9: z3         | f6: a: d: f: a'3:  | b9: z3                  | e6: e: a': g: e3:
saz   | a9: z3             | f6: a: d: f: d3:   | g#,9: z3                | c9: z3
organ | @p 12{[a c e].}    | 12{[a d f].}       | 12{[g#, b d].}          | 12{[a c e].}
organ | 12{[a c f].}       | 12{[a d f].}       | 12{[g#, b d].}          | 9{[a c e].} z3
bass  | @mf a,,5 a,, e,,3 a,,3 | d,,5 d,, a,,3 d,,3 | e,,5 e,, b,,3 e,,3   | a,,5 a,, e,,3 g,,3
bass  | f,,5 f,, c,,3 f,,3 | d,,5 d,, a,,3 d,,3 | e,,5 e,, b,,3 e,,3      | a,,5 e,, a,,3 z3
drum  | @mp; d . . t . k d . d t . . | % | % | % | % | % | % | d . . t . k d . . . . .
metal | @p; . . . n . . . . . n . . | % | % | % | % | % | % | . . . n . . . . . . . .

[end] loud=mp pace=0.92..0.62
reed  | f3 e2 d b3 ~g#,3   | @p ^a12
saz   | z12                | z3 @p a: c: e: a'6:+
organ | @p [g#, b d]12     | [a c e]12
bass  | e,,6 e,,6          | a,,12
drum  | d . . t . . d . . . . . | d . . . . . . . . . . .
metal | . . . . . . . . . . . . | . . . . . . . . . . . g
`;
