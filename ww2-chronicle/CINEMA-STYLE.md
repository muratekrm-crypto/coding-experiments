# The Cinema — style analysis and rules

`js/cinema.js` plays a silent, subtitled film for each of the 73 war months.
The brief: **premium, genuinely 20th-century**, dark and stylised in the spirit
of *Batman: The Animated Series*, built on an analysis of twenty WWII-era and
WWII-themed animated works. This file records that analysis and the rules
that follow from it. Each rule names the functions that carry it out; the
code cites the rules as `R1`…`R24`.

## 1. Twenty works, and what each teaches this engine

| # | Work | What it teaches the engine |
|---|---|---|
| 1 | *Why We Fight* (Capra, 1942–45; animated maps by the Disney studio) | Occupied territory as **black ink that spreads** across the map; bold arrows; a map is an argument the viewer can follow. → the `map` scene's spreading ink and brush arrows. |
| 2 | Disney, *Victory Through Air Power* (1943) | Diagrammatic clarity: globes and maps explained step by step; bomber formations as graphic rhythm against the sky. → planform formations seen from below (`planeTop`), one idea per shot. |
| 3 | Disney, *Education for Death* (1943) | Expressionist lighting and ranks of identical marching silhouettes; the cost of war told by symbol, not gore. → marching columns in step (`column`), restraint. |
| 4 | Disney, *Der Fuehrer's Face* (1943) | Only the rhythm of the production-line montage survives (the factory line in motion). Its tone is **not adopted** (see §2). |
| 5 | Fleischer *Superman* shorts (1941–43) | Deep shadow, rim-lit forms, searchlights, Art Deco skylines; the direct ancestor of the *Batman* look. → rim light (`rimmed`), searchlights (`beam`), deco skylines (`skyline`). |
| 6 | Warner, *Private Snafu* (1943–45) | Readable staging for a general audience: silhouettes that read instantly, short shots, clear action lines. → strong, simple profiles (`person`, `tank`). |
| 7 | Halas & Batchelor, MOI shorts (*Dustbin Parade*, *Filling the Gap*, 1941–42) | British modernist economy: flat planes, few shapes, crisp typographic cards. → the flat multiplane planes and restrained palettes. |
| 8 | Soyuzmultfilm wartime film-posters (*Fascist Boots Shall Not Trample Our Motherland*, 1941) | Poster graphics in motion: a limited palette, the red banner, massed diagonal ranks. → the plain red banner flag code, diagonal compositions (`flagraise`). Caricature not adopted. |
| 9 | McLaren, *V for Victory* (NFB, 1941, drawn directly on film) | The film strip itself is material: scratches, boil, frame-to-frame life. → dust, hairs, a wandering hairline, cue dots, splices (`post`). |
| 10 | McCay, *The Sinking of the Lusitania* (1918) | Hand-drawn water in countless travelling pen strokes; smoke as great billowing masses; the documentary intertitle; the human cost shown with restraint. → `sea` (drawn strokes, never a tile), `smoke` (one union mass), `title`. |
| 11 | *Momotaro, Sacred Sailors* (Seo, 1945) | The sky full of descending canopies; quiet lyrical interludes inside a war film. → the `airborne` parachute drop. Its propaganda is not adopted. |
| 12 | Halas & Batchelor, *Animal Farm* (1954) | Adult seriousness in animation: muted earth palette, single-source light, crowds as masses. → muted grades (`MOODS`), crowds (`crowd`). |
| 13 | *Batman: The Animated Series* (1992–95) | Backgrounds painted **light onto black paper**: darkness is the ground, light is what is drawn; red skies; silhouettes separated by value. → the whole lighting method (`sky`, `glow`, `rimmed`, `lightOf`). |
| 14 | *Grave of the Fireflies* (Takahata, 1988) | Civilian scale; fire falling from the sky; fireflies and small lights in the dark; grief without spectacle. → survivors in `ruins`, fireflies in the night `jungle`, restraint. |
| 15 | *Barefoot Gen* (1983) | The atomic bombing as silence, white-out, drained colour and black rain. → the `flash` protocol. Its graphic body horror is **not adopted**. |
| 16 | *In This Corner of the World* (Katabuchi, 2016) | Home-front texture; a harbour of warships (Kure); anti-aircraft bursts seen through an artist's eyes. → the domestic `radio` room; flak drawn with care (we keep bursts dark with a flash, never coloured dots). |
| 17 | *The Wind Rises* (Miyazaki, 2013) | Aircraft drawn with love as shapes in the wind; the cost shown as absence. → accurate period profiles (`PROF`, `PLAN`), no triumphalism. |
| 18 | *Waltz with Bashir* (Folman, 2008) | Flare light: one amber source over a dark world; slow drift. → parachute flares in `landing` and `tanks` at night; amber keys. |
| 19 | *Band of Brothers* main title (2001) | Footage treated to feel like wartime film: desaturated, warm, slow push-ins, restrained type. → one stock per film, per-shot grades, slow camera moves. |
| 20 | *They Shall Not Grow Old* (Jackson, 2018) | Restored archive film: the gate, the grain, the frame-rate as texture; the frame opening from a small window into the world. → iris-in at the head of the reel, gate weave, grain as texture never fog. |

