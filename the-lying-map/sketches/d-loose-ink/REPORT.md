# Sketch D, "Loose ink": report

Blue-blocks-brown-carries died on paper: a thin line of anything crosses anything. What lived is the second half of the identity, *the amount never
changes*. Colour here is **height**: spread paint and it goes pale and low, rub it together and it goes dark and high.

## The rules, as a player would say them

1. The darker, the higher. Brown is earth, blue is water.
2. Press on earth and the brush spreads it; press anywhere else and the brush rubs earth away.
3. A patch never gains or loses paint, and it is one height all over: wider is lower, smaller is higher. Cut it and it is two, touch another and they are one.
4. Water never gains or loses any either; it runs until something stops it, and lies level.
5. You step up or down one stripe, no more.
6. On water you float, on earth you stand: where they go, you go.
7. Grey is printed. Feet and water cross it, paint does not take on it.

**Seven, plus small print:** earth stops at ten stripes dark and a fifth of a stripe pale; earth thinner than about half a brush crumbles; cracks thinner
than a third of a brush close; the letterbox stands on the ground, not on the water, and you must be within one stripe of it. The paper's edge holds everything in.

## The sheets

Is the point needed? *Arithmetic* = the volumes on the sheet rule out everything else. *Attack* = strokes tried in the long run, solutions found, how many went round the point.

| | Point | Solution | Tempting wrong answer | Needed? |
|---|---|---|---|---|
| 1 The Ledge | What you rub away at the far end of a hill comes up under your feet at this end | Drag the hill to the ledge, stand on it, rub out its other end | A ramp: it arrives, too thin to be a step | 24k, 338, **0** |
| 2 Dry Yard | The flood you were careful not to let in is the lift | One stroke through the bank | Bring the earth over to stand on: it stops at the stone | 36k, 20k, **0** (1187 judged) |
| 3 Brim Full | A bank has to be high, not thick: its own back is the earth you need | Shave the back of the bank, then drag it under your feet | Drag it at once: it lifts you, sinks below the lake, and the lake is gone | 54k, 641, **0** (5 on the coarse copy, none hold on the real one) |
| 4 Deep Shaft | To get down, first bring the bottom up: fill, get in, pull the plug | Break one bank, swim, break the other | Break both: the water runs through and you are still up there | 139k, 13k, **0** (1187 judged) |
| 5 Wide Yard | The same water stands higher in less room: wall the yard off first | Hill across the gap, then break the bank | Break the bank: knee-deep everywhere | 57k, 1853, **0** (927 judged); arithmetic |
| 6 Island Pool | Sink the island and the water comes up to you; put the map back as it was, and you are not where you were | Smear the island flat, swim in, heap it up again | Undo: the water falls and you are back on the ledge | 54k, 935, **0** (2 coarse only); arithmetic |
| 7 Thin Water | Water can be fenced in and squeezed | Wall round your corner of the puddle, then push the wall in | Sink the island as before: the puddle is too wide | 22k, 436, **0** (1 coarse only); arithmetic |
| 8 Lake Post | Wall in a little lake with yourself inside, push the wall *outwards*: it goes shallow and sets you down on the bottom | Ring, then rub from inside | Raise the floor under the letterbox (it stands on stone); a ring alone (the water inside is as deep as outside) | 27k, 124, **0**; arithmetic |

**What the search is worth.** `node check.js` takes 35 s and about 30 000 strokes; the table is a run of 6 minutes and 413 000 strokes (`node check.js 40`). It is a beam of
random wipes, drags, smears, edge-to-edge walls, rings and least touches on an 80 x 60 copy, plus bent copies of the stored answer. It is a sample, not a proof.
Blind strokes alone never solved 3 or 8, and 7 only 15 times, so for those three the zero says little. For 5 to 8 the volumes settle it. For 3 the lake may lose half a percent, which
is why the bank can spare nothing. Sheets 1 and 4 rest on the attack alone.

## The toy

Yes, it is a pleasure, the best thing here. **Best five seconds:** drag the tall hill under your own figure, then rub at its far end. It shrinks to a needle
and shoots up with you on top. Then one stroke through the lake bank, and the sea closes round the foot of your tower. Both sides move under the hand,
stripe by stripe. Spreading a hill feels like butter. Rubbing is a little less nice, because it is a tidying gesture.

## What surprised me

