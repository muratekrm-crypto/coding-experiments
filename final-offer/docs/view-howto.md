# How to build a scene

The view engine lives in `src/view/engine`. Import from `index.ts` only. It gives you a stage of 1280 × 720 pixels, time, motion, text, input, controls and scenes; you never touch `performance.now()`, `Math.random()`, Pixi's ticker or DOM events.

See it: `npx vite`, then `/tools/engine-demo.html` (every part) and in its console `demo.scenes.go('example')`.

## A worked example

This is `tests/view/demo/example.ts`, a scene with a button, a thing of its own, a note, a number and a story that can be hurried. A test keeps this copy equal to the file.

```ts
import { Container, FillGradient, Graphics, Rectangle } from 'pixi.js'
import { colours, Counter, Label, type SceneMaker } from '../../../src/view/engine/index.ts'

export const teaScene: SceneMaker = ({ root, ui, input, motion, feel, go, onGone }) => {
  const sips = new Counter({ look: 'title' })
  const glass = new Container()
  const tea = new Graphics()
  let full = true

  /** One story, told in order. A second press hurries it to its end instead of waiting. */
  const drink = () => motion.script(async (m) => {
    full = false
    await m.parallel(m.to(glass, { rotation: -0.5, y: 330 }, 260), m.to(tea.scale, { y: 0 }, 420, 'in'))
    feel.shake(0.4)
    sips.roll(m, sips.value + 3)
    await m.to(glass, { rotation: 0, y: 360 }, 300, 'bump')
  })

  function pour(): void {
    motion.hurry()
    full = true
    motion.to(tea.scale, { y: 1 }, 500, 'inOut')
  }

  return {
    enter() {
      const light = new FillGradient({ type: 'linear', end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: '#ffc65c' }, { offset: 1, color: '#a23b6b' }] })
      onGone(() => light.destroy())
      root.addChild(new Graphics().rect(0, 0, 1280, 720).fill(light))

      tea.poly([-26, 0, 26, 0, 25, -40, 37, -90, -37, -90, -25, -40]).fill('#b5401a')
      tea.y = 50
      const shape = new Graphics().poly([-46, -60, 46, -60, 28, 10, 34, 56, -34, 56, -28, 10]).fill({ color: colours.bone, alpha: 0.35 }).stroke({ width: 4, color: colours.ink, join: 'round' })
      glass.addChild(tea, shape)

      // The place to touch stands still; the glass inside it moves.
      const place = root.addChild(new Container({ children: [glass] }))
      glass.position.set(640, 360)
      input.add(place, { name: 'glass', area: new Rectangle(590, 290, 100, 130), press: pour, note: () => ({ title: 'Tea', text: full ? 'Too hot to drink. It always is.' : 'Empty. That is not allowed here.' }) })

      root.addChild(new Label('Sips today', 'name', { anchor: [0.5, 0.5] })).position.set(640, 130)
      root.addChild(sips).position.set(640, 180)
      ui.tag({ name: 'drink', command: 'continue', label: 'Drink', dye: 'madder', x: 540, y: 480 })
      ui.tag({ name: 'leave', command: 'back', label: 'Back to work', dye: 'indigo', x: 740, y: 480, press: () => void go('parts') })
    },
    command(command) {
      if (command !== 'continue') return false
      motion.hurry()
      if (full) drink()
      return true
    },
  }
}
```

And the start of a game, or of a test page:

```ts
const engine = await createEngine()            // fonts, stage, clock, input
engine.scenes.home = 'title'                   // where the player lands if a scene breaks
engine.scenes.add('tea', teaScene)
await engine.scenes.go('tea', { sugar: 2 })    // enter(params) gets the object
```

A scene that needs the game takes it from outside: `const haggleScene = (game: Game): SceneMaker => (context) => ({ … })`.

## What a scene gets, and what it owes

