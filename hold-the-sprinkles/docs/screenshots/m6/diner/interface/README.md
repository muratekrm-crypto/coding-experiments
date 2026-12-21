# M6 the interface made of diner things (job M6-20)

Made by `HTS_DINER_SHOTS=1 npx playwright test tests/e2e/diner.spec.ts` (test build, house donut, 1280 x 800,
software rendering), copied from `artifacts/diner/` (full-window pictures turned into JPEG at quality 85, close-ups
kept as PNG). Each was opened and looked at on 2026-12-21. The `-before` pictures are the same screens drawn by the
test build before the job (main at 55073173). Every picture of the heads-up display passed the layout check
(`layoutProblems`, tests/e2e/layoutkit.ts) in the same test.

What the job changed, in one line each: the counter is a mechanical counter in a chrome plate (drums shaded dark
at top and bottom in a chocolate window, butter separators in the language's grouping, the share cleared in a
small window of its own); every button is an enamel key tag (10 px corners, a 3 px chocolate outline, a hard 4 px
shadow down and right; 1 px toward the shadow under the pointer, 3 px into it when held, a chosen tab or switch held
in, a refused one flat), with a plain cherry ring round the tag a keyboard or a gamepad has moved to; a pour (and
a busbot's unload) prints a thermal sales slip over the pouch instead of the money pop; and every transition and
animation in the stylesheets is in its class (see the job's report): no generic look anywhere.

| File | Moment | Looked for |
| --- | --- | --- |
| `counter-en.png` | The counter at 31,415,926, English, at the design size (figures 44 px) | The chrome plate, the dark window, eight drums shaded at top and bottom, butter commas, `0% CLEARED` in its own window |
| `counter-tr.png` | The same in Turkish | Dots for grouping, the share as `%0 temizlendi` (set in capitals) |
| `counter-before-after-2x.png` | The counter over the Supply Locker, before on the left, after on the right, 2x | Before: flat cream digits on a chocolate plate, butter caption. After: the drums in the plate |
| `counter-on-display-1280x800.jpg` | A new shift, as the player first sees it | The counter the largest thing on the display, top centre |
| `hud-1280x800.jpg` | The display with everything up at once (a ticket, the credit, the crew's rates, a milestone banner, a commendation, a find, a hint, the pouch); time held, so the drums have not yet rolled down to the shift's count | Key tags and cards, the counter over them all; nothing overlaps |
| `hud-tr-1280x800.jpg` | The display at its fullest in Turkish (tests/e2e/hudlayout.spec.ts with `HTS_LAYOUT_SHOTS=1`, copied from `artifacts/layout/`) | The counter wider than any readout's plate (the wages, the tool), the sales slip over the pouch with the widest lines it can have |
| `hud-tr-150-1280x720.jpg` | The same at 150% text in 1280 x 720 | No room for the slip under the cards at the right: the pay pops under the wages, as it did for every pour before |
| `tag-rest-hover-pressed-4x.png` | The Supply Locker's Close tag at rest, under the pointer and held down by the real mouse, 4x | The tag moves 1 px, then 3 px toward its shadow; the shadow's far edge stays where it is |
| `focus-pad.png` | A buy tag the gamepad's d-pad moved to | The cherry ring 5 px outside the tag |
| `slip-en.png` | A pour paid, English | `SALE`, the count, the price a sprinkle (as many places as it needs, up to four), the total; torn top edge, thermal paper, the monospace face |
| `slip-tr.png` | The same after the language was changed to Turkish while the slip was up, with a credit owed | `SATIŞ`, `şeker`, `tanesi $0,015`, `TOPLAM`, `Yarısı borca gitti` |
| `slip-on-display-1280x800.jpg` | The Turkish slip in place | Over the pouch at the bottom right, clear of the middle and of the cards |
| `receipt-away.png` | The away receipt | The same paper and face as the slip |
| `receipt-ending.png` | The ending's receipt | The same paper and face |
| `title-1280x800.jpg`, `title-before-1280x800.jpg` | The title, no shift yet | Every button a tag; the language tags; before, the same shapes with differing corners and shadows |
| `title-timecard-1280x800.jpg` | The title with a shift in slot 1 | The time card's small tags (export, import, clear) |
| `dialog-1280x800.jpg` | Clearing a slot | The dialog's two tags |
| `break-card-1280x800.jpg` | The break card | The large tag and the four small ones |
| `settings-options-1280x800.jpg`, `settings-controls-1280x800.jpg` | The settings, both tabs | Chosen choices held in; key slots as tags, empty ones dashed, fixed ones dotted and flat |
| `catalog-1280x800.jpg`, `catalog-before-1280x800.jpg` | The Supply Locker | Buy tags; before, the focus ring the screen's first tag got though the screen was opened by the pointer (now shown for the keyboard and pad only, `focus-pad.png`) |
| `handbook-1280x800.jpg` | The handbook | The page tabs as tags, the open page held in |
| `map-1280x800.jpg` | The map | The busbots' tags (at a large text size a tag goes under its row's words, at the right) |
| `perks-1280x800.jpg` | House rules | Put Back tags on the slates |
| `plaques-1280x800.jpg` | Commendations | Plates unchanged |
| `tickets-1280x800.jpg` | Order tickets | The swap tag on the ticket |
| `lostfound-1280x800.jpg` | Lost and found | The bonus labels are small square tabs, no longer pills |
| `clock-1280x800.jpg` | The time clock | Its two tags |
| `away-1280x800.jpg` | The away receipt over the game | The receipt and its tag |
| `ending-1280x800.jpg` | The ending's receipt | The receipt and its tag |
| `credits-1280x800.jpg` | The credits | One tag |

Measured without pictures: `tests/content/dinerlook.test.ts` reads every stylesheet under `src/ui/` (each
transition 120 to 180 ms and eased out; each animation one the motion table `tests/content/motiontable.ts` names,
in its time; only the new tab's blink loops; the key tag's sizes; no button class with a shape or motion of its
own; no blur, purple gradient, dark-blue panel, pill, serif or "01" label), and `tests/e2e/diner.spec.ts` reads the
computed style of every button and every element on every screen, and moves the real mouse over and down on one
button of each kind.
