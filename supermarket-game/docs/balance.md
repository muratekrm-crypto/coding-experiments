# Small Change: balance

Which numbers there are, what each does to a day, why some rules are not the obvious ones, and what is still uncertain. Every task that tunes something adds its part.

## Eyes and minds

The numbers are in `src/data/attention.ts` (what catches the eye), `minds.ts` (deciding, time, score, how many come), `kinds.ts` (who comes) and `wants.ts` (how much each group is needed or tempting). To try one:

```
node tools/lab-attention.mjs --only height,layout --days 12 --set points.notice=6.4
```

Every row of the lab is the same shop on the same days with the same people, who learn every evening where things are. Six days for a row are enough for a factor of 1.3; what is smaller needs 18.

### What a day is like

An average player at the till; the goal is that of `design.md` 9.

| Shop | People | Takings a day | Goal | Found of the list | Score |
| --- | --- | --- | --- | --- | --- |
| day 1, cartons emptied anywhere | 10 | ƒ28 | ƒ40 | 54 % | 76 |
| day 1, the same goods arranged with care | 10 | ƒ46 | ƒ40 | 90 % | 91 |
| day 2 | 12 | ƒ59 | ƒ50 | 88 % | 91 |
| day 12 | 40 | ƒ263 | ƒ210 | 85 % | 86 |
| 54 products, a good name | 59 | ƒ371 | ƒ430 | 73 % | 75 |

What becomes of somebody who wants a thing, by where its one slot of eight packets stands (grown-ups, twelve second days; `--only places`, held by `tests/sim/minds-places.test.ts`):

| It stands | Find it, first shop and the one after | As it should be | What the others say first |
| --- | --- | --- | --- |
| on the floor | 1 and 1 % | 0 to 5 | too low |
| at the knees | 20 and 22 % | 15 to 35 | too low |
| at the hips | 79 and 78 % | 60 to 80 | too few left |
| at eye level | 91 and 92 % | 85 to 100 | too few left |
| on the top board | 41 and 43 % | 30 to 50 | too high |
| at eye level in the darkest corner | 31 and 40 % | 0 to 45 | too dark |
| a single packet at eye level | 15 and 12 % | 0 to 45 | sold out |

Before, only a quarter to a third found it at eye level, because most people went on to the next shelf before they had looked along this one.

A careless layout earns ƒ144 a day, a thoughtful one with the same goods ƒ303: 2.1 times as much (goal 1.6 to 2.2). A player who serves badly loses more than one who arranges badly (ƒ84): people put everything down and go.

### What each number does

| Turn this | And this happens | Measured |
| --- | --- | --- |
| `height` | tea by board, from the floor up; children see the other way round | 1, 1.65, 2.6, 2.7, 2 times as much sold as on the floor; chews to children 63, 49, 11, 10 |
| `lightSteps` | goods without a lamp are overlooked | no lamp 0.54, a lamp 2 m away 0.89 |
| `order` | gaps and goods at the back | half full, front rows gone 0.75; a few left 0.52, at the back 0.46 |
| `facings` | one slot, two, four | 0.79, 1, 1.06 |
| `displays` | the end of an aisle against its long side | 1.9 |
| `doorway` | tempting goods right behind the door, and two metres further in | 1 and 1.4 over 36 days (six are not enough here: 0.96 to 1.5) |
| `pairing` | biscuits with the tea in another corner, and right above them | 1 and 1.42; "because of the tea" 117 and 314 in 18 days |
| `appetite.jumble` | tea among coffee and cereal, and among crisps, fish and soup | 1 and 0.93 |
| `points.notice`, `points.sought` | how strict eyes are. Lower: everything is found anywhere. Higher: even good places fail | 5.8 and 3 |
| `points.closer` | how much more somebody sees who stands there and looks for just this: the first number lifts all places, `row` and `lamp` say how much a long row and good light still matter to them | 1.66, 0.25 and 0.95 |
| `seconds.looksOn` | how long they look on when they have fetched something: at 0.6 two looks fitted in instead of three, and one or two in a hundred left a glance too early | 1.5 |
| `lastSearches`, `lastWay` | what is still allowed after the closing hour: more, and the player stands at the till for half a minute with nobody there | 1 shelf, 1.5 m |
| `willing` | how fast sales fall with the price | at 0.8, 1, 1.15, 1.3, 1.5 of the fair price 430, 342, 257, 132, 48 sold in 18 days. Tea earns about the same from 1 to 1.2, but people carry the price out into the town |
| `lists`, `whims` | what they come for, and what they take besides | in the second week 5.9 things for ƒ6.72, ƒ1.91 of it not planned |
| `arrivals` | how many come: range × name × window × day of the week, never the date | see above |
| `arrivals.early`, `quiet`, `wave` | when they come: who waits before the sign is turned, how long the shop may stand empty, how close together a wave is. Longer `quiet.gap`: more time to stock shelves, and soon boredom. Shorter `wave.apart`: a queue, and people who give up | 8 s to the first bell, 30 s empty at most |

