# Rendering

One `Stage` (`src/world/render/stage.ts`) holds the scene, lights it and draws it. Look at it in `bench/room.html`: 1 to 5 change the light, Q the quality, drag and WASD to walk.

## Put something on screen

```ts
const stage = new Stage(canvas, { quality: 'high', autoScale: true });
stage.resize(innerWidth, innerHeight, devicePixelRatio);
await stage.load();                                                // the craft pictures

const baked = await loadBaked(stage.pictures, 'assets/light/', 'shop');
stage.room = new Place('room', { low, high, mirrorAt, mirrorBox }, baked.volume);

// Still things of a region become one mesh, one call. Slot colours are written into the vertices.
const shop = new Mesh(mergeStill([{ geometry, matrix, slots }], stage.book), stage.materials.set({ lightmap: baked.maps.get('room') }));
stage.join(shop, { casts: true, mirrored: true });                 // throws shadows, is seen in chrome (walls, benches)
stage.regions?.put('shop', shop);                                  // drawn only while its region is in view

// Moving things keep their own colours and dirt.
const paint = stage.materials.set({ slots: { paint_a: 'tomato' }, grime: { dust: 0.2 } });
stage.join(new Mesh(bodyGeometry, paint));
stage.shades.add({ object: car, at: [0, 0.6, 0], half: [0.4, 0, 1.4], radius: 0.45 }); // darkens the floor below it

stage.light = mixDaylight(DAYLIGHT.morning, DAYLIGHT.noon, 0.3);
stage.draw(dt);                                                    // once per frame, camera is stage.camera
```

| Need | Use |
|---|---|
| Anything solid | `materials.set()`: craft, colour and masks come with the vertices. Options: `slots`, `lightmap`, `still` (gets darker next to moving things), `grime`, `grimeMap`, `glow`, `twoSided` |
| Panes, jars | `materials.glass({ tint, clean })` |
| Tea, oil, puddles | `materials.liquid({ murk, stir, dye })`; depth in `mask.x`. `dye: 1` for coolant, or nobody finds the leak in the shade |
| Stains, letters | `materials.decal({ ink, lightmap })` on a bit of mesh with an attribute `ink`; the sheet `tex/decal/marks.webp` has eight |
| The same thing often | `new Many(geometry, material, room, book)`, then `put(matrix, slots)` |
| Leaning in | `stage.lens.lean` 0..1 and `stage.lens.focus` in metres. From 0.35 on the eye also gets used to the light there, within half a second: `Look.eye` says to what and how much of the way (`render/eye.ts`) |
| Hand lamp | `stage.lamp`: `on`, `at`, `to`, `strength`, `angle` |
| A cut to another camera | `stage.blink()`, or the eye takes a second to get used to the light |
| How bright it is somewhere | `place.volume.levels(point)`: the four baked components, on the processor |
| A wall or a cupboard changed | `stage.touch()`; `settle()` also finishes reflections at once (loading screens, tests) |
| The first picture, while the loading paper is still up | `await stage.prepare((share) => …)`, then `settle()`: all programs are translated side by side, and the page goes on moving meanwhile. What comes later with a program of its own (steam, glass, letters) has to be in the scene by then, `visible` or not, or the game stands still when it first appears |

Share materials: every `set()` with options of its own is one more call. `materials.count` tells how many live. Dispose what you made; `Place`, `Many` and materials all have `dispose()`.

**Attributes** (architecture, section 4): `mat` is u8×4 and *not* normalised: craft, colour, shine (128 is neutral), flags. `mask` is u8×4 normalised: open, bare, dirt, oil. V of `uv` runs along the grain, in metres. Colours are numbered in the order in which `style.md` lists them, slots from 240; a test compares the two.

## Models

A pack becomes things in the scene through `src/world/render/model.ts`. One `Models` per stage loads every pack once; its `Mould` holds what all copies share, a `Model` is one copy and an ordinary `Object3D`.

```ts
const models = new Models(stage.materials, stage.book);
const keklik = await models.load('keklik_body');                   // assets/packs/keklik_body.wasm
const car = keklik.make({ slots: { paint_a: 'cream' }, grime: { dust: 0.2 } });
car.bundle(['slot:wiper_l']);                                      // 200 parts become a few calls
stage.join(car);
```

