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

### 3.1 One function changes the world

```ts
act(run: RunState, action: Action, emit?: (e: Event) => void): void   // mutates run; throws on an illegal action
legal(run: RunState): Action[]                                       // never empty until phase 'end'
clone(run: RunState): RunState                                       // fast, hand-written
newRun(setup: RunSetup): RunState
preview(run, action): Preview       // where they would stand, what the price would be, who stops them, "leaves"
odds(run): Odds                     // handshake: breakers, pay; last call: hits for full and half
describe(run, card): CardText       // live numbers and words for a card face
moveInfo(run): MoveInfo[]           // the announced move for this string and, if the customer shows more, the next ones
```

`RunState` is plain JSON. A run is reproduced exactly by `setup + actions[]`; the app stores both.

### 3.2 The haggle

The exact rules, with order and corner cases, are in `rules.md`. Every number that can be tuned lives in `src/core/tune.ts` or in the content files.

```ts
interface Haggle {
  cust: string; goods: string; worth: number;
  coins: number; mult: number;            // price = max(1, round(coins * mult))
  tiles: number[];                        // multiplier of each tile, tile 0 = counter
  tile: number; carried: number;          // where they stand; tile of the best number passed since last home
  reach: number;                          // take their hand on tile <= reach
  other?: { tile: number };               // second place of customers made of two
  strings: number[]; string: number; bead: number;
  phase: 'talk' | 'choose' | 'shake' | 'last' | 'done';
  pile: number[]; hand: number[]; discard: number[]; gone: number[];   // card uids
  cards: Record<number, Card>;
  glasses: number; empties: number; onlookers: number; extras: number;
  marks: Record<string, number>;          // statuses: skipMove, stay, repeatPrice, quickNext …
  play: { id: string; mem?: any }[];      // tricks that stay "for the rest of the haggle"
  count: {...};                           // played, silent, homes, falls, shakes, perString …
  mem: Record<string, any>;               // memory of customer, goods, gifts
  soft: { now: number; goal: number; done: boolean };
  receipt: ReceiptLine[];
}
```

**Price and words.** `coins` holds what was added, `mult` everything multiplied. Coin numbers on cards are shown and applied as `n × inflation × mult`, so what is printed is what is added. Rules may bend a number through `coin(n, play)`; `describe` uses the same function as `add`.

**Order.** Whenever several rules react, the order is: the customer, the goods, the shopkeeper, the stools from left to right, the season, tricks in play from oldest to newest.

**Limits.** At most 99 trick executions per action. Reaching the limit ends the haggle as a sale (`dizzy`). No other power cap exists. Numbers are doubles; anything above 1e300 is "everything".

**Random numbers.** Mulberry32 streams kept in the state: `street` (who comes), `goods`, `offers`, `table` (shuffles in a haggle), `night`. Using a favour on one never changes another.

### 3.3 Actions

`go` · `door i` · `play uid [opt]` · `swallow uid` · `hand` · `shake` · `sold` · `call full|half` · `letgo` · `again` (a favour deals it again) · `use seat` (gifts with a button) · `take i` · `skip` · `tie uid` · `buy i [uid]` · `seat i` · `alley i [uid]` · `finale tea|goodbye`

### 3.4 Events

The core narrates what it does; view, audio and spoken lines live from it. Every event has `e` and, if something caused it, `by` (`trick:silly`, `cust:napper`, `gift:phone`, `goods:lamp`, `keeper:nazli`, `season:wax`, `ribbon:red`).

