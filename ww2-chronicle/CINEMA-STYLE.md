# The Cinema — style analysis and rules

*"Technicolor noir", widescreen 2.35:1, in colour.* This note records how the
look of the monthly films was derived from twenty WWII-era and WWII-themed
animated works, which lessons were taken and which were refused, and where each
rule lives in the code (`js/cinema-lib.js` = the shared art library
`CINEMA_LIB`; `js/cinema.js` = the player, post-processing and the eight core
scenes; `js/scenes-a.js`, `js/scenes-b.js` = the other eighteen scenes, built on
the same library).

## 1. What the look is — and what it replaces

Earlier attempts were rejected because they all looked alike: sepia film-print
pictures inside a heavy rounded gate, parchment maps, a cream newsprint page.
The engine therefore commits to the opposite on every axis:

| rejected | the Cinema |
|---|---|
| sepia / brown monochrome wash | rich, aged three-strip colour on coloured darks ("black paper") |
| 4:3 picture inside a thick rounded fake gate | 1280 × 544 widescreen, framed by the page's own gilt Deco frame |
| heavy scratches, jitter, burn | fine grain, faint flicker, soft halation, a gentle vignette, very rare dust |
| parchment maps with ink lines | a 1940s war-room plotting table: teal sea, bronze land, gilt coasts, lacquer arrows, brass furniture |
| flat cut-outs | bold two-tone shapes with a rim of the key light, three depth planes, a moving camera |

## 2. The twenty works and what each teaches this engine

1. **Frank Capra, *Why We Fight* (1942–45), the Disney map units.** The
   animated map is a storyteller: territory spreads like ink, arrows grow
   along their path, the camera pushes in on the decisive place. → `map`:
   occupation presets spread outward from their centre and dissolve into the
   next preset (`ink`, `inkTo`), arrows grow (`arrowGeom`), the front moves as a
   line of pins (`front` → `frontTo`), encirclements close as a ring (`stains`).
   *Refused:* the swastika and rising-sun iconography painted over the map, and
   the dehumanising voice of the series.
2. **Disney, *Victory Through Air Power* (1943).** Aircraft as clean, graphic
   silhouettes against a luminous sky; formations read as patterns; the aerial
   map with bold vectors. → `LIB.plane` plan view (wing planforms are the
   recognition key: elliptical Spitfire, gull-winged Ju 87 in `front` view,
   four-engined Lancaster / B-17 / B-29), formations in `deck` and `air`.
   *Refused:* the eagle-versus-octopus metaphors and the triumphant spectacle of
   strategic bombing.
3. **Disney, *Education for Death* (1943).** The grim cadence of marching
   columns, identical helmets becoming a mass; hard expressionist lighting.
   → walk / march cycles on twos with phase offsets (`LIB.figure` poses
   `march`, `walk`, `LIB.crowd`); `march` scenes use low key light and haze.
   *Refused:* caricatured Nazi leaders.
4. **Disney, *Der Fuehrer's Face* (1943) — tone NOT adopted.** Its slapstick
   mockery is exactly what §3 forbids. The only thing kept is a negative
   lesson: the relentless machine rhythm of its factory montage shows how
   repetition reads as oppression, which the `factory` scene may use soberly.
5. **Fleischer Studios, *Superman* (1941–43).** The foundation of the look:
   Art Deco design, saturated Technicolor on deep darks, heroic proportions,
   dramatic low angles, searchlight beams, rim-lit silhouettes, multiplane
   depth. → the mood palettes (`LIB.moods`), `LIB.light` + the two-tone painter
   with a single silhouette rim (`paintTwoTone`, `rimPass`), 7.5-head figures
   (`figParts`), `LIB.searchlight`, `LIB.building` (Deco set-backs).
   *Refused:* rotoscoped realism (we pose, we do not trace) and *Japoteurs*-style
   caricature.
