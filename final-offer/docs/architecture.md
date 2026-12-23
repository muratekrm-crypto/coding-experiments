# Final Offer: architecture

How the code is cut into pieces, and the contracts between them. Whoever changes a contract changes this file in the same commit.

## 1. Stack

| What | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict` | asked for |
| Drawing | PixiJS 8 (`pixi.js` + `pixi.js/unsafe-eval`) | fast 2D with filters and blend modes; runs in a browser and inside Electron or Tauri unchanged; the `unsafe-eval` import keeps it working under a strict content security policy |
| Build | Vite, one self-contained `dist/index.html` | the same file is the artifact, the itch-style download and the Steam window |
| Tests | Vitest for rules and content, Playwright for the real game | |
| Sound | plain WebAudio, our own sequencer | no library needed |
| Fonts | `@fontsource/rakkas`, `@fontsource/alegreya-sans` (OFL) embedded as data URIs | |

No other runtime dependency. Springs, tweens, text layout, save and state are our own and small.

Commands (run inside `final-offer/`): `npm run dev`, `npm run build`, `npm test`, `npm run check` (types, layer rules, unit tests), `npm run e2e` (the shell in Chromium), `npm run play`, `npm run shots`, `npm run strip`, `npm run hands`, `npm run sim`, `npm run sheet`, `npm run audio`, `npm run audio:check`, `npm run audio:demo`.

## 2. Layers

```
core ◀── content ◀── sim             core knows nothing about the outside
  ▲          ▲
  │          │  state, events, preview, describe; names and texts
  view ──▶ art, audio                art and audio know nothing about rules
  ▲
  app ──▶ everything except sim
