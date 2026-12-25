# Architecture

The rules live in `src/core`: pure TypeScript, no DOM, no Pixi, no wall clock, no `Math.random`. The picture and the sound show what the
rules say. A bot plays the same game without them, several thousand times faster.

## Data flow

```
mouse, keys, bots ──► game.do(command) ──► null, or why not
clock.onStep      ──► game.step(dt)
                          │   rules change the state; what happened waits in an outbox
                          ▼
view, sound, UI   ◄── game.events.on('shoved' | 'burst' | 'paid' | …)      once, after the step or command is over
every frame       ◄── game.state, live(), strain(), breath, moment, worth, goal, wall      read only
```

- **State** (`state.ts`) is plain JSON and all there is. What follows from it is never in it: `game.live(bus)` gives people, room, the
  numbers (`Sheet`) and the effects in force, worked out anew when something they hang on changes.
- **Same start + same commands and steps = same game**, to the last digit. The dice (`w.random`) decide who comes, never what bursts:
  each scream and burst carries its `cause`.
- **One clock.** `game.breath` is `{ bar, phase, period, exhale, air }`, a bar of 9/8. The phase never jumps. A new tempo waits for the next
  half of the breath. The audio engine and the soft bodies both take it from here.
- **A shove** goes `beginShove → (aim) → endShove`. Outcome = moment in the breath × hold × kind × opening × fill × parts, all in `shove.ts`.
- **Strain** = crowd + breath + fading shocks (each with its source) + leaning + what acts add. At 1 the bus screams for 0.6 s, then it
  bursts, unless a part holds it or the player pulls away; then a fifth of the load falls out at the back.
- **12 to 25 shoves a trip**, whatever the numbers: `planWalkOns` lets the rest walk on by itself. Those have season tickets and pay only
  for the squeeze. One shove moves `hands` parties of `bundle` people.

## What the view may and may not do

It may read everything, keep things of its own (springs, faces, coins in the air) and send commands. It may not change the state, decide
anything, or keep a second copy of a rule. Show progress with `bus.since` and the `seconds` of the `phase` event instead of timers.
Payloads of events are for reading. A new or loaded game tells nothing about how it came to be: build the picture from `state`, then listen.
Save on the `save` event. `tamper()` is for tests and the test hook. `KindId`, `PartId` and `OpeningId` type tables that must not miss any; for Act II there are
`DoughKindId`, `DoughPartId` and `DoughMoodId`, for Act IV `CityKindId`, `CityPartId`, `DistrictId`.

`state.bus` is the bus in the street; `game.bus` is the one under the hand, and events say which with `level`. In Act I they are the same.

## Folder map (`src/core`)

| | |
|---|---|
| `game.ts`, `index.ts` | The door to everything: `Game.start / load / save / do / step / events` and the getters |
| `state.ts`, `events.ts`, `commands.ts`, `content.ts` | The four vocabularies: what is, what happened, what one can do, what data looks like |
| `world.ts` | What every rule gets: state, data, live numbers, outbox. `rulebook.ts`: data by id, checked at the start |
| `breath.ts`, `shove.ts`, `strain.ts` | The toy |
| `boarding.ts`, `trip.ts`, `queue.ts`, `fares.ts` | Around it: walk-ons, phases, who comes, money |
| `effects.ts`, `sheet.ts`, `live.ts` | What parts and kinds do |
| `shop.ts`, `goals.ts` | The wall, milestones, the log of new things |
| `stops.ts`, `data/stops.ts` | Stops with a mood: when one comes, its rules, what one sees of it (`game.mood`), and the ten of them |
| `acts/` | `act.ts` the interface, `stop.ts` Act I, `change.ts` from act to act, `sketch.test.ts` toys of Acts II to IV |
| `acts/dough.ts`, `doughrules.ts`, `air.ts` | Act II: the act and what one sees of it (`game.belly`), what its parts, people and stops do, and how air moves in dough |
| `acts/inside.ts`, `insiderules.ts` | Act III: buses in buses, folding, who is where (`game.inside`); what its parts and stops do |
| `acts/city.ts`, `cityrules.ts` | Act IV: who lives where, folding, jams, the map and the end (`game.city`); the ten rules, and what its parts do |
| `data/` | `feel.ts` how the toy behaves, `act1.ts` to `act4.ts` kinds, parts, milestones (from `act2.ts` on also stops, and how it behaves: `AIR`; `FOLD`, `AROUND`, `KIT` …; `CITY`, `DISTRICTS`, `RULE`), `text.ts` to `text4.ts` |
| `save/` | Text with checksum and version; `state-shape.ts` reads it, `faults.ts` refuses what cannot be; `old/` saves as older versions wrote them |
| `play/` | `Player` (`think(see) → command`), `play()`, and an example, `SteadyHand`; `moods.ts`, `dough.ts`, `inside.ts` and `city.ts` what a sensible person does at a stop, with the dough, when they go in or come out, and in each district |

## The mechanic, and news in good time

**Haggling** (`shop.ts`, `FEEL.haggle`). `state.waited` counts *breaths with a shove of the player in them* since the last purchase, one a bar however many shoves there were (`heard`): patience
softens the mechanic, noise does not. After 26 of them the tags go down by a tenth, and by another for every 6 more, to 40 % at the least; a burst counts as 26, a parcel that is folded as one.
One burst takes the tags down by two steps at the most (`drop`), however low they would be by then. It only counts while the purse cannot pay for anything on the wall: whoever saves up on purpose waits for nothing. Each step is `haggled {share}`; `Offer.full` is the price before.

**Timing pays** (`flairOf` in `fares.ts`, `FEEL.flair`). Each perfect shove in a row from the second on adds to the star over the cab, 0.2 fares in Act I and 0.1 in Act II, five times at the most:
`Receipt.flair`, already in what the bus is worth. The longest row of the trip counts, so a later miss takes nothing away. The applause (`FEEL.applause`, by act) is smaller where flair pays.

**The drought guard** (`comes` in `goals.ts`, `FEEL.early`). Whoever has seen nothing new for 200 s of play (the last entry of `state.news`) meets what waits at up to 1.6 times as many people as they
have had. Only for what is new once and then stays: kinds, stops with a mood, tricks, the third level. Never for what hangs on the wall or for milestones. So `at`, `meet` and `third` in
the data are the *latest* time, and a view must take the event or the glance as its sign, never `best`. Who adds something that is new for the player asks `comes(w, at)`, and tells `news`.

## How to add

