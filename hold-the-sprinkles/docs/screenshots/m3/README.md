# M3 screenshots

Made by `npx playwright test tests/e2e/screens.spec.ts` (test build, house donut, `high` preset,
1280 x 800, software rendering), copied from `artifacts/screens/`. Each one was opened and looked at on
2026-12-10; what was checked is noted. Every one of them also passed the layout check (no text clipped,
overlapping or off-screen; D61). The two-hour moments start from the reference player's game at 2:00
(`__hts.fixture('2h')`, D87).

| File | Moment | Looked for |
| --- | --- | --- |
| `vac-1280x800.jpg` | The crumb vac at work | The red nozzle in hand, its cone outlined on the glaze ahead, pieces in flight into the nozzle, the tool chip "4.5 m reach · 32° cone · 650 a second" with slot 4, "Crumb Vac: New", the pouch filling |
| `glazier-1280x800.jpg` | On the Glazier, seen from behind | The green deck, the driver in a paper hat at the wheel, the cleared strip behind, "On the Glazier. Choose another tool to climb off.", the hopper, the chip "3.3 m deck · 5.6 m/s" with slot 5; the deck is its own footprint |
| `glazier-seat-1280x800.jpg` | The same from the seat | The steering wheel, the deck's edges ahead, the same HUD |
| `post-1280x800.jpg` | A suction post at work | The red funnel on its stand clearing the nearest tiles first, the heads-up panel with each crew's row and the wages' rate equal to the rows added up (D122), the prompt to place a colony with its key |
| `busbots-1280x800.jpg` | A busbot sweeping its block | The grey box with its yellow roller on a lane, the compass with "Pass 28 m", the wages a minute |
| `zipline-1280x800.jpg` | The zipline tower at the rim of the hole | The tower with its red pulley, the cable across the hole, "Zipline: New" |
| `zip-ride-1280x800.jpg` | Half way across the hole | The far wall and the cable ahead |
| `tube-ride-1280x800.jpg` | Half way down a tube | Teal rings rushing past and "DOWN THE TUBE..." (drawn anew in M7: `../m7/ride/`) |
| `map-1280x800.jpg` | The map two hours in | The placemat ("Printed on a placemat. Please do not wipe."), the frosting as a ring with zone numbers, the hole and the zipline's dashed line across it, the cleared patch with inlets, posts, colonies and five numbered busbots; busbot 1 selected (block done, 89 m away), the busbot list with Give a block, the key, every key in the footer |
| `map-assign-1280x800.jpg` | Giving busbot 1 a block, zoomed in | The cleared rings in their zones' colours, the blocks as rectangles, reach circles dashed; "Busbot 1: pick a block for it to sweep." with the tile's figures (0% clear, about 54.5 a second, 20 s to unload, 97 m) and its two actions; Cancel in the footer |
| `map-assign-tr-1280x800-tr.jpg` | The same in Turkish | HARİTA ("Amerikan servise basılmıştır"), Robot komi, İNCİ SEMTİ, Blok ver, numbers in Turkish form (54,5; %7,4), the footer in Turkish |
| `timeclock-crew-1280x800.jpg` | The Time Clock two hours in | A row for you and for each crew (ants, busbots, suction posts) with trend arrows and a total that is the rows added up (D122); the last five minutes; the efficiency report; the graph with you and the crew stacked; the shift's totals |
| `timeclock-crew-tr-1280x800-tr.jpg` | The same in Turkish | MESAİ SAATİ, every row and heading in Turkish, $9.463,94 |
| `hud-crew-1280x800.jpg` | At work two hours in, the vac in hand | The heads-up panel under the wages with four rows (you, ants, busbots, posts), each with its rate, trend and dollars a minute, and the wages' rate equal to them added up (D122); the compass strip; the vac's chip; the pouch hooked up straight down the tube; the prompt to place an inlet |
| `away-1280x800.jpg` | Back after twenty minutes away | The receipt: time away and crew time on the shift clock, a line for each crew with sprinkles and dollars, tiles finished, a total that adds up (104,560 + 55,454 + 10,315 = 170,329), the deadpan line, Back to work; the wages' rate under it is the crew's in the last minute of the absence |
| `away-tr-1280x800-tr.jpg` | The same in Turkish | SEN YOKKEN, İŞE DÖN, numbers in Turkish form (104.560; $50,1K) |
| `pause-1280x800.jpg` | On break two hours in | The break card ("On break", "The sprinkles will wait.") with Click to get back to work, Settings, Export this shift and Save and clock out over a dimmed world that stands still (the stage checks it, D123); no reticle and no play prompt under it |
| `pause-tr-1280x800-tr.jpg` | The same in Turkish | MOLADASIN, "Şekerler bekler.", İŞE DÖNMEK İÇİN TIKLA, Ayarlar, Bu vardiyayı dışa aktar, Kaydet ve mesaiyi bitir |
| `prompt-1280x800.jpg` | The pointer lost without a break | Only a small Click to get back to work prompt over the running world (the counter and the wages moved on during the settle): no title, no menu, no reticle, no play prompt (D123) |

Known and accepted for M3 (see docs/PROGRESS.md): the fan and the flies come in M5; the backdrop is
still the flat band from M1 and the feedback table's colour waves come with M6.
