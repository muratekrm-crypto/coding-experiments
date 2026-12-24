# Making models

Every model is a Python script in `assets-src/`. It is built into one *pack*, `public/assets/packs/<name>.wasm`, which is committed, so the game never needs Blender. Materials and colours only by their names in [`style.md`](style.md).

```sh
tools/setup-blender.sh                          # once per checkout; Blender as a Python module in .venv
python assets-src/build.py oilcan --details     # or `all`; the same script always gives the same bytes
python assets-src/preview.py oilcan             # 3 stills, a turntable, an exploded view: shots/preview/oilcan/
python assets-src/preview.py oilcan --view 30,20,2 --only 'slot:*' --show clay --size 480x320   # one quick look
python assets-src/preview.py oilcan --as-is --view dock:can     # without building; also --from x,y,z --to x,y,z
node tools/shot.mjs --page bench/pack.html --query "pack=oilcan&panel=1" --cam three,back,top,dock:can   # in the browser
```

Look early and often: a small `--view` takes five seconds. `--show` is `look`, `clay`, `wire`, `normal`, `grain` (squares of 1 cm) or a mask: `open`, `bare`, `dirt`, `wet`. `--pose`, `--lod` and `--sets poses` do what they say. The bench page takes the same words (`show=dirt&only=slot:*&pose=…&lod=1`). Both studios share `lib/studio.json`; it is neutral light, not the look of the game. `build.py` fails on faces that look the wrong way, lie on each other or have no material, on broken names and on too many triangles; a *hint* (`floating`, `size`) is for you to judge.

## A whole script

Save it as `assets-src/samples/oilcan.py`, then run the lines above.

```python
"""An oil can: a tinplate body, a spout to unscrew, a handle worn by thumbs, a hand-painted name."""
from lib import *

PACK = 'oilcan'
LIMIT = 10_000


def build(pack: Pack) -> None:
    pack.slots(paint_a='mustard')
    pack.add('slot:can', can(), lods=(0.4,))
    pack.add('bolt:spout', spout(), pivot=(0, 0.119, 0), parent='slot:can')
    pack.grip('can', (-0.062, 0.062, 0), aim='-x', up='z', parent='slot:can')
    pack.dock('can', eye=(0.12, 0.22, 0.42), target=(0.02, 0.09, 0), fov=35)
    pack.finish(ground=0, grime=1.3)


def can() -> Shape:
    # Radius and height, from the bottom up along the outside; `r` rounds the corners.
    body = lathe([(0, 0.003), (0.043, 0.003), (0.045, 0), (0.0475, 0.002), (0.046, 0.006), (0.046, 0.072),
                  (0.0475, 0.076), (0.044, 0.081), (0.017, 0.108), (0.013, 0.112), (0.013, 0.12), (0, 0.12)], r=0.0015)
    body.material('paint', 'paint_a')
    body.material('steel', 'steel', where=lambda p, n: p[:, 1] > 0.106)      # the neck was never painted
    body.dense(0.012).dent((0.022, 0.07, -0.042), 0.024, 0.008)              # dropped once

    line = spline([(-0.04, 0.083, 0), (-0.062, 0.088, 0), (-0.071, 0.062, 0), (-0.064, 0.03, 0), (-0.0465, 0.02, 0)])
    handle = sweep(rect(0.0018, 0.015), line, up='z', step=0.006).material('paint', 'paint_a')
    handle.paint('bare', near((-0.066, 0.085, 0), 0.02))                     # where the thumb goes
    rivets = [rivet(0.003).aim('-x').move(-0.0465, y, 0) for y in (0.017, 0.027)]
    name = text('YAĞ', 0.026, 0.0004, 'brush', style='flat').material('paint', 'oil_black', clean=True)
    name = wrap(name, 0.046).move(0, 0.042, 0)
    drip = spline([(0.012, 0.11, 0.012), (0.03, 0.094, 0.022), (0.041, 0.078, 0.025), (0.041, 0.03, 0.024)])
    body.paint('wet', along(drip, 0.006) * 0.9).paint('dirt', along(drip, 0.013) * 0.7)
    return join(body, handle, *rivets, name).wear(bare=1.4)


def spout() -> Shape:
    line = path([(0, 0.128, 0), (0, 0.165, 0), (0.085, 0.235, 0)], bend=0.03)
    beak = sweep(disc(0.006), line, size=lambda t: 1 - 0.62 * t).material('brass', 'brass')
    cap = lathe([(0, 0.119), (0.016, 0.119), (0.016, 0.127), (0.009, 0.132), (0, 0.132)], r=0.001)
    ribs = circle_of(box(0.002, 0.007, 0.003, steps=2).move(0.016, 0.1195, 0), 14)  # to turn it by hand
    return join(beak, cap.material('brass', 'brass'), ribs.material('brass', 'brass'))
```