**A part.** An entry in `parts` of the act's data: price of each level (`more`: endless, each time that much dearer), `needs`, `shown` (when it
turns up), `slot` (an anchor of the bus art) and effects. They are in force once it is bought. The wall shows the four cheapest that are due.

**A kind of passenger.** An entry in `kinds`: people, room, fare, how often, `meet` (at a milestone, so that the road sign can promise it) and
effects. They are in force while one is aboard. It gets its first stop to itself. `kinds.test.ts` wants its promise.

**An effect.** `mod` changes a number (`with`: only while such a person is aboard). Others *happen*: `soothe`, `sigh`, `slick`, `tip`, when
one of the kind comes in, or `on: 'start' | { every: 5 } | { streak: 3 }`. Then `opening`, `charm`, `shout`, `hiccup`, `conductor`. For a
new one add a type to `Effect` and one object to `RULES`; its hooks are listed in `Rule`. No other file learns about it. Ids of parts and
kinds appear in data only.

**A stop with a mood.** An entry in `MOODS` (`data/stops.ts`): name, what to do in a few words (`about`, painted under the name), effects, and
its lines in `SAID`. Its rule is one object in `MOOD_RULES` (`stops.ts`), with the hooks of any effect and `tell`, which says what a glance
shows: the pot now, the `prize` that is not won yet, and what it hangs on. Bots play by the same glance: add how a sensible person answers it
in `play/moods.ts`. On the picture it is a `Scene` in `render/street/moods/scenes.ts`. It may only ever pay more: check with
`node tools/bots/report.mjs --moods all --act 1` (and `--act 2`), and play it in `tools/play/moods.mjs`. With `inside: true` it is for the stops in the belly; `until` ends one.

**An act.** One object of type `Act` in `acts/`, listed in `ACTS`, its own commands, events and effects in the unions beside it. It brings data,
state of its own and the `shape` that reads it, and hooks where it differs. Acts are layers: an earlier one stays in force.

| Act | State | Hooks |
|---|---|---|
| II Dough | pockets, air on its way out, the hand, places of the vents | `shoved` drags air in, `aboard` gives it room as `dead` load (nobody pays for it), `drags` tells `risk` beforehand, `strain`, `command` kneads, `faults`; conductors, groups and parts are data |
| III Inside | depth, the buses inside with what they fold, parcels that a burst left whole, those on the roof, the one that ticks, what the apprentice knows, how far the newcomer is | `buses` and `focus`, `command` dives, `kit` makes the bus inside one of Act I and not of Act III, `kinds` who has gone into it, `turn` its own list of stops, `fetch` takes loose people from around, `aboard` and `within` count those further in, `settle` pays at another desk, `leaves` / `gone` / `stands` fold, give back and save parcels, `strain` presses in, `bump(w, outer, 'inside', …)` |
| IV City | which district, who has stayed (`kept`, `settled`), who is at home, in the doorway or on the way back, folding and jams, the memory of the rules, how far the end is | `fetch` brings the rest of a giant, `bite` says how much of it goes in, `bounced` when nobody does, `limits` closes the windows and puts the crew out of force, `aboard` keeps them, `leaves` / `settle` / `gone` / `stands` count who comes back, `effects` the district's rule and that the apprentices fold, `roams` while nobody has said where to, `holds` the cord at the end, `faults` the census, `done` |

`ACTS` are all acts there are, and `SHOWN` (`acts/index.ts`) is how many of them the picture can show. The game that is played, `BOOK`, ends with
the last of those; `WHOLE` has them all, for bots and tests: `Game.start(seed, WHOLE)`. **Whoever has taught the picture an act raises `SHOWN`**;
saves of people who are past the end of Act I then go on into Act II with their next trip.

**A change of the state.** The compiler points at `state-shape.ts`. Raise `VERSION`, write a migration in `save.ts`, and keep a save of the version
before in `save/old`: the tests load and play all of them.

## Act II: what the picture must show

`game.belly` (type `Belly`) is null in Act I; from the event `act` on it has all there is to see. Read it every frame.

**Places** in the belly are parts of it: `x` 0 at the cab … 1 at the door, `y` 0 at the floor … 1 at the roof. Radii and speeds are in belly
heights; the belly counts as `AIR.long` = 2.4 times as long as high, whatever it looks like.

| `belly.` | |
|---|---|
| `pockets` | Up to 6: `id, x, y, r, share` of the room, `vx, vy`. They bulge the skin. The id stays with the larger one when two merge |
| `leaving` | On their way out: they stay where they are and shrink, `done` 0..1; `vent` is its number, or null = through the door |
| `vents` | Places along the roof, one for each level of the part `vent`. The player may drag them: `place {vent, x}` |
| `hand` | Where the hand really is (it follows the mouse as fast as an arm can) and how deep, `press` 0..1. `reach` = how far it is felt |
| `gives` | How willing the dough is: 1 while they breathe in, 0.22 while they breathe out (more with the oven glove). The hand should feel and look different |
| `relief` | Seconds until the conductors pull their own cord, or null while they have none or somebody is there |
| `air` | Share of the room that is air. Somewhere on the picture this must be plain, for it is what one loses |
| `crew` | One entry per conductor: `who`, and in how many bars they shove again (`inBars`; null = they rest) |

**The hand.** `knead {x, y, force?}` puts it in or moves it, on every mouse move; `lift` takes it out. There is one hand: with somebody at the door
the answer is `hand-full`, and whoever takes somebody to the door has let go of the dough. Pockets go *away* from the hand and along with it, so
one presses behind them, on the side away from the exit. Pressing while they breathe out shakes the bus (`shock.knead`) and moves little.
A hand that goes *through* or close past a pocket, at more than `AIR.swipe.from`, sends it on in that direction: `swipe` in `air.ts` looks at the whole
way since the last step, so no drag is too quick for it. The pocket flies for `AIR.swipe.seconds`; `AIR.swipe.aim` bends its way to a vent or door that lies
ahead, and while they breathe out it gets `onExhale` of the speed. The picture has to send the last place of the mouse before `lift`.

**Events**, besides those of Act I (sizes 0..1 are for eye and ear, 1 = a tenth of the room; `pfft`, `pocket`, `whistle`, `shout`, `boards` of the
sound take them as they are):

