# Papers

`src/paper/` turns a description of a document into plates for the renderer, into regions that can be pointed at, and into plain text. A description holds no words. It names string keys and says how they are set.

```ts
import { check, loadFonts, paper, transcribe, type Doc } from '../src/paper/index.ts';

const NOTE: Doc = {
  id: 'note', w: 560, h: 340, stock: 'letter', reflow: true,
  wear: [{ fold: 'half' }, { stain: [430, 250, 50], kind: 'tea' }],
  body: [
    { key: 'note.date', x: 510, y: 60, size: 26, align: 'right', hand: 'nora' },
    { flow: [{ key: 'note.p1' }, { key: 'note.p2' }], x: 50, y: 90, w: 460, h: 200, hand: 'nora', size: 29, indent: 30 },
  ],
};

await loadFonts({ from: '/assets/fonts/' });       // once in the page AND once in the worker that draws
const p = paper(NOTE, t, { text: 1 });              // sets the words, about 1 to 10 ms
p.front.plate;                                      // { w, h, draw } for the renderer
p.front.regions; p.front.pick(x, y);                // what can be pointed at
p.issues;                                           // text that does not fit, signs a font lacks
transcribe(NOTE, t, { side: 'front' });             // for the T key
```

See all samples: `node tools/demo.mjs paper --do demo/paper.steps.mjs`. The pictures land in `shots/paper/`. `ONLY=claim,news` draws a few, `SCALE=2` draws them larger, `SCRIPT=1` prints the transcripts. `demo/paper.ts` is the best place to copy from.

## Main calls

| Call | What it does |
|---|---|
| `paper(doc, say, { text, maxW })` | Sets the document. `text` is the text size, 1 to 2. Returns `front`, `back`, `sides` (all of them, also the pages of a book) and `issues`. |
| `check(doc, say)` | All issues at 100, 150 and 200 %. Every document needs a test that this is empty. |
| `transcribe(doc, say, { side, low })` | Plain text in reading order. Marks stand in brackets and are never judged. `low: true` means the lamp has been low, and pressed writing is given as text. |
| `loadFonts({ from, ids, scope })` | `from` is a folder or a function that gives an address or bytes for a file name. Works in a page and in a worker. |
| `faceFont(face, px)` | A face by job, for `Kit.text` or a style sheet. |

`draw` may only run where the fonts are loaded. A `Side` has a function in it and cannot be sent to a worker: send the id of the document and the text size, and call `paper` on both sides. The result is the same each time.

## Measures

- All lengths are plate px at 100 % text size. x goes right, y goes down, angles are degrees clockwise.
- **`y` is the base line** of a run and a field. **`y` is the upper edge** of a flow and a table. A stamp is placed by its middle.
- `size` is the font size for print. For handwriting it is the size at which it *reads like* print of that size: hands are evened out. Keep hands at 26 or more.
- With `align: 'center'` or `'right'`, x is the middle or the right end. If `w` is given too, x is always the left side of the box.

## Blocks

| Block | Main options |
|---|---|
| **Run** `{ key, x, y, size }` | One text. `w` breaks lines, `h` limits the room, `rot`, `raw` for things that are not language. |
| **Flow** `{ flow: [...], x, y, w }` | Paragraphs. `cols`, `gap`, `rules` between columns, `even` columns, `h`. Between paragraphs: `{ line: 'thin' }` (`thick`, `double`, `short`, `dots`) and `{ space: 12 }`. A paragraph can have `before`, `after`, `drop` (large first letter), `keep` (with the next). |
| **Field** `{ field, value, x, y, w, hand }` | Printed heading, dotted line, writing on it. `lines` and `lead` for more lines, `start` for where the writing begins, `dots: 'line'` or `'none'`. Without `field` it is a further answer on its own line. |
| **Table** `{ table: [cols], rows, x, y, rowH }` | Printed rules. A cell is a key, `null`, or a setting of its own (another hand in the same ledger). Regions are `row.col`. |
| **Stamp** `{ stamp: 'round', key, x, y }` | `bar`, `box`, `round`, `oval`, `date`, `plain`. Lines are divided by `\|` in the string; round and oval take top, middle, bottom. `wear` 0 to 1, `rot`, `ink` from `STAMP_INKS`. |
| **Rule** `{ rule: [x0, y0, x1, y1] }` | `width`, `dotted`, `double`, `oxford` (thick and thin). |
| **Box** `{ box: [x, y, w, h] }` | The same, and `round`, `fill`. |
| **Draw** `{ draw: k => ..., at, alt }` | Anything else, with the kit. `at` makes it a region, `alt` is the key that names it in the transcript. |

Every setting takes `face` or `hand`, `size`, `align`, `lead`, `track`, `ink`, `strength`, `press`, `indent`, `hang`, `tabs`, `caps`, `struck`, `underline`, `hyphen`. Paragraphs inherit from their flow, cells from their column and table.

The document itself takes `stock`, `tint`, `ruled` (feint lines), `round`, `wear`, `back`, `pages`, `reflow`, `seed`.

## Inside a string