### Rules that are not the obvious ones

- **Points fade.** Otherwise everybody who stands long enough finds everything. For what somebody looks for right before them they do not fade, but three good looks add up and no more.
- **People look along a shelf to its end.** Whoever found one thing went off to fetch it, and the rest of the look was lost; now they come back to it, for at least three looks. Nice things that turn up meanwhile have to wait. Together with the closer look it brought those who find a thing at eye level from a third to nine in ten.
- **The reason is what would have helped,** not the weakest number. The weakest number may be the light, and a lamp there still change nothing. So one thing after another is put right in thought, and the reason is the one with which this person would have found it. If only two together would have done, it is the bigger one.
- **At eye level nothing is too low or too high** for a grown-up. It is the best board there is, and nobody should be told to move goods away from it.
- **A look counts only when they have found it** or have seen it in passing. Otherwise the same sheet says that many looked at the tea and that many looked for it in vain.
- **People know what a shelf is for from 8 m away,** and walk past if hardly any of it is what they want. Without that, a shop sorted into aisles did worse than a jumble.
- **Whoever stops looks along the whole shelf and those beside it.**
- **Nobody calls a fair price dear.** Whoever would not pay it for a treat walks past. Before, one in three took things down and put them back at a fair price, and no player could have known why.
- **Things that belong to something they have or want** are worth a little more to people. That is what makes a pair visible within a day.
- **A place that is taken:** something else first, then back, then `crowded`. **An aisle too narrow for a pram:** they come up to it, look in, and say so.
- **A shop is full** at 2.2 m² of floor for each. More people only stood in each other's way. A shop of 48 m² takes about 50 people a day at one till; growing means more floor.
- **At the door** those inside come out first. The others stand in line beside it, along the house, so that the way out stays free, and go in one after the other: against one who comes out after 4 s, against two after 15 more. A pram needs the whole door, and lets others past meanwhile. Whoever does not get on in the door steps back. Before that, two crowds of ten blocked one door until evening in three of four trials, and in the biggest shop five of 150 people a day never got in. Now one or two of 150 walk on instead. People walk on after 14 s before a packed shop, after 40 s in line.
- **Whoever is stuck on the way out** goes back a step and lets the other one past, after half a minute folds the pram up, and in the end squeezes past sideways. Two or three prams wedged in one corner stayed there until night, and so did everybody behind a player who stood in the only door: then the day never ended.
- **Nobody tries the door for ever.** Whoever did not get through it in five tries walks on, or pays for what they have. For a player who stands about there nobody steps back.
- **Which door, which till:** the one where it will be over soonest, with everybody counted who is on the way there. Everybody at the nearest one meant 17 people at one till, and nobody at the next.
- **A visit gets longer by fuller baskets, not longer lists.** With long lists people spent half the day in the shop.
- **After the bell** whoever has something takes what is right before them and goes to pay; whoever has nothing has one more look and goes. Nobody is pushed out, and nobody runs. In the shop of the second week the last one is out after about 95 s, and nearly all the time somebody stands at the till: over 14 days and twelve seeds nobody stood there for 4.5 s at a stretch on an ordinary evening and for 15 s on the worst one (before: 21 to 64 s on the worst). `tooQuiet()` in `tools/bots/verdicts.ts` holds it to that.
- **Something beside the counter** moves the place of the customer a little. Then the till did not know those with a pram any more, and they stood in front of it until their patience ran out. Now they are served, and if there is no room at all they say that the aisle is too narrow, not that the line is too long.

