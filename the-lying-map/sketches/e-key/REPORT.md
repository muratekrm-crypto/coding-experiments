# Sketch E: The key

You cannot touch the drawing, only change what its signs mean. `index.html` plays from disk; `node check.js` proves everything below in about nine seconds.

## The rules, as a player would say them

1. The key says what each sign means, and the land is whatever the key says.
2. Pull a loop and the two meanings it joins change places, everywhere at once.
3. What is under my feet cannot change: a loop that would change it is held.
4. Water stops me, and fire stops me unless it is beside water.
5. Everything on the sheet is in the key: bare paper, the letterbox, and I.
6. The sign that means YOU walks with me; give YOU away and that sign stays where I stood, and I am where the new one lies.
7. A sign laid on another hides it.
8. Wherever I end up, there is dry ground under me.

Eight; nine if you split the fourth. MEADOW and ROAD behave the same and differ only in name. Loops join neighbours in the key and
are part of each sheet's drawing, so "this entry is fixed" needs no rule: it simply has no loop.

## The puzzles

A pull is one change of the map. "Needed" means an exhaustive search of every state finds no solution without the point.

| # | Sheet | What the player realises | Solution in words | Tempting wrong answer | Needed |
|---|---|---|---|---|---|
| 0 | Loose Key | *toy* | | | |
| 1 | Two Lines | The key changes every line at once, and I may change it again half way | Pull, cross blue, pull, cross brown | March on after one pull: brown is now the river | yes |
| 2 | Torn Corner | The letterbox is an entry like any other; send it down the key to a sign I can reach | Two pulls, and the river at my feet is a row of letterboxes | Dry the river and run to the tear | yes |
| 3 | Two Islands | Bare paper is a sign too, and can only be changed by someone not standing on it | From the pier turn sea and land over, cross the sea bed, turn them back on the other pier | Walk straight to the island: its shore is water now | yes |
| 4 | Long Fire | With the meadow flooded, the burning wall is the path | Step into the gap by the river, flood the land, walk along the wall, turn back, step out of the flames | Walk down the dry river bed to nowhere | yes |
| 5 | Three Rooms | I am a sign too: the pond and I take turns walking through the fire | Trade with the pond from the gap, go round to the next gap, trade again | Trade at the wall above the letterbox: the pond plugs its own gap | yes |
| 6 | One River | To turn the land I must stand on something that is not the land, so I bring it | Leave the plank at the bank, stand on it, turn the land, leave it in the river bed, stand on it, turn back | Look for a way to push the plank over the water | yes |
| 7 | Straight Wall | The pond that opens the wall blocks the gap, unless I am the very thing it was laid upon | Stand on the plank at the wall, trade with the pond, then become the plank | Trade right at the wall | yes |
| 8 | Three Lines | The letterbox can be sent half way to meet me, and it is my ticket back | Six pulls; it ends up lying on the middle line | Trade places with it: three lines are still between us | yes |

## Key states, walker positions, and brute force

"Places" are different pairs of key and region. "States" also count where the signs left behind lie. The wanderer walks to a random
square and pulls a random loop; the number is its median pulls until the letterbox is within reach.

| Sheet | Keys | Places | States | Shortest | Wanderer |
|---|---|---|---|---|---|
| 1 to 4 | 2 to 5 | 3 to 8 | 3 to 8 | 2 | 2 to 4 |
| 5 Three Rooms | 2 | 26 | 178 | 2 | over 1000 |
| 6 One River | 4 | 62 | 246 | 4 | 160 |
| 7 Straight Wall | 6 | 132 | 5728 | 2 | 364 |
| 8 Three Lines | 4 | 17 | 240 | 6 | 149 |

**The danger is real, and it has a cure.** Sheets 1 to 4 can be clicked through; they teach and amuse, no more. With line and wash signs
only, the key can always be put back, so nothing in the world remembers anything and a sheet is a maze of a few rooms. What makes
thinking pay is *not* more signs. It is putting YOU in the key: a sign I stop being stays where I stood. That is the only memory in the
game, and it turns two key states into 178 situations.

## The toy

Yes, a pleasure, mostly for one loop. **Best five seconds:** step from the island onto the road and pull sea against meadow. The
island becomes a lake in a dry country, in a ring that runs out from your feet. Second best: the river of letterboxes on sheet 2.
The weak half is the paper: the slips swap and the signs flash, but the drawing never changes. The spectacle is all on the right.