| | |
|---|---|
| `gifts` | Just before `act`: the mechanic bolts on what was left of the old wall (`parts`), and the hundredth passenger stays as the first conductor |
| `air` | A shove has dragged air in at `opening`: a new pocket, or `into` one that is there |
| `merged` | `gone` is now part of `pocket`; `coins` if the soda siphon pays for it |
| `flick` | The hand has sent `pocket` on: from `x, y` towards `dx, dy` (length 1), `hard` 0..1, `well` = they breathe in, `to` = the vent it is aimed at, -1 the door, null nowhere |
| `mustered`, `waltz` | The foghorn has all conductors shove (`men`); the ballroom floor turns everybody once, `from` = the part |
| `relief` | Nobody is there: the conductors have pulled away with `people`. The usual events of the trip follow |
| `sack` | What they took in `hours` with the page closed: `coins`, already in the purse |
| `pfft` | It is getting out, for `seconds`: `vent` or null, `coins` for it, `mine` = the hand has pressed it (without that hardly anybody laughs), `cork` = the champagne cork has gone with it. `aired` when it is over |
| `crew` | A conductor (`who`) has shoved; the shove itself came just before as `shoved` with `by: 'crew'`. `together` = on the whistle. They bring people from further back, **not from the queue** |
| `piston`, `pinned`, `plugged`, `scrum`, `placed` | The piston knocks; a pocket has burst instead of the bus; children have crawled into one; a team pushes from inside; a vent has moved |

`shoved` may also come from `by: 'tunnel'` (the echo; it takes somebody from the queue).

**Nobody there.** The part `cord` (Second cord) lets the conductors pull away after 20 s without a hand, at a safe load, and sell every ticket twice; a
trip that the player has begun pays as ever. While somebody is asked inside for the first time (`waits` of the act) they keep their hands off it, and `belly.relief` is null. `here` says that somebody is there: the picture sends it when the mouse or a key moves, at most now and then.
`away {seconds}` comes once, after the page was closed or hidden for that long; `AWAY` (`data/act2.ts`) says what the sack holds, about 6 usual trips
at most. Seconds come from the picture, for the core has no clock of the wall. Neither makes a record, and neither works in Acts III and IV.

**Triggers.** Parts may go off `on: 'press'`: air that the player's hand has pressed out. `'pfft'` is all air, also what finds its own way.

**People.** `family` 4, `team` 11, `party` 25, `brass` 40: one entry in the queue, one in the hand, one shove; `party.people` says how many to draw.
From the part `revolving` on, single people come by the armful, too. Doors: `gangway` (behind the cab) is new, with the part `second-belly`.

**Stops.** New fields of the glance (`game.mood`): the wasp has `at`, and `press` as long as the hand has to go there; the bridge has `flat`, and
`rest` = how flat they are; the tunnel has `echoes`, the places in the bar at which your shoves come again. Antics: `flies`, `stings`, `shooed`,
`out`, `echo`. Of the old ones the photograph has a `slack` now.

**Words** are in `text2.ts`, where each says when. A burst through air has the reason `air`; then `cause.strain.acts.dough` is its share. The act is over with
`actDone` at 2,000, and the game goes on.

**Not decided here:** `BellyView` has five necks at fixed places, the rules put up to four vents anywhere along the roof. Either the necks learn to
move, or the picture offers its places only and sends `place` with their `x`. The slots of the new parts are those of the tin bus and need places
on the belly (`BELLY_ANCHORS`).

## Act III: what the picture must show

There is a street in the belly, with a stop, and the small bus of Act I takes people away from there. `game.inside` (type `Insight`) is null before
the act; from the event `act` on it has all there is to see. Read it every frame. Raise `SHOWN` to 3 when the picture can show it.

**What one plays.** Outside, the conductors never stop: the bus fills by itself, and its strain climbs. Inside, a load that pulls away becomes a
parcel: it takes 40 to 70 % of the room that its people took, pays several fares for each, and the street sighs. A load is as large as the
loose crowd is dense, so one is better off outside while there is room and inside when there is none; whoever comes late has to fold in a hurry.
Parcels pile up until the trip has to end, and they pay only as the *outer* bus leaves.

**Levels.** 0 is the street, 1 the bus in the belly, 2 (from 9,500 people on) the one in that. `game.bus` is where the hand is; `level` in **every**
event says which bus it is about. A view that knows Acts I and II must look at it everywhere: `phase`, `shoved`, `burst`, `scream`, `mood` come from
inside, too. Only `paid` never does: in there it is `folding`. `game.live(bus)`, `game.strain(bus)` and `strainParts(bus)` answer for any of them.

| `inside.` | |
|---|---|
| `depth`, `deepest` | Where the hand is, and how deep one can go now: the hatch is there from `deepest` 1 on |
| `guide` | What a newcomer should do next: `dive`, `shove`, `leave`, `watch`, `surface`, or null. Lines: `INSIDE_PROMPT` |
| `resting` | The conductors outside wait: the first time for up to 24 breaths, later for five after the doorbell |
| `buses[level - 1]` | One `Glimpse` for each: |
| `.bus`, `.away`, `.driver` | The bus as in the street (phases, queue, riders, hand); `away` = round the corner, only the stop is there; `you`, `apprentice` or null |
| `.size` | People for whom each figure in there stands. Draw one figure; `party.people` is the real number |
| `.folding` | 0..1 while the load becomes a parcel, else null |
| `.loose`, `.dense` | People who stand about around it, and their share of the room: how full the street in there looks |
| `.parcels`, `.pile` | Parcels in the bus around it, and their share of its room |
| `.sky`, `.press` | Strain of the bus around it, 1 = that one screams; and how much of that is strain in here |
| `.helper` | What the apprentice can do (`skill`) and could learn (`can`) |

**Control.** `dive {to}` goes to any level that is there, in and out. It works at once: from the event `dived` on `game.bus` is the other one, and
commands go there; the hand can take hold after `seconds` (0.9 in, 0.7 out, half with the slide): that is the time for the camera. The world does
not wait for it. Refused: `not-now`, in a burst, or where there is no bus. Whoever is in the hand goes back to the queue. `by: 'burst'` = thrown
out, with no time at all.

**Neatness.** How tight a load was counts in full only if it was shoved in on the breath: the share of perfect shoves (`trip.perfect / trip.shoves`) decides about the last 45 % of it
(`FOLD.untidy`), in the room that the parcel takes and in what it pays. The apprentice ties his "by the book", as if 60 % were perfect. So hammering in there sends thick, cheap parcels.

