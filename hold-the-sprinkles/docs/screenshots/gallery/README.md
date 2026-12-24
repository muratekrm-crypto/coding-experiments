# The gallery: the game at its best (DEL-013, job M7-5)

Thirteen moments in the order of a shift, one still each, as the player sees them: the nine the brief names, and
four more that show what the game is (a find, the diner at dusk, Last Call, the game in Turkish).

| File | The moment |
| --- | --- |
| `01-first-pluck.jpg` | The first pluck: with the button held, one is down ("One down. The rest are watching.") and the second is on its way to the pouch. |
| `02-first-clean-tile.jpg` | The first clean tile, a few steps from the Pass: the last few leap off it by themselves. |
| `03-ants-at-work.jpg` | Ants at work: a file of them carries confetti home, a piece each, over the glaze they have cleaned. |
| `04-a-find.jpg` | A find, two hours in: the brush has turned up a marble among the chopped nuts ("Somebody has lost one of theirs."). |
| `05-the-map.jpg` | The map mid-game, three hours in: the whole donut on the placemat, 26.4% cleared, the crew at work on it. |
| `06-popping-candy.jpg` | A popping-candy chain, a third of a second after the pluck that lit it: the fuse races down the vein. |
| `07-clean-lane.jpg` | The Glazier leaves a clean lane through the coconut, three hours in, the driver's view turned back over it. |
| `08-the-fan.jpg` | The fan: a gust on its way out through the gold leaf, four hours in, the flies at their flag. |
| `09-dusk.jpg` | The diner at dusk, out on the Glazier: the customer at Table 7, and the window's neon in the clean glaze. |
| `10-last-call.jpg` | Last Call: a beacon over every patch of gold leaf that is left, the customer waiting behind them. |
| `11-the-last-sprinkle.jpg` | The last sprinkle in its spotlight, with a sign from management ("Do not remove yet."). |
| `12-the-ending.jpg` | The ending: under the staff party's banner, the giant hand has put the donut back, and one more ticket prints ("Actually... could I get sprinkles on that?"). |
| `13-in-turkish.jpg` | The order the game opens with, in Turkish: "SADE OLSUN" (hold the sprinkles), stamped "SADE OLMADI". |

Twelve of them keep the heads-up display just as it is at that moment, because the counter, the tickets and the
cards are half of what the game says (in the cold open that is only the key that skips it). `09-dusk.jpg` is taken
without it: its moment is the world, and the cards would lie over the customer and the neon.

How they were made: the test build, the house donut, the `high` preset, 1920 x 1080, software rendering, JPEG at the
best quality that keeps a file under 400 kB. The game itself draws all of it; the test hooks set the scene and stop the
clock: a new shift (01 and 02), a new shift given the money for five ant colonies and run on for seven minutes (03), the
reference player's shift at two, three and four hours, at Last Call and with one sprinkle left (04 to 12), and a new
shift's cold open (13). All were taken anew from the finished game (job M7-6), and each was opened at full size and
looked at, on 2026-12-24.

To take them again (both builds are needed, `npm run build` and `npm run build:test`):

```bash
HTS_GALLERY_SHOTS=1 npx playwright test tests/e2e/gallery.spec.ts                  # all, about 17 minutes here
HTS_GALLERY_SHOTS=1 npx playwright test tests/e2e/gallery.spec.ts -g "gallery 07"  # one of them
```

They are written to `artifacts/gallery/`; copy the ones to keep into this folder. A stage that does not come to its
moment fails, so a picture is never of something else. Without the variable every test of the spec is skipped, and
`npm run verify` does not wait for it.