| Group | Events |
|---|---|
| run | `day`, `inflation`, `rent`, `landlord`, `letter`, `favours`, `deck` (learned, forgotten, ribbon), `seat`, `stand`, `end` |
| start | `enter`, `draw`, `shuffle` |
| talk | `play`, `repeat`, `swallow`, `price` (from, to, kind add/mul/set, x), `walk` (from, to), `blocked`, `carried`, `home` (tile, x, from, to), `bead`, `move`, `moveSkipped`, `status` (glasses, onlookers, extras, marks), `card` (copied, thrown, gone, grown, junk), `rule` (somebody's rule acts), `soft` |
| end | `reach` (hands meet), `flip`, `hold` (x), `break`, `leave`, `shout`, `turn` (they come back), `lost`, `sold` (price, times worth, rungs), `dizzy` |

Events are facts in order; they carry before and after values, so a listener never has to read the state.

### 3.5 Definitions

```ts
trick({ id:'silly', name:'Silly Price', set:'base', type:'PRICE', rarity:'C',
        n:{ add:60, back:2 }, text:'{+add}. {back} back.',
        play(t){ t.add('add'); t.back('back') } })

customer({ id:'phone', name:'The Man on the Phone', day:0, strings:[3,3,3,3],
           habit:'…', moves:[{ say:'“Come home!”', icon:'back3', do(h){ h.back(3) } }, …],
           soft:{ text:'Get him to the doorstep once.', goal:1, on:{ tile(h,t){ if(t===h.last) h.softStep() } } },
           gift:{ text:'…', rule:{ tile(h,t){ … } } } })
```

Everything that bends the rules is a **Rule**: an object with optional hooks. Customers' habits, goods, gifts, shopkeepers, seasons, ribbons and lasting tricks all use the same type:

`start, stringStart, bead, beforeTrick, afterTrick, coin, times, steps, tile, home, homeTile, leave, move, moveSkipped, swallow, reach, handSize, take, pay, hold, broke, last, price, sold, dayStart, evening, rent, offers`

A rule that acts calls `h.acts(this)` first, so that its owner hops on the stool and the receipt names them.

## 4. The app

- `Game.dispatch(action)`: `act` → save → director plays the events → lines are chosen. Input is never blocked: a new action fast-forwards whatever is still playing (R17).
- **Save** (`fo.run`, `fo.run.bak`, `fo.profile`, `fo.settings` in `localStorage`, all inside `try`): versioned JSON with checksum, written after every action, previous good copy kept. If storage is missing the game says so once and offers the run as text. State also survives a republish of the artifact through its hot-reload hook if there is one.
- **Profile:** met customers and memories, unlocks, records, receipts, feats, settings of the last run.
- **Voice:** picks lines by event, mood and price level from `content/lines`, never repeating one in a run while an unused one is left.

## 5. The view

- Logical stage of 1280 × 720, scaled to the window; the frame's pattern fills what is left. Text is rendered at device resolution.
- Layers from back to front: `wall · cloth (light shader) · far shadows · set pieces · puppets · carpet · props · front light · frame · receipt, tag, bubble · hand · audience · overlay`.
- **Director:** turns events into a timeline of beats. Each beat has a natural length, a minimum length and a sound cue. A run of beats longer than 2.5 seconds is accelerated. Speeds 1×, 2×, 4×, skip. `director.idle` is a promise used by tests.
- **Motion:** `spring()` for anything that hangs, stands or is held; `to()` for travel; `script()` for stories. `hurry()` jumps to the end without skipping a step. Puppets are trees of joints; an *action* (hop, lean, gasp, shrug, sip, shout, shake …) kicks springs, moods set rest poses.
- **Focus pull:** `presence` from 0 (large, blurred, grey) to 1 (sharp, coloured) for every hide object.
- **Engine:** `src/view/engine/index.ts` is the surface for everybody else, `view-howto.md` the manual. `createEngine()` gives `{ stage, clock, input, scenes, feel, settings, errors, idle() }`. A scene is `(context) => ({ enter(params), leave?(), command?(cmd), update?(dt) })`; what it takes from its context ends with it.
- **Clock:** the only source of time and of cosmetic random numbers. Live, or by hand: `clock.manual(seed)`, `clock.step(ms)` is one frame and one picture. Controls run in real time, scenes in game time (speed, hit stop).
- **Input:** pointer and keyboard go through one map of commands; everything reachable by keyboard shows its key when hovered or when Tab is pressed.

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
| `slide.ts`, `frame.ts` | `drawSlide`, `drawCard`, `cardSize`, `cardLayout` (where name, effect and ribbon go) |
| `sign.ts` | `drawSign(def, size, { fill, outline, scale })`: a cut sign in one colour. Scenes write `[back]` in a `Label` or call `sign()` of the engine; `view-howto.md` lists all of them |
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
```

Music changes on bar lines unless `now` is set. Everything works without sound (no context, no permission) and never throws. Two cues steer the music themselves: `meet` and `shake` start and speed up the piece `handshake`; `break`, `lastcall` and `sold` stop it dead. After any of these three the director calls `music.set` again when the next customer enters. A `home` from tile 3 or farther brings the tune back on the landing.

| Event | Cue |
|---|---|
| `play` · `draw` · `shuffle` · `swallow` · `bead` | `play {edge}` · `draw {n}` · `shuffle` · `swallow` · `bead {last, silent}` |
| `price` · `walk` · `blocked` · `home` | `price {from, to, seconds}` · `step {from, to, seconds}`, then `doorstep` on the last tile · `blocked` · `home {tile, x, seconds}` |
| `status` (glasses) · `soft` · `favours` | `tea` when poured, `sip` when emptied · `soft {done}` · `favour {n}` |
| `reach` · `hold` · `break` · `shout`, `flip` | `meet` · `shake {n, risk}` · `break` · `lastcall`, `flip {good}` |
| `sold` · `leave`, `lost` | `sold {x}` (times worth) · `gone` |
| interface | `hover`, `pick`, `button`, `paper`, `tear`, `stamp`, `coins {amount}`, `curtain {open}`, `crowd {size}` |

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
