# The puppet kit: how to make a person

Everybody in the street is a script of about sixty lines in `assets-src/people/`, made out of the kit in `assets-src/people/kit/`, and a few numbers in the game that say how somebody moves. `hayri_first.py` is the one to copy. All numbers in the kit are **centimetres**, X is his right hand, −Z is where he looks. Colours and crafts by name (`style.md`).

```sh
export PUPPET_STOCK=/tmp/stock                   # finished parts are kept here: only what you changed is made again
.venv/bin/python assets-src/build.py hayri_first # 3 minutes the first time, half a minute after that
node tools/shot.mjs --page bench/puppets.html --cam row,back --send '{"row":["hayri","stranger:7"],"black":true}'
node tools/shot.mjs --page bench/puppets.html --cam side --send '{"row":["hayri"],"act":"walk"}' --strip 12 --sheet
```

## An afternoon

1. **Say it in one sentence.** "A baby of forty: a button, two currants far apart, and the rest is cheeks." If the sentence would fit somebody who already exists, take another one. Then draw the outline in black, from behind.
2. **`Body`** (`frame.py`): height, legs, shoulders, belly, stoop. Tired people get `slope` 2 to 4: the sleeve falls from the neck in one line. The skeleton comes by itself, always with the same names.
3. **`Face`** (`head.py`): go to the ends, the middle is taken. What makes a likeness, in this order: how far the eyes are apart and how big they are (`eyes`, `eye`), the nose (`nose`, `nose_wide`, `nose_long`, `hump`, `tip`, `droop`), how near the mouth is to it (`lip_high`, `bite`), `jaw`, `chin`, `chin_at`, `cheeks`, the ears, and what the brows do when nothing happens (`brow_high`, `tilt`). Pairs are (his right, his left) and never equal. `age` is how smooth his clay is, on hands too; creases are separate (`folds`, `crow`, `forehead`, `frown`). Lips, a red nose and a shaven beard are mixed out of the skin (`red`, `flush`, `shade`), in slots that nothing he wears is made of: leave him two or three. `lip` paints lips. `thumbs` is how much one sees that somebody held this head. Look at it bald first, then once in the light of the shop at 1.2 m (`--query set=corner --cam talk`): grey pictures hide what clay shows.
4. **`Person`** puts it together: `put_face`, `put_hands`, `put_shoes`, `on_head` for hair, hat, glasses, `wear` for clothes.
5. **Clothes** (`cloth.py`) are `top`, `trousers`, `skirt`; `under(inner, outer)` takes away what nobody sees. What is sewn on is in `trims.py` and finds its place with `Cloth(shape).front(x, y)`. A coat is `top` with a low `hem` and a `front`. Hair and beards: `hair.py`. Hats: `hats.py`.
6. **How he moves**: an entry like those in `puppet-firsts.ts`. `gait` (length of a step, poses for it, sway, bob, swing, stoop, `wide`, `limp`, `sit`), `arms` (degrees away from the body), `breath`, `temper`: the face he has when nothing happens, and `idle`: what his hands do then (`straps`, `pocket`, `elbow`, `belly`, `behind`, `cap`, `hat`, …; without it they hang). They leave it by themselves when there is something to do. Then look at a strip of a walk, never at a still.

What goes wrong most often: a collar that is open at the back (a test looks for skin there), hands shaded inside trousers they don't always hang on (`company` in `crowd.py`), two layers of the same colour, a hat like a thimble, `project` on skin: it breaks the clay along triangles, `skin.py` doesn't. This street wears navy, brown, bottle green, grey and wine red, and one loud thing a person at most; turquoise and orange belong to the shop.

## Names the game counts on

| node | what |
|---|---|
| `head`, `eye.r/l`, `lid.r/l`, `under.r/l`, `brow.r/l` | `head` says where the `eyes` are, `lid` how `open`, `below` and `slant` they were made |
| `mouth.closed` … `mouth.tucked` | eleven, swapped. They meet the face in a ring of 34 points, so never move one alone |
| `m1.head` … | several people in one pack: a name and a dot before it |
| anything else | clothes; `wears: (name) => boolean` chooses |

Everything on bones becomes one mesh at runtime, whatever it is made of. Clear glass would be a call more: leave it out.

## In the game

`Puppet` (`src/world/people/puppet.ts`): `place`, `walk`, `turn`, `sit`, `stand`; `pose`, `blend` (`puppet-poses.ts`); `look(at)`, `feel(name)` (`face.ts`), `mouth`, `brows`, `lids`, `breathe`; `grip`, `reach`, `holder(side)` for something in a hand; `pass(dt)` once a frame, `refine(camera, …)` for detail. Twelve poses a second, `smooth = true` for those who can't bear it. `ground` gives the height of the floor. A foot on the ground stays where it is, whatever you ask for.

`stranger(seed, { season, trade, age })` picks somebody out of `people_crowd`: first the trade, then the age, then the body, then the clothes for the weather, and what idle hands do in them. A new coat is a node in `crowd.py`, its name in `KINDS` (`puppet-stranger.ts`), and nothing else.

## Budgets

| | triangles | calls |
|---|--:|--:|
| somebody who talks to you | 22,000 | 1, and 1 for loose wool |
| down the street, from 15 m | 1,500 | 1, without bones, eight poses |

Head 2,700 with 500 a mouth, a hand 780, a shoe 420, hair 800, clothes the rest. Whom one looks in the face gets `face_tris=6500, mouth_tris=800`. `LIMIT` counts all mouths: 44,000. Tests: `node --test tests/puppet/*.test.ts`.
