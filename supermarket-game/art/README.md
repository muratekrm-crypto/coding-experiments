# The workshop

Every solid thing in the game is made here by a short Python script: furniture, doors, packages, bread, lamp posts. One script, one object. The kit does the tiring part: bevels, smooth shading, wood grain, shade in the corners, the light version for distance, checks, pictures.

    python art/build.py                      build what changed, check it, write public/packs/<group>.wasm
    python art/build.py stool --previews     the same for one piece, and a sheet of pictures in .shots/art/stool.png
    python art/build.py letters              the alphabets the game writes with (letters.py)
    python art/build.py --shelf              Dot's shelves filled with the packages, seen by a customer
    python art/build.py tin --shelf          the shelves filled with your package: is it still good forty times?
    python tests/art/gallery.py g.png        every building block on one table

`python` is a Python with the modules of `requirements.txt` (`$SC_PYTHON`). Pictures wait for a render slot by themselves.

## A complete piece

`art/furniture/till/stool.py`:

```python
from kit import *


@piece("stool", group="till", size=(0.38, 0.50, 0.38), tris=(800, 240))
def stool(p):
    """The stool behind the counter. Slot 1 is the paint of the legs."""
    p.add(lathe([(0, 0.462), (0.185, 0.462), (0.19, 0.468), (0.19, 0.492), (0.178, 0.5), (0, 0.5)], 24, "wood_oak",
                ranks=[1, 0, 1, 0, 1], name="seat"))
    for k in range(4):
        leg = tube([(0.115, 0, 0.47), (0.170, 0, 0.002)], [0.017, 0.013], 10, "wood_paint_teal", 1, name="leg")
        p.add(leg.turn("z", 45 + 90 * k))
    p.add(tube(ring_path((0, 0, 0.2), 0.147, 16, "xy"), 0.007, 6, "steel", closed=True, name="ring"))
    if p.near:                                                       # nobody sees screws from ten metres
        p.add(screws([(0.06, 0, 0.4998), (-0.06, 0, 0.4998)], "up", 0.006))
    p.socket("seat", (0, 0, 0.5))
    p.colours({"legs": "teal"})                                      # names slot 1, 2, 3 and the ink each usually has
    p.closeup(at=(0, -0.15, 0.47), distance=0.7)
```

Metres. **x to the right, the front looks to −y, z up; the piece stands on z = 0 with the middle of its footprint at the origin.** The exporter turns it into the axes of the game. If the size is in `src/data/specs`, write `spec="furniture/till:stool"` instead of `size` and take every measure from `p.w, p.h, p.deep, p.spec`; the checker then also tests that goods fit on the levels and that the colour slots are those of the table.

The function runs twice: near (`p.near` is true) and far. In the far run bevels disappear and round things get fewer sides by themselves; leave small parts out with `if p.near:`.

## The blocks one uses most

| | |
|---|---|
| `block(x, y, z, mat, slot, bevel=, edges=, hide=)` | A box from three spans: `(from, to)`, or one number, centred (z starts at 0). `edges="front top"` bevels only what is seen, `touch=True` gives a softer edge for hands. |
| `board(length, depth, thick, mat, at=, edge=)` | A lying board, edge `round`, `routed` or `square`. Grain follows its length. |
| `prism(outline, along, axis, …)` | Any outline pulled along an axis. Corners are `(x, y)` or `(x, y, radius)`. |
| `plate(outline, thick, "y", at)` | Cut from a sheet: signs, kick plates. With `rect(x, z, radius)` for the outline. |
| `lathe(profile, segs, mat)` | Turned: `(radius, height)` from the bottom up. A third value `"s"` makes a sharp edge. `ribs=` for screw caps. |
| `tube(path, r, sides, mat)` | Pipes and bars; `bend(points, radius)` rounds the corners of a path. Also `rope`, `cable`, `helix`. |
| `folded(line, along, thick)` | Bent sheet metal: rails, trays. |
| `frame(x, z, section)` | A frame with mitred corners. |
| `letters(text, x, z, y, height, mat)`, `nameplate(…)` | Printed or `raised=` lettering on a surface that faces the viewer. |
| `decal(points, way, mat, dim=)` | One flat shape on a surface: print, a hole (`dim=0.15`), a stain. `Face.dim` can have one value per corner: the dark line round the foot of what stands on a counter (`furniture/counters/stone.py`). |

Then `slats`, `tongue_groove`, `grid`, `basket`, `cloth`, `surface` for free shapes; `screws`, `foot`, `bar_handle`, `knob`, `hinge`, `bracket`, `hook`, `spring`, `bell`; and for wear `chip`, `nick`, `dent`, `sag`, `flake`. Every block returns a `Part` (or a list) that can be moved: `.at(x, y, z)`, `.turn("z", 90)`, `.mirror("x")`, `.paint(mat, slot)`, `.warp(function)`.

