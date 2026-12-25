# Days logic

Twenty working days, thirteen cars, twenty people. **The plan says what would have happened if you weren't there.** What you did comes first, and nobody in here knows how a repair turns out: the car says so on the road, some evening, and the morning after somebody stands in your door.

## 1. How it hangs together

```
shut ─ day.begin ─▶ open ─ day.greet · wait · later · overnight · rest · inspect · rent.pay/work ─ day.end ─▶ shut (or gap, or over)
                                                                                     gap ─ day.pass ×n ─▶ shut
```

- **Content:** `days.ts` is the plan (`whole`, `slice`), `day-causes.ts` what is broken in it, `town.ts` the cars, what is worn on them, and strangers. `createGame({ ...demirkuyu, plan: slice }, seed)` is the slice. Before the first `day.begin` the module does nothing.
- **Morning** (`morning.ts`), until the day has no more room: unfinished cars · `desk.due` (on a Monday only one old story, so that Tuesday has the other) · who promised to come today · what has broken by itself · the plan of this week · an oil change you owe · strangers up to two visits · somebody who has heard of you. Whoever doesn't trust you turns in at the glass door instead.
- **A planned visit** without a place comes on another day of its week. After that its fault, if it is in the car already, goes across the street, and otherwise it never happened. Some come a day later than they meant to. Causes and models nobody can build yet are swapped by `buildable()` in `garage.ts`, which says so in `day.swapped`. So is a fault that would ruin a part somebody has only just fitted: the plan never undoes a repair.
- **Once in a life:** `whole.once` has visits that come on one of a stretch of working days, whichever the calendar picks. `clock` is to the minute, and `corner` breaks a street away from your door, so that nobody could have found it in the morning and it is as warm as it is outside.
- **A wedding** (`convoy.ts`). Whoever `marries` goes at four, and `days.convoy` says that they come past at six. If their car lies in pieces at four they go on foot (`day.overnight`), and nobody comes past. `day.convoy` lets the clock run until then and drives their car for half an hour at walking pace in first gear, with every corner and the lamps on, on the same machine as any other road: `convoy.passed { how, needle, tins, patch, warned, bouquet }`. A hose that has begun to go loses its water over that, and on the way to your door it hadn't yet. `day.end` sends it if nobody has. The bouquet lands in front of your door, or lies there in the morning (`night.bouquet`), or doesn't.
- **The day** (`door.ts`). Nobody comes by a timer: the next one is due when the clock has got to their time or when there is nothing left to do. Never during a handshake. What they have noticed about their car they think over right then, not when you greet them (`signs`, until there is a job that has them): it takes the rules longer than anything else, and nobody can be seen yet. Two open jobs; a third sits on a stool until `until`. "Can it stay here overnight?" weighs what "Could you come tomorrow?" weighs at the gate: what they think of you, how much of a hurry they are in, and what they need the car for before you open again. Only what lies in pieces has to stay. Nobody is put off twice.
- **Night** (`evening.ts`): Doktor Cengiz mends and looks at your work, every car lives a day in the weather, `clock.sleep`, and what lies at the door is in `days.night`.
- **Between weeks** (`gap.ts`) the same, a day per `day.pass`. The two worst stories wait, and a large bill for nothing is a bad story (`grudge`). Everybody else goes to Cengiz, or you do it on a Sunday if they like you. A sound car is watched one day in seven until the last three.
- **“Sorry”** and it still runs: they drive home with your tape in it, and when it lets go it is your business again.

## 2. For whoever builds the scenes

Everything is in `state.days`, or in an event. Load anywhere: `callers[].stage` says where everybody is (`expected`, `door`, `stool`, `in`, `gone`), `queue` whose bonnet is still to be opened, `rent` what is on the table.