### When the day sheet says that something helped

Two counts differ if the distance for each person is 1.6 times (looks) or 2 times (sales) what chance makes of it, and if at least four people came in on both days (`CERTAIN`, `FEW_PEOPLE` in `src/sim/systems/changes.ts`). With 1.6 for both, days on which nothing was touched showed a difference in looks for 9 % of the goods and in sales for 20 %, because a basket often holds two of a thing. If the numbers differ by less, the sheet says that it may be chance.

### Not certain

- **Day 1** earns ƒ20 to ƒ28 if the player only empties cartons. That is a strong lesson for day 2, and perhaps a poor first evening.
- **Week eight** was played with stand-ins for the groups that have no products yet: ƒ11 for each of 150 people, 70 to 75 % of the list found, one in ten things missed because the purse was empty. To be looked at again with the real goods.
- **Prams in a long line** no longer wedge each other for good. They did on Sundays with ten people in line, in the dead end behind the low shelf: its way out is a metre wide, two or three prams wanted in and one out, and none of them could turn. A pram that has not got a metre further for four seconds now tips up on its back wheels and is no wider than its parent until it is through (`tipUp` in `src/sim/nav/mover.ts`, `tests/sim/nav-room.test.ts`). Where a careless keeper puts a piece of furniture into the line before the till it is still tight: whoever is first is kept from the counter for some seconds there, for more than half a minute on one of 504 days.
- **Too low** is still what most people say in all three kinds of shop, also in the expert's (8 % of the list): with forty products something has to stand below.
- **Schoolchildren** bring ƒ1.50 each and fill the shop twice a day. Their number (`share`) is chosen by feeling.

## The ladder: what there is to buy, and when

`design.md` 9 promises two or three worthwhile things in reach at any moment. The first prices could not keep that: with everything the first year offers for ƒ16,300, a player with exactly the takings of `design.md` 9 has about ƒ6,000 to spend, and would have had the bakery on day 55 instead of day 30 and the corner house never. So the prices follow from the calendar now, not the other way round.

The plan stands in `tools/lib/ladder.mjs`: all 38 lines with a fee, ten rooms, 24 tools, the furniture, each with its day and price. `node tools/ladder.mjs` plays 56 days of arithmetic on it and says who has what when. `tests/tools/ladder.test.mjs` holds the data against it, so **whoever adds a line, a room or a piece of furniture takes day and price from there, or changes the plan and looks at what it does to everybody else.**

What it rests on:

- **Every department brings its first piece of furniture,** and the fee covers it: Ivo's mended fridge, Otto's display case, Agnes' scale and trays, Fizz's crates, the paper stand, the chest with ice, the oven, the chilled counter. The new department stands in the shop the next morning and can be used. Its other lines need places on shelves, which cost extra.
- **A place on a shelf costs about ƒ2.20** (a wall shelf ƒ22, ten places), 2.5 places for each product. Before it was ƒ4.50, and shelves ate up what lines and rooms should have had.
- **From the first evening on there is a choice:** two lines (ƒ10, ƒ15), shelves, a lamp. Dot leaves ƒ400, and ƒ360 of it used to lie idle until day 4.
- **The tailor's shop costs ƒ100,** a day and a half of what is left over on day 14, because 48 m² are full at fifty people a day and everything stands still without it.
- Lines that belong to a person come in the week of that person (`cast.md`): Pia's stove 22, fine pantry 36, cheeses 43.

