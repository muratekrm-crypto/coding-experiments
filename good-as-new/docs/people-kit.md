# The puppet kit: how to make a person

Everybody in the street is a script of about sixty lines in `assets-src/people/`, made out of the kit in `assets-src/people/kit/`, and a few numbers in the game that say how somebody moves. `zeyno_first.py` is the one to copy; `sabri.py`, `hayri.py` and `fikret.py` are the ones to learn from: people one talks to. All numbers in the kit are **centimetres**, X is his right hand, −Z is where he looks. Colours and crafts by name (`style.md`).

```sh
export PUPPET_STOCK=/tmp/stock                   # finished parts are kept here: only what you changed is made again
.venv/bin/python assets-src/build.py hayri       # 3 minutes the first time, half a minute after that
node tools/shot.mjs --page bench/puppets.html --cam row,back --send '{"row":["hayri","stranger:7"],"black":true}'
node tools/shot.mjs --page bench/puppets.html --cam side --send '{"row":["hayri"],"act":"walk"}' --strip 12 --sheet
```

## An afternoon

1. **Say it in one sentence.** "A baby of forty: a button, two currants far apart, and the rest is cheeks." If the sentence would fit somebody who already exists, take another one. Then draw the outline in black, from behind.
2. **`Body`** (`frame.py`): height, legs, shoulders, belly, stoop. Tired people get `slope` 2 to 4: the sleeve falls from the neck in one line. The skeleton comes by itself, always with the same names.
3. **`Face`** (`head.py`): go to the ends, the middle is taken. What makes a likeness, in this order: how far the eyes are apart and how big they are (`eyes`, `eye`), the nose (`nose`, `nose_wide`, `nose_long`, `hump`, `tip`, `droop`), how near the mouth is to it (`lip_high`, `bite`), `jaw`, `chin`, `chin_at`, `cheeks`, the ears, and what the brows do when nothing happens (`brow_high`, `tilt`). Pairs are (his right, his left) and never equal. `age` is how smooth his clay is, on hands too; creases are separate (`folds`, `crow`, `forehead`, `frown`). Lips, a red nose and a shaven beard are mixed out of the skin (`red`, `flush`, `shade`), in slots that nothing he wears is made of: leave him two or three. `lip` paints lips, and the paint ends before the crease does: no brush gets into a corner. `thumbs` is how much one sees that somebody held this head. Look at it bald first, then once in the light of the shop at 1.2 m (`--query set=corner --cam talk`): grey pictures hide what clay shows.
4. **`Person`** puts it together: `put_face`, `put_hands`, `put_shoes`, `on_head` for hair, hat, glasses, `wear` for clothes.
5. **Clothes** (`cloth.py`) are `top`, `trousers`, `skirt`; `under(inner, outer)` takes away what nobody sees. What is sewn on is in `trims.py` and finds its place with `Cloth(shape).front(x, y)`. A coat is `top` with a low `hem` and a `front`. Hair and beards: `hair.py`. Hats: `hats.py`.
6. **How he moves**: an entry like those in `src/content/people/looks.ts`. `gait` (length of a step, poses for it, sway, bob, swing, stoop, `wide`, `limp`, `sit`; standing: `stand`, how far his feet are apart, `turnout`, and `loose`, how much one leg is let go), `arms` (degrees away from the body), `breath`, `nap` (how long the loose hair on his clothes is; 1 is a coat for work), `temper`: the face he has when nothing happens, and `idle`: what his hands do then (`straps`, `pocket`, `elbow`, `belly`, `behind`, `cap`, `hat`, …; without it they hang). They leave it by themselves when there is something to do. Then look at a strip of a walk, never at a still.

