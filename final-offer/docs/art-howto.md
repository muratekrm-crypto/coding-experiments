# Final Offer: how to draw

`art.md` says what the pictures must look like. This says how to make them. The reference pieces are `src/art/figures/{rifat,ref}.ts`, `src/art/slides/base.ts` and `src/art/goods/mon.ts`: open one next to your own file.

You touch only the stub of your group. It exports a list; every entry has an `id`; the registry finds it.

## 1. The loop

```sh
npm run sheet -- figures ref              # all figures of figures/ref.ts in six moods
npm run sheet -- figures looker           # one figure, larger
npm run sheet -- strip looker hop         # twelve frames of an act, a mood or a walk
npm run sheet -- slides base              # or: cards base, to see them on their cards
npm run sheet -- goods mon                # also: sets shop, props, hands, frames
npm run sheet -- ribbons                  # each on a card of the hand, and larger
npm run sheet -- shopsigns                # on their bracket, and 60 pixels wide
npm run sheet -- signs                    # the cut signs on three grounds, from 64 down to 18 pixels
```

Options: `--day tue`, `--black`, `--quarter`, `--flip`, `--mood shocked`, `--scale 2`, `--out dir`; `--help` lists them all. Pictures land in `shots/`. On the dev server, `/sheet.html?kind=figures&names=looker&day=tue` shows the same and reloads when you save.

Draw, look, name the three weakest things, redraw. Always look at `--black` (is it clear who this is?) and at `--quarter` (what is left on a phone?).

## 2. A sheet of hide

Everything is made of `Sheet`s (`types.ts`). One unit is one stage pixel, y points down, forward is **+x**, the pivot is at 0,0.

| Field | What it does |
|---|---|
| `d` | outline, any SVG path; a second path inside the first is a window |
| `dye` | a name from `palette.ts`, or your own `[top, bottom]` |
| `patches` | fields of another dye, cut off at the outline |
| `lines` | inner ink; `w` 1.4 to 2.4; thin at the ends unless `taper` says otherwise |
| `rows` | holes along a path: `gap`, `r` (or `[small, big, small]`), `shape` |
| `holes` | single holes: `round`, `drop`, `diamond`, `slit`, `star`, `moon` |
| `cuts` | windows through which you see what is behind |
| `melt` | `[x, y, r]`: here the sheet fades into the one below, ink and all |
| `ink`, `edge` | weight of the contour (4), darkness toward the edge (1); `edge: 0` is flat paint |
| `seed` | a number of your own, if one thing comes in several sizes and all must have the same skin |

Several sheets in a list are glued together, back to front. The kit adds the wobble of the knife, veins, mottling, glow and shadow. Do not draw those.

Outlines come from `path.ts`:

- `loop('0,-40 30,-20! 24,10 …')`: closed and smooth; `!` makes a corner. This is what you use for almost everything.
- `curve('…')`: the same, open. For lines and rows.
- `limb([[x, y, radius], …], 'round', 'flat')`: a bone with thickness. For fingers, necks, tails, handles.
- `oval(x, y, r)`, `poly('x,y …')`, `moved(path, { x, y, turn, size, flip })`.

`art.ts` has `glue(a, b)`, `placed(art, { x, y, turn, size, flip })` and `dyed(art, dye)`.

## 3. A thing

Goods stand on 0,0 and are 60 to 150 px tall. One silhouette, two or three dyes, one row of holes that gives it a face.

