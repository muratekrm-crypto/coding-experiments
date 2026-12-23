# Sketch A, "Stamps": report

Open `index.html`; run `node check.js` (0.1 s, every search exhaustive). `spare.js` holds six further sheets that are proven but not in the page.

## The rules, as a player would say them

1. What stands on the map stands in the land. Slips on a red pin can be moved; printed marks cannot.
2. Two hills in line, with nothing standing between them, are joined by a **ridge**. Two springs in line are joined by a **river**.
3. A ridge carries you over anything, but you get on and off only at a hill.
4. You cannot cross water or bare sand.
5. Beside a river, sand turns to grass.
6. A mark can be set down only on grass, and while it is in your hand the land has forgotten it.
7. Whatever changes under you, you stay on the spot: a rising ridge lifts you, a falling one sets you down on dry stone.

**Seven sentences and six exceptions**, counted honestly: (a) a ridge stops a river, a river does not stop a ridge; (b) the letterbox also "stands
between", and nothing can be set on it; (c) you cannot walk through a spring or a river, only be left standing in one; (d) one mark to a cell; (e) from a ridge you
cannot step sideways even onto a hill; (f) no diagonals. The page shows (b) to (e) by refusing; (a) and (f) have to be noticed. The step that made the set worth playing was rule 2: a mark alone is a key; marks that
**reach for their own kind** make every move act at a distance, and make one mark mean something different in every row.

## The puzzles

"Proven" means: with that one thing forbidden, a search of every reachable position finds no answer at all.

| # | Sheet | Point | Solution in words | Tempting wrong answer | Proven |
|---|---|---|---|---|---|
| 1 | Good Fences | A wall hangs between two hills | Move the hill anywhere | None; it is the handshake | yes (trivially) |
| 2 | Small Island | A wall seen from its end is a road, and the hill can overtake you | Hill under your own feet, walk to the rock, hill to the far shore | Hill on the far shore first: a fine ridge that starts where you are not | yes |
| 3 | Two Shores | A hill *inside* a ridge is the way up, and the way down | Hill into the near end, walk, hill into the far end | Hill against the ridge like a ladder: the side is a cliff | yes |
| 4 | Four Fields | Stand where the next ridge will rise | Hill to your feet, walk to the crossing, swing the ridge under you, walk on, hill ahead | Walk to the end of the first ridge: a dead rock | yes |
| 5 | Long Water | A spring switches a ridge off and on, and you can be on the spot | Spring into the ridge, stand in the gap, spring out (you rise), walk, spring in (you sink beside the box) | Spring in the near gap: it sits on the only spot that could lift you | yes, all three steps |
| 6 | Lower Lake | Three places in the world to put anything, and a useless spring in one | Hill out, spring into its place, hill where the spring was, hill home | Clear the spring first: the only free place is under your feet, and the hill needs it | yes, one answer |
| 7 | Far Bank | The river that shuts you out keeps the grass alive | Walk out, dam it, stand on the dam, take the dam away: the river returns around you | Dam it and stroll over: the whole desert dies and strands you | yes |
| 8 | Dry Country | One river, used in turns | Plant the hill on the river's bank, swing the river to your feet, walk its grass to the rock, swing it back, ridge, bank, box | Swing the river first: the hill is in its bed, and then the bank it needed is gone | yes, one answer |

Changes of the map: 1, 2, 2, 3, 3, 4, 2, 3. Every multiple answer differs only in where the last mark comes to rest, except 5 (2 ways) and 7 (five places to dam).

## The toy

A pleasure with nothing to solve? I think so, but only I have tried it. The line does the work: you move one small slip and a wall runs right across the land. **Best five seconds:** lift
a spring; the river drains back to its other end and the desert dies cell by cell after it; swing the slip to another row and a new strip flowers. Second
best: drop a spring into a long ridge and watch all of it kneel. It is less than drawing would be: you place things, your hand makes no line.

## What surprised me

- **Small Island was a typing mistake.** I left one water cell between the rock and the shore. The solver answered "2", and the answer was better than mine.
- I built Long Water so that the spring would *let you down*. The search showed that the same spring is also the only way *up*.
- Four Fields, Lower Lake, Far Bank and Dry Country came out of the search (a hill-climber over sheets that scores few answers, few marks and needed ideas; Dry Country grew from a draft of mine), not out of my head.
- **A useless mark is a good mark.** The spring in Lower Lake joins nothing. It only takes up room, and it makes the hardest sheet.
- One hill set in a river stops it; then you can stand on the hill and take it away. "The river comes back around you" was a consequence of rule 7 nobody planned.