**A load.** `pullAway` with the hand inside → `folding` with the receipt (how tight, tips; paid now) and `phase: 'pull'` of that level → after
`FOLD.pop` = 1.222 s `folded`: `parcel`, `size` 0..1, `flat` (how thin), `room` (share of the bus around that is free now), `coins` for the stamps.
That is `FOLD_SECONDS * POP` of `render/interior/fold.ts`, and a test holds the two together. The next small bus comes 2.2 s later, with a new queue.
At `folded` the strain outside falls in one step: it must be seen and heard from in there, and it is what the whole act is about.

**Three tricks** (T48): things to *do* between the levels, from 4,000, 15,000 and 25,000 people on (`TRICK` in `data/act3.ts`). **They are only there while
`TRICK.on` is true.** It is true: the picture shows them; bots and tests put it on (`--plain` leaves them out). None is a part, and none adds a
percentage for nothing: each is a choice between the levels.

| | What one does | What it is good for |
|---|---|---|
| The roof | Outside, take a parcel off the pile in the belly and throw it up: `hoist {parcel}` | Up there it takes no room, and pays 1.4 times. While they breathe in it goes easily, against the breath out it knocks. Two places, three from 39,500 on. At each scream the topmost slides off, with all its people |
| The rope | Two cords, one rope: fill level 2 to half and leave it standing, `dive {to: 1}`, and pull that cord on the breath out | Both leave in one parcel, folded twice: all of it twice as flat, at 1.6 times the fare. Off the beat the rope slips, and it is an ordinary load. The bus that waits holds its breath |
| The parcel that ticks | Leave with the street bus before it rings, 12 bars later | Its fare × 2.5. Too late, and it springs open to twice its room, and everybody jumps (`shock`). On the roof it falls off instead. So: leave now, one more load, or up with it |

| `inside.` | null unless it is there |
|---|---|
| `trick` | `{id, step}`: what to do next, until that trick has worked once. `hoist`, `pack`, `up`, `pull`, `leave`. Lines: `TRICK_PROMPT` |
| `roof` | `parcels` (`id`, `people`, `share` of the room; lowest first), `most` places, `wobble` 0..1 (1 = the topmost goes), `pile` the parcels that can go up now, `gives` = it goes easily now (yes or no) |
| `rope` | `full` 0..1 of what level 2 needs, `taut` = the hand is at level 1, and its cord takes both, `now` 0..1 how good this moment is |
| `clock` | `parcel`, `left` of `of` bars (with fractions), `roof` = it lies up there |

| Event | |
|---|---|
| `trick` | `{id, more}`: it is possible for the first time; `more` = the third place on the roof |
| `hoisted` | `high` = how many are up there now, `room` = share of the room that is free, `well` = with the breath; else the shock is `roof` |
| `slid` | From the roof into the street: `why` is `scream` or `rings`. Its people walk away |
| `roped` | Just before `folding` of level 1: `people` who come along from level 2, `well`. Then `folded.twice` |
| `ticks`, `rings`, `express` | Once a bar, with `left`; it has sprung open, with `shock`; it has left in time, with the `coins` that this brought |

A parcel on the roof is still among `state.bus.riders`, with `load` 0: whoever lays out the belly must leave out those in `inside.roof.parcels`. `hoist` is
refused with `not-now` (inside, no door open), `hand-full`, `nothing-to-use` (not on the pile, or under the false floor) and `used-up` (the roof is full).
It also ends a scream, if that is room enough. After a burst the parcels of the roof are saved or lost like all the others. What they say is in
`TRICK_TALK`, what is stamped in `TRICK_SHOUT`.

**What must be visible of the other level.** From inside: `sky` as light, creaks and a ceiling that comes down, from 0.55 on also felt (`press`); the
scream outside, far away, for four times as long as usual (2.4 s, 3.4 with the periscope): `scream` with level 0, and `rescued` with `part: 'inside'`
if a parcel has stopped it. New loose people from `crew` and `shoved` of level 0. From outside: that somebody waits in there (`calls`), how dense
it is, the pile, the apprentice's bus at work, and a small pop for `shaken`. Lines for all of this are in `text3.ts`: `MUFFLED`, `CALLING`, `NEPHEW`.

**Events**, besides those of Acts I and II:

| | |
|---|---|
| `calls` | Somebody inside would like a bus: `first` = this level is open from now on |
| `dived`, `guide` | The hand is on another bus; the next step for a newcomer |
| `folding`, `folded` | As above. `by`: `you` or `apprentice` |
| `shaken` | A small bus has burst, and the one around it (`level`) feels it: `shock`. Its people stand about again |
| `rescuedParcels` | Just before `burst` of level 0: `parcels` are carried back in at the next door, `lost` are not |
| `learnt` | The apprentice has watched a load of yours: `skill`, `can` |
| `bell`, `tube` | The doorbell; and the speaking tube (`use {part: 'tube'}` from inside pulls the cord outside) |

**People.** A parcel lies among the riders of the bus around it, with the kind `parcel` and `people` as many as are in it: draw a parcel, not a
person. `game.live(state.bus).people` is everybody, wherever they are. An apprentice sends `took`, `shoved` with `by: 'apprentice'`, and pulls away
by himself. With the conveyor belt somebody falls into the small bus after a shove of `crew`.

**The first time.** From the first `calls` on, for 24 breaths, and as long again once the hand is in there, the conductors do not pull the cord by themselves (`waits` in `acts/inside.ts`): the
small bus can only stand in there while the big one stands. Whoever has come out with a parcel (`guide` null) has learnt it, and all is as in Act II.

**Stops inside** (`game.mood` with the hand in there): lost property has `pick` as long as something lies in the door (`use {part: 'lost-property'}`);
the cat has `taken`, the opening where she lies; the blackout has `dark`. Antics: `drops`, `found`, `trips`, `lies`, `wakes`, `purrs`, `light`.

**Causes.** `cause.tip` is `inside` when the small bus has shaken the big one, `away` when the street screamed while nobody was there, `walls` when the
small one was pressed from outside, `clock` when a parcel has rung, `roof` when one was thrown up against the breath: `INSIDE_WHY_TIP`. The act is over with `actDone` at 50,000, and the game goes on.

## Act IV: what the picture must show

`game.city` (type `CityGlance`) is null before the act; from the event `act` on it has all there is to see. Read it every frame. How the game shows it: see
"The city" under *The join*.

**What one plays.** From here on everybody stays aboard. At the door of a district stands one huge soft thing, a **giant**; there is no queue. A shove takes a
**bite** of it: so many people go in, the rest stays in the door, also over the road. When all of a giant is in (or a *go* of it, if it is a large one), the
apprentices fold what stands about in the bus, everybody sighs, and the next giant rolls up. A trip still ends when it gets too tight; a burst spits out the
people of this district only, and a third of them walks back. In each district the hand has to learn something. Air, kneading, vents, the cord and the garage
are as before. The conductors, the bell, and stops with a mood are over.