**Labels.** `label_area(part, p.spec, tag)` puts the printed picture on the named faces of a package exactly as `packages.json` says: `wrap` round it with the middle in front, `panels` front and right side and the same again behind, `face` the front and again the back. With `edge="top"` or `"bottom"` a lid, a seal or an underside carries on the colours of the picture's edge. `label_flat` is for things that are not in that table, such as the carton.

**Moving parts.** `m = p.moving("door", pivot, axis, (0, 100))`, then `m.add(…)` with the parts in their place at rest. `kind="slide"` for drawers, `parent="door"` for a flap in a door, `shade_at=` if it is mostly seen in another position (flaps of a carton). See `building/shop_door.py`.

**Copies.** For what stands in rows, register the same function also as `name_b` and `name_c`, and let `copy_of(p)` in `furniture/common.py` choose another scar. The game deals them out by itself.

**Sockets.** `p.socket("lamp", at, heading, pitch)`: a named point where the game puts something. Heading 0 looks to the front, 90 to the right.

## Shade

Openness is baked into the points: 1 in the open, less where the piece, the floor or the wall behind it (`stands="wall"`, or `"hung"` for what hangs there without touching the floor) covers the sky. Large faces get extra loops where shade changes; you only see to it that the budget has room for them. If a corner shows no soft dark line, things do not really touch, or the budget is used up.

## Five lines about the light (`style.md` 1.7 has all ten)

- **Choose a material for what the thing is made of, not for its colour.** Enamel, painted wood, bare wood, card, cloth and metal each take light in their own way, and the name decides it.
- **One small glossy place, the rest matt.** Large faces have a roughness of 0.45 and more, unless they are enamel, glass or tile. Metal deep in a shelf is `tinplate`, or it turns black.
- **Paint no light and no shade.** Shade turns an ink towards indigo by itself: never choose a darker ink for the underside or the back.
- **What shines is seen to shine:** a bulb or an inner side of `lamp_glass` with `flags=LAMP` that one sees from where people stand.
- **An edge below 3 mm glitters at 2 m.** Make it thicker or leave it out; grain is gone at 5 m, so what counts there is outline and ink.

## Typical mistakes

- **Faces nobody sees.** Two boards that touch each hide a face: name it, `hide="left right back"`. The checker complains if a hidden face can be seen after all.
- **Two faces in one plane** flicker. Lay prints and plates at least 0.5 mm above the ground.
- **Bevels everywhere.** A bevel costs up to 40 triangles. Edges that touch a neighbour need none.
- **Fine lettering.** `fine=0.03` halves the triangles of small type and nobody notices. Text that changes, or that a player must read from afar, belongs on a label.
- **Colours by hand.** Only material names from `materials.json`; whatever a player may recolour gets a slot. New materials take numbers from the block of their task: A02 60 to 79, A05 80 to 109, A06 110 to 149, B02 150 to 164, B03 165 to 179, B04 180 to 189, everything later 190 to 254.
- **A light version that looks different.** It may lose detail, never outline or colour. The checker compares outlines, your eye the colours.
- **Chance.** Marks of wear are placed by hand: one or two, where hands, feet and cartons hit. No random numbers, or the packs change with every build.
- **The same scratch ten times.** Shelves stand in rows, and one striking mark at the same place on each of them gives the copy away. Things that stand there often get wear that is even and quiet (rubbed edges, a sagging board); a mark one remembers belongs on a piece that exists once.
- **One look.** Four rounds: name the three weakest things on the sheet, fix them, look again.

## The light on the preview sheets

`kit/preview.py` draws exactly the points that are packed, with Cycles on the processor, in the light of the game: one low warm sun from the left front with real shadows, and *no* bounced light. What the sun does not reach is lit by the baked openness times a sky that is cool from above and warm from below, added as emission (`Stage._ambient`). So a mistake in the shade is seen on the sheet and not first in the game. The surroundings are visible only to reflections: a grey-warm room with one bright window at the left front, which gives brass and enamel their glint. Grain is a rough substitute for the real textures: it shows direction and scale. `Stage("studio")` has true bounced light for judging shape alone. For a quick look `--tile 330 --samples 12` draws a sheet in about ten seconds; 420 pixels and 24 samples take about forty on a busy machine.

## How it hangs together

`kit/mesh.py` polygons, smoothing groups, normals · `shapes.py`, `hardware.py`, `letters.py`, `labels.py`, `wear.py` blocks · `shade.py` loops and openness · `piece.py` runs a script and finishes the points · `check.py` · `export.py` layout of architecture 7.2, with a description of the meta data · `pack.py` the file format · `specs.py` reads the tables · `preview.py`, `scene.py` pictures · `fonts/` typefaces with their licences.

A script is built again when it, a file it imports, the kit or its entry in the tables changes; finished pieces wait in `art/.cache`. A pack is written only if its content differs and all its pieces pass.