## What surprised me

- The solver found the solutions of sheets 4 to 8. I had only planned the first three, and a plank and a pond worth leaving behind.
- One river, one plank, one box is a four-pull puzzle. I had written the plank off as useless against a river that cannot be changed.
- In Straight Wall you may become the thing you were just standing on, and so stand inside the pond you put there.
- The letterbox is the best tool in the game: bookmark, stepping stone and goal at once.
- Flooding the meadow is how you put out a fire. Nobody designed that; it is rule 4 read backwards.
- **Without rule 3 the game collapses.** "Put the road in front of me, step, repeat" then crosses anything whose loops reach a walkable
  meaning. Straight Wall falls in one pull, One River in two, Three Lines in three.

## Tricks that solve everything

| Trick | Contained? |
|---|---|
| Road in front of me, step, repeat | Yes: rule 3, plus lines drawn without bare paper between them |
| The pond and I leapfrog through any fire | Mostly: it needs a corner or a gap to get round the pond. A straight wall stops it |
| Plank or letterbox leapfrogging over any stack of lines | Only by not giving both loops. After sheet 8, more lines are more work, not more thought |
| Send the letterbox to a sign near me | Only by not giving it a loop, or by making the near signs costly |

## What a newcomer would misread

No blind player has seen this; these are my guesses from playing it.

- **"Why won't this loop move?"** The boot prints in the key answer it, but it is the likeliest "why didn't that count?".
- **Trading places looks like swapping two things.** On the paper the dot stays and *I* become the triangle. People may solve sheets 5
  to 8 without seeing that, until two signs lie on one square.
- A gap closes again when the pond leaves it. It looks like a bug once, then it is the puzzle.
- MEADOW against ROAD: people will hunt for a difference that is not there.
- The land shows nearly everything, so many will stop looking at the map, except to tell two waters apart.

## Points still left

Proven, each with a map in `puzzles.js` (`spare`), checked the same way, not on the page:

1. Two Ponds: I may stand in a gap while it closes, so one water opens two doors in turn.
2. Return Ticket: whatever I leave on a line brings me back onto it after it has changed. (Cousin of sheet 8.)
3. Small Change: one plank is enough for a whole river, if the river is given its meaning.
4. Up the Key: a meaning passes through every row on its way.
5. Old Place: with a third sign there is room to leave the letterbox on my side.
6. Door and Box: the pond that opened the wall can turn into the letterbox once I stand in the gap.
7. Burning Meadow: when everything burns, the river banks are the road. (Cousin of sheet 3.)
8. Printed Key: the key is printed on the sheet, so it is a place, and there is a letterbox in it.
9. Corner Pond: fire and water trade places, and the corner that was dry is the gap when they trade back.

Believed, not built: a man who must keep his water (it would make water worth *having*, which nothing here does); and two long
mixtures the solver found, flooding the meadow to walk the pond across, and sending the letterbox over a river by turning the land.

Dropped by reasoning: **two keys on one sheet** (the same puzzle as one longer key) and **a sign nobody drew** (one click). Dropped after a
one-minute search: **caves** ("all caves are one"), which only made sheets easier. Never tried: **YOU on a sign drawn many times**.

## Verdict

**Not five hours.** I count 17 proven points (15 if cousins do not count) and perhaps three more: 20 to 25 sheets, about two hours, thinning after the first dozen
because everything strong comes from one idea, *what I stop being stays behind*. It is also the closest of our ideas to Baba Is You, where
rules decide what things are and which thing is you. We would be compared on day one.

**As a chapter it is excellent**, better than the plan's version of it, which only swaps line types. I would make it two steps: first the
key (lines, paper, letterbox), then, late and without a word, a loop on the row that says YOU.

What would survive beside a pen and loose names: Torn Corner, Two Islands and One River as they are, and Printed Key as the joke. Three
Rooms and Straight Wall survive only if fire comes too: WINTER is no substitute (the solver then needs no pull and one
pull), because you can walk on it, and the pond's whole trouble is that it is in the way. Two Lines, Three Lines, Return Ticket and Up the Key need printed ink, since a pen would rub the lines out.
