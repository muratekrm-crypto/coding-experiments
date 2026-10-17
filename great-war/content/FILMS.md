# Film authoring guide — "The Great War, Month by Month"

Every chapter (`data/months/<id>.json`) has a storyboard in its `film` field: title, logline,
focus and 4–7 scenes, each with a setting, time, weather, a visual description, cast looks and
subtitle lines with sources. Your job is to turn that storyboard into a **film script**,
`data/films/<id>.json`, that the engine renders live in the browser as a 60–100 second animated
film with subtitles in English and Turkish and no sound.

Read `content/LOOK.md` first: it describes the look the client asked for (DC's *Batman:
Knightfall* animated films — dark, gothic, heavily inked, stylised but realistic) and how the
engine works. This guide is about **directing**: shots, actors, camera, timing, subtitles.

## 1. Rules that cannot bend

1. **No invented speech.** A character may only "say" (subtitle with `who` = a cast id) words
   that are in the storyboard with a `source` — a documented text, a memoir, or a reliably
   reported remark. Copy the wording exactly (you may shorten with "…" without changing the
   meaning). Put the source in the subtitle's `src` and in the film's `sources` list.
   Everything else is `narrator` (italic narration) or `caption` (typewriter text on screen:
   place, date, document quotations — also with `src` when quoting a document).
2. **Use the storyboard's lines.** You may split long lines, adjust timing and drop a line if
   the film runs long; do not add new factual claims. Turkish and English must say the same.
3. **Restraint.** No gore, no bodies in close-up, no depicted executions or massacres. Death is
   implied (a flash cut to black, a fallen silhouette far away, an empty helmet, smoke). The
   Sarajevo attack is never shown. The 1915 Armenian deportations, if they appear, are shown
   only through documents, empty roads, abandoned houses and calm narration from the chapter.
4. **Period accuracy.** Uniforms, headgear and equipment of the right army and year
   (Pickelhaube in 1914 → Stahlhelm from 1916; Brodie helmet from 1916; Adrian helmet from 1915;
   Ottoman kalpak for officers, kabalak for troops at Gallipoli; French red trousers only in
   1914). Use the casting directory for historical figures.

## 2. File format

```jsonc
{
  "id": "1914-07",                                  // same as the chapter id and the file name
  "title": { "en": "The Ultimatum", "tr": "Ültimatom" },
  "grade": "lamp",                                  // default grade for all shots (see §6)
  "poster": 23.5,                                   // time (s) of the frame used as the poster
  "cast": {
    "giesl": { "ref": "giesl" },                    // from data/films/_casting.json
    "pacu": { "ref": "pacu" },
    "clerk": { "ref": "clerk", "mustache": "none" },// ref + overrides
    "minister": { "name": { "en": "Serbian minister", "tr": "Sırp bakan" }, "coat": "#26262a", "skirt": "jacket", … }
  },
  "sources": [                                      // every source quoted by a subtitle
    "Giesl's report to Berchtold, Belgrade, 23 July 1914 (Österreich-Ungarns Außenpolitik, vol. 8)",
    "Austro-Hungarian note to Serbia, 23 July 1914 (British Blue Book translation)"
  ],
  "shots": [ … ]                                    // 10–18 shots
}
```

### A shot

```jsonc
{
  "dur": 6,                                         // seconds (2–12; most 4–7)
  "set": { "type": "room", "style": "balkan", "time": "day", "furniture": [ … ] },
  "actors": [
    { "id": "giesl", "at": [0.4, -0.2], "face": 200, "pose": "stand", "lookAt": "pacu",
      "acts": [ { "t": 1.5, "pose": "offer", "dur": 0.8 }, { "t": 3, "walk": [[0, 1]], "speed": 1.1 },
                { "t": 4, "look": "camera" }, { "t": 5, "gesture": "nod" } ] }
  ],
  "props": [ { "type": "document", "id": "note", "at": [0, 0.8, -0.3], "doc": { "title": "…", "body": "…" } } ],
  "fx": [ { "type": "dust" } ],
  "cam": { "type": "medium", "on": "giesl", "angle": 30, "elev": -4, "move": "push" },
  "title": { "t": 0.4, "d": 4.2, "en": "BELGRADE", "tr": "BELGRAD", "sub": { "en": "23 July 1914", "tr": "23 Temmuz 1914" } },
  "subs": [
    { "t": 0.6, "d": 4.4, "who": "narrator", "en": "…", "tr": "…" },
    { "t": 1.2, "d": 5.0, "who": "giesl", "en": "…", "tr": "…", "src": "Giesl's report to Berchtold, …" }
  ],
  "in": "fade", "out": "cut"                        // cut | fade | dissolve | flash | redflash
}
```

