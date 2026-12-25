# Small Change: architecture

How the code is cut so that many people can work on it at once, and so that a script can play it without a screen. Type sketches show intent; the real types live in `src/` and win once they exist. Change a shared interface only with the lead's agreement.

## 1. Principles

1. **The simulation is pure.** `src/sim`, `src/data` and `src/shared` know nothing of the browser, three.js, the clock on the wall or `Math.random`. Same seed and same commands give the same day, in Node and in the browser.
2. **State is plain JSON.** No class instances, functions, `Map`, `undefined` or cycles inside `WorldState`. Saving is writing it down.
3. **Commands in, events out.** Everything a player, a staff member or a bot does is a `Command`. Everything worth seeing or hearing is a `SimEvent`. Presentation reads state and events and never writes state.
4. **Content is data.** Adding a product, a person, a piece of furniture or an event means adding data, not code.
5. **Features are modules** that register themselves, so that two features rarely touch the same file.
6. **Everything can be driven by a script** (section 9). A feature without a way to test it is not finished.

## 2. Stack

TypeScript (strict), Vite, three.js with `WebGLRenderer` (WebGL 2; WebGPU cannot be tested here and gains us little), Preact with signals for the interface, Rapier (`@dimforge/rapier3d-compat`) for loose cartons and thrown things only, Vitest, Playwright (preinstalled browser, never `playwright install`). Art is built with Blender 5.3 as a Python module and committed as finished files, so that building the game needs only Node.

## 3. Folders

```
supermarket-game/
  index.html  package.json  vite.config.ts  tsconfig.json
  public/              finished files served as they are: packs/ (models), labels/, tex/, audio/, fonts/
  src/
    main.ts            reads the address, starts the app
    app.ts             main loop, Ctx, Module, Stage; modules.ts lists the modules, log.ts and settings.ts belong to it
    shared/            pure helpers: exact, rng, hash, money, packing, grid, headings, calendar, text
    data/              content tables and their types; specs/*.json are also read by Blender; checks/ validates all of it
    sim/               types.ts (the contract), kernel.ts, state/ (what the state looks like), systems/ (the rules)
    save/              ctx.save: codec, places, library of copies, migrations, fitting to new content
    game/              first person: input, camera, interaction, carrying, tools, physics of loose things
    render/            engine, look/, materials, lighting, shop, goods, people, street, fx, hands, overlay
    label/             label engine (Canvas 2D), used by the build and by the own-label studio
    ui/                Preact: tokens, components, hud, screens, icons
    audio/             engine, sound map, music, radio, voices
    stages/            review stages: goods, furniture, people, street, hands, interface
    test/              the test API behind window.__sc, presets, the plan view
  art/                 Blender scripts, label build, sound and music synthesis, sources.json
  tools/               Node scripts: shots, slots, players, bots, loudness, budgets, publish check; lib/ is what they share
  tests/               Vitest specs, browser specs, golden saves
  docs/
```

**What `src/sim`, `src/shared`, `src/data`, the bots and the feet they walk on (`src/game/move`) compute has to be the same in every engine, to the last bit.** Of `Math` they use only what has one right answer: `floor, ceil, round, trunc, abs, sign, min, max, sqrt, imul` and the constants. For everything else there is `import * as exact from '…/shared/exact'`: `exact.sin, cos, atan2, length, length3, square, pow, exp, log, log2`. `x ** 2` is not allowed either: engines take different ways there. In a crowd one last digit decides who goes first, and five minutes later it is another day. `tests/shared/sources.test.ts` reads the sources and says what to use instead. The screen may use all of `Math`: what it finds out reaches the world only through commands, and those are written down with their numbers.

## 4. Conventions

- Metres, seconds, radians. Y is up. The street is z > 0.5, the shop z < 0, x to the right when looking at the shop from the street. Walls are 0.5 m thick and fill whole cells of the furniture grid (`content.md`, A).
- A piece of furniture has its origin in the middle of its footprint on the floor and faces +z at rotation 0. `rot` counts quarter turns counter-clockwise seen from above.
- Headings of people and cameras turn the same way, in radians: 0 looks to +z (the street), π/2 to +x. They equal `rotation.y` in three.js; only a camera looks the other way and needs `heading + π`.
- A package has its origin at the bottom centre; the middle of its label faces +z.
- In Blender the front faces −Y and Z is up; the exporter converts.
- Money is a whole number of cents. Prices are multiples of 5.
- Game time is seconds since midnight. One tick is **0.1 s of real time** and, at normal pace, 9 s of game time (40 s per hour).
- Ids are lower snake case and never change once saved: `vob_garden_peas`, `wall_shelf`, `halloran`. Things created in play get numbers from one counter in the state.
- Angles of view: eye height 1.62 m, crouched 1.05 m, vertical field of view 58 degrees by default, at 16:9; for other windows see 7.9.
- Code: small files, named exports, no default exports, no barrel files, comments only where the reason is not visible. No `any` in shared interfaces.

## 5. Simulation

```ts
interface Sim {
  readonly state: WorldState;                  // read only outside src/sim
  readonly derived: Derived;                   // never saved: walk grid, slot index, sight blockers
  tick(): void;                                // exactly 0.1 s
  do(command: Command): CommandResult;         // at once: { ok: true, ... } | { ok: false, reason: ReasonCode }
  drain(): SimEvent[];                         // events since the last call, in order
}
interface SimSystem {
  id: string;                                  // also names its random stream
  part: TickPart;                              // its place in a tick
  init?(c: SimContext, game: NewGame): void;   // adds its own branch of the state
  tick?(c: SimContext): void;
  commands?: { [type: string]: (c: SimContext, command) => CommandResult };
  on?: { [type: string]: (c: SimContext, event) => void };        // hears events of every system
  derive?: { [name: string]: (state, derived) => unknown };       // makes entries of derived
  deriveFixed?: { … };                         // the same for what follows from rooms and furniture alone
}
interface SimContext { state; derived; rng(name?); emit(type, fields); do(command); newId(); layoutChanged(only?: 'cartons') }
```

- Each system owns one branch of `WorldState` and is the only one that writes there; others ask through helper functions it exports or through events.
- Types grow by declaration merging, so that a feature brings its own state, commands and events in its own file:

```ts
// src/sim/systems/orders.ts
declare module '../types' {
  interface WorldState { orders: OrdersState }
  interface CommandMap { 'order.write': { product: ProductId; cartons: number } }
  interface EventMap   { 'order.arrived': { order: number; cartons: number[]; express: boolean } }
}
```

- Order of a tick: clock, weather, street, arrivals, minds, movement, attention, tills, staff, goods, money, story, statistics: the `part` of a system. The list `src/sim/systems/index.ts`, one line per system, is the order in which they are set up; new ones go to the end. A system that is new to an old save is set up when it is loaded.
- Events are heard by other systems as soon as the command, or the turn of the system in a tick, that caused them is over. After an error a system only misses its turn; `ctx.log` has the details.
- An entry of `derived` is made when it is first read and thrown away by `layoutChanged()`. It may depend on nothing but the state. If only cartons on the floor were moved, `layoutChanged('cartons')` keeps the entries of `deriveFixed` (`walls`, `freeFloor`, `slots`, `walkGrid`); so these may not read entries of `derive`. Cartons in racks and in hands change no layout.
- `rng()` gives every system its own random stream, saved with the state, so that a new feature does not change old days.
- The player is part of the state: once per tick the game sends `player.pose`. Distance rules use `canReach()` (reach 2.6 m); bots reach everything. Commands of staff carry `by`, the number of their body.
- `replay()` lives through a recorded game again, `hashState()` compares two worlds.
- Speed target: a full day with 150 customers in under 2 s in Node on this machine.

**Main branches of the state:** `clock, rng, money, shop (rooms, front, furniture with its slots, cartons), dirt, bodies, range (lines, prices, rules), orders, shoppers, regulars, households, staff, tills, street, weather, rival, story (headlines, chapters, goals, notes), notebook (pairings, recipes, pins), stats, player`.

**Naming.** Commands: `noun.verb` (`slot.pour`, `price.set`, `till.scan`, `door.sign`). Events: `noun.past` (`slot.poured`, `shopper.noticed`, `till.paid`, `lamp.lit`).

### 5.1 Shelves, slots, packing

`src/data/specs/furniture/<group>.json` holds the measurements that model, simulation and pointer share: size, levels (height, depth, width, clearance, side), slots per level, access sides, sight height, storage type. `src/data/specs/packages.json` holds size, stacking and label area of the 26 package shapes: how many `stack`, how many degrees bags `lean`, how far flat things in a tray stand `apart`.

- A **slot** is one stretch of one level for one product: `furnitureId:level:index`, counted from below and from the left. It stores `product, count, pulled, batches`; prices belong to products.
- `pack(slotSize, package)` in `src/shared/packing.ts` returns columns, rows, layers, capacity and the position of every unit: front row first, each row from the left, each stack from the top. Units occupy positions `pulled` to `pulled + count − 1`, except that an incomplete last stack stands on the board (`takenPlaces()`). Customers take the first ones, so gaps open at the front; facing up sets `pulled` to 0. `packCarton()` does the same for cartons. Simulation, renderer and hands use the same functions, by product through `src/data/fitting.ts`; `frontOf()` and `unitAt()` in `src/sim/state/shop.ts` turn positions into places in the world.
- Neighbouring slots with the same product count as one display, also across two shelves side by side: `displaysOf()`, `displayAt()` in `state/displays.ts`. `derived.slots` holds every slot with its place and its neighbours.
- **Goods** (`state/goods.ts`) are a `Stock` in slots and cartons (`count`, and `batches` by last good day, only for goods that go off) and a `Unit` in hands, baskets and on the belt. A batch may carry the price of a yellow sticker; `priceOfUnit()` asks for that first. A unit that was taken remembers the price on its tag (`seen`).
- **Hands** (`state/people.ts`) are the same for the player and for bodies: `right` holds what one works with, `left` a basket, a bag, or up to eight flat cartons. A carton in the right hand is only a number; the carton stays in `shop.cartons` and says who carries it. A **tray** is a carton of kind `tray`: a slot is swept into it, and it is gone when it is empty.

**Commands** of the shop. `by` is the body that acts, without it the player. Those with a star need reach and free or fitting hands. Each is refused with a reason from `ReasonMap` and then has changed nothing.

| Command | Does | Event |
| --- | --- | --- |
| `slot.pour` * | carton or tray → slot, as many as fit or `count`; faces up by itself if there is no room behind | `slot.poured`, `slot.faced` |
| `slot.sweep` * | slot → open carton or tray in the hands, or a new tray | `slot.swept` |
| `slot.take`, `slot.putBack` * | front unit ↔ right hand or basket | `slot.taken`, `slot.returned` |
| `slot.face`, `slot.swap` * | slide to the front; exchange two slots | `slot.faced`, `slots.swapped` |
| `slot.exchange` * | the tray in the hands ↔ what stands in a slot; that goes to the slot `to` if it is given, free and in reach, otherwise it is on the tray then | `slots.swapped` or `slot.swept`, `slot.poured` |
| `slot.reserve` | what an empty slot is for | `slot.reserved` |
| `goods.discard` * | all or only what is spoiled, from slot, carton or hand, or from the basket of whoever does not shop | `goods.discarded`, `basket.discarded`, `goods.lost` |
| `carton.take`, `carton.put`, `carton.store` * | carry; put on the floor or on a stack; into a rack | `carton.taken`, `carton.put`, `carton.stored` |
| `carton.open`, `carton.flatten`, `cards.drop` * | lid; empty carton under the arm; into the cage or to the kerb | `carton.opened`, `carton.flattened`, `cards.dropped` |
| `furniture.buy`, `.move`, `.sell`, `.paint`, `.switch` | with everything on it when it moves; sold for 60 % | `furniture.bought`, `.moved`, `.sold`, `.painted`, `.switched` |
| `room.buy`, `room.use`, `room.paint`, `front.paint` | rooms that touch ours | `room.bought`, `room.changed`, `front.changed` |
| `line.open`; `order.write`, `.clear`, `.repeat`, `.send`; `order.express` | supplier lines; the order form; one carton by Cousin Bram | `line.offered`, `line.opened`, `order.written`, `.cleared`, `.sent`, `.arrived`, `carton.arrived` |
| `price.set` (* with a `slot`), `price.rule` | tag by hand; rule of a department | `price.changed`, `price.ruled`, `costs.changed` |

Events about goods name the places of `pack()` in the slot and in the carton, one for each unit, in the order in which it is to be seen and heard. `slot.fill` puts goods into a slot out of nowhere, for tests and pictures only.

**For other systems.** Goods and money change hands only through these; `audit()` in `src/test/audit.ts` finds whoever cheats, `expect(audit(sim)).toEqual([])`.

| Helper | For |
| --- | --- |
| `sellGoods(c, [{ unit, price }], { buyer, by })`, `loseGoods(c, product, count, why, by)` in `systems/money.ts` | tills, thieves, accidents. The caller has taken the units out of the basket before |
| `spend(c, cents, entry)`, `earn(c, cents, entry)`, `canPay()` | every other cent. `spend` gives back false if there is too little; bills pass `{ anyway: true }` and may push the cash below 0 |
| `putEverythingDown(c, by)` in `systems/cartons.ts` | carton and flat cartons stay behind. `removeBody()` does this by itself |
| `count(c, 'looks' or 'noticed', product, slot)`, `countVisitor(c)` in `systems/stats.ts` | minds and doors. Taken, returned and sold units are counted from events |
| `soakCartons(c, hours, strength)`, `offerLine(c, line)` | weather; story |
| `whyNotHere()`, `landingOf()`, `roomInSlot()`, `previewOrder()` | what a command would answer, for ghosts and prompts |
| `stockFigures()`, `daySheet()`, `weekBookOf()`, `forecastSunday()`, `faceOf()`, `suggestedPrice()` | screens |
| `isAllInReach()` in `systems/ways.ts` | the way check before something is placed, on half metres. What it accepts can be walked, with a pram in most places (5.2) |

**The day.** What was not named may happen at any time.

| Phase | Only then | On entering it |
| --- | --- | --- |
| morning (clock stands) | `shop.open`, `room.buy`, `order.express` | paper man, costs (Mondays) and fair prices, rules write tags, lines are offered, vans unload |
| open | `shop.close`, `order.express` if Bram can be here before closing | |
| closing | | customers finish; then evening |
| evening (clock stands) | `day.end`, `room.buy` | Cousin Bram if he is still on his way, power, on Sundays rent, the ledger and the count are closed, `day.closed`: the day sheet is ready |

Everything ordered before `day.end` stands on the pavement (or in the loading bay) next morning, on Sundays too. It comes with one van, so it counts together for the minimum and the fee. What is paid in the evening is in the book of the next day, so that a printed day sheet never changes. Books and counts are kept by product for 14 days, then by week. All numbers one may want to tune are in `src/data/economy.ts`.

### 5.2 People

Shoppers, staff, pedestrians and regulars share one body type in the state (`src/sim/state/people.ts`): position, heading, speed, what both hands hold, mood, and a gesture (`look, reach, put, queue, pay, talk, wave, sigh, kneel, sweep …`) with start, duration and target; `progressOf()` says how far it is. Minds decide, movement executes, the renderer animates what it reads.

**Walking** is `systems/movement.ts` with `src/sim/nav`. A mind says where, never how: `walkTo(c, id, goal)`. People find a way round furniture, cartons and each other, keep to the right, turn their shoulders in aisles of 1 m, take turns where somebody stands in one, step aside, ask to be let through, and look for another way when they do not get on for 2.4 s. The player is somebody like them; a script that plays (`bot`) has no body and is in nobody's way.

| Goal | Where that is |
| --- | --- |
| `{ to: 'slot', slot }`, `{ to: 'side', piece, side? }` | in front of a slot, or anywhere along a side; beside those who are there, or near by until a place is free |
| `{ to: 'queue', piece }` | the end of the line at a till, then by itself up to its points `queue` and `customer` |
| `{ to: 'stand', piece, point }` | a point of a piece of furniture, such as `operator` |
| `{ to: 'door', door, side }`, `{ to: 'away', way? }` | just inside or outside a door; out of sight along the street |
| `{ to: 'point', x, z, heading?, pass? }`, `{ to: 'body', body }` | a place, with `pass` without a stop there; beside somebody, 0 the player, also if they walk on |

| Event | When |
| --- | --- |
| `walk.arrived` | stands at the goal and looks the right way; for `queue`: in front, at `customer` |
| `walk.blocked { reason, by }` | not got on for 3 s because of `people`, or all places at the shelf are `taken`. It goes on trying. `by`: who is in the way, 0 the player, null nobody in particular |
| `walk.failed { reason }` | gave up and stays where it is: `unreachable`, `gone`, `stuck` (15 s), `taken` (15 s at a shelf, or the line at the till is full). The mind has to think of something else |
| `walk.excused { to }` | says excuse me to somebody who stands in the way |
| `walk.rescued { from }` | is off the floor, because furniture arrived or for any other reason, and begins to come out: on foot, a second or two of quick steps, never in one jump. Until then `walks[id].out` is the way |
| `walk.helped { goal, how, at }` | the watch had to help somebody (see below). For tests and tools: it tells of a mistake, not of the shop |
| `queue.joined`, `queue.reached`, `queue.left { piece }` | stands in line at `place`; has come to rest at `customer` (`place` 0) or `queue` (1), time for `till.join`; has another goal, or a moved shelf made the line shorter |
| `door.opened { door }`, `door.passed { way }` | a closed door begins to open for somebody; somebody went `in` or `out` |

The **next in line** comes by itself: as soon as the one in front gets another goal (after `till.done`), everybody closes up, one after the other, and `queue.reached` follows. Who has begun to unpack at `queue` finishes that before they step up. They leave the one who has paid room to get out first: until that one has turned their back to the counter, and with a pram on either side until the pram is away. Whoever has to cross a line goes round its end if that is not much further, or else somebody takes a step back in time; those who stand at `customer` and `queue` never do. Whoever is first and on the way to the counter lets somebody out once, and then not again for 40 s; a pram in line that others keep from its place tips up. These two have the counter before them, all the others the back of whoever is next.

In the body, new at every tick and to be interpolated between two: `x, z`; `heading` of chest and head, the short way round; `speed` in m/s; `course`, the direction in which it moves, which differs from `heading` in small steps and when squeezing; `gait`: `stand`, `walk`, `turn` (on the spot), `shuffle` (small steps in any direction, up to 0.45 m/s, out from under a shelf 0.9), `squeeze` (sideways past somebody or through a gap); `waitsFor`, the body it stops for (0 the player) or null. `state.walking` has the rest: `walks[id]` (goal, route, `post` where it is going to stand), `queues[piece].line`, `doors[id].open` 0 to 1 and `heldBy`.

| Helper | For |
| --- | --- |
| `walkTo(c, id, goal, { pace })`, `stopWalking`, `turnTo` in `systems/movement.ts`; commands `body.walk`, `body.stop`, `body.turn` | minds, staff, story. A new goal replaces the old one, without a stop |
| `walkingTime(world, id, goal, from?)`, `canGetTo()` in `nav/ask.ts` | seconds without other people, Infinity if no way leads there; up to 0.4 ms each in a full shop, so not for everybody at every tick |
| `standsAt(world, till, 0 or 1)`, `lineOf(world, till)`, `hasArrived(world, id)` | who is at the till, who waits, whether somebody is where they were sent |
| `addBody()`, `removeBody(c, id, why)` in `systems/bodies.ts` | removing somebody leaves cartons behind and books what they have not paid for as lost |
| `shutOffFromWheels(world, wish)` in `nav/wheels.ts` | the sides of shelves, and tills, that prams and wheelchairs get to now and would not with this piece there. `isAllInReach()` in `systems/ways.ts` asks the same for people on foot, and `furniture.buy` refuses by it; this one is only for a warning. 5 to 15 ms: ask when the wish has changed, not in every frame |
| `reasonOf(state, id)` in `nav/watch.ts` | why somebody on the way does not get on: `line`, `taken`, `aside`, `gesture`, `people`, or null |
| `exitPoint(way)` in `nav/places.ts` | where people come from: round the corner at the end of a lane (7.15) |

