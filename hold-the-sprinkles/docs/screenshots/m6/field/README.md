# M6 the near and far field agree (job M6-19)

Made by `HTS_FIELD_SHOTS=after npx playwright test tests/e2e/field.spec.ts -g "frames of docs"` (test build,
1280 x 800, software rendering), and by the same test with `HTS_FIELD_SHOTS=before` run against the build before
the job (main at 925e33a8 with only this job's test hooks `h.field`, `h.daylight` and `h.cost` added, built with
`vite build --mode test` into a scratch folder kept out of the repository). The test writes its frames to
`artifacts/field/pics/`; the full frames here are those frames as JPEG (quality 88), and the three composites are
crops of them, put side by side for looking. Each picture was opened and looked at on 2026-12-21.

What the job changed, in one line each: the far field is drawn from a texture of every cell's pieces (their
count and their colours, from the grid), lit as the faces the eye sees of them and covering the glaze as much as
the pieces' models do at that angle; the near field hands its pieces to the frosting one by one over the last
metres of its reach (each piece by a fixed turn of its own, so nothing pops and no line is left); the painted
pieces hide the ground behind them as the models do; ground with a few sprinkles left is drawn as worked glaze,
so it never reads as clean from afar.

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `radius-standing-before-1280x800.jpg` | High, in the Coconut zone, looking 13 m ahead | The near field (High's reach was 17 m) ends in a line; past it the ground is flat tan, as if clean |
| `radius-standing-after-1280x800.jpg` | The same | No line: the pieces thin into a speckle of the same colours, out to the horizon |
| `radius-walking-before-1280x800.jpg` | The same, 0.6 m on | The same line and the same tan beyond it, the line 0.6 m further on |
| `radius-walking-after-1280x800.jpg` | The same | Nothing at the radius; the ground looks the same as standing |
| `colours-high-1280x800.jpg` | High, standing in zones 2, 3, 7 and 9, the patch 24 m ahead; crops of 420 x 180 px left of the middle of the frame | Columns: the far field before, the far field after, and after with a patch 2.4 m round the point drawn as the near field's pieces. Before: plain frosting colours (pink, lilac, khaki, white). After: the pieces' colours, speckled; the patch of near pieces hard to find (zone 9 shows its far edge, where the held patch stops) |
| `sparse-20m-before-1280x800.jpg` | High, Coconut zone: a block of 3 x 2 tiles thinned to 5% (left) beside a cleaned block (right), 20 m off | One green rectangle: the thinned block looks as clean as the cleaned one, and the untouched ground round it tan |
| `sparse-20m-after-1280x800.jpg` | The same | The thinned block darker and mottled (worked glaze with pieces on it), the cleaned block bright; the untouched ground speckled |
| `sparse-zoom-1280x800.jpg` | The two blocks 10, 20 and 40 m off, before and after; 640 x 66 px round the middle of each frame, twice up | Before: at 10 m (still the near field) the thinned block shows its pieces, at 20 and 40 m it is as clean as the cleaned one. After: the thinned block stays apart from the cleaned one at every distance |
| `long-view-before-1280x800.jpg` | High, the long view across the hole from the first zone | The far side of the donut in flat pinks and browns |
| `long-view-after-1280x800.jpg` | The same | The far side speckled with the colours of its pieces |
| `painted-field-1280x800.jpg` | The test preset, the colour-blind test's view (zone 1, the Chocolate Side beyond), the top rows (5 to 9 m out), left two thirds, 1.5 times up | Rows: the painted field before, the painted field after, and the same ground drawn as the near field's pieces. Before: pieces drawn fat and blocky. After: as long and as thick as the pieces, and as dense |

Measured without looking (`tests/e2e/field.spec.ts`, run 2026-12-21): the far colour of a patch against the same
patch as near pieces, mean dE 2.33 (zones 1 to 5) and 2.78 (6 to 10) at the test preset, 2.48 at High (before:
about 8 at High, up to 23 at the test preset); the steepest colour step across the hand-over band no larger than
elsewhere on the same ground; a thinned block apart from a cleaned one by dE 5.5 or more out to 40 m (before
1.1 to 3.2), and a cleaned block next to sprinkles within dE 0.23 of a cleaned block with nothing round it.