| | |
|---|---|
| `root` | your container. Destroyed with all children when the scene has gone |
| `motion` | everything that moves, in game time |
| `ui` | leather tags, sliders, lanterns |
| `input` | makes anything else touchable |
| `feel` | `shake`, `flash`, `hitStop`, for blows the whole theatre feels |
| `go`, `open`, `close` | next scene; a scene on top (Esc closes it); away with it |
| `onGone` | **textures and gradients you create belong here.** `root` does not destroy them. It runs after the transition, when nothing draws them any more |
| `random`, `settings`, `stage` | cosmetic random numbers; `calm`, `noFlash` and `largeText` (labels grow by themselves, so leave them room); size and sharpness of the screen |

Listeners, tags, motions and springs need no cleaning up. `leave()` is for things the context does not know, such as music.

## Motion

- `motion.to(thing, { x, y }, ms, easing?)` moves numbers. Scale is `motion.to(thing.scale, { x, y }, …)`. A newer `to` on the same number takes over. Easings: `out` (default), `in`, `inOut`, `linear`, `bump`.
- `motion.tween(ms, (t) => …)` for anything that is not a number of an object; `motion.wait(ms)`.
- `motion.spring({ stiffness, damping, apply })` for what hangs, stands or is held. Set `target`, or `kick(speed)`. Below `2 × √stiffness` of damping it swings.
- `motion.each((dt) => …)` for what never ends; or the scene's `update(dt)`.
- `motion.sequence(() => …, () => …)` takes **functions**, `motion.parallel(…)` functions or motions. A sequence carries left-over time on, so it lasts equally long at any frame rate.
- `motion.script(async (m) => { await m.to(…) })` for stories with conditions. Use `m` inside, not `motion`: only then the story can be hurried and stopped as a whole.
- **`hurry()`** on a motion or on the whole set jumps to the end; every step still happens, in order. **`cancel()`** on a motion stops it where it is, and whoever waited goes on. When a scene leaves, code that waits never goes on.
- `rate` speeds one set up; `clock.speed` everything. Controls and shakes run in real time and do not care.

Never make the player wait: `command` is called at once, whatever moves. Hurry what is running, then start the new thing.

## Touching things

`input.add(view, { name, area, … })`. The `area` is a Pixi shape in the coordinates of `view`.

- **`name` is unique on screen,** `card:17`, `door:2`, `shake`. All automated play finds things by it.
- **Keep `view` still and move a child inside it.** A card that lifts away from the mouse with its own area flickers.
- With a `command`, its key works and the hint shows it. Without `press`, a click and the key both arrive at the scene's `command`, so there is one place that handles them.
- `look({ lit, down, enabled })` is hover and keyboard focus in one. There is no difference, on purpose.
- `note: () => ({ title, text, picture })` is the paper note: after a short rest, at once with a right click, a long touch or I.
- `inspect()` takes the place of the note for things with a close up of their own: right click, long touch or I.
- `command` and `order` may be getters: a card that moves up gets the key of its new place.
- `pointerOnly` is for a ground that is only there to be pushed or clicked; Tab and the arrows pass over it.
- `drag({ phase, x, y, dx, dy, own })` starts after 7 pixels; `cancel` must put things back. `enabled = false` greys out and `refuse` answers a press.

The wheel goes to `scroll(pixels)` of the topmost scene that has one. Only what can be seen can be chosen with the arrows, so a scene that scrolls lets the next row peek out and follows `input.byKey` (see `haggle/pile.ts`).

Enter presses what the keyboard has lit; otherwise it means *sold*, then *continue*. Space is *shake*, then *continue*. `command()` returns true if it was of use; if not, the next meaning gets its turn.

