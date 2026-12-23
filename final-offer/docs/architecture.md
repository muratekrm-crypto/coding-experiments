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

Commands (run inside `final-offer/`): `npm run dev`, `npm run build`, `npm test`, `npm run check` (types, layer rules, unit tests), `npm run sim`, `npm run shots`, `npm run sheet`, `npm run audio`, `npm run audio:check`, `npm run audio:demo`.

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

Files, each with one topic: `types` (state, actions) · `events` · `defs` (tricks, customers, goods …, `Rule`) · `tune` (numbers) · `registry` · `chance` · `hooks` (who acts, in which order) · `hand` (what tricks and rules can do) · `price` · `runner` · `walk` · `piles` · `cards` · `play` · `beads` · `shake` · `last` · `sale` · `state` (new run, table) · `clone` · `legal` · `act` · `ahead` · `moves`. The surface for everybody else is `index.ts`; `content-howto.md` is the manual for people who write tricks and customers.

### 3.1 One function changes the world

```ts
register(content): void             // definitions; core never imports content. Later ones replace earlier ones
newRun(setup): RunState             // `queue` is the list of customers until the week chooses them
act(run, action, emit?): void       // mutates run; throws on an illegal action
legal(run): Action[]                // never empty until phase 'end'
clone(run): RunState                // about 1 µs; also the way to look ahead
preview(run, action): Preview       // see 3.6
moveInfo(run): MoveInfo[]           // the announced move, and the next ones if the customer shows them
doorstep(run)                       // null, or whether the next bead sends them off and who stops them
homePrice(run): number              // the price if they came home now
shakeOdds(run): ShakeOdds           // breakers with names and tiles, pay, price; during the talk: of the first shake
callOdds(run): CallOdds             // hits, half, full
stake(run, price)                   // { favours, biscuit }: what the landlord would leave or eat at this price
rentFor(run, cust)                  // before they come in
favourCost(haggle)                  // what `again` costs now
```

`describe(run, uid, money)` → `{ line, text, badges }` fills the words of a trick with the numbers of this moment; `describeTrick(id, { ribbon, day }, money)` does it where there is no table. `money` writes coins (the view brings it). Both come with task 02b and use `coinsFor` and `printed` of `price.ts`, as `add` does, so that what is printed is what happens. `wordsIn(text)` of `content/glossary.ts` finds the words that need explaining.

`RunState` is plain JSON. A run is reproduced exactly by `setup + actions[]`; the app stores both. Two things are shared between copies and therefore never changed in place, only replaced: the cards of `run.deck` and the entries of `history` and `sales`.

### 3.2 The haggle

The exact rules, with order and corner cases, are in `rules.md`. Every number that can be tuned lives in `src/core/tune.ts` or in the content files. `types.ts` says what every field means; the ideas behind it:

- **Price.** `coins` holds what was added, `mult` everything multiplied, `cap` the most it can be. Coin numbers are shown and applied as `n × inflation × mult`. `change()` in `price.ts` is the only place where an effect changes the price.
- **Cards.** `haggle.cards` holds every trick at this table, `uid` is its place there (`deck` its uid in the deck, −1 for copies and junk). `pile`, `hand`, `discard`, `gone`, `pocket` hold uids; the next trick is the *last* of `pile`. Copies and junk vanish with the haggle.
- **The runner** is a list of tiles `{ x, here, passed }`: a number, whether it is still there, whether they have passed it. `carried` is the tile whose number they would bring home now, 0 for none. Numbers move by moving these things. `sill` is the first tile on which nobody waits.
- **Two places.** `tile` is always the one who is being moved, `other` the second one of customers made of two, `who` which of them that is.
- **Actors.** Everybody who bends rules at this table, in the order of `rules.md` 9, each with a name (`by`) and a memory. Lasting tricks join at the end and may leave after a string.
- **Marks** wait for the next thing that fits: `skip`, `stay`, `quick`, `more`, `farther`, `twice`.
- **Phases:** `talk → (look → talk) → shake → last → done`; the run has `haggle`, `seat` (all stools are taken, who goes?) and `end`.

The receipt is not in the state: it is the list of price events, and a loaded run gets it back by playing its actions again.

**Limits.** At most 99 trick executions per action. Reaching the limit ends the haggle as a sale (`dizzy`). No other power cap exists. Numbers are doubles; 1e300 is "everything".

**Random numbers.** Mulberry32 streams kept in the state: `street` (who comes), `goods`, `offers`, `table` (everything in a haggle), `night`. Using a favour on one never changes another.

### 3.3 Actions

`{ a: 'play', uid, pick? }` and so on: `go` (next customer) · `play uid [pick]` · `swallow uid` · `wait` (no trick left) · `take uid` (while looking at the pile) · `use i` (the gift on stool i) · `hand` · `shake` · `sold` · `call half|full` · `letgo` · `again` (a favour deals it again) · `seat i` · `thank`. `pick` is an option, or tricks of the hand.

Task 11 adds those of the week: `door i` · `skip` · `tie uid` · `buy i [uid]` · `alley i [uid]` · `finale tea|goodbye`.

### 3.4 Events

