# CINEMA-STYLE — the look of the month films

The films in `js/cinema.js` must read as a **treated 1940s film print**, in the
dark, stylised idiom of *Batman: The Animated Series*. This document derives
that look from twenty WWII-era or WWII-themed animated works, then states the
rules the engine follows. Every rule names the code that implements it; the
code carries the same tags (`[R1]` … `[R24]`) in its comments.

Method: facts marked ✓ were checked by web search (sources at the end); the
rest is common film-historical knowledge. Several of these works are wartime
propaganda. We take **technique** from them, never their message, caricature
or mockery (see "Not adopted").

## 1. The twenty works

| # | Work | What it teaches the engine |
|---|------|----------------------------|
| 1 | *Why We Fight* (Capra, 1942–45), maps by the Disney studio ✓ | Maps are arguments. Axis-held territory is drawn in **black**, spreading like spilt ink over the land ✓; arrows stab and advance; one idea per map. → R7, R17 |
| 2 | Disney, *Victory Through Air Power* (1943) ✓ | Diagrams that **flow**: continuous streams of aircraft, arrows that grow, the map as a stage. → R17 (staggered arrows, plan-view formations streaming over the deck) |
| 3 | Disney, *Education for Death* (1943) ✓ | Regimentation as rhythm: a column marching in **lockstep** until the soldiers become rows of identical markers ✓. Dark expressionist staging. → R16 |
| 4 | Disney, *Der Fuehrer's Face* (1943) ✓ | **Tone not adopted.** Only its staging idea survives: the endless assembly line of shells ✓, used without mockery as the default `factory` line. → R23 |
| 5 | Fleischer, *Superman* (1941–43) ✓ | Chiaroscuro and noir lighting, Art Deco New York, glows and beams, crack editing ✓; the direct ancestor of BTAS ✓. → R6, R15, stepped Deco towers in R5 |
| 6 | Warner/First Motion Picture Unit, *Private Snafu* (1943–45), black-and-white shorts for the *Army-Navy Screen Magazine* ✓ | Staging legible to a mass audience at small size: one action per shot, strong silhouettes, black-and-white clarity. Its bawdy humour is not adopted. → R9, R10 |
| 7 | Halas & Batchelor, MOI shorts (*Dustbin Parade*, *Filling the Gap*, 1941; the *Abu* films ✓) | Bauhaus economy (Halas trained at Bortnyik's Műhely, "less is more", catchy colour blocks ✓): few shapes, flat colour, geometric primitives. → R18 |
| 8 | Soyuzmultfilm wartime **film-posters** (*Fascist Boots Shall Not Trample Our Motherland*, 1941 ✓; *Kino-Circus*, 1942 ✓) | Short "political posters" in stark black and white ✓: heroic low horizon, one decisive diagonal, red as the sole accent. Caricature not adopted. → R18, flag-raising composition |
| 9 | Norman McLaren, *V for Victory* (NFB, 1941), drawn directly on 35 mm stock ✓ | The **film strip itself is material**: marks on the emulsion, rhythm, the frame as an object. → R1 (dust, hair, scratches, cue dots live on the "print") |
| 10 | Winsor McCay, *The Sinking of the Lusitania* (1918), 25,000+ ink drawings on cels ✓, earliest surviving animated documentary ✓ | Documentary gravity without footage: a four-funnel liner, billowing smoke, the slow list and final plunge. → R19 |
| 11 | Mitsuyo Seo, *Momotaro, Sacred Sailors* (1945), rich multi-layered black-and-white ✓; dandelion seeds rhyme with paratroopers ✓ | Depth by **layered values** of black and white; lyricism of weather (falling rain, drifting things). Propaganda not adopted. → R5, R20 |
| 12 | Halas & Batchelor, *Animal Farm* (1954) ✓ | Animation can be adult, dark and naturalistic: storms, night, a muted earth palette, no gag relief. → R2 (sepia/day looks), R20 |
| 13 | *Batman: The Animated Series* (1992) ✓ | **Light painted onto black paper** (Radomski's rule ✓), "Dark Deco" ✓, blood-orange dusk skies, black-and-white title cards ✓. → R13, R5, R10 |
| 14 | Takahata, *Grave of the Fireflies* (1988); outlines drawn in **brown**, not black, to soften ✓; incendiaries falling like rain ✓ | Fire at human scale; warm outlines instead of black ink. → R8, R6 (rim light takes the scene's warm colour), R20 |
| 15 | Mori Masaki, *Barefoot Gen* (1983): score fades to silence, colour drains ✓, black rain ✓ | The only acceptable grammar for the atomic bomb. We keep silence, white-out, drained colour and black rain; we reject its graphic body horror and its red mushroom cloud. → R22 |
| 16 | Katabuchi, *In This Corner of the World* (2016): watercolour backgrounds ✓; Kure's colour-coded AA bursts seen as paint daubs ✓ | The sky as a painted surface; flak rendered as coloured daubs. → R21 |
| 17 | Miyazaki, *The Wind Rises* (2013): sound effects voiced by humans ✓; grand cloudscapes ✓ | Clouds as characters: cumulus with lit crowns, dry-brush strokes; aircraft as elegant silhouettes against them. → R21, R5 |
| 18 | Folman, *Waltz with Bashir* (2008): Flash cut-outs ✓; recurring dream under **yellow flares** ✓ | Flare-amber on black; articulated cut-out figures. → R24, R6, R9 (sprite-sheet rigs) |
| 19 | *Band of Brothers* main title (Michael Riley / Shine, 2001, Emmy-nominated ✓); desaturated, brownish, "like an old photo" ✓ | Elegy by grading: sepia-drained frames, slow drift, nothing rushed. → R2 (sepia look), R4 (slow push-ins) |
| 20 | Peter Jackson, *They Shall Not Grow Old* (2018): damage removed, hand-cranked 10–18 fps retimed to 24 ✓, 4:3 black-and-white opening into colour ✓ | **Restored, not ruined**: a premium print shows grain and the occasional hair, never a wall of scratches; cadence matters. → R14, R3 (12-drawing subject clock under a 24-frame print clock), R1 (iris opening) |

## 2. Not adopted (deliberately)

- **Mockery and caricature** (*Der Fuehrer's Face*, *Kino-Circus*, *Snafu*):
  the engine never draws a recognisable leader; every figure is an anonymous
  silhouette (R23).
- **Hateful symbols**: no swastika, SS runes or eagle is drawn anywhere. Axis
  banners are abstract dark cloth (`flagArt('dark')`, `scConf` banners) (R23).
- **Spectacle of atrocity**: Holocaust scenes use `memorial` (candles, names
  as illegible engraving, the fence at night) or the grim `train` (no people,
  drained, dim) (R11). *Barefoot Gen*'s body horror and the red mushroom cloud
  are excluded; `flash` never draws a cloud (R22).
- **Propaganda content** of *Momotaro*, the film-posters and *Victory Through
  Air Power*: technique only.

## 3. Implementation rules

**R1 — Film-print pass on every frame.** `post()` runs after every scene:
full-frame grade, halation, vignette (`vignetteSprite`), low-frequency mottle
(`mottleTiles`, overlay 0.3, reshuffled 3×/s), silver grain (`grainTiles`:
five 256² tiles centred on neutral 128, composited with `overlay` so grain
darkens and textures but never fogs; new tile/offset every 1/24 s), projector
flicker (per-frame exposure ±4% plus a slow breath and rare pumps), dust,
hairline and emulsion scratches, a hair caught in the gate on ~30% of shots,
changeover cue dots 8 s and ~1 s before the end, iris-in over the first
1.25 s and iris-out over the last 1.45 s, and finally the rounded film gate
(`gateSprite`). Gate weave (±0.9 px, stepped at 12 Hz, plus a slow drift) is
applied to the image under the fixed gate in `draw()`.

**R2 — Per-mood grading on one stock.** Each scene sets `S.look` to one of
`LOOKS` (night, fire, sepia, winter, day, mono, dusk, amber, lamp, title,
flash). `post()` copies the frame to a buffer and redraws it through the
look's `ctx.filter` (feature-detected by `HAS_FILTER`; without it a
`saturation` blend reduces chroma), then a `multiply` tint and a `screen`
lift of the blacks (a printed black is never #000), then warm halation
(downsampled, contrast-keyed, blurred, `screen`ed back).

**R3 — Animation on twos, two clocks.** `draw()` gives scenes `S.t =
floor(t·12)/12` (subject motion: walk cycles, wheels, flames, flags, waves,
smoke) and `S.tc`/`S.f` (continuous, used only by the camera and exposure
ramps). Grain and dust change at 24 fps: 12 drawings under a 24-frame print.

**R4 — A moving camera on every shot.** `shotState()` seeds a Ken Burns move
from the film key and shot index: a push-in from 1.04–1.07 by a further
0.05–0.11 (reversed into a slow pull-back 25% of the time) with a drift
clamped every frame so the frame never shows an edge. Scenes marked `gentle`
(title, map, memorial, flash) start at 1.00–1.01 and move only 0.022–0.038;
`scMap.focus()` steers the push toward the arrows' targets.

**R5 — Multiplane depth.** Skylines are three sprite planes (`skyline()`:
far/mid/near, 1.3/2.3/4 px windows) separated by `haze()` bands; parallax
`S.par` shifts planes 6/16/34 px across the shot. Clouds are painterly
sprites (`cloudSprite`) drifting on their own layers; near cloud passes
(`scAir`) cross in front of the action. Roof vocabulary includes stepped Art
Deco setbacks, domes, spires and mansards.

**R6 — Light as subject.** Volumetric searchlights (`beam`, `beamSet`) with
bombers "coned" when inside a beam (`inBeam`); lit windows in `skyline()`;
fire glow under smoke; `flares()`; venetian-blind shafts and a passing
headlight sweep (`scNoir`); window shafts in `scConf` and skylights in
`scFactory`; rim light is **baked into every sprite sheet** (`figSheet`,
`tankSheet`, `planeSprite`, `shipSprite`, `skyline`) in the scene's light
colour, offset up-left.

**R7 — Maps as briefing documents.** `scMap`: parchment stock with fibres and
mottle (`paintStock`), two fold creases with shading, graticule, neatline
with an alternating bar scale, a tea ring, a crimson "OPERATIONS MAP /
HAREKÂT HARİTASI" stamp; a land/sea field (`mapInfo`) that forces land under
every label, dot, arrow end and front point and opens water under sea-named
labels; ink coastline by marching squares (`isoSegs`) that **boils** through a
3-drawing cycle; three water-lining contours; sparse hachures; letterpress
place names (caps letter-spaced, sea names italic blue-grey); tapered
brush-stroke arrows (`brushArrow`) with growing heads; conquest as a
spreading ink stain (irregular edge, bleed fibres, darker rim, mottled ink,
clipped to land); a front line with teeth shifted by `frontShift` px; pulsing
briefing dots; a compass rose placed in the emptiest corner (`compassRose`).

**R8 — Drawn fire.** `flames()`: three layered tongue passes (red,
orange-additive, yellow core) that flicker on twos with detached licks;
`embers()` rise and drift; `smoke()` is billowing blob smoke from textured
puff sprites, one lifetime per column, phased evenly and drawn oldest-first so
it never breaks into balls, with fire-lit puffs at the base; `fire()` combines
the three. Never a plain gradient.

**R9 — Period silhouette libraries.** `figure()`: greatcoat with belt and
back vent, tapered legs, puttees, packs with bedroll, mess tin and entrenching
tool, rifles slung/port/shoulder/aim, kneeling firer; headgear m1, brodie,
stahl (shape only), ssh, cap, fedora, headscarf, ushanka, beret, sailor.
`TANKS`/`tank()`: sherman, t34, pz (with skirts), tiger (muzzle brake), with
riveted hulls, top-lit road wheels whose hubs turn, moving track links.
`planeSide()`: bomber, B-29 (silver spine), Stuka (spatted gear, radiator,
greenhouse), fighter, biplane; `planePlan()` for formations seen from below.
`ship()`: tripod-mast warship with turrets and raked funnels, carrier with
island and deck park, U-boat with conning tower and net cutter, four-funnel
liner with portholes, freighter with derricks, small ship. Landmarks (`LM`):
Eiffel (lattice, arch), Big Ben (dial lit only with `lights: 2` — the dials
were dark in the war), Kremlin (Spasskaya, St Basil's, ruby star), Brandenburg
Gate, Statue of Liberty (torch), Galata with a mosque skyline. Plus the
cathedral radio, locomotive and boxcars, LCVP from astern, Czech hedgehogs,
field guns, pines, poplars, palms, bare trees, barbed wire.

**R10 — Period typography.** `pressSprite()` sets condensed engraved-serif
caps (Georgia, scaleX 0.84, letter-spaced) as letterpress: debossed shadow,
faint impression highlight, ivory ink with voids and uneven density; the card
(`paintStock`, dark stock) has a double-rule frame with corner fleurons,
crimson ornamental rules (`ornamentRule`), a small-caps mono kicker ("REEL 58
· …" / "58. MAKARA · …") and the year in Roman numerals. `prepShots()` appends
the "— FIN —" / "— SON —" card to every film.

**R11 — Restraint.** `memorial` is candles, soft floor reflections, optional
illegible engraved names, an engraved Star of David (`star`), the camp fence
at night with falling snow — nothing else. The grim `train` shows no people,
graded `mono`, dim and slow.

**R12 — Performance and robustness.** Offscreen canvases come from a
size-keyed pool (`mkc`/`freec`); every static layer is a per-shot sprite
(`sp`, `memo`) built once; only the neighbouring shots' caches are kept
(`evict`); no canvas is allocated per frame. `frame()` re-arms
`requestAnimationFrame` **first**, then draws inside `try/catch`; a failing
scene is replaced by `noir` for that frame and `unwind()` restores the context
stack; unknown scene names render `noir`; every param passes through `num`,
`int`, `bool`, `pick` or `arr`. A quality governor (`govern`) watches real
playback: if 45 frames average more than 22 ms it drops halation, then the
filter pass (falling back to the `saturation` blend), never the grain, gate,
flicker or iris; it is disabled under automation so tests see full quality.
The canvas pool keeps at most four spares per size.

**R13 — Paint light onto black.** Following BTAS, silhouettes are always set
against a luminous painted backdrop: airbrushed light on dark sky gradients
(`skySprite`), a moonlit horizon band at sea, flare-lit dunes, a moonlit
cloud deck behind night bombers, fire glow behind the barricade heap, a
moonlit window behind the noir figure.

**R14 — Restored, not ruined.** A damage budget keeps the print premium:
2–5 dust motes per frame (more only at splices), a hairline in about a third
of 0.7 s segments, an emulsion scratch in about a sixth of 1.9 s segments,
weave under a pixel. `prefers-reduced-motion` stops the weave and softens the
flicker.

**R15 — Hard cuts show the splice.** Cuts are hard (newsreel/Fleischer), but
the first projected frame of every shot flashes and jumps 8 px showing the
frame line, the second flashes faintly, and extra dust rides the splice.

**R16 — Regimented rhythm.** `march` with `mood:'grim'` moves the whole column
in lockstep with long raking shadows under a blood-orange sky; `weary`
desynchronises phases, slows the stride and bends the backs; `victory`
shoulders arms under flags with crowds.

**R17 — Diagrammatic flow.** Map arrows grow one after another (staggered
starts across the first half of the shot), the ink stain spreads over ~80% of
it, and plan-view formations stream across the sky over the `deck`.

**R18 — Poster economy.** Each light has a five-tone palette (`LIGHT`:
rim/dark/haze/far/mid); crimson is the only accent colour (arrows, rules,
stamps, front line, progress); flags are flat colour fields (`flagArt`);
`flagraise` uses the heroic low horizon and a single diagonal.

**R19 — Documentary gravity.** Sinking ships list and settle, clipped at the
waterline with a foam ring; burning ships reflect on the water; the liner is
McCay's four-funnel silhouette.

**R20 — Weather as mood.** Rain, snow and blizzard in three depth layers
(`rain`, `snow`), black rain and dark fallout (`flash`), bombs falling and
bursting (`city` `bombs`), embers riding the heat.

**R21 — The painted sky.** Cumulus with lit crowns and dry-brush strokes;
flak drawn as dark puffs plus ochre, rust and slate **paint daubs**.

**R22 — The *Barefoot Gen* protocol** (`scFlash`, timed to the film scripts):
0–0.28 drained ordinary scene (city under a pale morning sky, or the Trinity
desert with its tower); 0.28–0.45 silent white-out; 0.45–0.60 photographic
negative (`difference` with white); 0.60–1 drained grey ruins with **black
rain** (city) or dark fallout (desert). Graded `flash` (grayscale). No cloud,
ever.

**R23 — No hateful symbols, no caricature.** See §2. The `factory` default
line of shells is the only borrowing from *Der Fuehrer's Face*.

**R24 — Amber and sepia.** Flare-lit night scenes use the `amber` look
(`desert` at night, `landing` at night); briefings and title cards use
`sepia`/`title`, with the slow, gentle camera of an elegiac main title.

## 4. Scene notes (tolerated extras)

All SPEC params are implemented with defaults; unknown params are ignored.
The engine also tolerates these harmless extras: `flags` may be an array of
codes (`uk us su fr pl tr cn nl be no gr it jp cz yu`; `de`/`axis` → abstract
dark cloth); `flagraise` `flag` (defaults: hill → US, ruins → Soviet, hill +
ruins → Polish, matching the scripts); `barricade` flags default to Polish;
`tanks` `type`; `dir` on `naval`, `desert`, `air`; `desert` `flares`;
`memorial` `star: 'red'|'sky'` and `snow`; map `compass: 'tl'|'tr'|'bl'|'br'`
and label `s: 'sea'|'big'|'small'|'title'`; `title` `small` (text → kicker,
truthy → smaller title) and `end` (truthy → end card, text → its wording).

## 5. Sources consulted

- Prelude to War (Disney maps, Axis in black, "slave world"): https://en.wikipedia.org/wiki/Prelude_to_War · https://unwritten-record.blogs.archives.gov/2020/09/01/why-we-fight-prelude-to-war-americas-crash-history-lesson/ · https://en.wikipedia.org/wiki/Divide_and_Conquer_(film)
- Victory Through Air Power: https://en.wikipedia.org/wiki/Victory_Through_Air_Power_(film)
- Education for Death: https://en.wikipedia.org/wiki/Education_for_Death
- Der Fuehrer's Face: https://en.wikipedia.org/wiki/Der_Fuehrer%27s_Face
- Fleischer Superman: https://en.wikipedia.org/wiki/Superman_(1940s_animated_film_series) · https://blog.animationstudies.org/the-fleischer-studios-setback-camera-vs-disney-realism/
- Private Snafu: https://en.wikipedia.org/wiki/Private_Snafu · https://www.filmpreservation.org/preserved-films/screening-room/private-snafu-spies-1943-2000kbps
- Halas & Batchelor: https://en.wikipedia.org/wiki/Halas_and_Batchelor · http://www.screenonline.org.uk/people/id/581849/index.html · https://www.bauhaus-imaginista.org/articles/1331/the-hungarian-bauhaus/
- Soyuzmultfilm film-posters: https://drgrobsanimationreview.com/2012/02/13/fascist-boots-on-our-homeland/ · https://letterboxd.com/film/cinema-circus-1942/
- V for Victory: https://www.nfb.ca/film/v_for_victory/ · https://en.wikipedia.org/wiki/Norman_McLaren
- The Sinking of the Lusitania: https://en.wikipedia.org/wiki/The_Sinking_of_the_Lusitania
- Momotaro, Sacred Sailors: https://en.wikipedia.org/wiki/Momotaro:_Sacred_Sailors · https://www.awn.com/animationworld/momotaros-gods-blessed-sea-warriors-japans-unknown-wartime-feature
- Animal Farm (1954): https://en.wikipedia.org/wiki/Animal_Farm_(1954_film)
- Batman: The Animated Series: https://en.wikipedia.org/wiki/Batman:_The_Animated_Series · https://www.tvline.com/2091384/batman-the-animated-series-distinctive-look-simple-art-trick-black-paper/
- Grave of the Fireflies: https://en.wikipedia.org/wiki/Grave_of_the_Fireflies
- Barefoot Gen: https://www.thedailybeast.com/obsessed/after-oppenheimer-watch-barefoot-gen-an-unforgettable-atomic-bomb-anime/ · https://en.wikipedia.org/wiki/Barefoot_Gen_(1983_film)
- In This Corner of the World: https://www.filmcomment.com/deep-focus-corner-world/ · https://en.wikipedia.org/wiki/In_This_Corner_of_the_World_(film)
- The Wind Rises: https://kottke.org/18/03/a-close-reading-of-miyazakis-sound-design-in-the-wind-rises
- Waltz with Bashir: https://en.wikipedia.org/wiki/Waltz_with_Bashir · https://www.awn.com/animationworld/waltz-bashir-animation-and-memory
- Band of Brothers main title: https://www.artofthetitle.com/title/band-of-brothers/ · https://en.wikipedia.org/wiki/Michael_H._Riley
- They Shall Not Grow Old: https://variety.com/2019/artisans/production/peter-jackson-wwi-documentary-1203130466/ · https://www.indiewire.com/features/craft/peter-jackson-wwi-footage-modern-3d-color-they-shall-not-grow-old-1202027263/