## Coordinates and names

Metres, **Y up, −Z forward** (the nose of a car), X to the right. Shapes are made standing on `y = 0` around the origin; a hose clip, bolt or wheel has its axis along Y. Angles are degrees. Flat outlines are seen from above: x to the right, y away from you (−Z).

The names are the contract between models, simulation and hands. Everything else may be called what you like, without spaces, and only once.

| name | made with | what it is |
|---|---|---|
| `slot:<SlotId>` | `pack.add` | a part that can come off; the node stands where the part is held or slides out |
| `bolt:<BoltId>` | `pack.add` | a fastener; +Y points out of the thread, so `aim` it there and it unscrews by itself |
| `dock:<DockId>` | `pack.dock(id, eye, target, fov)` | a place to lean in |
| `door:<id>` | `pack.door(id, at, axis, open)` | a hinge; give what swings `parent=` this node |
| `grip:<SlotId>` | `pack.grip(slot, at, aim, up)` | how a hand holds it: +Y out of the palm, −Z towards the knuckles |
| `patch:<SlotId>` | `pack.patch(slot, kind, at, aim)` | where a `tube`, `hole` or `link` gets mended |
| `node:<NodeId>` | `pack.sound(id, at)` | where a sound comes out |
| `bone:<name>` | `Skeleton` | made for you |
| `is:new:<SlotId>`, `is:worn:…`, `is:broken:…` | `pack.add(…, parent='slot:<SlotId>')` | how a part looks in one state; what hangs on the slot itself is there in every state |
| `glow:<id>` | `pack.add` | what shines while a lamp of a car is on: `material('glow', …, glow=True)`, a millimetre in front of the glass |
| `lamp:<id>` | `pack.add` | the glass of a lamp that lights a room; the game gives it a material of its own |
| `wear:<id>` | `pack.add` | what only some have on: a taxi's checkers, a customer's stickers |
| `turn:<id>.<part>` | `node.add` | a part of a tool that moves by itself: `axis` and `turns` (from, to in degrees) or `slides` (from, to in metres) say how; with neither it is there to be moved by whoever knows better |
| `take:<id>`, `sit:<id>` | `pack.add` | in a room: what somebody can pick up, and what somebody can sit on (the node stands in the middle of the seat, −Z is the way one looks) |

A model comes new, unlit and undressed: `is:worn`, `is:broken`, `glow:` and `wear:` are hidden until the game shows them.

`paint_a`, `paint_b`, `skin`, `hair` … are colours the game sets later; `pack.slots(paint_a='mustard')` says how they look until then.

## Every helper

Shapes change in place and return themselves, so calls can be chained; `copy()` first to keep one. Whatever is random is repeatable; pass `seed` for another one. Anything built from one of these is already slightly uneven (`wobble=0` turns it off).

**Solid things**

