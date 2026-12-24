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
`DoughKindId`, `DoughPartId` and `DoughMoodId`.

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
| `data/` | `feel.ts` how the toy behaves, `act1.ts` to `act3.ts` kinds, parts, milestones (from `act2.ts` on also stops, and how it behaves: `AIR`; `FOLD`, `AROUND`, `KIT` …), `text.ts` to `text3.ts` |
| `save/` | Text with checksum and version; `state-shape.ts` reads it, `faults.ts` refuses what cannot be; `old/` saves as older versions wrote them |
| `play/` | `Player` (`think(see) → command`), `play()`, and an example, `SteadyHand`; `moods.ts`, `dough.ts` and `inside.ts` what a sensible person does at a stop, with the dough, and when they go in or come out |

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
| III Inside | depth, the buses inside with what they fold, parcels that a burst left whole, what the apprentice knows, how far the newcomer is | `buses` and `focus`, `command` dives, `kit` makes the bus inside one of Act I and not of Act III, `kinds` who has gone into it, `turn` its own list of stops, `fetch` takes loose people from around, `aboard` and `within` count those further in, `settle` pays at another desk, `leaves` / `gone` / `stands` fold, give back and save parcels, `strain` presses in, `bump(w, outer, 'inside', …)` |
| IV City | district, left, kept | `fetch` hands out exact heads until nobody is left, `aboard` keeps them, `gone` returns who burst, spilled or missed the bus, `effects` the district's rule, `allow` the stamp, `done` |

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
| `gives` | How willing the dough is: 1 while they breathe in, 0.22 while they breathe out. The hand should feel and look different |
| `air` | Share of the room that is air. Somewhere on the picture this must be plain, for it is what one loses |
| `crew` | One entry per conductor: `who`, and in how many bars they shove again (`inBars`; null = they rest) |

**The hand.** `knead {x, y, force?}` puts it in or moves it, on every mouse move; `lift` takes it out. There is one hand: with somebody at the door
the answer is `hand-full`, and whoever takes somebody to the door has let go of the dough. Pockets go *away* from the hand and along with it, so
one presses behind them, on the side away from the exit. Pressing while they breathe out shakes the bus (`shock.knead`) and moves little.

**Events**, besides those of Act I (sizes 0..1 are for eye and ear, 1 = a tenth of the room; `pfft`, `pocket`, `whistle`, `shout`, `boards` of the
sound take them as they are):

| | |
|---|---|
| `gifts` | Just before `act`: the mechanic bolts on what was left of the old wall (`parts`), and the hundredth passenger stays as the first conductor |
| `air` | A shove has dragged air in at `opening`: a new pocket, or `into` one that is there |
| `merged` | `gone` is now part of `pocket` |
| `pfft` | It is getting out, for `seconds`: `vent` or null, `coins` for it, `mine` = the hand has pressed it (without that hardly anybody laughs). `aired` when it is over |
| `crew` | A conductor (`who`) has shoved; the shove itself came just before as `shoved` with `by: 'crew'`. `together` = on the whistle. They bring people from further back, **not from the queue** |
| `piston`, `pinned`, `plugged`, `scrum`, `placed` | The piston knocks; a pocket has burst instead of the bus; children have crawled into one; a team pushes from inside; a vent has moved |

`shoved` may also come from `by: 'tunnel'` (the echo; it takes somebody from the queue).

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

**Levels.** 0 is the street, 1 the bus in the belly, 2 (from 11,000 people on) the one in that. `game.bus` is where the hand is; `level` in **every**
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

**A load.** `pullAway` with the hand inside → `folding` with the receipt (how tight, tips; paid now) and `phase: 'pull'` of that level → after
`FOLD.pop` = 1.222 s `folded`: `parcel`, `size` 0..1, `flat` (how thin), `room` (share of the bus around that is free now), `coins` for the stamps.
That is `FOLD_SECONDS * POP` of `render/interior/fold.ts`, and a test holds the two together. The next small bus comes 2.2 s later, with a new queue.
At `folded` the strain outside falls in one step: it must be seen and heard from in there, and it is what the whole act is about.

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

**Stops inside** (`game.mood` with the hand in there): lost property has `pick` as long as something lies in the door (`use {part: 'lost-property'}`);
the cat has `taken`, the opening where she lies; the blackout has `dark`. Antics: `drops`, `found`, `trips`, `lies`, `wakes`, `purrs`, `light`.

**Causes.** `cause.tip` is `inside` when the small bus has shaken the big one, `away` when the street screamed while nobody was there, `walls` when the
small one was pressed from outside: `INSIDE_WHY_TIP`. The act is over with `actDone` at 50,000, and the game goes on.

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
| `speech.ts`, `lessons.ts`, `title.ts` | Bubbles, the five lines of chalk, and when each sign comes in |
| `finale.ts`, `cloth.ts` | The hundredth, and the open road after it |
| `pause.ts`, `settings.ts`, `store.ts`, `placard.ts` | The menu's place, the knobs, the drawer, the loading picture |

In a step of the clock: pilot, core, hand, crowd, bodies. In a frame: stage, show and speech, signs, hand, effects, sound. While the menu is
open no time passes for any of them. `stage.warp` alone makes time slow or stand still; the core never knows.

**The next act** begins at the `ATTACH` note in `finale.ts`. **A new part** needs its look in `render/bus.ts`, its picture in `ui/parts`, and,
if it does something, a case in `gadgets.ts` or `show.cue`. **A new kind** needs an entry in `debut.ts`, and in `habits.ts` if it never rests.
Then play it: `npm run play` (see `tools/README.md`).

## Tests

`npm test -- core` (about 20 s). `testing.ts` sets a scene and shoves at a given place in the bar; `doughScene` does so in Act II, with pockets where
one wants them, and `stroke` kneads; `insideScene` begins Act III with a crowd in the belly, and `headcount` counts everybody one by one. The fuzz test sends
random commands through three acts for 120,000 steps, asks `faults()` after each, and counts. The
example player must reach 100 people from a new game. `tools/bots/*.test.ts` play the acts with a few of the bots.

The pace of an act is for the bots to say: `node tools/bots/report.mjs --act 2` plays two acts with all of them in about a minute,
`--from 3` Act III alone, from saves, in a minute and a half.
