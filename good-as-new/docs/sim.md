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

**Units.** °C · bar above the air outside · V, A · N, Nm · W · km · mm · litres a minute · km/h in wishes and signals, m/s inside · crank 0 to 2 turns, 0 is cylinder 1 firing. A part has `wear`, `damage`, `dirt` from 0 to 1 and `adjust` in the unit of its kind (`kinds.ts` says what each means). A bolt's `turn`: 0 out, 1 right, 1.4 stripped. `loud`: 0 to 1 at the source; a healthy car stays below 0.1 at the rod.

## 2. Adding things

- **A cause:** a function in `content/causes.ts` that damages parts, with some variation, and leaves the traces that damage has made by then. If a sign is missing, a system is missing something: teach it the physics, not the cause. Then list its signs in `tests/sim/signs.ts` and its proper repair in `repairs.test.ts` (both fail until you do), and its look-alikes in `SPLITS` in `tools/sim/fair.ts`.
- **A part:** a kind in `kinds.ts` (what can be seen of it, its life, how it is set), a slot and its bolts in `content/cars/<model>/`. `keklik.test.ts` checks every name and takes each part off and on again.
- **A car:** another `CarSpec`. Number of cylinders, firing order, what the belt drives and whether the fan has a motor are only description.
- **A system** (brakes, wheels, joints): a file in `machine/` with `slow` and `show`, a line in `SYSTEMS`, its slots by name in the spec. What the next step needs goes into `LiveState`, nothing into the run.
- **A way of testing:** `Test` and `Observation` in `observe/types.ts`, a case in `observe/index.ts`. The compiler then asks for its words in `describe.ts`. Add it to `TRIALS`, and to `STEPS` the smallest difference nobody could miss. Compare two copies side by side when something is done to the car, so that chance cancels out.
- **A material:** a row in `content/materials.ts`. Where it works follows from its numbers.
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
| how long an engine lives dry | `cooling.ts`: `WARPS`, `COOKS` | 148 °C, 0.26 per degree and hour |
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

After turning one: `npm run check`, then read `node tools/sim/fairness.ts` (cause × test, every pair, the clue in words) and `node tools/sim/patches.ts [owner]` (material × place: how well, how long, what killed it), and `node tools/sim/drive.ts [cause] [seed]`: once round the loop in words, place by place.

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
- A finger (`car.finger`) stops a tin or a pipe as long as it is there. Soapy water dries within the minute.
- Suction holds a patch on, so the vacuum pipe asks less of tape than a hose does. Something stiff in place of a hanger hums in the floor and cracks the manifold joint.
- `Signals` holds more than the contract asks: `engine`, `belt`, `wheels`, `sparks`, `smells`, `lamps.head`, and `hz` on every noise.
- `observe` changes nothing. The command `car.test` also leaves behind what the test would (a wet belt, a clamp that sits better) and takes its minutes, but it doesn't warm the real car: whoever wants it warm runs it.
- Fair means: for five cars of each cause, of all ages and owners, some fact is at least two noticeable steps apart, a second one at least one and a half, and the sentences differ too.
- The log keeps 600 lines and counts repeats. `car.note` remembers what somebody said about the car.

**Not modelled yet:** brakes, steering, wheels, dampers and joints wear and come off, but nothing follows from it on the road; both front wheels meet the same bump; nobody else is on the loop. **Speed:** a live car takes 0.1 % of real time, on the road with everything it gives off 0.15 %, a day of the taxi 4 ms, a test that drives 25 to 60 ms, any other no more than 25.