**Coordinates.** Metres; `at: [x, z]` on the ground (y up). Actors face `+z` at `face: 0`;
`face` is a heading in degrees (90 = toward +x). Rooms are centred on the origin.
Exterior sets have their own layout: read the comment block at the top of each set function.

**Actors.** `id` must be a cast id (or add `"as": "<castId>"` to reuse a look for several
extras, e.g. `{ "id": "soldier2", "as": "soldier-ottoman" }`). Options: `at`, `y`, `face`,
`scale`, `pose`, `lookAt` (actor id, prop id, "camera", or `[x, y, z]`), `hidden`,
`attach: { to: <propId>, seat: [x, y, z], face }` (ride in a car, boat, carriage),
`look: { …overrides }`, and timed `acts`:
`{t, pose, dur}` · `{t, walk: [[x, z], …], speed}` · `{t, run: […], speed}` · `{t, turn: deg}` ·
`{t, look: target}` · `{t, gesture: "nod"|"shake"|"flinch"|"sigh"}` · `{t, hide: true}` / `{t, show: true}`.
Poses: stand, attention, behind, crossed, hips_hands, point, point_up, salute, speak, speak2,
orate, read, present, offer, handshake, bow, slump, think, lean_table, binoculars, rifle_port,
rifle_aim, rifle_charge, shoulder_arms, fist, wave, carry, crouch, kneel, sit, sit_write,
sit_lean, sit_car, fallen, clutch. Speakers get small talking gestures automatically while
their subtitle is on screen.

**Looks** (cast entries). Body: `skirt` (none, tunic, jacket, greatcoat, longcoat, frock, dress,
robe), `coat`, `trousers`, `skirtColor`, `collar` (none, low, high, wing) + `collarColor`,
`belt` (true or a colour), `strap` (Sam Browne), `bandolier`, `sash`, `buttons` (single,
double, none) + `buttonColor`, `pockets`, `epaulettes`, `breeches`, `tallBoots`, `puttees`
(colour), `boots` (colour), `shirtFront`, `tie`, `apron`, `lapels`, `cuff`, `gloves`, `pack`,
`medals` (number), `build` (0.85 slim … 1.3 heavy), `belly` (0–1), `height` (m), `sex` ("f").
Head: `hair` (short, parted, crew, swept, bald, receding, long, bun, none), `hairColor`,
`mustache` (kaiser, upturned, walrus, handlebar, full, thin, toothbrush, chevron, none),
`beard` (whiskers, full, short, long, goatee, stubble, none), `beardColor`, `glasses`,
`eyeColor`, `stubble` (0–1 or false), `brows` ("bushy"), `skin`, `face: { jaw, chin, brow,
cheek, nose, noseW, hook, lips, sock, long, width, age }` (1 = average; age 0–1). Hats:
pickelhaube, stahlhelm, brodie, adrian, kepi, peaked, kalpak, papakha, fez, kabalak, top,
bowler, homburg, boater, flatcap, slouch, lemonsqueezer (New Zealand), wolseley (sun helmet: Mesopotamia, Egypt, Palestine), sailor, turban, keffiyeh, nurse, womanhat, pilot
(+ `hatColor`, `hatTilt`, `hatBadge`). Hands: `right` / `left`: rifle, pen, paper, document,
cane, sword, binoculars, pistol, flag, hat, shell, lamp, cigar.