6. **Warner Bros., *Private Snafu* (1943–45).** Economy: one idea per shot,
   readable silhouettes, instruction that lands in seconds. → films of 4–6
   shots, 3–12 s each; figures read by helmet and coat silhouettes even at
   40 px (`resolveFig` nation table; detail tiers drop small props).
   *Refused:* the comic tone and the racial caricatures.
7. **Halas & Batchelor, Ministry of Information shorts (*Dustbin Parade*,
   *Filling the Gap*, the *Abu* films; c. 1941–44).** British information design:
   clear diagrams, modern graphic shapes, typographic titles that explain.
   → the plotting table's information hierarchy (capitals bold, cities light,
   seas italic, countries large and faint), collision-free labels
   (`planMap`), the brass title plate and the kilometre scale bar.
8. **Soyuzmultfilm wartime "film-posters" (1941–42; e.g. *Fascist Boots Shall
   Not Trample Our Motherland*, *Kino-Tsirk*).** A poster brought to life:
   flat bold colour, red as the colour of resistance, monumental figures.
   → the Soviet arrow and ink style are red (`ARROW.soviet`, `INKSTY.soviet`),
   the `red` banner flag, monumental low-angle compositions.
   *Refused:* the grotesque satire of the enemy (abandoned by the studios
   themselves once the war turned serious).
9. **Norman McLaren, *V for Victory* (NFB, 1941).** Drawn directly on film:
   rhythm, graphic energy, the cut as a beat. → the period transitions: the
   hard-edged diagonal newsreel `wipe`, the `iris` in and out, dissolves on the
   beat of the subtitles (`wipe`, `irisMask`, `drawFrame`).
   *Refused:* abstraction as the main mode — the films stay figurative.
10. **Winsor McCay, *The Sinking of the Lusitania* (1918).** The first
    animated documentary: seriousness, title cards between scenes, the sea
    drawn as engraved swell lines and cross-hatching. → `LIB.sea` (perspective
    swell bands, lit crests, a glitter path), the hatching of the map's land
    and occupation wash, the typewritten Deco captions (`caption`).
    *Refused:* bodies in the water.
11. **Mitsuyo Seo, *Momotaro, Sacred Sailors* (1945).** Lyrical calm used in
    the service of war; a history told as a shadow play in pure silhouette;
    paratroop drops staged as quiet spectacle. → silhouette storytelling
    (`flat` figures, `LIB.leader` silhouettes for distant figures), the calm
    staging of `airborne`. *Refused:* the propaganda and its imperial myth.
12. **Halas & Batchelor, *Animal Farm* (1954).** Animation can be grave;
    muted, painterly colour, night scenes with a single light, strong
    silhouettes against the sky. → restrained palettes for `night`, `dusk`,
    `memorial`; one motivated key light per shot.
13. ***Batman: The Animated Series* (1992–95).** "Dark Deco": backgrounds
    painted on black paper, light carved out of darkness, red skies, film-noir
    blinds, 1940s fedoras and airships, square-jawed heroic designs.
    → deep coloured darks (`dark`/`amb` in every palette), venetian-blind light
    (`noir` → `blindsLight`), the noir office, fedoras and homburgs, `red`
    sky mode, strong jaws and broad shoulders in `headPath` / torso table.
14. **Isao Takahata, *Grave of the Fireflies* (1988).** War seen from the
    home; quiet realism; small lights against vast darkness; grief without
    spectacle. → the `radio` family around the glowing set, `memorial` candles,
    the `grieve` pose, `LIB.candle`, falling snow as stillness.
15. **Mori Masaki, *Barefoot Gen* (1983).** The atomic flash: silence, white-out,
    the negative image, black rain, the human consequence. → `flash`, a strict
    timeline: drained scene (0–.28) → silent white-out (.28–.45) → negative beat
    (.45–.60) → drained grey with black rain (.60–1); the Genbaku Dome before
    and after, a lone figure, a stopped clock. *Refused:* the graphic melting
    bodies; no mushroom cloud is ever drawn.
