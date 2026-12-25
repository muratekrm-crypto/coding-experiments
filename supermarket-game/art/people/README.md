# The people workshop

Everybody in Ternsea is made here: bodies and heads are modelled as soft volumes, turned into triangles, dressed, and moved by clips written as keys. The result is one pack, `public/packs/people.wasm`. What the game does with it: `docs/architecture.md`, 7.3.

    python art/people/build.py                      everybody, every clip; checks budgets, writes the pack and tests/art/people.json
    python art/people/build.py --only halloran --out /tmp/greet.wasm
    python art/people/show.py line /tmp/line.png all          pictures, see below
    npx vitest run tests/art/people*                 feet that slide, hands that miss, broken weights, cloth that flies

`python` is one with `art/requirements.txt` (`$SC_PYTHON`). Finished parts are kept by what they are made from in the `.git` folder (`small-change-people`, or `$SC_CACHE`), one place for all checkouts, so a second build takes seconds, wherever the first one was.

## A new person

1. Read their line in `docs/cast.md`. **One strong silhouette, one odd thing, one warm thing**: broad, a wooden spoon in the bun, an open laugh. If you cannot recognise the outline at 8 m, begin again.
2. Write `src/data/specs/people/<id>.json`; the fields are in 7.3, `halloran.json` and `fenwick.json` are the examples. Start with `build` and `posture`, then `head`, then hair, clothes last.
3. Look at them before you turn the next screw, first as a draft, then in the light of the game (next chapter): the face, the whole figure, the outline in the line-up. Then in `walk_easy`, `reach_low`, `reach_high`, `carton_walk`.
4. Adults are 5.5 heads tall, with big hands and feet. Eyes are the darkest point of a face and stay small. Nobody stands straight, and no face has two halves alike: a posture, `odd` between 0.5 and 1.2 to one side, uneven brows, one lid that hangs lower (`resting`). Ask what this person is thinking about while they wait, and set brows, lids and mouth for that.

While you try things out, a recipe may lie anywhere: all commands take a path that ends in `.json` in place of a name.

## Looking at people

    python art/people/show.py faces   page.png all                       heads at eye height, from three sides
    python art/people/show.py figures page.png halloran,fenwick          whole, as they stand and wait, from four sides
    python art/people/show.py line    page.png all                       side by side, 8 m away, and once more as black shapes
    python art/people/show.py strip   page.png halloran walk_easy reach_high:90:shelf+packet pay@0,24,40,56:-35:counter

Many people come on one page. **`--draft` first**: a picture takes seconds and needs no render slot, but has no shadows. Without it Cycles draws in a light like that of the shop, as soon as a slot is free. `--far` shows the light version, `--px 400` larger pictures, `--yaws=-28,12` other sides, `--mouth grin` another face, `--lids 1` closed eyes, `--above 35` children as the player sees them. The words of a strip are clip@frames:yaw:props, all but the clip may be left out; `show.py --help` lists the props.

What counts in the end is the game: `?stage=furniture&show=people`, face at 1.5 m, whole figure at 3 and at 9 m, at 9 and at 21 o'clock.

## A new part

Find the nearest thing that exists and copy how it is made.

- **Something they wear or carry on themselves** (a satchel, a key on a string) is a function in `belongings.py`, or in `items.py` if it sits on the head; its name is the `part` of the recipe, `with` its arguments. Arguments called `head` and `bun` are filled in with those of the person. It returns a `Part`: `rod` bends a round bar along a line, `block` is a box with broken edges, `join` puts pieces together.
- **Clothes** are functions in `wardrobe.py`, `knitwear.py`, `outdoors.py`, `gowns.py` or `workwear.py`, found by the same rule. If they have an argument `fine`, it is the number of triangles.
- **What sits on the head** is a function in `headwear.py` or `wound.py`, called with the head; with `fine=None` it gives only the volume it covers, so that hair can go under it. **Hair and beards** also stand in the tables `STYLES` and `BEARDS` at the end of `hair.py`.
- Every piece says what moves it: `.hold('spine_03')` fixes it to one joint, `.weigh()` lets it bend with the body below it, as cloth does.
- `is_far()` is true while the light version is made: leave out what is smaller than a finger.