```ts goods
import { curve, limb, loop } from '../path.ts'
import type { GoodsArt, Sheet } from '../types.ts'

const coffeePot: Sheet[] = [
  { d: limb([[24, -58, 5], [60, -72, 4.4], [98, -90, 6]]), dye: 'walnut', rows: [{ d: 'M60,-72L92,-87', gap: 9, r: 1.6 }] },
  {
    d: loop('-26,-76! -44,-84! -30,-62 -22,-52 -36,-24 -34,0! 34,0! 36,-24 22,-52 26,-76!'),
    dye: 'copper',
    patches: [{ d: loop('-50,-20! 0,-14 50,-20! 50,-8! 0,-3 -50,-8!'), dye: 'turquoise' }],
    lines: [{ d: curve('-24,-70 0,-66 25,-70') }],
    rows: [
      { d: curve('-27,-32 0,-26 27,-32'), gap: 10, r: [3, 4.4, 3], shape: 'drop' },
      { d: curve('-28,-13 0,-8 28,-13'), gap: 8, r: 2, shape: 'diamond' },
    ],
  },
]

export const goodsArt: GoodsArt[] = [{ id: 'coffeepot', art: coffeePot }]
```

Things for slides and hands live in `props.ts` (`npm run sheet -- props`). Add one there only if two groups need it.

## 4. A set piece

The same as a thing, only bigger and quieter: fewer lines, larger holes, darker dyes toward the edge of the cloth, so that people stay the brightest thing on it. Leave out what the light would swallow. Everything is one `Art`; what has to move by itself (a lamp, a sign) is an entry of its own.

```ts sets
import { curve, loop } from '../path.ts'
import type { SetDef, Sheet } from '../types.ts'

/** Hangs from its upper edge. */
const awning: Sheet = {
  d: loop('-150,0! 150,0! 166,66! 140,84 112,66! 84,84 56,66! 28,84 0,66! -28,84 -56,66! -84,84 -112,66! -140,84 -166,66!'),
  dye: ['#7d1838', '#4c1030'],
  patches: [-112, 0, 112].map((x) => ({ d: loop(`${x * 0.9 - 24},-6! ${x * 0.9 + 24},-6! ${x + 28},90! ${x - 28},90!`), dye: 'saffron' })),
  rows: [{ d: curve('-140,12 140,12'), gap: 14, r: 3 }, { d: 'M-152,56L152,56', gap: 28, r: 6, shape: ['star', 'round'] }],
}

export const sets: SetDef[] = [{ id: 'awning', art: awning }]
```

## 5. A card slide

200 wide, 190 high, the middle is 0,0, the arch takes the upper corners. One idea, seen from close by, readable at 120 px. Hands are the actors: they should fill half the window.

```ts slides
import { curve, loop } from '../path.ts'
import type { Sheet, SlideDef } from '../types.ts'

const counter: Sheet = { d: loop('-120,0! 120,-6! 120,60! -120,60!'), dye: 'walnut', rows: [{ d: curve('-96,14 96,9'), gap: 16, r: 3.6, shape: 'diamond' }] }

export const slides: SlideDef[] = [
  {
    id: 'pushback',
    lamp: 'mon',
    far: [{ bust: 'napper', at: [62, 6], size: 0.8, flip: true, mood: 'offended' }],
    scene: [
      { art: counter, at: [0, 56] },
      { prop: 'coin', at: [24, 34], turn: 12, size: 0.9 },
      { hand: 'point', at: [-78, 14], turn: 14, sleeve: 'madder' },
    ],
  },
]
```

`scene` goes from back to front; `far` is paler. An item is one of:

| Item | Notes |
|---|---|
| `{ art }` | anything drawn on the spot |
| `{ prop, dye? }` | `npm run sheet -- props` |
| `{ hand, skin?, sleeve?, reach? }` | wrist at `at`, pointing +x; a sleeve of length `reach` comes with it, `'none'` leaves it off |
| `{ bust, mood?, pose?, hide? }` | a figure from the cast; its **neck** lands on `at`; `hide` leaves out parts by id |

All take `at`, `turn`, `size`, `flip`. `hold` and `grip` belong **after** the thing they hold, `cover` after the face. `handshake` is a prop, because it takes two.

## 6. A figure

A figure is a list of parts, in drawing order: far arm first, near arm last. Each part is drawn around its own pivot, and `at` says where that pivot sits on the part it is tied to (`on`, or the ground). Feet at 0,0, facing +x; the stage mirrors customers.