16. **Sunao Katabuchi, *In This Corner of the World* (2016).** Everyday life
    under the war in Kure and Hiroshima; colour drains from a life rather than
    exploding. → mood drain is reserved for `memorial` and `ash`
    (`DRAIN` in `post`); civilians are drawn with the same care as soldiers
    (`dress` women, children, workers, nurses).
17. **Hayao Miyazaki, *The Wind Rises* (2013).** The beauty and the guilt of
    aircraft; wind; flight as a dream. → aircraft are drawn with affection for
    their real shapes (`SIDE` profiles: canopies, radiators, gull wings,
    twin fins, corrugated Ju 52), propellers as soft discs, slow drifting
    clouds (`LIB.clouds`).
18. **Ari Folman, *Waltz with Bashir* (2008).** Memory and trauma in flat,
    dark shapes; the flare-lit night in a single saturated colour.
    → monochromatic skies with silhouettes (`dusk`, `red`, `fire` palettes),
    flares and searchlights as the only light. *Refused:* the switch to
    documentary atrocity footage.
19. ***Band of Brothers*, main title (2001).** Slow, dignified pacing; faces
    and silhouettes held long enough to be seen. → camera moves are slow
    glides (`camFor`: push, pull, drift, tilt, crane within a 7 % range).
    *Refused:* its sepia, painted-over colour — exactly the look that was
    rejected.
20. **Peter Jackson, *They Shall Not Grow Old* (2018).** Colour makes the past
    present; the moment the screen turns to colour is the moment the dead
    become people. → rule 1, colour, not sepia, is the engine's first
    principle.

## 3. Not adopted (and why)

- **Sepia toning, brown monochrome, parchment** — rejected by the user and
  never used. Drained colour exists solely for `memorial` and the atomic
  protocol (`ash`).
- **Heavy film damage** — scratches, gate weave, burns and thick rounded gates
  fake age and hide the picture. The finish is light (`finish`).
- **Caricature and mockery** (*Der Fuehrer's Face*, *Private Snafu*, the
  Fleischer *Japoteurs*, *Victory Through Air Power*'s octopus, Soviet
  satire) — forbidden by §3. Leaders are dignified silhouettes identified by
  costume and props; Hitler and Mussolini exist only as small, flat, distant,
  insignia-free silhouettes (`LIB.leader`, clamped to 110 px).
