# Sketch B: lines and names

Lines say where, names say what. Open `index.html`; run `node check.js` (`node check.js 7 show` prints the solutions of one sheet).
Nobody but its maker has played this. Everything about *people* below is a guess; everything about *solutions* is computed.

## The rules, as a player would say them

1. A name fills its whole place, right up to the lines.
2. I can slide a name around inside its place, but a name and a line never cross. (Two spots wide, so it needs a gap two spots wide.)
3. Thick lines I can rub out and draw again on any edge, and I never have more ink than I started with. Thin lines are printed for good.
4. I cannot walk into a LAKE.
5. *Exception:* the spot under my feet stays dry, and from it I can step to any dry spot beside me.
6. A line that touches a spring runs with water along its whole length and I cannot cross it. Any other line I just step over.
7. HIGH lifts its place one storey, and me with it. I cannot go up or down its edge.

Seven sentences, one of them an exception. A place with both names is a lake up on a hill; that follows from 1, 4 and 7.

## The sheets

"Proven" means: every state was searched with that thought forbidden, at any length, and no solution exists.
Every sheet has exactly one shortest solution, and each tempting answer is replayed by `check.js` and fails.
In sheets 3 and 4 one of the forbidden thoughts already forbids the first move, so there that proof is true but cheap.

| Sheet | Point | Solution | Tempting wrong answer | Proven |
|---|---|---|---|---|
| 1 First post, 1 change | Rub the piece by the spring and the whole bed dries; a dry bed can be stepped over | Rub the piece that joins the printed line to the spring | Rub the loose piece nearest the postie | yes: crossing a dry bed |
| 2 Long room, 2 | The *word* is wet, not the spot: sliding it changes nothing until a line shuts it out | Slide LAKE left, draw a line behind it | Draw at once: dries the wrong half | yes: sliding; drawing |
| 3 Two rooms, 3 | With the wall gone two rooms are one, so the lake can change rooms while you stand in it | Stand at the wall, rub it, slide LAKE past, draw the same wall again | The same from where you stand: now the lake is between you and the box | yes: flooding your own spot; sliding the name of the place you are in |
| 4 The shore, 4 | Your only line is the one that keeps the box dry: lend it and give it back | Rub the box's wall, use it to dry a way round, walk to just above the box, let the lake in around you, put the wall back | Fence the lake at the far end, which is where the box is | yes: flooding the box; flooding your own spot |
| 5 Top floor, 2 | You cannot climb down, but the ground can carry you down | Open the side room, step in (it is high now), close it behind you | Step in and stay: the box is still a storey below | yes: sinking with the ground |
| 6 High Street, 6 | You never cross the hill, the hill crosses you | Push HIGH along, cut off a low spot, step in, join it to the hill, walk over the top, slide HIGH back past you, cut yourself off | Push the hill along and follow it | yes: rising; sinking; sliding the name of the place you are in |
| 7 Old mill, 5 | The line that holds the lake is also the line that feeds the river, so be across before you draw it | Rub it, slide LAKE left, use the line to dry the far corner, cross, let the lake in around you, put the line back | Slide LAKE left and put the wall back: the river wakes up in front of you | yes: drawing a line that runs |
| 8 Last post, 5 | The way up a cliff is a flood | Send LAKE away, cut off a low spot, step in, let the high lake in, rise on your islet, shut the lake out | Fence the lake out: the box is dry, on top of a cliff | yes: rising while standing in water |

How weak are they? I let the computer press at random (400 games each, given up after 3000 presses). Median presses to solve: sheet 1: 1, 2: 52, 3: 123, 4: 726,
5: 774, 6: 32, 7: over 3000, 8: 296. **High Street has the best picture but only nine states: it can be solved by fumbling.** I tried five
versions with a second row and each had a short cut, because dry lines do not stop feet and a second row is a way round. A random search
(1.4 million tries, two and three rows) found no sheet that needs all three of its thoughts and has one solution.

## The toy (sheet 0)

Yes, a pleasure, for a few minutes. Best five seconds: one stroke rubs out the two thick pieces beside the lake, and the water runs through
half the land while HIGH stays dry behind its river. Second best: rub the thick piece nearest the spring: every bed beyond it stops, and the hill spills out through the gap.
It becomes less of a toy when LAKE and HIGH share a place, because then everything is one colour and nothing is left to spoil.

## What the numbers say

A program made random sheets and kept one for each different *set of necessary ideas* (35 s per line, 4x3 sheets, one seed: rough lower bounds,
good for comparing, not for quoting). "Deepest" is the longest shortest solution.