| | Poor (55 %) | 70 % | 85 % | As designed | Good (130 %) |
| --- | --- | --- | --- | --- | --- |
| Sweets, day 10 | 17 | 12 | 11 | 11 | 11 |
| Tailor's shop, day 14 | 32 | 25 | 20 | 24 | 19 |
| Produce, day 15 | 25 | 17 | 15 | 17 | 15 |
| Frozen, day 22 | 34 | 27 | 33 | 27 | 22 |
| Bakery, day 30 | 54 | 46 | 40 | 34 | 31 |
| Deli and fish, day 36 | never | 48 | 41 | 37 | 38 |
| Corner house, day 33 | never | 54 | 47 | 40 | 34 |
| Imports, day 51 | never | 51 | 52 | 52 | 51 |
| Part of everything in the first year | 24 % | 45 % | 65 % | 86 % | 100 % |
| Longest without anything new | 6 days | 5 | 4 | 2 | 5 |

The percentages are takings against those of `design.md` 9. Margin 32.5 % after waste, wages of up to six people, rent by floor area, and two days of goods bound for every florin that takings grow. It is arithmetic: whether a real shop earns that much is for `tools/bots.mjs` to say.

**What the bots make of it** (`node tools/bots.mjs --days 21 --seeds 3`, goods of the slice only; in brackets the same with people who did not look to the end of a shelf and an average player who did not read the day sheet):

| | Careless | Average | Expert |
| --- | --- | --- | --- |
| Baking, soups and sauces | day 3 | day 2 | day 1 |
| All lines of the slice | day 14 | day 13 | day 12 |
| After that nothing new for | 3 to 5 days | 4 to 5 days | 4 days |
| Tailor's shop | one of three, day 20 | day 18 or 19 | day 17 |
| Day 6: people, takings | 20, ƒ38 (19, ƒ33) | 24, ƒ121 (22, ƒ56) | 28, ƒ174 (29, ƒ176) |
| Day 13 | 29, ƒ74 (29, ƒ60) | 38, ƒ227 (38, ƒ148) | 46, ƒ269 (45, ƒ271) |
| Day 20 | 41, ƒ69 (37, ƒ63) | 45, ƒ236 (42, ƒ163) | 48, ƒ270 (47, ƒ288) |
| Went without, of the list | 66 % (74 %) | 21 % (54 %) | 21 % (25 %) |
| of it because it was too low | 31 % (24 %) | 5 % (26 %) | 8 % (11 %) |

- **The average player reads the day sheet** and puts the first thing right that people looked for in vain: one move a morning, if height, light or its neighbours were to blame. Without that they earn ƒ84, ƒ187 and ƒ206 on days 6, 13 and 20, and 33 % of the list is not found. So about half of the gain comes from people who look to the end, and the other half from the sheet.
- The first week is alive: something new on five of the first six days. Nobody stands before an empty page on the first evening.
- A few quiet days follow when all lines are there, because those between (dairy on day 3, pots, produce) do not exist yet. The average player has ƒ220 to ƒ265 lying idle from day 3 to day 5: that is the money for the fridge.
- Four of twelve careless players are below nothing on a rent day (seven before), always with a warning in the forecast. A shop that sells for ƒ50 a day and pays ƒ60 rent a week has no room for any mistake. That is for C18.

**The one till** (days 6, 13 and 20; three seeds each):

| | Average | Expert |
| --- | --- | --- |
| Things in a basket | 5.4, 5.3, 4.7 | 5.1, 5, 4.7 |
| Somebody at the counter, of the time the shop is open | 44, 65, 68 % | 42, 61, 66 % |
| Longest line, those being served counted | 4, 8, 10 | 6, 8, 9 |
| Left the line, all 21 days | 3 of 1711, none before day 14 | 1 of 1849, none before day 14 |

