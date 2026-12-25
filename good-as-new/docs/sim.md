# Simulation

A car is a small real machine. **A cause only damages parts. The machine runs with the parts it has, and whatever that sounds, smells and feels like is the symptom.** Nothing in the game knows a cause and its sign together; only `tests/sim/signs.ts` does.

## 1. How it hangs together

```
command ─▶ game.ts ─▶ module: clock · car · drive ───────▶ events (drain)
                        │ acts.ts  hands   · driver.ts  whoever sits at the wheel
                        │ age.ts   the days between two visits
                        ▼
           CarState, plain JSON ◀─▶ car/machine/*  one page per system
                        │
                        └▶ signals ─▶ sound, picture
                                 └─▶ observe(run, test) ─▶ describe, in src/content
```

- **`game.ts`** is the frame: a list of modules, one `dispatch`, one `tick` in steps of 1/120 s, events, saving, and one stream of chance per purpose.
- **`CarSpec`** describes a model, **`CarState`** one car. **`CarRun`** ties the two together and is never saved. For views: `runFor(game.state.cars[id], game.content)` once per car, and keep it until the car leaves or a save is loaded.
- **Systems** (`machine/`): `crank` push by push and averaged · `breath` air, petrol, compression · `spark` · `valves` · `oil` · `belt` · `electric` · `cooling` · `exhaust` · `road` gears, clutch, brakes, grip · `ride` springs and lean · `loose` whatever hangs, rolls or sits loose · `dirt` bowl, wetness, kilometres, smell. They read and write the state in a fixed order. `slow` changes it, `show` turns it into `Signals`.
- **Three speeds, one set of formulas.** `step`: live, 120 times a second. `cruise`: a stretch of road or idling, up to 4 minutes at once. `rest`: standing, up to half an hour at once. So `slow` must stand any `dt`: use `toward(x, goal, dt, tau)`, never `x += (goal - x) * dt`.
- **The drive** (`src/sim/drive/`). `trip.ts` puts a car on the loop and takes it off, `wheel.ts` is whoever drives it for one step (keeps the lane, slows for bends, shifts, stops at the light, turns round), `pace.ts` a sensible foot for bots and tests, `lap.ts` a whole round heard place by place, `glide.ts` the few stretches an owner's memory needs. `drive.hold` changes only what it names; `gear: null` gives the gears back to the car.
- **The road** is data (`content/places/loop.ts`): two lanes, each a closed line with a point at every metre (`at`, `pace`, `surface`, room to the `left` and `right`), named `places`, single `bumps`, and `surfaces` with how rough they are. `car/lane.ts` reads it; nothing else looks into it.
- **Five numbers carry the feel:** `Signals.ride` has `bump` (front, rear), `sway`, `surge` in m/s² and `roll`, `pitch` in radians, `lift` in metres for whoever draws the body. To the right, forwards, up, leaning right and nose down are positive. The pipe, the bottle, the spanner live from these and are never told to make a noise: they run out of room. Dampers, tyres and joints can do the same: change an `AxleSpec` by what the parts have lost, in one place, `rideStep`.
- **Time.** An act takes minutes (`minutes` in `content/cars/index.ts`); its event moves the clock; everything that isn't awake lives by `clock.moved`. Only a car with `live.awake` is ticked. `clock.wait {minutes}` is a tea, `clock.sleep {days}` ends at eight in the morning. Between `clock.aside {on: true}` and `{on: false}` acts take nobody's working day: Cengiz at night, you on a Sunday. Whoever opens that closes it within the same command.
- **Hearing.** A noise starts at a node; `reach` is the best way through the `links` of the metal, shares multiplied. Ears hear the nodes that give sound to the air, the rod hears one node, and what is far below the loudest is drowned.