```ts figures
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, FigureDef, Sheet } from '../types.ts'

const skin: Dye = 'skin3'
const eye: Eye = { shape: loop('-14,2! -4,-11 12,-8 16,4! 4,10 -8,9'), at: [16, -44], lid: skin, pupil: 7 }

const head: Sheet = {
  d: loop('-34,-46 -26,-80 6,-90 32,-76 36,-56 62,-44 66,-30 48,-22 36,-20! 34,-10 14,4 -14,4 -30,-14'),
  dye: skin,
  span: [-90, 20],
  cuts: [eyeCut(eye)],
  patches: [{ d: oval(14, -20, 9), dye: 'rose', ink: 0 }],
  lines: [{ d: curve('-16,-38 -24,-46 -20,-30 -14,-28'), w: 2 }, { d: curve('54,-26 48,-30 45,-26'), w: 1.8 }],
}
const jawOf = (lip: string): Sheet => ({ d: loop(`-6,-10! ${lip} 34,16 16,24 -8,14`), dye: skin, span: [-90, 20], edge: 0.3, melt: [[-4, 6, 13]] })
const jaw = {
  flat: jawOf('18,-6 36,-8! 38,2'),
  smile: jawOf('16,2 38,-12! 40,0'),
  frown: jawOf('18,-12 36,-2! 38,6'),
  grin: [{ d: loop('4,-14! 38,-16! 36,4 12,2'), dye: 'steam', ink: 2, edge: 0.2 }, jawOf('16,8 38,-2! 40,8')] satisfies Sheet[],
  open: [{ d: loop('4,-26! 40,-26! 40,14 10,12'), dye: 'madder', ink: 2 }, jawOf('16,12 36,8! 40,16')] satisfies Sheet[],
}
const ring = (x: number, turn: number): Sheet => ({ d: `${oval(x, -14, 24, 11 + turn)}${oval(x, -14, 11, 4)}`, dye: 'saffron', holes: [{ x: x - 16, y: -14, r: 1.8 }, { x: x + 16, y: -13, r: 1.8 }] })
const tray: Sheet[] = [ring(-34, 0), ring(30, 1), ring(-4, 3), { d: loop('-74,-10! 74,-10! 62,4 -62,4'), dye: 'walnut', rows: [{ d: 'M-58,-3L58,-3', gap: 11, r: 2 }] }]
const shirt: Sheet[] = [{
  d: loop('-18,-104! 16,-106! 34,-70 40,-30 30,4! -34,4! -36,-40 -30,-80'),
  dye: 'leaf',
  patches: [{ d: loop('0,-60! 60,-70! 60,20! -6,20!'), dye: 'bone' }],
  rows: [{ d: curve('8,-48 14,-24 12,0'), gap: 11, r: 2.4, shape: 'diamond' }],
  lines: [{ d: curve('-26,-60 -14,-56 -8,-62') }],
}]
const upper: Sheet = { d: limb([[0, -4, 14], [0, 22, 13], [0, 42, 11]], 'round', 'flat'), dye: 'leaf' }
const fore: Sheet = { d: limb([[0, -2, 10], [2, 18, 9], [0, 36, 7]]), dye: skin }
const leg: Sheet[] = [
  { d: limb([[0, -6, 15], [0, 30, 13], [0, 66, 10]], 'round', 'flat'), dye: 'indigo' },
  { d: loop('-10,64! 12,64! 34,76 34,84! -12,84!'), dye: 'madder', ink: 3.4 },
]

const bakersBoy: FigureDef = {
  id: 'bakersboy',
  name: 'The Baker’s Boy',
  tall: 300,
  parts: [
    ...armParts({ side: 'B', at: [16, -90], upper, fore, elbow: 38, wrist: 34, skin, hand: 0.46 }),
    { id: 'legB', at: [10, -82], turn: -9, art: leg },
    { id: 'legA', at: [-8, -82], turn: 5, art: leg },
    { id: 'body', at: [0, -80], art: shirt },
    { id: 'jaw', on: 'head', at: [0, -6], art: jaw },
    ...eyeParts(eye),
    { id: 'head', on: 'body', at: [2, -102], art: head },
    { id: 'brow', on: 'head', at: [16, -62], art: { d: loop('-14,2! 0,-7 18,-1! 2,0'), dye: 'ink', ink: 2 } },
    { id: 'tray', role: 'hat', on: 'head', at: [0, -88], art: tray, loose: 0.6 },
    ...armParts({ side: 'A', at: [-10, -88], upper, fore, elbow: 38, wrist: 34, skin, hand: 0.46 }),
  ],
  moods: {
    curious: { turn: { armB: -94, foreB: -82 }, show: { handB: 'spread' } },
    shocked: { turn: { tray: -14 } },
  },
}

export const figures: FigureDef[] = [bakersBoy]
```

