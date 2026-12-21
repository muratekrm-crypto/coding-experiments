# M6 colour-blind mode, the reticle's name, the high-contrast reticle (job M6-13)

Made by `npx playwright test tests/e2e/screens.spec.ts -g "screen: (cb-zone|reticle-contrast)"` (test build,
`high` preset unless the name says `low`, 1280 x 800, software rendering), copied from `artifacts/screens/`;
25 stages, all passed the screens' layout check (6.8 min, 26 to 42 s each). Each was opened and looked at on
2026-12-20. The two `-zoom` files are crops of those pictures, made for looking and kept for the reader.

Every stage is new with this job: in each zone, every certificate owned, the Plating Tweezers on a piece 2.3 m
ahead (`IN_ZONE` in `tests/e2e/stage.ts` steps the aim until something is in the catch), the pieces as models
in the lower half of the view and out to the painted field at the top. `cb-zone-N` has colour-blind mode on,
`cb-zone-N-off` is the same moment with it off (the display palette, unchanged by this job). The name under the
reticle (`src/ui/reticledata.ts`) is shown in every picture, with the option on or off.

What the job changed, in one line each: colour-blind mode swaps in a palette judged as lit, at every time of day,
for normal sight and for protanopia, deuteranopia and tritanopia (`tests/rules/look.test.ts`), and puts a coarse
dark (or, on dark pieces, light) pattern on each variant but one per topping, the same on the pieces drawn as
models and in the painted field; zone 1's purple is a blue-violet now, not a pink (D282); the reticle names the
piece it is on; the high-contrast reticle is a wide yellow ring outlined in black, and its name tag goes black
and yellow.

| File | Moment | Looked for |
| --- | --- | --- |
| `cb-zone-1-1280x800.jpg`, `cb-zone-1-off-…` | Zone 1, The Classic: rainbow jimmies on pink | On: red half dark, orange dark at both ends, yellow plain, green striped, blue banded, purple dark along one side; purple reads blue-violet beside the pink frosting. Off: the display colours. "Green jimmy" under the reticle on the green jimmy it sits on |
| `cb-zone-1-zoom.png` | A crop round the reticle of the two above, enlarged to 960 x 480 each; on above, off below | The patterns on single jimmies: the bands follow each piece's length, whichever way it lies |
| `cb-zone-2-…`, `cb-zone-2-off-…` | Zone 2, Chocolate Side: chocolate jimmies | Dark plain, milk banded, white with ends dark; off: the three browns and white only |
| `cb-zone-3-…`, `cb-zone-3-off-…` | Zone 3, Confetti Row: quins on lilac | Pink half, yellow plain, mint banded, white ends, coral striped; "Mint quin" |
| `cb-zone-3-1280x800-tr.jpg` | The same in Turkish | "Nane yeşili pul şeker" under the reticle, the HUD in Turkish |
| `cb-zone-4-…`, `cb-zone-4-off-…` | Zone 4, Hundreds & Thousands: nonpareils | Red plain, white half (its dark half shows on the mint), blue banded, yellow ends, pink striped |
| `cb-zone-5-…`, `cb-zone-5-off-…` | Zone 5, Star Quarter: stars on blue | Yellow plain, pink half, orange banded, white ends; "Yellow star" |
| `cb-zone-6-…`, `cb-zone-6-off-…` | Zone 6, Pearl District: pearls on chocolate | Ivory plain, blush half, silver banded; "Silver pearl" |
| `cb-zone-7-…`, `cb-zone-7-off-…` | Zone 7, The Crunch: crushed nuts on cream (the palest frosting) | Almond banded, hazelnut plain, pistachio half; the dark marks show on the pale crumbs |
| `cb-zone-8-…`, `cb-zone-8-off-…` | Zone 8, Coconut Flats: coconut curls | Snow half, golden ends, toasted plain. The half on the curled pieces looks uneven: the arch bends the piece's length out of the view |
| `cb-zone-9-…`, `cb-zone-9-off-…` | Zone 9, Rock Candy Ridge: rock candy on violet | Ice plain, rose half, amber banded, aqua ends; "Amber rock candy" |
| `cb-zone-10-…`, `cb-zone-10-off-…` | Zone 10, The Gilded End: gold leaf on maroon (the darkest frosting) | Gold plain, rose gold half, white gold banded (white, grey, white) |
| `cb-zone-1-low-…`, `cb-zone-1-low-off-…` | Zone 1 on the Low preset (models within 8.5 m) | Beyond 8.5 m, at the top, the painted field: the next zone's chocolate jimmies carry their patterns there too (on), plain browns (off) |
| `reticle-contrast-pale-1280x800.jpg` | Zone 7, colour-blind mode off, the high-contrast reticle on | A yellow ring outlined in black, wider than the plain one, the hole as before; "Crushed pistachio" on a black tag in yellow with a yellow edge |
| `reticle-contrast-dark-1280x800.jpg` | Zone 10, the same | The same ring on maroon and gold leaf; "White gold leaf" |
| `reticle-contrast-zoom.png` | Crops round the reticle, enlarged to 640 x 320 each: zone 7 above, zone 10 below; high-contrast left, plain (`cb-zone-7-off`, `cb-zone-10-off`) right | The high-contrast ring stands out on cream crumbs and on maroon; the plain one (chocolate and butter, thinner) is lost against the pistachio and the gold leaf |

Measured without pictures: `tests/rules/look.test.ts` ("the colour-blind palette, as lit and as seen with each
kind of colour blindness"); on the picture: `tests/e2e/colourblind.spec.ts` (the palette and the patterns change
the near rows and the painted rows; the high-contrast ring's black and yellow pixels on cream and maroon).

## The compass strip's marks (job M6-25b; CMF-027, D434)

`compass-1280x800.jpg` was made by `npx playwright test tests/e2e/screens.spec.ts -g "screen:
diner-closing"` on 2026-12-21 (the 4-hour fixture, test build of job M6-25b's final tree, the code of its
merge). The three PNG files are crops of the strip under the counter, enlarged for looking: the first from
that picture, the other two from pictures the job staged for them at 100% and 80% text (its picture scripts
were not kept); the colour visions are simulated with Machado matrices. Each was opened and looked at on
2026-12-21. The same moment before the change is `docs/screenshots/m6/diner/diner-closing-1280x800.jpg`,
whose strip draws an inlet and a post as the same circle.

| File | Moment | Looked for |
| --- | --- | --- |
| `compass-1280x800.jpg` | The 4 h fixture (closing): inlets, suction posts and a ticket ahead on the strip | The strip under the counter, the rest of the heads-up display as before |
| `compass-strip-x3.png` | Its strip, enlarged three times | Inlets: aqua rings round a dark dot; posts: cherry discs with a pale bar down them, even where two overlap; the ticket: a pale square with its cherry rule across it |
| `compass-colour-vision-100.png` | The strip at 100% text: as seen, then with protanopia, deuteranopia and tritanopia simulated, then in grey; colour-blind mode off (upper five) and on (lower five); made before the ticket's rule was added | In every row, inlets are light rings round a dark centre and posts dark discs with a light bar; colour-blind mode changes nothing on the strip |
| `compass-pass-ticket-80.png` | The Pass and a ticket side by side at 80% text (the Pass's label hidden for room), the same five ways | The Pass a plain square, the ticket a square with a rule across it: apart by shape where butter and the ticket's green look alike to protan and deutan eyes |