**The floor.** `derived.walkGrid` is made of rooms, walls and furniture: points 0.25 m apart with the free room around each; it is kept when only cartons move. `derived.walkFloor` adds the cartons on the floor. Between furniture people need a metre, prams and wheelchairs too; half a metre is closed to everybody, and `furniture.buy` refuses what would only leave that. Beside a carton 0.5 m are enough on foot. Where a way is wider than 2.4 m (`ROOMY` in `nav/route.ts`) nobody is drawn towards somebody who stands there. Only staff enter storage rooms. What depends on one floor alone is kept with `keep(floor, name, make)`, never in `derived`.

**Only what hangs together with the street is floor.** Legs fit through a gap a little narrower than what a way is planned through, so a place can be free and still no way leads out of it. `waysFor(floor, body)` therefore knows, for each width, only the points one can get to from the street; the rest is an island and counts as closed. `footOf()` is the point of it on which somebody has their foot, nobody's legs take a step after which there is none, and whoever has none all the same is led out at once (`rescue.ts`). For somebody on this floor there is always a way to every other point of it. The one exception: a shopper in the shop does not go out by one door and in again by another to get to a shelf or a till (`waysBetween()`); where no other way is left, that is `unreachable`. What goal, post, route and `there` may be at the same time stands at `Walk` in `state/walking.ts`, and `walksOf(sim)` in `tests/sim/nav-helpers.ts` checks it for everybody: call it in every tick of a test that sends people about.

**Room for elbows** (`nav/mover.ts`). Somebody is an oval as wide as their shoulders, and with a basket also the box that sticks out ahead of them on the left: `fitTogether(a, b)` says whether two have room beside each other like that, `goesAcross()` whether somebody would reach through somebody else for a slot. A place at a shelf is one where both are so (`findRoomy` in `nav/plan.ts`), or else any that is free; where there is none one waits a step behind and looks past a shoulder. Walking, people leave each other air, more with a basket. Whoever does not get on for a while loses patience, step by step, and does with less. A pram that has not come a metre further for 4 s tips up on its back wheels and is as narrow as its parent until it is out of there: without that two or three of them in a dead end can hold each other for good. The player is a round one of 0.28 m who gives way to nobody, so whoever goes round them takes a side only if there is room to spare; the picture (`apart.ts`) keeps 0.3 m free where they stand.

**The watch** (`nav/watch.ts`) is a net that should have nothing to do. Whoever wants to get somewhere, has not come 2 m further for 12 s and has no reason one can see gets a new way, then another place, then has to give up the goal (`walk.failed`), and after 19 s is led there or out into the street, on foot. It is about the person: a new goal does not begin it anew, and whoever comes back to one to which they knew no way has not got on, whatever they did in between. With one other person close by it is four times, with more twenty times as patient. `state.walking.helped` counts, and `tools/bots.mjs` prints it. If it is not 0, look for the mistake, not for a wider net.

On the plan: `?plan=grid,routes,queues,feet`, and `near:x:z:metres` to look closely. `node tools/lab-walking.mjs` plays whole days with a crowd without minds and reports jams, touches and speed; with `--baskets` some of them carry one.

### 5.3 Attention and minds

Shoppers see only what somebody in their place could see, and what they see decides what they buy (`design.md` 2.1). What the numbers do to a day, and why they are as they are, is in `balance.md`.

| Where | What |
| --- | --- |
| `data/attention.ts`, `minds.ts`, `wants.ts`, `kinds.ts` | every number: what catches the eye; how people decide, wait and judge, and how many come; how much each of the fifty groups is needed or tempting, and in which aisle people look for it; who comes |
| `sim/look` | eyes without a mind: `look.ts` (`lookRound()`: every slot in sight of somebody, and how strongly it draws), `light.ts`, `why.ts` (the factors one by one, and what made the difference for somebody), `kin.ts` (what belongs together), `pull.ts` (the window seen from the pavement), `report.ts` (what the tools show) |
| `sim/mind` | a file for each thing a mind does: `person` (makes somebody), `plan` (what next, searching, asking), `round` (at which shelf), `sides` (where one stands before it, how far that is, who fits), `thought` (noticed: go there or not), `buy` (in front of the shelf), `price`, `choose`, `pay`, `outside` (the line before the door), `doors` (which one, and is there room inside), `visit` (basket, home), `say`, `score` |
| `systems/attention.ts`, `minds.ts`, `arrivals.ts` | points twice a second; everybody's steps; the plan of the day |
| `mind/rhythm.ts`, `mind/early.ts` | when people come: waves with a trickle between them, and never a dead quarter of an hour. Who waits before the sign is turned |
| `state/shoppers.ts`, `state/looks.ts` | `state.shoppers[id]`: list, money, what they are `doing`, what is in their eye. `state.looks`: floor, lists and visits of today and yesterday. `state.town`: reputation, and what people think of the prices |

Everything in sight gets points: height × facings × order × display × light × distance and angle × doorway × appetite. They fade, and come again with the next look. Above a limit the goods are noticed (`shopper.noticed`); then the person thinks for a moment and decides with price, purse and list. A mind never uses what the person has not seen: `seen`, `need.known` and the yesterday of those who were `local` are all it has. Whoever stands before a shelf and looks for something looks along it to its end: for them points do not fade, but only three looks add up (`points.sought`), and a closer look makes up for part of a short row or poor light (`closerLook`). If they find one thing before the end they fetch it, and look on where they left off (`keepRest`, `leftToLook` in `mind/plan.ts`). All tastes and chances of a person follow from one number, `luck`: with the same numbers the same people come into another layout, so that two shops can be compared.

| Event | When, and what for |
| --- | --- |
| `shopper.entered { kind, party }`, `shopper.turnedAway` | through the door; or not let in, and on they walk: after 14 s before a packed shop (less than 2.2 m² of floor for each), after 40 s in line beside the door, after five tries to get through it, when no way leads in for them (a pram before a gap that is too narrow: they shrug there and remark `narrow`), or when the shop closes |
| `shopper.noticed { product, slot, point, isWanted, child }` | something has caught an eye. `child`: the little one in the pram has pointed at it |
| `shopper.remarked { key, product, group, slot, reason, point }` | says something. Keys in `data/text/remarks.keys.ts`. `reason` is one of `misses` in `state/looks.ts`, or null: behind a `not_found` what was to blame, behind `dear` that the purse is too small |
| `shopper.asked { of, group, product }`, `shopper.helped { by, knows }` | asks somebody of the shop, 0 is the player, and has got an answer |
| `shopper.paired { product, with, slot }` | has taken something because it goes with something else they have, want or saw |
| `shopper.left { score, bought, cents, whims, needs, without, causes, seconds }` | out again: the whole visit. `without`: what they did not get, and why |
| `basket.taken`, `basket.returned { piece }` | in passing, at the stack |

**When the closing hour strikes** (`hurry()` in `mind/plan.ts`), whoever has something finishes the shelf before them and goes to pay, and whoever has nothing yet looks once more, at the shelf they stand at or one close by. Nobody lets go of what the hand is on. `tooQuiet()` in `tools/bots/verdicts.ts` holds it to 15 s at a stretch with nobody at a counter.

**To be seen in the body.** `aim.slot` is where they are going; the hand holds the unit from the end of `reach` on.

| Moment | Gesture, seconds, target |
| --- | --- |
| has noticed something; compares in front of it | `look` 0.7, the goods; the step slows |
| takes a unit | `reach` 0.7, above 1.5 m 0.9, below 0.6 m 1.2 on one knee; the unit |
| puts it into the basket or under the arm | `put` 0.6, up from the knee 1, the second of the same 0.4; no target |
| too dear, with the thing in the hand | `look` 1, the own hand; then `put` back as long as `reach`, the slot |
| too dear, without touching it, or stands with a pram before an aisle that is too narrow; gives up looking for something | `shrug` 1.7; `scratch` 2.6 |
| asks | `talk` 1.6, the head of the other one |
| in line, with 60, 35 and 12 % of the patience left | `watch` 2.4, `fold` 6, `sigh` 1.7 |
| no way leads to the till, or not for as long as their patience lasts: puts everything down and goes | as when the line is too long |
| stuck on the way out: after half a minute folds the pram up and carries it, and in the end squeezes past sideways | none; `radius` goes from 0.5 to 0.28, and then to 0.14 |

**For the tools of the player** everything is in `look/report.ts`, worked out from the state when it is asked for; in the evening it is about the day that is over. `reportOn(world, slot)` has the one word why these goods go as they go (`verdict`), all factors (1 is ordinary), whether there is room for prams, and the tally of the block of slots with the same product; `mostLookedAtNeverBought`, `darkestCorner`, `floorUse`, and for the glasses `views` (who looks where) and `inEyesOf(world, id)`. Counts per slot and product are in `state.stats`.

**Why somebody went without** is one of `misses` and is settled when they give up (`whyMissed` in `mind/plan.ts`): `reasonFor()` in `look/why.ts` puts one thing right after the other (height, light, facing up, more of it, its own kind) and names the one with which this person would have found it. `missedGoods(world)` counts them by group and reason, `mainMisses(world)` keeps the main reason of each group. The words are in `data/text/reasons.ts`, once: the day sheet, the glasses and what people say outside all take them from there, and `tests/remarks/words.test.ts` holds the remarks to them.

**To add something**

| What | Where |
| --- | --- |
| a person of the story | `shopper.send { kind, luck, needs, money }`, or `sendPerson(c, wish)`. In a need, `product` means only this one will do, and `known` is the slot where they expect it |
| a kind of people, a pair of goods, a piece that shows goods well | a row in `kinds.ts`; `pairs` and `displays` in `attention.ts` |
| something people do not like about a place (dirt, a smell) | a line in `nuisances` (`mind/places.ts`), and what it costs in `score.flaws` |
| something that changes what everybody has an appetite for (weather, a headline) | a line in `moods` (`mind/appetite.ts`) |
| something that changes the list, the aim, the wishes or the hands of somebody | raise `shopper.turn` with it: what they have eyes for is worked out only then. Whoever forgets it gets a game that goes on differently after a save, and `minds-save.test.ts` says so |
| signs that say what stands where | `partOf()` in `look/kin.ts`: what people think a shelf is for |
| goods in places without a shelf | `shelvesOf()` in `look/shelves.ts`; `LOOKING` in `systems/attention.ts` says while doing what people have eyes for goods |

On the plan: `?plan=stock,gaze` (who looks where, at what, and what they want), `stock,looks` (how many noticed each slot and how much was sold from it, on the shelves themselves, and how the day went), `paths` (where people walked and stood). A layer may also draw on the fronts of the shelves (`front`) and have its say beside the plan (`notes`), see `src/test/plan/layers.ts`. `node tools/lab-attention.mjs` plays days without pictures and prints what each factor does; `--only light,price`, `--days 12`, `--set points.notice=6` to try a number.

### 5.4 The till

From the moment somebody stands at the counter with a basket until they turn to leave, everything belongs to the tills: `systems/tills.ts` (commands), `src/sim/till` (`customer.ts` what customers do by themselves, `belt.ts`, `clerk.ts`), `state/tills.ts` (`state.tills[piece]`), all numbers in `src/data/tills.ts`. Length, width and speed of the belt, tray and bag are in the `till` block of `specs/furniture/counters.json`, because model, hands and rules share them. Any piece of furniture with a `till` block and the points `operator`, `customer` and `queue` is a till.

A visit goes through the stages `goods` (basket → belt → bag), `purse` (looks for the money), `cash` or `card`, `laid`, `signing`, `signed`, and `goodbye`. Two people have room: who is served, and who is next behind the divider. The next one is served as soon as the one before has paid, so their total may be there before they have stepped up: then they find the money on the way, and the hand goes to the tray with the last step.

**For minds and movement.** A till moves nobody; it only says when, sets gestures, and takes what is in the hands.

| Who | Does |
| --- | --- |
| mind, on arrival at `customer`, or at `queue` behind somebody who is served | `till.join { till, by, payer }`. It is refused with `till_taken` if two are there already, and with `out_of_reach` further than 0.45 m from the point. `payer` may name any of: `way` (`round` notes, `exact`, `small` coins, `card`), `honest`, `patience` in seconds (25 to 90), `generous` 0 to 1, `secondsPerUnit`, `account` in cents. Without it: honest, round notes, half generous, patience at random |
| movement, on `till.called { place }` | there is room for one more at `customer` (0) or `queue` (1). When `till.done` names the first one, the next one walks from `queue` to `customer`; their goods go on by themselves |
| mind, on `till.done { outcome, record, seconds, patience, service }` | the customer turns to leave. `paid`: with a bag in the left hand; `nothing`, `impatient`, `quit`, `gone`: with empty hands. `record` and `service` (0 to 1) are for the score of the visit |
| mind, at any time | `till.quit { by }`. `till.waited` tells of the signs of impatience, `till.mistaken` of everything that went wrong |

`body.purse` holds real coins and notes. Put them there with `fillPurse()` from `src/shared/coins.ts` when a body is made, otherwise the till draws some; nobody ever pays with a piece they do not have. If the purse is too small they give something back (`till.declined`, `too_dear`).

**Whoever serves** stands within 1.2 m of `operator` with free hands. `by` is a body, without it the player.

| Command | Does | Event |
| --- | --- | --- |
| `till.enter`, `till.leave` | step in and out, at any moment; nothing is lost. The player relieves staff, staff relieve nobody. With `clerk` (pace, mistakes, neatness) the rest happens by itself. Walking away is leaving | `till.entered`, `till.left` |
| `till.scan`, `till.weigh`, `till.type` | over the scanner; loose goods (`loose` in their data) under the right picture, all of one kind at once; the price of torn bars. A wrong key or price is put right by the customer: `accepted: false`, nothing is rung up. `till.mistaken` then says what it is (`product`) and what was pressed (`as`) | `till.rung`, `till.mistaken` |
| `till.ask` | what something with torn bars costs, if nobody remembers. Honest people know it, others remember it a little cheaper (`rememberedPrice`) | `till.asked` |
| `till.putAside` | what the customer does not want any more, from belt or bag | `till.setAside` |
| `till.give`, `till.takeBack`, `till.handOver` | coin by coin into the hand; hand it over, or nod if nothing is due. `short` is said at once and one goes on; what is too much comes back from honest people | `till.given`, `till.takenBack`, `till.paid`, `till.tipped` |
| `till.layCard`, `till.pullLever`, `till.tearSlip` | the imprinter; the customer signs before the third (`till.signed`) | `till.cardLaid`, `till.leverPulled`, `till.slipTorn`, `till.paid` |
| `till.collect`, `till.deposit` | the basket with goods nobody bought into the left hand (then `slot.putBack`, or `goods.discard` for what fits nowhere; the last one makes `basket.emptied`), and back onto the counter | `till.collected`, `till.deposited` |

- `nextMove(state, till)` in `till/clerk.ts` is the next faultless command, for bots, tests and hints.
- **Price:** `priceAtTill()` is the lower one of now and of the moment when the unit was taken (`Unit.seen`). Loose goods cost their price per unit; the grams are for the needle.
- **Places:** `BeltPlace { at, side }` is in metres from the end at the scanner to the middle of the thing, and from the middle line towards the customer. Events also carry `point`, the place in the world. Seen by the operator the belt comes from the right (local −x). `sizeOnBelt()` says how large a thing lies there.
- **Unpacking** goes by the handful: `put` with the place of the first thing as `target` and those of the others in `others`, two next to each other, three if they are small, wide or heavy ones alone. They lie there when `duration` of the gesture is over, one `till.laid` each, with `after`, the seconds by which its sound comes later than the first. The hand is back when `visit.busy` ends. Per thing that is `secondsPerUnit`. Whoever is still walking does not unpack or pay yet.
- What happens to customers here shows in their faces: `moods` in the data says how far `body.mood` goes down with a mistake and a long wait, and up with neat change and a good visit. Nothing is decided by it.
- The basket stands on the edge of the counter meanwhile: `till.baskets` in `counters.json` has the place for each of the two.
- `till.rung` has everything for hands and sound: where each unit lay, its place in the bag, price, running total, how many are left, streak. `till.paid` has the pieces on the tray, the change as it was handed over, what came back (`returned`, and `instead` if all of it did) and whether it was neat, with the fewest pieces.
- Goods at tills are counted by `goodsAtTills()`; the audit and `stockFigures()` use it. A counter at which somebody stands can neither be moved nor sold (`in_use`); goods left on it stop only the sale. What a customer took after the total stays on the counter when they pay (`till.leftBehind`).
- The drawer never runs out of coins; the sum is the shop's cash.

## 6. Presentation

```ts
interface Ctx { sim; do(command); newGame(game); load(state); pause(reason); resume(reason); settings; log; root; test }   // and ui, save, …
interface Module {
  id: string;
  init?(ctx: Ctx): void | Promise<void>;       // one module after the other
  reset?(ctx: Ctx): void;                      // another world: after init, a new game, a load
  event?(ctx: Ctx, event: SimEvent): void;
  tick?(ctx: Ctx): void;                       // after every tick, once its events are delivered
  frame?(ctx: Ctx, dt: number, alpha: number): void;   // alpha: position between two ticks
  pause?(ctx: Ctx, paused: boolean): void;
}
```

Modules are listed in `src/modules.ts`, one line each. A module may offer an interface on `ctx` (`ctx.view.goods.flash(slot)`), declared in its own file and set in `init`. Give commands through `ctx.do`: their events reach all modules before it returns, so that sound and movement begin in the same frame. Always read `ctx.sim` anew; a load puts another one in its place. An error in one module is logged and does not stop the others.

**Main loop** (`src/app.ts`). Real time is collected into ticks; frames interpolate between the last two ticks. First-person movement, hands and pointer run at frame rate. When the page is hidden the game pauses. After a frame longer than half a second the game goes on where it was.

**Without 3D.** A module that works with `ctx.view` says `needsView: true`. `?blind=1` leaves these out: tests that listen, save or count open the page that way, because everything in 3D has to wait for a render slot (9).

**Address.** `?stage=goods` opens a review page (`src/stages/goods.ts` exports `stage: Stage`, with modules and a preset of its own), `?plan=1` the plan view, `?test=1` the test mode; `&preset=slice&seed=7` choose the situation.

**Interaction.** Each frame `game/interact` casts one ray, through the middle of the picture or the free cursor, against simple boxes taken from the state, not against meshes, and finds one `Target`. Verbs register for a kind of target and a button. The nearest thing one can do something with wins. Outline, prompt and press belong to the same picture: 7.12.

## 7. Rendering