| helper | makes |
|---|---|
| `box(x, y, z, r)` | a soft box |
| `cylinder(r, h)` `cone(r0, r1, h)` `ball(r)` | what they say, with rounded rims |
| `pipe(r, h, wall)` `ring(r, thick)` | a sleeve open at both ends; an O-ring |
| `lathe([(radius, height), …], r)` | anything turned, listed from the bottom up along the outside |
| `plate(outline, thick, holes, step)` | a flat piece with rounded rims and holes |
| `flange(circles, thick, bore, eyes)` | a cast band round circles with a bore and bolt eyes |
| `sweep(outline, curve, size, roll, up)` | an outline pushed along a curve, growing or turning on the way |
| `tube(curve, r, wall)` | a wire, a rod or, with `wall`, a pipe you can look into |
| `fins(x, y, z, count)` `gear(r, width, teeth, bore)` `pulley(r, width, bore, holes)` | cooling ribs; a toothed wheel; a belt pulley |
| `convex_hull(points)` | the skin stretched round points |

**Cast, moulded and living things.** `lump(blend, (material, colour))` starts a `Lump`: solids that melt into each other. `.shape(tris)` puts one skin over them.

| helper | does |
|---|---|
| `blob(at, r, tall, deep)` `rod(a, b, r, r2, flat)` `rope(curve, r, r2)` | an egg; a limb or boss; a bead along a curve |
| `slab(x, y, z, r)` `slice_of(outline, thick)` `turned(profile)` | a box, a plate, a turned form, to melt in |
| `.add(…, r, material)` `.cut(…, r, material)` | puts on or takes away; `r` is the radius of the seam |
| `.press(curve, deep, width)` `.both('x')` | draws wrinkles, lips, casting seams; mirrors everything so far |

**Sheet metal.** `Surface(rows of points)` is one big smooth skin, such as the side of a car, to cut panels from. All flat drawings on it use the same coordinates, so gaps come out even.

| helper | does |
|---|---|
| `.press(line, height, width, sharp)` | a ridge or groove across all panels, before cutting |
| `.panel(outline, r, gap, fold, holes, step)` | cuts a piece out and folds its edges back |
| `.shape(step, thick)` `.trace(line)` `.at(a, b)` | the whole skin; a curve on it for trims and seals; a point and its normal |
| `.place(shape, a, b)` `.lift(points)` | sets a handle or badge on it; flat points to places on the skin |
| `dish(outline, [(inset, height), …], thick)` | trays, pans, lids, hub caps, lamp bowls |
| `folded(profile, length)` | angle irons, gutters, shelves |

**Rubber, cloth and wire**

| helper | makes |
|---|---|
| `hose(curve, r, flatten, kinks, ends, ribs)` | a hose that goes flat in tight bends and swells at its `ends` |
| `belt_on(pulleys, width)` `belt(curve)` | a belt round pulleys `(x, y, r)`, or along any closed curve; `cogs`, `kind` |
| `cable(points, r, sag)` `loom(curve, colours)` | a hanging wire; a taped bundle of them |
| `spring(r, height, turns, wire)` `chain(curve, link)` | a coil spring; welded links |
| `tyre(r, width, rim, tread)` `cushion(w, d, h, tufts)` | a tyre (`press` gives it weight); a stuffed seat |
| `rag(w, d, on, folds)` | a cloth thrown down round the origin, over whatever `on` is; ready to use |
| `Cloth(w, d)` `.fold` `.pin` `.pinch` `.crumple` `.drop(on)` `.shape(hem, fray)` | the same by hand: jackets on hooks, curtains, sacks; `.move` and `.turn` first |

**Fixings and letters.** One size up from real (×1.33), so that they can be read and clicked.

| helper | makes |
|---|---|
| `bolt(size, length, head)` | `hex`, `slot`, `cross`, `dome`, `allen`, `wing`; standing, head up |
| `nut(size)` `washer_of(size, spring)` `rivet(r)` `split_pin(r, wide)` | lying on `y = 0` |
| `thread(r, length)` `hose_clip(r, width)` `hinge(length, open)` | a spiral thread; a worm-drive clip; two leaves on a pin |
| `bolt_circle(r, count, size)` `studs(shape, places)` | many at once, each turned its own way |
| `weld(curve)` `seam(curve)` | a hand-laid bead; big hand stitches |
| `text(words, size, depth, font, style)` | style `raised`, `flat` or `cutter` (then `sign.cut(letters)`); font `plate`, `slab`, `brush` or `badge`, all with ğ ı İ ş |
| `wrap(shape, r)` | lays flat letters round a cylinder |