```

- `src/core` the rules. Pure and deterministic: no DOM, no `Math.random`, no `Date`, no imports from anywhere else in `src`.
- `src/content` everything with a name: tricks, customers, goods, ribbons, shopkeepers, encounters, seasons, letters, spoken lines, feats. Imports types and helpers from `core` only.
- `src/sim` bots and balance reports. Imports `core` and `content`.
- `src/art` turns descriptions of cut hide into textures. No knowledge of rules beyond ids.
- `src/audio` instruments, music, effects, voices. Driven by small named cues.
- `src/view` scenes, puppets, cards, the *director* that plays events.
- `src/app` the controller: holds the run, the profile and the settings, saves, chooses spoken lines, exposes the test API.

`tests/layers.test.ts` fails if a file imports across these borders.

## 3. The core

Files, each with one topic: `types` (state, actions) · `events` · `defs` (tricks, customers, goods …, `Rule`) · `tune` (numbers) · `registry` · `chance` · `hooks` (who acts, in which order) · `hand` (what tricks and rules can do) · `numbers` (the numbers of a trick) · `describe` (its words) · `price` · `runner` · `walk` · `piles` · `cards` · `play` · `beads` · `shake` · `last` · `sale` · `state` (new run, table) · `clone` · `legal` · `act` · `ahead` · `moves`; and for the week around the haggles: `run` (a new week, the last curtain, memories) · `week` (which phase follows which) · `door` · `offers` · `night` (evening, market, alley) · `pool` (who and what can turn up) · `shop` (what gifts and encounters can do between haggles) · `weekdefs`. The surface for everybody else is `index.ts`; `content-howto.md` is the manual for people who write tricks and customers.

### 3.1 One function changes the world

```ts
register(content): void             // definitions; core never imports content. Later ones replace earlier ones
newWeek(setup, emit?): RunState     // a whole run, standing in its first morning; `emit` hears that morning
newRun(setup): RunState             // only a list of customers (`queue`), for tests and tools; `run.week` is null
act(run, action, emit?): void       // mutates run; throws on an illegal action
legal(run): Action[]                // never empty until phase 'end'
clone(run): RunState                // about 1 µs; also the way to look ahead
preview(run, action): Preview       // see 3.6
moveInfo(run): MoveInfo[]           // the announced move, those of borrowed habits, and the next ones if the customer shows them
movesOf(run): MoveInfo[][]          // for the tassels: what every string ends with, as far as the habit tells everybody
openPile(run): number[]             // tricks of the pile that lie open before the player (the Fortune Teller's gift)
doorstep(run)                       // null, or whether the next bead sends them off and who stops them
homePrice(run): number              // the price if they came home now
shakeOdds(run): ShakeOdds           // breakers with names and tiles, pay, price; during the talk: of the first shake
callOdds(run): CallOdds             // hits, half, full
stake(run, price)                   // { favours, biscuit }: what the landlord would leave or eat at this price
rentFor(run, cust)                  // before they come in
rentsToday(run)                     // the three rents on the slip in the morning
visit(run, i): Visit                // who stands at the door, as they would be at the table: worth, price, rent, tile, reach, strings
prices(run): Prices                 // everything at the market; 0 is not for sale
dealCost(run)                       // what `again` costs between haggles
summary(run): Summary               // the last curtain, at any moment
memoryOf(sale): Memory | ''         // how they will remember this in later runs
favourCost(haggle)                  // what `again` costs now
```

`describe(run, uid, money)` → `{ line, text, badges, types }` fills the words of a trick with the numbers of this moment; `describeTrick(id, { ribbon, day }, money)` does it where there is no table; `describeWords(run, words, money)` writes the coin numbers in the words of a habit, a gift or a twist. `money` writes coins (the view brings it). They use `printed`, `factor` and `bentSteps`, as the operations of `Hand` do, so that what is printed is what happens. Badges are for the corner of the card: `[quick]`, `[bead] 2`, `[once]`, `[copy]`, `[grows] 2`, `[again] 2`. `wordsIn(text)` of `content/glossary.ts` finds the words that need explaining.

`RunState` is plain JSON. A run is reproduced exactly by `setup + actions[]`; the app stores both. Two things are shared between copies and therefore never changed in place, only replaced: the cards of `run.deck` and the entries of `history` and `sales`. All lists in `run.week` are replaced as well.

### 3.2 The haggle

The exact rules, with order and corner cases, are in `rules.md`. Every number that can be tuned lives in `src/core/tune.ts` or in the content files. `types.ts` says what every field means; the ideas behind it:

- **Price.** `coins` holds what was added, `mult` everything multiplied, `cap` the most it can be. Coin numbers are shown and applied as `n × inflation × mult`. `change()` in `price.ts` is the only place where an effect changes the price.
- **Cards.** `haggle.cards` holds every trick at this table, `uid` is its place there (`deck` its uid in the deck, −1 for copies and junk). `pile`, `hand`, `discard`, `gone`, `pocket` hold uids; the next trick is the *last* of `pile`. Copies and junk vanish with the haggle.
- **The runner** is a list of tiles `{ x, here, passed }`: a number, whether it is still there, whether they have passed it. `carried` is the tile whose number they would bring home now, 0 for none. Numbers move by moving these things. `sill` is the first tile on which nobody waits.
- **Two places.** `tile` is always the one who is being moved, `other` the second one of customers made of two, `who` which of them that is.
- **Actors.** Everybody who bends rules at this table, in the order of `rules.md` 9, each with a name (`by`) and a memory. Lasting tricks join at the end and may leave after a string.
- **Marks** wait for the next thing that fits: `skip`, `stay`, `quick`, `more`, `farther`, `twice`.
- **Phases:** `talk → (look → talk) → shake → last → done`. While somebody is at the table the run is in phase `haggle`; `seat` follows if all stools are taken (who goes?).

The receipt is not in the state: it is the list of price events, and a loaded run gets it back by playing its actions again.

**Limits.** At most 99 trick executions per action. Reaching the limit ends the haggle as a sale (`dizzy`). No other power cap exists. Numbers are doubles; 1e300 is "everything".

**Random numbers.** Mulberry32 streams kept in the state: `street` (who comes), `goods`, `offers`, `table` (everything in a haggle), `night`. Using a favour on one never changes another.

### 3.3 Actions

`{ a: 'play', uid, pick? }` and so on: `go` (next customer) · `play uid [pick]` · `swallow uid` · `wait` (no trick left) · `take uid` (while looking at the pile) · `use i` (the gift on stool i) · `hand` · `shake` · `sold` · `call half|full` · `letgo` · `again` (a favour deals it again) · `seat i` · `thank`. `pick` is an option, or tricks of the hand.

Those of the week, by phase:

| Phase | What is on the table | Actions |
|---|---|---|
| `morning` | `rentsToday`, `week.big` | `go` |
| `door` | `week.door`: who, goods, `friend` (`cust:looker`, `theme:teahouse`), `memory`; `visit` for the rest | `door i` · `again` |
| `haggle`, done | `haggle.result`, the last of `sales` | `go` |
| `seat` | `run.guest` | `seat i` · `thank` |
| `offer` | `week.tricks` | `learn i` · `skip` (a favour) · `again` |
| `ribbon` | `week.ribbons` | `tie i uid` (`uid` of the deck) · `skip` · `again` |
| `evening` | `week.letter`; what the evening brought is told by events | `go` |
| `market` | `week.stand`, `prices` | `buy trick i` · `buy ribbon i uid` · `buy biscuit` · `buy stool` · `forget uid` · `again` · `go` |
| `alley` | `week.alley`, its two choices | `alley i [pick]`; `go` only if there is nothing to choose |
| `end` | `run.end`: `shop` (no biscuit left) or `week`; `summary` | |

`legal` lists them all, with every trick that can be meant, so a scene can ask it what to light up. An encounter may put tricks on the table: then `offer` comes once more, with `week.night` still set, and after it the morning.

**Setup of a week** (`WeekSetup`): seed, keeper, four themes, seasons in force, and if wanted: another deck, `memory` per customer, the ribbons that are unlocked, `first` (who comes first of all, alone, and the first tricks that are drawn), `days` (1 is only Monday). The app writes setup and actions down, nothing else is needed. **Friday** goes into `nextDay` of `week.ts`.

**A page per customer.** `sales` keeps `Sale` for everybody who was at the table: result, worth, rent, tricks by id, homecomings by tile, the risk of every shake, how they left and at which price, flips, soft spot, stool. Balance, receipts, feats and memories are made from these.

### 3.4 Events

The core narrates what it does; view, audio and spoken lines live from it (`GameEvent` in `events.ts`). Every event has `e` and, if something caused it, `by`: `trick:silly`, `cust:napper`, `soft:napper`, `gift:phone`, `goods:lamp`, `keeper:nazli`, `season:wax`, `ribbon:red`, or one of `glass`, `stay`, `skip`, `pull`, `extras`, `landlord`, `again`.

| Group | Events |
|---|---|
| start | `enter`, `runner` (numbers, 0 where there is none), `string` |
| tricks | `play`, `struck`, `held`, `happen` (the nth time of how many), `swallow`, `draw`, `shuffle`, `card` (goes from one place to another), `grow`, `look`, `take`, `draught` |
| price and feet | `price` (from, to, kind add/mul/set, x), `walk` (from, to, who, why), `who` (customers made of two: this one is moved from now on), `blocked`, `carried`, `home` (tile, x, from, to), `carpet`, `pile` (glasses, empties, onlookers, extras), `mark`, `dice` |
| time | `bead`, `beads` (a string gets longer or shorter), `move`, `skipped` |
| people | `rule` (somebody's rule acts), `soft` |
| end | `reach` (hands meet), `shake`, `flip`, `hold`, `saved`, `break`, `leave`, `last`, `shout`, `turn` (they come back), `lost`, `dizzy`, `sold` |
| shop | `landlord`, `favours`, `biscuits`, `seat`, `stand`, `end` |
| week | `morning` (inflation from and to, rents, Big Name), `door`, `called`, `memory`, `offer`, `ribbons`, `evening`, `market`, `bought`, `alley`, `chosen` |
| the deck | `learn`, `forget`, `tie` (an empty ribbon is taken off), `also` (one more type), `room` (stools) |

Events are facts in order; they carry before and after values, so a listener never has to read the state (`tests/core/events.test.ts` follows random runs by events alone). An event is told right after its change, so the state is exactly as far as the event. Without `emit` no event is even built.

### 3.5 Definitions

```ts
const silly: TrickDef = { id: 'silly', name: 'Silly Price', set: 'base', type: 'PRICE', rarity: 'C',
  n: { add: 60, back: 2 }, line: '+{add}  [back] {back}', text: '+{add}. {back} back.',
  play(t) { t.add('add'); t.back('back') } }

