# M6 zone outlines and the frosting's colour boundary (job M6-7)

Made by `npx playwright test tests/e2e/zones.spec.ts` (test build, house donut, `high` preset, 1280 x 800,
software rendering), copied from `artifacts/screens/`. Each `-after` picture was opened and looked at on
2026-12-20 next to the same stage rendered by the build before the job (main at 0ff46538, kept out of the
repository), which is the `-before` picture. Every stage passed its own checks (the player stands in the zone the
stage names, the map is open) and the screens' layout check. The map is drawn by code the job did not change, so
it has one picture each, not a pair. The two `-zoom-before-after` pictures are crops of a before and after pair, one above
the other at full size, cut by hand.

Each ground stage finds a point on the boundary between two zones (the point nearest the Pass, or the one
farthest from it), stands 5 m back on the first zone's side (6 m far out, 2.5 m for the "down" pictures, which
look more steeply at the ground) and looks at it. "Clean" means every tile within 16 m of that point was swept
clean first, so the bare frosting shows: that is where the boundary's shape is plainest.

What the job changed, in one line each: the frosting's colour no longer changes at tile edges; it runs from one
zone's colour to the next over about 2 m (10% to 90%), along a line that wanders with noise at two sizes (1 m and
0.3 m) instead of following the tiles' staircase; the cleaned-glaze tint follows the same line; on tiles that
still hold pieces the blend is held back (per zone, `blendCap` in `src/content/zones.ts`) so each piece keeps its
contrast with the frosting under it. The rules (which tile is in which zone, the reticle, the map, the counts) are
unchanged.

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `zones-near-before.jpg` / `-after.jpg` | Zones 1 and 2 near the Pass, covered as at the start | The pink frosting meeting the next zone's under the pieces. Covered ground hides most of it either way; after, the frosting between the pieces shades across instead of stepping |
| `zones-near-clean-before.jpg` / `-after.jpg` | The same, swept clean round the boundary | Little to see at this distance: pink (1) and peach (2) are close, and the old drawing already filtered the colour across each tile. Both colours read clearly either side; the change is in the next picture |
| `zones-near-clean-down-before.jpg` / `-after.jpg` | The same from 2.5 m, looking down | Before: a straight edge right across the picture where the pink stops, and a step at the left. After: no edge or step; the pink runs into the peach over a stride or two |
| `zones-far-before.jpg` / `-after.jpg` | Zones 7 and 8 far out, covered | The pieces still change at tile edges (one topping per tile is the rule, and honest); the frosting under them softens within each zone's cap |
| `zones-far-clean-before.jpg` / `-after.jpg` | The same, swept clean | Before: the green (8) ends in a straight edge across the middle and a diagonal one at the left, with a square corner at the right. After: none of the three; the green fades into the pale (7) along an uneven line |
| `zones-far-clean-down-before.jpg` / `-after.jpg` | The same from 2.5 m, looking down | Hard to see at full frame; see the zoom below |
| `zones-far-clean-down-zoom-before-after.jpg` | Rows 140 to 520 of the two above, full size, before over after | Before: the green (8) stops at a straight line across the picture, the pale (7) below it, and a diagonal edge at the right. After: neither; the green fades into the pale |
| `zones-far-down-before.jpg` / `-after.jpg` | Zones 7 and 8 covered, from 2.5 m | Almost no difference: on covered ground the blend is held back by the caps and the pieces change at tile edges as before (one topping per tile). No piece sits on a colour it cannot be told from |
| `zones-far-67-clean-before.jpg` / `-after.jpg` | Zones 6 and 7 (the darkest frosting next to the palest), swept clean | The hardest pair. Before: a diagonal straight edge and a right-angle corner. After: a broad soft change |
| `zones-far-67-zoom-before-after.jpg` | The middle of the two above, before over after | The corner and the straight edges before; none after |
| `zones-near-cb-before.jpg` / `-after.jpg` | Zones 1 and 2 covered, colour-blind mode on | The marks on the pieces, unchanged; the frosting the same as without the option (the option changes the pieces, not the frosting) |
| `zones-far-cb-before.jpg` / `-after.jpg` | Zones 7 and 8 covered, colour-blind mode on | The same far out |
| `zones-seat-before.jpg` / `-after.jpg` | First person from the Glazier's seat, 5 m back from the boundary of zones 2 and 3, covered | The boundary at driving height: the same as on foot, the frosting softened under the pieces within the caps |
| `zones-seat-clean-before.jpg` / `-after.jpg` | The same, swept clean | From the seat the boundaries lie far off and low (the pink band and the green beyond it), so the change is small: the stepped lower edge of the pink band at the left becomes an even shade |
| `zones-map.jpg` | The map, zoomed in on the boundary of zones 1 and 2 (swept clean round it) | Unchanged by the job: each tile filled with its own zone's colour and outlined along tile edges, as the rules have it. At this zoom the outline is a coastline of small steps, and the zones read clearly |
| `zones-map-34.jpg` | The map at zoom 2, centred on zones 3 and 4 | The whole donut: the zones' outlines wander like coastlines (the world generation's warp, unchanged), so at map scale they already look organic |

Judgement of the outlines. At map scale and from far off the zones are already organic shapes: the world
generation warps the distance from the Pass with noise, so outlines wander like coastlines and no zone is a ring.
At tile scale they were not: the boundary followed whole tiles, so on clean ground it was a straight edge with
right-angle corners (`zones-far-clean-before.jpg`, `zones-far-67-clean-before.jpg`, `zones-near-clean-down-before.jpg`). That is what the job
softened, in the shader only. The world generation is not changed (`src/sim/` untouched, the same hashes).

Measured without pictures (`tests/rules/zoneblend.test.ts`, the blend as the shader computes it, without the
noise warp, on three seeds): the 50% line's share of points that stand more than 0.1 tile off a straight chord one
tile long (the staircase's corners) is 5.6% on the house donut (5.8% and 5.0% on the others), down from 43.7%
for the tile boundary itself and 30.9% for the tile-filtered colour the shader drew before; the blend's width
(10% to 90%) on straight stretches is 1.8 to 3.6 m round the ring and 2.2 m across the tube; and every zone keeps
its own colour exactly on 29% to 97% of its ground and within a tenth of it on 64% to 99% (zone 2, the thinnest
ring, lowest). `tests/rules/look.test.ts` holds each zone's pieces at 20 or more (CIE76, as lit) against the
frosting under them at every blend the caps allow, in normal and colour-blind views, and the cleaned-glaze tint at
10 or more against the frosting along every blend.
