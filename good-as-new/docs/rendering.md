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
| Tea, oil, puddles | `materials.liquid({ murk, stir })`; depth in `mask.x` |
| Stains, letters | `materials.decal({ ink, lightmap })` on a bit of mesh with an attribute `ink`; the sheet `tex/decal/marks.webp` has eight |
| The same thing often | `new Many(geometry, material, room, book)`, then `put(matrix, slots)` |
| Leaning in | `stage.lens.lean` 0..1 and `stage.lens.focus` in metres |
| Hand lamp | `stage.lamp`: `on`, `at`, `to`, `strength`, `angle` |
| A cut to another camera | `stage.blink()`, or the eye takes a second to get used to the light |
| A wall or a cupboard changed | `stage.touch()`; `settle()` also finishes reflections at once (loading screens, tests) |

Share materials: every `set()` with options of its own is one more call. `materials.count` tells how many live. Dispose what you made; `Place`, `Many` and materials all have `dispose()`.

**Attributes** (architecture, section 4): `mat` is u8×4 and *not* normalised: craft, colour, shine (128 is neutral), flags. `mask` is u8×4 normalised: open, bare, dirt, oil. V of `uv` runs along the grain, in metres. Colours are numbered in the order in which `style.md` lists them, slots from 240; a test compares the two.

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

Shadow maps are cheap if you say what stands still: `stage.join(object, { still: true })` for the building and everything merged. The sun's map draws those once and from then on only copies them, every frame while `stage.moving` is true and the sun shines, and draws what may move on top. The hand lamp's map can't be kept, so big still meshes are cut into cells of two metres and only those in the beam are drawn, on `low` only up to 3.5 m away. With everything moving, `low` takes 318,000 triangles in the sun and 270,000 to 330,000 leaning in with the lamp. From afar the lamp still costs 460,000 there, because the rack of samples and the car stand in its beam: the game needs coarser models on `low`. After you change something still, call `stage.touch()`. Set `moving` to false while nothing that throws a shadow moves. Reflections are refreshed one face per frame after a change; mark only big things as `mirrored`, small ones cost much there and nobody misses them.

## Light

Four baked components, stored without colour or strength: `door` (sky through door and windows), `bounce` (sun off floor and ground), `tubes` (electric light), `fire` (stove; outdoors the street lamps). A light state (`daylight.ts`) gives each a colour and a strength, indoors and outdoors apart, plus sun, sky, haze, wetness, exposure (indoors and outdoors: the eye adapts) and grade. There are `morning`, `noon`, `rain`, `evening` and `lamp`; everything between is `mixDaylight`. The unit is the brightness of a white matt sheet: about 1 from a noon sky, 5 from the sun.

A `Place` is a box of its own light: a volume, a reflection cube and the box the reflections are corrected for. At a wall with an opening, `low`/`high` end at its outer face and light fades over the last `fade` metres; at closed walls put them a metre further out. `stage.room` is where you are, `stage.outside` what lies around it (at first an endless, evenly lit street). In a car the room is its cabin and the outside is the shop.

## Files the baker writes (task 0.12)

`<name>.json`, metres in world coordinates:

```json
{ "volume": { "file": "room-volume.webp", "low": [-2.85, 0.08, -2.35], "size": [5.7, 3, 5.2], "cells": [22, 13, 20], "reach": [1, 1, 1, 1] },
  "maps": { "room": { "file": "room.webp", "reach": [1, 1, 1, 1] } } }
```

All data pictures are **grey** webp files of four equal tiles, first component top left, then top right, bottom left, bottom right. Colour pictures would mix the channels when compressed. Order: door, bounce, tubes, fire.

- **Lightmap** (`uv1`, V downwards in the picture, lossy, quality 88): tile *k* holds `255 · sqrt(light / reach[k])`. Light is that of a white sheet, bounces included, for a component of strength 1. Take `reach` from the brightest 1.5 % and cut the rest. Leave 2 pixels between charts and fill them.
- **Volume** (lossless): tiles are R, G, B, A of a texture `cells.x` wide and `cells.y · cells.z · 4` high; rows run over y, then z, then component. A is `255 · sqrt(level / reach[k])`, where `level` is the average light from all around. RGB is `127.5 + 127.5 · M / level`, with `M` the average of light times direction towards it. `low` is the middle of the first cell, `size` the way to the last one's. Cells inside of things, or squeezed in below a shelf, take over the nearest good one.
- **Corners** go into `mask.x` of the vertices. Leave out what lies flat on a floor.

`src/bench/room/bake.ts` is a small baker for the bench room, about five minutes; `assets-src/textures/light.py` packs its result:

```sh
node src/bench/room/bake.ts /tmp/bake && python3 assets-src/textures/light.py /tmp/bake public/bench/light
```

It has to run again after every change to `src/bench/room/`; the page says so if the number of vertices is different.

**Craft pictures:** `python3 assets-src/textures/build.py [names] [--sheet out.png]` writes 512² pictures (tiles: slope along U, slope along V, roughness, tone) with 8 pixels of wrapped edge, and `craft.json` with metres per tile and steepest slope. 27 pictures serve 32 crafts, a 28th the dirt; `craft.ts` says how each is used.

## A look

`stage.setLook(look)` changes everything while running; `look.ts` documents the fields: another picture folder, palette, numbers of single crafts, lens, film curve, a bend to every grade, and three pieces of GLSL.

| Piece | May call |
|---|---|
| `void lookSurface(inout Surface s)` | everything in `Surface` (`glsl/surface.ts`), `uCraft`, `uGrimeLayer` |
| `vec3 lookShade(Surface s)` | `photographed(s)`, or its parts: `bakedLight(s, freely)`, `mainLight(clearly)`, `sunlit(s.pos, s.plain, s.inside)`, `lampLight(pos, to, distance)`, `lamplit(pos, plain, to, distance)`, `addLight(sum, s, to, light, lit)`, `surroundings(pos, direction, rough, s.inside)`, `highlight(…)`, `fresnel(x)` |
| `vec3 lookFinish(vec3 colour, vec2 uv)` | `seen(uv)`, `noise(p)`; with `outlines: true` also `uShape` (normal, material number) and `uDepth` with `metres(d)` |

Colours of light are linear and before exposure in the first two pieces, and 0..1 as displayed in the last.