const phone: CustomerDef = { id: 'phone', name: 'The Man on the Phone', day: 0, at: 1,
  habit: { line: '…', text: '…' }, moves: [back(3, 'Come home!'), closer(2, 'Fine, buy it!')],
  soft: { line: 'To the doorstep', text: 'Get him to the doorstep once.', goal: 1, rule: { tile(h) { if (h.onDoorstep) h.soft() } } },
  gift: { line: 'At the doorstep: ×1.2', text: '…', rule: { tile(h) { if (h.onDoorstep) { h.acts(); h.mul(1.2) } } } } }
```

Everything that bends the rules is a **Rule**: an object with optional hooks. Customers' habits, goods, gifts, shopkeepers, seasons, ribbons and lasting tricks all use the same type:

`setup, start, stringStart, beforeTrick, times, coin, steps, goes, beads, afterTrick, swallow, glassStays, glass, pass, tile, leave, bring, home, price, fell, bead, silent, move, moved, stringEnd, drawn, gone, hands, pay, hold, broke, sees, maySell, lastCall, back, sold, over, usable, use, rent`

Between the haggles the same Rule has `begin, morning, evening` and the numbers `door, offer`. These speak through a **Shop** (`w`): favours, biscuits, stools, the deck, chance. An encounter's choice may have a rule too; it is in force all of the next day, at the table and around it.

A trick and a rule both speak through a **Hand** (`t`, `h`): the table to read, and operations to act. It holds no state; the memory of a rule is `h.mem` (this customer) and `h.keep` (the run). A rule that acts calls `h.acts()` first, so that its owner hops on the stool and the receipt names them.

### 3.6 Seeing ahead

Every question about the future is answered on a `clone`, so hooks may do whatever they like. `preview` listens to the events of the copy and stops at the first one that chance or a hidden trick decides (`dice`, `flip`, `look`): it can say *that* it is unsure from there on, never what will come. It tells two spots, `now` (the trick is over) and `then` (beads and the customer's move, too), each with the price if they came home from there; who stops them, whether they leave, come home for ×n, or shake hands. Rules therefore take chance only from `h.dice`, `h.chance`, `h.flip` and `h.shuffleNumbers`. `shakeOdds` leaves out whoever rolls dice when the hands meet, and says so (`unsure`).

## 4. The app

`app-howto.md` is the manual, with the example of a scene and of every tool.

- **`game.dispatch(action)`:** `act` on a clone → save → listeners (`game.listen`: profile, voice, teaching) → scenes. Returns false, and changes nothing, if the action is not legal; if a rule throws, the table is as it was. `game.run` is replaced by every action, never changed in place.
- **`src/view/game.ts` is the contract** between app and scenes, because the view may not import the app: `Game` (`run, legal, dispatch, again, told, attach`), `Turn` (`n, action, events, before, after`) and `Hud` (`show, play, hurry, idle, shown`), which the scene of the haggle gives to `game.attach`. Input is never blocked: before every `play` the game calls `hurry` (R17), and with the speed *skip* after it, too.
- **Save** (`document.ts`, `store.ts`): `{ key, version, sum, data }` under `fo.run`, `fo.profile`, `fo.settings` in `localStorage`, each with the copy before it under `.bak`. The run holds `setup`, `actions` and `state`; the state is what counts, the actions give the past back (`game.told()`), and if they no longer lead to the state only the past is lost. Written after every action; reading takes the first whole copy: from the page before a republish (`claude.hot`), the newest, the backup. What nobody can read is put aside under `.lost`. A new version of a document needs one function in its `steps`. Without storage, or with a full one, the game goes on in memory, says so once and offers the run as text. A second tab follows the first.
- **Profile:** so far sales and the best price; later met customers and memories, unlocks, records, receipts, feats, settings of the last run.
- **Settings:** volumes, speed (1, 2, 4, skip), less movement, no flashes, larger words, full screen; everything works at once. Less movement and no flashes follow the system until the player says otherwise.
- **`content.ts`** is the only place that says what is in the game and how a run begins.
- **Voice** (`voice.ts`): `listen(events, run, memory, met?)` says who speaks after an action: at most one line of the shopkeeper and one answer (in a last call also the shout and what comes of it), each with the place of its event in `events` and the seconds it wants to stay. `recite(speaker, occasion, memory, run?)` is for scenes without a haggle (Friday, the evening), `metAs(sale, seated)` is what the profile keeps for the next meeting. Both return a new `memory`, plain JSON, part of the save of a run (`newVoice(seed)`); nothing else changes. No line comes back while an unused one of its occasion is left. `node tools/overheard.mjs` prints ten haggles to read, `--count 100` how often every occasion comes up.

## 5. The view

- Logical stage of 1280 × 720, scaled to the window; the frame's pattern fills what is left. Text is rendered at device resolution.
- Layers from back to front: `street and wall · far shadows · regulars · door · shopkeeper · counter · customer · lanterns and valance` (all of it behind the cloth, under one light shader) `· stage edge and runner · footlights · halos · the number in somebody's hand · audience` (all of it in `theatre.view`), then what scenes put on top: receipt, tag, bubble, hand of cards, overlays. The frame around the stage belongs to `createHouse`.
- **Theatre:** `src/view/theatre/index.ts`, manual `theatre-howto.md`. `createTheatre(context, { day, tiles, carpet })` is the stage in words of the stage: `day, lights, flare, place, enter, walk, take, roll, leave, seats, act, goods, glasses, onlookers, extras, watch, update`. `runner` holds the numbers (`take, drop, bring, change, shuffle, roll, carried, beside`), `view/puppet.ts` makes a figure of the art kit stand, hop, look and talk. The theatre knows nothing of rules or events; the director translates.
- **Director:** turns events into a timeline of beats. Each beat has a natural length, a minimum length and a sound cue. A run of beats longer than 2.5 seconds is accelerated. Speeds 1×, 2×, 4×, skip. `director.idle` is a promise used by tests.
- **Motion:** `spring()` for anything that hangs, stands or is held; `to()` for travel; `script()` for stories. `hurry()` jumps to the end without skipping a step. Puppets are trees of joints; an *action* (hop, lean, gasp, shrug, sip, shout, shake …) kicks springs, moods set rest poses.
- **Focus pull:** `presence` from 0 (large, blurred, grey) to 1 (sharp, coloured) for every hide object.
- **Engine:** `src/view/engine/index.ts` is the surface for everybody else, `view-howto.md` the manual. `createEngine()` gives `{ stage, clock, input, scenes, feel, settings, errors, idle() }`. A scene is `(context) => ({ enter(params), leave?(), command?(cmd), update?(dt) })`; what it takes from its context ends with it.
- **Clock:** the only source of time and of cosmetic random numbers. Live, or by hand: `clock.manual(seed)`, `clock.step(ms)` is one frame and one picture. Controls run in real time, scenes in game time (speed, hit stop).
- **Input:** pointer and keyboard go through one map of commands; everything reachable by keyboard shows its key when hovered or when Tab is pressed.
- **The landlord:** `createLandlord(context, { cue, day })` in `src/view/haggle/landlord.ts` is a box of 216 × 216 for 16, 492 with a cloth of its own. Tell him `rent`, `biscuits` (halves count: 2.5), `price`, `threaten` (what the choice under the pointer costs: 0, 0.5 or 1); play `collect`, `bite` (half), `crunch` (whole), `leave`, `watch` (Friday) and `offer`, which return motions. He decides himself what he thinks of a price. `landlordbox.ts` is the picture, `landlordwhims.ts` what he does while nothing happens; `/tools/landlord-demo.html` on the dev server shows everything.

