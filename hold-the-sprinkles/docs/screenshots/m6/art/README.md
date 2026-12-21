# M6 art direction (job M6-17)

Made by `npx playwright test tests/e2e/screens.spec.ts -g "screen: (<names>) at"` (test build, house
donut, `high` preset, 1280 x 800, software rendering), copied from `artifacts/screens/`. Each was opened and
looked at on 2026-12-20 next to the same stage rendered by the build before the job (main at 9bacd4ed, kept
out of the repository); what changed is noted. Every one passed the screens' layout check. The stage for
each is in the spec under its name; the five `art-*` stages are new with this job. They were shot again
after the shaders were made cheaper (covered glaze, sprinkles, dough and matte props reflect the room's
outline; the bead's taps are skipped on cleaned ground): every picture is within 2.3 levels of 255 on
average of the first shoot, and each was looked at again.

What the job changed, in one line each: the world is drawn in linear light into a half-float target and
finished with a soft bloom and a filmic curve (Medium, High; Low tone-maps in its shaders as before); one
light rig for every material (a warm wrapped key from the pendant lamps, a cool fill from the window); a
room made in code for the glaze to reflect (rows of pendant lamps with cherry shades, light strips and a
cove light on the ceiling, pools of lamp light on the wall, the window and its neon); glaze that is thick
and glossy when clean, scuffed and dull under the sprinkles, with a bead along the edge where work
stopped; sprinkles lit as candy; dough as warm matte sponge; a fog density per time of day; morning cool
and lunch warm and bright, so the four times of day no longer look alike.

## Time of day

The same view at the Pass's window in the four stages of the reference shift (D168: none darker than nine
tenths of the morning, measured on the glaze in tests/rules/look.test.ts).

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `day-morning-1280x800.jpg` | The first seconds of a new shift | Morning: cool grey-blue walls and pale blue panes, the neon faint, a warm cove light round the top of the wall, pools of lamp light down the wall. Before: a beige room with no lamps, nearly the colour of lunch |
| `day-lunch-1280x800.jpg` | Two hours in (7.79% cleared) | Lunch: warm cream walls, white panes, the brightest stage; the cleaned glaze at the bottom now shows wavy reflections. Before: the same beige room as the morning with a whiter window (review B, finding 8) |
| `day-golden-1280x800.jpg` | Three hours in (30.4% cleared) | Golden hour: amber room and panes, the neon's bar lit, the cove line warm over the window |
| `day-closing-1280x800.jpg` | Four hours in (75.3% cleared) | Closing: deep blue panes, the neon fully lit, the lavender glaze in front reflecting the room; no darker than the morning |

## The work and the glaze

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `art-edge-1280x800.jpg` | Two scraper lanes cut beside the Pass, seen from 2.5 m behind their start (zone 2's caramel glaze under chocolate jimmies; zone 1's pink in front) | The edge of the last pass: a light bead of glaze along every edge of both lanes, the cleaned glaze smooth and a shade lighter, a wavy line of the cove light reflected across it. Before: flat peach rectangles with hard edges and no gloss |
| `art-edge-far-1280x800.jpg` | The same lanes from 9 m | The two lanes still read as two clean patches with lit rims from across the zone; the room behind has its lamps. Before: the same patches, flatter, under a plain brown backdrop |
| `art-zones-1280x800.jpg` | Two hours in, looking back over the cleaned zones | Each zone's glaze its own colour (chocolate near, sky blue, mint, lilac, pink beyond), the boundaries plain; the chocolate glaze wet, with wavy reflections of the strips and the wall's light. Before: flat matte colour fields |
| `art-glaze-1280x800.jpg` | On the Pass's pad, looking down at the cleaned glaze and the sprinkled edge | Clean pink glaze with soft sheen and the ceiling strips reflected in long wavy lines; the sprinkles saturated, with a soft sheen of their own. Before: flat salmon-pink with no reflection at all |
| `art-room-1280x800.jpg` | On the pad, looking up | The room the glaze reflects: two rows of pendant lamps with cherry shades and cords, the ceiling's light strips, the cove light, pools of light on the wall. Before: an empty beige ceiling |
| `horizon-1280x800.jpg` | At the Pass, looking to the horizon | The far frosting in its zones' colours under light fog, the pendant rows over it. Before: the same field under a flat beige band |
| `edge-1280x800.jpg` | At the end of the frosting (the stage `edge`; added at the M6 exit, shot on 2026-12-21 by the test build of 3524eace, M6-15's merge; nothing that draws the edge has changed since) | The END OF FROSTING sign; zone 7's crushed nuts on the last rows; past them the frosting's wavy drip line, then the brown, porous dough band (D274) and the room beyond. Before: the M1 look in `docs/screenshots/m1/edge-1280x800.jpg` (cream frosting, the drip, dark brown dough). Zone 7's cream frosting reads grey-olive by the edge in the morning light (M7-14 looks at it) |

## Moments

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `gust-1280x800.jpg` | A fan gust landing (66% cleared, closing time) | The swath the gust cleared smooth and pale in the dusk light, its edges lit, plainly cleaner than the sprinkled field round it; the pendants and the cove light over the far wall; the Fan Remote and its hint unchanged |
| `ceiling-fan-1280x800.jpg` | Looking up at the ceiling fan | The fan's hub and blades at the top of the room; the nearest pendant lamp large beside it (its lit bowl and cherry shade), cords running up to the ceiling. Before: a bright blurred disc where the key light was |
| `last-call-1280x800.jpg` | Last Call (99.5% cleared) | The beacons over the patches left; the cleaned indigo glaze reflecting the strips and lamps; the straggler glow golden on the patch. Before: the same beacons over flat glaze |
| `last-spot-1280x800.jpg` | The last sprinkle, spotlit | The spotlight's circle on the pink glaze, the glaze outside it dimmer but still reflecting the room in wavy lines |
| `ending-reach-1280x800.jpg` | The ending: the hand reaching down | The hand, the party decorations and the commendations board lit by the same rig; the neon in the window behind |

## Before pictures

The before pictures (the same stages rendered by the build at 9bacd4ed) were kept out of the repository
as the brief asked; they were made with the same spec against that build, and the comparisons above were
made side by side.