| Written | Set |
|---|---|
| `{ring\|the brass ring}` | A region of its own, `ring` |
| `{~\|black}` · `{old~\|black}` | Crossed out by the same hand · with a region |
| `_words_` | Italic. In handwriting: underlined |
| `*words*` | Bold |
| `^Words^` | Small capitals |
| `\n` | New line or paragraph |
| tab | Next tab stop. With `hang` and no `tabs`: number and hanging paragraph |
| soft hyphen | A word may be divided here |
| `\\` before a sign | The sign itself |

Names, sums and numbers stay together by themselves in print (Mr Noakes, J. Mott, 4s. 6d., No. 7). For other cases use a no-break space.

## Regions

- The id is `id`, or the last part of the key. A text of several lines has one region per line: `p1`, `p1.2`, `p1.3`. **The numbers change with the text size.** Evidence must therefore hang on `{id\|words}` or on the name without its number.
- A field has `id` for the writing and `id.head` for the heading. An empty line keeps `id`: blanks can be pointed at too.
- Wear: `fold`, `fold.2`, `stain`, `hole`, `tear`, `burn`, `corner`, or your own `id`. The rest is `paper`. Writing wins over wear below it.
- The plate can hold 254 names. With more, the lines of one text share its name on the plate. `side.regions` and `side.pick(x, y)` are always complete. Use them for newspapers.

## Text size

Without `reflow` the whole sheet grows, and the layout stays (forms, tickets, newspaper). With `reflow` lines are broken again and the sheet grows downwards (letters, telegrams, rules, books); what stood below moves down. Folds given as `half`, `thirds`, `quarters` follow the new height. Large sheets at 200 % are large plates: a newspaper is then 2360 × 3000 px.

## Pressed writing

```ts
{ key: 'pad.gone', x: 60, y: 300, size: 32, hand: 'edith', strength: .03, press: .85 }
```

Under a high lamp it can hardly be seen, under a low lamp it can be read. The demo measures this. Rules: size 30 or more, `strength` at most .03, `press` .7 to 1, a hand with open letters (`edith`, `thomas`, `enid`, `constable`), an empty place without folds or crumpling, no other writing over it. Strokes that run along the light vanish: let the player move the lamp.

The paper material must read the relief without extra smoothing, and must not move or shift the ink and the black plate against each other.

## Figures and fractions

- Handwritten ⅛ ¼ ⅜ ½ ⅝ ¾ ⅞ are built from the writer's own figures by `make-fonts.py`: one number high, a stroke, one number low, each .78 of the figure height. They rise and drop about a quarter of that height beyond the line, so give lines with fractions a lead of at least 1.4 times the size.
- Figures that could be taken for another one (a closed 4, a flagged 1, a 6 like a "u") are drawn again; the list is `REDRAW` in `make-fonts.py`.
- Evidence with a fraction: size 28 or more, 32 for pressed writing.
- The sheets `figures1`, `figures2` and `figures-pressed` of the demo show all of it. Look at them after any change to a hand.

## Paper under the real lamp

Tried with `src/render/stage.ts`: the pressed page, the claim form, the newspaper and `figures-pressed`. With engraved lines on paper, the lines run through small type like crossings-out, and pressed writing breaks into dashes and is lost further from the lamp. Paper needs smooth light and no lines. This, put into `FRAG` of `src/render/shader.ts` just before `if (glass)`, was tried on a copy and cures both:

```glsl
if (paper) {
  float f0 = max(.02, dot(N0, L)), rel = max(0., dot(N, L)) / f0, low = 1. - smoothstep(.25, .85, f0);
  float tone = uAir.y + .8 * fill + att * mix(max(0., dot(N, L)), (.62 + .38 * f0) * mix(1., rel, .55 + .25 * low), .75);
  plate *= mix(vec3(.10, .10, .15), vec3(1.), clamp(tone, 0., 1.04)); K = black * (1. - white);
}
```

Right beside a low, strong lamp the paper is burnt out and level strokes of pressed figures fade (4 and 7 first). Pressed evidence needs the lamp a little way off.

## Wear

| Entry | Notes |
|---|---|
| `{ fold: 'half' }` | `thirds`, `quarters`, or lines `[[x0, y0, x1, y1]]`; `depth` |
| `{ stain: [x, y, r], kind }` | `tea`, `water`, `grease`, `ink` |
| `{ torn: 'left', depth }` | a side, or `corner` with `at` |
| `{ burnt: 'corner' }` | or `edge` (the lower one) |
| `{ hole: [x, y, r] }` | on a label it gets its reinforcing ring |
| `{ dogear: true }` | or a size; `at` |
| `{ wet: .5 }` | cockles, and pen ink runs |
| `{ crumple: .5 }` | over .7 small writing becomes hard to read under a low lamp |

The back is mirrored by itself. Wear on it needs no second entry.

## Stocks

`form` smooth cream · `letter` laid, cool white · `card` thick, round corners · `ticket` thin card, use `tint` for other colours · `newsprint` grey, specks, saw-toothed top and bottom · `label` manila, cut corners · `ledger` greenish white · `telegram` buff · `tissue` thin, always a little creased · `wrapping` brown · `photograph` glossy with deckle edge · `poster` · `oilcloth` dark cover, gold print.