**The million.** 50,000 are aboard as the act begins, ten districts bring 949,999, the driver is the last. `census()` counts all of them wherever they are; it
is asked after every load and in every test. The number to show is `game.live(state.bus).people`; `city.outside` is what is left, the driver included.

**The order** (decided here). The waterfront comes first, because the last sign of Act III promises ferries and because it teaches the bite. Then the player
chooses, seven times: after it the bazaar, wedding street and the campus are open, and with each empty district or two another one (`after` in `DISTRICTS`). There
are never more than three, so the choice is quick and nobody is lost in ten. The high-rise is always the last, for it is the largest and has the last light of the city.
On the road out of an empty district the bus does not know where to go: it drives on (`phase: 'ride'` does not end) while `city.choosing` counts down from 11 s. `go` or
`rush` ends that at once, and so does the time: then it takes the first one that is open. Who has pointed at one before (`go` works at any time) is not asked.

| `city.` | |
|---|---|
| `stage` | `work`, then the end: `empty`, `walk`, `queue`, `over` |
| `district`, `next`, `choosing` | Where the bus is (null on the road between two); where the player wants to go next; seconds that are left to say so, else null. As it ends there is a second `phase: 'ride'` of the usual length, with `stop` and `district`: the next stop comes into sight |
| `giant` | What is at the door, null if nothing is: `kind`, `name` (for the sign), `index` of `of`; `people`, `left`, `door` 0..1 = the share that is in; `goes`, `gone`, `more` = people until they fold again |
| `rules`, `rule` | The rule of the place, and that of a guest; and all there is to see of them, see below. A guest is something of a district that is aboard already: the band comes on at half-time (`guest`). As a guest it gets only half as fast, and keeps its beat while the hand rides a wave |
| `bite`, `gain` | How many would go in if one let go now, and how many ordinary bites that is. 0 = nobody |
| `jam`, `folding` | The apprentices need you; or something is being folded and there will be room in a moment |
| `map` | All ten: `name`, `kind`, `people`, `aboard`, `state` (`locked`, `open`, `here`, `empty`), `after`, `part` = what turns up in the garage for it |
| `outside` | Everybody who is not aboard |

**Commands.** `go {district}` at any time, for the map. `stamp {u, v}` with the places of `Stamp` in `render/giants`. `fold` for the next floor of the tower. Both only
with an empty hand and with that giant at the door. Refused: `nothing-to-use` (not here), `not-now`, `hand-full`, `used-up` (the ink; nine stamps are enough),
`out-of-reach`. `dive` works only during a jam.

**Kinds.** `party.kind` of a giant is one of `CityKindId`; the wedding is `wedding-hall`, as `wedding` is a stop in Act I, and is called `wedding` in `GIANTS`. The one in
the queue or the hand is the whole of it, with the people who are still outside. Riders of such a kind are a crowd: draw people, not a second ferry. `driver` is the
player. Everybody who has stayed is not among the riders: they are a number (and a bus that is as long as it is).

**A shove** is `took`, `shoved` with `parties[0].people` = the bite. The hand does not get tired for 25 s here: use `live().tired`, not `FEEL.hand.tired`. If nobody
goes in (no stamp; loads for the whistle) there is no `shoved`: a `gesture` says why, and the giant is back in the queue at once.

### The ten rules

Each is learnt with the first shoves, *if the picture tells it*. What is in `rule` is there from the first moment, before anybody has shoved. `RULE_PROMPT` is for whoever
has tried for a minute and still does the wrong thing.

| District, kind | What the hand does | `rule.` | `gesture` | Picture (T54) | Sound (T53) |
|---|---|---|---|---|---|
| `pier` ferry | Lets go in the breath out in which they lean to the door; every other one. Three in a row and it swings | `lean` -1..1 (1 = door), `sway` 0..1 | `sways`, `rolls` | `slosh` = lean. The lean must be seen half a bar ahead | Water and tea glasses roll from left to right |
| `bazaar` market | Two quick ones: a good one that has leant on them lays the carpet, the second rides in on it, and may be a tap. A third one, too late, falls | `carpet` 1..0, below 0 = it is pulled away | `laid`, `glides`, `rug` | `carpet`; the hand gets something to jump on | A zip, a slide whistle; a thud for `rug` |
| `wedding-street` wedding-hall | One shove on each drum, at the long beat and nothing in between: one step faster each time, half as fast after one beside it or two bars of rest. As a guest the band takes any good shove | `band` 0..1 | `faster`, `stumbles` | `band`, `beat` = phase | The band of this district *is* the music; the tempo is that of the core |
| `campus` | Only taps, quietly, while they breathe out, which takes twice as long; and lets 0.6 s go by between two (`listens`: another one now would be loud). Pushes, early ones and pffffts make noise. Awake they want a real push, and give little | `noise` 0..1, `listens`, `awake` bars | `stirs`, `wakes`, `dozes` | `awake`; mood `asleep`; noise as eyelids that lift | Snoring by the breath, everything else muffled; a bell when they wake |
| `bathhouse` hamam | Takes hold before they breathe out, and lets go only when they are full of air again | `dry` 0..1, `sticks` = let go now | `held`, `slipped` | `soap` = 1 - dry; `sticks` as a squeak of the hand | A wet squeak that rises until it holds; a plop |
| `stadium` | Holds on while the wave goes round, once a bar, and lets go as it passes the door. 10 bites after four laps, 0.5 after one | `laps` 0..4, `wave` 0..1 round the ring, 0 = door | `lap`, `crest`, `breaks` | `wave` {at, high = laps / 4}; in the pose `at` goes from left to right, here 0 and 1 are the door | The roar goes round and grows; `lap` is a pitch higher each time |
| `factory` | Loads the doorway up to ten times, leaning on each; every load is worth a little more than the one before. An eleventh pushes two loads out into the street again. On the long beat of every third bar all go in | `stack` 0..1, `stacked` people, `whistle` bars | `stacks`, `crowded`, `whistle` | They stand in the doorway, higher and higher; the lever, and steam before it blows | A clock ticks; the whistle, with n = how many |
| `ministry` | Stamps: `stamp`. On the three short beats it counts twice. With three or more it shoves on the long one; with fewer they come back, stamps and all | `stamps` 0..9, `needs` = 3, `ink` = ready | `unstamped`, `clerk` | `stamps`: `u, v` of `stamped` until the next `shoved` by you. The stamp lies beside the hand, and wobbles after `unstamped` | Thump on the beat, dry off it; paper |
| `airport` airliner | Lets go on *their* long beat. Every good one that has leant on them brings their clock an hour or two nearer to ours; at 0 the bites are large. By our own beat they go in, too, but come no nearer | `lag` hours 0..12, `phase` of their breath | `nearer`, `later` | `breath` from `phase`, not from the bus; mood `jetlag`; a clock | Their breath against ours: two pulses that come together |
| `high-rise` tower | `fold`, up to seven times while they breathe out, then shoves. Seven floors are 7.2 bites. The eighth springs all | `floors` 0..7, `loose` = the next can be folded | `folds`, `puffs`, `springs`, `opens` | `folds` = floors. The folds must be plain to grab | An accordion, a note for each floor; boing |