**Units.** °C · bar above the air outside · V, A · N, Nm · W · km · mm · litres a minute · km/h in wishes and signals, m/s inside · crank 0 to 2 turns, 0 is cylinder 1 firing. A part has `wear`, `damage`, `dirt` from 0 to 1 and `adjust` in the unit of its kind (`kinds.ts` says what each means). A bolt's `turn`: 0 out, 1 right, 1.2 creaks, 1.3 gives, 1.4 stripped. `loud`: 0 to 1 at the source; a healthy car stays below 0.1 at the rod.

## 2. Adding things

- **A cause:** a function in `content/causes.ts` that damages parts, with some variation, and leaves the traces that damage has made by then. If a sign is missing, a system is missing something: teach it the physics, not the cause. Then list its signs in `tests/sim/signs.ts` and its proper repair in `repairs.test.ts` (both fail until you do), and its look-alikes in `SPLITS` in `tools/sim/fair.ts`.
- **A part:** a kind in `kinds.ts` (what can be seen of it, its life, how it is set), a slot and its bolts in `content/cars/<model>/`. `keklik.test.ts` checks every name and takes each part off and on again.
- **A car:** another `CarSpec`. Number of cylinders, firing order, what the belt drives and whether the fan has a motor are only description.
- **A system** (brakes, wheels, joints): a file in `machine/` with `slow` and `show`, a line in `SYSTEMS`, its slots by name in the spec. What the next step needs goes into `LiveState`, nothing into the run.
- **A way of testing:** `Test` and `Observation` in `observe/types.ts`, a case in `observe/index.ts`. The compiler then asks for its words in `describe.ts`. Add it to `TRIALS`, and to `STEPS` the smallest difference nobody could miss. Compare two copies side by side when something is done to the car, so that chance cancels out.
- **A material:** a row in `content/materials.ts`. Where it works follows from its numbers, and `takes` says how long it takes to put on.
- **A way of dying:** first two signs that `signals` shows, then a place for them in `observe/stops.ts`, from what one would sit through once more to the end, then a line in the table of section 5 and a test in `tests/sim/warnings.test.ts`.
- **A way out of a fault:** a line in `WAYS` in `tools/sim/ways.ts`. Every cause needs three.
- **A module** (people, jobs, days with their rent): its own folder with a `Module`: `init` for its keys of the state, `commands`, and if needed `tick` and `hear`. Then its place in `MODULES` and its types in `sim/index.ts`. `clock.ts` is the smallest example. A module changes only its own keys; to do something to a car it uses `send`.

## 3. Constants worth tuning