## Faces

`form`, `formItalic`, `formBold`, `formCaps` (printed matter, books) · `typewriter` · `sign`, `enamel` (posters, doors, plates) · `ticket`, `ticketBold` (labels, small print) · `news`, `newsItalic`, `newsBold`, `newsHead`, `newsFat`, `masthead` · `stencil` · `ui`, `uiBold` (interface).

## Hands

Four tools: the pencil is grainy, the copying pencil turns violet where it was damp, the steel nib fades until it is dipped again, the fountain pen runs evenly. Everybody crosses out in their own way.

| Hand | Tool | Looks | Crosses out |
|---|---|---|---|
| `clerk` | pencil, grey | the office clerk: quick, plain, slightly slanted | one line |
| `askew` | steel nib, blue-black | small, narrow, careful | one line |
| `registry` | steel nib, green | green capitals only | blacked out |
| `tarrant` | fountain pen, petrol | large and flowing, climbs | loops |
| `vaughan` | pencil, pale grey | small, neat, hard pencil | one line |
| `alfie` | pencil, dark grey | big uneven child's letters | hatching |
| `zofia` | fountain pen, black | upright foreign school hand | two lines |
| `dot` | copying pencil, grey turning violet | thin and jumpy, climbs | zigzag |
| `nora` | steel nib, blue-black | round school loops, wide | one line |
| `flood` | fountain pen, black | long, slanted, sinks | one line |
| `pruett` | pencil, dark grey | heavy blunt print letters | two lines |
| `rook` | steel nib, brown | wide, old, shaky | loops |
| `tilda` | pencil, grey | capitals and small letters mixed | hatching |
| `pym` | fountain pen, black | tiny formal script | one line |
| `sidney` | pencil, dark grey | soft pencil, slanted, climbs | zigzag |
| `silas` | steel nib, black | heavy, blotted, shaky | blacked out |
| `tom` | copying pencil, grey turning violet | neat, a little slanted | one line |
| `violet` | fountain pen, violet | tall and thin | one line |
| `ned` | steel nib, blue-black | school hand, trembling | hatching |
| `stott` | steel nib, black | narrow, sparing | two lines |
| `lil` | copying pencil, grey turning violet | spiky, tall, sinks | one line |
| `basil` | fountain pen, blue | small, tight, quick | zigzag |
| `ivy` | fountain pen, violet | slanted, wide | two lines |
| `rose` | pencil, grey | round and wide, plain | loops |
| `enid` | steel nib, blue-black | schoolmistress | one line |
| `maud` | pencil, dark grey | narrow, upright, pressed hard | one line |
| `harry` | fountain pen, blue | large curls, climbs | loops |
| `norman` | steel nib, blue-black | wide, upright, even | one line |
| `dora` | fountain pen, petrol | loose loops | two lines |
| `oriel` | steel nib, brown | very large, wild, sinks | one line |
| `purvis` | steel nib, black | copperplate, exact | one line |
| `frith` | pencil, pale grey | thin, angular, hard pencil | one line |
| `clough` | fountain pen, black | big fast strokes, climbs | blacked out |
| `edith` | pencil, grey | old school hand; made to be read when only pressed in | one line |
| `thomas` | pencil, dark grey | plain carpenter's pencil | one line |
| `lomas` | steel nib, brown | curled capitals, brown | one line |
| `dace` | steel nib, blue-black | even round-hand | one line |
| `post` | copying pencil, grey turning violet | fast, broad, slanted | one line |
| `doctor` | fountain pen, black | hasty, black | zigzag |
| `constable` | copying pencil, grey turning violet | slow, upright, every letter drawn | two lines |
| `housekeeper` | steel nib, blue-black | broad pen, slanted, swash capitals | one line |
| `editor` | pencil, blue pencil | blue pencil | loops |

A new person: add a line to `HANDS` in `src/paper/hands.ts`, then look at the samples `hands1` and `hands2` in the demo. They show all hands with the same words. Two hands that could be taken for each other are a fault in the game. Never give one person two hands, or one hand to two people of the same case.

## Pitfalls

- Nothing is cut off. Too much text runs on and stands in `issues`. Always run `check`.
- `*`, `_`, `^`, `{`, `}` and `\` in a string mean something. Put `\` before them if you want the sign.
- `raw` is not translated. Only for serial numbers and the like.
- Some hands lack Turkish letters (ğ, ı, ş). This is reported as `sign missing`; the browser puts in another font.
- Narrow justified columns need words to break. If a line has gaps, change the words: that is what the subeditor did.
- No red: no ink, stamp or rule may have a hue within 15° of 0. The lint looks for it.
- The words of the marks in transcripts ("folded once", "crossed out") are strings under `MARK_KEYS` in `src/paper/transcript.ts`.

## Fonts

`src/paper/make-fonts.py` cuts the fonts down, adds missing signs, measures them and writes `assets/fonts/` and `src/paper/fonts.data.ts`. It needs the original files in one folder and their descriptions in another; the head of the file says how. Do not edit its results by hand. Authors and licences: `docs/credits.md`.