- **Shallow and deep are the same act reversed.** Sheet 7 came from asking what sheet 8 does backwards.
- **Wide Yard in one stroke** (found by the search): pull the hill into the gap and on into the bank. They become one hill, the bank sinks to its height, and the lake steps over. Kept.
- **Pull the ground from under yourself** (search): stand on earth, rub it out, and you drop any height unhurt. It is a hole in rule 5, consistent with rule 6. Kept.
- **A sheet the search killed:** a bank lowered to act as a weir. You just float over the ledge you want and break the bank, and the lake sets you down on it.
- **An opener I cut:** the letterbox on a tall hill. Spreading it, riding it and rubbing it out all work, so it had no point.
- The hover preview shows a flood *before* you let it in: arrows down on the lake, arrows up in the yard.
- Bending the stored strokes at random found a real fault that reading had not: near stone corners the brush silently refused to paint. Fixed.

## Tricks that solve everything

- **Earth under your feet** lifts you anywhere. The only cure is printed stone: in 7 of 8 sheets the ledge or the letterbox touches stone only. It works and it is visible, but
  it is the same lock every time, and an attentive player will learn to read "grey here" as "not that way".
- **The ring** (wall yourself in, then squeeze or widen) moves you up or down in any water with enough earth about. Only the amount of earth contains it. In a long game it would become the skeleton key.
- **Thin lines** are harmless: nothing needs bridging, since you float, and a long thin bank is low.

## What a newcomer would misread, and "why didn't that count?"

- *Would they misread?* That deep water is dangerous (you float); that black outlines are walls (they mean "too big a step"); that the hill moved (it only spread).
- **It does arise, in five places.** (1) A bank a hair lower than the lake: water trickles over, and you see it but cannot say by how much. (2) Rubbing earth that is already
  as dark as it gets: the brush skids, its ring goes dashed, a stump remains that will not go away. In random play 4% of dabs. (3) **Starting on the wrong colour.** You
  want to rub, the spot was brown, and you spread instead. It happened to me while writing solutions; the brush shows its colour beforehand, but hands do not look. When earth covers
  everything you must start off the paper to rub at all. (4) A bank shaved too thin crumbles at once. (5) A stripe and a bit: 1.02 is not 1. The outline vanishes at the exact moment, so you can see it, not foresee it.
- "One pixel of water across a path" does **not** arise, because water is no obstacle and specks are swept up with the stroke.
- **Pixel-counting** is mostly gone but not dead. Every threshold is an area; I kept margins wide and the live land tells you when to stop. Bending every point of the stored strokes at random, and
  playing them blind on a half-size copy, still solves: up to 2 px all sheets 100%; up to 4 px sheets 1 and 8 drop to 79% and 42%; up to 8 px sheet 8 falls to 4%. A player who watches will do better. Sheet 8 is the fiddly one.

## Is painting so much nicer that it makes up for weaker puzzles?

Painting is clearly nicer than placing things, but the freedom is not what makes the puzzles good. Conservation is. Sheets 2 and 4 are one cut each and would
work on any lattice, and 1, 3 and 5 nearly so. Only 6, 7 and 8 need a free hand. They are also the slowest: Island Pool asks for ten seconds of smearing after the thinking is done.
**If another sketch wins, take the law "a hill is an amount" from here, not the freehand.** On a lattice it would lose the needle and the butter, and gain exactness.

## How many different points did I truly find?

Eight sheets, about **six and a half** ideas: 5, 7 and 8 are three faces of "less room, deeper", though 7 and 8 do feel different to solve.

Points still left with the same seven rules (P = tried in a script and works, but not built or attacked):

1. **Over the rim** (P): the wall is stone, you cannot touch it, but sink the island and the lake steps over it.
2. **Raise the letterbox** (P): it stands on the ground too; paint under it and it comes up out of the lake.
3. **Only a bucketful** (P): all the water drowns the letterbox; wall off a slice of the lake and let in only that.
4. **The sill keeps its share** (P, the mechanism only): water that crossed a sill stays when the lake falls back; one lake fills two baths.
5. **Through the slit** (P): earth passes a crack you cannot; a hill in a locked room is yours by a thread.
6. **Fall on purpose**: the ground rubbed out beneath you as the only way down.
7. **One hill, two heights**: the bank must stay high and the step low, so cut it first.

Beyond that a new sentence is needed. Green that floats and lets water pass beneath looks strongest; blue over yellow making green is second. Neither was tried.

## Verdict

One law, visible at a glance, with a toy that sells itself and at least two answers (Island Pool, Lake Post) that are real "oh, of course". **It would not carry five
hours.** Every goal is "be at the right height", there are two actors, and stone is the only lock. I believe in 13 to 15 sheets, 60 to 90 minutes, then a third colour is needed
soon and a fourth later. As *one strong chapter* of a larger game I would put it forward without hesitation. Not tested: any human or blind player; everything about ease and pleasure above is my own reading.

*Note:* the folder has its own `package.json` (`"type": "commonjs"`), because the project's says `module`, which stops `node check.js` from loading classic scripts.