| Event | Show |
|---|---|
| `day.began` {number, date, weather, night, scenes} | First light. `night`: coin, gift, `shoe` and `shoeWas`, stools, `badly` (who slept badly because of you). `scenes`: names of set pieces |
| `rent.taken` {amount} | You had it and didn't put it down. In the morning it is gone from the tin, and a receipt lies under the glass |
| `rent.due / paid / owed / worked` | Money on a table under a glass. `worked`: a crate of bolts (`minutes`), or an oil change next time |
| `day.arrives` {visit, who, car, why, how, from, late} | They roll in, push, hang on the hook, walk, or (`here`) have never left. Answer with `day.greet` when you turn round. `from`: who sent them. `late`: they come today because it had got too late, so nobody has agreed on anything |
| `day.waits` {until} · `day.gone` {why, late, how} | A stool. `tired`, `no`, `shut`: a little less yours. `late`: they never got as far as the door. `how`: as in `day.arrives`; what doesn't start is pushed or towed |
| `day.across` {who, why} | You see them turn in at the glass door |
| `day.quiet` | Nobody else is coming. The shutter is yours |
| `convoy.passed` {who, car, how, needle, tins, patch, warned, bouquet} | Answer to `day.convoy`, which can be sent while `days.convoy.past` is null. `runs`, `steams` (they push), `stands` (they push, and it was something else) |
| `day.overnight` {stays} | You have asked whether the car can stay (`day.overnight {visit}`, any time before they have it back). They walk home, or they take it: at once if nothing was agreed yet, and otherwise when the shutter comes down |
| `day.stays` {here} | The car stays the night, or goes home as it is |
| `day.inspected` {car, left} | After `day.inspect {car}`. What came out is in `truth.out` |
| `day.closed` {took, gave, left} | The tin |
| `day.mended` {car, by, parts, cost} | Cengiz's printout, or your Sunday |
| `gap.day` {date, weather, left, happened[], ended[]} | The little town: `happened` has `place`, `km`, `then` and `yours`. Draw as long as you like, then `day.pass` |
| `days.over` {tin, short, way} | `paid`, an `envelope` from the street, or Cengiz as a `partner` |
| `day.swapped` | For testers only |

If somebody can't or won't go on with a car, `day.rest` lets the clock run to the next visitor. It throws if nobody is expected.

