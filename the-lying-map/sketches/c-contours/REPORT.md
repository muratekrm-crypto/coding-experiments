# Sketch C, Contours: report

`index.html` opens from disk (`#drawer` adds eight more small sheets after the eighth). `node check.js` proves everything in under a second.
Played start to finish with a real mouse through Playwright, all 16 sheets, no console error. No person and no blind player has played it yet.

## The rules a player would say

1. A closed line lifts everything inside it by one step; a gap lets it sink back.
2. One line never holds up more than one step. (The exact form of 1: a place is as high as the *fewest* lines you must cross to leave the sheet.)
3. I ride on the ground I stand on, and I walk only on the level: I climb nothing and jump off nothing.
4. Water runs from its spring over everything level or lower. In it I float and cannot walk.
5. Brown lines are my ink, to rub out and draw again; black lines are printed.

Five sentences. The hope was one. Sentence 2 is not a free consequence of 1, whatever its elegance: a newcomer who believes 1 literally will expect
a ring inside a ring to lift twice even where they share a side, and it does not.

## The sheets

"Proven" means: every layout of the ink and every place you can stand was searched, and with the point forbidden the letterbox cannot be reached.

| | Point | Solution in words | Tempting wrong answer | Changes, ways | Proven |
|---|---|---|---|---|---|
| 1 The Long Valley | A line far away lifts the ground under my feet | Close the valley's open end; walk across | Draw next to the postie: nothing moves | 1, 7 | yes |
| 2 Over the Ridge | The same line is my way up and my way down | Close one bay, ride up, cross, close the other, ride down | Ride up, cross, and stand above the letterbox | 4, 1 | yes |
| 3 Steep Ground | To go higher at a cliff's edge, first raise the ground at its foot | Close the room beside the summit *and* the nook below the cliff | Close the room only: fenced all round, and it does not rise | 2, 2 | yes |
| 4 Little Summit | One line in one place lifts me twice; where I stand decides what it lifts | Open, step in, close, walk round, open, step in, close | Ride up once, then hunt for a second line | 4, 2 | yes |
| 5 The Wet Valley | Water rises with the ground it springs from | Same map as sheet 1 plus a spring: close at the neck, spring outside | Close it as on sheet 1: the lake comes up too and drowns the letterbox | 1, 1 | yes |
| 6 Two Ridges | A line is not a wall; the gap itself must become a hill | One line on each side of the gap; half the land falls dry | One line across, like a gate: the water ignores it | 2, 2 | yes |
| 7 The High Lake | A line round both of us keeps nothing apart: its ink is free | Break the great shore, everything sinks a step, bridge with that line | Take the letterbox's own line: the bridge stands, the letterbox drowns | 2, 1 | yes |
| 8 The Long Dam | The dam can do without its last room for a moment | Let the flood in, cut the room off, step in dry, take the line back out | Never touch the only line, because touching it floods the world | 4, 1 | yes |

## The toy

Yes, it is a pleasure, more than I expected of plain rectangles. **Best five seconds:** one rub on the long dam; it slumps, the sea runs across the
paper and the fields in the same half second, and the postie ends up bobbing in a rubber ring. Second best: drag a square round your own feet and
pop up on a pillar. It palls after some minutes: everything you can make is a flat-topped block. Real slopes and curves would help the look, not the depth.

## What I tried and dropped

- **Climbing one step:** kills the game. Since no line holds more than one step, no two neighbouring places ever differ by two, so everything is
  climbable. With it, sheets 1 to 4 and 8 need no change of the map at all.
- **Hopping down:** only sheet 2 suffers (4 changes become 1); the other seven keep their length. Worth reconsidering, because "why can't he
  just jump?" is a fair question. The price is every point about being let down, and the guarantee below.
- **Counting every loop:** a line across a hill would then raise both halves. Absurd on sight.
- **Hollows:** with lines that only lift, no place can be lower than all its surroundings, so water can never be *held*, only run off or be
  stood clear of. A second, toothed ring that lowers would allow lakes and costs a sentence. I reasoned about it and did not build it.

## What surprised me