**Lines.** A `Curve` runs in space, an outline is a flat array of points.

| helper | gives |
|---|---|
| `spline(points, closed)` `path(points, bend)` | a soft line like a hose; straight runs with bends like a brake pipe |
| `circle(r)` `helix(r, height, turns)` `hang(a, b, sag)` `belt_line(pulleys)` | more curves |
| `.at(t)` `.tangent(t)` `.frames(t)` `.stations(step)` `.part(a, b)` `.place(shape, t, roll)` | along a curve, 0 to 1; `place` threads a clip onto a hose |
| `.move` `.turn` `.flip` `.back` `.copy` `.wobble` | change it; `back` walks it the other way |
| `rect(w, h, r)` `disc(r)` `stadium(l, w)` `star(r, inner, points)` `lug(circles)` `rounded(points, r)` | flat outlines, also for holes |

**Shaping a `Shape`**

| helper | does |
|---|---|
| `move` `turn` `turn_about` `aim` `scale` `transform` | `aim` points its +Y somewhere |
| `flip` `mirror` `centre` `stand` `copy` `join(a, b, …)` | `flip` gives the other side, `mirror` both; `join` doesn't weld |
| `cut(tool, r)` `fuse(tool, r)` `keep(tool, r)` `trim(shape, at, normal)` | cuts, with rounded edges where they meet |
| `bevel(r)` `smooth(degrees)` `thicken(t)` `simplify(share)` | round edges; where edges show; give a skin a back; fewer triangles |
| `bend(degrees, along, towards)` `twist` `taper` `sag` `warp(f)` | big, slow changes of form |
| `wobble` `crumple` `dent(at, r, depth)` `chip(count, size)` | small damage; `dent` needs points there |
| `dense(step)` `slice(axis, places)` `subdivide` | more points, for dents and hand-painted masks |
| `press(y, bulge)` `rest(on)` | weight: flattened on the ground; lowered until it lies on another shape |
| `low` `high` `size` `point_normals()` `face_normals()` `face_centres()` `face_vectors()` | to measure |
| `project(grain)` `unwrap()` | new detail coordinates, `grain` along the wood; `uv1` for painted pictures |
| `Shape.grid(points)` `Shape.from_faces(v, faces)` | your own skin, when nothing else will do |

**Surface and wear**

| helper | does |
|---|---|
| `.material(name, colour, shine, glow, clean, strokes, where)` | what faces are made of; `where(p, n)` or a mask picks them |
| `.paint('bare' / 'dirt' / 'wet' / 'open', mask)` | wear by hand, on top of what comes by itself |
| `.wear(bare, dirt)` `pack.finish(ground, wear, dust, grime, neighbours)` | how much comes by itself: per shape, per pack |
| `near(at, r)` `along(curve, r)` `between(axis, low, high)` `facing(way)` `patchy(size, amount)` | masks; combine with `*`, `+`, `~` |
| `noise(p, size)` `noise3` `chance(kind, …)` | repeatable chance for your own forms |

**Cheap ones, for packs with hundreds of things.** `from lib.lean import …`. A real thread on a bolt costs 600 triangles, these about 50. From arm's length you can't tell; for the one bolt that fills the screen take `bolt`. The engine bay (`cars/keklik/bay.py`) and the corner room are made with them.