**Casting directory** (`data/films/_casting.json`): use `{ "ref": "<key>" }` for recurring
figures so they look the same in every film (enver, talat, cemal, kemal, liman, mehmed5,
vahdettin, saidhalim, karabekir, halil, fahreddin, esat, rauf, ismet, fevzi, hussein, faisal,
lawrence, wilhelm, hindenburg, ludendorff, falkenhayn, bethmann, zimmermann, hoffmann,
wangenheim, souchon, franzjoseph, franzferdinand, sophie, karl, berchtold, conrad, giesl,
tisza, nicholas, nikolainik, brusilov, kerensky, lenin, trotsky, rasputin, georgev, asquith,
lloydgeorge, churchill, grey, kitchener, haig, hamilton, allenby, townshend, balfour, sykes,
calthorpe, poincare, clemenceau, joffre, foch, petain, nivelle, gallieni, picot, cadorna,
wilson, pershing, house, pasic, pacu, venizelos) and stock types (soldier-ottoman,
officer-ottoman, soldier-british, soldier-british-1914, anzac, soldier-german-1914,
soldier-german, soldier-french-1914, soldier-french, soldier-russian, soldier-austrian,
soldier-italian, soldier-american, soldier-serbian, arab-irregular, sailor-rn, sailor-ottoman,
officer-navy, diplomat, clerk, telegraphist, nurse, woman, civilian, worker, imam). If a figure
you need is missing, define the look in your film's cast (and mention it in your report).

**Name cards.** A historical figure is named on screen (name, office or rank at the time, and
for a few a "later" name: *later Atatürk*, *later İsmet İnönü*) the first time they act in a
film. Directory figures carry dated `roles`, so the card is right for the film's month (Talat
Bey until 1917, Talat Pasha after); the prologue and epilogue span years, so give those films'
figures a `role` in the cast. A figure you define yourself gets a card only if you give it a
`role: { "en": …, "tr": … }` (and optionally `aka`); generic people (a sentry, a clerk) get
none. If you rename a directory figure in your cast (`"name"`), give it a `role` too. To choose
where cards appear, list them on a shot: `"names": ["kemal"]` or
`"names": [{ "id": "ismet", "t": 1.0, "d": 3.4, "role": { … } }]` (listing a figure anywhere
turns their automatic card off; a listed figure may be named again with a new role, and a
listed `"name"` makes a group card). `"card": false` on a cast entry keeps a figure unnamed.
Put the card where the figure is visible and recognisable (not a distant speck), and check
with `node tools/cards.mjs <id>` and `tools/qa/cards.sh <id> <out.png>`.

## 3. Sets, props, effects

**`content/CATALOG.md` lists every set, prop and effect with its options** (generated from the
comment blocks in `js/film/*.js`; grep it for the type you need, e.g.
`grep -n -A40 "set \`trench\`" content/CATALOG.md`). Read the option notes before using a set:
each exterior set has its own layout, ground height and named `anchors` (points you can aim the
camera at with `cam.on` or stand actors near).

