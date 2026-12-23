# The people workshop

Everybody in Ternsea is made here: bodies and heads are modelled as soft volumes, turned into triangles, dressed, and moved by clips written as keys. The result is one pack, `public/packs/people.wasm`. What the game does with it: `docs/architecture.md`, 7.3.

    python art/people/build.py                      everybody, every clip; checks budgets, writes the pack and tests/art/people.json
    python art/people/build.py --only halloran --out /tmp/greet.wasm
    npx vitest run tests/art/people.test.mjs         feet that slide, hands that miss, broken weights

`python` is one with `art/requirements.txt` (`$SC_PYTHON`). Finished parts are kept in `art/.cache` (or `$SC_CACHE`) by what they are made from, so a second build takes seconds.

## A new person

1. Read their line in `docs/cast.md`. **One strong silhouette, one odd thing, one warm thing**: broad, a wooden spoon in the bun, an open laugh. If you cannot recognise the outline at 8 m, begin again.
2. Write `src/data/specs/people/<id>.json`; the fields are in 7.3, `halloran.json` and `fenwick.json` are the examples. Start with `build` and `posture`, then `head`, then hair, clothes last.
3. Look at them in the light of the game before you turn the next screw: `?stage=furniture&show=people`, face at 1.5 m, whole figure at 3 and at 9 m. Then in `reach_low`, `reach_high`, `carton_walk` and their usual idle clip.
4. Adults are 5.5 heads tall, with big hands and feet. Eyes are the darkest point of a face and stay small. Nobody stands straight: a posture, uneven brows.

## Files

| | |
|---|---|
| `skeleton.json` (in the specs), `rig.py`, `weights.py` | joints, bodies as a size per joint, which point follows which joint |
| `volume.py`, `mesher.py` | soft volumes, and triangles of a wanted number from them |
| `body.py`, `head.py`, `hands.py`, `hair.py`, `mouth.py` | what is modelled; all numbers a recipe may set for a head stand at the top of `head.py` |
| `cloth.py` | sewing: seams, hems, buttons, cloth coordinates, the light version |
| `wardrobe.py` | shirt, trousers, apron, shoes, boots, bow tie, and what garments leave free or hide of each other |
| `knitwear.py`, `outdoors.py`, `gowns.py`, `headwear.py` | jumper and cardigan; coat, jacket and boiler suit; dress, skirt and legs; caps, hats and scarves |
| `items.py` | spectacles, spoon, pencil |
| `person.py`, `build.py` | recipe to parts; parts and clips to the pack |
| `clips/act.py`, `acts.py`, `walk.py` | the acting bench, all clips, all walks |
| `strip.py`, `props.py`, `look.py` | what a clip looks like on a person; pictures in Cycles with the light of the game (they wait for a render slot) |
| `clips/retarget.py`, `glb.py`, `puppet.py` | clips of other libraries on our skeleton, to compare |

## The wardrobe

A recipe lists `wear` from the skin outwards. Every garment fits every body and goes under or over any other for which that makes sense; what is hidden is left out by itself (`beneath` in `wardrobe.py`), and the skin ends where cloth begins (`leaves`). Lengths are heights above the floor in metres, on the average body. Colour slots in brackets.

| Part | Numbers in `with` that change the character |
|---|---|
| `shirt` (cloth, collar, buttons) | `neck`: `collar`, `open` down to `low`; `sleeves`: `long`, `rolled`, `short`; `buttons`; `hem`, `tucked` |
| `jumper` (wool, ribs, patches) | `neck`: `round`, `roll`, `vee`; `sleeves`: `long`, `short`; `patches`; `hem` |
| `cardigan` (wool, ribs, buttons) | `low`, `buttons`, `patches`, `pockets` |
| `jacket`, `coat` (cloth, belt and straps, buttons) | `front`: `open` with lapels down to `low`, `closed` to the throat; `hem`; `double`; `buttons`; `belt` and `cuffs`: widths; `pockets`: `patch`, `flap`, `welt`, `null`; `collar`: `[stand, fall, point]`; `waist` and `flare`: more or less round waist and hem; `facing`: slot of the collar |
| `boilersuit` (cloth, collar and belt, studs) | `neck`, `sleeves`, `turn_up`, `belt`, `pockets` |
| `dress` (cloth, collar, belt) | `neck`, `sleeves`, `low`, `hem`, `flare`, `belt`, `buttons`, `pockets` |
| `skirt` (cloth, waistband, buttons) | `hem`, `flare`, `pleats`: how many, 0 for soft folds; `buttons`, `pockets` |
| `trousers` (cloth, turn-up) | `bottom`: 0.056 to the shoe, 0.50 shorts; `turn_up`, `crease`, `wide` |
| `legs` (socks, rims and plaster) | `socks`: `[left, right]`, two heights, 0 for none; `stockings`; `scab`: a plaster on the left knee |
| `shoe`, `boot` (upper, sole, laces or rim) | `high`, `laces`, `toe`; for boots `mat`: `leather`, `rubber`, and `rim`. Trousers go into boots that are higher than 0.22 |
| `apron`, `bowtie` | `bib`, `bottom`, `pocket`; `size` |

`hat` stands beside `wear`, because it is made for one head: `cap` with `kind` `flat`, `peaked`, `wool` (`full`, `peak`, `low`, `bobble`), `hat` (`tall`, `dent`, `brim` and `rise` in front, beside, behind, `band`), `headscarf` with `tied` `chin` or `nape` (`back`, `tails`). Hair and beards also know a few numbers, among them `parting, full, line` of `short`, `wild, long` of `mop`, `long, fringe, flip` of `bob`, `size` of `curls`, `long` of the beard `full`. All others stand in the first line of the function that makes the piece.

`fine` is the number of triangles a piece should have. A person has 7,000: about 3,000 go into head and hands, 600 into hair or a hat, 500 to 750 into shoes, the rest is cloth. The build says when it is too much; take it from what is plain and dark.

## What one has to know

- Everything is modelled on the **average body in the rest pose**; the build widens it afterwards. What must not widen (a button, a hem) says so in its weights.
- Cloth is one layer with two sides. Hems and cuffs are folded over, so it looks thick. Skin under cloth is left out, so a garment has to cover what it promises.
- Colour slots: 1 cloth with its pattern (inks 1 and 2), 2 the second cloth, 3 buttons and trim. The first detail coordinate of skin is warmth.
- **Clips are keys on readable channels**: where a hand goes, where the eyes look, on which leg the weight lies. A hand that touches the own body needs `touch`, a hand that takes something `reach`, or it will only fit the average.
- The **light version** starts at about 9 m, throws the shadow for both, and lies a few millimetres inside the near one (`sunk` in `cloth.py`).
- No random numbers and no time: the same recipe gives the same bytes.