### Cards and the hand

`card.ts` is one card, `haggle/hand.ts` the hand, `haggle/inspect.ts` the close up, `haggle/pile.ts` the pile laid out. See and play them on `/tools/hand-demo.html` (`?cards=10`, `?pile=60`, `?scene=wall`, `?scene=states`). None of them knows the rules: the scene turns the state of the game into `CardFace`s and says what happens.

```ts
interface CardFace { uid; id /* names the slide */; name; type; types?; rarity; junk?; line; sentence; words: { sign?, title, text }[]; ribbon?; badge? }
await prepareCards(stage, faces)      // before a scene enters: every trick that may turn up in it, junk too
new Card(context, face, print?)       // a Container, middle at 0, 0; scale 1 is 132 × 184. 'close' prints it for ×2.2
card.face = face                      // it is so now
card.change(face): Motion             // numbers roll; when they grow they flare
card.mark({ home: '2,940', out, rescue, asleep, struck })   // home: undefined takes the flag down

const hand = createHand(context, { places: { pile, lantern, mouth, door, glass }, play(uid), swallow(uid), focus?(uid), over?(zone, uid), inspect?(face, from) })
root.addChild(hand.view)              // and ask hand.command(cmd) from the scene's command(): Shift + number swallows
hand.show(faces)                      // it is so now; cards that stay keep their places
hand.deal(face), dealAll(faces), back(face), copy(uid, face), swap(a, b), tie(face)          // in the hand
hand.play(uid), swallow(uid), throwAway(uid), pocket(uid), draught(uid), tear(uid)           // out of it
hand.gather(); hand.mark(uid, marks); hand.change(faces); hand.resting = true; hand.card(uid)

scenes.add('closeup', closeUpScene); closeUp(open, face, from?)      // from anywhere: offers, market, album
scenes.add('pile', pileScene);       lookThrough(open, faces, title?)
```