## Strangers

Whoever has a `kind` (one of `src/data/kinds.ts`) is a stranger, and stands for all bodies of that kind. Five or six per kind; every one also needs a line in `src/data/strangers.ts`, because the simulation deals out faces (`src/sim/systems/faces.ts`): whoever comes in gets, among their kind, the one who has been away longest, and never one of the last four. When that one comes a second time, `src/render/people/looks.ts` dresses them differently. `vary` is their wardrobe:

    "vary": [
      [{ "coat": ["navy", "navy", "brass"], "hat": ["navy", "butter"] }, { "coat": { "inks": ["moss", "walnut", "walnut"], "pattern": "cloth_check" } }],
      [{ "hat": null }],
      [{ "scarf": true }],
      [{ "hair": "steel" }]
    ]

Every row is a list of changes of which a body has one, or none. A change names a part and says one of four things: its new inks; new inks and another `pattern` (`null` for plain); `null`, it stays at home; `true`, it is put on. What may be put on stands in `wear`, `items` or `hat` with `"worn": false`. Only one row may decide whether a part is worn, and nobody leaves at home what they hold in their left hand.

**The first row counts most**: two visits in a row never show the same choice of it, so it holds the largest pieces of cloth. At least one other row changes the outline (a hat, a scarf, a bag). Look at all of them: `show.py` takes choices behind a name, `commuter_cape#2,1` is the second choice of the first row and the first of the second.

A hat may stay at home if it leaves the ears free. The build then makes the hair twice, pressed flat under the hat (`hair`) and as it falls without (`hair_bare`, with other numbers in `hair.bare` if it needs them), and the budget counts the heavier of the two.

**Six at a glance.** What tells people of one kind apart is, in this order: outline, how they stand and walk, face, skin and hair, and only then the colour of their clothes. Before you make another one, put the others of the kind in a line-up and look for the outline that is missing.

## Files

| | |
|---|---|
| `skeleton.json` (in the specs), `rig.py`, `weights.py` | joints, bodies as a size per joint, which point follows which joint |
| `volume.py`, `mesher.py` | soft volumes, and triangles of a wanted number from them |
| `body.py`, `head.py`, `hands.py`, `hair.py`, `mouth.py` | what is modelled; all numbers a recipe may set for a head stand at the top of `head.py` |
| `cloth.py` | sewing: seams, hems, buttons, cloth coordinates, the light version |
| `wardrobe.py` | shirt, trousers, apron, shoes, boots, bow tie, and what garments leave free or hide of each other |
| `knitwear.py`, `outdoors.py`, `gowns.py`, `workwear.py` | jumper and cardigan; coat, jacket, cape and boiler suit; dress, skirt and legs; dungarees |
| `headwear.py`, `wound.py` | caps, hats and scarves; long cloth that is wound round the head |
| `items.py` | spectacles, spoon, pencil, and what such things are made of |
| `belongings.py` | bags, satchel, kit bag, tool belt, braces, key, scarf, newspaper; briefcase, handbag, stick and umbrella for the left hand |
| `cache.py` | what is made once stays made, as long as its numbers and the code it uses stay the same |
| `person.py`, `build.py` | recipe to parts; parts and clips to the pack |
| `clips/act.py`, `acts.py`, `walk.py` | the acting bench, all clips, all walks |
| `strip.py` | what the game does with a clip for one person: feet that stand, hands that arrive |
| `show.py`, `look.py`, `sketch.py`, `props.py` | pictures: the command, the stage in Cycles, the stage for drafts, things in the hands |
| `compare.py`, `clips/retarget.py`, `glb.py`, `puppet.py` | our clips beside those of the free libraries (`tools/fetch-sources.mjs`), to judge pace and weight |

## The wardrobe

