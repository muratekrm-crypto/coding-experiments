# Simulation

A car is a small real machine. **A cause only damages parts. The machine runs with the parts it has, and whatever that sounds, smells and feels like is the symptom.** Nothing in the game knows a cause and its sign together; only `tests/sim/signs.ts` does.

## 1. How it hangs together

```
command ─▶ game.ts ─▶ module: clock · car ───────────────▶ events (drain)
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
- **Systems** (`machine/`): `crank` push by push and averaged · `breath` air, petrol, compression · `spark` · `valves` · `oil` · `belt` · `electric` · `cooling` · `exhaust` · `road` · `dirt` bowl, wetness, kilometres, smell. They read and write the state in a fixed order. `slow` changes it, `show` turns it into `Signals`.
- **Three speeds, one set of formulas.** `step`: live, 120 times a second. `cruise`: a stretch of road or idling, up to 4 minutes at once. `rest`: standing, up to half an hour at once. So `slow` must stand any `dt`: use `toward(x, goal, dt, tau)`, never `x += (goal - x) * dt`.
- **Time.** An act takes minutes (`minutes` in `content/cars/index.ts`); its event moves the clock; everything that isn't awake lives by `clock.moved`. Only a car with `live.awake` is ticked.
- **Hearing.** A noise starts at a node; `reach` is the best way through the `links` of the metal, shares multiplied. Ears hear the nodes that give sound to the air, the rod hears one node, and what is far below the loudest is drowned.

**Units.** °C · bar above the air outside · V, A · N, Nm · W · km · mm · litres a minute · km/h in wishes and signals, m/s inside · crank 0 to 2 turns, 0 is cylinder 1 firing. A part has `wear`, `damage`, `dirt` from 0 to 1 and `adjust` in the unit of its kind (`kinds.ts` says what each means). A bolt's `turn`: 0 out, 1 right, 1.4 stripped. `loud`: 0 to 1 at the source; a healthy car stays below 0.1 at the rod.

## 2. Adding things

- **A cause:** a function in `content/causes.ts` that damages parts, with some variation, and leaves the traces that damage has made by then. If a sign is missing, a system is missing something: teach it the physics, not the cause. Then list its signs in `tests/sim/signs.ts` and its proper repair in `repairs.test.ts` (both fail until you do), and its look-alikes in `SPLITS` in `tools/sim/fair.ts`.
- **A part:** a kind in `kinds.ts` (what can be seen of it, its life, how it is set), a slot and its bolts in `content/cars/<model>/`. `keklik.test.ts` checks every name and takes each part off and on again.
- **A car:** another `CarSpec`. Number of cylinders, firing order, what the belt drives and whether the fan has a motor are only description.
- **A system** (brakes, wheels, joints): a file in `machine/` with `slow` and `show`, a line in `SYSTEMS`, its slots by name in the spec. What the next step needs goes into `LiveState`, nothing into the run.
- **A way of testing:** `Test` and `Observation` in `observe/types.ts`, a case in `observe/index.ts`. The compiler then asks for its words in `describe.ts`. Add it to `TRIALS`, and to `STEPS` the smallest difference nobody could miss. Compare two copies side by side when something is done to the car, so that chance cancels out.
- **A material:** a row in `content/materials.ts`. Where it works follows from its numbers.
- **A module** (people, jobs, days): its own folder with a `Module`: `init` for its keys of the state, `commands`, and if needed `tick` and `hear`. Then its place in `MODULES` and its types in `sim/index.ts`. `clock.ts` is the smallest example. A module changes only its own keys; to do something to a car it uses `send`.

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
| what the rod and the ear can place | `keklik/metal.ts`: `links`, `air`; `ears.ts`: `din` | |

After turning one: `npm run check`, then read `node tools/sim/fairness.ts` (cause × test, every pair, the clue in words) and `node tools/sim/patches.ts [owner]` (material × place: how well, how long, what killed it).

## 4. Decisions

- `state.rng` is a record, one number per purpose: a stream's memory has to be saved. Every car has dice of its own in `live.dice`, so one car never changes another's luck.
- `ageCar` takes all of `CarContent`, because kinds and materials matter on the road as well. It returns `Trouble`s: what, which day, after how many km, in rain or not, how often, and what they did about it. `diary.ts` tells them.
- Cars at home hear the clock too: standing changes next to nothing. Their driving comes from `car.age`.
- `heat` has `rad`, `exhaust` and `soak` (how much hotter the iron round the fire is than the water) besides `engine` and `ambient`.
- `valve_1` to `valve_8` are slots nobody can reach yet. A tappet set too tight has to burn something.
- `Signals` holds more than the contract asks: `engine`, `belt`, `wheels`, `sparks`, `smells`, `lamps.head`, and `hz` on every noise.
- `observe` changes nothing. The command `car.test` also leaves behind what the test would (a wet belt, a clamp that sits better) and takes its minutes, but it doesn't warm the real car: whoever wants it warm runs it.
- Fair means: for five cars of each cause, of all ages and owners, some fact is at least two noticeable steps apart, a second one at least one and a half, and the sentences differ too.
- The log keeps 600 lines and counts repeats. `car.note` remembers what somebody said about the car.

**Not modelled yet:** brakes, steering, wheels and joints wear and come off, but nothing follows from it; `strangers` is only a list; the road is good enough to load an engine, not to feel a car. **Speed:** a live car takes 0.1 % of real time, a day of the taxi 4 ms, no test more than 25 ms.