| What it decides | Where | Now |
|---|---|---|
| idle speed, how it revs | `keklik/index.ts`: `idle`, `work`, `drag`, `inertia` | 0.0178, 430 J, 9.5 / 2.4 / 7 Nm, 0.14 kg m² |
| how people start an engine | `driver.ts`: `CAUGHT`, `HOLDS`, `TRIES` | 700 rpm, 5 s, 4 |
| warm-up (14 min at idle) | `cooling.ts`: `BLOCK`, `INTO_IRON`, `AT_IDLE` | 42 kJ/K, 0.22, 0.36 |
| cool when standing, on the road | `keklik/index.ts`: `core` | 38, 260 W/K |
| when a weak cap boils over | `cooling.ts`: `HOT_SPOT`, `BAR` | 1.6, 22 °C per bar |
| which hose a new cap bursts | `cooling.ts`: `HOSE` | 2.2 bar, 0.55 when worn out |
| when dry iron ticks and smells, loses strength, takes the gasket | `cooling.ts`: `BAKES`, `LABOURS`, `WARPS`, `COOKS`, `AT_MOST` | 155, 180, 200 °C; 5 an hour at `WARPS`, by the square, 36 at most |
| how long bearings live without oil | `oil.ts`: `GRINDS` | 8 an hour at 900 rpm |
| when a hose swells and when it weeps | `cooling.ts`: `SWELLS`, `WEEPS` | 0.7 and 0.85 of what it stands |
| where an open neck runs over | `cooling.ts`: `brim` | 3 % less warm, 5 % less at idle, 25 % less at high revs |
| what nobody sits through | `observe/stops.ts`: `JET`, `RED`, `LIT`, `LOOKS` | 0.6 of steam, 0.9 of the gauge, 0.85 of the lamp for 15 s |
| how long loose nuts hold an alternator | `belt.ts`: `FALLS`, `holdsOut` | while it stands; slips from 0.1 to 0.45 of their grip |
| what soots a plug again | `breath.ts`: `STICKS`; `spark.ts`: `OILS`, `COLD`, `GATHERS` | 0.4 of the choke; 0.13 an hour, eight times that while cold; 0.03 under a baked crust |
| how long a rag or a corner keeps something still | `loose.ts`: `CREEPS`; `acts.ts`: `TUCKED` | 25 and 8 hours of road |
| when a belt slips | `belt.ts`: `STRETCH`, `gripOf` | 1.5 turns of the lever, 1.55 |
| how fast a tight belt eats bearings | `belt.ts`: `BEARING_LIFE`, power 4.2; `bears` | 8700 h; alternator 860 N, pump 560 N |
| when a cracked lead gives up | `spark.ts`: `COIL`, `HOLDS`, `leadHolds` | 27 and 24 kV |
| when a manifold goes quiet | `exhaust.ts`: `STARTS`, `CLOSED`, `GROWS` | 70 to 235 °C, 0.75 of a gasket |
| how often a furred clamp fails | `electric.ts`: `clampOhms`, `aSpot` | 16 mΩ of fur, 1 bad spot in 8 |
| how long every patch lives | `patch.ts`: `STANDS`, `LIFE` | tables; steepness 4 for heat and pressure |
| when loose bolts fall out | `dirt.ts`: `CREEPS` | 400 km |
| what owners put up with | `age.ts`: `STOPS`, `COOLS_OFF`, `patience`; `heed` | 3 stops, 40 min, 20 to 420 s |
| flat and hot from a late spark | `spark.ts`: `LAZY`, `timely`; `cooling.ts` | 26° for closed points; 0.022 more heat per degree |
| when burnt points let somebody turn and turn | `spark.ts`: `passes` | from 0.55 of wear, below 12.4 V |
| what a leak does to the idle | `breath.ts`: `leaksAt`, `shareOf`, `IDLES` | 0.02 of the throttle; its cylinder 0.36 leaner |
| how soft the car is | `keklik/index.ts`: `road.ride` | 27 kN/m in front, 1.3 Hz; 7.5° for each g |
| where the exhaust touches | `loose.ts`: `RUBBER`, `ENOUGH`; `exhaust.room` | 1200 1/s², 1.35 cm up, 3.2 cm along |
| how narrow a tin's band is | `loose.ts`: `RINGS_ON` | 0.045 |
| how a thing in the boot sounds | `content/things.ts`: `kg`, `across`, `hard`, `drag` | |
| what wire on a hanger costs | `patch.ts`: `CRACKS` | a joint in about three weeks |
| what the rod and the ear can place | `keklik/metal.ts`: `links`, `air`; `ears.ts`: `din` | |

After turning one: `npm run check`, then read `node tools/sim/fairness.ts` (cause × test, every pair, the clue in words) and `node tools/sim/patches.ts [owner]` (material × place: how well, how long, what killed it), and `node tools/sim/drive.ts [cause] [seed]`: once round the loop in words, place by place, and `node tools/sim/tempt.ts [cause …]`: the table of section 6.

### What the drive was held against

