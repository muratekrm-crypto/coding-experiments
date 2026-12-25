# M6 screenshot matrix (job M6-15)

Made by `npx playwright test tests/e2e/matrix.spec.ts` (test build, software rendering, the stub pad of
`tests/e2e/pad.ts`), which writes every cell to `artifacts/matrix/<size>/<lang>-<device>/<cell>.jpg` (JPEG quality
80) with a report of what the checks found in each; the contact sheets are made from those by
`node tools/matrix-sheets.ts --width 300 --quality 62`. First kept on 2026-12-21; taken anew from the finished game by
the final `npm run verify` on 2026-12-25 (job M7-6), and looked at that day (the full-size ones several to a page, the
sheets whole). The display's cells were taken once more the same day and the sheets made again with them (D559: before,
a purchase's line and the fork's gauge were missing from some).

The matrix: 6 sizes (1280 x 720, 1280 x 800, 1366 x 768, 1920 x 1080, 2560 x 1440, 3440 x 1440) x 3 languages
(English, Turkish, the pseudo-locale 40% longer) x 53 pictures = 954 cells. The 53 per size and language are 32 with
the keyboard and mouse (every cell in `tests/e2e/matrixcells.ts`) and 21 again with the pad in use (the title's and
play's cells: their prompts, footers and focus ring). Every cell passed every check: no text under the size floor,
nothing cut off or overflowing, nothing off the window, no two controls meeting, the heads-up display's pieces
apart and the twelve that give way to nothing all up (the HUD cells), and the focus in view (the pad cells).
`tests/content/matrixcells.test.ts` holds the list against the code: a screen, interface class, overlay, settings tab or
fixture added later and not in the list fails.

Added since: the trial shift's three cells (`trial-title`, `trial-over`, `trial-over-unsaved`; job S-1, D560), with the
keyboard and with the pad, so 59 pictures per size and language, 1,062 in all. The 108 new ones were taken on 2026-12-25
and passed every check. `docs/screenshots/s1/` shows the same screens; the sheets here take them in when the matrix is next
made as a whole.

What is kept here (24 MB, 113 files): the whole matrix as 18 contact sheets, one per size and language; every cell
full size at 1280 x 800 in English and Turkish with the keyboard and mouse and in English with the pad; the
heads-up display at its fullest at the five other sizes. The rest (the pseudo-locale and the other sizes full size,
201 MB) is made again by the spec.

## Contact sheets (`sheets/`)

| File | What | Looked for / saw |
| --- | --- | --- |
| `sheets/<W>x<H>-en.jpg` (6) | Every English cell at that size, labelled, the pad's beside the keyboard's | Each screen whole, nothing over the HUD that should not be; the title "53 pictures, every one checked clean" |
| `sheets/<W>x<H>-tr.jpg` (6) | The same in Turkish | The Turkish words in every screen (SADE OLSUN, MALZEME DOLABI, KAYIP EŞYA...), the dotted capitals; nothing cut |
| `sheets/<W>x<H>-pseudo.jpg` (6) | The same in the pseudo-locale (every string 40% longer, accented) | The screens reflow or scroll for the longer words; the world's lettering is in the pseudo-locale too (signs, chalkboard): judged by eye only, see below |

At 2560 x 1440 and 3440 x 1440 the screens and the HUD keep their size and sit in the middle with the world around
them; seen on every sheet.

## Every cell at 1280 x 800 (`1280x800/en-kbm/`, `1280x800/tr-kbm/`, `1280x800/en-pad/`)

The play cells are two hours into the reference shift (the `2h` fixture), at the Pass. Each row is one cell; the
pad picture exists for the title and play cells.

| Cell | Moment | Looked for / saw |
| --- | --- | --- |
| `title` | The title, the clock frozen, slot 1 holding a shift | Menu, languages and three time cards apart; on the pad the ring on Continue and the note "No sound yet..." |
| `title-dialog` | Clearing slot 1 (keyboard); Import on the pad | The dialog over the dimmed title, its buttons whole; on the pad "The browser opens its file window only for a click or a key", Close ringed |
| `settings-1` | Settings over the title, the options tab | Rows, toggles and sliders apart; the footer with keys (or the pad's d-pad and LB RB) |
| `settings-2` | The controls tab | The four binding columns, the Default buttons; "Lane lock: keep this heading" wraps in its cell, nothing meets |
| `credits` | The credits over the title | The licence list whole, Close ringed |
| `clockin` | The clock-in card | HOLD THE SPRINKLES / SADE OLSUN over the Pass, the button whole |
| `prompt` | The click-to-resume prompt | One button; the pad's "PRESS B TO GET BACK TO WORK" |
| `break` | The break card | The four small buttons in one row in English and Turkish ("Kaydet ve çıkış kartı bas" fits) |
| `break-settings` | Settings over the break card | The same settings, the break card under it |
| `break-unsaved` | The break card while the shift is not being saved (the disk is full) | A line in red in a box of its own, "Storage is full, so this shift is not being saved. Export it to keep it.", over the button; the four small buttons still in one row |
| `leave-unsaved` | The question asked before a shift that cannot be saved is left, once the shift has been exported | How old the last good save is, the name of the exported file, and Export this shift (ringed), Clock out without saving and Cancel in one row |
| `placing` | Placing a free inlet seven metres out, looking down the slope | The ghost funnel on the glaze, the ring, and the prompt "Tube inlet: LMB to set it down · E to put it away" (pad: A / B) |
| `catalog` | The Supply Locker | The rows with a photograph each, the stars, the price buttons; the Turkish "SON SEVİYE" in two lines inside its button |
| `map` | The map | The placemat, the busbot list, the key (scrolls); the long footer on one line |
| `tickets` | The order tickets | The rail's ticket with Swap, the spindle (scrolls) |
| `lostfound` | Lost & Found | The bonuses' chips wrap in two lines; the cards in two columns |
| `plaques` | The commendations | Nine plaques, earned and not yet |
| `perks` | The house rules | Six cards with Put back; the Turkish "Geri ver" |
| `clock` | The Time Clock | The four boxes; the Turkish "Robot komiler" and "Vakum direkleri" wrap in their column |
| `handbook` | The Employee Handbook | The pages in the column (scrolls), the page beside it with its photograph |
| `away` | The away receipt, twenty minutes of the crew's work | The receipt whole over the Pass, Back to work ringed; the world drawn again in each language (the signs follow) |
| `hud`, `hud-banner` | The display at its fullest, four hours in (`tests/e2e/layoutkit.ts` fullHud), with a milestone's banner | Every piece apart: the three tickets, the counter, the hint, the wages with the next decoration, the plaque card, the find, the sales slip, the tool card with a purchase's line over it, the fork's gauge over the prompt, the shift clock |
| `fx-5min` ... `fx-last` | The seven fixtures as they leave the display and the world | The HUD of each stage (pouch, hopper, crew rows, the flies' row) whole; the counter's leading zeros at the end |
| `ending`, `ending-credits` | The ending's receipt after the bell, and rolled to its foot | SPRINKLES HELD stamped, the sprinkle lines adding to 31,415,926; the credits and the two buttons |

## The heads-up display at every size (`hud/`)

| File | Moment | Looked for / saw |
| --- | --- | --- |
| `hud/<W>x<H>-hud.jpg` (5) | The display at its fullest at 1280 x 720, 1366 x 768, 1920 x 1080, 2560 x 1440, 3440 x 1440 | The same pieces apart at each size, the purchase's line ("Hand-Picked Premium: 13.6 cm") over the tool card and the fork's gauge over the prompt among them (D559) |
| `hud/<W>x<H>-hud-banner.jpg` (5) | The same with the milestone's banner | The banner under the counter, the hint under the banner, never over it (after a resize too: the fix below); at 1280 x 720 there is no room for it, and the hint waits until the banner has gone (D348) |

## What the matrix found, and what was fixed

- The hint line met a milestone's banner after the window changed size while the banner hung (1920 x 1080 and
  2560 x 1440): the banner's height was measured once. Fixed in `src/ui/hud.ts` (measured again as it changes).
- The money that pops (the drip) sat over the stars' plate when the display is narrow (150% text at 1280 x 720):
  fixed in `src/ui/hud.css`. Then it still covered the first word of the card under the wages for its two seconds; since
  D453 it stands on the foot of the wages' own plate, in the rate's place, and covers no word of anything.
- With the pad, A on a control scrolled out of view (the tickets read to their end) pressed it unseen: fixed in
  `src/ui/focusnav.ts` (the first A, or a move toward it, brings it into view; the next press presses it).

## Seen in the pictures and not caught by a check (left as they are)

- The HUD cells show every piece at once, each with the longest words the game can put there (since D557 the hint too:
  two new pages of the handbook by name): a display as full as that is the staging's, not a moment of the game.
- The counter shows leading zeros at the end (`00,000,001`), as an odometer does; it rolls between frames in some
  pictures (`hud-banner`).