A recipe lists `wear` from the skin outwards. Every garment fits every body and goes under or over any other for which that makes sense; what is hidden is left out by itself (`beneath` in `wardrobe.py`), and the skin ends where cloth begins (`leaves`). Lengths are heights above the floor in metres, on the average body. Colour slots in brackets.

| Part | Numbers in `with` that change the character |
|---|---|
| `shirt` (cloth, collar, buttons) | `neck`: `collar`, `open` down to `low`; `sleeves`: `long`, `rolled`, `short`; `buttons`; `hem`, `tucked` |
| `jumper` (wool, ribs, patches) | `neck`: `round`, `roll`, `vee`; `sleeves`: `long`, `short`; `patches`; `hem` |
| `cardigan` (wool, ribs, buttons) | `low`, `buttons`, `patches`, `pockets` |
| `jacket`, `coat` (cloth, belt and straps, buttons) | `front`: `open` with lapels down to `low`, `closed` to the throat; `hem`; `double`; `buttons`; `belt` and `cuffs`: widths; `pockets`: `patch`, `flap`, `welt`, `null`; `collar`: `[stand, fall, point]`; `waist` and `flare`: more or less round waist and hem; `facing`: slot of the collar; `yoke`: height from which on shoulders are leather; `toggles`: so many of wood on cords in place of buttons; `hood` |
| `boilersuit` (cloth, collar and belt, studs) | `neck`, `sleeves`, `turn_up`, `belt`, `pockets` |
| `dress` (cloth, collar, belt) | `neck`, `sleeves`, `low`, `hem`, `flare`, `belt`, `buttons`, `pockets` |
| `skirt` (cloth, waistband, buttons) | `hem`, `flare`, `pleats`: how many, 0 for soft folds; `buttons`, `pockets`; `under`: the height up to which something else hides it |
| `pinafore` (cloth, straps, buttons) | `hem`, `flare` |
| `cape` (cloth, collar and hood, buttons), a bell of oilskin with sleeves | `hem`, `room` at the hem, `wide` round the wrists, `folds`, `hood`. Arms stand off from it by themselves (`OFF`) |
| `trousers` (cloth, turn-up) | `bottom`: 0.056 to the shoe, 0.50 shorts; `turn_up`, `crease`, `wide` |
| `legs` (socks, rims and plaster) | `socks`: `[left, right]`, two heights, 0 for none; `stockings`; `scab`: a plaster on the left knee |
| `shoe`, `boot` (upper, sole, laces or rim) | `high`, `laces`, `toe`; for boots `mat`: `leather`, `rubber`, and `rim`. Trousers go into boots that are higher than 0.22 |
| `dungarees` (cloth, band and turn-ups, buttons), over a shirt | `bib`: height of its upper edge; `half`: half the width between the straps; `turn_up`, `bottom`, `wide` |
| `apron`, `bowtie` | `bib`, `bottom`, `pocket`; `size` |

`hat` stands beside `wear`, because it is made for one head: `cap` with `kind` `flat`, `peaked`, `wool` (`full`, `peak`, `low`, `bobble`), `hat` (`tall`, `dent`, `brim` and `rise` in front, beside, behind, `band`), `headscarf` with `tied` `chin`, `nape` or `top`, a bow above the forehead (`back`, `tails`), `turban` (`full`, `high`, `folds`, `inner`: the band that shows below it), `wrap`, a scarf round head and neck (`bulge`: hair pinned up under it, `loose`). Hair and beards also know a few numbers, among them `parting, full, line` of `short`, `wild, long` of `mop`, `long, fringe, flip` of `bob`, `size` of `curls`, `out, fringe` of `plaits`, `up, long, thick, swing` of `tail`, `line, thick, knots` of `crop`, `size, line, long` of `cloud`, `long` of the beard `full`. All others stand in the first line of the function that makes the piece.