`RULE` in `data/act4.ts` has the numbers. A bite wants a hand that leans on them: a quick tap moves an eighth of it (`CITY.tap`, `lean`: full after a quarter of a second), but where a tap is the
right thing (`light`: asleep, or on the carpet). Parts that take bites of their own (crane, ball, windmill, soap, tow rope) never take the last five of the last giant in the city (`spared`):
the end of it all belongs to the hand. Whoever ignores the rule gets everywhere, more slowly. `cityHint` in `play/city.ts` is the simple right answer to each, in code.

### Folding, jams, bursts

`swallowed` (a giant is in; `coins` at once, `whole`, `last`) → after 0.35 s `packed` (`parcel`, `room` that has become free, `size` 0..1): the biggest sigh of the game, each time.
After the third, then after every fifth, or after a crooked last shove, there is `jam` instead: nothing is folded until somebody `dive`s and drives one short load in there (or bursts the small bus:
`bang`), or the bus leaves (`road`). `unjammed` → the hand comes up by itself (`dived` to 0), and 1.3 s later all of it is folded: the camera must be up by then.
Lines: `JAMMED`, `PACKED`. Somebody who is folded in the middle of the scream has saved the bus: `rescued` with `part: 'city'`.

A burst: `spatOut` (`people` are outside, `back` will return), then `walkedBack` as the doors open again: `SPAT`. `city.back` is how many are on their way back meanwhile; the number
in the corner and the one on the plate count them in. Whoever was settled from earlier trips comes back,
but the giant at the door comes out as far as the last place where it held (`heldAt`: a fold, or a quarter of it; `CITY.steps`, `slips`), and those have to be shoved in once more. Not at night. `cause.tip` is `city` when the wave went round too often and `springs` when the tower did: `CITY_WHY_TIP`. `emptied` comes on the road, when the last bus of a
district has got away with everybody; its street stays empty from then on. `gesture` of the parts, with `people`: `lifts` (crane), `knocks` (ball), `winds` (windmill, once a bar at most),
`slides` (soap), `tows`, `pops` (air bag).

**The map** (T52) is `city.map` and nothing else; a click on a place that is `open` is `go`, and `planned` says that it was heard; a click beside it is `rush`. It comes
up by itself with `emptied` and stays as long as `choosing` is not null; where there is no choice it may show for a moment that a light has gone out. By key or in the
corner it can be open at any time. How dark the skyline is: `outside / 950_000`, and for each house `1 - aboard / people` of its district. What each milestone promises on
the road sign is `CITY_ROAD`; words on the map are `MAP`.

### The end (T55)

`ending {stage, seconds}`:

| Stage | What is so | Until |
|---|---|---|
| `empty` | 999,999 aboard, the door is open, nobody is there. No garage, no cord, no music. `city.district` is null | 10.6 s (`ENDING.empty`) |
| `walk` | The driver climbs down and walks round the bus | 15.4 s (`ENDING.walk`) |
| `queue` | One party of the kind `driver` in the queue. The core waits as long as it takes | the player shoves; any shove will do |
| `over` | 1,000,000. `milestone` `million`, `actDone` `city`, `save`. The cord does not work any more, and nothing can burst | for ever |

Everything after that (the camera that goes back, the bus that rolls, the small voice, the credits) is for the picture alone: the state stays as it is, and a game that is loaded
with `stage: 'over'` begins there. `city.since` = seconds in this stage, also after loading: with it the picture goes on in the middle of the walk or of the credits. The Night Shift
(T60) can begin from it. Who needs more time for the walk changes `ENDING`. Burst or saved in between, it comes again.

## The stamp album (T60)

`src/core/album.ts` watches the game: `RULES` says for each of the 54 stamps of `data/stamps.ts` when it is won. The detector is asked at every event, every answered command and every step; it only writes `state.album` (`won`: id → seconds of play; `memo`: what the rules have to count, keys with a dot in front are forgotten at each new street) and never changes the game: a run with it is the run without it. Each stamp comes once, as the event `{type:'stamp', id}`. Saves are version 7; what the numbers of an older save prove is in its album without an event. "Start over" keeps the album: `Game.start(seed, book, old.state.album.won)`.

To add a stamp: a line in `STAMPS`, a rule in `RULES`, a picture in `src/ui/album/pictures.ts` (the types ask for all three), and a way to win it in `album.test.ts`, which fails without one.

`src/ui/album.ts` is the book: booklet at the edge, slip on which a new stamp lands, pages. Its head comment has the whole API.

```ts
const album = new Album(app, { sound });          // hud: over Hud and map, under the hand
game.on('stamp', (e) => album.won(e.id));
clock.onFrame((dt) => album.update(dt, () => game.album, { hand, hidden }));   // on the clock that runs behind the menu, too
```

- Input as for the map: ask `album.key/move/down/up/wheel` before the game; do not ask `down` while the hand carries somebody.
- The game waits while `album.isOpen`. `hidden: true` during title, leap and ending: no booklet, no slip, and what is won meanwhile comes afterwards.
- `hand`: where the glove is, if not at the pointer (keys). While it is near the slip, the slip ducks under the edge and its time stands still.
- `album/scraps.ts` cuts the pictures of the rest of the game out of their atlases by name (`part:goat`, `giant:ferry`, `f3_scream` …); `album/desk.ts` has glove, bus, grounds; `album/sheet.ts` prints stamps and silhouettes in one go.
- Texts of the book: `ALBUM` in `data/stamps.ts`.

## Night Shift (T60)

A `Game` of its own, with its own rulebook, save and book of records; the story save is never touched. Open when `nightOpen(story.state)`.