- **`line`** is written in groups with two spaces between them, `+60  [back] 2`; a line breaks only there. The numbers in it are what the trick would do now, and only lines that differ in nothing but numbers can roll.
- **The player's touch is answered by the hand** (jump, `hover`, `pick`); `play(uid)` and `swallow(uid)` only say what the player wants. The scene asks the rules and calls `hand.play(uid)`. If the rules say no, it does nothing and the card swings back.
- **Every method returns a `Motion`.** The row changes at once, the pictures follow, so nobody has to wait: the next card can be played while the last one is in the air. In a script write `m.parallel(hand.play(uid))`, so that hurrying the script hurries the card. `journeys.ts` has the `lengths`; a played card reaches the cloth after `lengths.play` ms, and there the act begins.
- **A gap stays** until the next card flies into it. When none will come, `gather()`.
- **Sounds:** `hover` and `pick` belong to the hand; `play`, `draw`, `swallow`, `tear` to whoever tells the event.
- The mouse cannot touch a card before it has nearly landed, so a double click never plays the follower. Keys can.
- `Card` moves like any container and bends by itself, from its own speed. What only turns or curls it is in `card.bend`.

**Things on the table** (`src/view/haggle/`). Each has a factory that takes the scene context (`Kit` in `kit.ts`) and returns a `view`. They know no rules: they are told what is so. `set(…)` means it is so now, and clears up after a motion that was cancelled; everything that returns a `Motion` ends in the same picture as `set`. Inside a script wrap them, `await m.parallel(tag.to(150))`, so that a hurry reaches them. Places are where the demo page has them.