## Tricks that solve everything

| Trick | Found | State |
|---|---|---|
| Stepping stone: one hill crosses any narrow water, again and again | early, in my first rules | Closed by "only on grass" |
| Caterpillar: a spring is planted on the grass it makes itself, and crawls along its line across any desert | 96 to 98 % of 1,500 random desert sheets were solvable | Closed for **one** loose spring by "in the hand it is forgotten" (exhaustive on four test deserts). **Open for two**: they leapfrog, 9 changes for a desert 12 wide. Random sheets with one loose spring: now 55 % solvable with four meadow cells, 91 % with fourteen |
| River-bed walk: dam, stand, lift, dam the next cell | search | Open. Needs a loose hill and a river; one change a cell; goes only as far as the river |
| Hill under your own feet as the first move | sheets 2, 4, 6 (8 does it with the spring) | Open, and by sheet 6 a reflex |
| Too much grass | 14 meadow cells: 68 % of random lake sheets solvable, three in four of those in one change or none | Contained only by keeping sheets bare |

The last line is the real price. **The puzzles live on scarcity of standing room**, so the good sheets are nearly empty: sheets 2 to 6 offer only two to
eight first moves. That also makes them small. Up to its answer, sheets 2 to 6 have only 9 to 19 different positions; a stubborn player could solve them by poking.

## What a newcomer would misread

- **"I put the hill beside the ridge; why can't I step across?"** The likeliest "why didn't that count?". The page answers with a cliff face and footpaths, but it is a rule to be learnt, not common sense.
- A river cut by a hill dries on *both* sides, not just below the cut. Consistent with rule 2, wrong for anyone who knows rivers.
- One spring alone waters nothing. "But it is a spring" is a fair complaint. They may need to be called ponds, or wells.
- Diagonals never count, for lines, grass or feet. The square grid is part of the rules and cannot be hidden.
- On the land a ridge hides the strip behind it; the paper has to be read for that. (Good, in a way: it makes people look left.)
- **No blind player has tried it.** Everything in this section is my guess; I played it only through scripted mouse and keys.

## Is each mark only a key for one lock?

No, and this was the thing I watched for. From sheet 2 on, the same mark does different jobs in turn or from sheet to sheet (road, dam, ladder, lift, wedge,
obstacle), because what it does depends on everything in line with it. But a weaker form of the danger is there: with so few places, thinking
can shrink to "which of these four squares, in which order". The best sheets (4, 5, 7) avoid it because *where you stand* matters as much as where the mark goes.

## Points still left

Proven, with a sheet in `spare.js`:

1. **Hand over**: half a desert at a time; swing the river to the other side while you stand where both would pass. One spring, one printed spring, one answer.
2. **Bank**: grass a river made, far out in the sand, is somewhere to set a hill.
3. **Bloom**: the ridge that carries you dries the river you were going to; stop above its bed and let the ridge go.
4. **River end**: shorten the river, step round its end, let it grow past you.
5. **Corner**: one hill holds up two ridges, from the one place that looks both ways.
6. **Two hills** of your own need nothing printed: stand on one, send the other ahead.

Believed, not built:

7. Crossroads: two ridges that cross let you change from one to the other in mid-air.
8. The letterbox stands between: the thing you want is what breaks your line. (The search met sheets that need it.)
9. Take out the middle hill of three and the ridge does not even notice.
10. River-bed walk, once, on purpose.
11. No harmless place: every free field is in line with something, and one is in the shadow of a rock.
12. Two loose springs leapfrogging, once, on purpose. After that sheet, two loose springs are too free to use in a desert.

So 8 on the page + 6 proven + 6 believed: **about twenty points from two marks**, of which 14 are proven. A third kind (houses joined by roads that ridges *and* rivers cut) would add a chapter; I have not tried it.

## Verdict

Much better than "move the mark, open the lock", and I expected less. The rules are few, everything can be foreseen, and
the moment when the ground leaves and you are still there is the best thing in it. **It would not carry five hours.** Two marks give about twenty
points, which I guess at one and a half to two hours (not measured); after that sheets repeat "stand in line, swap the end" in new shapes. More kinds of mark would each cost two sentences.
It also gives up what the game promises: there is no pen, nothing is drawn, and it feels closer to a board game with a beautiful board than to a map.

**If it loses, keep three things:** marks that *reach for their own kind* (as a chapter: two peaks make a range); **you stay when the ground
goes**, which is worth stealing for any rule set; and the river that must come back for the grass.