```ts
const night = startNight(nightSeed(name), story.state.album.won);   // name: a number or a word; the same name is the same night for everybody
night.night                       // NightGlance: clock, left, score, wishes, offers, guests, visitor, result
night.on('nightOver', ({ result }) => { nights = enterNight(nights, result); store('omp.nights', packNights(nights)); });
store('omp.night', night.save()); loadNight(text);     unpackNights(text)     // three keys of their own; broken or missing text gives an empty book
```

Its act has the id `city` and state, events, commands and glance of Act IV; whatever shows Act IV shows a night. A night is 540 s (midnight to six) and then until the last door is shut. Differences that the view meets:

1. **Guests.** A giant may obey a second rule: `night.guests` (and `city.…` numbers of that rule, as in the story). On a foreign kind `GiantView` already shows `slosh` (lean and running rows), `wave` (rows), `stamps`, and sleep through `mood: 'asleep'`. Three are drawn on their own kind only and need something hung on with `view.at`: `carpet` (a tongue of carpet under the gate), `band` with `beat` (drum and zurna, and the bar that says when), `whistle` (a steam whistle that is due). Soap, floors and jet lag never come as guests. `GUEST_SIGN[rule]` is the line for the sign.
2. **The road.** `city.choosing` with three `night.offers` instead of ten places: three cards (name, people, guests, visitors) in place of the map; answer `{type:'go', district}`. The names are not on `CityMap`, whose places are fixed.
3. **Visitors.** `night.visitor`: name and one line, on the giant's sign. Same drawing, size by its number.
4. **People get home.** Event `homeward {people, all}` while driving; `city.outside` is not a countdown here: hide the plate, show `night.home` and `night.score`.
5. **Clock and wishes.** `night.clock` (0..6), events `hour`, `dawn {seconds}` (then `night.last` counts), `wish {index, granted, coins}`; three lines with `now / n`.
6. **The end.** Event `nightOver {result}`, `city.stage === 'over'`; there is no `ending` event and nothing of the finale may start. A certificate: score, title, wishes, record.
7. **Light.** The dusk world with darker inks; all windows are lit since nobody is taken away for good. Jams do not occur. With the same parts the bus has `NIGHT.room` = 1.3 times the space that it had in the city.
8. **Not there:** milestones, leap, moods of the city's story, the counter to a million.

Stamps can be won at night: copy `night.state.album.won` into the story's `state.album.won` when a night is left (union, the story's times win). Bots: `node tools/bots/report.mjs --nights 16`.

## The join (`src/game`)

`OnTheRoad` (`index.ts`) holds one `Game` and everything that shows it. Each part has `reset(game)` (build the picture from the state: a new
or loaded game, without a word about how it came to be), `note(event)`, `frame(dt)`, and `state()` for the test hook.

| | |
|---|---|
| `crowd.ts`, `shape.ts` | Who has a body and where. The lists of the core decide; the soft bodies only follow. `drawn` = aboard, up to 150 |
| `walkers.ts` | People in the street who belong to nobody any more: got off, fell out, missed it |
| `stage.ts`, `camera.ts` | Street, bus, effects. Three rooms: bodies (joint = 0) → street → screen; `see`, `lane`, `toRoom` lead from one to another |
| `hand.ts`, `pilot.ts` | The player's hand, and a bot at the same handles |
| `show.ts`, `sound.ts` | What happens, for eye and ear. `show.air` finds a place for words that covers nothing |
| `gadgets.ts`, `habits.ts`, `debut.ts` | Parts at work; what special people do all the time; the entrance of each kind |
| `moods.ts`, `ride.ts`, `letgo.ts` | What goes on at a stop, its name and its pot; what comes up on the way; people let go where there is no way in |
| `speech.ts`, `lessons.ts`, `title.ts` | Bubbles, the lines of chalk (on a strip of paper with `plate`, in the colour the door pads have at that moment), what the mechanic says at the stall, and when each sign comes in |
| `finale.ts`, `cloth.ts` | The hundredth, and the open road after it |
| `stamps.ts` | The one place where the game and the stamp album meet: it orders the book's pictures after the start (`prepare`), paints a little in every frame, passes on `stamp` and keeps what is won while no book is there yet or nothing hangs in the picture. While the book is open the street waits (`waits`) |
| `night.ts` | The one place where the game and Night Shift meet. While a night is on, `play.game` is the night, and the story waits in `night.story`, which is what is saved as the story and handed over. It has the shutter, the signs of the night, the certificate, the drawer of its own (`omp.night`, `omp.night.on`, `omp.nights`), and brings the stamps home. `start()` is called by `city.last.onDone` and by the visor, `leave()` goes home |
| `pause.ts`, `settings.ts`, `store.ts`, `placard.ts` | The menu's place, the knobs, the drawer, the loading picture |
| `before.ts` | The bus before: what the drawer still has of a save that broke (`omp.save.before`), or of the last that was whole (`omp.save.good`, written at each start of the page), and whether `Game.mend` can read it. The pause menu shows it on a tag; whoever takes it back puts the present bus into the drawer instead. `omp.left` is when the page was left, for the sack |

In a step of the clock: pilot, core, hand, crowd, bodies. In a frame: the night (behind its shutter another game may take the place of this one), pause, album, stage, show and speech, signs, hand, effects, sound. While the menu is
or the album is open no time passes for any of them. `stage.warp` alone makes time slow or stand still; the core never knows.

**How a frame gets to the screen** (`src/engine/app.ts`). Two sheets and a press: the world (`app.scene`) with as many pixels as the step of `src/engine/quality.ts` allows, 4.7 million
at the best one; before it the glass (`app.hud`: signs, words, the hand) with all pixels of the screen; and `PrintFilter` makes one picture of both. So `renderer.resolution` is that of the
glass; whoever draws in the world and wants to know how large a pixel is asks `sharpOf(renderer)`. `quality.ts` measures the real frames, goes down after four slow seconds and up only after
a clean minute in a quiet moment, never twice where it failed; `care` tells the views how much they may spend. By hand (`?test=1`) it is always at the best step. `state().quality` says what it did.
Pictures are painted on canvases, a little in each frame, and go to the card once: whoever draws one before it is finished leaves it half empty for ever. A canvas only notes down what it is
told, and draws when somebody looks. So a sheet that had been painted in fifty frames used to be drawn in one, together with its upload: 26 to 51 ms for each district of the credits, and three times that on a busy machine.
Two things in `src/engine/strips.ts` help: `dry(canvas)` after each picture that is painted in passing (`PicAtlas.print` does it) makes the browser draw that one now, and `strips(source)` gives jobs that
bring the finished sheet over half a million pixels at a time. Whoever paints while somebody plays appends these jobs to its own list and is `ready` after the last. Nothing is
rendered before the first frame of the clock (`layout` in `app.ts`), and `npm run verify` loads the page in real time on a fine screen, changes the window meanwhile, and compares the
picture with the one after the card has read everything again.
Whatever is filled anew in every frame uploads only what is in use: `InkBatch.end`, `PeopleView`, `CrowdView.hand`.
What is made for one shape, one person or one place must go again: the sheets of large faces behind the glass (`sheetFor` in `render/crowd/view.ts`, 4 MB each, a new one every time the bus has grown
by a third) are kept for three shapes that nobody shows, districts for three stops. The JavaScript heap does not show such arrays: `tools/play/heap.mjs` does. It grows from 25 to 47 MB in an evening.

