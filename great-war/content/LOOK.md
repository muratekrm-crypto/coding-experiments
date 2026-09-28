# Look development brief — the films of "The Great War, Month by Month"

Every chapter of the site has a short animated film (60–100 s, subtitles, no sound)
rendered live in the browser with three.js (r170, `js/vendor/three.module.min.js`).
The client asked for the look of DC's 2026 animated *Batman: Knightfall* films:
**stylised, high quality, dark, gothic, heavily inked, but realistic in proportion and
period detail**. Anything that looks cheap, toy-like, empty or garish must be redone.

## 1. The look

* **Ink and shadow.** Big shapes of solid black; light that carves forms. The ink material
  (`inkMaterial()` in `js/film/ink.js`, cached helper `M(key, opts)` in `props.js`) already
  posterises light into bands, lays hand-drawn hatching in the half-tones, turns deep shadow
  to black and draws outlines in post. Your job is to give it good shapes, good surfaces
  and good light to work with.
* **Silhouette first.** Every object must read as a clear, correct silhouette at a glance:
  a dreadnought's tripod mast and turrets, a Mark IV's rhomboid, a minaret, a Brodie helmet.
  Research the real object's proportions (you know them well) and build them accurately.
* **Detail where the eye goes.** Real period objects have trim, rivets, mouldings, panels,
  frames, cables, grime. Add them with geometry at a scale that survives the outline pass
  (≥ 2–3 cm features near camera; bigger far away) and with surface patterns
  (`pattern: planks | bricks | stone | panels | wallpaper | tiles | plaster | hair | curl`).
* **Depth and atmosphere.** Build scenes in layers: dark foreground elements, a lit middle
  ground, a hazier background. Use fog (the exterior rigs set `FogExp2`), smoke, dust, rain,
  searchlights, light shafts (`lightBeam()` in `rooms.js`), glow (`glowMaterial()`).
* **Palette.** Restrained and desaturated (the grades in `grades.js` already desaturate):
  earth, stone, slate and khaki, cool blue shadows, warm lamp and fire light. Strong colour
  only as an accent (a flag, a fez, fire, a red carpet). Never garish, never cartoon-bright.
* **Scale and realism.** Metres everywhere. A man is 1.76 m; a door 2.1–2.4 m; a room storey
  3.5–5 m; a dreadnought ~160–190 m long; a Mark IV 8 m; a Fokker wingspan ~7 m. No toy scale.
* **Empty is cheap.** A bare room, a flat plain, a lone box on the sea all look cheap.
  Dress sets with what would be there (furniture, papers, crates, carts, telegraph poles,
  trees, debris, rigging, crowds as silhouettes), always in service of the composition.

## 2. How it works

* A film is a JSON script (`data/films/<id>.json`): shots with a `set` (type + options),
  `actors`, `props`, `fx`, `cam`, subtitles. `js/film/director.js` builds a shot:
  `SETS[type](setSpec, ctx)` returns `{ group, update?, background?, fog?, groundY?,
  anchors?, grade?, rimDir?, rimColor?, rimAmt?, shadowCut?, raysAt?, fx?, camBounds? }`;
  `PROPS[type](propSpec, ctx)` returns `{ object, update?(t, ctx), focus?, seatParent? }`.
* Everything animated is a **pure function of time** `t` (seconds since the shot started):
  no simulation state, no `Math.random()` (use `rng(seed)` from `util.js`), so any frame can
  be rendered directly. `update(t)` must set state from `t` alone.
* The director meters the light on the subject and scales exposure; it adds fill light if
  the shadows are too dark for the time of day. Sets still need sensible key lights.
* Performance: the films must run on ordinary laptops. Keep a shot under ~1.5 M triangles
  and a few hundred draw calls. Use `InstancedMesh` for repeats (windows, bricks, sandbags,
  trees, rivets), merge static geometry (`merge()` from `figures.js`), cache geometry with
  `cached(key, fn)`, share materials through `M(key, opts)`. Shadow-casting lights: at most
  one or two per shot.
* Materials: `M(key, { color, roughness, metalness, pattern, patScale, hatch, hatchAmt,
  ink, rim, lineW, poster, paint, grime, side, flat })`. `lineW` scales the outline weight of
  creases for that material (0.3 fine, 1 normal, 1.5 bold). Emissive things (lamps, fires,
  windows at night, sky glows) use `glowMaterial(color, intensity, opts)`; put pure glow
  planes and volumetric effects on layer 1 (`mesh.layers.set(1)`) so they get no outline.

## 3. Quality control

1. Make a test film for your area, e.g. `data/films/look-naval.json`, with 6–12 short shots
   (3 s each) that cover your set types and props at the distances and angles the films will
   use: establishing wide, medium, close detail, day/dusk/night, weather.
2. The static server is at `http://localhost:8765/` (restart with
   `node tools/serve.mjs 8765 &` from `great-war/` if it is down). Render a contact sheet:
   `node tools/shot.mjs "http://localhost:8765/tools/qa/sheet.html?id=look-naval&cols=3&w=560&t=1.5,4.5,7.5" /tmp/…/sheet.png 1700 700 "window.done===true" 600000`
   (`t` = the times to grab, one per shot; the renderer is software WebGL, so be patient
   and keep sheets small). Then look at the PNG with the Read tool.
3. Judge it honestly against section 1. Fix, re-render, repeat until nothing looks cheap.
   Compare with how the real place or object looked in 1914–1918.
4. Keep existing option names working (films are being written against them). You may add
   options; document every option of your sets/props in a comment block at the top of the
   function.

## 4. Rules

* Edit only the files you own (listed in your assignment). Do not edit the shared core:
  `ink.js`, `post.js`, `director.js`, `engine.js`, `figures.js`, `body.js`, `face.js`,
  `anatomy.js`, `skeleton.js`, `sdf.js`, `util.js`, `fx.js`, `grades.js`, `sets.js`,
  `rig.js`, `crowd.js`. If you need a change there, describe it precisely in your report.
* No external assets, no network downloads: everything is procedural code and canvas
  textures. No new dependencies.
* Do not commit or push. Do not touch `data/months/`.
* Finish with a short report: what you improved, new options, anything you need from the core.