**Names do the work.** The usual moods and acts (`moods.ts`) address parts by role, which is the id without a number at the end: `body`, `head`, `jaw`, `brow`, `armA` `foreA` `handA` (near), `armB` … (far), `legA`, `hat`, `prop`. Use these names and a figure can do everything at once. Then write what is special in `moods` and `acts`; whatever you leave out stays usual. Give your own names a `role` if they should follow a usual one. **Every character has one act called `own`:** what they do when their habit strikes. The stage calls it by that name.

**No postcard props.** The bazaar is a place where people work today. No fezzes, turbans, camels, belly dancers, hookahs or flying carpets as shorthand for "the East". **Whoever wants money** (landlord, dealer, collector) never gets a big, hooked or drooping nose, nor claws for hands: together that recalls an old hateful caricature. What they do and carry makes them funny; the landlord has a radish for a nose, a belly, a brow and a matchstick.

- **Angles** are degrees clockwise, **added** to the part's `turn` at rest. Arms hang straight down; a negative turn lifts them forward.
- **Mouths** are pieces of the jaw: `flat`, `smile`, `frown`, `grin`, `open`. A figure without them needs its own `show`.
- **Eyes** are works behind an opening: `...eyeParts(eye)` before the head, `eyeCut(eye)` in the head's `cuts`. Lids, pupil and blinking then come free.
- **Hands**: `armParts` brings all of `npm run sheet -- hands`; a mood picks one with `show: { handA: 'point' }`.
- **Overlaps**: draw each sheet a joint's width beyond its pivot, on both sides, or it opens when it swings. `pin: true` shows the joint; a test checks that the pin goes through both sheets.
- **Swing**: `loose` from 0 (stiff) to 1 (dangling) has a default for each role; `hang: true` keeps a bag or an earring upright whatever holds it.
- **Something in the hand** is a part `on: 'handA'`; with several named pieces, `rig.swap('bag', 'open')` or a mood changes it. `''` shows nothing.
- **Second figures and animals**: give them ground of their own, `{ id: 'stand2', at: [90, 0], late: 0.3 }`, and ids with a number (`body2`, `head2`, `armA2`; `eyeParts` and `armParts` take `mark: '2'`). They follow the same moods 0.3 seconds later. A parrot on a hat is simply a part with `late`. Two heads on one coat are `head` and `head2`, both on `body`.
- **No light**: `unlit: true` paints solid black. The view asks for the lit version with `painted(art, scale)` when the time comes, so draw it in full colour. A sheet with `lit: true` keeps its light in dark hands (a glass of tea).
- **Light that comes in slowly**: `dawn` on the first sheet of a piece is a list of waves, `{ d, from, at, until, holes }`. Each fills the field `d` from the point `from`, between two moments of a light that goes from 0 to 1; with `holes: true` only the holes begin to shine. Pieces without waves light up in the middle of it all.
- **Another temper**: `calm: 1.7` on a figure makes everything that many times slower, with hardly any swing, but what dangles stays as it is. `glides: true` moves it without hops and footfalls.
- **An arm that can be too long**: `long: [120, 22]` on a part says how long it is drawn and how long it is at rest. `rig.stretch('long', 720)` pulls all parts of that role out to 720 together, and the hand at the end goes along.
- **Acts** are pushes (degrees per second), hops (pixels) and poses with a time. Do not animate frame by frame: push something and let the springs talk.

