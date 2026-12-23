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
    shared/            pure helpers: rng, hash, money, packing, grid, headings, calendar, text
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
  tools/               Node scripts: shots, slots, day player, bots, loudness, publish check; lib/ is what they share
  tests/               Vitest specs, browser specs, golden saves
  docs/
```

## 4. Conventions

- Metres, seconds, radians. Y is up. The street is z > 0.5, the shop z < 0, x to the right when looking at the shop from the street. Walls are 0.5 m thick and fill whole cells of the furniture grid (`content.md`, A).
- A piece of furniture has its origin in the middle of its footprint on the floor and faces +z at rotation 0. `rot` counts quarter turns counter-clockwise seen from above.
- Headings of people and cameras turn the same way, in radians: 0 looks to +z (the street), π/2 to +x. They equal `rotation.y` in three.js; only a camera looks the other way and needs `heading + π`.
- A package has its origin at the bottom centre; the middle of its label faces +z.
- In Blender the front faces −Y and Z is up; the exporter converts.
- Money is a whole number of cents. Prices are multiples of 5.
- Game time is seconds since midnight. One tick is **0.1 s of real time** and, at normal pace, 9 s of game time (40 s per hour).
- Ids are lower snake case and never change once saved: `osk_garden_peas`, `wall_shelf`, `halloran`. Things created in play get numbers from one counter in the state.
- Angles of view: eye height 1.62 m, crouched 1.05 m, vertical field of view 58 degrees by default.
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

**Walking** is `systems/movement.ts` with `src/sim/nav`. A mind says where, never how: `walkTo(c, id, goal)`. People find a way round furniture, cartons and each other, keep to the right, turn their shoulders in aisles of 1 m, step aside, ask to be let through, and look for another way when they do not get on for 2.4 s. The player is somebody like them; a script that plays (`bot`) has no body and is in nobody's way.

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
| `walk.rescued { from }` | stood where furniture arrived, or was shut in, and stands beside it now |
| `queue.joined`, `queue.reached`, `queue.left { piece }` | stands in line at `place`; has come to rest at `customer` (`place` 0) or `queue` (1), time for `till.join`; has another goal, or a moved shelf made the line shorter |
| `door.opened { door }`, `door.passed { way }` | a closed door begins to open for somebody; somebody went `in` or `out` |

The **next in line** comes by itself: as soon as the one in front gets another goal (after `till.done`), everybody closes up, one after the other, and `queue.reached` follows. The first two never step back to let others through the line.

In the body, new at every tick and to be interpolated between two: `x, z`; `heading` of chest and head, the short way round; `speed` in m/s; `course`, the direction in which it moves, which differs from `heading` in small steps and when squeezing; `gait`: `stand`, `walk`, `turn` (on the spot), `shuffle` (small steps in any direction, up to 0.45 m/s), `squeeze` (sideways past somebody or through a gap); `waitsFor`, the body it stops for (0 the player) or null. `state.walking` has the rest: `walks[id]` (goal, route, `post` where it is going to stand), `queues[piece].line`, `doors[id].open` 0 to 1 and `heldBy`.

| Helper | For |
| --- | --- |
| `walkTo(c, id, goal, { pace })`, `stopWalking`, `turnTo` in `systems/movement.ts`; commands `body.walk`, `body.stop`, `body.turn` | minds, staff, story. A new goal replaces the old one, without a stop |
| `walkingTime(world, id, goal, from?)`, `canGetTo()` in `nav/ask.ts` | seconds without other people, Infinity if no way leads there; up to 0.4 ms each in a full shop, so not for everybody at every tick |
| `standsAt(world, till, 0 or 1)`, `lineOf(world, till)`, `hasArrived(world, id)` | who is at the till, who waits, whether somebody is where they were sent |
| `addBody()`, `removeBody(c, id, why)` in `systems/bodies.ts` | removing somebody leaves cartons behind and books what they have not paid for as lost |
| `exitPoint(way)` in `nav/places.ts` | where people come from |

**The floor.** `derived.walkGrid` is made of rooms, walls and furniture: points 0.25 m apart with the free room around each; it is kept when only cartons move. `derived.walkFloor` adds the cartons on the floor. Between furniture people need a metre, prams and wheelchairs too; half a metre is closed to everybody, and `furniture.buy` refuses what would only leave that. Beside a carton 0.5 m are enough on foot. Only staff enter storage rooms. What depends on one floor alone is kept with `keep(floor, name, make)`, never in `derived`.

On the plan: `?plan=grid,routes,queues,feet`, and `near:x:z:metres` to look closely. `node tools/lab-walking.mjs` plays whole days with a crowd without minds and reports jams, touches and speed.

### 5.3 Attention

Formula and factors as in `design.md` 2.1, all numbers in one table `src/data/attention.ts`. Sight is tested on the 0.25 m grid against the sight height of furniture and walls at the eye height of the person. Results feed `shopper.noticed` events and the daily `stats.looks` per slot and product, which the opera glasses and the day sheet read.

### 5.4 The till

From the moment somebody stands at the counter with a basket until they turn to leave, everything belongs to the tills: `systems/tills.ts` (commands), `src/sim/till` (`customer.ts` what customers do by themselves, `belt.ts`, `clerk.ts`), `state/tills.ts` (`state.tills[piece]`), all numbers in `src/data/tills.ts`. Length, width and speed of the belt, tray and bag are in the `till` block of `specs/furniture/counters.json`, because model, hands and rules share them. Any piece of furniture with a `till` block and the points `operator`, `customer` and `queue` is a till.

A visit goes through the stages `goods` (basket → belt → bag), `purse` (looks for the money), `cash` or `card`, `laid`, `signing`, `signed`, and `goodbye`. Two people have room: who is served, and who is next behind the divider.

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
| `till.scan`, `till.weigh`, `till.type` | over the scanner; loose goods (`loose` in their data) under the right picture, all of one kind at once; the price of torn bars. A wrong key or price is put right by the customer: `accepted: false`, nothing is rung up | `till.rung`, `till.mistaken` |
| `till.putAside` | what the customer does not want any more, from belt or bag | `till.setAside` |
| `till.give`, `till.takeBack`, `till.handOver` | coin by coin into the hand; hand it over, or nod if nothing is due. `short` is said at once and one goes on; what is too much comes back from honest people | `till.given`, `till.takenBack`, `till.paid`, `till.tipped` |
| `till.layCard`, `till.pullLever`, `till.tearSlip` | the imprinter; the customer signs before the third (`till.signed`) | `till.cardLaid`, `till.leverPulled`, `till.slipTorn`, `till.paid` |
| `till.collect`, `till.deposit` | the basket with goods nobody bought into the left hand (then `slot.putBack`, or `goods.discard` for what fits nowhere; the last one makes `basket.emptied`), and back onto the counter | `till.collected`, `till.deposited` |

- `nextMove(state, till)` in `till/clerk.ts` is the next faultless command, for bots, tests and hints.
- **Price:** `priceAtTill()` is the lower one of now and of the moment when the unit was taken (`Unit.seen`). Loose goods cost their price per unit; the grams are for the needle.
- **Places:** `BeltPlace { at, side }` is in metres from the end at the scanner to the middle of the thing, and from the middle line towards the customer. Events also carry `point`, the place in the world. Seen by the operator the belt comes from the right (local −x). `sizeOnBelt()` says how large a thing lies there.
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

**Address.** `?stage=goods` opens a review page (`src/stages/goods.ts` exports `stage: Stage`, with modules and a preset of its own), `?plan=1` the plan view, `?test=1` the test mode; `&preset=slice&seed=7` choose the situation.

**Interaction.** Each frame `game/interact` casts a ray (or uses the free cursor) against simple boxes taken from the state, not against meshes, and finds one `Target`. Actions register for a kind of target and provide prompt, `primary, secondary, use, wheel` with `down, hold, up`. The nearest useful action wins. Highlight and prompt are drawn by one place.

## 7. Rendering

- **One material for the world.** Every solid mesh carries, per vertex: position, normal, detail coordinates in metres, a material number and baked shade (ambient occlusion). A small table (from `src/data/specs/materials.json`, the single source for Blender and shader) turns the number into ink, roughness, metal, coat and grain. Colour variants replace table rows per instance. This keeps the style in one place, makes the three art treatments switchable (`render/look/*`), and lets furniture be drawn in a few batches.
- **Labels** live in a texture array, one layer per product, 512 × 256. Every package shape maps its wrap to that rectangle. Goods are drawn instanced, one draw per shape and level of detail; units on far shelves use the light version.
- **Signs and lettering** come from one atlas; prices are instanced digits.
- **Light:** one sun with a shadow map (furniture, people, building; packages do not cast), an **irradiance volume** for everything else (sky through the real windows, bounce, lamps, with blocking by furniture), computed in a worker when the layout or the hour changes and blended over; an environment capture for gloss; contact shade under and inside furniture. No other real-time lights.
- **People** are skinned meshes on one skeleton with baked clips, look-at and reach on top, fewer bones and updates far away.
- **Quality levels** (low, medium, high) change resolution, shadow size, anti-aliasing and extras, never game rules. Automatic mode watches frame time and changes resolution first.
- **Never** allocate per frame in hot paths; no per-item objects for goods; dispose what is removed.

### 7.1 Packs

A pack is one `.wasm` file (section 8 says why): the 8 bytes of an empty module, then a custom section named `sc` whose content is

```
"SCPK"   u32 version (1)   u32 flags (bit 0: body is raw deflate)   u32 jsonBytes   json   body
```

The body is a row of typed arrays. The JSON says `{ kind, name, blocks: { [name]: { type, n, off, filter? } }, meta }` with `type` one of `f32 u32 u16 i16 u8 i8`, `off` in bytes and a multiple of 4, `filter` optionally `shuffle` (bytes regrouped by position to compress better). `art/kit/pack.py` and `tools/lib/pack.mjs` write packs, `src/render/pack.ts` reads them, one test compares all three.

Kinds: `solids` (furniture, building, props), `goods` (packages and loose goods), `people` (skeleton, parts, clips), `sounds` (encoded clips).

### 7.2 Vertices

All meshes of a pack share the blocks `position, normal, uv, mat, index`; `meta.meshes[name]` gives `lods: [{ v: [first, count], i: [first, count] }]`, `bounds`, `sockets` (named points with a heading) and `moving` (parts with their own pivot, such as a door or a lever).

| Block | Type | Content |
|---|---|---|
| `position` | f32 × 3 | metres |
| `normal` | i16 × 4, normalised | xyz normal, w openness (1 open, 0 fully shaded corner), baked |
| `uv` | f32 × 2 | detail coordinates in metres; on label faces 0 to 1 over the label, u right, v up |
| `mat` | u8 × 4 | material number, colour slot (0 fixed, 1 to 3 chosen per piece), edge (how convex, for wear and highlights), flags (1 label, 2 lamp glass, 4 glass, 8 cloth that sways) |
| `joints`, `weights` | u8 × 4 each | people only, weights normalised |

`src/data/specs/materials.json` lists the materials: number, name, ink, roughness, metal, coat, grain (name of a layer in the detail texture array), grain size and strength. Blender code refers to materials by name. Whoever needs a new material adds a row at the end of its kind, with a number from the block of the task: A02 60 to 79, A05 80 to 109, A06 110 to 149; later tasks get theirs in their brief.

### 7.3 People

One skeleton for everybody, about 34 joints with Unreal-style names (`pelvis, spine_01 … head, clavicle_l, upperarm_l, lowerarm_l, hand_l, thumb_l, fingers_l, thigh_l, calf_l, foot_l, ball_l`, the same with `_r`). A person is a recipe: body, head, hair, garments, accessories, inks, height, walk style. Parts of all people sit in one batch, joint matrices in one texture. The hands of the player have their own skeleton with full fingers.

### 7.4 Labels

Sheets of 2048 × 2048 with 32 labels of 512 × 256, cut into the layers of the array at load time. `labels/index.json` maps a product to sheet and cell.

How the picture lies on a package is written in `packages.json` and explained at `LabelArea` in `src/data/types.ts`; the shapes in `art/goods` and the layouts in `src/label` both follow it. `wrap` goes around with its middle in front, `panels` shows front and right side and repeats them behind, `face` covers the front only. On `uv`, u runs to the right and v upwards over the whole picture. Tops, lids and seams take a material, or continue the colour of the picture's upper or lower edge, so labels end in a plain or striped edge.

The picture is pressed or stretched to fill 512 × 256. Whoever draws a label draws it for an area of `around` × (`to` − `from`) metres and scales it at the end.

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
  player: { place(x, z, heading, pitch?); lookAt(x, y, z); aim(): TargetInfo };
  camera(p: { pos; look; fov? } | null): void;                     // free camera for pictures
  look(name: string): void;  hour(h: number): void;  weather(w: string): void;
  perf(): { calls; triangles; textures; textureMB; geometries; programs };
  sounds(): { time; id; why; db; pan; not }[];                     // what was played; what was not, and why not
  errors(): string[];
}
```

- `src/test/api.ts` holds what works without pictures and sound. Modules bring the rest (`camera, look, weather, perf, sounds, aim`): declared in their own file, set on `ctx.test` in `init`.
- `&keep=1` lets a script use the saved shops of the browser like a player: the page goes on with the last shop. Without it, shops are kept in memory only. `__sc.saves` is `ctx.save`.
- Presets are named situations built through commands or data (`day1`, `slice`, `week2`, `full_shop`, later `week2_rush`, `night`), usable by every test, in Node through `startPreset()`.
- `?plan=1` draws the shop from above with stock, people and what they see, without any 3D. Systems show their work as further layers (`src/test/plan/layers.ts`): `?plan=stock,money`. `?plan=plot` shows all rooms.
- `tools/shot` takes pictures (stage or preset, camera, hour, size) and, with `--strip`, sheets of consecutive frames; it fails if the page complained. `tools/day` plays whole days through the API or with real mouse and keyboard only, `tools/bots` runs weeks without graphics and prints money, unlocks and problems, `tools/loudness` measures every sound, `tools/perf` checks budgets.
- Rendering here is done in software: about a quarter of a second per picture at 1280 × 720. Tests must step time, never wait for it, and use small pictures unless a person will look at them.
- **Two render slots.** Everything that draws 3D (browser or Blender with Cycles) starts through `node tools/slot.mjs -- <command>`, which waits for one of two locks kept in the shared `.git` folder, so all worktrees together never draw more than two pictures at once. The tools above do this by themselves: a page gets its slot when it first asks for WebGL, so that the plan and other flat pages never wait.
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
- The camera sets `ctx.ui.pins.project`, which turns a point of the world into pixels and distance.
- The interface adds `cues()` and `setting(name, value)` to `window.__sc`, and its own clock follows `advance()`. How to build pages: `src/ui/README.md`.

## 10. Saves

One line of text per copy (`src/save/codec.ts`): checksum, a header that can be read alone (name, day, season, money, played time, picture, …) and the packed state. A copy is written whole, then the list of the shop names it, so an interruption leaves the old list and complete copies. Each of the five shops keeps its latest copy and three backups, one of them from the last evening. Written in the evening, at every open hour, after three quiet minutes, and when the page is hidden or closed.

- **For others** there is `ctx.save` (`Saves` in `src/save/saves.ts`): `shops`, `current`, `last`, `repaired` to watch; `begin, load, now, rename, remove, exportText, importText` to do. None of them throws; those that can fail say `{ ok: false, reason }`, and `REASONS` in `words.ts` has the sentences. As long as there is no start screen, `main.ts` calls `goOn()`; a start screen calls `comeBack()` first and shows itself only if that is false. The renderer hands its small picture to `setPicture()`.
- **A world that did not come from `begin` or `load`** (presets, stages, `ctx.newGame`) belongs to no shop and is never saved.
- **Speed.** Only `JSON.stringify` sees the state, in one go between two ticks. Packing works on that text in portions and lets the page draw in between. The state must stay small enough for that one step: `tests/save/year.test.ts` holds it to 4 ms.
- **The last moment.** On `visibilitychange` and `pagehide` the state goes, unpacked, into localStorage, which is done before the call returns. Without it, IndexedDB is asked with an explicit `commit()`; without that the browser drops the transaction of a page that goes away.
- **Places** (`src/save/places`): IndexedDB, localStorage, memory. All are read, the first that works is written. A place with `role: 'copy'` gets everything besides, in records as small as it wants (`most`), and nobody waits for it.
- **Damage.** A copy with a wrong checksum, or one this build cannot live with, is skipped for the next older one, and the player is told once. A shop of a newer build is left alone.
- **Two pages with the same shop.** Before a copy is written, the list is read again. If another page has written more than its last moment there since we opened the shop, ours becomes a shop of its own ("Corner shop 2") and the player is told; that may make six. A page on which somebody only had a look gives way: what it wrote on leaving never passes for the latest copy.
- `−0` is saved as `0`, and `undefined` not at all: a rule must not depend on either.

### 10.1 How to change the state

Until the first golden save is in `tests/golden/`, nothing: change what you like. From then on:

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

**On publishing,** run `node tests/golden/make.mjs` and commit the file. A golden save and a published migration are never changed again.

## 11. Checks everybody runs

`npm run check` = types, lint, unit tests, content validation; under a minute. `npm run build` must stay clean. No warnings or errors in the browser console, ever.

**The monkey** (`tests/sim/monkey.ts`, run by `shop-random.test.ts`) gives thousands of commands without sense and looks for goods and money out of nowhere, refusals that change something, and worlds that come out differently when replayed or loaded. Every system of the simulation adds its *tribe*: `makers` (its commands with a weight), `goTo` (where one has to stand for them) and `proof` (what has to have happened at least once). More seeds by hand: `SEEDS=40 FIRST=200 npx vitest run tests/sim/shop-random`; `FINE=1` finds the guilty command.