- **One material for the world.** Every solid mesh carries, per vertex: position, normal, detail coordinates in metres, a material number and baked shade (ambient occlusion). A small table (from `src/data/specs/materials.json`, the single source for Blender and shader) turns the number into ink, roughness, metal, coat and grain. Colour variants replace table rows per instance. This keeps the style in one place (`render/look/*`, 7.10), and lets furniture be drawn in a few batches.
- **Labels** live in a texture array, one layer per product, 512 × 256. Every package shape maps its wrap to that rectangle. Goods are drawn instanced, one draw per shape and level of detail; units on far shelves use the light version.
- **Signs and lettering** in the world are shapes, letter by letter (7.14); prices are instanced digits.
- **Light:** one sun, an **irradiance volume** for everything else (sky through the real windows, bounce, lamps, with blocking by furniture), computed in a worker when the layout or the hour changes and blended over; an environment capture for gloss; contact shade under and inside furniture (7.5). No other real-time lights. Furniture, people and building throw shadows, packages do not. The shadow maps are grids that lean with the light, so that uprights are columns and shelves are rows and their shadows have straight edges: one map for the street and one for each kind of way into the rooms (front, glass roof, side street). A picture of the front of the house makes the edge of a patch of sun softer the further it is from its window. `src/render/sun.ts` explains it.
- **People** are skinned meshes on one skeleton with baked clips, look-at and reach on top, fewer bones and updates far away.
- **Quality levels** (low, medium, high, listed in `src/render/quality.ts`) change resolution, shadow size, anti-aliasing and extras, never game rules. Automatic mode watches frame time and changes resolution first.
- **Never** allocate per frame in hot paths; no per-item objects for goods; dispose what is removed.

**One picture.** The module `view` prepares it: it places the camera, follows rooms, furniture and lamps of the state, and works out sun, sky and exposure. Then come the `frame` hooks of goods, people and everything else, listed between `view` and `picture` in `src/modules.ts`. The module `picture` draws: shadow maps that are out of date, now and then the small picture that polished things mirror, the scene, the finishing pass.

`ctx.view` (interface `View` in `src/render/view.ts`) offers `world` and `casters` (the scene, and what stops the sun), `materials`, `solids`, `furniture`, `doors`, `feet`, `volume`, `lamps`, `fittings`, `house`, `hour`, `camera`, `passes`, `marks`, `quality`. Rules for whoever adds a mesh of their own:

- `matrixWorld` is yours: nothing updates it. Whoever culls by hand sets `frustumCulled = false`.
- What throws a shadow needs a second mesh in `casters` with `materials.get({ depth: true, … })`. After a movement call `ctx.view.touch(z, radius)`, or the shadow stays behind.
- `ctx.view.passes.add((camera, pass, detail) => …)` runs before each view is drawn: `eye`, `mirror`, and for the sun `inside` (up to three times, once per kind of way in), `outside` and `front`. Set `visible` and `instanceCount` there. `detail` stretches the distances at which light versions begin.
- Everything on the graphics card is freed by whoever made it. After many rounds of coming and going the numbers in `__sc.perf()` have to be the old ones (`tests/render/browser.mjs`: 60 rounds every time, 200 at a milestone).

### 7.1 Packs

A pack is one `.wasm` file (section 8 says why): the 8 bytes of an empty module, then a custom section named `sc` whose content is

```
"SCPK"   u32 version (1)   u32 flags (bit 0: body is raw deflate)   u32 jsonBytes   json   body
```

The body is a row of typed arrays. The JSON says `{ kind, name, blocks: { [name]: { type, n, off, filter? } }, meta }` with `type` one of `f32 u32 u16 i16 u8 i8`, `off` in bytes and a multiple of 4, `filter` optionally `shuffle` (bytes regrouped by position to compress better). `art/kit/pack.py` and `tools/lib/pack.mjs` write packs, `src/render/pack.ts` reads them, one test compares all three.

Kinds: `solids` (furniture, building, props), `goods` (packages and loose goods), `people` (skeleton, parts, clips), `sounds` (encoded clips).

### 7.2 Vertices

All meshes of a pack share the blocks `position, normal, uv, mat, index`; `meta.meshes[name]` gives `lods: [{ v: [first, count], i: [first, count] }]`, `bounds`, `sockets` (named points with a heading; one that has the name of a sliding part goes with that part) and `moving` (parts with their own pivot, such as a door or a lever).

| Block | Type | Content |
|---|---|---|
| `position` | f32 × 3 | metres |
| `normal` | i16 × 4, normalised | xyz normal, w openness (1 open, 0 fully shaded corner), baked |
| `uv` | f32 × 2 | detail coordinates in metres; on label faces 0 to 1 over the label, u right, v up |
| `mat` | u8 × 4 | material number, colour slot (0 fixed, 1 to 3 chosen per piece), edge (how convex, for wear and highlights), flags (1 label, 2 lamp glass, 4 glass, 8 cloth that sways, 16 worn: edge is the share of the second ink, and the surface is smoother there, 32 lamplit: edge is how much light a lamp of the building throws on it) |
| `joints`, `weights` | u8 × 4 each | people only, weights normalised |

The **last** of the `lods` also throws the shadow: leave out what is too thin for it, such as spectacles or wires. Each piece may bring its own colours for the slots 1 to 3, and slot 1 may take on the pattern of another material.

`src/data/specs/materials.json` lists the materials: number, name, ink, roughness, metal, coat, grain (name of a layer in the detail texture array), grain size and strength. Blender code refers to materials by name. Five fields are optional: `second` turns the grain into a pattern whose mask mixes the ink with this one (where the piece chooses its colour, the next colour slot takes its place), `glow` is light of its own as a multiple of the ink, `opacity` belongs to glass, `grainReach` is the distance in metres at which the grain is gone (5 unless given; more for bricks, boards and slabs), `sheen` belongs to print and is the share of its gloss that a label keeps (0.3 unless given). Whoever needs a new material adds a row at the end of its kind, with a number from the block of the task: A02 60 to 79 (all taken), A05 80 to 109, A06 110 to 149; later tasks get theirs in their brief.

**Grains** are drawn by `art/textures`: a function with `@layer("name", metres)` in `wood.py`, `stone.py`, `metal.py` or `cloth.py`, the name at the end of `grains` in `materials.json`, then `python art/textures/build.py name --sheet a.png`. A layer holds four grey fields in one picture: tone (or the mask of a pattern), roughness, and how the surface leans along u and v. `mouth` (`drawings.py`) is no grain but sixteen fields with drawn mouths; the third colour number of a piece picks one (7.3). `asphalt` is ready and not yet used by any material. `?stage=furniture&show=materials` shows every material side by side.

### 7.3 People

One skeleton for everybody, parts that every body can wear, clips that every body can play, and one recipe per person in `src/data/specs/people`. The workshop is `art/people` (`python art/people/build.py`, how to add to it: `art/people/README.md`), its product the pack `people`. In the game `cast.ts` reads that pack and `pose.ts` turns person, clip and time into matrices; both lie in `src/render/people`, for A07 to build on. `?stage=furniture&show=people` shows everybody (`__sc.furniture.show('people', { x: 6.4, z: -2.95, heading: Math.PI })` in front of the counter), `show=clips` every clip; the code of both is `src/render/review/people.ts`.

```ts
const cast = createCast(await loadPack<PeopleMeta>('packs/people.wasm'));
const poser = createPoser(cast);                                                      // poser.joints rows of a matrix per person
poser.pose(cast.figures[id], cast.clips.reach_high, seconds, matrices, at, shift);    // what 7.8 wants, from `at` on
poser.socket('grip_r', matrix);                                                       // of whoever was posed last, in the space of the person
```

**Joints.** 38 that clips move, in the order of `meta.rig.joints`, parents first: `pelvis, spine_01, spine_02, spine_03, neck, head, belly, clavicle, upperarm, lowerarm, hand, thigh, calf, foot` (the first 21, `rig.core`: people far away need no others), then `ball, fingers_01, fingers_02, thumb, jaw, lid, brow, skirt_front, skirt_back`. From `clavicle` on all but `jaw` exist twice, `_l` before `_r`. A person looks to +z, the left hand is at +x, the soles stand at y = 0. In the rest pose the arms hang 38° off the body. Joints of arms and hands have their y axis along the bone, back to the shoulder; all others have the axes of the world.

**Cloth round the legs.** Aprons, skirts, coats and every hem that is worn over the trousers hang from `skirt_front` and `skirt_back`, left and right, which sit in the hips. A thigh that comes forward pushes the front, one that goes back the back, in a crouch the heels do, and then the cloth falls, a little late. The workshop works that out (`hang` in `clips/act.py`) and writes it into the clips like the turns of any other joint; the game has nothing to add.

**Helpers.** Six more joints that no clip moves, rows 38 to 43: `shoulder` (between `clavicle` and `upperarm`), `elbow` (`upperarm`, `lowerarm`), `knee` (`thigh`, `calf`), each left and right. A helper sits where the second of its two joints sits, is turned halfway between what both have turned away from the rest pose, and has the mean of both sizes. They keep the volume of a bent limb. `pose.ts` computes them (`turnHelpers`); `rig.helpers` lists the pairs. In the game three more rows follow: two for the eyes, which `loosenEyes` takes out of the head, and one for what somebody always has in the left hand, a briefcase, a handbag or a walking stick (`src/render/people/belongings.ts`). It hangs and swings from the hand, a stick stands on the floor and goes with the right foot. While the hand has a basket or a bag, briefcase and handbag go under the arm, and stick and umbrella hang by the crook over the forearm, straight down.

**Bodies.** A body is a size per joint in that joint's own axes; children do not inherit it. Children, broad and old people are the same skeleton with other numbers.

**From clip to person.** `pose` does five things, and `art/people/strip.py` the same for the pictures of the workshop; `tests/art/people.test.mjs` compares the two.

1. Turns of the clip, joint by joint against the parent, mixed between two frames. Two clips can be mixed here, before all the rest.
2. The usual posture (a stoop, arms held off a broad body) before the turn of a joint, the resting face after it.
3. Feet stand where the clip puts them, times the length of the legs, and the legs follow.
4. `touch`: a hand that rests on the own body finds that place on every body: hip, pocket, folded arms, a carton before the belly.
5. `goals`: a hand that takes or sets down something goes to one place in the room, whoever does it, and `shift` moves that place. Between the second and the third frame of a goal the hand is there. A loop whose hands never let go, like `sweep`, has all four outside the clip; the actor plays it with the whole body and keeps mood and breath out of its back, so what the hands hold stays where it touches the floor. Who is too short goes up to 6 cm on tiptoe; what still lacks after that stays a gap here, so choose the clip by height. In the shop `hands.ts` closes it: hips, a step of the right foot, shoulder, side and toes, a lower grip, at last only the tips of the fingers, and children hop (`hop.ts`).

**Clips** run at 30 frames a second. `clip.marks` names the moments the game acts on, `clip.mouth` when the mouth changes (`rest` is the usual mouth of the person), `clip.contacts` when each foot carries weight. Heights are above the floor, distances in front of the pelvis. A leg that carries is almost straight: 7° remain in the knee, 12° in `walk_heavy`, 16° in `walk_old`. No hand and no foot goes faster than 6 m/s in any clip, and no part of an arm turns more than 45° from one frame to the next; the test sees to that. All that end start and end in the usual stance, except where the table says otherwise.

| Clip | Seconds | What the game has to know |
|---|---|---|
| `idle_1, idle_2, idle_3` | loop 6, 9, 7 | at ease; changes the leg; rocks on the toes and sighs |
| `idle_pocket, idle_behind` | loop 8, 9 | a hand in the pocket of an apron, humming; hands behind the back, inspecting |
| `look_around` | 3.6 | left, then right |
| `reach_high` | 1.9, `grab` at 0.80 | right hand, 1.76 m high, 0.46 m in front: for things on the board at 1.66 m |
| `reach_middle` | 1.5, `grab` at 0.60 | right hand, 1.16 m high, 0.54 m in front: boards at 0.90 and 1.28 m |
| `reach_low` | 2.7, `grab` at 1.17 | right hand, on one knee, 0.25 m high, 0.50 m in front: boards at 0.14 and 0.52 m |
| | | all three end with the thing before the chest (`grip_r` 1.09 m high, 0.32 m in front) |
| `put_in_basket` | 1.3, `drop` at 0.63 | starts where the reaches end; basket in the crook of the left arm |
| `basket_stand, basket_walk` | loop 6, 1.1 | the same basket, at `basket_l` |
| `carton_walk` | loop 1.1 | a carton 0.40 m wide between `grip_l` and `grip_r`, which hold it 0.10 m above its bottom |
| `carton_put` | 2.0, `put` at 1.03, `pat` | from `carton_walk` to a counter 0.95 m high whose edge is 0.48 m in front; ends with free hands |
| `pay` | 2.6, `clink` three times, `coins` at 1.87 | coins from the left palm to the counter, 1.01 m high, 0.55 m in front |
| `take_bag` | 2.1, `grab` at 0.67 | right hand at the handles, 1.21 m high, 0.51 m in front; ends with the bag hanging from `grip_r` |
| `sweep` | loop 1.6, `stroke` at 0.02 | both hands on a broom, the feet stay. The stick runs through `grip_l` (above) and `grip_r`, 0.25 m apart, and ends 1.15 m below `grip_l`: on the floor for the first 0.64 s, from 0.5 m on the right to 0.3 m on the left, then up to 0.1 m above it on the way back. The brush lies flat, its long side points away from the person |
| `talk_1, talk_2, talk_3` | loop 4.4, 5, 4.8 | easily; telling a story; point by point |
| `nod, shrug, laugh, wave_hello` | 1.1, 1.7, 3.0, 2.3 | |
| `wait_folded` | loop 6 | arms folded, a foot taps |
| `look_at_watch, scratch_head` | 2.4, 2.6 | the watch sits at `wrist_l` |
| `stop, turn_left, turn_right` | 1.3, 1.2, 1.2 | the body moves on its own way, see below; `stop` starts where `walk_easy` starts |

| Walk | Metres a loop | Metres a second | |
|---|---|---|---|
| `walk_easy` | 1.28 | 1.20 | strollers |
| `walk_brisk` | 1.51 | 1.62 | knows where to go |
| `walk_old` | 0.84 | 0.66 | short, careful |
| `walk_heavy` | 1.18 | 0.98 | broad, rolling |
| `basket_walk`, `carton_walk` | 1.25, 1.01 | 1.10, 0.95 | |

Walks stay on the spot; the game moves the person. Both numbers count for legs of usual length: times `figure.legs` for a person. Play a clip at `speed of the person / (clip.speed × figure.legs)` and no foot slides (measured: under 1 cm). `stop` and the turns have their way in `cast.roots`, three numbers per frame from `clip.root` on: metres to the left, metres forwards (both times `figure.legs`), radians. Add them to the place of the person, or it slides.

**Sockets** (`rig.sockets`, axes of their joint): `grip_l, grip_r` middle of a held thing; `basket_l, basket_r` a handle in the crook of the arm; `wrist_l, wrist_r`; `crown`, `glasses`, `remark` (0.2 m above the hair). A unit of goods hangs in `grip` with its middle, a bag or basket with its handle. Things hang upright: take the place from the socket and only the heading from the person.

**Mouths** are twelve fields of the grain picture `mouth` (`meta.mouths`): `rest smile grin open_1 open_2 open_3 oh doubt sour sad whistle chew`. `batch.setInks(id, skin, NO_INK, field, 0)` on the part `mouth` changes it. Lids, brows and jaw are joints: a glance or a blink of the game's own turns them after step 2.

**A recipe** (`halloran.json`):

| Field | |
|---|---|
| `name, age, height, eyes` | the build refuses a recipe whose person comes out more than 1 cm taller or shorter |
| `kind` | strangers only: the kind of `src/data/kinds.ts` they stand for. Five or six recipes per kind, all of them named in `src/data/strangers.ts`; a test counts |
| `skin, brows, iris` | inks; `iris` is the ring round the pupil, `cocoa` if nothing is said |
| `head` | numbers of the modelled head: `width, jaw, chin, double, cheeks, jowls, age, nose` (a kind), `nose_out, ears, eye_gap, lid, brow, mouth` … all in `art/people/head.py` |
| `resting, mouth` | degrees by which brows (`brow_l, brow_r`: `[lift, worry]`; worry lifts the inner ends, below 0 they sink) and lids (`lid_l, lid_r`: how much lower) rest elsewhere; usual mouth |
| `hair, beard` | `style`, `ink`, `second` for streaks of another ink (grey hair is clay with milk, or steel with oat; steel alone looks blue in a warm room), numbers in `with`. Styles: `bun, wreath, short, crop, mop, bob, curls, cloud, plaits, tail`; beards `full, chin`, moustaches `brush, walrus, curl` |
| `hat` | `part` (`cap, hat, headscarf, turban, wrap`), `inks`, `pattern`, numbers in `with`. Hair ends under it by itself |
| `build.base` | a body of `builds.json`: `thin, heavy, broad, tall, child, stooped, old`. It brings sizes and a posture |
| `build.scale` | size per joint `[x, y, z]`, instead of that of the base; the right side follows the left |
| `posture` | degrees per joint: `[bend, turn, lean]`, instead of that of the base |
| `idle, walk` | usual clips |
| `vary` | rows of choices. A choice says per part: other inks; `{ inks, pattern }`; `null`, left at home; `true`, put on (its entry says `"worn": false`). The first row changes most |
| `wear, items` | `part`, `inks` of the slots 1 to 3, `pattern` (a material with `second`), numbers in `with`. To wear: `shirt, jumper, cardigan, jacket, coat, cape, dress, pinafore, skirt, trousers, dungarees, boilersuit, apron, legs` (bare, in socks or stockings), `shoe, boot, bowtie`, listed from the skin outwards; what is hidden is left out by itself. Items: `spectacles, spoon, pencil, bows, satchel, shoulderbag, kitbag, braces, toolbelt, key, scarf, newspaper, cloth_over, peg, clips`, and one of `briefcase, handbag, stick, umbrella` |

What can be chosen of every garment, hat and hair style stands in `art/people/README.md`.

A regular's file is named by the `person` of a body, a stranger's by nobody. **Who comes is decided by the simulation:** `state.faces` (`systems/faces.ts`, `state/faces.ts`) gives every body with a `look` like `pensioner-3` somebody from `src/data/strangers.ts` as soon as it stands in the street: first those of the kind who have never been, then whoever has been away longest, never one of the last four of the kind; `nth` says how often that one has been before. It is in the save, so everybody is still themselves after a reload. **What they wear** follows from it: `outfits` in `looks.ts` orders all combinations of `vary` once, so that neighbours in the order differ in the first row and never repeat within a week or two, and the `nth` visit wears the `nth` of them. Rooms without a simulation (`?stage=`) let `createLooks` keep the same book for themselves. `cast.people[id]` keeps of it what the game needs: name, height, eyes, usual clips, mouth, `shut` (radians by which a lid turns until it covers the eye; `closeLid` in `puppet.ts` goes there from half closed on), and `parts` with shape, inks and pattern (`off`: stays at home until a choice puts it on), and for strangers `kind` and `vary`: `[place in parts, inks | null | true, pattern?]`. Budget: 7,000 triangles near, 2,500 far; about 100 KB per person in the pack, clips together 110 KB. Turns lie in the file as differences from frame to frame, because that packs better.

The hands of the player have their own skeleton with full fingers.

### 7.4 Labels

Sheets of 2048 × 2048 with 32 labels of 512 × 256, cut into the layers of the array at load time. `labels/index.json` maps a product to sheet and cell.

How the picture lies on a package is written in `packages.json` and explained at `LabelArea` in `src/data/types.ts`; the shapes in `art/goods` and the layouts in `src/label` both follow it. `wrap` goes around with its middle in front, `panels` shows front and right side and repeats them behind, `face` covers the front only. On `uv`, u runs to the right and v upwards over the whole picture. Tops, lids and seams take a material, or continue the colour of the picture's upper or lower edge, so labels end in a plain or striped edge.