The core narrates what it does; view, audio and spoken lines live from it (`GameEvent` in `events.ts`). Every event has `e` and, if something caused it, `by`: `trick:silly`, `cust:napper`, `soft:napper`, `gift:phone`, `goods:lamp`, `keeper:nazli`, `season:wax`, `ribbon:red`, or one of `glass`, `stay`, `skip`, `pull`, `extras`, `landlord`, `again`.

| Group | Events |
|---|---|
| start | `enter`, `runner` (numbers, 0 where there is none), `string` |
| tricks | `play`, `struck`, `held`, `happen` (the nth time of how many), `swallow`, `draw`, `shuffle`, `card` (goes from one place to another), `grow`, `look`, `take`, `draught` |
| price and feet | `price` (from, to, kind add/mul/set, x), `walk` (from, to, who, why), `blocked`, `carried`, `home` (tile, x, from, to), `carpet`, `pile` (glasses, empties, onlookers, extras), `mark`, `dice` |
| time | `bead`, `beads` (a string gets longer or shorter), `move`, `skipped` |
| people | `rule` (somebody's rule acts), `soft` |
| end | `reach` (hands meet), `shake`, `flip`, `hold`, `saved`, `break`, `leave`, `last`, `shout`, `turn` (they come back), `lost`, `dizzy`, `sold` |
| shop | `landlord`, `favours`, `biscuits`, `seat`, `stand`, `end` |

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

`setup, start, stringStart, beforeTrick, times, coin, steps, beads, afterTrick, swallow, glassStays, glass, pass, tile, leave, bring, home, price, fell, bead, silent, move, moved, stringEnd, drawn, gone, hands, pay, hold, broke, maySell, lastCall, back, sold, over, usable, use, rent`

A trick and a rule both speak through a **Hand** (`t`, `h`): the table to read, and operations to act. It holds no state; the memory of a rule is `h.mem` (this customer) and `h.keep` (the run). A rule that acts calls `h.acts()` first, so that its owner hops on the stool and the receipt names them.

### 3.6 Seeing ahead

Every question about the future is answered on a `clone`, so hooks may do whatever they like. `preview` listens to the events of the copy and stops at the first one that chance or a hidden trick decides (`dice`, `flip`, `look`): it can say *that* it is unsure from there on, never what will come. It tells two spots, `now` (the trick is over) and `then` (beads and the customer's move, too), each with the price if they came home from there; who stops them, whether they leave, come home for ×n, or shake hands. Rules therefore take chance only from `h.dice`, `h.chance` and `h.flip`.

## 4. The app

- `Game.dispatch(action)`: `act` → save → director plays the events → lines are chosen. Input is never blocked: a new action fast-forwards whatever is still playing (R17).
- **Save** (`fo.run`, `fo.run.bak`, `fo.profile`, `fo.settings` in `localStorage`, all inside `try`): versioned JSON with checksum, written after every action, previous good copy kept. If storage is missing the game says so once and offers the run as text. State also survives a republish of the artifact through its hot-reload hook if there is one.
- **Profile:** met customers and memories, unlocks, records, receipts, feats, settings of the last run.
- **Voice:** picks lines by event, mood and price level from `content/lines`, never repeating one in a run while an unused one is left.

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

## 6. Art

`src/art/hide.ts` paints a *part*: outline path, dyes, inner fills, ink lines, rows of holes, cut-outs. Parts are combined into **figures** (joints, moods), **slides** (card scenes), **goods**, **props** and **sets**. All coordinates are in stage pixels at scale 1; textures are drawn at device scale, lazily, and cached. `art.md` has the rules of style, `art-howto.md` explains with examples how to draw each kind, `npm run sheet` renders contact sheets of any group for review.

| File | What the view needs from it |
|---|---|
| `index.ts` | the tables: `figures`, `slides`, `goodsArt`, `sets`, `ribbons`, `shopSigns`, `signs` (tables only, no functions) |
| `rig.ts` | `createRig(def)`: moods, acts, springs, `shown` (part, piece, matrix); no canvas |
| `hide.ts` | `painted(art, scale, { dark }, pin)`: canvas, and where its pivot is |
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
{ version, state(), legal(), act(a), newRun(setup), load(json), save(), speed(n), idle(): Promise<void>,
  scene(name, params), events(since), errors(), rects() /* clickable things on screen, each with a point `at` that a click reaches */ }
```

URL: `?seed=…&speed=8&scene=…&mute`. `tools/play.mjs` plays with real mouse and keyboard through `rects()`, `tools/shots.mjs` takes stills and strips of consecutive frames.

## 9. Budgets

| | |
|---|---|
| `dist/index.html` | under 12 MB |
| first picture / first playable | 1.5 s / 4 s on a normal laptop |
| frame | under 8 ms of script on a normal laptop; no texture made during a haggle takes longer than 30 ms |
| bots | at least 1,000 expert-free haggles a second per core |

## 10. House style for code

Small files with one topic, named exports, no classes where a function will do, no comments that repeat the code, content files read like tables. No `any` outside `mem`. Every trick, customer, goods, ribbon, gift, encounter and season has at least one test that would fail if its text lied.