| Part | At | Tell it |
|---|---|---|
| `createPriceTag(kit, { reached? })` | 640, −12 | `set({ price, worth, rent })`, `to(price)`, `forecast({ price, home? })` for the trick under the mouse, `push(strength)`, `pay(place, landed)` sends the blue beads. The ladder below it follows by itself; `reached` hears every rung, for the sound |
| `createHomeLabel` | 0, 0 | `hang(point, angle)` every frame at the left edge of the number they carry; `set` and `to(price)`, null at the counter |
| `createBeads(kit, { room?, click? })` | 640, 470 | `set` and `to({ strings, current })` with fallen, silent and skipped; `forecast(beads)` |
| `createNamePlate` | 988, 0 | `set(who, soft)`, `strike()` when the habit acts, `soft({ have, need })` |
| `createBubble(kit, { avoid?, yield? })` | 0, 0 | `follow(face)` every frame; `think({ thoughts, beads })`, then `pop()` when it comes true or `crumple()` when it is skipped; `doorstep(on)` |
| `createSpeech(kit, { avoid?, people?, clouds? })` | 0, 0 | `say(who, line, face)`, `follow(who, face)`; a strip leaves by itself after `readingTime(line)` |
| `createReceipt` | 1196, 500 | `print(...lines)`, `stamp({ word, lost? })`, `tear(place)`. `receiptPicture(lines, stamp)` is the finished one for the wall |
| `createShelf(kit, { look? })` | 1062, 500 | `set` and `to({ pile, free, favours, newHand, hands })`, `earn()` for every bead that lands, `spots` for cards and beads that fly there. *Take the hand* sends the command `hand`, the favours send `favour` |

`places.ts` keeps faces free: `faceOf(puppet)` measures face, whole figure and mouth of a puppet as it stands now, and `findPlace(face, size, places, obstacles)` finds where something may hang. Money is written by `money()` everywhere. `/tools/table-demo.html` plays a whole haggle; `node tools/table-shots.mjs <folder> [part …]` takes its pictures, and the part `settled` compares every ending with `set`.

## 6. Art

`src/art/hide.ts` paints a *part*: outline path, dyes, inner fills, ink lines, rows of holes, cut-outs. Parts are combined into **figures** (joints, moods), **slides** (card scenes), **goods**, **props** and **sets**. All coordinates are in stage pixels at scale 1; textures are drawn at device scale, lazily, and cached. `art.md` has the rules of style, `art-howto.md` explains with examples how to draw each kind, `npm run sheet` renders contact sheets of any group for review.

