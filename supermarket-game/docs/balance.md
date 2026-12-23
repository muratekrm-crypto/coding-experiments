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
| day 1, cartons emptied anywhere | 10 | ƒ24 | ƒ40 | 40 % | 70 |
| day 1, the same goods arranged with care | 10 | ƒ44 | ƒ40 | 85 % | 87 |
| day 2 | 12 | ƒ58 | ƒ50 | 91 % | 91 |
| day 12 | 40 | ƒ263 | ƒ210 | 83 % | 85 |
| 54 products, a good name | 59 | ƒ378 | ƒ430 | 78 % | 77 |

A careless layout earns ƒ180 a day, a thoughtful one with the same goods ƒ316: 1.76 times as much. A player who serves badly loses more than one who arranges badly (ƒ81): people put everything down and go.

### What each number does

| Turn this | And this happens | Measured |
| --- | --- | --- |
| `height` | tea by board, from the floor up; children see the other way round | 29, 78, 110, 126, 89 sold; chews to children 18, 16, 3, 1 |
| `lightSteps` | goods without a lamp are overlooked | no lamp 0.36, a lamp 2 m away 0.8 |
| `order` | gaps and goods at the back | half full, front rows gone 0.82; a few left 0.39, at the back 0.21 |
| `facings` | one slot, two, four | 0.77, 1, 1.1 |
| `displays` | the end of an aisle against its long side | 2.1 |
| `doorway` | tempting goods right behind the door, and two metres further in | 1 and 1.4 over 36 days (six are not enough here: 0.96 to 1.5) |
| `pairing` | biscuits with the tea in another corner, and right above them | 1 and 1.27; "because of the tea" 52 and 112 |
| `appetite.jumble` | tea among coffee and cereal, and among crisps, fish and soup | 1 and 0.85 |
| `points.notice`, `points.sought` | how strict eyes are. Lower: everything is found anywhere. Higher: even good places fail | 5.8 and 3 |
| `willing` | how fast sales fall with the price | at 0.8, 1, 1.15, 1.3, 1.5 of the fair price 146, 125, 85, 39, 15 sold. Tea earns about the same from 1 to 1.2, but people carry the price out into the town |
| `lists`, `whims` | what they come for, and what they take besides | in the second week 5.9 things for ƒ6.53, ƒ1.97 of it not planned |
| `arrivals` | how many come: range × name × window × day of the week, never the date | see above |

### Rules that are not the obvious ones

- **Points fade.** Otherwise everybody who stands long enough finds everything. Whoever searches gets three good looks at a shelf, not more.
- **People know what a shelf is for from 8 m away,** and walk past if hardly any of it is what they want. Without that, a shop sorted into aisles did worse than a jumble.
- **Whoever stops looks along the whole shelf and those beside it.** Before, tea that had been moved to eye level was found by one of 24; now by all.
- **Nobody calls a fair price dear.** Whoever would not pay it for a treat walks past. Before, one in three took things down and put them back at a fair price, and no player could have known why.
- **Things that belong to something they have or want** are worth a little more to people. That is what makes a pair visible within a day.
- **A place that is taken:** something else first, then back, then `crowded`. **An aisle too narrow for a pram:** they come up to it, look in, and say so.
- **A shop is full** at 2.2 m² of floor for each. More people only stood in each other's way. A shop of 48 m² takes about 50 people a day at one till; growing means more floor.
- **At the door** those inside come out first. The others stand in line beside it, along the house, so that the way out stays free, and go in one after the other: against one who comes out after 4 s, against two after 15 more. A pram needs the whole door, and lets others past meanwhile. Whoever does not get on in the door steps back. Before that, two crowds of ten blocked one door until evening in three of four trials, and in the biggest shop five of 150 people a day never got in. Now one or two of 150 walk on instead. People walk on after 14 s before a packed shop, after 40 s in line.
- **Whoever is stuck on the way out** goes back a step and lets the other one past, after half a minute folds the pram up, and in the end squeezes past sideways. Two or three prams wedged in one corner stayed there until night, and so did everybody behind a player who stood in the only door: then the day never ended.
- **Nobody tries the door for ever.** Whoever did not get through it in five tries walks on, or pays for what they have. For a player who stands about there nobody steps back.
- **Which door, which till:** the one where it will be over soonest, with everybody counted who is on the way there. Everybody at the nearest one meant 17 people at one till, and nobody at the next.
- **A visit gets longer by fuller baskets, not longer lists.** With long lists people spent half the day in the shop.
- **After the bell** they fetch what they know the place of and look along two more shelves. The last one is out after 75 to 90 s, on the worst day after 137, and all but five to eight seconds of that somebody stands at the till.

### When the day sheet says that something helped

Two counts differ if the distance for each person is 1.6 times (looks) or 2 times (sales) what chance makes of it, and if at least four people came in on both days (`CERTAIN`, `FEW_PEOPLE` in `src/sim/systems/changes.ts`). With 1.6 for both, days on which nothing was touched showed a difference in looks for 9 % of the goods and in sales for 20 %, because a basket often holds two of a thing. If the numbers differ by less, the sheet says that it may be chance.

### Not certain

- **Day 1** earns ƒ24 if the player only empties cartons. That is a strong lesson for day 2, and perhaps a poor first evening.
- **Pairs** show less in sales (1.27) than in the event `shopper.paired`. The day sheet should count the event.
- **Week eight** was played with stand-ins for the groups that have no products yet: ƒ11 for each of 150 people, 70 to 75 % of the list found, one in ten things missed because the purse was empty. To be looked at again with the real goods.
- **Schoolchildren** bring ƒ1.50 each and fill the shop twice a day. Their number (`share`) is chosen by feeling.

## Weeks on end

Three players without graphics (`tools/bots.mjs`): one careless, one average, one expert, who walk, reach and see as the game lets a player. Four seeds of 28 days, unless it says otherwise:

```
node tools/bots.mjs --days 28 --seeds 4
node tools/bots.mjs --days 1 --seeds 12 --layout 0
node tools/bots.mjs --days 14 --seeds 3 --who average,expert --markup=20 --layout 0
```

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
- **Layout** from careless to expert in the shop of the second week: 1.44 (goal 1.6 to 2.2), from the places of goods alone 1.10.
