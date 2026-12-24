# Days logic

Twenty working days, thirteen cars, twenty people. **The plan says what would have happened if you weren't there.** What you did comes first, and nobody in here knows how a repair turns out: the car says so on the road, some evening, and the morning after somebody stands in your door.

## 1. How it hangs together

```
shut ─ day.begin ─▶ open ─ day.greet · wait · later · rest · inspect · rent.pay/work ─ day.end ─▶ shut (or gap, or over)
                                                                                     gap ─ day.pass ×n ─▶ shut
```

- **Content:** `days.ts` is the plan (`whole`, `slice`), `day-causes.ts` what is broken in it, `town.ts` the cars, what is worn on them, and strangers. `createGame({ ...demirkuyu, plan: slice }, seed)` is the slice. Before the first `day.begin` the module does nothing.
- **Morning** (`morning.ts`), until the day has no more room: unfinished cars · `desk.due` (on a Monday only one old story, so that Tuesday has the other) · who promised to come today · what has broken by itself · the plan of this week · an oil change you owe · strangers up to two visits · somebody who has heard of you. Whoever doesn't trust you turns in at the glass door instead.
- **A planned visit** without a place comes on another day of its week. After that its fault, if it is in the car already, goes across the street, and otherwise it never happened. Some come a day later than they meant to. Causes and models nobody can build yet are swapped by `buildable()` in `garage.ts`, which says so in `day.swapped`. So is a fault that would ruin a part somebody has only just fitted: the plan never undoes a repair.
- **The day** (`door.ts`). Nobody comes by a timer: the next one is due when the clock has got to their time or when there is nothing left to do. Never during a handshake. Two open jobs; a third sits on a stool until `until`.
- **Night** (`evening.ts`): Doktor Cengiz mends and looks at your work, every car lives a day in the weather, `clock.sleep`, and what lies at the door is in `days.night`.
- **Between weeks** (`gap.ts`) the same, a day per `day.pass`. The two worst stories wait. Everybody else goes to Cengiz, or you do it on a Sunday if they like you. A sound car is watched one day in seven until the last three.
- **“Sorry”** and it still runs: they drive home with your tape in it, and when it lets go it is your business again.

## 2. For whoever builds the scenes

Everything is in `state.days`, or in an event. Load anywhere: `callers[].stage` says where everybody is (`expected`, `door`, `stool`, `in`, `gone`), `queue` whose bonnet is still to be opened, `rent` what is on the table.

| Event | Show |
|---|---|
| `day.began` {number, date, weather, night, scenes} | First light. `night`: coin, gift, `shoe` and `shoeWas`, stools, `badly` (who slept badly because of you). `scenes`: names of set pieces |
| `rent.due / paid / owed / worked` | Money on a table under a glass. `worked`: a crate of bolts (`minutes`), or an oil change next time |
| `day.arrives` {visit, who, car, why, how, from} | They roll in, push, hang on the hook, walk, or (`here`) have never left. Answer with `day.greet` when you turn round. `from`: who sent them |
| `day.waits` {until} · `day.gone` {why, late} | A stool. `tired`, `no`, `shut`: a little less yours. `late`: they never got as far as the door |
| `day.across` {who, why} | You see them turn in at the glass door |
| `day.quiet` | Nobody else is coming. The shutter is yours |
| `day.stays` {here} | The car stays the night, or goes home as it is |
| `day.inspected` {car, left} | After `day.inspect {car}`. What came out is in `truth.out` |
| `day.closed` {took, gave, left} | The tin |
| `day.mended` {car, by, parts, cost} | Cengiz's printout, or your Sunday |
| `gap.day` {date, weather, left, happened[], ended[]} | The little town: `happened` has `place`, `km`, `then` and `yours`. Draw as long as you like, then `day.pass` |
| `days.over` {tin, short, way} | `paid`, an `envelope` from the street, or Cengiz as a `partner` |
| `day.swapped` | For testers only |

If somebody can't or won't go on with a car, `day.rest` lets the clock run to the next visitor. It throws if nobody is expected.

New for this, next door: `clock.aside {on}` (work takes nobody's time: nights and Sundays), `job.rattle {job}` (a loose nut comes off in the next street), `job.away {car}` (somebody else has mended it), and `how` and `agreed` in `job.open`.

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
| `hook` | mood −.7, drama .5, rain .3 | more of them come on the tow truck to make a point, though it would still roll |
| `waits`, `cools` | 2, .04 | stories that survive the weeks between |
| `later`, `sits` | .12/.25, 15+90+60 | how long the street puts up with a full shop |

## 4. What comes out

Ten seeds each, by the four mechanics in `tests/day/habits.ts`. Mean, and the least and most in brackets.

| | visits | come back | in the tin on day 20 | of the price |
|---|---|---|---|---|
| honest | 50 (46–52) | 3.1 (2–5) | 1987 (1704–2359) | 79 % |
| careless | 50 (47–52) | 6.9 (4–9) | 1488 (1220–1785) | 60 % |
| patching, and says so | 52 (48–54) | 10 (8–13) | 1113 (898–1273) | 45 % |
| crooked | 45 (43–48) | 15 (12–19) | 2651 (1934–3069) | 106 % |

The crooked one has the money on day 15 on average (13–17, and one of ten never). Up to then it was 186 a day, from then on it is 7. Seven of ten still end above the price: what they lose is the street, not the shop.

**This will move.** Half of the plan's dear jobs (clutch, valve, head gasket, starter) can't be built yet, and what stands in for them (`instead`) is cheaper. When they come, honest people will earn several hundred more: turn `RENT` up.

**The way back.** Six lives of a crook whose tin is emptied on day 6 and who is honest from then on: 88 to 489 in it after day 10, 638 to 1429 after day 20, and 15 to 18 of the street would still come. With more tape there is more in the tin, and 5 to 10 would. It is slow: on the morning of the inspection one or two more would come than on day 6, but a repair has to hold for eight days before anybody is glad of it, and until then the old stories still go round.

`node tools/sim/days.ts table [seeds] [mechanics]` prints a line per week, `diary <mechanic> <seed>` the whole life. A life takes five to seven seconds, a fifth of it for what owners remember of the road.