7. **Whom one looks in the face** gets a head from `near.py`: `class SKULL(Near)` and `Person(…, made=SKULL)`. Its iris is painted in strokes and has a light in it, `more` puts clay where no number does, `stains` says where sun or years are (`stain` is their colour), `listens` gives the ears bones, `own` changes what a mouth does on him (`own = {'pressed': dict(corner=(-0.9, -0.8))}`: the numbers of `SHAPES` in `head.py`). Leave the brows level at rest and the mouth wide enough to fall, or he has one feeling. White hair on a face is `brow` and `moustache` from `near.py` with `add_brows`: hairs of 2 to 3 mm that all take the light as the tuft would; thick threads of white wool are splinters of paper. `finer(shape)` makes stitches small enough for forty centimetres. In `looks.ts` he gets his own way of doing `listening`, `trusting` (what you get for the truth) and `seeing` (he has noticed the lie): a face is a character only if these three differ from everybody else's. `p.sometimes(…)` names what comes and goes, a hat that is held or worn: otherwise he is shaded as if he always had it on.
8. **Shut your eyes once, open your mouth twice, look up, and lift an arm** before you say it is done (`lids: 0`; `ciyk` and `round`; a look at the lamp; `stretches`). A shut eye is a line: every lid has a dark thread along its edge and a crease where it folds, `lash` makes lashes out of it that one can see from a table away. The lower lid is no piece of its own but the upper end of the cheek, laid round the ball (`_sockets`); its skin goes with `under_r/l`, so a laughing eye lifts the cheek and leaves no edge. In a mouth `square` says what sort of hole it is (2 an almond, 5 a letter box): a squeal and clenched teeth have their corners back in the cheeks, a scream has teeth in a hole. `cords` are the tendons of the neck. No moustache hangs lower than the line between the lips. A sleeve that folds over on a lifted arm gets a `lining` by itself; a second sleeve inside it is cut away by `in_sleeves` (`near.py`).
9. **Cloth that goes its own way** (`drape.py`, `puppet-drape.ts`; `bride.py` is the one to learn from): a skirt to the floor, a veil. A `Net` is a few columns by a few rows of knots, each of them a bone, and `place(a, t, out)` says where it hangs when nobody moves. What one sees are as many `layer`s on it as you like, and `on` and `stitches` sew things to it. `starch` is how much a row stands by itself: less, and it is a wet towel; more, and it is a cone. Tulle is `draw='glass'` with `net=`, how much of it is thread. The game lets it fall and keeps it off legs, floor, stool and car; `puppet.drapes.get('skirt')` can be held (`hold`: below a fist starch is of no use, and the folds fall together), shut into a room (`room`) and left hanging out of it (`spill`). **Cloth that fits** is cut and not kneaded: `bride_gown.py` lays panels on a body (`Rounds` finds the places), sinks the seams, gathers sleeves with a sharp fold where they are sewn in, and `Cloth` sews lace and flowers onto that. Made out of a lump, or with more `nap` than 0.2, the same dress is a jumper. `puppet.hem`, 0 to 1, is the street on its lowest hand. `puppet.swap('note_3', 'holes_3')` takes one thing off and puts another on: everything is sewn anew, so not every second.

What goes wrong most often: a collar that is open at the back (a test looks for skin there), hands shaded inside trousers they don't always hang on (`company` in `crowd.py`), two layers of the same colour, a hat like a thimble, `project` on skin: it breaks the clay along triangles, `skin.py` doesn't. This street wears navy, brown, bottle green, grey and wine red, and one loud thing a person at most; turquoise and orange belong to the shop.

## Names the game counts on

| node | what |
|---|---|
| `head`, `eye.r/l`, `lid.r/l`, `under.r/l`, `brow.r/l` | `head` says where the `eyes` are, `lid` how `open`, `below` and `slant` they were made |
| `bone:ear_r/l` | only heads that listen have them; `ears` in an expression turns them |
| `mouth.closed` … `mouth.tucked` | eleven, swapped. They meet the face in a ring of 34 points, so never move one alone |
| `m1.head` … | several people in one pack: a name and a dot before it |
| `skirt_3_2` | the second knot down in the fourth column of a net called `skirt` |
| `veil.held`, `hanky.held` | hangs from a hand (`HANGS` in `clips/things.ts`): it swings by itself |
| anything else | clothes; `wears: (name) => boolean` chooses |

Everything on bones becomes one mesh at runtime, whatever it is made of. Clear glass would be a call more: leave it out. Tulle is that call.

## In the game

`Puppet` (`src/world/people/puppet.ts`): `place`, `walk`, `turn`, `sit`, `stand`; `pose`, `blend` (`puppet-poses.ts`); `look(at)`, `feel(name)` (`face.ts`), `mouth`, `brows`, `lids`, `breathe`; `grip`, `reach`, `holder(side)` for something in a hand; `pass(dt)` once a frame, `refine(camera, …)` for detail. Twelve poses a second, `smooth = true` for those who can't bear it. `ground` gives the height of the floor. A foot on the ground stays where it is, whatever you ask for.

`stranger(seed, { season, trade, age })` picks somebody out of `people_crowd`: first the trade, then the age, then the body, then the clothes for the weather, and what idle hands do in them. They have eight of the eleven mouths; `NEAREST` in `puppet-mesh.ts` says which one stands in for the other three. A new coat is a node in `crowd.py`, its name in `KINDS` (`puppet-stranger.ts`), and nothing else.

## Budgets

| | triangles | calls |
|---|--:|--:|
| somebody who talks to you | 22,000 | 1, and 1 for loose wool |
| down the street, from 15 m | 1,500 | 1, without bones, eight poses |
| a dress to the floor | 6,000 more, coarser copies counted | 1 more for tulle, none from 15 m |

Head 2,700 with 500 a mouth, a hand 780, a shoe 420, hair 800, clothes the rest. Whom one looks in the face gets `face_tris=6500, mouth_tris=800`. `LIMIT` counts all mouths: 44,000. Tests: `node --test tests/puppet/*.test.ts`.