- **Hateful symbols** (*Why We Fight*'s swastika ink) — never drawn. The Reich
  flag is the abstract dark cloth `dark`; German figures, vehicles and
  aircraft carry no insignia at all.
- **Spectacle of destruction** — no mushroom cloud, no bodies, no gore
  (*Barefoot Gen*'s melting, *Waltz with Bashir*'s footage). Explosions are
  flash, fire and dark debris (`LIB.explosion`).
- **Rotoscoped realism** — the engine poses figures on a Deco skeleton
  (`poseAt`) and animates them on twos instead.

## 4. The rules and where they live

| # | rule (SPEC §9.7) | implementation |
|---|---|---|
| 1 | Colour, not sepia | `LIB.moods` (12 anchor palettes + `dusk`, `red`, `noir`); `post` drains only `memorial` and `ash` |
| 2 | Light is the subject; rim of the key colour | `LIB.light(pal, o)`; `paintTwoTone` + `rimPass` (one silhouette rim + a cool back-rim); `LIB.shape` for scene-made shapes; `LIB.glow`, `LIB.godrays`, `LIB.searchlight` |
| 3 | Shape language, 7–7.5 heads, no faces beyond a suggestion | `resolveFig`, `poseAt`, `figParts` (Deco torso table, square jaw, brow shadow only at large sizes), nation silhouettes (`NATION`, `hatPaths`), `LEADERS` |
| 4 | Depth: three planes, haze, parallax | `LIB.hazed(L, d)`, `LIB.haze`, `LIB.crowd` (rows recede and haze), `env.cam` for parallax; core scenes use a foreground occluder (aides, sailors, desk) |
| 5 | Camera always moves | `camFor` / `camAt` (seeded push, pull, drift, tilt, crane; `p.cam` override) |
| 6 | Animation on twos | `env.tq` (12 fps); figure cycles quantised to 8 frames; talking = 6 key poses; flames re-seeded per 1/12 s |
| 7 | Weather and atmosphere | `LIB.rain`, `LIB.snow`, `LIB.fog`, `LIB.smoke`, `LIB.dust`, `LIB.clouds`, `LIB.godrays` |
| 8 | Period finish, lightly | `finish` (alpha-speck grain, vignette carrying a ±5 % flicker, very rare dust), `bloom` (soft halation at the top quality level) |
| 9 | Period transitions | `wipe` (diagonal newsreel wipe), dissolve, `irisMask` (iris-in at the start, iris-out into the end card) |
| 10 | Deco titles and the reel line | `CORE.title` (gilt `"WW Display"`, stepped proscenium, sunbursts, fans, reel line "THE SECOND WORLD WAR · REEL 58" / "İKİNCİ DÜNYA SAVAŞI · 58. MAKARA"); auto end card EN "THE END" / TR "SON" |
| 11 | Restraint (§3) | `flash` timeline; `memorial`; `LIB.leader` silhouette clamp; `flagFlat('dark')`; no markings on German types (`AC[…].marks = null`) |

## 5. Notes for scene and film authors

- Build lights once per shot (`env.cache`); sprites are cached per light.
- Use `env.speaking` / `env.speaker` and `LIB.leaderFor(env.speaker)` to animate
  the right figure (`o.talk`); `env.speakers` lists every speaker of the shot,
  so a cast can be stable for the whole shot.
- Static parts of a scene can be cached as bitmaps; heavy per-frame
  full-screen gradients and blend modes are what cost time.
- `map` places labels with collision avoidance; labels that cannot be placed
  are dropped, not overlapped. River labels slide along their river.
- Map furniture (plate, compass, scale bar) is fixed to the frame, 28 px inside
  every edge; the plate steps aside for a typewritten caption.

## 6. Sources

General knowledge of the works above, checked where it was thin against:

- Soyuzmultfilm wartime film-posters: [UW-Madison catalogue, *Animated Soviet propaganda*](https://search.library.wisc.edu/catalog/9910057077602121) ·
  [Animatsiya: *Journal of Soyuzmultfilm 2* (1941)](https://www.animatsiya.net/film.php?filmid=1055) ·
  [Olga Khodataeva](https://en.wikipedia.org/wiki/Olga_Khodataeva) ·
  [History of Russian animation](https://ultimatepopculture.fandom.com/wiki/History_of_Russian_animation)
- Norman McLaren, *V for Victory*: [NFB](https://www.nfb.ca/film/v_for_victory/) ·
  [TIFF Canadian Film Encyclopedia](https://cfe.tiff.net/canadianfilmencyclopedia/content/films/v-for-victory) ·
  [Norman McLaren](https://en.wikipedia.org/wiki/Norman_McLaren)
- *Momotaro, Sacred Sailors*: [MoMA](https://www.moma.org/calendar/events/7909) ·
  [Wikipedia](https://en.wikipedia.org/wiki/Momotaro:_Sacred_Sailors) ·
  [Animation for Adults](https://www.animationforadults.com/2018/04/momotaro-sacred-sailors-1945.html)
- Halas & Batchelor wartime films: [Joy Batchelor](https://en.wikipedia.org/wiki/Joy_Batchelor) ·
  [Park Circus, Spotlight on Halas & Batchelor](https://parkcircus.com/latest/P2540-Spotlight-On...Halas-&-Batchelor)
- Map data: Natural Earth (public domain), via `js/geo.js`.