The picture is pressed or stretched to fill 512 × 256. Whoever draws a label draws it for an area of `around` × (`to` − `from`) metres and scales it at the end.

### 7.5 Light from everywhere

`src/render/light/` works it out, and nobody has to call it: `view` hands it house, stock, lamps and the hour in every picture.

```ts
ctx.view.volume.brightnessAt(x, y, z);                 // [red, green, blue] of a white surface, the mean of all directions
```

- **The way.** `plan.ts` turns house, furniture, goods and cartons into boxes and panels. `worker.ts` puts them into cells of 0.25 × 0.19 × 0.25 m (`scene.ts`) and lets light go through them in 48 × 8 directions, then four rounds from surface to surface in 18 × 8 (`solver.ts`); what later rounds would bring is added at once. The inner loops are C (`kernel/kernel.c`), compiled to a few kilobytes in `kernel/binary.ts`: after a change run `node src/render/light/kernel/build.mjs`, which needs clang; a test notices when it was forgotten. All of it runs in Node, without chance: the same shop gives the same numbers.
- **What is kept.** Light adds up, so there is one solution for each of 23 hours and one for all lamps that are on. `light.ts` keeps the two hours around the present one and the next, and `mixer.ts` mixes them with the lamps on the graphics card: all 17 layers in half a second of change, a sixth of them per picture while only the clock runs.
- **When it is solved again.** At once after something was built, moved or switched, first roughly, then finely; goods and cartons are looked at every half a second and followed every six, and only if a slot went from empty to a few, half or full. A single carton on the floor changes nothing. The worker needs about 0.2 s for an hour of the first shop and 0.9 s for the whole plot.
- **Form.** Three textures, one per colour, four half floats per cell; x runs fastest, then z, then y, so that heights are layers. The four numbers c say what a **white, matt surface** facing n sends back: `c0 * n.x + c1 * n.y + c2 * n.z + c3`. Sun that arrives directly is not in it, the shader adds that; what it throws back is.
- **Sampling.** The shader asks half a cell in front of the surface. Walls are two cells thick: each half holds the light in front of it, so nothing leaks and no corner goes dark. Beyond the box the light fades within half a metre to that of the street, `outsideLight()` in `light/sky.ts`; when a lamp shines out of the window, the pavement gets it from the volume.
- **From the specs.** Boards, sides and backs stop light, a rack of wire stops a fifth, and things without boards are blocks up to their `sight`. A lamp much longer than wide is a line of light. `lamp.shines: 'around'` is for lamps without a shade; all others throw most of it down. A new piece needs nothing else. Our lamp in the street stands in `STREET_LAMPS` (`solver.ts`) and in `town.lamps`: whoever moves one moves both.
- **Not honest on purpose.** Daylight counts for seven times more indoors, so that shop and street are both well lit in one picture. Lamps count for an eighth of their light by day, but in full where the day does not get to (`GLOOM` in `mixer.ts`): a room without windows needs its lamp at noon too. Surfaces send back less colour than they have, and less of the light of lamps, which keeps islands islands. Green and blue inks take warm light without most of its colour (`cool` in `look/solid.ts`), so mint does not turn khaki.
- **Where the street ends.** Bars, woodwork and glass in the outer quarter metre of an opening have the light of the street, like the front beside them; the inner quarter metre lies half way to the light of the room. `scene.ts` lists these cells as `mouths`, for every pane there is: a new window needs nothing. Only what is written into the volume is changed (`harmonics.ts`), never the light that goes through, so a room stays as bright as it was.
- **Around a shade** (`lamp.shines` not `'around'`) half a metre of air has only light that has met a wall or the ceiling before (`solver.ts`), or the enamel would mirror the bulb that it hides.
- **The first picture** of a world waits for the first light and for all labels, also of what people carry (`ctx.view.isLit`); until then nothing is drawn, and lids stay shut. In test mode `advance()` waits for the fine one, so pictures are always the same.
- **Exposure** gets used to the volume where the eye stands (`daylight.ts`): before the tone curve a white surface usually has 0.6 to 0.95; brighter rooms are toned down by most of the difference, dimmer ones lifted a little.
- **More light in the shader** goes into `material/shaders/light.ts`, its uniforms into `WorldUniforms` in `material/materials.ts`. All eight fetches of an opaque pixel are taken (7.11): anything new has to be arithmetic.
- **Contact shade:** `const foot = ctx.view.feet.add(); foot.set(x, z, width, depth, heading, strength, y, round); foot.remove()`. Furniture has it already. Cartons: strength 0.9, `y` of the carton below. People: one per person, about 0.42 × 0.3 m, strength 0.6, `round` 1.
- **Review page:** `?stage=light`: white balls in the air, slices through the cells, lamps one after the other, a shelf that moves in front of the window, and eight places where mistakes would show.

### 7.6 Solids: furniture, doors, cartons

```ts
const solid = ctx.view.solids.add('carton', { x, y, z, heading }, { inks: ['oat', null, null], shadow: true });
solid.moveTo(place);  solid.move('flap_front', angle);  solid.highlight(true);  solid.socket('hold_l', matrix);  solid.remove();
```

- All solids together are one draw call for what is solid, one for glass and one per map for shadows, however many there are. `Solid` (`src/render/solids/solids.ts`) also has `paint`, `wrap` (a pattern), `glow` (lamps and lit signs), `shade` (deep in a shelf), `label` and `show`. A solid is plain in the inks it is given: what brings its own colours says so with `inks: shapes.get(name).inks`. Shadows and mirrors follow by themselves.
- **A new pack** of furniture or building parts: the file from `art/kit` in `public/packs`, its name in `src/render/solids/packs.ts`. `ctx.view.solids.shapes.add(await loadPack(…))` adds one later. A piece of furniture appears as soon as there is a shape named like its kind (`ctx.view.furniture.missing` lists the kinds without one), a door as soon as there is one named like its opening in `rooms.json`; until then the building has a plain door.
- **Copies.** What stands in rows may have further shapes called `wall_shelf_b` and `wall_shelf_c`: the same piece with the same sockets and other scars. The number of the piece decides which one it shows.
- A model counts from its lowest edge: `stands: 'ceiling'` puts that at ceiling − `h`, `'hung'` at `bottom`, everything else on the floor. A piece with parts called `hour`, `minute` and `second` shows the time by itself, and the radio stands on the socket `radio` of a counter (`ctx.view.furniture.radio`, its sound comes from the socket `speaker`).
- `ctx.view.furniture.get(piece)` is the `Solid` of a piece, `ctx.view.doors.get('shop_door')` that of a door.
- The light version begins at eight times the radius of a thing, never nearer than 2.2 m, and that times `detail` of the quality level.
- Rooms and fronts are built in code (7.14).

### 7.7 Goods on the screen

`src/render/goods` draws every unit and every carton of the state: slots, cartons anywhere, flat cards under an arm and in the cage, price tags. What others may ask stands in `types.ts` and is `ctx.view.goods`, once the module `goods` has loaded:

- `mark(target)`: the outline around the next unit of a slot, all of it, a whole display, a tag, a carton; `null` for none. `front` follows by itself when that unit is taken.
- `wave(slot, { x, delay, speed })`: the next time its rows slide forward they do so from this place on, column by column, as fast as a hand goes along. Call it before `slot.face`.
- `suit(map)`: a strip of coloured paper in the rail of these slots, `'own'`, `'free'` or `'aimed'`; whatever is not in the map loses its strip.
- `knock(slot, strength)`: its board gives way by up to 5 mm and comes back, and the tag on it nods.
- `hold(matrix)`: where the carton, tray or flat cards of the player are, once per frame. Without it they wait low in front of the camera. The way into the hands and a throw belong to whoever calls it, the way down to the floor or into a rack to the goods.
- `unit(product, kind)`: a package from the pool, for hands, baskets, bags, belt and tray. Units in the state of bodies and tills are **not drawn by the goods**: whoever draws the body or the till asks for them and says where they are. Give the `kind`, then `__sc.goods.counts()` compares state and picture for `hand`, `basket`, `bag` and `till` too. Asked for in the frame of `slot.taken`, a unit flies out of the shelf to where you move it. `unit.moveTo(matrix, size)` also draws it smaller, as a picture on a key.

**The state decides, events only move.** Every picture looks at what changed in the slots and cartons; an event (`events.ts`) adds where a unit comes from and when. So a missing event costs only its movement, and after a jump in time (`advance` with `fps: 0`, a loaded game) everything stands where the state says. All durations are in `pace.ts`, which `src/audio/map/stock.ts` and `cartons.ts` read as well: a poured unit sets off at once and touches the board after `POURS`, exactly when it is heard, and that is when the board gives way under a full row. `startOf(n)` says when unit n of a stream leaves: slowly at first, twelve a second after half a second; `tippedAt` and `sweptAt` do the same for a tray. `stream.ts` lines up several pours and exists once in the picture, once in the sound and once in what one feels; all are told the same events. `rows.ts` says which unit fills a row or the slot. Change a number there and nowhere else.

**A new package or label** is a new file and no code: a shape in the pack `goods` with the name of the package (`lods` 0 to 2, 7.1), a label sheet (7.4). Without them a product is a plain box, tin or bottle in the colour of its brand; `__sc.goods.missing()` names them.

**How it is drawn.** A slot is a `Bunch` in the `Crowd`: rows of numbers that change only with the slot. Before each pass the crowd takes the bunches in view, picks a version by distance (`LIMITS`, for a package of 0.1 m radius, measured with `node tests/goods/browser.mjs switch`) and draws all units of one shape in one call. `sight.ts` says which units can be seen at all and what stands around them. From that `material/shaders/shelf.ts` works out the light: gap to the board above, neighbours left and right, what stands in front and on top, and what the board above throws back. A shape that grows narrower at the top (a bag, a bottle) says in `packages.json` with `shoulder` from which height on: light gets past there. Nothing is baked, so it is right when a tin is gone. `shades.ts` adds the dark on boards and between rows. `wobble.ts` is the hand that put them there: turn and shift by place, less in neat rows, and a tone of its own for every unit. `bartrays.ts` puts the printed cards under bars; their colours, like shapes and inks of single products, stand in `shapes.ts`.

**Close labels** (`closeup.ts`): the first row of a bunch nearer than `LIMITS.close`, and whatever one holds, shows its label at 1024 × 512. That is a second array with room for eight, filled while the game runs: `closeprint.ts`, a worker, prints with the same engine as `art/labels`, one label at a time, for the nearest products from `LIMITS.ask` on. So the picture is there before anybody is close enough to see it change, and until then, or if no worker starts, the usual one is shown. Whoever is left alone loses the place to the next. After a lost context they are printed again.

**Materials of packages** have the numbers 190 to 199. On a label, gloss from `coat` is blurred and weak; a small share of `metal` without `coat` mirrors the bright room and gives the line of light on a tin; `sheen` says how strong. Matt paper has neither. Bare tin (`tinplate`) is one third metal, because pure metal deep in a shelf mirrors only its dark corner.

**Tags** (`tags.ts`) have a print per product in one texture array, drawn when price or face change: on the left a field in the colour of what people think (bargain leaf, fair sand, dear tomato) with a face and the word, beside it the price and the name (`tagprint.ts`). Each notch of the wheel turns the tag once, faster the more are due, and the numerals roll by themselves meanwhile; `notches.ts` tells picture and sound how many notches a change was. The lower third beside the name is free for the yellow sticker of C09. Reserved empty slots show a card with the name.

**Memory**: a label takes 0.7 MB, a tag 0.13 MB. Layers of tags nobody shows are used again, labels stay. A product takes two, one for its cartons. The stage `house` has 112 of them (54 products) and needs 217 of the 260 MB in 7.11, and 22 more for the close labels: from about 80 products in one shop on, labels have to be compressed or given back.

**Checks**: `tests/goods/workshop.ts` opens the whole thing in Node, without a picture (`openGoods(sim)`, then `do`, `show`, `rest`); use it for whatever moves goods. `node tests/goods/browser.mjs` measures costs, versions and life with a lost context. `?stage=goods&show=…`: `shelf`, `packages`, `aisle`, `cartons`, `house` (21,000 units) and `used`, a shelf as customers leave it; `await __sc.show(part)` changes it.

Whoever draws labelled things that are **not** goods does it like this (full example: `src/render/review/labelled.ts`, `?stage=furniture&show=labels`):

```ts
const shapes = createShapes();                                                        // solids/shapes.ts
shapes.add(await loadPack<SolidsMeta>('packs/goods.wasm'));                           // pack.ts
const uniforms = { uLabels: { value: labels } };                                      // DataArrayTexture 512 × 256, sRGB, mipmaps; row 0 is the lower edge
const material = ctx.view.materials.get({ instanced: true, labels: true }, uniforms); // for the glass of a jar also glass: true and renderOrder 201
const rows = createRows(room);                                                        // solids/copies.ts
const copies = createCopies('tin', shapes, shapes.get('tin').lods[0].solid, rows, material);
copies.geometry.instanceCount = seen;                                                 // the first so many rows are drawn
ctx.view.world.add(copies);
```

