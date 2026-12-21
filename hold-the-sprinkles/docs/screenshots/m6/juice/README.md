# M6 the full feedback table (job M6-21)

Made by `HTS_JUICE_SHOTS=1 npx playwright test tests/e2e/juice.spec.ts` (test build, 1280 x 800, software
rendering, the test preset; the clock frozen and every frame stepped by a sixtieth of a second). The test writes
its frames to `artifacts/juice/`; the full frames here are those frames as JPEG (quality 88), and the composites
are crops of them put side by side for looking, some next to each frame's difference from a later frame, made
brighter (the number after "x" says how much) so that light that is easy to miss shows. Each picture was opened
and looked at on 2026-12-21.

What the job changed, in one line each: the feedback table is data (`src/content/feedback.ts`: a row for every
event of the rules and for what the player notices without one), and the renderer, the sound and the display
read its timings, caps and shake tiers; a finished tile's stragglers leap to whoever finished it while a gloss
crosses the tile in 300 ms; what the brush and the scraper take skitters a short way before it lifts, and the
glaze they cleaned is wet and glossy for a moment; nearly full, the pouch tag swells and its fill rises in tone,
full it bounces, turns solid cherry and thumps, and a press then is a dull jab; an inlet's counter spins through
every number of a pour; a certified zone gets one colour wave across it and its outline draws itself on the map;
a finished zone gets a gloss wipe across all of it, confetti (none with reduced motion), an 8 px shake and a wipe
on the map; a purchase's stat flashes for 2 s, merged with others into three lines at most; the view shakes in
the brief's 2, 4 and 8 px tiers, scaled by its setting.