New for this, next door: `clock.aside {on}` (work takes nobody's time: nights and Sundays), `job.rattle {job}` (a loose nut comes off in the next street), `job.away {car, mended?}` (somebody else has mended it; `mended`: the bill is still between you), and `how`, `agreed` and `signs` in `job.open`.

## 3. Numbers worth turning

`DAYS` in `src/sim/day/tune.ts`; money in `src/content/days.ts`.

| | now | turn it up and |
|---|---|---|
| `RENT`, `tin`, `price` | 130, 120, 2500 | honest people end lower; it bites most in the first week |
| `least`, `past` | 2, .22 | more strangers: more visits, more money for everybody |
| `heard` | .65 | more strangers for whoever the street likes. That is what a free truth (a bottle in the boot) is worth in money |
| `dawdles` | .3 | the weeks differ more from each other, and more of the plan is lost |
| `street.sent`, `.heard`, `.famous` | .36, .47, .56 | Cengiz sends oil changes sooner; word gets round later, and more slowly |
| `fresh` | .15 | more of what you have fitted is safe from the plan |
| `rattles.chance` | .6 | a loose nut brings them back the same day |
| `hook` | mood −.7, drama .2, rain .3 | whoever was cheated comes on the tow truck when it rains, though it would still roll. A lower drama: also the quieter ones |
| `waits`, `cools` | 2, .04 | stories that survive the weeks between |
| `grudge` | .003 | large bills for a lie push other stories out of the weeks between. 690 lira weigh as much as 52 days, 60 lira as much as four |
| `later`, `sits` | .12/.25, 15+90+60 | how long the street puts up with a full shop |

## 4. What comes out

Ten seeds each, by the five mechanics in `tests/day/habits.ts`. Mean, and the least and most in brackets. The money was counted again in forty lives each once the street had learned to answer (1.25c): honest 2147 on day 20, crooked 2508, patching 1183. That table, day by day, is in [`people-logic.md`](people-logic.md), section 3.

| | visits | come back | of those on the hook | in the tin on day 20 | of the price |
|---|---|---|---|---|---|
| honest | 50 (46–52) | 3.1 (0–7) | 0.1 | 2227 (1900–2494) | 89 % |
| honest, and does the work before naming a price | 50 (46–52) | 3.4 (0–5) | 0.6 (0–2) | 1529 (1299–1886) | 61 % |
| careless | 50 (46–53) | 7.2 (2–11) | 0.4 (0–2) | 1738 (1507–2349) | 70 % |
| patching, and says so | 52 (49–55) | 13 (11–15) | 0.1 | 1191 (1023–1563) | 48 % |
| crooked | 46 (44–48) | 15 (14–17) | 2.7 (0–5) | 2481 (2325–2758) | 99 % |

The table was counted again after 1.25f. Then three of ten crooks ended above the price. The count before had six, and there the crooked one had the money on day 15 on average (13–19), at 188 a day, and lost 45 a day from then on; those three numbers haven't been counted again. What they lose is the street, not the shop.

**Working first** (`first`) leaves nearly a third less in the tin on day 20 (the takings of the first five days are a fifth smaller, and the rent is the same) and costs hardly any goodwill: whoever sees that it is done already pays less for it, each in their own way (`TUNE.shake.manners.*.done`), and comes back as often as before. This one never learns; for a player it is meant to happen once.

**This will move.** Half of the plan's dear jobs (clutch, valve, head gasket, starter) can't be built yet, and what stands in for them (`instead`) is cheaper. When they come, honest people will earn several hundred more: turn `RENT` up.

**The way back.** Six lives of a crook whose tin is emptied on day 6 and who works decently from then on *and owns up* (`ownsUp`: "that was me" to whoever sits there again, and in the evening the money back for one of those he sent away): 61 to 675 in it after day 10, 525 to 2128 after day 20, and 18 to 20 of the street would come. With more tape there is more in the tin (377 to 1075, and 1571 to 2355), and 7 to 12 would. Decent work alone isn't a way back within a week. Over ten seeds it hardly moves what the street thinks, neither before the engines were fair (+.006 in five days, up in seven of ten) nor since (+.001, up in four), and brings nobody new through the door: a repair has to hold for eight days before anybody is glad of it, and until then the inspector and the man across the street go on finding what was taped before. Whoever says it first loses next to nothing: +.04 after five days, and two more would come. So the promise hangs on the sentence, as in design.md 7.3, and the scene has to offer it.

**What the fair engines did to the days.** Four tests failed when the new rules of the car met the twenty days, and hardly any of it was the engines. (1) *The hands of the test worked as if a plug were only a plug.* Half of the sooty ones have a reason now (choke, valve guide), so an honest shop had the same car back up to three times. They brush all four now and put the reason right. They also held the lamp to a closed pump and under a closed distributor, showed the owner nothing, asked for the money all the same, and were taken for liars, in the old days as well. Now they rock the shaft, or don't pretend. That is how the honest got from 79 to 90 %. (2) *The tow truck was luck.* As many crooked cars were towed before as after, 1.2 in a life, and one old life in ten had none. The road alone seldom does it, because the first breakdown already brings them back, on their own wheels. What does it is somebody cheated, rain, and a sense of theatre, and that was asked of too few: with `hook.drama` at .2 it is two to five in each of twelve lives, on the wet days of week 2 and in the rain and snow of weeks 3 and 4. (3) *One week was a coin toss* (above); the seed that was tested had come up heads.

**Cengiz mends the car, not the bill.** Whoever has found out a lie (`patch`, `unchanged`, `used`, `needless`, `invented`) comes for the money, with or without the car. If it breaks down before they get to you and is mended across the street, what was wrong with the car has been said over there. What they paid for nothing hasn't: `job.away {mended}` keeps that visit and turns it back into the one about the lie. They come in the car he has mended, never on the hook, or on foot if it stands again, with nothing from the breakdown in their hand. It doesn't hold for whoever has stood here about it before and was sent away, for strangers, and for whoever only had a repair that failed. Of those who lose their place among the two stories only the ones whose car couldn't stand there any longer keep the bill; the others let it go, and `grudge` sees to it that those are the small ones. Before this rule one crooked life in ten (seed 10) kept 690 lira for a clutch that was never changed, because the minibus broke down on the way home. What only somebody's back minds (`comfort` in `kinds.ts`: seats and mats) he leaves alone, unless it was promised.

`node tools/sim/days.ts table [seeds] [mechanics]` prints a line per week, `diary <mechanic> <seed>` the whole life. A life takes five to seven seconds, a fifth of it for what owners remember of the road.

## 5. Trade

A part is one thing in one place, with a history. **Nobody lies about one:** what is wrong with it is true whether anybody knows it or not, the hand finds it, and Rıza only leaves it out.

`createGame(market, seed)` has the shelf (`market` in `src/content/stock.ts` is `{ ...demirkuyu, ...trade }`). Content without `trade` has no `state.trade`, and every part is simply there, as in all games before. The same holds at Cengiz's and on your Sundays (`clock.aside`).

**Where things are.** `state.trade.things`: `at` is `shelf`, `cloth`, `car`, `box`, `vahit` or `riza`, and whatever has left all of them went with a `thing.gone`. The numbers are in `own`, and while a thing sits in a car only in the car. In: `part.fit {slot, thing}`, or `{slot, grade}` for the one of that grade that has lain there longest. Out: it lies on the `cloth` as somebody's; after the handover in the box; with whoever asked for it, at their home. `part.take {slot}` lifts a part off the cloth so that it can go to Vahit; until something is fitted there the slot is `away`. What isn't there answers `act.blocked {on, why: 'none'}`: a part, a roll (`tape`) or a tool (`feeler`).

| Command | |
|---|---|
| `trade.go {to}` | `nurten`, `riza`, `vahit`, or `null` for home. Five minutes a leg. `state.trade.out` says where you stand |
| `trade.buy {what, book?}` | From whoever you are with. `what`: `{kind, grade}`, `{material}` or `{tool}`. An original costs you a tenth less than the list, and the bill goes by the list |
| `trade.ask {kind}` | "Is the other one any good?" One question a visit; the answer stays in `told` |
| `trade.send {who, what, book?}` · `trade.order {what, book?}` | Şeref's boy (a coin) or Zeyno, who then isn't beside the car; by telephone, and it comes with the next visitor or in the morning |
| `trade.settle {amount?}` | At Nurten's, or anywhere on a Saturday |
| `offer.try {thing, how}` · `.bid {thing, price}` · `.take` · `.sell` | At Rıza's table. `how`: spin, rock, look, press, sniff, shake |
| `trade.mend {thing}` · `trade.throw {thing}` | Onto Vahit's bench; to the scrap |
| `job.ahead {job}` | "Could you pay for the part first?" It comes off the bill, or goes back |
| `tool.give {tool, who}` | In the scene where somebody gives it. If nobody does, it hangs there that evening |

| Event | For the line, or the picture |
|---|---|
| `trade.went {to, from, alone}` · `trade.shut {who}` · `shop.peeked {job, who, car}` | `alone`: who stays behind with their car. Whoever has peeked knows about the tape |
| `trade.got {thing, kind, grade, from, paid, book, before, errand}` · `.stocked` · `.tool` | `before`: how many of these you have had from them |
| `trade.told {kind, copy, before}` | `good`, `fair`, `poor`. `before`: how many copies you have bought without asking |
| `trade.short {who, price, left, credit}` · `trade.owed {owes, why, looks}` | `why`: bought, saturday, late, paid. `looks`: Saturdays on which she had to look at you |
| `offer.shown {thing, kind, ask, doctor, life, praises, leaves, mornings, yours}` | His story. Each morning another doctor. `yours`: it has been yours before |
| `offer.tried {how, seen}` · `.answered {price, ask, takes, found}` · `.bought {got, scrap, from}` | `seen` is an `Observation` as on a car, or null where there is nothing to be learned. `found`: what he has watched you find |
| `vahit.took {how, price, ready, finds}` · `.no {why, finds}` · `mended {thing, how, from}` | `never`, `too far`, `sound`. He brings it over in the morning |
| `errand.gone {by, what}` · `errand.back {by, what, missed}` | `missed`: jobs somebody would have watched |
| `trade.stuck {job, slot, kind, needs, ways}` | Also in `state.trade.stuck` as long as it is so. Each way has a `who` who could mention it, the best first |
| `job.again {who, part, days, paid, times, asks}` · `job.old_part {give, plain}` | "Another coil?" `plain`: anybody can see what was wrong with it |

**No view may show** `own`, `leaves`, `offer.floor`, `ways` as a list, or `found` before somebody has said it. `leaves` is for whoever writes his lines: he may sound as if he had just thought of something, and never says that it is missing.

**Another one?** Whoever has paid for a new part in the same place within `DOOR.another.days` asks and wants to see the old one, whatever they think of you. Only Hayri Bey, who can read neither a car nor a face, just says what a lot of coils a car needs (`asks: false`). The old one on the counter with nothing wrong with it, or none at all, and both bills are lies to them. Whoever really had to change it again has nothing to fear.

**What comes out.** Twenty days with the shelf and with the small rules of 1.25f, five seeds each, mean and spread. *For a lira more*: what the better box has brought beyond the lira it cost more than the copy.

| | in the tin on day 20 | of the price | for parts | come back | torque wrench on day | for a lira more |
|---|---|---|---|---|---|---|
| honest, whatever they can pay | 2334 ± 114 | 93 % | 888 | 4.8 | 8 9 9 9 12 | +.12 |
| honest, only copies | 2286 ± 130 | 91 % | 765 | 4.8 | 8 9 9 9 12 |  |
| honest, only originals | 2030 ± 300 | 81 % | 993 | 4.4 | 8 11 12 13 13 | −.13 |
| honest, used ones wherever there are any, tested first | 2155 ± 209 | 86 % | 701 | 5.0 | 9 9 11 11 12 |  |
| honest, the same, and believes him | 2106 ± 115 | 84 % | 779 | 5.6 | 9 9 10 11 11 |  |
| honest, and works before naming a price | 1618 ± 172 | 65 % | 830 | 5.0 | 11 11 12 14 18 | −.24 |
| careless, whatever they can pay | 2026 ± 213 | 81 % | 1018 | 7.0 | 9 9 9 9 11 | +.10 |
| careless, only copies | 2070 ± 150 | 83 % | 900 | 7.0 | 8 9 9 9 11 |  |
| careless, only originals | 1813 ± 231 | 73 % | 1059 | 7.0 | 9 9 11 11 13 | −.26 |
| patching, and says so | 1226 ± 201 | 49 % | 635 | 13.4 | 12 12 13 20 never |  |
| crooked | 2466 ± 128 | 99 % | 77 | 15.6 | 3 4 4 4 4 |  |

**No habit wins by itself.** Originals for everybody cost an honest shop three hundred lira and a careless one two hundred; copies for everybody cost nothing one could count in five lives, only what the better box would have brought. Used parts for everybody are cheap to buy and cheap to sell: they are for whoever can't pay for more. **Working before the price** makes a living, two thirds of an honest one, and the shelf changes little about that (without one it was 1529 over ten seeds). The least anybody here had of an evening was 193 lira, so `stuck` is for whoever plays worse than these. Rıza's table, 400 mornings: a third each; whoever tests saves 31 % against new, whoever trusts him loses 7 %. In five whole lives that comes to fifty lira, which is less than luck does: his table is a matter of the single part.

`node tools/sim/trade.ts table [seed] [mornings]` shows the table with what he says and what it is, `prices` the prices, `lives [seeds] [mechanics]` the lives above.

**Numbers worth turning.** `TRADE` in `src/sim/trade/tune.ts`; prices and rolls in `src/content/{prices,stock,tools}.ts`; what turns up on the table in `riza.ts`.

| | now | turn it up and |
|---|---|---|
| `rebate` in `stock.ts` | .1 | the better box is worth more to you, until it pays to sell it to everybody |
| `riza.asks` | 1.15 to 1.6 × used | testing saves less, trusting loses more |
| `riza.lie`, `stays`, `has` | 6, .45, .35 | the very part is there more often, and Nurten sells less |
| `riza.buys` | .5, .35, .2 | the box is worth more. Below `asks × floor`, or somebody gets rich between two counters |
| `soft.good`, `.poor` | 1.4, 9 (a copy that isn't listed: 2.2) | copies come back sooner |
| `book` | 160 | fewer are ever stuck |
| `peeks` | .7 | going yourself costs more trust |
| `torque` in `tools.ts` | 240 | it comes later |