So one player alone can serve this shop beyond day 14. It gets tight on Sundays, when as many come in half the hours: up to eleven in line, and the few who give up do it there.

## Weeks on end

Three players without graphics (`tools/bots.mjs`): one careless, one average, one expert, who walk, reach and see as the game lets a player. Four seeds of 28 days, unless it says otherwise:

```
node tools/bots.mjs --days 28 --seeds 4
node tools/bots.mjs --days 1 --seeds 12 --layout 0
node tools/bots.mjs --days 14 --seeds 3 --who average,expert --markup=20 --layout 0
```

These figures are from before the ladder, with the tailor's shop at ƒ400 and the first new line on day 3.

They are only as clever as they were written: they hire nobody, and spend only a part (0.6 to 0.9) of what is left after the bills they expect. A player who thinks can do better, so takings are a guide and no proof.

| Day | Goal: people, takings | Careless | Average | Expert |
| --- | --- | --- | --- | --- |
| 1 | 10, ƒ40 | 10, ƒ20 | 10, ƒ18 | 10, ƒ32 |
| 6 | 20, ƒ98 | 14, ƒ19 | 16, ƒ35 | 18, ƒ85 |
| 13 | 36, ƒ213 | 28, ƒ53 | 38, ƒ149 | 42, ƒ254 |
| 20 | 54, ƒ397 | 37, ƒ61 | 42, ƒ177 | 48, ƒ266 |
| 27 | 72, ƒ592 | 37, ƒ24 | 47, ƒ195 | 48, ƒ258 |

- **Day 1** brings ƒ13 to ƒ25 to the careless and average, ƒ23 to ƒ37 to the expert (twelve seeds each). Most of what people went without was too low, too few on the shelf, or, for the expert, too high.
- **Something to look forward to:** on days 1 to 3 there are fewer than two things in reach that would help, on day 1 none, with about ƒ360 free. The first line is offered for the evening of day 3. Afterwards it is two or more on 13 of 28 days, and hardly ever from day 14 on.
- **From the third week on it stands still.** Fewer than 50 people a day, and everybody saves for the tailor's shop (ƒ400). Nobody had it by day 28, though the experts were within a day or two. Nothing new comes for eight or nine days meanwhile, which is 114 minutes of play for the average player and 173 for the expert. That the one till and the 48 m² set the limit is likely (see above), not shown: only 2 to 3 % of wishes failed in the crowd.
- **The careless go broke** in all four seeds, on day 14 or 21, always with a warning in the forecast before. They come up for a day or two and are below nothing again on day 28: less money, emptier shelves, fewer things sold.
- **A good name** starts at 45 and is about 53 after two weeks and 59 after four; for the expert 56 and 64. That is half a point to 0.7 a day. It rises for the careless too (52), although four of five wishes in their shop fail.
- **Mark-ups** over 14 days (profit before what is invested; share of wishes given up as too dear; name on day 14; three seeds):

| Mark-up on the recommended prices | Average | Expert |
| --- | --- | --- |
| -10 % | ƒ78, 0 %, 53 | ƒ279, 0 %, 57 |
| 0 | ƒ133, 0 %, 53 | ƒ407, 1 %, 56 |
| 10 % | ƒ168, 5 %, 51 | ƒ487, 8 %, 54 |
| 20 % | ƒ153, 11 %, 49 | ƒ469, 18 %, 52 |
| 30 % | ƒ111, 23 %, 46 | ƒ340, 34 %, 48 |

  Ten percent more is the best for two weeks, and costs two points of the name. Whether the lost name costs more later has not been played.
- **Layout** from careless to expert in the shop of the second week: 1.70 (goal 1.6 to 2.2; 1.46 before people looked along a shelf to its end), from the places of goods alone 1.08. The lab, which compares two layouts and nothing else, says 2.1.