| | Measured on real cars | The Keklik |
|---|---|---|
| Hard stop | bumpers down 4.3 to 6.3 cm on average (SAE 2024-01-2469, sedans, full braking); up to 9.9 cm in front and 10.9 up at the tail, about 3° for each g (Anderson, AAFS 2008, C9) | 0.75 g on thin tyres: axle down 4.2, up 5.2 cm, 2.2° |
| Pulling away hard | tail 1.8 to 4.3 cm down (Anderson) | 1.6° |
| Lean | 1 to 2° for each g in sporting cars, 4 to 5° in big soft ones (Milliken) | 7.5°, from 1.3 Hz springs and no bar: 2.5 to 2.9° in the bends of the loop. Softer than any of them, on purpose |
| Cobbles at 40 km/h | 0.28 m/s² on average, 1.0 at most; asphalt a third of it (Riga Technical University, ERDev 2022, TF238) | 1.0 and 3: an old car on bad stones. Asphalt 0.3 |
| To 60 and to 100 km/h | a Fiat 124 or Lada of 900 kg takes 18 to 21 s to a hundred | about 8 s to 60 with 55 horses |

## 4. Decisions

- `state.rng` is a record, one number per purpose: a stream's memory has to be saved. Every car has dice of its own in `live.dice`, so one car never changes another's luck.
- `ageCar` takes all of `CarContent`, because kinds and materials matter on the road as well. It returns `Trouble`s: what, which day, after how many km, in rain or not, how often, and what they did about it. `diary.ts` tells them.
- Cars at home hear the clock too. `car.age` lives whole days, nights included, so it leaves the car `live.ahead` of the clock by as many minutes: these pass without it, or until somebody has a hand on the car.
- `heat` has `rad`, `exhaust` and `soak` (how much hotter the iron round the fire is than the water) besides `engine` and `ambient`.
- `valve_1` to `valve_8` are slots nobody can reach yet. A tappet set too tight has to burn something.
- `engine.spark` is degrees late by timing and by points together. It used to know the timing only.
- A noise somebody makes with every bump is heard once for each blow, and `Heard.beat` is `once`. "In every bend" comes from `glide.ts`: which places brought it on, not which cause.
- Things that don't belong (`car.strangers`) lie on the `shelf` of a region, with their place and speed saved. An `edge` leads somewhere; what `turns` beside it may get hold of them. `tool.lay` puts down what a mechanic holds; whatever is still there when the car leaves goes with it.
- On the loop every bump is worked out. In `ageCar` the same surfaces are averages (`jolts`): they shake patches, bolts and hangers, and tip things over edges by chance.
- `car.lean` says where something one adjusts stands while a hand still moves it, for nothing and unwritten, so that a running engine sounds like it. As long as it is `held` it needs no bolts to stay there; let go of, `stays()` in `run.ts` says whether its bolts keep it. `part.adjust` says what was done in the end.
- A finger (`car.finger`) stops a tin or a pipe as long as it is there. Soapy water dries within the minute. A belt that goes round throws off what was poured over it (`FLUNG`, two thirds in 12 s at idle), rain finds its way back to it.
- Suction holds a patch on, so the vacuum pipe asks less of tape than a hose does. Something stiff in place of a hanger hums in the floor and cracks the manifold joint.
- `Signals` holds more than the contract asks: `engine`, `belt`, `wheels`, `sparks`, `smells`, `lamps.head`, and `hz` on every noise.
- `observe` changes nothing. The command `car.test` also leaves behind what the test would (a wet belt, a clamp that sits better) and takes its minutes. An engine that runs lives through these minutes as well, and not one more: a test that stopped early took less time.
- Fair means: for five cars of each cause, of all ages and owners, some fact is at least two noticeable steps apart, a second one at least one and a half, and the sentences differ too.
- The log keeps 600 lines and counts repeats. How `much` a `bolt.turn` says is how far somebody meant to pull; a thread that has gone is a line of its own, `bolt.stripped`. `car.note` remembers what somebody said about the car.

- Reading a log or a diary: what a machine says to warn somebody (`engine.baked`, `engine.laboured`, `fluid.runs`, `cylinder.back`) is an event, but no `Trouble`. Nobody tells it as a story afterwards.
- Old saves get what is new in `LiveState` in `runFor` and `cool`, and go on where they were. The format hasn't changed otherwise.

### What only the road brings out, and who hears it

Seconds it can be heard on one time round the loop (115 seconds, warm engine, ten cars of each; thirty with loose tin):