`items` are what somebody has on them: `spectacles` (`kind`: `round`, `half`, `square`, `wing`), `pencil`, `spoon`, `satchel`, `shoulderbag`, `kitbag`, `braces`, `toolbelt`, `key`, `scarf`, `newspaper`, `cloth_over`, `peg`, `clips` (round the ankles of whoever came by bicycle), `bows` for plaits. They lie on the clothes, so most of them want `over`, the thickness of all that is worn below. `briefcase`, `handbag`, `stick` and `umbrella` are held in the left hand: one per person. The game lets them hang and swing, sets the stick on the floor, and tucks them under the arm when the hand is needed; the pictures of the workshop leave them stiff in the hand.

`fine` is the number of triangles a piece should have. A person has 7,000: about 3,000 go into head and hands, 600 into hair or a hat, 500 to 750 into shoes, the rest is cloth. The build says when it is too much; take it from what is plain and dark.

## What one has to know

- Everything is modelled on the **average body in the rest pose**; the build widens it afterwards. What must not widen (a button, a hem) says so in its weights.
- Cloth is one layer with two sides. Hems and cuffs are folded over, so it looks thick. The thickness itself is thinner than a pixel: its normals follow the side one sees, or it catches the lamp behind its owner as a row of sparks. Skin under cloth is left out, so a garment has to cover what it promises.
- Colour slots: 1 cloth with its pattern (inks 1 and 2), 2 the second cloth, 3 buttons and trim. The first detail coordinate of skin is warmth.
- **Blood is no colour of its own.** Warmth says how much of it shows, `blood` in `src/render/look/skin.ts` makes its red from the ink of the skin (less green, much less blue): coral under a light one, deep red brown under a dark one. The drafts here use the same rule (`person.py`, `paint`). A new skin needs nothing but its ink. More than about 0.8 on the nose is a clown.
- **Eyes, lids and the fold.** A lid is a shell of skin round the eyeball with dark lashes along its edge, thin towards both corners; above it lies a still `fold`, the crease. `lid` in a recipe says how far the open eye goes; how far the lid has to turn to cover all of it, `head.py` works out (`shut`) and the pack carries it, so nobody sets it. `--lids 0.5` and `--lids 1` in `show.py` show looking down and closed eyes. Look at both for every new head, and at 21 o'clock: lamps hang above, and whatever is small and looks up is a bright patch in a dark face. So the normals of lids and of the skin round the eyes (`calm`) are mostly those of a face without sockets; beside its skin a lid stays below 1.3 times as bright in the picture. **The mouth is a patch that ends below the nose** (`STEEP`): one that climbs up there shows its back to whoever looks down at a lowered head.
- **Irises are dark**: `soot`, `walnut`, `cocoa` for most. The build refuses a light one for strangers, and in a dark face for everybody. Light eyes are a gift for one person who is known for them (`lind`).
- **Curls are rolls**, as they come off the curlers: closed, round, with the grain of the hair going round each of them. Grain that runs over a lump like lines on a map looks carved.
- **Wide clothes hold the arms off the body** (`OFF` in `wardrobe.py`, degrees). What hangs over an arm needs a sleeve: cloth that follows an arm without having one becomes a wing as soon as the hand goes up. `tests/art/people-wear.test.mjs` looks for that in every clip, and for hems, hands and closed lids.
- **Nobody is too short for a board.** Clips are made for the average; `src/render/people/hands.ts` does the rest: hips, a step of the right foot, shoulder, side, toes, a lower grip, and in the end only the tips of the fingers. A new body needs nothing for it, but `tests/people/hands.test.mjs` tries the top and the lowest board with everybody.
- **Clips are keys on readable channels**: where a hand goes, where the eyes look, on which leg the weight lies. A hand that touches the own body needs `touch`, a hand that takes something `reach`, or it will only fit the average. Hands that never let go in a loop, of a broom or later of a mop or a trolley, have a `reach` that begins before the clip and ends after it, as in `sweep`: then the game plays the whole body, and nothing else bends the back.
- The **light version** starts at about 9 m, throws the shadow for both, and lies a few millimetres inside the near one (`sunk` in `cloth.py`).
- No random numbers and no time: the same recipe gives the same bytes.