**The next act** begins at the `ATTACH` note in `finale.ts`. **A new part** needs its look in `render/bus.ts`, its picture in `ui/parts`, and,
if it does something, a case in `gadgets.ts` or `show.cue`. **A new kind** needs an entry in `debut.ts`, and in `habits.ts` if it never rests.
Then play it: `npm run play` (see `tools/README.md`).

### The city (`src/game/city`, T54)

Act IV has a room of its own, because nearly everything one sees at a stop is different there: one giant instead of a queue, a camera with two places, a hand that has to
learn. `City` (`index.ts`) holds the parts, `on` = there is a `game.city`. The parts of Acts I to III stay as they are and are not shown (`renderable`) while it is on; the jam
uses `below.ts` and `plunge.ts` of Act III, with a window that opens beside the lips.

| | |
|---|---|
| `shots.ts` | The camera. At the door the giant fills a third to a half of the picture and the bus runs out of it; for the sigh, the ride and the empty stop it goes back until the whole bus is there. `FITS` = for each giant: pixels per unit, half of the door, where the door is. `near` 0..1 = how far it is at the door, `want` = where it shall be. It writes `stage.own`; the street behind has a slower framing of its own (`stage.around`) |
| `giant.ts` | `Colossus`: which `GiantView` is alive (one, and the next one while it is painted), how it comes, stands, goes in (`door`), is spat out and sinks. `mouth` and `brow` are places on the screen for whoever wants to point or speak |
| `feel.ts` | From `city.rule` to `GiantPose`, and `light` 0..1: how good this moment is. The lips take it as their colour (`stage.light`): **orange lips = let go now**, in all ten places. This is what teaches the rule |
| `grip.ts` | The hand: leans, stamps, folds floors; `zone` = what it would do where the pointer is |
| `tools.ts` | Crane and padded ball (behind signs, cards and hand), the stamp, the steamroller among the people |
| `bangs.ts`, `ear.ts` | What happens, for eye and ear; every `gesture` has a case in both. Words stand in the sky over the giant (`sky()`), never on its face. After a burst a card says how many are out, back in, and to be shoved once more. At 999,999 everything is silent (`still`) |
| `talk.ts` | Who says what; the name of the giant on a card under the plate; one line on a card under that after three wrong ones or a long wait, never before |
| `lead.ts` | What a place asks for, drawn: the fields of the form, arrows on the roof, rounds of the wave; and always at the same place in the sky, left of the number, the dial of the places where it is all about the moment: the drum with its ring and eight gears (wedding), the soap bubble (bathhouse), the carpet that rolls itself up (bazaar) |
| `../plates.ts` | `Plates`: words on cream cards with an arrow, for the city (`city.plates`) and for the advice of Act III (`below.plates`, `advise` looks for a place clear of faces and signs). `boxes()` go into `hud.keepOff` |
| `board.ts` | The map, and the plate in the corner that it folds into |
| `entry.ts` | From Act III to Act IV: what hung at the door tears off, the camera falls back, the plate counts |
| `last.ts` | The end: from the event `ending: empty` on it gives bus, street and crowd to `Ending`, and nobody else draws or hears anything. `frame()` returns true then |

- **Frames.** `before(dt)` (camera, light, what the street must know) → `stage.update` → `frame(dt)` (giant, hand) → … → `finish(dt)` (tools, words, map). `last.frame` comes before all of it.
- **Painting ahead.** A giant is a second of work and 25 MB. `ahead` paints the next one in slices of 6 ms as soon as it is known; map, credits and photographs are done the same way
  while there is time. A canvas that is no longer needed is set to 0 x 0: left to the collector, several of them at once cost half a second.
- **Loading** builds every stage from the state alone. In the end the street must have been laid out once before `last.reset`: `begin` runs one frame without time for that.
- **The horn** (`ui/horn.ts`): the hooter, or else the megaphone, looks in at the right edge as long as it can be blown at this stop. `M` or a click; it waits for the next breath in.
- **Words** that are stamped or shouted must be in `words()` in `stage.ts`, for they are painted at the start; the sheet is at most 4096 wide.
- **A new district** needs an entry in `DISTRICTS` and `RULE`, its giant in `render/giants`, `FITS`, a case in `feel.one`, `SPILLS`, a voice in `audio/sfx/act4.ts`, and its lines in `text4.ts`.
- **For T58.** `city.last.onDone` is called when somebody has looked at the last picture and wants more; `last.leave()` gives everything back, `last.replay(part, t)` shows the end once
  more from any part of it. A reload after the credits comes back to the last picture. Guests (the rule of one giant while another is at the door) already work in all parts here.

## Tests

`npm test -- core` (about 20 s). `testing.ts` sets a scene and shoves at a given place in the bar; `doughScene` does so in Act II, with pockets where
one wants them, and `stroke` kneads; `insideScene` begins Act III with a crowd in the belly, and `headcount` counts everybody one by one; `cityScene` opens the door in any district,
`letGoAt` lets go at a place in a certain bar, and `sound` counts the million. The fuzz test sends
random commands through four acts for 160,000 steps, asks `faults()` after each, and counts. The
example player must reach 100 people from a new game. `tools/bots/*.test.ts` play the acts with a few of the bots.

The pace of an act is for the bots to say: `node tools/bots/report.mjs --act 2` plays two acts with all of them in about a minute,
`--from 3 --act 3` Act III alone, from saves, in a minute and a half, `--from 4` Act IV. `--plain` leaves out the tricks of Act III, and the bot `plain` never gets them. `stubborn` never understands a district, `waiter` never hurries.