| File | Moment | Looked for |
| --- | --- | --- |
| `strip-tile-wipe.jpg` | A tile in the Chocolate Side thinned to just over its Clean Sweep, the last pieces swept by hand: before, then 17, 100, 200, 300 and 500 ms after; 800 x 450 px round the middle of the view | The 13 stragglers lift off the tile and arc up and away towards the pouch (100 to 300 ms); the gloss crosses the tile from its near corner in 300 ms and is gone at 500 ms |
| `strip-tile-wipe-change.jpg` | The same frames' difference from the frame at 500 ms, x4 | The gloss as a band moving across the tile (100 and 200 ms), the stragglers' flight; nothing left at 300 ms but the leaping pieces |
| `tile-2-100ms-1280x800.jpg` | The whole view 100 ms after the tile finished | The tile lighter than the ground round it; the first stragglers in the air |
| `brush-skitter-wet-dry.jpg` | The Pastry Brush's disc, 400 x 260 px round the reticle, 1.5 times up: three frames after a stroke, 0.2 s and 1.7 s after | The stroke's pieces sliding a short way over the glaze, then lifting and fading; the cleaned disc lighter and glossier while wet (0.2 s) than dry (1.7 s) |
| `brush-trail-1280x800.jpg` | The whole view, 0.2 s after the stroke | The wet disc in the view as a whole; the lifting pieces greyed as they go |
| `scraper-skitter-1280x800.jpg` | The Bench Scraper at work on the Chocolate Side, turning a little as it goes | The pieces the blade takes sliding over the glaze by it; a bare strip where it has been |
| `vac-skid-1280x800.jpg` | The Crumb Vac three frames into a pull on the Chocolate Side, looking down (job M6-16; the test 'the crumb vac: what it takes skids ...') | The strip the vac has bared, the pieces at its far edge turned and moving |
| `vac-skid-strip.jpg` | The far edge of the same strip, 460 x 200 px, twice up | The pulled pieces turned on end and sliding a little way over the glaze toward the nozzle, below the reticle, before they lift (the skid is the first 18% of a 0.26 s pull) |
| `pouch-tag.jpg` | The pouch tag, under 80%, from 80% and full (the scraper's pouch of 1,700) | Under 80%: as before. From 80%: swollen, the fill drawn in butter. Full: the whole tag solid cherry with paper-white words |
| `pouch-full-1280x800.jpg` | The whole view with the pouch full | The cherry tag at the bottom right and the "Pouch full" line |
| `counter-spinning-1280x800.jpg` | Half a second into a pour of 37 at the inlet by the Pass | The inlet's own counter between two numbers, its last wheel turning |
| `strip-wave.jpg` | The Chocolate Side certified (bought at the pager), looking across it: before, then 150, 500, 900, 1,400 and 2,600 ms after | One wave of light rolling from the near edge of the zone to the far one. It is faint in the full frames: light, never paint, under the flash budget |
| `strip-wave-change.jpg` | The same frames' difference from the frame at 2,600 ms, x5 | The wave's band near the bottom of the view at 500 ms, further off at 900 ms, gone by 1,400 ms |
| `wave-map-outline-1280x800.jpg` | The map opened after the certification, zoomed in four times about its cursor (on the player), 0.45 s on | The cherry outline of the Chocolate Side part drawn, going round from the top |
| `strip-zone.jpg` | The Chocolate Side finished by hand (its last tile), looking across it: 100, 400, 800, 1,300, 1,900 and 2,600 ms after | The last tile's stragglers leaping; the gloss wipe crossing the zone; the confetti thrown up, falling and settling; the "A whole zone" plate |
| `strip-zone-change.jpg` | The same frames' difference from the frame at 2,600 ms, x5 | The wipe as a band of light moving away across the zone (400 and 800 ms), the confetti's pieces |
| `zone-4-1300ms-1280x800.jpg` | The whole view 1.3 s after the zone was finished | Confetti over the zone, none of it on the eye (it is thrown 1.4 m off the player at least) |
| `zone-reduced-2-1300ms-1280x800.jpg` | The same moment with reduced motion on | No confetti; the rest the same |
| `zone-map-wipe-1280x800.jpg` | The map opened after the zone was finished, zoomed in four times, 0.4 s on | The band of light across the Chocolate Side on the map, over its coverage (the map's tiles are not repainted) |
| `stat-flash-1280x800.jpg` | Quicker Fingers bought at the Supply Locker | Its new value flashed above the tool card for 2 s |
| `stat-flash-merged-1280x800.jpg` | Three more items bought while the flash is up | Two lines and "and 2 more": three lines at most, the newest first |
| `shake-tiers.jpg` | The band the shake test measures (400 x 150 px at the middle of the view), still and at the first frame of each tier at 100%, 2 times up; beside each, its difference from still, x3 | The picture moved by 2, 4 and 8 px (the change outlines every piece by that much); nothing moves when still |

Measured without looking (`tests/e2e/juice.spec.ts`, run 2026-12-21): the shake on captured frames, the picture's
move at a kick's first frame (the most over the kick) 1.90, 4.00 and 8.06 px for the 2, 4 and 8 px tiers at 100%,
1.00, 2.15 and 4.07 px at 50%, and 0.00 at 0%. No full-screen flash (the view's light, read in squares a tenth of
its height, swinging there and back over more than a quarter of it: `tools/flash.ts`, FullScreenMeter): no swing
at all at a zone certified, a purchase, a zone finished, a find, the 500,000th milestone with its hit-pause and
the light shifting, a candy chain and the bell, and one swing (31% of the light, the banner and the plate coming
in at 640 x 400) at Last Call. With reduce flashing on, on the brief's 10-degree fields with the camera still:
the colour wave 0 flashes a second, the zone's wipe with its confetti, stragglers and shake 1, the brush's
skitter and trail 0. At late-game rates (the 4h fixture, 3 s): 7,404 sprinkles taken, 339 stragglers of 15
tiles all leapt, merged into puffs or beyond the view, 791 pieces of the area tools all skittered, at most 24
leaps and 9 skitters in a frame, no frame's list of pieces full. The late-game frame: renderer 1.20 ms median and
3.10 ms at the 90th centile (before the job 1.80 and 4.70 on the same scene), 51 draw calls (49 before), 194,466
triangles (191,682 before).