What lies in front hides what is behind, in drawing order (`zIndex` counts, Pixi's render layers do not). A picture without `input.add` hides nothing. To cover the scene, `open` another one.

## Words

`new Label('+60  [back] 2', 'name', { width, align, anchor, fill, outline, edge, size })`. Looks: `price`, `title`, `name` in Rakkas; `body`, `strong`, `small` in Alegreya Sans, light for dark ground. On paper pass `fill: colours.ink`. Change `label.text` at will. `[name]` is a cut sign, in the colour of the words around it. Text is always drawn at the sharpness of the screen, but not of an enlarged parent: use `size`, not `scale`.

`new Counter({ look, value, format })` is a number; `counter.roll(motion, 1376)` rolls it.

### The cut signs

One sign for one thing, everywhere: on cards, in bubbles, on tags and seats. A number stands after its sign: `[back] 2`, `[glass] 1`. The door is on the right and the counter on the left, so `back` always points right; never mirror a sign.

| Signs | Mean |
|---|---|
| `back` `closer` `home` `door` `stay` | steps toward the door · toward you · all the way to the counter · the doorstep, and leaving through it · cannot leave |
| `tile` `number` `skip` | a piece of the runner · the number they carry · they skip their next move |
| `bead` `silent` `quick` `once` `grows` | a bead · a silent bead · takes no bead · gone after one use · gets stronger while you hold it |
| `coin` `multiplied` `falls` `sold` | the price · multiplied · it falls · sold |
| `sack` `cart` `ship` `palace` `bazaar` `moon` | a million coins, and each a thousand times the one before. `money()` in `view/money.ts` writes them |
| `rent` `favour` `biscuit` `biscuit-half` | the landlord’s hand · a blue bead · a biscuit · half of one; what something costs is written −[biscuit] or −[biscuit-half] |
| `glass` `glass-empty` `onlooker` `doubt` `extra` `copy` | what piles up around a haggle |
| `again` · `price` `charm` `scheme` | one more time · a trick of this kind, each with the edge its cards have |
| `shake` `break` `flipped` | a handshake · the grip breaks · what happens when a trick is flipped |
| `heart-empty` `heart-half` `heart` `stool` | the soft spot: not yet, on the way, touched · a regular’s seat |
| `eye` `draw` `swallow` `pile` `ribbon` | look at · draw · swallow · the pile · a ribbon on a trick |
| `day` `seed` `lock` `question` `tick` `cross` | a day · the seed of a run · locked · help · yes · no |
| `sound` `music` `voice` `speed` `fullscreen` `menu` `return` | settings and ways out; `return` is the arrow back to where you came from |

A name nobody has drawn shows as `question`. Outside of words: `sign(id, size, fill, outline)`; painted in its own dye like any other thing: `painted(signs.back.art, scale)`. See them all with `npm run sheet -- signs`, and in use with `demo.scenes.go('signs')` on the engine demo page.

## Tools and tests

```ts
engine.clock.manual(seed)        // or createEngine({ manual: true }): time stands still, now = 0, random numbers start again
await engine.scenes.go('tea')
await engine.clock.step(16)      // exactly one frame and one picture; always await it
await engine.idle()              // until no motion with an end is left (steps a manual clock by itself)
engine.input.rects()             // [{ name, x, y, width, height, at: { x, y }, enabled, lit, command }]
engine.errors.list()             // must be empty
```

- `rects()` is in CSS pixels of the page. **Click at `at`,** not in the middle: it is a tested point where nothing lies in front. Things that are hidden, covered or off the screen are not in the list.
- For pictures that repeat to the last byte: `manual()` first, then `go`, then the same steps. Code that waits for a motion has gone on before the picture is drawn. What waits for the browser (decoding, workers, `setTimeout`) is not under the clock: do it before the scene enters.
- `node tools/engine-check.mjs <folder> [stills strip mouse keyboard scenes card live]` drives the demo page with real input and leaves its pictures in the folder.

## For the theatre and the art kit

- `stage.setFrame((visible, stage) => Container)` paints what surrounds the stage in windows of another shape.
- `scenes.transition = ({ from, to, motion, settings }) => Motion` is the change of scene; the focus pull goes here. The new scene takes commands from its first frame.
- `stage.view.sharpness` is device pixels for one stage pixel; `stage.onResize` tells when it changes. After `stage.onRestore` textures drawn on the graphics card have to be drawn again; those made from a 2D canvas come back alone.
- `skin.ts` has one plain function per look, cut with the art kit: tag, bead, lantern, `paper(width, height, hangAt, seed)`, `plate({ width, height, cord, seed })` for names, `receipt(width, height, seed)`. The last three are for scenes too: they return a picture without words, painted again by itself when the screen gets sharper. Destroy it like any other child. For everything else cut with the art kit there is `hide(art, lit?)`: the piece as it looks in front of the lamp, 0, 0 where the art has it, its texture shared by all who show the same `art` object.
- `clock.onPause` tells the audio when the tab is hidden.