Set types: `room` (38 interior styles: ministry, office, study, palace_study, palace, salon, balkan,
cabinet, legation, telegraph, farmhouse, hq, ward, cafe/kahvehane, bedroom, schoolroom,
cellar/crypt, corridor, cabin/wardroom, carriage (Compiègne), dugout/pillbox, hall (Hall of
Mirrors), chamber/reichstag/meclis, mosque …), `street` (15 town styles from Vienna and Paris to
Istanbul, Arab towns and villages; quays, trams, ruins), `square`, `station`, `city` (13 panoramas:
Istanbul, Belgrade, London, Petrograd …), `trench` (British, French, German, Gallipoli; night
flares, flooding, snow), `battlefield` (verdun, somme, chalk, flanders, snow, desert, gallipoli),
`coast` (Gallipoli: anzac, helles, ridge, suvla), `desert` (dunes, flat, lava, wadi, hills),
`snow` (allahuekber, pass, isonzo, carpathians, kocatepe), `mountain`, `forest` (clearing, edge,
lakes, fields, road, birch), `sky` (aerial), `sea` (open sea, straits with forts, anchorages),
`deck` (a ship's bridge or quarterdeck), `map`, `studio`, `void`.

Props (132): furniture and objects (`desk`, `table`, `chair`, `document`, `telegraph`, `typewriter`,
`phone`, `lamp`, `oillamp`, `candles`, `chandelier`, `flag`, `portrait`, `staffmap`, `maptable`, …),
vehicles (`car`, `staffcar`, `lorry`, `ambulance`, `carriage`, `landau`, `cart`, `wagon`,
`limber`, `locomotive`, `train`, `railcar`, `tank`, `a7v`, `renault`, `armouredcar`, `aircraft`,
`zeppelin`), animals (`horse`, `mule`, `camel`, `ox`, `cavalry`, `caravan`, `herd`), naval (`ship`
with 20+ kinds incl. goeben/yavuz, nusret, agamemnon, lusitania; `boat`, `tow`, `searchlight`,
`mine`), front (`gun`, `howitzer`, `mg`, `sandbags`, `wire`, `wirebelt`, `gunpit`, `pillbox`,
`shells`, `aidpost`, …), nature (`tree`, `tent`, `grave`, `cross`, `headstone`), street dressing
(`bridge`, `kiosk`, `fountain`, `telegraphpole`, `barricade`, `rubble`, …) and `crowd`
(`styles`: civilian, worker, ottoman-civilian (fez, turban, çarşaf), arab-civilian, ottoman,
german14, german16, french14, french16, british14, british16, anzac, indian, russian, austrian,
italian, american, sailor, arab; `n`, `area`, `face`, `mode`: idle | walk | march | run | cheer |
wave; distant figures are simplified automatically, so crowds of 100–300 are fine).
Effects (`fx`): dust, snow, rain, embers, ash, flies, smoke, steam, funnel, fire (`size`: 1 a
brazier, 4 a burning cart, 10+ a burning building; `t0` to ignite), gas, explosion (`size` ≥ 0.5),
barrage, gunline, flare, searchlight, fog, splash, lightning, groundsmoke.

**Maps.** Many storyboards cut to maps. Use the `map` set (`view`: "table" | "wall" | "flat")
or the `mapsheet` / `wallmap` props inside a room. A map spec gives `region` (europe,
western-front, marne, verdun, somme, flanders, balkans, serbia, eastern-front, italian-front,
dardanelles, gallipoli, straits, ottoman, caucasus, mesopotamia, palestine, sinai, hejaz,
middle-east, black-sea, aegean, mediterranean, north-sea, channel, atlantic, russia, anatolia,
arabia, persia-front, or `[lonMin, latMin, lonMax, latMax]`), `title`, `names`, `cities`, and
animated `lines` (style front | route | arrow | dash | border, with `t0`/`t1`), `zones`, `pins`
and `labels`, with points as `[lon, lat]` or city keys from `data/geo/places.json`. Draw fronts
and arrows as the history says — check coordinates.

## 4. Directing

* **Structure.** Shot 1 opens with a title card (`title`: the film title or the place, and a
  `sub` with the date) over an establishing image, `"in": "fade"`. Then play the storyboard's
  scenes in order, 2–4 shots per scene. End on the storyboard's consequence line with
  `"out": "fade"`. Total 60–100 s, 10–18 shots.
* **Coverage.** Establish (wide/vista) → people (full, cowboy, two-shot, over-the-shoulder)
  → detail (close-up on a face, an insert of a document, a hand, a telegram). Prefer medium
  and two-shots for dialogue; save close-ups for the key line. Keep the 180° rule between
  speakers (both `ots` shots from the same side). Give actors eyelines with `lookAt`.
* **Camera** (`cam`): framed types `ecu`, `closeup`, `medium`, `cowboy`, `full`, `wide`,
  `vista` with `on` (actor/prop/anchor), `angle` (degrees around the subject from its facing),
  `elev` (degrees; negative = low angle, heroic/ominous), `dist` or `frame` (height in metres to
  fill), `fov`, `move` (static, push, pull, orbit, drift, rise, descend, truck, pan, zoom) with
  `amount`, `lookOff: [x, y, z]`; `two` with `on` + `with`; `ots` with `on` + `from`;
  `keys: [{ t, pos, look, fov }]` for any hand-made move (`spline: true` for curves). `shake`
  (0 = locked off; 0.12 default handheld). `aperture`/`focus` for depth of field. Slow, motivated
  moves; no whip pans.
* **Light and grade.** Match the storyboard's time and weather via the set's `time`/`weather`.
  The engine meters exposure on the subject and adds fill. Per shot you can set `key`
  (`{ on, side: "left"|"right", angle, elev, power, color }` or `false`), `fill` (0.05–0.5 fill
  ratio), `exposure` (multiplier), `grade` (night, lamp, day, overcast, dusk, dawn, fire, snow,
  gas, desert, sepia, blood), `rimAmt`, `gradeOverride` (e.g. `{ "fogDensity": 0.02 }`).
  Aim for the look: deep blacks, one or two strong light sources, silhouettes against light.
* **Pacing and subtitles.** Hold shots long enough to read their subtitles: about 15
  characters per second, never under 1.6 s; start a line ~0.3–0.6 s after the cut; one line on
  screen at a time (narration and a caption may overlap briefly). A subtitle must end inside its
  shot — give dialogue shots enough `dur`. Title cards 3.5–5 s.
* **Documents on screen.** For "insert" shots of telegrams, notes, treaties, headlines, use
  the `document` prop (`doc: { letterhead, title, body, signature, seal, font }`, plain strings
  in the document's own language) with a close camera, and put the quoted wording in a `caption`
  subtitle with `src`. Put it on a desk or table with `"on": "<desk prop id>"` (any prop can rest
  on another prop that has a top surface: desk, table, maptable, counter, …).
* **Italics.** Write `*Le Matin*` in a subtitle to set words in italics (newspapers, ships).
* **Crowds and armies.** Use the `crowd` prop for many people; put named actors in front.
  Keep the number of individual actors per shot modest (≤ 8) for performance.
* **The look, shot by shot.** Every frame should read as a still from a dark, high-end animated
  film: one clear subject, lit, against a darker or hazier background; depth in layers (a dark
  foreground edge, the lit subject, a misty background); low angles for power, high angles for
  isolation; silhouettes against a bright window, sky, fire or searchlight for the big moments.
  Avoid flat, evenly lit, eye-level frames of empty ground. Dress exteriors (carts, poles,
  crates, wire, crowds, smoke) and use weather and fx (dust in lamp light, rain, snow, smoke,
  fog) for atmosphere. Maps: the `map` set's `table` and `wall` views look best (lamp-lit period
  sheet); animate fronts and arrows with `t0`/`t1`.
* **Always give the camera a subject** (`cam.on`, an actor, prop or set anchor): the director
  meters exposure on it. A shot with nothing to meter on can come out too bright or too dark.

## 5. Quality control (do not skip)

1. `node tools/validate-film.mjs data/films/<id>.json` — fix every error and the warnings.
   `node tools/check-subs.mjs <id>` — every subtitle must come from the chapter's storyboard.
   `node tools/cards.mjs <id>` — the name cards and any figure left without one.
2. Render contact sheets (the server is at http://localhost:8765/; restart it with
   `node tools/serve.mjs 8765 &` from `great-war/` if needed). The machine is shared and slow:
   render small. One frame per shot at 60% of each shot:
   `tools/qa/sheet.sh <id> <scratch>/<id>-a.png 400 4`
   or given times (e.g. to check a subtitle or a camera move): `tools/qa/sheet.sh <id> <out.png> 480 3 12.5,14,15.5`.
   Then look at the image with the Read tool. A 15-shot sheet takes about 1–3 minutes.
3. Check every frame honestly: is the subject in frame and readable? Is the camera inside a
   wall, under the floor or behind an object? Is anything floating, sunk, intersecting, or
   out of scale? Is the frame too dark or washed out? Do the subtitles fit and read well
   (the sheet shows them)? Does it look like a film still from a high-quality animated film?
   Fix and re-render until the answer is yes. Cheap-looking shots must be re-staged.
4. Finish with a report: the film's length and shot count, anything you had to leave out, and
   any engine problems you saw (describe them precisely; do not edit engine code).
