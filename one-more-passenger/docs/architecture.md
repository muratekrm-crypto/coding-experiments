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
Save on the `save` event. `tamper()` is for tests and the test hook. `KindId`, `PartId` and `OpeningId` type tables that must not miss any.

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
| `acts/` | `act.ts` the interface, `stop.ts` Act I, `change.ts` from act to act, `sketch.test.ts` toys of Acts II to IV |
| `data/` | `feel.ts` how the toy behaves, `act1.ts` kinds, parts, milestones, `text.ts` |
| `save/` | Text with checksum and version; `state-shape.ts` reads it, `faults.ts` refuses what cannot be |
| `play/` | `Player` (`think(see) → command`), `play()`, and an example, `SteadyHand` |

## How to add

**A part.** An entry in `parts` of the act's data: price of each level (`more`: endless, each time that much dearer), `needs`, `shown` (when it
turns up), `slot` (an anchor of the bus art) and effects. They are in force once it is bought. The wall shows the four cheapest that are due.

**A kind of passenger.** An entry in `kinds`: people, room, fare, how often, `meet` (at a milestone, so that the road sign can promise it) and
effects. They are in force while one is aboard. It gets its first stop to itself. `kinds.test.ts` wants its promise.

**An effect.** `mod` changes a number (`with`: only while such a person is aboard). Others *happen*: `soothe`, `sigh`, `slick`, `tip`, when
one of the kind comes in, or `on: 'start' | { every: 5 } | { streak: 3 }`. Then `opening`, `charm`, `shout`, `hiccup`, `conductor`. For a
new one add a type to `Effect` and one object to `RULES`; its hooks are listed in `Rule`. No other file learns about it. Ids of parts and
kinds appear in data only.

**An act.** One object of type `Act` in `acts/`, listed in `ACTS`, its own commands, events and effects in the unions beside it. It brings data,
state of its own and the `shape` that reads it, and hooks where it differs. Acts are layers: an earlier one stays in force.

| Act | State | Hooks |
|---|---|---|
| II Dough | air pockets | `shoved` drags air in, `aboard` gives it room, `command` kneads, effect `vent`; conductors and groups are data |
| III Inside | depth, inner buses (`newBus`) | `buses` and `focus`, `command` dives, `fetch` takes loose people from around, `gone` folds or gives them back, `bump(w, outer, 'inner', …)`; an apprentice calls `beginShove`, `endShove` and `pullAway` on their bus in `step` |
| IV City | district, left, kept | `fetch` hands out exact heads until nobody is left, `aboard` keeps them, `gone` returns who burst, spilled or missed the bus, `effects` the district's rule, `allow` the stamp, `done` |

**A change of the state.** The compiler points at `state-shape.ts`. Raise `VERSION` and write a migration in `save.ts` once saves are out.

## Tests

`npm test -- core` (about 6 s). `testing.ts` sets a scene and shoves at a given place in the bar. The fuzz test sends random commands for
100,000 steps and asks `faults()` after each. The example player must reach 100 people from a new game.