- **Sheet 4 was found by the search**, not by me. I did not expect one stroke to move a chain of rooms at once, nor an elevator with one button.
- **Sheet 8's solution** came from the search too: random maps with one line kept producing "let the flood in on purpose".
- **The same map twice:** sheet 1 has seven solutions. Add one spring and exactly one is left.
- **Sheet 7 leaked.** The first version let you rob the letterbox's hill, cross, then rob your own old hill to pay it back (4 changes). It is
  better than a leak: closed on sheet 7, kept in the drawer as *Give It Back*.
- **Nobody can be trapped, by rule and not by care.** Every change can be undone from where it leaves you and level walking works both ways;
  `check.js` tests this on every state it reaches.
- **Water is only ever an obstacle, never a tool.** 400,000 random maps with one line gave just 130 puzzles where a spring must rise, and in the
  four I looked at it rose only because it stood on ground I had to lift anyway.

## Tricks that solve everything

| Trick | Ink it needs (searched) | Contained by |
|---|---|---|
| A step of your own against any cliff | 3 lines (2 are not enough) | at most 2 free lines, or cliffs without nooks |
| The same on ground two steps steep | 5 (4 are not enough) | steepness is a natural wall |
| Crawling over open water on your own hill | 6 (5 are not enough), 14 changes for two cells | never that much ink |

They can be contained, but only by starving the player: **every sheet here has one or two lines of ink.** That is elegant in a small set and a
straitjacket for a long game, because more ink always means the first trick. Also, on sheets solved by a single press (1 and 5) sweeping the pen
along the map finds the answer, since the preview shows it. From two changes on, sweeping stops working.

## The three questions

- **Can you foresee every height by eye?** Yes up to two steps, which is all these sheets use: look for the leak. With three nested rings that share
  sides you must count crossings, and I no longer trust my own eye. The preview and the height colours carry the rest.
- **Is "is this loop closed?" always clear?** Yes. Gaps are a whole edge wide and the paper has a margin beyond the last edge. What is *not* always
  clear is whether a loop that is closed will *lift*; see below.
- **Is there more than "make a step here, then move it there"?** Yes. Only sheet 2 is that. But it is also the trick that solves everything, so a
  designer is forever fencing it out.

## What a newcomer will misread

- **"I closed a ring round myself, why didn't it count?"** The one serious flaw. It happens whenever the ring borrows a side from a line that already
  holds a step. Sheet 3 is built to teach it, and the preview shows no arrows, but the moment exists.
- Taking a line for a fence, for people or water. An open line on the land is only paint. Sheets 1 and 6 correct it.
- Not trying to walk across a black line between two rooms of equal height. It is passable and looks like an obstacle.
- Taking the edge of the sheet for a line. It is not one; the ridges have ink along the edge for that reason.

## Points still left

Built and solved by `check.js`, each on a tiny sheet in the drawer. In all but the last, no sheet above makes the same point:

1. *Between Equals*: the line between two rooms of one height holds nothing up; it is free ink.
2. *Raise the Letterbox*: lift it out of the water to me instead of going to it.
3. *Lower the Summit*: take the ground round the summit away and the summit, untouched, comes down to me.
4. *Sink the Spring*: I cannot keep the water out, but I can lower the place it comes from.
5. *The Same Fence*: between two shores one line closes a long hill as cheaply as a short one, if I dare to float for a moment.
6. *Not Together*: if the letterbox rises with me it is no nearer; lift only one of us.
7. *Give It Back*: once I stand on the bridge, the hill I came from is only ink.
8. *Leaving the Dam*: the dam does not need the piece I stand on. (Close kin of sheet 8; half a point.)

Beyond these I have no list. I sorted some 200,000 random one-line puzzles with a single solution by what happens at each change: 41 patterns
on dry land, 161 with water. Those I looked at were mostly the points above, chained. Longer is easy to generate; *different* is not.

## Verdict

As a rule it is beautiful, and the moment the ground jumps sells itself. It is deeper than I feared: about fifteen real points from five sentences,
several of them ("break the shore", "let the flood in") proper reversals. **It would not carry five hours.** It would carry one, perhaps one and a
half. It runs dry because there is one verb and one quantity, because ink must stay at one or two lines, and because water only ever hinders.
Best use if it does not win: one chapter, dry half then wet half, with sheets 4, 5, 7 and 8 as they stand. If it should win, it needs a third
thing that *wants* height or water (a boat, a mill, something that rolls), and that is a new sentence I have not tested.