| File | What the view needs from it |
|---|---|
| `index.ts` | the tables: `figures`, `slides`, `goodsArt`, `sets`, `ribbons`, `shopSigns`, `signs` (tables only, no functions) |
| `rig.ts` | `createRig(def)`: moods, acts, springs, `shown` (part, piece, matrix); no canvas |
| `hide.ts` | `painted(art, scale, { dark }, pin)`: canvas, and where its pivot is |
| `dawn.ts` | `dawning(art, scale, light, pin)`: the same for a figure on its way from black (0) to colour (1); `version` says when a texture is out of date |
| `figures/buyer.ts` | besides the figures: `stances` for `rig.strike` and `dawn`, the timetable of the light |
| `slide.ts`, `frame.ts` | `drawSlide`, `drawCard`, `cardSize`, `cardLayout` (where name, effect and ribbon go) |
| `sign.ts` | `drawSign(def, size, { fill, outline, scale })`: a cut sign in one colour. Scenes write `[back]` in a `Label` or call `sign()` of the engine; `view-howto.md` lists all of them |
| `ribbons.ts` | drawn over a card with 0,0 at `cardLayout.ribbon`, not multiplied; the slits come with the ribbon |
| `shopsigns.ts` | one sign per theme id, hanging from 0,0; `prop('bracket')` is the arm for the wall, with its hook at 0,0 |
| `palette.ts` | dyes, lamps, type colours |

Slides need the cast, so the figure table lives in `cast.ts` and `index.ts` passes it on. Hide is put on the cloth with *multiply*; holes are near white and therefore shine.

## 7. Sound

`tools/audio` (TypeScript) synthesises our own instruments and noises; `npm run audio` packs them into `src/audio/bank.ts`, which is committed. How to add to it, and the limits: `sound-howto.md`. The game imports only `src/audio/index.ts`:

```ts
audio.load()                    // early, while the title is up; needs no permission
audio.listen(window)            // starts at the first gesture, sleeps while the page is hidden
audio.cue(name, params)         // names and parameters are typed: CueName, CueParams
audio.music.set(piece, { tension, layers, ensemble, rate, now })   // tension 0 counter … 1 doorstep
audio.music.stop('bar' | 'fade' | 'dead')
audio.mumble(who, { length, mood })   // → { seconds, beats }: when the mouth opens, right even in silence
audio.volume('master' | 'music' | 'effects' | 'voices', 0…1), audio.mute(on), audio.state()
syllables(line)                 // length of a mumble for a spoken line
shouting('half' | 'full')       // { seconds, beats }: the mouth during the cue `shout`
```

Pieces: `title`, `shop` (doors, offers, choice of tricks; tension 0, 0.5, 0.8 adds players), `monday`, `handshake`, `evening`. Music changes on bar lines unless `now` is set. Everything works without sound (no context, no permission) and never throws.

- Some cues steer the music themselves: `meet` and `shake` start and speed up `handshake`; `break`, `lastcall`, `shout` and `sold` stop it dead, `end` lets it finish. After any of these the director calls `music.set` again when the next customer enters. A `home` from tile 3 or farther brings the tune back on the landing, with a stinger on its beats.
- `doorstep` starts a held note that stays for up to twenty seconds. `step` towards the counter, `home`, `leave`, `gone`, `meet`, `lastcall` and `sold` end it; anything else that takes them off the tile, or leaves the scene, calls `relief`.
- **A neighbour leaves:** `audio.music.set('evening', { goodbye: 'violin' })` (Monday violin, Tuesday ney, Wednesday kanun, Thursday ud). From the next bar they play the question of the tune alone (9 s), one bar (2 s) is empty, and the others go on without them. Start the piece with the ensemble of that evening, with the one who leaves still in it.

**Every event and its cue.** Parameters come from the event unless noted.