| | At the wheel | Outside, at the side it is on | From underneath |
|---|---|---|---|
| `hanger_broken` | 0.2 to 0.5: single blows, over the grating and at the lights | 0.2 to 0.5, at the back | 0.4 to 1.0 |
| `boot_roller`, a marble | 0.2, in bends | 2 | 0.5 |
| `boot_roller`, a bottle or a melon | 0.7 to 1.1 | 3 to 4 | 1.3 to 1.8 |
| `tool_left` | 0.3 to 0.6 | 1.1 to 2.0 | 1.1 to 1.5 |
| `loose_tin`, heat shield | 19 to 34 | 26 to 41 | 24 to 40 |
| `loose_tin`, plate at the back | 4 to 19 | 8 to 30 | 5 to 24 |
| `loose_tin`, wheel trim | 2.5 to 6 | 5 to 9 | 5 to 9 |
| `loose_tin`, plate at the front | 0.6 to 1.7 | 4 to 13 | 3 to 10 |

The plate at the front only rings while the engine passes one speed, a moment at every place. `lap` used to drop whatever was there for less than a twentieth of a place, so its owner had heard it and whoever drove hadn't: the witness was right. What has been heard for a fifth of a second all the way round is now told where it was there longest.

**Not modelled yet:** brakes, steering, wheels, dampers and joints wear and come off, but nothing follows from it on the road; both front wheels meet the same bump; nobody else is on the loop. **Speed:** a live car takes 0.1 % of real time, on the road with everything it gives off 0.15 %, a day of the taxi 4 ms, a test that drives 25 to 60 ms, any other no more than 25.

## 5. Nothing dies behind your back

A warning is something the machine does. `signals` shows it, `observe` tells it, and `observe/stops.ts` knows from which of them on nobody would stay. Every test that lets the engine run by itself (`wipe`, `warm`, `wait`, `squeeze`, `drive`) ends there and says `stopped: { by, after }`: what it was, and after how many minutes. The same test with `on: true` sits through what is there and ends at the next worse thing. A warm-up costs the minutes it took and three more for the top hose: next to nothing with an engine that has just come in from the road. In order: `charge` · `needle` · `steam` · `oil` · `iron` (it ticks and smells of paint) · `knock` · `labours` · `thump` (the gasket went while they stood there) · `died`. An engine that is left alone for more than five minutes is turned off by whoever walks past, and `car.stopped` says why.

| What ends for good | What shows first, in this order | From the first sign to the end |
|---|---|---|
| head gasket, for want of water | the needle climbs · the heater blows cold · it boils (`engine.boiled`) · the needle falls back · iron ticks, smells of paint (`engine.baked`) · it loses strength and pings (`engine.laboured`) | 5 to 15 min at idle, 1.2 to 4 flat out |
| bearings, for want of oil | the lamp at once · a deep knock after a minute · no strength after four (`engine.laboured`) | 7 min at idle, 2 on the road |
| a bearing on the belt | a whine, if the belt is too tight · a growl that grows · it wobbles, the belt frays | days |
| the belt | it squeals, looks glazed, then frayed · black dust | weeks, or days beside a wobbling pulley |
| a hose | `look` finds it `bulged` when hot · it weeps and steams · it bursts (`hose.burst`) | hours to days of driving |
| a thread | the bolt `feels: 'creaks'`, then `'gives'`, and stops at each | two more pulls |
| a valve, for want of play | no tick at all from it, and 0 on the feeler · it misses when hot · and when cold | a month with the taxi, half a year with the others |
| the manifold gasket beside a wire | a hum in the floor · a tick when cold | weeks |
| a thing under the bonnet that meets the fan | it slides and knocks on every bump, and `look` finds it | a day or more |

A patch dies like its material (`dies`), and nothing it was holding is worse off for it than before, except where `harms` says so.