## 2. Not adopted

- **The comic register of *Der Fuehrer's Face*** and the gag timing of *Private Snafu*: the chronicle is sober.
- **Propaganda caricature** of any nation (Disney, Warner, Fleischer's wartime shorts, *Momotaro*, the Soviet posters): no ethnic caricature, no mockery, no enemy as animal.
- **Hateful symbols**: never drawn or spelled. The Reich's flag code `dark` is an abstract dark cloth.
- **Graphic horror** (*Barefoot Gen*'s melting figures) and any spectacle of death: no bodies, no gore. The Holocaust appears only as candles, stone, names, an empty track.
- **The mushroom cloud** as spectacle: `flash` never draws one.
- **Triumphal military glamour**: armour and aircraft are shown as historical objects, never celebrated.

## 3. Rules (mapped to code)

| Rule | Statement | Where in `js/cinema.js` |
|---|---|---|
| R1 | **The release print.** Rounded, softly focused gate; gate weave; silver grain overlay-composited around neutral grey (texture, never fog); mottle; flicker; sparse dust and hairs; a wandering hairline; splice flash with a frame-line jump on every cut; changeover cue dots near the tail; iris-in at the head, iris-out on the FIN card. | `textures`, `post` |
| R2 | **One stock per film, one mood per shot.** Seven grades (noir, fire, sepia, winter, day, mono, dawn): a feature-detected full-frame filter pass plus multiply/screen tints; a blend-mode fallback where filters are missing. `look` overrides the automatic choice. | `STOCKS`, `MOODS`, `autoMood`, `filterOK`, `post` |
| R3 | **Animation on twos.** Subjects move at 12 fps; the camera and the print run smoothly. | `frame` (`S.t`, `S.f`), `camAt` |
| R4 | **A rostrum camera on every shot.** Seeded push-in, pull-out, pan or crane; gentle on titles, maps and memorials; maps push toward the action. | `mkCam`, `camAt`, `paintMapTop` (focus) |
| R5 | **Multiplane depth.** Three or more planes with parallax, separated by atmospheric haze. | `plane`, `haze` |
| R6 | **Light is the subject (black-paper method).** Darkness is the ground; searchlights, windows, fire glow, flares, lamps and rim light are drawn onto it. | `sky`, `glow`, `addGlow`, `beam`, `rimmed`, `lightOf`, `skyline` windows |
| R7 | **Maps are briefing documents.** Parchment and folds, water-lined inked coasts with hand wobble, rivers, graticule and neatline, compass rose (N/K), scale bar, cartouche and legend; letterpress labels styled by kind; occupation as organic ink clipped to land that spreads between presets outward from the old front; tapered brush arrows (axis black, allied crimson, Soviet dark red); moving fronts; encirclement stains. | `paintMapBase`, `paintInk`, `inkPlan`, `drawInk`, `brushArrow`, `frontLine`, `stainAt`, `paintMapTop`, `compassRose`, `paperFX` |
| R8 | **Drawn fire and smoke.** Flame tongues on twos with licks breaking away, embers; smoke as one billowing union mass with a rim-lit edge, never a string of balls. | `flames`, `tongue`, `embers`, `smoke`, `smokeTrail`, `mass`, `blast`, `flakBurst` |
| R9 | **Period silhouettes.** Profiles, not rectangles: greatcoats and national helmet shapes, headscarves; Panzer IV, Tiger, T-34, Sherman with road wheels; Spitfire, Bf 109, Ju 87 (gull wing head-on, spats), He 111, Lancaster, B-17, B-29, Zero, C-47, Ju 52, gliders; tripod-masted battleships, carriers, U-boats, liners, Liberty ships, little ships, LCVPs with ramp, coxswain and helmets. | `person`, `headgear`, `sitter`, `crowd`, `column`, `TANKS`, `tank`, `truck`, `fieldGun`, `loco`, `wagon`, `PROF`, `planeSide`, `stukaFront`, `PLAN`, `planeTop`, `planeBank`, `SHIPS`, `ship`, `boat`, `lcvp` |
| R10 | **Never black on black.** Every silhouette is separated from its ground by value, haze or rim; dark figures stand against lit areas, white-clad figures against dark forest. | scene composition, `rimmed` |
| R11 | **The sea is drawn.** Rows of travelling strokes that differ row by row, with glitter under the light; never a repeating scale pattern. | `sea` |
| R12 | **Skies are painted mattes.** Gradients per sky mode; clouds as lit masses with crescent rim light, flat bases and shaded undersides. | `SKIES`, `sky`, `cloudBank`, `drawClouds`, `moon`, `stars` |
| R13 | **Weather is texture.** Rain, snow and blizzard on twos, in depth. | `rain`, `snowfall`, `blizzard` |
| R14 | **Landmarks as icons.** Eighteen silhouettes, recognisable at a glance, placed in the middle plane and rim-lit. | `LM`, `landmark` |
| R15 | **Flags are cloth.** Painted once, waved in strips with shading; the Reich is an abstract dark cloth; `white` is surrender. | `flagCanvas`, `flag` |
| R16 | **Title cards are engraved.** Letter-spaced serif capitals with letterpress shadow and highlight, double-rule frame with notched corners, ornament rule, italic episode title, reel number (arabic and roman), FIN / SON card. | `paintCard`, `frameRules`, `ornament`, `reelNo`, `roman` |
| R17 | **Period type.** Engraved capitals (Turkish-correct casing), letterpress impression, Courier for typed material. | `spaced`, `press`, `fitFont`, `upper`, `drawCap` |
| R18 | **Speaker names above spoken lines.** The SPEC 9.4 split; `.cinema-who` above `.cinema-line`; the DOM is touched only when the line changes. | `split`, `subs` |
| R19 | **Typed captions.** A date/place label types itself onto a pasted paper strip and fades. | `drawCap` |
| R20 | **The edit.** Hard cuts with splices; iris at head and tail; the engine appends the FIN card. | `build`, `post` |
| R21 | **People are types, not portraits.** Coats, helmets, caps, headscarves, postures (trudging, cheering, seated, riveting overhead) — never faces, never caricature. | `person`, `sitter`, `crowd` |
| R22 | **Rhythm of masses.** Columns in step, cheering crowds, formations, parachute drops, production lines. | `column`, `crowd`, `air`, `airborne`, `factory` |
| R23 | **Restraint (SPEC 3).** Holocaust only as candles, stone, names, fence, empty track; the atomic protocol as silence, white-out, negative beat, grey and black rain; no gore, no hateful symbols, no mushroom cloud. | `memorial`, `train` (grim), `flash`, `flashBase`, `flagCanvas` |
| R24 | **Robust and fast.** The loop re-arms `requestAnimationFrame` first and draws inside try/catch; a failing scene falls back to `noir`; sprites painted once per shot into named slots (no canvas allocated per frame); a per-film quality governor steps down filters, mottle, smoke lobes and flame tongues on slow devices; unknown params ignored, every param optional. | `loop`, `frame`, `unwind`, `slot`, `govern`, `Q` |

## 4. Sources consulted

- *Fascist Boots Shall Not Trample Our Motherland* (1941): https://letterboxd.com/film/fascist-boots-shall-not-trample-our-motherland/ ; https://mubi.com/en/us/films/fascist-boots-shall-not-trample-our-motherland
- McLaren, *V for Victory* (1941): https://www.nfb.ca/film/v_for_victory/ ; https://www.acmi.net.au/works/77715--v-for-victory/
- Halas & Batchelor wartime shorts: http://www.screenonline.org.uk/people/id/581849/index.html ; https://en.wikipedia.org/wiki/Halas_and_Batchelor
- *Band of Brothers* main title: https://www.artofthetitle.com/title/band-of-brothers/ ; https://fontsinuse.com/uses/6985/band-of-brothers-opening-title-sequence
- *Momotaro, Sacred Sailors* (1945): https://en.wikipedia.org/wiki/Momotaro:_Sacred_Sailors
- *Batman: The Animated Series*, black-paper backgrounds and the Fleischer influence: https://www.tvline.com/2091384/batman-the-animated-series-distinctive-look-simple-art-trick-black-paper/ ; https://en.wikipedia.org/wiki/Eric_Radomski ; https://en.wikipedia.org/wiki/Batman:_The_Animated_Series
- *Victory Through Air Power* (1943): https://en.wikipedia.org/wiki/Victory_Through_Air_Power_(film)
- *In This Corner of the World*, the anti-aircraft bursts: https://lwlies.com/reviews/in-this-corner-of-the-world ; https://atomicheritage.org/article/movie-review-corner-world
- *Why We Fight*, the Disney maps and black Axis territory: https://en.wikipedia.org/wiki/Why_We_Fight ; https://en.wikipedia.org/wiki/List_of_World_War_II_short_films

The remaining works (*Education for Death*, *Der Fuehrer's Face*, Fleischer *Superman*, *Private Snafu*, McCay's *Lusitania*, *Animal Farm*, *Grave of the Fireflies*, *Barefoot Gen*, *The Wind Rises*, *Waltz with Bashir*, *They Shall Not Grow Old*) are described from well-established knowledge of the films; no claim above depends on a detail that was not checked.