| Event | Cue |
|---|---|
| `enter` · `runner` · `string` | `enter` · `runner {n}` (how many numbers) · `string {beads, last}` |
| `draw` · `shuffle` · `play` | `draw {n}` (how many at once) · `shuffle` · `play {edge, also}` (its colours, in small letters) |
| `struck` · `held` · `happen` | `struck` · `kept` · `again {n}` from the second time on; the first has the sound of `play` |
| `swallow` · `card` · `take` · `look` | `swallow` · `card {to}` · `card {to: 'hand'}` · `look {n}` (how many cards) |
| `grow` · `draught` | `grow {n}` · `draught` |
| `price` | `price {from, to, seconds}`; then `rung {n}` for each new hook, `paid` when the rent is reached, `print` for the line on the receipt |
| `walk` | `step {from, to, seconds}`, then `doorstep` on the last tile; `pull` in front of it if `why` is `pull` |
| `carried` · `blocked` | `carry {from, to}` · `blocked {by}` |
| `home` | `home {tile, x, seconds}` when they start to run (lands at 0.82 of `seconds`), `slap {x}` when the hand meets the tag, `price`, `numbers {n}` when the hand rolls |
| `carpet` | `carpet {n}`; the kick is at 0, the hop at 1.0 s, the numbers pop up from 1.08 s every 105 ms |
| `pile` | glasses: `tea` for a new one, `glass {full: true}` when one is lifted. empties: `sip`, `glass {full: false}`. onlookers: `onlookers {n: to - from}`. extras: `extra {n}` |
| `mark` · `dice` · `rule` | `mark` · `dice {n, got}` · `rule` for the customer's habit, `focus {i}` (seat) and their voice for a regular |
| `bead` · `beads` · `move` · `skipped` | `bead {last, silent}` · `beads {from, to}` · `move`, then their voice · `skipped` |
| `soft` | `soft {done: now >= goal}` |
| `reach` · `shake` · `flip` | `meet` · `pull`, then `shake {n, risk: breakers / of}` · `flip` in a handshake, `flip {good}` in the last call |
| `hold` · `break` · `saved` | `hold {n, risky}` · `break`, then `fingers {seconds}` · `saved` |
| `leave` · `last` · `shout` | `leave {from}` · `lastcall` · `shout {way: for}` |
| `turn` · `lost` · `dizzy` | `turn {half}` · `gone` · `dizzy` |
| `sold` | `sold {x: times}` (has the stamp in it), `tear` when the receipt comes off, `record {rank}` for one of the best three |
| `landlord` · `biscuits` | his own stories (below) · `plate {size: 0.4}` when one is added |
| `favours` | more: `favour {n}`. fewer: `spend {n}` |
| `seat` · `stand` · `end` | `seat {i}` · `stand {i}` · `end {why}` |

| Moment without an event | Cue |
|---|---|
| the hand and the interface | `hover`, `pick`, `button`, `coins {amount}` |
| the house | `curtain {open}`, `lamp {on}`, `flare` (end of a chain of ×3 or more), `crowd {size}`, `applause {size}`, `clap` (one person, alone) |
| the day | `doorbell`, `inflation {times}` (bang, bang, bang, 420 ms apart), `stamp`, `shutter` (a neighbour's shop closes) |

The landlord, with `{ size }` from 0 to 1: `crunch` (a whole biscuit is 1 and the loudest dry sound of the game; it silences the music itself; a half is 0.4), `snap` (a dry *crick*), `plate` (put down; 1 is shaken, with crumbs), `paper` (slip 0.5, page 0.6, newspaper 1), `keys`, `coins` (into the palm, louder with each; 1 is into the slipper), `mm` (all he ever says).

Voices: `rifat`, `looker`, `phone`, `half`, `contra`, `napper`, `critic`, `gambler`, `auntie`, `kid`, `shy`, `carat`, `hikmet`, `landlord`. The ids are those of the figures. Somebody without a voice of their own mumbles like Rıfat.

## 8. Test mode

`window.__fo` exists in every build (it can only do what the player can, plus speed and seeds):

```ts
{ version, state(), setup(), actions(), legal(), act(a), newRun(seed | setup), load(json), save(),
  speed(n), idle(): Promise<void>, busy, manual(seed?), step(ms): Promise<void> /* a clock in our hands */,
  scene(name, params, onTop?), scenes(), events(sinceAction), errors(),
  shown() /* price, tile and hand as they are drawn */,
  rects() /* things on screen that can be touched, each with a point `at` that a click reaches */ }
```

URL: `?seed=…&speed=8&scene=…&mute&clock=manual`. A seed is a number or a word; a saved run with the same seed goes on.

All tools build the page when it is out of date and use real mouse and keys: `play` (whole runs, comparing core, state and picture after every action), `shots` (stills), `strip` (one action as consecutive pictures), `hands` (somebody plays through pictures, one call at a time). They find things by the names listed in `app-howto.md`; whoever builds the scene keeps these names.

## 9. Budgets

| | |
|---|---|
| `dist/index.html` | under 12 MB |
| first picture / first playable | 1.5 s / 4 s on a normal laptop |
| frame | under 8 ms of script on a normal laptop; no texture made during a haggle takes longer than 30 ms |
| bots | at least 1,000 expert-free haggles a second per core |

## 10. House style for code

Small files with one topic, named exports, no classes where a function will do, no comments that repeat the code, content files read like tables. No `any` outside `mem`. Every trick, customer, goods, ribbon, gift, encounter and season has at least one test that would fail if its text lied.