## 7. How it reaches the screen

```ts
const rig = createRig(figures.looker)       // art/rig.ts, no canvas, no Pixi
rig.setMood('tempted'); rig.look([1, 0.4]); rig.kick('lean')
rig.step(dt)                                // any dt; whole ticks inside
for (const { part, piece, m } of rig.shown) {
  if (piece === undefined) continue         // nothing to show
  const p = painted(piecesOf(part)[piece]!, scale, {}, part.pin) // art/hide.ts, painted once and kept
  // sprite: texture p.canvas, matrix m, drawn at p.x, p.y, p.w, p.h
}
```

`rig.shown` is always the same array in drawing order. `rig.find('handA')` gives a matrix to tie things to, `rig.landings` counts footfalls for the sound, `rig.travel(x, seconds)` hops along. Hide goes onto the cloth with **multiply**.

`drawCard(ctx, { type: 'PRICE', rarity: 'U', slide }, scale)`, `{ junk: true, slide }` and `{ back: true }` paint cards of 240 × 336 units without words; `cardLayout` says where name, effect and ribbon go. A figure takes about 70 ms to paint in all, no piece more than about 5; a card 25 to 80 ms, so paint cards before they are needed.

**The Buyer** (`figures/buyer.ts`). What takes a moment is an act: `purse`, `button`, `sit`, `call`, `own`. What lasts is a stance, held until `rig.strike(null)`, because idling would end an act. Lengths are the figure's own; on the stage they are `puppet.size` times that, so five tiles are 720 / 0.86 = 840:

```ts
puppet.rig.strike(stances.offer); puppet.rig.stretch('long', 60)  // then, every frame, a little more
puppet.rig.strike(null); puppet.rig.stretch('long', null)
puppet.kick('sit')                                                // 4 s; the stool stands 52 behind the feet and is 66 high
puppet.rig.strike(stances.seated)                                 // before the act is over; not puppet.sit()
```

After that `dawn` tells the last minute: at `[seconds, stance]` strike the stance, and in between take the light from `[seconds, light]`. While the light is between 0 and 1, every part is drawn with `dawning(art, scale, light, part.pin)` instead of `painted`; send its canvas to the texture when `version` has changed. All pieces together take about 5 ms a frame. Shorten the pauses if you must, but not the one with the single star.

## 8. Mistakes already made

- **Tube arms.** One `limb` with one width is a sausage. Give the bone a bend and three widths; let the cuff be wider than the wrist.
- **Everything symmetrical.** Two feet side by side, two arms in the same pose: dead. Turn one hand, lift one foot, put the pin of the bun at an angle.
- **Two hands on the same spot** make a knot nobody can read, above all in front of a face. Look at the pose in black.
- **Holes over another part looked dull.** Holes are painted with light, not cut. Only `cuts` go through.
- **Eyelids that stuck out of the forehead**, pupils that turned purple: that is why eyes have works of their own and `edge: 0`. Use `eyeParts`.
- **A dark smudge where jaw meets cheek.** The jaw needs `melt` at the hinge, `edge: 0.3`, and the same `span` as the head, so that the dye matches.
- **A cap that covered the brow.** The brow is half the acting. Leave it a finger's width of forehead.
- **Poses that forgot the rest angle.** `turn` is added, not set: a nightcap already bent by 70° needs little more.
- **Every figure with the same flower of holes.** Pick the holes for the person: moons for a sleeper, buttons for a big belly, one lonely hole for a miser.
- **Slides with small actors.** If the hand is not larger than you dared, make it larger.
- **Brown tea in a brown pot on a brown table.** Neighbours need different dyes; turquoise next to copper, bone next to madder.