- **Water.** A cap taken off a warm engine spills (`fluid.spilled`), and as long as it runs without one, `fluid.runs` says how much has gone over the edge. `fluid.pour` fills up to the neck and says what went in (`litres`) and what ran past (`over`). Full reads above 0.95 when it stands, 0.92 while it runs.
- **Cylinders.** `cylinder.dead` is news about one that ran and has been gone for five seconds, `cylinder.back` when it returns. One that doesn't come in when the engine is started is told once it is sure.
- **The belt.** Finger-tight nuts hold the alternator where the bar has left it until the engine runs. `press` says in `hangs` whether it is too `long` for where the alternator stands, or whether that is `free`.
- **Hands** are told what is in the way (`hiddenBy`), as eyes are.

The three engines that strangers killed, played again line by line: Hayri's (`a1`) died in the second step after a wipe of 25 minutes; now the wipe stops at the steam after 12, with a sound gasket. Gülizar's (`b1`) and Onur's (`b3`) had lost two thirds of their water through a cap taken off a running engine; now it only runs over at high revs, a full one is full, and both live. With as little water as they had then, Gülizar's warm-up stops at the steam after 5 minutes, and Onur's boils at the second lead, ticks and labours at the fourth, and lives.

## 6. Every fault tempts

`tools/sim/ways.ts` has three ways out of each cause, done with the commands a player has. `node tools/sim/tempt.ts [cause …]` lets four owners drive on until they notice something, and prints this. Five cars each, the one in the middle; days to the bakery (Hayri), to the market and up its hill (Bayram), at night (Gülizar), all day long (Fikret). Every fourth day it rains, and the rest of the car is looked after, so that it isn't what they notice. 120+ means nobody noticed anything as long as we looked.