- A row holds `iPlace` (x, y, z, size), `iTurn` (quaternion), `iInks` (numbers from `inkNumber()` for the slots 1 to 3, −1 for the material's own; pattern or 0) and `iLook` (highlight, glow, openness, layer of the label). `iShelf` and `iBody` say what is around it, see `copies.ts`; as `createRows()` leaves them, it stands in the open. After writing `needsUpdate`, and `addUpdateRange()` if it was only a part.
- Copies that show the same units may share their rows: the solid part and the glass of a jar do.
- More room, or no copies any more: `changeRows(copies, rows)`, `changeRows(copies, null)`. Never `copies.geometry.dispose()`: three.js then deletes the corners all others draw with, too, and somebody else's things vanish.
- Labels that arrive one by one: `texture.addLayerUpdate(layer)` and `needsUpdate`, but only after a first upload of the whole array, or the other layers stay black. `goods/layers.ts` does without a copy in memory and grows; it has to put everything again after a lost context.
- Outline: `iLook.x = 1` for the unit and `ctx.view.marks.add(this)` for as long as anything of yours is marked. Marked glass is drawn once more with the variant `mark: true`.
- Who brings uniforms gets a material of their own and disposes of it. After `shapes.add()` make the copies anew.
- Printed solids can be wet: `solid.soak(0.4)`.

### 7.8 People on the screen

```ts
const shapes = createShapes(['position', 'normal', 'uv', 'mat', 'joints', 'weights']);
const uJoints = { value: new DataTexture(poses, joints * 3, people, RGBAFormat, FloatType) };
const { materials, world, casters, passes, marks } = ctx.view;
const batch = createBatch({ name: 'people', shapes, materials, world, casters, passes, marks, mirrored: false, variant: { skinned: true, twoSided: true }, uniforms: { uJoints } });
const id = batch.add(shapes.get('jumper'));                                           // one per part of a person
batch.setPlace(id, matrix);  batch.setInks(id, first, second, third, pattern);  batch.setLook(id, highlight, glow, openness, row);
```

- `uJoints` has a row per person and three texels per joint: the first three rows of its matrix from the bind pose to where it is now, in the space of the person. `batch.setPlace` moves the whole person. All parts of one person share the row.
- The batch culls, sorts and chooses versions by itself, by the `bounds` of the shape: leave room in them for arms that reach out. It draws everybody in one call, one more for glass (spectacles), one per map for shadows.
- When somebody moves: `ctx.view.touch(z, radius)`. Otherwise their shadow stays.
- `pattern` is the number of a material with `second`, its two inks are those of slot 1 and 2. Skin reads the first detail coordinate as warmth: 0 usual, 1 a red cheek or ear.
- `ctx.view.look.steps` is set if the look wants movement in steps per second. `ctx.view.feet` for the soft shade under shoes (7.5).
- Full examples: `src/render/review/people.ts` with the people of 7.3, `src/render/review/skittles.ts` with the smallest skeleton possible (`?stage=furniture&show=variants`).

**Whom the simulation knows** the module `people` draws (`src/render/people`), from `state.bodies` and the routes alone. Nobody has to be told anything: whoever sets `gesture`, `hands`, `mood`, `gait` and `waitsFor` of a body directs it. Bodies are shown 0.1 to 0.2 s late, gestures on time.

| In the state | On the screen |
| --- | --- |
| `reach` with a target | the right hand is on the unit that stands there when `duration` is over, whatever its height; 0.7 s, 0.9 s above 1.5 m, 1.2 s below 0.6 m |
| `hands` gain a unit in that tick | it stays in the hand. `put` without a target brings it into the basket, or it is carried in the hand |
| `put` with a target | the unit in the hand is there when `duration` is over; with an empty hand the last one of the basket is taken out first, then give it 0.8 s |
| `put` with a target on a counter | one bends at the hip and in the knees for it, for as long as one unit follows the other, and keeps the face up: to 0.3 m further than the arm is long, less to the side; a child as far as its arm goes, beside its chin, and it does not bow over what is as high as its shoulders. What lies farther away or behind is laid down nearer by, so `heading` has to be towards the counter. What is laid down has its front to the other side of the counter (−z). `others` has further places for the same movement, one per unit; the units leave the basket in the state when they lie there |
| a basket with goods in it, at `customer` or `queue` of a till | the basket stands on the edge (`till.baskets`), the left hand steadies it, and it comes back onto the arm when it is empty. Hands go over the edge and not through the wood (`counterAt` in `things.ts`). Whoever is served lets it hang from the hand then, out of sight of the clerk, because the state takes it away with `till.paid` |
| a bag in `hands.left` | it hangs from the left hand beside the leg, in the shape that suits what is in it (`bagShape`), with the goods at their places (`new Bagful()`). 0.4 s before `till.bagTaken` the open hand goes for `till.baskets.customer`, or for wherever `bringBag` says, and has the cords in time (whoever is below 1.64 m gets it over the edge of the counter, for an arm that reached up for it would hide the face: `farewell.ts`). The bag is drawn to the body then, past the front of it and down |
| `pay` with a target | the same, and the coins lie there after 0.72 of `duration` |
| `sign` with a target | the right hand has a pen on the paper there after 0.3 s at most, and writes until `duration` is over. The pen itself is drawn by whoever draws the slip, at the socket `pen` |
| `receive` with a target | the open hand is there after 0.45 of `duration`, closes, and is in the pocket at the end: what it takes hangs at `grip_r` until then. Without a `duration` the open hand is held out until something else begins; if that is `receive` with a `duration`, it stays where it is, and takes it |
| `point` with a target | the fingers of the right hand are 8 cm over it, for `duration` or until something else begins |
| `nod`, `shake` | two nods and a smile; two shakes of the head with drawn brows. At the target, or at whoever is nearest |
| `look` with a unit in the hand | holds it before the eyes |
| `sweep` | goes round until `duration` is over or something else begins. The feet stay, the eyes are on the floor and for a moment on whoever comes near. The broom itself is drawn by whoever has one, from `grip_l` through `grip_r` down to the floor (7.3) |
| `talk`, `wave`, `sigh`, `shrug`, `kneel`, `queue`, … | clips; a target is what the eyes are on, otherwise whoever is meant |

| `ctx.view.people?.` | |
| --- | --- |
| `has(id)`, `highlight(id, isOn)` | |
| `place(id)` | where somebody is drawn: `x, z, heading`, up to 0.15 s behind the state (more only far away and out of sight), or null. Aim and steps of the player go by it |
| `voice(id, level)` | the mouth moves with a function that says how loud the voice is, 0 to 1; null ends it. Without one, `talk` moves it by itself |
| `brows(id, 'up' \| 'frown' \| null)` | the brows go up, or are drawn together, on top of what the mood does; null lets them go. Soft at both ends, and one of the two always goes further. `voices.say` does it for whatever is said (`src/audio/voice/brows.ts`), and `voices.rest(id)` ends it when the slip goes |
| `lookAt(id, point)` | eyes, head and shoulders go there, whatever the mind is at; null ends it |
| `bringBasket(id, 'from' \| 'to', place)` | in passing, the hand on that side takes the basket off the stack that stands there and slips it onto the left arm, or puts it back. Until a hand has it nobody sees it on them. The module says it itself: for `basket.taken`, and on the way out within 1.3 m of a stack, because `basket.returned` only comes behind the door |
| `bringBag(id, place)` | the paper bag they are about to take stands there, not at `till.baskets.customer`. Say it at `till.paid` |
| `handOver(id, product, matrix)` | a package leaves the right hand for good, and whoever asks draws it from now on: `matrix` gets where it was. Say it in the event in which the state takes it from them |
| `countsOut(id, pieces, every)` | so many coins still come out of the hand that is over a tray: it stays there for as long |
| `socket(id, name, matrix)` | where `crown`, `remark`, `grip_l`, `grip_r`, `basket` or `pen` (a `counter_pen` in the right hand) is now |

`?stage=people` shows them without a simulation. Rules of movement lie in modules without a renderer, and `tests/people/troupe.mjs` lets them play in Node: `feet.ts` plans every step, `hands.ts` leads the right hand, `contents.ts` packs the basket and `bagful.ts` the bag, `coat.ts` measures how far the clothes of a look stand out beside the thigh, so that a basket on the arm hangs outside of them in every clip and swings clear of the leg, `attention.ts` turns eyes, head and shoulders in this order, `cloth.ts` lets aprons and coats follow the legs as they are planted, with the rule of the workshop (`hang` in `art/people/clips/act.py`), `belongings.ts` knows where a briefcase, a handbag or a walking stick is while the left hand has something else to do, and `hop.ts` lets a child hop for a board it cannot reach.

**Room between two** (`apart.ts`) is a matter of the picture alone; the simulation knows nothing of it, and it works on whatever the simulation leaves. Everybody has a `Room`: an outline from above of all they wear, arms, stick and satchel included, one below the hips and one above, and the box that hangs on the arm. It knows where that will be in a moment and a little later. Where two outlines would touch on their way past each other, both are drawn up to 8 cm further apart, never closer to a wall or a shelf (`keepApart`, once a picture for all), and the feet go along with it. The arm with the basket asks `goesInto` for each way it could be held, and takes the one it minds least: before the belly, close to the side, or hanging from the hand (`makeWay` in `hands.ts`). It decides once for each meeting (`CROWDED`): it stays like that for a second at least and until the others are gone, unless it turns out far worse than another way, and on its way there it begins and ends softly (`softly.ts`), no faster than about 1 m/s. A basket that touches a coat for a moment is less bad than an arm that flaps. The same goes for the hands that somebody takes before the body to squeeze past (`THIN` in `actor.ts`). The player is one of them whom nobody sees: a post of 0.3 m that does not move, so all others do it for them.

`node tools/lab-room.mjs` says how well that works: days of the bots with the real figures, cut into slices, and how deep any two are in each other, ten times a second: `bodies` is torso, head and arms of one in torso or head of the other, `limbs` arms and legs among themselves and legs in coats, `things` baskets, bags, satchels and sticks in anything. `--exact` compares with every point of the skin. `--hands` says how calm the hands are instead (`tests/people/motion-lab.ts`): how fast both hands and the basket move beside the chest, and how often they turn back within 0.7 s. `tests/people/room.test.mjs` holds the limits of both; whoever makes the arms cleverer looks at both.

### 7.9 Camera and outline

```ts
ctx.view.camera.use((eye, ctx, dt, alpha) => { … });   // sets position, rotation (order YXZ, heading + π) and fov; null gives back the plain view
ctx.view.furniture.get(piece)?.highlight(true);        // the outline is there in the same picture
ctx.view.doors.get('shop_door')?.move('door', angle);  // radians, within the limits of the model
```

- Modules of `src/game` stand before `view` in `src/modules.ts`. So `ctx.view` is not there yet in their `init`: take the camera in `reset`. And in their `frame` the eye still stands where the last picture was taken: aim from your own numbers or at the end of the pose, which `view` calls first of all. Whatever is highlighted or moved before `picture` draws is seen in the same picture.
- **The eye in any window.** `fieldIn(usual, aspect)` in `src/shared/field.ts` is the one place that says how wide it opens: the setting is meant for 16:9, a narrow window gets at least 72 degrees across and at most 84 from top to bottom, a wide one at most 110 across. The picture, the ray, the opera glasses, the title and the night ask it. `ctx.player.pane` is the field and the shape of this picture, and the engine takes the shape from the page before the camera is placed, so both agree in the very picture in which somebody pulls at the window. `tests/game/field.test.ts` holds them together to a pixel in twelve windows.
- `ctx.view.camera.tripod` belongs to `__sc.camera()` and goes before every pose.
- `ctx.view.camera.scene` is a pose for scenes without the player: the title and the night. It goes before whoever holds the camera, and the ears go with it. `ctx.view.moment` shows another hour than that of the clock (`hour`), dims the lamp upstairs, which is a mesh of its own for that (`lamps`), and those over the sign (`sign`) and lets lamps look switched off (`out`). All of it is only for the eye; the state knows nothing of it. `ctx.view.isLit` says whether there is light to draw with.
- The outline is crisp and warm, a 400th of the picture's height wide. It costs nothing while nothing is marked. What has the highlight `IN_HAND` (`finish.ts`) covers it and gets none: the hands, a solid after `hold(true)`, goods that were asked for as `'hand'` or `'basket'`.
- Set `ctx.ui.pins.project` (9.1) with `ctx.view.eye`.

### 7.10 The look

There is one, in `src/render/look`: a product photograph from 1974 that one can walk into, in the low sun of a harbour far up in the north. `style.md` 1.7 says what it asks of things; this chapter says how it is made.

| File | What it says |
|---|---|
| `solid.ts` | everything solid on medium and high: ambient, sun, shade that turns indigo, print that is never burnt out, wool, hair, varnish, wax, metal, the glass of lamps. `throughRoom()` is the air between thing and eye. Goods have a polish of their own in it (`polishOfGoods`), without the picture of the room |
| `plain.ts` | the same `solid()` for low: one short path through all kinds of surface, with the same inks, shade and hold on print. Whoever changes a colour in `solid.ts` looks here too |
| `skin.ts` | skin and eyes: light that goes in and comes out red, fill for faces with the window behind them, more of it for dark skin |
| `glass.ts` | panes, bottles, jars |
| `room.ts` | what the volume tells about a place (`Room`: mean, main direction, share, `bright`), `developed()` (the film: gold in the sun and blue in the shade by day, amber under lamps and indigo beyond them at night), `poolAt()` (the edge of a lamp's light), `inStreet()` (sky, street lamps, and what sunlit paving throws back at the foot of a wall), `inCorner()` |
| `front.ts` | windows and street as polished things mirror them, by formula |
| `sky.ts`, `finish.ts` | painted sky and clouds; film curve, a red hem around lamps, grain |
| `day.ts`, `hours.ts` | the keys of the day (sun, sky, street, exposure, lamps), and the way between them |
| `kinds.ts` | which materials take light in a way of their own. The kind travels in front of the point of `metal`: cloth 2, floor 4, hair 6, matt 8, eye 10, paint 12, lamp 14 |
| `look.ts` | uniforms, and `follow(now, lamps)`, which sets them before every picture: `uDay`, up to eight lamps of the shop (`uPools`), and everything that follows from the hour alone, so that no pixel works it out again; `seenFrom(eye)`: is it in the shop or in the street |

- **The socket** is `vec3 shade(Surface s, Light l)`, `vec4 shadeGlass(Surface s, Light l)`, `vec3 sky(vec3 direction)` and `vec3 finish(vec2 at)`; the structs are explained in `material/shaders/fragment.ts`. `calm(roughness, s)` keeps gloss from glittering on thin edges; `s.bend` says how much a surface turns within the pixel.
- **What only some things need** stands behind `ONLY_IF(…)`, a loop that runs once or not at all. A plain `if` around arithmetic costs both ways on many drivers. What medium and high have and low has not stands in `#ifdef GLOSS`: windows and lamps that are mirrored sharply, brush marks, grain that one feels, ripples in the sun, pools of light with an edge, the hem around lamps.
- **What is alike for many pixels** is asked for once: by the hour in `look.ts`, and for goods at their corners. `volumeAt()` runs in the vertex shader for everything in a shelf, because a cell of the volume is three times as wide as a tin.
- **Light above 1 is squeezed** into 1 to 2 before the samples of a pixel are averaged, and the film stretches it again (`squeeze.ts`): otherwise a quarter of a frame in the sun would already be white, and its edge would jump. Whoever draws into the scene and can be brighter than 1 writes `squeezed(light)`. Only the core of a lamp stands there as it is, above 2, and glass keeps what shines on it and what lies behind it below that together. The picture for reflections is not squeezed (`uIsMirror`).
- **Inside and outside** (`outdoors`, 0 or 1) are treated apart: in the street lamps and sky are enough, indoors the volume tells everything. The shop seen from the dark street is a third case, `uLantern`: one warm lamp behind the panes. It depends on where the eye stands, so from inside nothing changes.
- **Knowing a colour.** Eyes know the colour of milk in any light. `known` is how much of the colour of the light is left out: 0.2 for walls and floor, 0.5 for cloth, 0.7 for hair, 0.6 by day and 0.88 at night for print. Whoever finds something too orange or too blue turns this and not the ink.
- **Grain pictures** are made by `python art/textures/build.py [names] --sheet a.png`.
- **To change it:** look at `node tools/milestone.mjs --set looks`, at faces at the counter and at labels in the sun before and after. `node tools/perf.mjs` says what it costs.

### 7.11 What it costs

Budget: 250 draw calls, 900,000 triangles, 260 MB of textures, 6 ms of script, eight texture fetches per opaque pixel. `node tests/render/browser.mjs` measures all of it.

Within that, two limits of their own, counted apart in the same picture: 300 solids with the house around them take at most 25 draw calls (17 now, 11 at low), and the street behind them at most 20 at high and medium and 10 at low for all passes together, of which at most 12 for the eye (15, 10 and 8 now). A picture for which the sun has moved draws all its maps again: then the street takes up to 18 at high and medium and 12 at low, two more than its limit, and the test does not see that.

Fetches of an opaque pixel indoors: 3 volume (goods take them at their corners), 1 grain or label, 1 for what peels or grows moss, 1 mirror, 1 front of the house, 2 shadow map, so never more than 8. In the street the front falls away, in the shade of a wall all of the sun does. Counted in pictures, at most and on average:

| Variant | high, medium | low |
|---|---|---|
| plain and `batched` (rooms, furniture) | 8 (5.4 and 6.6) | 6 (4.7 and 5.3) |
| `instanced` + `labels` (goods) | 4 (3.3) | 3 (2.7) |
| `batched` + `skinned` (people) | 6 (5.9) | 5 (4.9) |
| `glass`, `twoSided` | 8 (5.9), 6 (5.8) | 6 (4.4), 5 (4.9) |
| `depth`, `mark`, sky, `feet` | 0 | 0 |
| finishing pass | 1, 4 more while lamps are on, 17 more while something is outlined | 1, and the 17 |

The table of materials is read per vertex: 3 fetches, 2 more for a chosen pattern, 6 for `batched`, 12 for `skinned`, 3 of the volume for goods.

Milliseconds for a shelf of labels at 960 × 540 without a graphics card, the best of two runs on four shared processors. No graphics card has been measured yet:

| Level | whole | without the finishing pass | without the shadows of the sun | with all shadow maps drawn anew |
|---|---|---|---|---|
| high | 294 | 297 | 274 | 353 |
| low | 254 | 244 | 222 | 278 |

What the look costs above a plain one (matt body, one gloss, no colour in the shade), in the same run at 640 × 360, drawn by the processor, for the eight views, the shop at 21:00 and the street at 13:00: high +1 to +14 %, low −10 to +3 %. What that rests on:

- An early `return` or a plain `if` does not keep the rest from being worked out, here and on some drivers: what only a few pixels need stands in `ONLY_IF`, its textures too.
- Whatever follows from the hour alone is a uniform (`look.ts`).
- Low has a `solid()` of its own (`plain.ts`). Half of its price was never in the colours but in relief, grain of the film and pictures of wear that nobody saw.

Building the house anew takes 40 to 60 ms of script for shop and back room, with all its boards, mouldings and letters: once when something is bought or painted, never while a colour is being chosen.

### 7.12 Things and verbs: the first person

`src/game/module.ts` puts these parts in their order, `ctx.player` (`src/game/player.ts`) is what others get: `pose`, `eye`, `aim`, `mode` (`locked, free, waiting, away`), `things`, `verbs`, `carry`, `isDown(action)`, `act(command)`, `refuse(why)`, `dip(weight)`, `glideTo(place, seconds)`.

| Folder | Holds |
|---|---|
| `input` | `actions.ts` is the table of keys, the only place that names one; its keys are changed by the setting `keys`. Those with `at: 'till'` count only behind a counter, and may share a key with something that one does elsewhere. Wheel, latches, looking, pointer lock |
| `move`, `camera` | feet at the rate of pictures against `derived.walkFloor`, the crowd as soft obstacles: one slows down before somebody and gets no nearer than 0.46 m to their middle, so no face comes before the eye, and pressing for a while gets one through; eyes, knees, steps. One count of steps drives the camera and what is heard |
| `interact` | ray, aim, the two registries, and what a press does |
| `things`, `verbs`, `carry` | everything the rules offer today, one file for each kind |
| `till` | the checkout: 7.20 |
| `stock` | stocking: pouring, facing up, the tray, what the prompt says of a slot, where there is room, and what one feels of it |

**A thing** is a kind of target: where its boxes are, what the prompt says about it, how its outline is drawn. **A verb** is one button on one kind of thing. A feature brings both in a file of its own, and nobody else has to be touched:

```ts
declare module '../interact/things' {
  interface Targets { plant: { piece: number } }
}

const plants: Thing<'plant'> = {
  kind: 'plant',
  asked: 'layout',                                    // 'change': after every event and tick; 'frame': it moves
  *boxes({ sim }) { /* yield { target: { kind: 'plant', piece }, x, y, z, halfW, halfH, halfD, heading, piece } */ },
  describe: () => ({ title: 'Rubber plant', detail: 'A little dry' }),
  mark: outlineOf(({ view }, { piece }) => view.furniture.get(piece)),
};

const water: Verb<'plant'> = {
  id: 'plant.water', on: 'plant', by: 'use', says: 'Water',
  when: ({ sim }, { piece }) => isDry(sim.state, piece) || 'It has had enough',   // true, false for no question here, or why not
  press: ({ player }, { piece }) => void player.act({ type: 'plant.water', piece }),
};

export const createPlants = (): Module => ({
  id: 'plants',
  init({ player }) {
    player.things.add(plants);
    player.verbs.add(water);
  },
});
```

- **To make a verb better, add one with the same `id`:** it takes the place of the one that is there, for this target and button only. `things.add` with the same `kind` does the same for boxes, words and outline. `src/game/verbs` shows what a verb has to do at least. `verbs.add(verb, true)` stands before the others for the same button, `verbs.remove(id)` takes one away; `add` returns a function that undoes it.
- `press` is called in the picture of the press, `hold` in every later one, `release` at the end. `grip` says how long and by which button. **If `grip.isLost`, nobody has let go:** the page lost the keyboard, a page came up or another shop was loaded. Nothing is thrown or put down for that. `turn` hears the wheel.
- `takes: 0.6` asks for a hold of so many seconds and shows the ring; `grip.share` sets the ring by hand; `inTurn(grip, 1 / 12, act)` does something twelve times a second at any picture rate. Verbs with the same `chain` follow each other while the button is held, from slot to slot or from opening a carton to pouring; only they count as aims meanwhile.
- `things.only(test)` leaves only some targets for as long as it is said: whoever serves does not switch off the radio behind the tray.
- `on: 'anywhere'` counts when the thing aimed at has nothing for this button. `behind` in a thing names a second one for the buttons it has no use for: the goods behind their price tag.
- **One button for what is in the hands.** The left one always uses it: a closed carton opens, anywhere, and at a shelf the same press, held, goes on into pouring; an empty one is flattened with the next press. E is only for what one looks at (keep a place, greet, step in and away). What undoes a lot is held (`takes`), what begins something is one press: `sign.open`, `sign.close`.
- **No is an answer, too.** `player.refuse(why)` lets the card at the aim shake once and what is in the hands nod by a centimetre (`carry.nod`, `hands.nod`); the view never moves for it. The reason stands for a second even if one has looked away. A press that means nothing is silent, except towards something that is just out of reach: `beyond()` in `interact/aim.ts` finds it, and the answer is 'Too far away'.
- **The aim is kind.** Without a hit the nearest thing within a finger's width counts (`nearly()`), and of a pile of cartons the uppermost is meant wherever one points.
- **The mouse** is caught within the click that closes the title (`player.catchMouse`, `pointer.askAhead`): a browser lets a page have it only for a few seconds after a click, and a shop can take longer than that. If it says no there, the next click asks again.
- Give commands through `player.act`: it tells the simulation where the player stands right now, and says a refusal on the prompt. The words for the reasons of the rules are in `interact/words.ts`; `when` may also return words of its own. If all verbs fail for one reason, the prompt says it once.
- The simulation hears `player.pose` once per tick, as late as possible, and before each command. If the state has the player somewhere else than was last told (a load, a scene, `__sc.player.place`), the first person goes there without a movement.
- The way of a carton from the hands to the floor or into a rack belongs to the goods on the screen: it takes `PUT` or `STORE` (`render/goods/pace.ts`), and then it is heard and felt. `carry` says where the hands are (`goods.hold`), brings a carton into them and flies a throw. One that is taken again before it stands turns round where it is. Whoever hears of `carton.put` asks `isThrown(ctx)` whether it stands already.
- The sign turns the same word to both sides (`doors.ts`), and whoever wants to turn it means the whole leaf as long as there is nothing else to do. The door waits a little longer for somebody who looks at the sign (`AT_SIGN`), or it would carry it away.
- The shop door opens for the player on the screen only (`src/game/door.ts`): the simulation knows no `door.opened` of theirs. It asks for the sounds of `src/audio/map/doors.ts` itself, as the steps ask `footfall` in `src/audio/map/walking.ts`, so that leaf, foot and sound share one number. On a morning with cartons on the pavement whoever steps through it pushes a wedge under the leaf, and it stays open until all of them are in and the player is inside, the sign is turned, or the evening comes; the simulation knows nothing of that either. Whoever wants the leaf shut for something says `player.shutDoorFor(then)`: it is shut by hand, softly, whoever stands in its way steps back, and `then` is done when the hand would be there. The sign is turned like that. Beside an open leaf the place where the sign usually hangs counts as the sign, and is the same target, so that a held press goes on while a customer moves the leaf; with a carton in the hands the prompt says nothing there (`isShy`) until somebody presses, and then why it does not go.
- **One click for all that is flat.** `player.carry.letGoOfAll(cage?)` folds the carton in the hands and lets it go with all the others under the arm, onto the pavement or into that cage. While somebody hears its events `carry.letsGo` is the number of those that go, so that hand, card and sound make one movement of it. `carry.underArm` is where flat ones are: beside a carton in both hands they are tucked away behind it (`TUCKED` in `src/game/carry/carry.ts`).
- With a free cursor the right button turns the view when it is moved and does its verb when it is held still; the wheel turns what is under the cursor if that has a verb for it, otherwise the view. Nobody guesses that, so a slip says it where nothing else is to be said, until it was done once or could be read for twelve seconds (`input/lesson.ts`, kept in `settings.known`).
- With a free cursor the view turns when that comes near an edge of the picture. Whoever has their work in the picture already says so with `ctx.player.seat(front)`, as the counter does: then only the outermost tenth turns it, up to about 110 degrees to either side of `front` (`SIDEWAYS` in `input/look.ts`), and nothing slides away from under a cursor that rests on something to be clicked. A drag, two fingers and the arrow keys turn it all the way round. A drag that ends near an edge leaves the view where it was wanted: the edges wait until the cursor has been back in the middle, or far from there (`MEANT`).
- Tests: `tests/game/lab.ts` runs all of it in Node with keys and mouse in the hands of the test, a whole shop in 50 ms. `tests/game/driver.mjs` plays with the real mouse and keyboard of a browser, with the pointer lock and with one that refuses it (the lock itself is acted by the page, because a browser without a window falls behind with a mouse it has caught; `lock: 'browser'` takes the real one for short tests); `node tests/game/tour.mjs` walks along all furniture with it and measures.
- To play it yourself without a window: `node tools/play.mjs start`, then `do "go 6.5 -1; see 6.5 1.7 0; click; shot"`; `help` lists the orders, `customer cash` brings somebody to the counter. **How an action feels in numbers** says `TABLE=table.txt npx vitest run tests/game/table.test.mjs`: for every action the milliseconds from the press to the first thing that moves, the first word, sound and event, until all stands still again and until the next press counts.

### 7.13 The hands of the player

`src/render/hands` moves and draws the two arms of the player. What others may ask stands in `types.ts` and is `ctx.view.hands`, once the module `hands` has loaded (`?.` everywhere: tests and review stages have none).

**What the state says is in the hands, is in the hands.** Carton, tray, cards under the arm or a package: nobody has to tell the hands. They look at `state.player.hands` in every picture and at `ctx.player.carry.held` for the place of a carton, so a missing gesture costs only the gesture. With nothing to do they are below the picture. With a carton lifted to the eyes the wrists stay nearly straight and the forearms come up behind it (`HIGH` in `src/render/hands/arm.ts`).

**A gesture** is one call. It begins in the same picture, from wherever the hand is:

```ts
press({ view, player }, { slot }) {
  if (!player.act({ type: 'slot.take', slot, … }).ok) return;   // refused: the prompt says why, the hands do nothing
  view.hands?.play('pick', { target: placeOfUnit, product });
}
```

| Action | `target` | also | Moments in ms |
|---|---|---|---|
| `take`, `put`, `store` | `put`, `store`: where the carton comes to stand | | grips 80; lands 130; lands 240 |
| `open`, `flatten` | none: the carton in the hands. Otherwise the middle of its top | `size` | grips 50, tears 100; hits 100 |
| `pour`, `sweep` | the unit on the board, one call for each | `product, inCarton, later` | grips 50, lands 200; grips 120, lands 340 |
| `drop` | the middle of the outermost card where it will stand, `heading` to where it looks | | lands 380 |
| `face` | front edge of the board, middle of the row | `size.h`: how tall the goods are | grips 90 |
| `price` | middle of the tag, on its paper | `size, way` | grips 70 |
| `pick`, `place` | the unit on the board | `product` | grips 120; lands 200 |
| `scan` | the unit on the belt | `over` glass, `to` its place in the bag or pan, `product, thing`, `quick`: 0.6 for all of it in 0.6 of the time | grips 90, reads 200, passes 260, lands 430 |
| `press` | the key | `hand` | hits 80 |
| `coin`, `note` | in the drawer | `to`: without it into the open left hand; `thing` | grips 80, lands 190; 200 |
| `give` | | `to`: the hand of the customer | lands 180 |
| `card` | where the card lies | `to, thing` | grips 90, lands 230 |
| `pull` | the knob, as a function | `moves(share)` | grips 90, lands 330 |
| `tear` | the edge of the paper | `to, thing, way`; `hand: 'left'` tears a receipt off its roll, opens at `slides`, and has it in its palm then: `keep` it from that moment on | grips 80, tears 150, slides 260, lands 380 |
| `stamp` | the stamp, where it stands | `over`: the card; `thing` | grips 90, hits 260, lands 480 |
| `gather` | the middle of the tray | `to`: the compartment, `thing`: all that lies there, as one | grips 110, lands 300 |
| `shut` | middle of the front of the drawer, as a function | `moves(share)`: 0 as it is, 1 shut | grips 80, lands 200 |
| `carry` | top of the handles of a bag | `to`: where they are when it stands, `thing`; `over`: where they would be on top of what it is lifted over, if it goes farther down behind that | grips 100, lands 460 |
| `tap`, `turn` | switch (a cord, if it hangs high), knob | `way` | hits 100; grips 90 |
| `flip` | middle of the sign | `size, moves(share), hand`: the right one brings the right edge round, the left one the left | grips 90, lands 290 |
| `lift`, `lower` | | stay up until `lower` or `stop()` | lands 250; 220 |
| `wave`, `point` | `point`: what is meant | | greets 200; shows 160 |
| `stroke` | | `fur`: where the back of the animal is, who hears that the palm lies on it, and whether there is to be another stroke; `hand`. From the brow to the tail, as far as the forearm passes beside the head: over the head and the neck alone with an animal that looks straight at one | lands 280 |

A `target` is a point of the world with the heading of the thing there. It is a function if it moves meanwhile. What is more than 0.8 m from the eyes is touched where it is seen, along the line of sight: nobody notices, but do not build something on `placeOf` there. At the till one leans over the counter, and hands are really where they seem to be (`leaning` in `work/till.ts`, `Goal.isThere`). What goes to a place more than 15 cm to the left of the glass goes from the right hand into the left one, which puts it into the bag; it comes a little late or not at all if things come too fast, and nobody waits for it. For goods it is the middle of the underside, like everywhere (7.7); `plain.ts` shows how to get it from a slot (`unitIn`) or a piece (`pointOf`).

**Who decides the moment of touching: the clock, never the picture of the hand.** `timing.ts` says how many milliseconds after the call something is touched, and the hand is there by then, however far it had to come. So sound, goods and hand agree without asking each other:

- At the shelf and with cartons the goods go by themselves, by the numbers of `render/goods/pace.ts`, which the sounds read too. The hand rides along with them: `MOMENTS.pour` is `CATCHES` and `POURS`, `pick` is `REACHES`, `put` is `PUT`. Change such a number in `pace.ts` and its twin in `timing.ts`; `tests/hands` fails if they part.
- Everywhere else `MOMENTS` is the clock. Plan the sound with it at the press (`secondsTo('scan', 'reads')`), or do what has to happen in `at`:

```ts
hands.play('scan', { target: unit.point, over: glass, to: inBag, product, thing: unit, at(moment) {
  if (moment === 'reads') beep();
  if (moment === 'lands') bag.add(unit);
} });
```

`at` always comes, in order and on time, even if the hand is long busy with something else. Commands go to the simulation at the press, not in `at`: the state is ahead, the picture follows.

**How a thing gets into a hand and out of it.** Three ways, by who owns it:

- The state says so (`slot.take`, `slot.return`, cartons, cards): nothing to do. The hand fetches the package from its place and brings it back.
- `thing` for the length of one gesture: anything with `moveTo(matrix)`: a `Unit` of 7.7, a coin, a note, a slip, a tag. Until `grips` it stands where you put it; from there to `lands` the hands call `moveTo` in every picture; then it is yours again and stays where it was let go, at `to`. Make a package with `goods.unit(product, 'till')` and `moveTo` its place before the call. If the next gesture begins before `lands`, the thing flies the rest of its way to `to` by itself and is there in time.
- `keep(thing, side, socket, lies)` for as long as you like, through all gestures: change in the open palm, a pencil, the opera glasses. It answers with a function that takes it out again. A thing that says where it is (`place`) comes to lie well from there; without that it is in the hand at once.

```ts
hands.play('coin', { target: compartment, thing: coin, at(moment) {
  if (moment === 'lands') leave.push(hands.keep(coin, 'left', 'palm', lies));   // a heap: `lies` differs for each coin
} });
// Space: the hand goes over with them, and they change hands when it is there.
hands.offer(false);
hands.play('give', { to: customerHand, at: () => leave.splice(0).forEach((take) => take()) });
```

Seen from the palm x is to the right, −y is up and −z along the fingers. Coins lie well at `makeRotationX(π).setPosition(0.008 · (i % 2), −0.009 − 0.0022 · i, 0.01 · (i % 3 − 1))`, a note over them at `makeRotationX(π) · makeRotationY(0.25)` with the position (0.01, −0.026, −0.012), each further one 0.0015 higher.

`hands.offer(true)` when the drawer opens: the left palm stays in the picture until `offer(false)`, however long somebody counts.

The matrix a `thing` gets is that of the point `target` names. For most it is their own origin; a bag is held by its handles, so its foot is that much lower: `moveTo: (place) => bag.moveTo(place.clone().multiply(down))`. It goes straight up out of its well first, hangs, swings a little and is upright when it lands, with its front where the heading of `to` looks.

A tool such as the lever does not go with the hand; the hand goes with it: `target: () => pointOf(ctx, till, 'lever')` and `moves: (share) => solid.move('lever', …)`. If the hand is called away, a lever springs back and a drawer rolls shut by itself, through the same `moves`. `pointOf` follows the part that has the name of the point: `lever` and `drawer`, but not `cash_…`, which are measured in the closed drawer.

**One gesture flows into the next.** Just call `play` again, at any moment:

- The same action goes on: `pour, sweep, face, price, turn` take the next target into the movement they are in, `scan, press, coin, note` set off from where the hand is. Never wait for the end of one, and never call `stop()` before the next.
- A different action takes over the hand it needs, with the speed the hand has. The other hand goes on with what it does: coins with the right, `give` with the left.
- Afterwards a hand waits half a second low in the picture before it goes, so quick work has no way down and up again. A hand that holds something goes back to it at once.
- `doing('right')` says what a hand is at. `lift` lasts: `tap` or `point` meanwhile takes the right hand off the glasses, `lift` again brings it back.

Take, put, open, pour and the like without a carton in the hands move nothing, but tell their moments.

**If the state refuses.** Normally ask first and play after: `act` answers in the same picture, and the hands need no more than that. If a gesture began before the answer was known (a hold with a ring, a drag along the belt), `playing.stop()`: the hand opens and goes, moments that have not come yet never come, the thing stays where the hand let go, and you put it where the state has it. What the state holds comes back into the hand by itself. After a jump in time call nothing: `reset` and `settle()` put everything in place.

**The plain gestures** hang on the events of the simulation in `plain.ts`, one `case` for each. Whoever writes a verb with a better one takes the line out of there, or both play. A new action is a number in `timing.ts`, a function in `work/` and a line in `work/list.ts`; `tests/hands/together.test.mjs` runs hands and goods in the same pictures and measures how far one slips from the other. A `Maker` says for each hand in steps where a part of it (`socket`) shall be, how it is turned and which shape it has; springs, elbow and shoulder do the rest. `grip.ts` closes fingers around a package or an edge until they touch, `grab.ts` keeps one grip per package.

**How it is drawn.** Both arms are one skinned mesh and one draw call with 8,757 triangles, joints in a texture. Goals live in the space of the eye, so hands do not swim when the view turns. They are drawn nearer to the eye by a common share, which looks the same but does not sink into shelves: forearms more, fingers less, nothing at all while they hold a carton. They cast no shadow, take the light of the place where they are, and write `IN_HAND` as their mark, so that the outline goes behind them. A second draw call, `shade.ts`, darkens a held carton right beside the fingers; for that hands are the last of the solid things. Skin and build are the settings `skin` and `build`. The model comes from `art/hands` (`build.py`), its materials are the rows 200 to 202.

**To look at:** `?stage=hands`: keys 1 to 0 and `-` for the scenes, S for slow, T skin, B build, arrows for the angle of view and the hour.

### 7.14 The house

`src/render/building` makes rooms and fronts in code from `rooms.json` and the state, with `MeshBuilder` (`mesh.ts`: panels with holes, bars with soft edges) and `pull` (`moulding.ts`: a cross-section along a line, with mitres). Rules place everything, no coordinates of one room, so that all rooms can use the same parts:

- **The plane of the wall belongs to furniture.** Below 2.65 m nothing that is built stands out of it: plaster lies 28 mm behind it, boards 12, rails and frames 1.5 (`measures.ts`). What is deeper than that stands in a niche (`niches.ts`: radiator, sink). Niches keep clear of every opening there will ever be, so nothing moves on the day a wall comes down.
- `character.ts` says what kind of room it is (boards or a painted dado, picture rail, cornice, beams) and which inks its wall has. A surface in `surfaces.ts` may stir a second ink into the first (`tint`, `lowTint`); in a mesh that is `Paint.mix`.
- `marks.ts` lists what earlier years left on the walls, `floor.ts` where feet have worn the boards. `ghost.ts` draws the place of a picture, `wallpaper.ts` the last of the old paper: both lie half a millimetre over the plaster, with tones that change from point to point (the `wear` of `MeshBuilder.vertex`). A surface that covers old paint covers the marks too.
- **Fittings** (`fittings.ts`) are pieces of the pack `building` with a rule each: switch, cables, hooks, hatch, ladder, notice board (what its papers say is true, and has to be changed with the rules), Dot's photograph on a nail that is left, lamps over the name. A fitting names places in the order of its liking and takes the first that no furniture covers. If all are covered it is gone until there is room again: furniture always wins. `fittingsOf(house, pieces)` is a pure function; `furnish.ts` shows its result.
- **What Dot left behind** (`keepsakes.ts`, shapes `keep_…` from `art/building/keepsakes`) follows the same rule, in the first shop and the store behind it only: the high shelf on its irons, the corner with the telephone, the sill, the board over the stairs. `SIZES` there says how large each shape is, and a test compares it with the pack. Nothing of it is known to `solids.ts`, so the crate stands in the gap beside the counter, where nobody fits in. The things on the shelf stand in heaps and touch; the test cuts them at every height instead of comparing boxes. The twine is made for a counter as high as `dots_counter`: its end lies on the top and hangs over the edge. Parts that move: `dial` and `earpiece` of `keep_phone`, `needle` of `keep_barometer` (0 is CHANGE, −90° FAIR, 90° RAIN). `places.ts` has what both files need to find a place at a wall.
- **Forty-one springs.** Every spring, on the morning of the first day, Dot had her photograph taken at the door, and the bare wall behind the counter is hung with them (`everyYear()` in `keepsakes.ts`, shapes `keep_years_a` to `c`). At the end of the last row is an empty nail with a slip of paper, "yours": `keep_next_spring`, a piece of its own. Its socket `picture` is where the player's own photograph will hang: the middle of the upper edge of a frame with its back at the wall.
- **Light through the back.** A wall in `rooms.json` may have `lights`: windows high in the wall that nobody walks through and that take no place from a rack; the house, the light from everywhere and the frames (`casement.ts`) know them, walking and `solids.ts` do not.
- **The yard** is open air until it is bought: `yard.ts` has its walls, flags and gate, `yardthings.ts` says where the pieces of `art/building/yard` stand. All of it lies in a part of its own and goes on the day the yard becomes a hall.
- **The long side of the corner house** (`cornerside.ts`) shows the name of the shop as it was painted in 1935. The two empty shops beside ours are shut in two ways (`boarded.ts`): planks next door, plywood with two bills of the hypermarket at the corner.
- **What a floor remembers** (`floor.ts`): the path from the door to the counter, board by board, `STOOD` where something heavy kept the boards pale, `PULLED` where crates were dragged, `HEELS` where people wait and turn round.
- Large faces take their `cuts` only where shade or wear changes. Cuts at even distances were a quarter of all triangles of the house, and nobody saw them.
- **Switches** work: `src/game/switches.ts` has thing and verb, `switchOf(room, pieces)` says where, `lampsIn(room, pieces)` for which lamps. While one of them burns, a press puts all out. The lever follows the lamps, whoever switched them.
- Our own front is `shopfront.ts`, `window.ts`, `enamel.ts`, and `upstairs.ts` for the flat. `outside.ts` holds the two neighbours on our side of the corner and the roofs over us; everything else out there is the street (7.15).

**Writing.** `ctx.view.writing` sets words in the typefaces of the pack `letters` (caprasimo, grotesk, hand, courier; `art/letters.py`). Every letter is a shape: sharp at any distance, no texture, no draw call of its own.

```ts
const line = { text: 'Fresh today', face: 'caprasimo', height: 0.08, most: 0.7, track: 0.02, rise: 0 };   // metres; most: made smaller to fit; rise: arched
const written = ctx.view.writing.writeOn(solid, line, 'ink', placeOnIt);   // goes where the solid goes, and with it
written.paint('tomato');  written.remove();
```

`write` puts a line on its own into the world, `write(mesh, alphabet, surface, …)` in `writing/onsurface.ts` paints it on something built in code, with a painted shadow if wanted. Letters that a typeface lacks lose their accent. `Solid.carry` makes anything travel with a solid. `src/render/signs.ts` is an example: the signs over the aisles say the department of the shelves around them.

### 7.15 The street

`src/data/specs/street.json` (`town` in `src/data`) is Lantern Street as a table, `src/render/street` builds it from that at the start, in about 11 meshes of the material of the world, and again when a place wakes up. To change a house one changes its record; `data/checks/street.ts` finds holes that overlap, houses that look alike, and things that leave less than 1.5 m of a pavement.

| In the table | Is |
|---|---|
| `houses` | one record each: `row`, `x` (along its row), wall, ink, dirt, windows, doors, shop front, roof, chimneys. `place` names one that can wake up |
| `lamps` | ten posts. The one of `shop` always burns, the others when their place is awake; `broken` ones are mended then |
| `things` | shapes of the pack `street` that stand about. `solid` (half width, half depth) puts one into the walk grid as well |
| `wires`, `weeds`, `litter`, `cat`, `paints` | cables with bulbs or washing; where the cat sits from which hour, on our pavement only by the wall or at the kerb, for nobody walks around it; inks of the shapes |

- **Rows** (`lie.ts`): `far` opposite, `near` on our side, `hill_*` up to the school, `side`, `lane`, `backs` and `lane_end` around the lane behind us, `end` with the cinema. `lie.ts` also knows how the ground lies: flat wherever people walk (x −16 to 44), then down to the quay; up to the school from z = 12 on.
- **Asleep and awake.** `ctx.view.street.wake(places)` with a set of `PlaceId`: boards and paper come down, dirt fades to a quarter, patches are mended, the lamp burns. It builds the street anew, so call it when something has changed, not per picture.
- **Where people come from.** `street.lanes` in `rooms.json`: each lane ends at a wall with an arch (`arch`), behind which a dark way (`way`) turns aside (`ways.ts`, `partsOf` in `nav/grid.ts`). The exits lie round that corner. `tests/sim/nav-exits.test.ts` makes sure that nobody in Lantern Street or the side street sees one.
- **Light of lamps** (`outdoorLamps()` in `shaders/light.ts`) is arithmetic, no texture: `uLamps` holds up to 16 lamps of eight numbers, and a loop over `uLampCount` adds them. Three are in it at the start: our street lamp, our lit window, the lamps over the name. Only surfaces out of doors ask. In daylight the count is 0. The street's own pictures are two grains, 2.8 MB.
- **Weather.** `uWet` 0 to 1 darkens and polishes everything out of doors and draws streaks of light below lamps; now it is only the dew of the evening (`dewAt` in `street.ts`), rain may set it higher. `uWind` moves what is written with `blown`. `uAir` is the haze per metre.
- **Written into a vertex** by `Writer`: `worn` (a second ink comes through in flakes, by the grain `wear`), `faded` (the two inks mixed evenly), `blown` (how far the wind takes it), `isLit`. `isCoarse` leaves out soft edges, for houses beyond the chains.
- **Sun of its own.** The fronts opposite look north. So that they are not grey all day, meshes with `across` get a second sun which comes from our side, with a shadow map of its own that is drawn anew only when the hour has moved on (`sun.ts`).
- **The sea** is drawn by the sky (`sky/sea.ts`), not by a mesh: nothing ends at the horizon.
- **Costs.** 60,000 triangles and 12 draw calls at most for the eye (`tests/render/street.test.mjs` counts five views); 7.11 has the limits for all passes. The sun gets one mesh of bare points for each side of the street, and reflections leave out what is far off (`isTooFarToMirror`). It is close to that: whoever adds something takes something away. `isHidden(part, eye)` leaves out what the house covers anyway.
- **The cat** is `ctx.view.cat`, once its module has loaded. `cat.now` says in every picture where it is (`x, y, z, heading`), what it sits `on`, its `pose`, and whether it sleeps or is on its way. `cat.settle({ x, y, z, heading, pose: 'curl' })` has it somewhere else than where it goes by itself, `y` being what it lies on: a blanket in the window, a basket, a sill that is ours. It is there as soon as nobody sees the old place or the new one, goes on living there, and can be stroked there too; `settle(null)` lets it go. `isWide: false` where it cannot turn round. The poses are `sit`, `loaf`, `curl`, `stand` and `crouch`. Nothing of it is in the state, and no rule may ask for it.
  `street/cat.ts` knows its places and when it may move, `cat/mind.ts` what it wants, `cat/body.ts` how it does that, `cat/skin.ts` bends its skin on the processor, `game/verbs/cat.ts` is what hands do with it. It is made in `art/cat` (`build.py`: figure, poses, clips, fur). A clip is written in `clips.py`; what one hears of it stands beside it as notes.
- **Heard** in `audio/map/street.ts`: harbour, ship and school from their directions, our lamp when one stands under it.

### 7.16 Dust and scraps

`src/render/fx` draws all dust, scraps of paper and bits of cardboard in the shop, for whoever stirs something up. It is `ctx.view.fx` once the module `fx` has loaded (`?.` everywhere: review stages and tests have none). One call when it happens, and nothing afterwards:

```ts
view.fx?.puff({ x, y, z });                                              // a small cloud: swells, stands still, is gone in 0.75 s
view.fx?.puff(edge, { out: { x: sin * 0.5, y: 0.04, z: cos * 0.5 },      // pushed out of a shelf, along 0.4 m of its edge
  wide: 0.2, count: 3, size: 0.05, strength: 0.3, lasts: 0.55 });
view.fx?.puff(broom, { ink: 'clay', size: 0.3, count: 4, wide: 0.3 });   // sweeping
view.fx?.motes(box, { count: 9, loose: 0.07, out });                   // specks of dust, seen where the sun falls on them
view.fx?.scraps(edge, { of: 'paper', count: 3, floor: 0 });              // a till roll is torn: paper sails
view.fx?.scraps(box, { of: 'card', count: 5, out, floor: y });           // cardboard flies, tumbles and lies
```

- `at` is where it comes from, `out` how fast it is pushed away in metres per second. The air stops it at once, so it gets a tenth of that far. Without `out` it swells on the spot. `wide` goes to both sides of `out`, level.
- `ink` is one of the palette: `oat` for dust and `sand` for cardboard unless given. Dust of a colour close to the ground is not seen; take a paler one. It is lit where it is, like everything else.
- `floor` is the height on which scraps come to lie. Without it they are gone before they land.
- **Few and large.** Three clouds of 16 cm say more than thirty small ones. What happens at every carton is no cloud at all but a few `motes`, or it looks like popcorn at the tenth. Something that happens many times a minute gets a `strength` below 0.4, and nothing gets a cloud that hides what the hands are doing.
- Do it when it is seen and heard, not at the press: `src/game/stock/feel.ts` keeps a list of what is due.
- All of it is one draw call, and none while the air is clear. There is room for 96 clouds and scraps at once (`count` tells); the oldest make room. A call writes its numbers once, after that only the time goes on in the shader. Not in mirrors, no shadow, over glass and hands.
- With `lessMotion` a puff is one cloud that stands still, and there are no scraps.
- Chance has its own row of dice here and never touches that of the simulation.

### 7.17 Voices and remarks

| Where | |
|---|---|
| `src/data/text/remarks.ts` | all words, in lists by reason (`RemarkKey` of the rules, and a few more such as `greets`, `goodbye`, `short`) |
| `src/ui/remarks/occasions.ts` | which event makes whom say or hum what, and how urgent it is. Pure |
| `src/ui/remarks/words.ts` | chooses a line that fits person, kind, product and reason, and that nobody has said today |
| `src/ui/remarks/layout.ts` | places at most three slips: whole, off the aim, the prompt, the plates and each other, and off faces where it can. Pure |
| `src/ui/remarks/greet.ts`, `idle.ts` | saying hello with E, but not from behind our till, where E steps away and people say something by themselves (`steps_up`); a sniff, a cough or a whistled bar now and then |
| `src/audio/voice` | the voices, made at run time: `art/sound/voices/README.md` |

```ts
ctx.voices.say(id, 'Forty for jam?', 'asks');   // melody of the sentence, and the mouth moves; returns seconds
ctx.voices.let(id, 'sigh');                     // without words; 0 is the player, −id the child in the pram of id
ctx.audio.speak(samples, rate, { name, at, caption }, why);   // any other sound made at run time, heard like the rest
```

`say` also lifts or knits the brows: up for a question, a greeting and a surprise, down for what is dear, dirty, missing or takes too long. `voices.rest(id)` lets them go when the slip does.

`say` is heard but not shown. Whoever wants a slip as well raises an event and adds a case to `occasions.ts`.

**A new line** is one row: `{ says: '{price} for {thing}? I had to sit down.', by: ['pensioner'], after: ['purse'] }`. `by` are kinds or regulars, `after` reasons, `at` inside or outside, `hours` from and to. `{thing}`, `{price}`, `{is}`, `{was}`, `{has}`, `{it}`, `{they}` and `{is that}` bend to one or many. 40 characters with the longest name that fits; a line too long for a product is not used for it. Lines without conditions must remain for every key: `tests/remarks/words.test.ts` asks for all kinds, products and groups.

**In tests:** `__sc.remark(id, 'dear', { product, price })` lets somebody speak, `__sc.remarks()` tells what hangs where.

### 7.18 The frame of the day

`src/game/day` puts a day between a title and a night. The clock of the simulation stands in the morning and in the evening; the light does not (`hours.ts`: seconds since something began, hours of the day).

| when | what |
|---|---|
| title | A shop of its own (`titleGame`), never saved, seen from across the street. The buttons come when `ctx.save.ready` says which shops there are, never before. *New game* and *Continue* change the world behind closed lids (`lids.ts`), which open as soon as there is light. |
| morning | `guide.ts` finds the next thing to do from the state: cartons, an empty slot, the sign. It gets its outline if nobody has done it after a while, and on the first two days a note from Dot. On the first day also the counter, while the very first customer waits at it alone. On the second morning she writes about the rent; on the morning after the first evening with less in the till than at the start, though there was a profit, where the money is. |
| the post | A line of goods that can be had for the first time today comes as a coupon through the door (`post.ts`, from the second morning on; flap, rustle and mat are the one sound `letterbox`, with the same times): it lies on the mat (the target `post`, `verbs/post.ts`) until somebody takes it, takes the line on, or the day is over. Whoever takes it has the clipboard before them with this coupon in front. Which one it is follows from `lines.from`, `orders.offered` and `orders.open` (`postOf(state)`), so nothing is kept; that it was picked up is forgotten by a reload. |
| open | On the first two days: the opera glasses, in the first quiet moment after the second sale, until they have been before the eyes; once, what one has just seen through them, if nobody has looked at some goods today and that is still so; in the first week the first goods that are gone from shelf and cartons and stand on no order, with the key of the clipboard below the note, until somebody has opened it with that key (`settings.known.clipboard`); and the sign, when the last guest has gone (`wasLastGuest(state)` in `systems/arrivals.ts`). Every day from then on the cat takes the sill of our window (`street/cat.ts` has all of that: where, when and how), and the street sounds quieter. |
| `day.closed` | Seven seconds of dusk, then the till prints. Whoever stands near with free hands gets the sheet at once (`src/ui/screens/daysheet.tsx`); for all others it hangs in the till. |
| clipboard | Tomorrow's order (`src/ui/screens/order.tsx`), at any hour with Tab. Below the list the lines of goods that are offered hang as coupons (`line.open`), four at most, and beside them what comes in the next three days. Whatever was taken on comes up in the list at once. |
| stairs door | The hand is at the latch at once and the door gives way. The lamps go out one by one, then the house from across the street, then `day.end` and a save. |

- What stands on the sheet is worked out by `sheetOf()` in `daysheet.lines.ts`, without drawing. Its lines come from `daySheet()`, `smallChanges()` and `look/report.ts`, those of its foot from `daysheet.ahead.ts` (`lines.from` and `forecastSunday`, with the till as it was when the book was closed, so that the sheet says the same however often it is read); the money lines add up from the morning to the evening. While they are printed `ctx.ui.hud.counted` runs along. "Looked in vain for" has at most four lines, the most frequent first, each with the reason in three words that name what one could do; above it stands how many found everything. If somebody never came by, or the closing hour caught them, the reason says that and not the shelf. What was put right on the same day is left out (`isSettledBy`): it stands two lines below as a Small Change. A line that would say "none" is not printed. Dot's remark (`daysheet.remark.ts`) is always about something on the sheet: the first thing that is true, in the order of what is worth most; `sheet.remarks` are all she could say for the same reason, which take turns from day to day. `tests/day/evenings.test.ts` plays three weeks with three bots and a few odd shops, and fails if a text is never said.
- The till takes the largest type (down to 0.84 of the usual one, and then its lines closer together) with which the whole evening stands on the screen (`largestType` in `daysheet.tsx`); if there is none, it prints in the usual one, and a bar beside it shows that one can scroll. `__sc.page('daysheet', sheet)` in the stage `interface` shows any sheet, for example one of `playEvenings()` in `tools/bots/evenings.ts`.
- Notes and outlines are only for shops that are saved. Presets, stages and most tests see none.
- `?test=1&keep=1&title=1` begins with the title; `__sc.day.sheet` and `__sc.day.hour` say how far the evening is. The plate in the corner shows that hour in steps of five minutes once the last one has gone, and never goes back; the receipt keeps the hour of closing. `blind=1` is enough for all that is paper.
- `src/sim/systems/changes.ts` compares how each product stands with how people found it before, and the same hours of two days. The thresholds are in `docs/balance.md`.

### 7.19 The opera glasses

`ctx.glasses` (`src/game/glasses/glasses.ts`) says whether they are at the eyes (`isUp`, `raised` 0 to 1, `seconds`), what one points at through them (`slot`, `shopper`), and whose eyes one has borrowed (`borrowed`, `inside` 0 to 1). V tapped leaves them up, V held holds them; the wheel zooms, the left button on a shopper borrows their eyes for as long as it is held. A tap on them where they lie on the counter (`whereTheyLie(shop)` in `overlay/lies.ts`, the target `glasses`) does the same as V. They need both hands; only flat cartons under the arm may stay: the elbow has them out of the picture before the two circles open, and with borrowed eyes they are not drawn at all, since the player has no body there. Two seconds before the eyes, and `settings.known.glasses` says for good that nobody has to be told of them. A page of the interface takes them down. While they are up the prompt offers only verbs whose `id` begins with `glasses.`, and refusals are not told.

- **To withhold them** until Dot lends them: `ctx.player.verbs.remove('glasses.raise')`; `glasses.raise()` still works for scenes.
- **A lens** (`player.lens`) is anything held before the eyes. While it is up, `see(sight)` changes place, direction and field of what camera and ears get, mouse and walking are slower, and `pointThrough` (`aim.ts`) finds slots and shoppers across the whole shop, as targets `seen_slot` and `seen_shopper`: so no verb of the hands is offered by mistake.
- **How it is drawn.** The alpha channel of the scene says how much something is *seen*: 0 is the house, 1 the stage, below 0 a corner nobody has eyes for. Everything solid writes 0 by itself (marked things 1, people `uKept`, the player's hands far below 0), the overlay adds to it, and `theatre()` in `overlay/glass.ts`, called at the end of the finishing pass, turns what is not seen into a print in ink on dim paper. So whatever is new in the shop, the street or the sky goes dark without knowing about the glasses. With them down the pass asks one question per pixel and fetches nothing more.
- **The pieces**, one draw call each and only in the picture for the eye: `stages` and `footlights` (`shelves.ts`: light on each slot, and the string of lamps along its edge), `gaze` (`gaze.ts`: beams, pools, threads, rings), `worn floor` (`floor.ts`). `trail.ts` remembers once per tick where eyes have been, also while the glasses are down.
- **Going in and out** is `depth` in `overlay/module.ts`: from the shop (−1) through a moment of black (0) to the view behind the glass (1). Hands and glasses are drawn up to the black, the two circles open out of it, so that one never sees both. With `lessMotion` it is a fade.
- **Borrowed eyes**: only their own field is lit, the more it draws them the brighter, and what they have noticed stays lit. Whoever stands closer than an arm's length to them is out of the picture meanwhile (`view.people.show(id, false)`), and so is the head they are in, with hat, hair, spectacles and scarf (`view.people.lend(id)`; `cast.onHead` finds the shapes by how much of them hangs on head and neck): otherwise a hood or a nose would fill the picture whenever somebody looks round. It still throws its shadow. The eyes sit 17 cm before the axis of the head and go round it as it turns.
- **Levels** (`game/glasses/levels.ts`): 0 to 5 by share of the most looked-at slot of the day, at least six looks counting as most, so that the first look of a morning is no triumph. More lamps stand closer, are warmer, and hang on a thicker rail: any one of the three is enough to tell them apart.
- **Numbers** come from `dayInTalk` and `reportOn` alone (`game/glasses/report.ts`, `slipOn(world, slot)`): the day that runs, in the evening the whole day, in the morning yesterday until somebody comes in. The day before is known by slot only for the last finished day; later it is told only for goods that stood in one place. How it goes gets three words there.
- **Advice** (`game/glasses/advice.ts`): why, in five words at most, and the one thing that would change most. The verdict is that of the simulation; what each change is worth (another board, a lamp, the next slot, a full front, its own kind) is worked out with the same factors, and only a clearly better change takes the place of the verdict's own. If it is a matter of height, `better` is the slot in which the same goods would do best; its edge is dotted in the picture. `tests/glasses/numbers.test.ts` follows the advice and plays the same day again: the goods are looked at more often.
- **The thing itself** is `opera_glasses` (pack `glasses`): `overlay/held.ts` lays it on the counter (`LIES`, a place for each kind of counter) or between the two hands, whose movement is `hands/work/glasses.ts`.
- **Sound**: `audio/map/glasses.ts`; the veil over the room is the mixer's.
- **For scripts**: `__sc.glasses(true)`, `__sc.borrow(id)` and `__sc.borrow(null)`.
- **Costs**: with 40 people in the largest shop 0.06 ms of script per picture and four times a second about half a millisecond more; four draw calls. Checks: `tests/glasses`, and `node tests/glasses/browser.mjs` in a real browser.

### 7.20 The till on the screen

`src/game/till` is everything at a counter that one sees and does: `createCheckout()` in `src/modules.ts`. It follows the events of 5.4, whoever serves, and draws goods, money and paper; the hands of the player come along where it is the player who does something. After a load `reset` puts everything where the state has it, without a movement.

| File | Is |
|---|---|
| `module.ts`, `counter.ts` | one `Counter` for each till: what an event sets in motion. Knows no keys |
| `serving.ts`, `stroke.ts`, `verbs.ts`, `things.ts` | what a press means at this moment; what a hand comes across that sweeps; the buttons; goods, keys, money and basket as targets |
| `typing.ts`, `keys.ts`, `weighing.ts` | the price of torn bars; the keys of the till, which one can click as well (`keysOf`); goods without bars, and which picture it is |
| `belt.ts`, `bags.ts`, `scale.ts`, `pan.ts`, `drawer.ts`, `money.ts`, `receipt.ts`, `card.ts`, `friend.ts`, `returns.ts`, `armful.ts`, `wheels.ts` | the parts of the counter, each with its own movements. `friend` is the card that gets a stamp (`sun.ts`: how many suns can be on it on that day, and what the new one is for, or what was missing), `returns` the basket for what nobody wanted: on the floor behind the counter with something in it, else below the shelf for the knees; `armful` is the basket on the arm of the player |
| `farewell.ts` | the ten things that happen once it is paid, each at its second from `goodbyeOf()` |
| `looks.ts`, `seat.ts` | where the customer looks, after a long wait at the clock on the wall; where the head of the player is and turns to, a little further back and up before tall people, so that every face is whole |
| `framing.ts` | `headFor(work, usual, eyes, pane)`: how far the head turns and leans back in this window until all that the work needs lies well inside the picture, and the face of whoever stands there |
| `lines.ts`, `src/ui/till` | the one quiet line, and which keys are named until somebody knows them (`practice.ts`) |
| `pace.ts` | all durations, read by `src/audio/map/till.ts` as well. Those of the hands are in `timing.ts` (7.13) |

**A press is never lost.** `player.act` first, then the picture: the rules have it in the same frame, and the thing may still be flying. What comes too early (the customer still looks for the money) is a wish: three are kept for 1.3 s, a finger taps, and they come true one after the other. Whoever is faster than the hands gets faster hands: `quickAfter(seconds)`. Everything also goes with a cursor and nothing but clicks: the open hand can be clicked once there is enough in it, and until then the coins behind it are meant; a price is typed on the keys of the till. Through the opera glasses one sees no counter: the first press takes them down, and it counts, as does every one after it, as soon as the hands are free. From the money to the bag both hands have something in them (`serving.areHandsFull`), and the glasses stay where they are.

**A stroke over the goods** with the button of the mouse held takes everything it has crossed (`stroke.ts`), however quick it was and with or without a free cursor: the way between two pictures counts, the hand takes the things one after the other every tenth of a second, and goes on with them after the button is up. A tremble during a click is no stroke. A hand that rests takes the next thing on the beat, and so does the space bar, wherever the mouse goes. For both there is `player.ray`, what the pointer looks along, and `player.mouseStillFor`; `player.stillFor` only knows of the head.

**In and out.** E at the counter, from anywhere behind it, walks the last two metres by itself, and as soon as somebody waits it does not matter where one looks; whoever walks for longer than a step is gone from it, as with E.

**Words about keys** go when they are not needed any more. `practice.ts` counts what the hands have done, up to three times each, in the setting `known`; so nobody is told again in another shop. `practice.has('till.give')` says whether the words can go. They come back for whoever hesitates for four seconds while everything waits for them, and go again with the next movement.

**Things on their way** are movers (`mover.ts`): `go({ to, seconds, after, high, clears, falls, lands })`. `to` is asked in every picture, because palms, drawers and bags move. Until `after` is over it goes on with what it was doing, and is done with it by then; `arrives` says where that will be, for the hand that comes for it. A hand may take one over with `moveTo` at any moment and let go of it again; it arrives in time all the same. What a hand comes for waits until the hand is there (`fetched()` in `counter.ts`): nothing flies ahead of it. A new thing at the till: `createMover((place) => solid.moveTo(place))`, a line in `counter.tell`, and `frame`.

**From hand to hand** nothing jumps either. Goods lie on the belt exactly where the hand of the customer has left them (`people.handOver`). Money and card lie under the fingers of a hand that pays as they will lie on the tray, and flat on the palm of one that is held out: `inTheirHand(…, isOpen)` in `theirs.ts`. What they get goes through `Leaving` there: it stays in the hand of the player until the other hand is there, goes over, and is gone in a pocket a moment later. In the open hand of the player (`DISH` in `work/till.ts`) lie the receipt, a fan of notes on it and coins on those, as on a small askew tray: `IN_HAND` in `places.ts`. Whoever bends that hand differently hears from `palm.test.mjs` where the skin comes through.

**What a counter needs:** a `till` in `counters.json`, and in its model the points `scanner, bag, belt_start, belt_end, tray, sign, drawer, receipt, scale`, `pen` if there is a jar for it (else it comes out of a pocket), `key_1` to `key_6`, `digit_0` to `digit_9`, `no_sale`, and the parts `belt, scan, total, wheel_100 … wheel_c, drawer, lever, crank, needle, bell`. A part and a point with the same name go together. What stands on a counter is a solid of its own, but one outline goes around all of it: `desk.solid.carry({ highlight })`.

**Loose goods** (`loose: true` in their data) have no bars. A click takes all of a kind into the pan, `gramsOf()` in `state/tills.ts` says what they weigh, always the same for the same units, and `till.weigh` wants the key with their picture. The six keys (`picture_keys` in the pack `till`) come with the first loose goods in the shop. Their pictures are the goods themselves, scaled: `unit.moveTo(matrix, size)`. More than six kinds turn over like pages (`pictures.ts`). Nothing in the shop is loose yet; `__sc.sellLoose([ids])` makes it so for a test.

**The bag** shows what is in it (`render/people/bagful.ts`): goods stand side by side with their tops just below the rim, on paper folded in below them, turned so that they fit; only when there is no room beside them the lower ones sink, so that there is always room on top. The customer's own bag does the same, and nothing jumps when it changes hands. In a bag the goods look at whoever packs it.

**To judge it:** `tests/till/shop.mjs` is a whole counter in Node, with the real rules, hands, models and goods: `openTill()`, `visitor(goods, payer)`, `press(code, seconds)`, `serve(PRACTISED)`, and `heard`, `things`, `unitsNear` to ask what came of it. A morning takes seconds. `openTill({ people: true })` puts the real people in front of it, ten times as slow. `moves.test.mjs` follows every thing, and the heads and hands opposite, from picture to picture: whatever moves in a new way belongs into one of its scenes, for a jump of one picture is seen by players and by nobody who looks at stills. `faces.test.mjs` sits in the place of the player while everybody pays: no face looks further down than 25°, none is behind an arm or out of the picture; `sketch()` in `faces.mjs` draws the scene without a graphics card, to be looked at. `node tests/till/browser.mjs` serves twenty customers with a real mouse and lists what is heard at every step, and a hundred to see that nothing grows. Pictures with `tests/game/driver.mjs`.

## 8. Files the page may use

Tested against the real viewer's own copy in December 2026:

- Served: `html js mjs css json txt csv svg xml wasm png jpg webp avif mp3 ogg wav webm mp4 woff2 woff ttf otf pdf`. **Not served (415): `glb gltf bin ktx2 dat zip gz hdr exr m4a`.**
- Binary data therefore travels in `.wasm` files: a valid, empty WebAssembly module with the data in a custom section named `sc`. `art/kit/pack.py` and `tools/lib/pack.mjs` write them, `src/render/pack.ts` reads them.
- Works: WebAssembly, module workers and blob workers, `eval`, IndexedDB, localStorage (both may still throw), Web Audio after a click, full screen, `requestPointerLock()` **without options** (with `unadjustedMovement` it can fail, so try that first and fall back). Clipboard and pointer lock may be refused: always catch, always have another way.
- Blocked: other hosts, `alert`, `confirm`, `prompt`, `window.open`, downloads started by the page, service workers.
- **A new build while the page is open:** the host loads the page again. What must not be lost goes through `window.claude?.hot?.snapshot(() => state)` (plain JSON, called just before), and the page starts with `window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {})`; `start` gets what the snapshot returned, or an empty object. IndexedDB and localStorage survive a new build in the same browser, but the host promises nothing: they may be missing, throw or be cleared. `src/save/hot.ts` does this for the open shop.
- All paths relative. Music streams through an audio element (a decoded two-minute piece costs 40 MB); short sounds are decoded once from packs.

## 9. Test mode

`?test=1` starts without title and without real time. `window.__sc`:

```ts
interface TestApi {
  ready: Promise<void>;
  newGame(o?: { preset?: string; seed?: number; day?: number; bot?: boolean; … }): void;
  load(json: string): void;  save(): string;
  advance(seconds: number, o?: { fps?: number }): Promise<void>;   // simulation and presentation in fixed steps; fps 0 draws only the last
  live(on: boolean): void;                                         // real time on or off
  do(command: Command): CommandResult;  state(): WorldState;  events(fromTick?: number): SimEvent[];
  player: { place(x, z, heading, pitch?); lookAt(x, y, z);
    aim(): { target; far; title?; offers } | null;   // what one points at, and the prompt
    now(): Pose & { eye; speed; mode } };           // in this picture, between two ticks
  camera(p: { pos; look; fov? } | null): void;                     // free camera for pictures
  look(id: string): Promise<void>;                                 // resolves when a picture with all its textures is drawn
  quality(level: 'low' | 'medium' | 'high'): Promise<void>;        // high unless asked for something else
  settled(): Promise<void>;                                        // waits for textures, for example after a lost context
  hour(h: number): void;  weather(w: string): void;
  perf(): { calls; triangles; textures; textureMB; geometries; programs; level; width; height; script };   // the last picture; script in ms
  pixels(): Uint8ClampedArray;                                     // the present picture, four numbers per pixel; the canvas itself is empty once it was shown
  view: View;                                                      // the same as ctx.view
  sounds(): { time; id; why; db; pan; at?; not }[];                     // what was played; what was not, and why not
  errors(): string[];
}
```

- `src/test/api.ts` holds what works without pictures and sound. Modules bring the rest (`camera, look, weather, perf, sounds, aim, now`): declared in their own file, set on `ctx.test` in `init`.
- `&keep=1` lets a script use the saved shops of the browser like a player: the page goes on with the last shop. Without it, shops are kept in memory only. `__sc.saves` is `ctx.save`.
- Presets are named situations built through commands or data (`day1`, `slice`, `week2`, `full_shop`, later `week2_rush`, `night`), usable by every test, in Node through `startPreset()`.
- `?plan=1` draws the shop from above with stock, people and what they see, without any 3D. Systems show their work as further layers (`src/test/plan/layers.ts`): `?plan=stock,money`. `?plan=plot` shows all rooms.
- `tools/shot` takes pictures (stage or preset, camera, hour, size) and, with `--strip`, sheets of consecutive frames; it fails if the page complained. `tools/loudness` measures every sound. `tools/start-picture` takes the picture that is there while the shop loads (`src/ui/screens/start.webp`); run it again when light, street or people have changed.
- **The machines that play and measure** say little when all is well and end with 1 when it is not. What each cannot judge stands at the top of its file.

| Tool | Question |
| --- | --- |
| `tools/accept` | May this be taken in? The check, the build and what fits the changed files; what fails is tried once more by itself. `--detach` comes back at once |
| `tools/day` | Does a whole day work in the page: every command answered as in Node, the same world to the last digit every two minutes and at the end, every action heard, a save that goes on? With a picture of each moment |
| `tools/hands` | Can a person do it with mouse and keyboard only, from the title to the second morning, with the pointer lock and without? |
| `tools/bots` | How do a careless, an average and an expert player fare over weeks: money, what people went without and why, what is in reach to buy; how long nobody was inside, at a stretch and together; stuck, broke, idle? |
| `tools/milestone` | How does it look? The same views each time beside those of the time before. `--set looks` takes the eight views the look is judged by, with the same people and goods every time |
| `tools/windows` | Everything one can have on the screen in windows from 400 × 225 to 3840 × 2160: a sheet for each size, and what is cut off, covered, too small or out of reach. `--text 1.5`, `--size`, `--only`; `--blind` needs no slot. `tools/hands` and `tests/till/browser.mjs` take a `--size` too |
| `tools/strip` | How does it move? |
| `tools/ladder` | What there is to buy in the first year, from which day and for how much, and who can afford it when: the plan in `tools/lib/ladder.mjs`, which a test holds the data against |
| `tools/play` | For somebody who plays by writing (`docs/briefs/critic.md`): a page stays open and takes orders in plain words, "look 30 0; walk ahead 1.5; film pour 12 0.1 ( hold left 1.2 ); sounds". Real mouse and keys, nothing told that is not to be seen or heard |
| `tools/perf` | What does a picture cost in the worst views, and does anything stay behind after playing on? |
| `tools/ears` | Does a whole day sound right: nothing of ours in silence, nothing by nobody, no take twice in a row? With a log of every event and what sounded |
| `tools/balance` | Is it as loud as style.md 4.2 wants it, at four places in an empty, a usual and a full shop, and do our own hands and the coins stand above the crowd and the song? |
| `tools/publish-check` | Does the build keep to section 8? The files in groups for publishing; with `--since docs/published.json` only what is new since the live build, and what to remove; `--note` writes down what is live |

- **Page and Node live through the same day,** and nothing evens out a difference: `tools/day` names the first tick and the first field that differ, and stops there. Then somebody has changed the world without a command, given one that is not in the film, or computed something with `Math` that belongs to `exact`. What the page does by itself, such as tearing the slip of a card payment, it does in the same tick as the bot (`BY_ITSELF` in `tools/lib/film.mjs`).
- `tools/bots/` is a player in Node: `body.ts` walks and reaches as the game does and refuses every command that no player has (`ALLOWED`: a new command for players belongs there), `characters.ts` holds the three as numbers, `film.ts` records a day for the page, `scenes.ts` finds moments for pictures, `notes.ts` listens to which notes of Dot such a player would get and for how long, `offers.ts` says what of the things on sale would be of use.
- Rendering here is done in software: about a quarter of a second per picture at 1280 × 720. Tests must step time, never wait for it, and use small pictures unless a person will look at them.
- **Two render slots.** Everything that draws 3D (browser or Blender with Cycles) starts through `node tools/slot.mjs -- <command>`, which waits for one of two locks kept in the shared `.git` folder, so all worktrees together never draw more than two pictures at once. The tools above do this by themselves: a page gets its slot when it first asks for WebGL, so that the plan and other flat pages never wait. It keeps the slot until it is closed; a page that stays open to try things out gives it back with `game.rest()` and draws inside `game.drawing(work)`, a few minutes at a time.
- **All tests run once at a time.** `npm test` and `npm run check` wait until nobody else in any worktree runs all tests (`node tools/slot.mjs tests -- …`). A few tests at once, `npx vitest run tests/ui`, need not wait.
- `tools/lib/sim.mjs` runs the simulation in Node, `tools/lib/browser.mjs` opens the game in a browser: every new tool starts from these two.

### 9.1 Who has the pointer

First person (`src/game`) and interface (`src/ui`) share mouse and keyboard through `ctx.ui.pointer`, and through nothing else:

```ts
interface PointerDeal {
  readonly taken: ReadonlySignal<boolean>;     // a page needs cursor and keyboard
  aim(by: 'locked' | 'free' | 'none', x?: number, y?: number): void;   // where the aim is, every frame if you like
  escape(): void;                              // Escape was meant
  menu: (() => void) | null;                   // what Escape opens when no page is open
}
```

- `taken` turns true: the game ends the pointer lock, stops walking and ignores presses. It turns false: the game may ask for the lock again. Pages of kind `hand` leave the pointer with the game; other pages also pause it (`ctx.pause('screen')`) unless they say `pauses: false`.
- The interface alone listens to the Escape key. With pointer lock the browser swallows that key: when the lock ends and `taken` is false, the game calls `escape()`. It takes one page away, or opens `menu`.
- The game calls `aim('locked')` with the lock, `aim('free', x, y)` in pixels of the picture without it, `aim('none')` in scenes. The interface draws the mark, the prompt (`ui.prompt()`) and the ring of a held button (`ui.held()`) there.
- **Words stand beside a thing, never on it.** `ui.prompt(words, about)` takes the outline of the thing in pixels (`game/interact/outline.ts`, from its box); `ui/world/beside.ts` puts the slip next to it at the height of the aim, on the side with more room, and leaves it there for as long as `about.key` stays the same. Things that stand close together say so with `among` in `things.add`: the money in the drawer is one group, so its words stand beside the drawer and do not jump from coin to coin. They keep off the clock, the notes and the slip of the till (`taken`), under or over the thing if there is no room beside it, and never lie on the aim. The parts of `detail` are joined with ` · `, and lines break only between them, without a dot at either end (`ui/world/detail.tsx`).
- The camera sets `ctx.ui.pins.project`, which turns a point of the world into pixels and distance.
- The interface adds `cues()` and `setting(name, value)` to `window.__sc`, and its own clock follows `advance()`. How to build pages: `src/ui/README.md`.

### 9.2 Settings, keys, sounds in words

- **A setting** is a line in `src/settings.ts`, a name in `src/data/text/settings.ts`, its part in `src/ui/screens/settings.parts.ts`, a control in `settings.tsx`, and what it does in `tests/ui/settings.effects.test.mjs`. That test fails for a line without an effect.
- **A key** is a line in `ACTIONS` (`src/game/input/actions.ts`). `isToCome` keeps the key but hides the line: take it away with the task that makes it do something, and add the effect to the same test.
- **Kept** in localStorage and, for frames that are refused it, as the record `settings` beside the shops. `settings.ready` comes before the title; `settings.kept()` before the page is left.
- **On trial.** While the page is open the shop beside it is only looked at: `view.camera.aside` turns the camera and `view.hands.show(true)` holds up a hand; the simulation hears of neither.
- **Sounds in words** (`src/ui/captions`): give `caption` and `weight` to whatever plays. 2 must be known and always gets a line, 1 is news once in 40 seconds, 0 is atmosphere and comes alone, now and then. What the player's own hands have just done needs no line: they felt it (`by !== 0`). With `at` an arrow follows it as one turns. `window.__sc.captions()` lists all that were told, and which were shown.

## 10. Saves

One line of text per copy (`src/save/codec.ts`): checksum, a header that can be read alone (name, day, season, money, played time, picture, …) and the packed state. A copy is written whole, then the list of the shop names it, so an interruption leaves the old list and complete copies. Each of the five shops keeps its latest copy and three backups, one of them from the last evening. Written in the evening, at every open hour, after three quiet minutes, and when the page is hidden or closed.

- **For others** there is `ctx.save` (`Saves` in `src/save/saves.ts`): `shops`, `current`, `last`, `repaired` to watch; `begin, load, now, rename, remove, exportText, importText` to do. None of them throws; those that can fail say `{ ok: false, reason }`, and `REASONS` in `words.ts` has the sentences. The title (`ctx.day.title()`) calls `comeBack()` first and shows itself only if that is false; a page without a title calls `goOn()`. "Save and leave" goes back to the title on the same page, behind closed eyes, and never loads it again: in the frame of the app such a page stayed dark. A shop that could not be kept is not left. The renderer hands its small picture to `setPicture()`.
- **A world that did not come from `begin` or `load`** (presets, stages, `ctx.newGame`) belongs to no shop and is never saved.
- **Speed.** Only `JSON.stringify` sees the state, in one go between two ticks. Packing works on that text in portions and lets the page draw in between. The state must stay small enough for that one step: `tests/save/year.test.ts` holds it to 4 ms.
- **The last moment.** On `visibilitychange` and `pagehide` the state goes, unpacked, into localStorage, which is done before the call returns. Without it, IndexedDB is asked with an explicit `commit()`; without that the browser drops the transaction of a page that goes away.
- **Places** (`src/save/places`): IndexedDB, localStorage, memory. All are read, the first that works is written. A place with `role: 'copy'` gets everything besides, in records as small as it wants (`most`), and nobody waits for it.
- **Damage.** A copy with a wrong checksum, or one this build cannot live with, is skipped for the next older one, and the player is told once. A shop of a newer build is left alone.
- **Two pages with the same shop.** Before a copy is written, the list is read again. If another page has written more than its last moment there since we opened the shop, ours becomes a shop of its own ("Corner shop 2") and the player is told; that may make six. A page on which somebody only had a look gives way: what it wrote on leaving never passes for the latest copy.
- `−0` is saved as `0`, and `undefined` not at all: a rule must not depend on either.

### 10.1 How to change the state

Since the first published build, whose save is in `tests/golden/`:

| You | Then |
| --- | --- |
| add a system with a branch of its own | nothing. An old shop has it set up when it is loaded; its `init` must cope with a shop in the middle of its life |
| add a field to something that exists, rename one, change its type, unit or meaning | raise `STATE_VERSION` in `src/sim/kernel.ts` and add the step to `src/save/migrations.ts`, once for each published build, not for each change: as long as no golden save has the new version, extend the last step |
| take a product, a piece or a finish out of `src/data` | name what takes its place in `src/save/retired.ts`. The id is never used again |
| change a till, or take the till from a counter | nothing. Goods that are gone leave belt, bag and basket, the money on the tray goes back into the purse and the sum is asked for again; a counter without a till sends its customers away (`fitTills`) |
| make a board lower, a carton smaller, let goods go off | nothing. `src/save/fit.ts` sends back what no longer fits, at cost. A piece never gets another footprint: that is a new piece |
| keep ids of products or furniture in a branch of your own | add a function to `parts` in `fit.ts` that copes with an id that is gone |
| add something to the state that the golden shop does not have | let it happen in `tests/golden/play.ts` |

`tests/golden/golden.test.ts` opens every golden save, compares its fields with those of a shop from today, names each one that is missing or of another type, and plays a day, after which nobody may stand at a till any more. It cannot see a field that only changed its *meaning*: that one is up to you.

**On publishing,** run `node tests/golden/make.mjs` and commit the file. A golden save and a published migration are never changed again. The first one is of 24 December 2026, version 1: from now on the table counts.

## 11. Checks everybody runs

`npm run check` = types, lint, unit tests, content validation; under a minute. `npm run build` must stay clean. No warnings or errors in the browser console, ever.

**The monkey** (`tests/sim/monkey.ts`, run by `shop-random.test.ts`) gives thousands of commands without sense and looks for goods and money out of nowhere, refusals that change something, and worlds that come out differently when replayed or loaded. Every system of the simulation adds its *tribe*: `makers` (its commands with a weight), `goTo` (where one has to stand for them) and `proof` (what has to have happened at least once). More seeds by hand: `SEEDS=40 FIRST=200 npx vitest run tests/sim/shop-random`; `FINE=1` finds the guilty command.
