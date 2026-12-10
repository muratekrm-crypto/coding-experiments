# M2 screenshots

Made by `npx playwright test tests/e2e/screens.spec.ts` (the shift screens) and
`npx playwright test tests/e2e/saves.spec.ts -g "title screen"` (the title, settings and credits), test
build, house donut, `high` preset, 1280 x 800, software rendering, copied from `artifacts/screens/`.
Each one was opened and looked at on 2026-12-09; what was checked is noted. Every one of them also
passed the layout check (no text clipped, overlapping or off-screen; D61).

| File | Moment | Looked for |
| --- | --- | --- |
| `catalog-1280x800.jpg` | Supply Locker over the Pass after a few purchases | Laminated menu, five tabs (two blinking dots), PAID stamps, current -> next values, locked row with its requirement, counter and wages still in view, no gap in the canvas above the card |
| `catalog-tr-1280x800-tr.jpg` | The same in Turkish | MALZEME DOLABI, ÖDENDİ, decimal commas (3,6/sn, $2.500), Turkish capitals (CIMBIZ, PASTA FIRÇASI) |
| `placing-1280x800.jpg` | Placing the first tube inlet | Translucent ghost with rising bands, the placement ring on the glaze, the prompt with both keys, the tool lowered |
| `inlet-1280x800.jpg` | The inlet set down | Teal pipe, chrome collar and band, aqua funnel, "Tube inlet placed" notice |
| `ants-1280x800.jpg` | An ant colony after ten seconds | Kraft box with doors and pennant, a dotted line of ants to the cleared patch, the heads-up rates panel (you and ants, $/min) under the wages |
| `brush-1280x800.jpg` | The pastry brush at work | Brush in hand, the disc outline at the reticle, cleared discs, tool chip "20 cm disc · 1 per second" with slots 1 and 2 |
| `scraper-1280x800.jpg` | The second scraper lane, looking down | Blade in the world with the pole to the grip, the strip outline ahead, the first lane cleared on the left with the faint guide at its edge, "Chocolate Side certified." |
| `timeclock-1280x800.jpg` | The Time Clock after a pouchful plucked at the start and a minute of ants at the end | Rates for you and ants with a total, both trend arrows (you down in cherry, ants up in teal), the last five minutes in percents (5.2%, 94%, 0.3%), the full-pouch suggestion, the graph (your bar early, the ants late), shift totals |
| `title-empty-1280x800.jpg` | The title screen on a first visit | Name and subtitle, New shift focused (no Continue while every slot is empty), Settings, Credits, the language switch with English marked, three empty time cards with Start a shift and Import, the Pass blurred behind |
| `title-cards-1280x800.jpg` | The title with slot 1 saved, slot 2 damaged, slot 3 empty | Continue names the slot and its time on shift; each card shows time on shift, cleared (percent and sprinkles left), earned, zones open and the last punch; slot 2 has the DAMAGED stamp, a red stub, the plain note and Export the damaged save; Clear only on saved slots |
| `title-damaged-dialog-1280x800.jpg` | Opening the damaged slot | The dialog says what happened (the newest save does not match its checksum), when the newest good backup was taken, that the damaged save stays and can be exported; three actions, the backup one first |
| `title-damaged-dialog-1280x800-tr.jpg` | The same in Turkish | The whole dialog and the cards in Turkish, numbers in Turkish form (%0,000019, 31.415.920), the date as "9 Ara 2026 23:46" |
| `settings-1280x800-tr.jpg` | Settings opened from the title, in Turkish | Only settings that already do something; language (browser, English, Türkçe), hold or toggle pairs, switches, sliders with their values in Turkish form ("%15", "1,6"); the list scrolls inside the card and Close stays in view |
| `credits-1280x800-tr.jpg` | Credits in Turkish | The marked placeholder for the maker's name (no invented studio or person), the software, fonts and test tools used with the licence each one declares, the line saying every picture and sound is made by the game's own code |

Known and accepted for M2 (see docs/PROGRESS.md): the colour wave and gloss wipes of the feedback
table come with M6; the backdrop is still the flat band from M1.