| Need | Use |
|---|---|
| A node by its name | `car.find('slot:alternator')`, an `Object3D` to move, turn, or hang elsewhere. Its properties are in `userData` and `car.props(name)`; `car.meshOf(name)` is what it draws |
| What a ray hit | `car.nameOf(hit.object)` |
| Another colour, dirt | `car.slots = {…}`, `car.grime = {…}`. Only copies that ask get materials of their own |
| Bones | `man.pose('listening', 0.7)`. Poses add up, each as its difference to how the pack was modelled: let a pair go over into each other with weights that sum to 1, and put `blink` on top. Bones no pose touches are yours, and may be turned by hand |
| Fewer calls | `bundle(apart)` after everything stands where it belongs. Doors, bones and whatever `spins`, `swings` or `slides` stay apart by themselves, `apart` names more. `free('slot:battery')` takes a part out to be moved, `settle` puts it back. Both cost next to nothing |
| Simpler copies far away | `car.refine(camera, pixelsHigh, stage.quality)` after the camera moved |
| Places to lean in | `docksOf(car)` from `world/camera/docks.ts` |
| Merge with the still set | `mould.still((name, above) => above.includes('still'), matrix)` gives what `mergeStill` takes, `mould.levels(part.node)` the copies for a `Bunch`; `Seams` puts it in the lightmap ("Files the baker writes") |
| Glass, liquid, decal | The pack says so (`draw=`). Properties `tint`, `clean`, `murk`, `stir`, `dye`, `part`, `fading` on the node set them; decals need `models.ink` and `uv1` as their place in the sheet |

`dispose()` a copy to give back its materials and bone textures; `models.dispose()` lets go of the packs.

## Keeping pace

With `autoScale` a stage measures how long its pictures take (`stage.pace`, `src/world/render/pace.ts`) and draws with fewer pixels when that is too long, down to `QUALITY[…].smallest`. When that isn't enough it *wishes* for a simpler quality. The stage never grants that by itself: `setQuality` lets the last picture stand still until the new programs are there (seconds), so the app does it at a moment nobody minds, and until then takes even more pixels away. If nothing helps, because the display itself is slow or the processor is, everything comes back. Behind the title it wants something in hand, since there is more to draw under a bonnet.

While `stage.changing` is true nothing is drawn: let the world wait as well. What was found out about a computer is remembered apart from the settings (`src/app/computer.ts`), once two starts have said the same, and until the next version of the game. Whoever chooses a quality by hand gets exactly that one.

`tests/render/pace.test.ts` has a dozen computers to try a change of the rule on.

## What it costs

The bench room at 1920×1080, `wide` (the most expensive view; limits in brackets):

| | low | medium | high |
|---|---|---|---|
| Calls | 21 (200) | 23 | 25 (300) |
| Triangles | 268,000 (350,000) | 268,000 | 268,000 (700,000) |
| Textures and targets | 40 MB (120) | 90 MB | 99 MB, 107 leaning in (220) |
| Craft pictures, reflections | 256², 64² | 512², 128² | 512², 256² |
| Left out | depth of field, close-up grain, shadows that soften with distance | close-up grain | |

Some frames cost more. One that refreshes a side of a reflection draws everything `mirrored` again, here up to 70,000 triangles. At 2560×1440 `high` takes 134 MB.

Things that stand still cost next to nothing between two pictures, and nobody has to say so: `src/world/render/still.ts` remembers what every place was made from, and `scene.updateMatrixWorld(false)`, which the stage calls in every picture, passes over whatever hasn't moved. The same call without a word (`object.updateMatrixWorld()`) works out all of it anew, as three.js always did, so say `false` in anything that runs every frame.

Shadow maps are cheap if you say what stands still: `stage.join(object, { still: true })` for the building and everything merged. The sun's map draws those once and from then on only copies them, every frame while `stage.moving` is true and the sun shines, and draws what may move on top. The hand lamp's map can't be kept, so big still meshes are cut into cells of two metres and only those in the beam are drawn, on `low` only up to 3.5 m away. After you change something still, call `stage.touch()`. Set `moving` to false while nothing that throws a shadow moves. On `medium` and `high` an edge grows soft with the distance between a thing and its shadow (`shadows.ts`, `softness`): the beam of the roof lies on the floor like a cloud, a bolt's shadow stays sharp. Wide edges are read from a second map of half the size, which costs 12 MB. Reflections are refreshed one face per frame after a change; mark only big things as `mirrored`, small ones cost much there and nobody misses them.

### Coarser copies

The corner of `bench/look.html` with the engine running, thousands of triangles / calls, with the first packs as they are and with copies in them as below:

| `low`, 1920×1080 | morning | evening, bulb under the bonnet | lamp in the hand |
|---|---|---|---|
| `wide` as it is | 355 / 98 | **511** / 159 | **511** / 159 |
| `wide` with copies | 206 / 98 | 292 / 153 | 292 / 153 |
| `bay` with copies | 238 / 100 | 324 / 155 | 324 / 155 |
| `lean` as it is | 303 / 76 | **459** / 147 | **528** / 204 |
| `lean` with copies | 191 / 72 | 277 / 127 | 308 / 187 |

`low` has 350,000 triangles for everything, shadows and reflections included, and the finest engine alone will be half of that. So every model brings two coarser copies of all it has above 150 triangles: `lods=(…)` when a part is added, or `pack.lods('*', …)` before writing.

| Model | Finest | First copy | Second copy |
|---|---|---|---|
| Engine and bay | 160,000 | 70,000, at most **2 mm** off | 25,000, at most **6 mm** off |
| Body of a car, closed or open | 60,000 | 27,000, 2 mm | 10,000, 6 mm |
| Shop, everything in it | 130,000 | 55,000, 3 mm | 20,000, 10 mm |
| Somebody | 28,000 | 12,000, 2 mm | 4,000, 6 mm |
| A hand | 11,000 | 5,000, 1 mm | none |

Where they are drawn, on a screen 1080 pixels high with `fov` 50:

| | low | medium | high |
|---|---|---|---|
| Pixels a copy may be off | 4 | 1.5 | 0.8 |
| 2 mm off, from | 0.6 m: leaning in | 1.5 m | 2.9 m |
| 6 mm off, from | 1.7 m | 4.6 m | 8.7 m |
| Copy that throws the shadow, at most off | 6 mm | 4 mm | 3 mm |

- **Millimetres decide, not shares.** Every part of a bundle is chosen for itself, by the `error` in the pack and by how near its box is to the eye. A copy at 45 % that is 5 mm off is of no use near by: take 60 %, and if that is no good, none. Bolts and clips under 150 triangles need none, but two hundred of them are 17,000 triangles: make them plain from the start.
- A copy keeps what is read: letters, numbers, the marks on a pulley. What shows a fault is a node of its own, without copies.
- Nothing has to be done for shadows. A coarser copy throws them wherever nobody can tell (`render/thrower.ts`).
- What has its light in a lightmap can't change its shape and is drawn as it is (`mergeStill`): keep it plain. All other furniture of a region goes into a `Bunch` (`render/bunch.ts`): one call like merged things, but each part with its copies. `src/bench/corner.ts` does it with everything loose in the room; call its `refine` where you call those of the models.

## Light

Four baked components, stored without colour or strength: `door` (sky through door and windows), `bounce` (sun off floor and ground), `tubes` (electric light), `fire` (stove; outdoors the street lamps). A light state (`daylight.ts`) gives each a colour and a strength, indoors and outdoors apart, plus sun, sky, haze, wetness, exposure (indoors and outdoors: the eye adapts) and grade. There are `morning`, `noon`, `afternoon`, `evening`, `rain`, `fog`, `snow` and `lamp` (what each is for: `style.md`, 4); everything between is `mixDaylight`, and a clock that goes on should be seen in it: the one-bolt build goes a third of the way from morning to noon between eight and half past eleven (`lightAt` in `onebolt.ts`), which is enough to tell one car's hour from the next. The unit is the brightness of a white matt sheet: about 1 from a noon sky, 5 from the sun.

A `Place` is a box of its own light: a volume, a reflection cube and the box the reflections are corrected for. At a wall with an opening, `low`/`high` end at its outer face and light fades over the last `fade` metres; at closed walls put them a metre further out. `opening` is its big door: the sun's beam hangs in it, and people get a rim of light from it. `stage.room` is where you are, `stage.outside` what lies around it (at first an endless, evenly lit street). In a car the room is its cabin and the outside is the shop.

## Sounds one can see

Bits of paper that pop out of the metal, Sabri's Scribbler and a glass of tea (`src/world/fx/paper.ts`, `src/hands/scribbler.ts`, `src/world/fx/tea.ts`). They know the noises in `signals(run)` and nothing about causes. Try them: `/bench/seen.html`; `src/bench/seen.ts` has every call below in its place.

**Once for a car**, before `stage.prepare`, or the game stands still when the first shape appears:

```ts
await sparing;                                                     // src/world/fx/sparse.ts, once for the game
const hull = hullOf(models);                                       // once for a model of car: where its skin is. Half a second, so behind the loading paper
const paper = new PaperSounds(stage, run, hull);                   // joins the stage by itself. `null` for run: nobody is there yet
const box = new Scribbler(stage.materials, tools, run);            // tools: a copy of the pack `tools`
const tea = new Tea(stage.materials, tools, run.spec.engine.cylinders);
stage.join(box.root); stage.join(tea.root);
```

**In every frame**, after the machine has moved on and the car stands where it stands in this picture:

```ts
const now = signals(run);
paper.step(dt, now, view.root.matrixWorld, camera.position, view.isOpen('bonnet') < 0.3);
box.sparse = tea.sparse = stage.quality === 'low';                 // costs nothing while nothing changes
box.step(dt, now, run.car.heat.engine);
tea.step(dt, now);
```

**When something happens:**

| | |
|---|---|
| A setting has changed (`changed` of the `Ui`, also once at the start) | `paper.how = paperHow(settings)` from `src/ui/settings.ts`: *Sounds as paper* and *Larger paper sounds* |
| Another car, or this one leaves | `paper.meets(run)`, or `null` when nobody comes: what was in the air is gone. `box.dispose()` and a new one, `save()` before and `load()` after. The tea can stay as long as the engine has as many cylinders |
| The rod stands on something, or is in the air | `box.rod = 'alternator'` or `null`, and `box.hold(tail, away)` for the cable, `box.hold(null)` when it is back in its clip |
| A hand turns the crank, a strip is torn | `box.cranking = 1`, `box.tear(day)`: plain data, `new Sheet(materials, strip)` shows it anywhere |
| What one hears of the box in this frame | `box.cues`, after `step` |
| Somebody drinks, a door is shut, the glass stands on the bench | `tea.level`, `tea.jolt(1)`, `tea.shaken = 0.1` |

**In the shop** (`docs/app.md`) the paper is a part of its own, `src/world/scenes/shop/seen.ts`: two lots that change cars. The setting comes as `shop.sounds`. The tea belongs to the hands (`src/hands/verbs/feel/tea.ts`): there is one on whichever side somebody leans in. Nobody has the Scribbler there yet; whoever puts it in keeps `box.save()` in `keep`, does `box.load()` in `stand`, and everything else in `step`, not in `view`: `cars.bay` has been brought up to date by then, and behind a screen time stands still for paper, too. `src/app/paper-sounds.ts` is something else: what the papers of the interface sound like.

All the paper in the air is two draw calls. On `low`, box and tea with their shadows are 4,900 triangles together instead of 25,600 (`sparse.ts`; a test holds them under 5,000): only the box and the glass throw a shadow there, each a simple one. The rod is another node of the pack and goes by `tools.refine`.

White paper that was just torn is the whitest thing in the bay: on the side it turns to the eye it has at least the light of the room beside the car (`TORN` in `sheets.ts`). That is a least and no glow, so it never outshines a cloth in the sun or under a lamp.

## Files the baker writes

A scene script per set, `assets-src/light/<name>.py`, says which packs stand where, which lamps there are, what they give to which component, and how many pixels a metre of what gets. `assets-src/light/corner.py` is the one to copy.

```sh
python assets-src/light/corner.py --draft     # a few minutes, coarse
python assets-src/light/corner.py             # for the game: took 45 minutes on a crowded machine; let it run in the background
python assets-src/light/corner.py --check     # does the light still belong to the packs? Ends with 1 if not
```

Each lamp is a step of its own that takes a render slot and stays in `--work`; after a change to one lamp only that one runs again. The same packs and the same script give the same bytes.

- **Bake what stands still, and only that.** Cars, people, hands and whatever hangs on a hinge get `leave_out` or aren't named at all: they would leave their shade behind when they go. `Shades` gives them one that comes along. Things somebody may carry off can stay in the bake if they are small.
- **Pixels go where people look:** 50 to 60 a metre on floor and walls, 120 on a bench, 20 on a roof. A `sheet` draws a wall with all its tiles as one picture from the front; everything else is unwrapped piece by piece. What is smaller than half a metre, or thin, takes its light from the volume: nobody sees the difference, and a hundred slivers cost more than a wall.
- **Close the set.** `outside` puts up plates for the street and round the room, or the sky shines in through every joint. The live sun needs the same (`shell` in `src/bench/corner.ts`).
- **The sun itself isn't baked,** only what it throws off ground and walls.

In the game `model.ts` puts the unwrapping on the parts:

```ts
const [baked, seams] = await Promise.all([loadBaked(stage.pictures, 'assets/light/', 'corner'), Seams.load('assets/light/', 'corner')]);
const { lit, rest } = seams.sort(room.still());       // throws if a pack changed its shape since
const walls = new Mesh(mergeStill(lit, book), materials.set({ lightmap: baked.maps.get('corner') }));
const things = new Mesh(mergeStill(rest, book), materials.set({ still: true }));
seams.drawOn(floor, stain);                           // the same light for a decal that lies on a lit wall or floor
```

`<name>.json`, metres in world coordinates:

```json
{ "volume": { "file": "room-volume.webp", "low": [-2.85, 0.08, -2.35], "size": [5.7, 3, 5.2], "cells": [22, 13, 20], "reach": [1, 1, 1, 1] },
  "maps": { "room": { "file": "room.webp", "reach": [1, 1, 1, 1] } } }
```

All data pictures are **grey** webp files of four equal tiles, first component top left, then top right, bottom left, bottom right. Colour pictures would mix the channels when compressed. Order: door, bounce, tubes, fire.

- **Lightmap** (`uv1`, V downwards in the picture, lossy, quality 88): tile *k* holds `255 · sqrt(light / reach[k])`. Light is that of a white sheet, bounces included, for a component of strength 1. Take `reach` from the brightest 1.5 % and cut the rest. Leave 2 pixels between charts and fill them.
- **Volume** (lossless): tiles are R, G, B, A of a texture `cells.x` wide and `cells.y · cells.z · 4` high; rows run over y, then z, then component. A is `255 · sqrt(level / reach[k])`, where `level` is the average light from all around. RGB is `127.5 + 127.5 · M / level`, with `M` the average of light times direction towards it. `low` is the middle of the first cell, `size` the way to the last one's. Cells inside of things, or squeezed in below a shelf, take over the nearest good one.
- **Seams** (`<name>-seams.wasm`): a pack with a node `<pack>/<node>` at the place of every lit part. Its mesh says for each point which one of the real mesh it is (`position.x`) and where that lies in the lightmap (`uv1`), because a point on a seam lies in two places. Walls have `flat` instead: two rows of four numbers that turn a place in the world into `uv1`.
- **`from`** in the json: a number for the shape and colours of each pack, and whether it is a draft.
- **Corners** go into `mask.x` of the vertices. Leave out what lies flat on a floor.

The bench room isn't made of packs and has a small baker of its own, `src/bench/room/bake.ts`, about five minutes; `assets-src/textures/light.py` packs its result:

```sh
node src/bench/room/bake.ts /tmp/bake && python3 assets-src/textures/light.py /tmp/bake public/bench/light
```

It has to run again after every change to `src/bench/room/`; the page says so if the number of vertices is different.

**Craft pictures:** `python3 assets-src/textures/build.py [names] [--sheet out.png]` writes 512² pictures (tiles: slope along U, slope along V, roughness, tone) with 8 pixels of wrapped edge, and `craft.json` with metres per tile, steepest slope and average tone. 28 pictures serve 32 crafts, two more hold dirt and the marks of hands; `src/world/looks/crafts.ts` says how each is used. All 30 take 40 MB on `high`, 10 on `low`.

## A look

The look of the game is `src/world/looks/`, and every `Stage` has it: `crafts.ts` numbers, `surface.ts` what hands left behind, `shade.ts` light, `look.ts` lens and film. For a bench page `stage.setLook(look)` changes everything while running; `render/look.ts` documents the fields: picture folder, palette, the table of crafts, lens, the habit of the eye, film curve, a bend to every grade, and three pieces of GLSL.

| Piece | May call |
|---|---|
| `void lookSurface(inout Surface s)` | everything in `Surface` (`glsl/surface.ts`), `uCraft`, `uGrimeLayer` |
| `vec3 lookShade(Surface s)` | `photographed(s)`, or its parts: `bakedLight(s, freely)`, `mainLight(clearly)`, `sunlit(s.pos, s.plain, s.inside)`, `lampLight(pos, to, distance)`, `lamplit(pos, plain, to, distance)`, `addLight(sum, s, to, light, lit)`, `cornered(open, body)`, `roomIn(s, baked, freely)`, `throughClear(s, light, shine)`, `surroundings(pos, direction, rough, s.inside)`, `highlight(…)`, `fresnel(x)` |
| `vec3 lookFinish(vec3 colour, vec2 uv)` | `seen(uv)`, `noise(p)`; with `outlines: true` also `uShape` (normal, material number) and `uDepth` with `metres(d)` |

Colours of light are linear and before exposure in the first two pieces, and 0..1 as displayed in the last.