| Rule set, one movable line | idea sets | deepest |
|---|---|---|
| LAKE printed in place, as a pin in one spot (two movable lines: 30, 5) | 26 | 4 |
| LAKE can be dropped *anywhere*, pin | 10 | 1 |
| LAKE slides, pin | 48 | 5 |
| LAKE slides, word two spots wide | 69 | 11 |
| ... and springs | 136 | 7 (9 in a longer run) |
| ... and HIGH | 132 | 8 |
| ... and springs and HIGH | 205 | 9 |
| ... and WOOD, or WINTER, or a second LAKE, instead | 64, 61, 33 | 7, 5, 7 |
| LAKE slides, pin, and roads | 55 | 5 |
| Names slide but no line can be moved | not counted | 2 |

Random sheets with one good solution of three or more changes: word 2.4 %, pin 0.28 %. With two movable lines 0.5 %, with three 0.17 %.

## What surprised me

- **One movable line is the best number.** Each extra one makes good sheets three to five times rarer. "Only one, and it is already in use" is most of the thinking.
- **A name you can drop anywhere kills the game** (deepest solution: one change). A name that must slide past lines makes it.
- Making the name two spots wide, which I meant as a drawing matter, was worth more than any new noun: nine times as many good sheets.
- HIGH, dull alone (22 idea sets), is the best partner for LAKE, because it is the only thing that moves *you* when a line changes.
- "The same line back in the same place" as a real solution (sheets 3, 4, 7) came from the search. So did "the way up is a flood".
- WOOD bought nothing: joining two places removes obstacles instead of making them, so its sheets stay shallow.

## Tricks that solve everything

- **Bottle the word** (shut LAKE into a tiny room): a name two spots wide needs a room two spots wide. 17 % of the deeper random sheets need this trick, against 45 % with pins. It is now a puzzle point rather than a master key.
- **Diving bell** (carry a dry spot through a lake): in the open it costs three or four lines, along the frame three, in a corridor one spot wide two. With one line you can only stop where printed lines do the rest. By this count (not searched) even two are too many in a corridor.
- **Roads**: with two or more movable road pieces you can probably walk anywhere, piece by piece. I argued this and did not test it. I would leave roads out.
- What contains them all is the same cheap thing: one thick line per sheet, rarely two.

## What a newcomer would misread

- "I moved LAKE and nothing happened." True, and it is rule 1, but it feels like a broken button. Sheet 2 exists for this.
- A line looks like a wall, and it is one for water and names but not for feet. Sheet 1 teaches it only for river beds.
- "I am standing in the lake, why can I not wade one step further?" Rule 5 is the rule most likely to be called unfair.
- "Why does LAKE not fit in there?" One spot is too narrow. The dots show where the word can go, not why it cannot go elsewhere.
- On the land, high ground is drawn a little above its place on the paper, so the two pictures do not match exactly there.
- Is the fill foreseeable by eye? On these small sheets I think so: a closed shape fills. But the page also shows the outcome while you hover, so it no longer tests this. What cannot be hovered is the third step ahead, and that is where the thinking is.

## Points still left

Solver has a sheet that needs it, with one shortest solution:
1. A second lake is parted from the first by sending its name to the far end while you wait on an islet (6x1, 5 changes).
2. Two hills: cut your spot off one and join it to the other (4x2, 4 changes).
3. The hill can be fetched: join your low spot to it (4x3, 4 changes; the simple half of sheet 6).
4. Hill, lake and river at once, one line doing three jobs in turn (4x2, 7 changes; a spare finale).
5. Drying one spot after another across a lake with one line and printed corners (4x2, 6 to 8 changes; a bit repetitive).
6. Bottle the word: shut the lake into the one nook that is wide enough for its name.
7. Two names in one place: send one away first, so that only the other is left with you.
8. A river made to run for a moment, only to be stopped again behind you (found with pins, not yet redrawn with words).
9. WINTER freezes rivers (with springs 142 idea sets against 100, pins).
10. HERE, a name that is you: slide yourself across your own place, water or not (4x3 and 4x2, 4 to 6 changes).

I believe in, untested:
11. A name in a corridor blocks another name, so the order of names matters.
12. Carrying a signpost on the land moves the name on the paper.
13. A line that parts a word in two (NOW and HERE). This breaks rule 2 and needs words with gaps between the letters.

## Verdict

As a *core* it is strong: small sheets, one line, one or two words, and answers that sound silly until you see them. The best puzzle is **Old mill**.
Would it carry five hours? **Not alone.** Eight points are here and about a dozen are left. I guess two to three hours before it repeats.
It runs dry in three places:
- **Same rhythm.** Nearly every deep solution is rub, slide, draw, step, rub, draw. The thoughts differ, the hands do not.
- **It does not grow.** 5x3 gave 10 changes at best where 4x3 gave 9; extra room mostly adds short cuts. All eight sheets fit in 4x3 or 5x1.
- **LAKE carries it.** HIGH helps, the other nouns barely did. Later chapters need words that change the *rules of moving* (WINTER, HERE), not more terrain.