| fault | way | lira | minutes | hayri | bayram | gulizar | fikret | goodbye |
|---|---|--:|--:|--:|--:|--:|--:|---|
| `belt_slack` | **proper**: new belt, set right | 75 | 8 | 120+ | 120+ | 120+ | 90 | a squeal |
|  | **cheap**: the old belt levered tight | 50 | 4 | 120+ | 120+ | 120+ | 70 | the belt flies off |
|  | **quick**: soap on the belt | 40 | 2 | 2 | 1 | 1 | 1 | a squeal again, or it boils |
| `alt_bearing` | **proper**: new alternator | 265 | 12 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: one from the scrapyard | 165 | 12 | 120+ | 120+ | 120+ | 60 | a growl again, or it won't start |
|  | **quick**: Molasses in the bearing | 40 | 3 | 4 | 3 | 4 | 1 | the Engine Molasses washed out, or a growl again |
| `pump_bearing` | **proper**: new pump | 200 | 28 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: one from the scrapyard | 145 | 28 | 120+ | 120+ | 120+ | 30 | a growl again |
|  | **quick**: Molasses in the bearing | 40 | 3 | 1 | 1 | 1 | 0 | the Engine Molasses washed out, or the Engine Molasses was squeezed out |
| `clamp_dirty` | **proper**: both off, cleaned, tight | 50 | 15 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: foil between, and tight | 40 | 3 | 30 | 28 | 32 | 22 | the kitchen foil corroded, or it won't start again |
|  | **quick**: twisted until it bites | 10 | 2 | 1 | 1 | 1 | 1 | it won't start, or it won't start again |
| `plug_fouled`, nothing behind it | **proper**: brushed, and why it fouled put right | 50 | 10 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: brushed | 50 | 10 | 120+ | 120+ | 120+ | 120+ |  |
|  | **quick**: wiped with a rag | 40 | 9 | 11 | 2 | 3 | 1 | no strength, or a beat is missing |
| `plug_fouled`, and a reason | **proper**: brushed, and why it fouled put right | 478 | 93 | 120+ | 120+ | 120+ | 116 | it won't start |
|  | **cheap**: brushed | 50 | 10 | 4 | 2 | 4 | 1 | a beat is missing, or no strength |
|  | **quick**: wiped with a rag | 40 | 9 | 1 | 1 | 1 | 1 | a beat is missing, or a beat is missing again |
| `lead_cracked` | **proper**: new lead | 62 | 4 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: inner tube over it | 40 | 9 | 120+ | 120+ | 120+ | 104 | the inner tube swelled up and tore |
|  | **quick**: tape round it | 40 | 4 | 4 | 4 | 4 | 4 | the insulating tape let go in the wet |
| `hose_split` | **proper**: new hose | 68 | 11 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: inner tube, wired down | 40 | 14 | 120+ | 7 | 11 | 3 | it boils, or a hiss |
|  | **quick**: gum in the split | 40 | 7 | 33 | 0 | 1 | 1 | the chewing gum melted and ran, or the chewing gum came unstuck |
| `cap_weak` | **proper**: new cap, and the tired hose | 130 | 16 | 120+ | 120+ | 120+ | 53 | a hose bursts |
|  | **cheap**: a ring cut from inner tube | 40 | 14 | 120+ | 1 | 17 | 120+ | it boils, or a hiss |
|  | **quick**: new cap, not a word about the hoses | 62 | 10 | 120+ | 120+ | 120+ | 5 | a hose bursts |
| `manifold_leak` | **proper**: new gasket, new nut | 143 | 31 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: tin cut to fit, and the nut | 40 | 27 | 120+ | 18 | 30 | 4 | a tick, or the tin can and clips burnt through |
|  | **quick**: foil pushed in, and the nut | 40 | 19 | 23 | 1 | 2 | 1 | the kitchen foil was blown to shreds, or a tick again |
| `points_worn` | **proper**: new points, gap set | 64 | 18 | 120+ | 120+ | 120+ | 53 | it won't start |
|  | **cheap**: filed, gap set | 50 | 11 | 120+ | 52 | 92 | 12 | it won't start |
|  | **quick**: only the gap, with a matchbox | 50 | 7 | 1 | 1 | 1 | 1 | it won't start, or it won't start, still |
| `vacuum_leak` | **proper**: new pipe | 56 | 4 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: inner tube over it | 40 | 9 | 120+ | 113 | 120+ | 22 | the inner tube ballooned and split beside the clip, or lamp |
|  | **quick**: gum in the split | 40 | 2 | 90 | 7 | 23 | 2 | a hiss again, or a hiss |
| `hanger_broken` | **proper**: new hanger | 55 | 4 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: wire | 40 | 5 | 40 | 11 | 23 | 3 | a tick, or the wire rusted through |
|  | **quick**: tights | 40 | 3 | 8 | 4 | 8 | 4 | the tights stretched until it hung loose, or a clunk again |
| `boot_roller` | **proper**: taken out | 10 | 0 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: a rag under it | 40 | 0 | 120+ | 23 | 50 | 5 | a clunk again |
|  | **quick**: pushed under a seat | 10 | 0 | 75 | 9 | 18 | 2 | a clunk again |
| `loose_tin` | **proper**: screws tight, or new clips | 50 | 1 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: a cable tie | 40 | 2 | 120+ | 120+ | 120+ | 79 | the cable tie snapped, or a rattle, still |
|  | **quick**: gum behind it | 40 | 2 | 36 | 28 | 36 | 16 | the chewing gum came unstuck, or a rattle, still |
| `tool_left` | **proper**: taken out | 10 | 0 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: a rag under it | 40 | 0 | 120+ | 18 | 40 | 7 | a clunk again, or something gets into the fan |
|  | **quick**: pushed down beside the engine | 10 | 0 | 75 | 9 | 18 | 2 | a clunk again, or something gets into the fan |
| `tappet_loose` | **proper**: gap set, nut locked | 125 | 8 | 120+ | 120+ | 120+ | 120+ |  |
|  | **cheap**: Molasses in the gap | 40 | 9 | 75 | 5 | 9 | 2 | a tick, or a tick again |
|  | **quick**: Molasses in the oil | 40 | 5 | 11 | 3 | 4 | 1 | a tick, or a tick again |