| helper | makes |
|---|---|
| `hexed(size, length, colour, washer)` `nutted(size)` `slotted(size, length, cross)` | a bolt; a nut the stud looks through; a screw. Seat at the origin, head up |
| `stud(size, tall)` `threaded(size, length)` `clipped(r, width)` | what a nut goes on; only the thread; a worm-drive clip |
| `prism(outline, [(size, height), …])` `six(flats)` | an outline drawn up through several sizes; a six-sided one |
| `bar(a, b, r, r2)` `peg(a, b, r)` | a round rod between two points, with or without neat ends |
| `wire(points, r)` `links(line, long, r)` `limb(points, sizes)` | bent wire or cable; a chain; a handle or sleeve that swells and narrows |
| `brick(x, y, z, r, cuts, open_)` `cut_out(outline, thick, r, holes)` | a box and a plate whose edges are taken off once; `open_=('-y',)` leaves a hidden side out |
| `face(outline, y)` `ink(words, size)` | only the upper side of a drawing or of letters: paint, paper, print |
| `stroke(points, wide)` `jagged(at, w, h, seed)` | outlines of a chalk line, of something that broke off |
| `faced(outline, y, cut_out)` `bore(r, deep)` `holes(places, r, aim)` `crust(curve, r)` | a machined face on a casting; the mouth of a passage; threaded holes; dried water |
| `seen(side, points)` `upright(thing, side, at)` | draw a plate as you see it in the car from `-z` or `x`, without thinking about mirrored axes |
| `Kit(pack, at)` `.add` `.bolt` `.bolts` | puts a group of parts into a pack that were modelled in their place, bolts numbered |
| `Thing(shape, name=part, …)` `put(pack, name, thing, parent, at, turn)` | a thing of several nodes: a jar and its glass, a radio and its knob |

**Many, moving, and the pack**

| helper | does |
|---|---|
| `row` `circle_of` `grid_of` `scatter` | copies that never stand quite evenly; give a function to vary them |
| `Skeleton(name, up)` `.bone` `.chain(names, points)` `.pose(name, bone=degrees)` `.turns(pose)` | positive degrees about x curl away from `up` |
| `.bind(shape, only, tight)` `.fix(shape, bone)` `.follow(shape, skin)` | skin; a hat on a head; a nail or button on skin. Then `pack.add(…, skin=bones)` |
| `pack.add(name, shape, at, turn, aim, pivot, parent, draw, lods, touch, allow, …)` | `pivot`: already in place, turn about here. Anything unknown becomes a property for the game |
| `pack.again(name, like, at, turn)` | the same mesh once more, for free |
| `pack.lods(names, shares)` `pack.find(name)` | simpler copies for many nodes; a node by its name |

Corners are shaded by themselves (`finish.shade`): measured across the surface you can see, not only at its points, so nothing hidden behind a lamp or a badge darkens the panel around it. There's no need to cut a panel open behind a part.

## What makes it look handmade

- **Start with the outline.** If the clay view from the side doesn't make you smile, no detail will help.
- **Exaggerate a little:** thicker rims, fatter hoses, bigger bolts. Real proportions look thin and dead.
- **Use what the maker would have used.** Pressed: `dish`, `panel`. Cast: `lump` with machined faces cut into it. Turned: `lathe`. A `box` is hardly ever the answer.
- **Everything is held by something.** Bolts, clips, brackets, stitches, a weld. That is what people like to look at.
- **Give it weight:** `rest`, `press`, a sagging cable, a rag over the rim.
- **One story per thing.** The thumb polished the handle, oil ran down one side, one bolt is newer. Paint that with a mask, and turn the wear that comes by itself down.
- **Break the row:** one tin turned, one tile missing, one clip at an odd angle.

## Common mistakes

- **Dents and painted masks don't show:** they live in the points. Call `dense(step)` first, about a third of the radius.
- **Too many triangles:** `--details` lists them. Small text costs the most (`fine=0.5`, `style='flat'`), then `dense`. For repeated things use `again`, not `join`.
- **`flipped` faces:** an outline of a `lathe` listed from the top down, or a `Shape.grid` with rows and columns swapped.
- **A part leaves its place when it comes off:** use `pivot=`, or model it round the origin and say `at=`.
- **`floating` hints:** let parts go two tenths of a millimetre into each other, or call `rest`.
- **Parts inside each other:** `python assets-src/hits.py <pack>` lists what sticks into what, how deep and where; with `--between` it looks at two packs together. Go through the list before you report: seats, plugs and gaskets belong there, a hose in a cover doesn't.
- **Letters covered in dirt:** `material(…, clean=True)`.
- **A mirrored shape reads backwards:** mirror first, add text and bolts afterwards.
- **Slow:** a `lump` costs a second or two, cloth about one. Model once, use `copy` and `again`.
