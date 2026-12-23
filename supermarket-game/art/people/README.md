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
| `wardrobe.py`, `cloth.py`, `items.py` | garments, seams, hems, buttons, patterns; spectacles, spoon, bow tie |
| `person.py`, `build.py` | recipe to parts; parts and clips to the pack |
| `clips/act.py`, `acts.py`, `walk.py` | the acting bench, all clips, all walks |
| `strip.py`, `props.py`, `look.py` | what a clip looks like on a person; pictures in Cycles with the light of the game (they wait for a render slot) |
| `clips/retarget.py`, `glb.py`, `puppet.py` | clips of other libraries on our skeleton, to compare |

## What one has to know

- Everything is modelled on the **average body in the rest pose**; the build widens it afterwards. What must not widen (a button, a hem) says so in its weights.
- Cloth is one layer with two sides. Hems and cuffs are folded over, so it looks thick. Skin under cloth is left out, so a garment has to cover what it promises.
- Colour slots: 1 cloth with its pattern (inks 1 and 2), 2 the second cloth, 3 buttons and trim. The first detail coordinate of skin is warmth.
- **Clips are keys on readable channels**: where a hand goes, where the eyes look, on which leg the weight lies. A hand that touches the own body needs `touch`, a hand that takes something `reach`, or it will only fit the average.
- The **light version** starts at about 9 m, throws the shadow for both, and lies a few millimetres inside the near one.
- No random numbers and no time: the same recipe gives the same bytes.