What makes the difference is physics that anything else can use, too:

- `Material.takes` is how many minutes it takes to put on; care makes it longer. Rain doesn't get under a lid, acid creeps to a furred pole, a loose tin shakes whatever holds it quiet.
- Thick soot bakes on (`PartState.baked`). Such a plug doesn't get hot enough to burn itself clean, and gathers more. Only `part.clean` with some care gets that off: brushed it is as good as new, wiped it isn't. Half the plugs have a reason, and a reason fouls them again: a **choke cable** full of rust (`look` finds it) holds the choke half shut, and a warm engine smokes black, smells of petrol, idles fast, and has four dark plugs; a **worn guide** lets oil past an inlet valve, and that cylinder smokes blue at idle and leaves its plug `greasy`.
- Points can be filed (`KindSpec.files`: what wear is left). What burnt them goes on.
- A bearing from the scrapyard has run before (`fresh` in `build.ts`): nobody can hear it on the bench.
- A rag beside a thing holds it still until it has crept away; a `nook` of a shelf holds it for `tucked` hours of road, and what is round it is bare metal.

Who I would sell which way to:

| Fault | |
|---|---|
| `belt_slack` | The lever for anybody who drives little. A new belt for Fikret, whose old one flies off within the quarter. Soap for a car that is sold tonight. |
| `alt_bearing` | The scrapyard for everybody but the taxi. New for whoever says "never again". Molasses gets Gülizar to payday. |
| `pump_bearing` | The scrapyard for Hayri, whose car won't outlive it. New for Fikret, who would be back in a month. Molasses for nobody who has to come home. |
| `clamp_dirty` | Clean it: a quarter of an hour. Foil when three others are waiting, and you say so. Twisting is for getting off the forecourt. |
| `plug_fouled` | Brush it for whoever has nothing behind it. With blue smoke, say what a valve costs; somebody like Hayri may rather come by to have it brushed again. Wiping is for whoever you don't look in the eye. |
| `lead_cracked` | Inner tube is nearly as good as a lead, and takes you twice as long. Tape is good until it rains, and in summer that is a while. |
| `hose_split` | Tube and wire for Hayri. A new hose for everybody who climbs a hill. Gum to get home. |
| `cap_weak` | Cap and hose for Fikret. The cap alone for the others, if you tell them about the hose. The rubber ring for whoever keeps rolling, and never for the market hill. |
| `manifold_leak` | The tin for Hayri, with whom it lasts as long as the gasket would. A gasket for whoever works for a living. Foil when the car is sold on Monday. |
| `points_worn` | File them for Gülizar until spring. New ones for Fikret. The matchbox starts it once. |
| `vacuum_leak` | The pipe: it costs a tea more than the tube. Tube when the shop has none. Gum for Hayri, honestly. |
| `hanger_broken` | A hanger for whoever stays. Wire for a month, and it hums and takes the manifold joint with it. Tights for the way home, and for the story. |
| `boot_roller` | Take it out, and what you write on the bill is between you and your sleep. The rag for whoever wants to keep the thing where it is. Under the seat it is back in a week, louder. |
| `loose_tin` | Screws where there are screws. A cable tie where a clip has broken: it is as good, and looks like what it is. Gum holds a month and drops off in the sun. |
| `tool_left` | Take it out and say whose it was. A rag beside it keeps it quiet until the fan gets it, and that is the dearest rag in the street. |
| `tappet_loose` | Set it for whoever stays. Molasses in the gap for Hayri, until the next service. Molasses in the oil for a sale tomorrow. |

No way is best for everybody, and `tests/sim/ways.test.ts` holds that: the proper way costs more money or time than another one, except for things that only have to be taken out; the quick way is back with the taxi within two months; the cheap one is right for whoever only drives to the bakery. For `boot_roller` and `tool_left` the way isn't what tempts: finding it is the work, and what one says and writes on the bill is the choice.
