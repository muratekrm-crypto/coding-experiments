# M6 screenshot matrix (job M6-15)

Made by `npx playwright test tests/e2e/matrix.spec.ts` (test build, software rendering, the stub pad of
`tests/e2e/pad.ts`), which writes every cell to `artifacts/matrix/<size>/<lang>-<device>/<cell>.jpg` (JPEG quality
80) with a report of what the checks found in each; the contact sheets are made from those by
`node tools/matrix-sheets.ts --width 300 --quality 62`. Copied here from `artifacts/matrix/` on 2026-12-21; each was
opened and looked at that day (the full-size ones four to a page, the sheets whole).

The matrix: 6 sizes (1280 x 720, 1280 x 800, 1366 x 768, 1920 x 1080, 2560 x 1440, 3440 x 1440) x 3 languages
(English, Turkish, the pseudo-locale 40% longer) x 49 pictures = 882 cells. The 49 per size and language are 30 with
the keyboard and mouse (every cell in `tests/e2e/matrixcells.ts`) and 19 again with the pad in use (the title's and
play's cells: their prompts, footers and focus ring). Every cell passed every check: no text under the size floor,
nothing cut off or overflowing, nothing off the window, no two controls meeting, the heads-up display's pieces
apart (the HUD cells), and the focus in view (the pad cells). `tests/content/matrixcells.test.ts` holds the list
against the code: a screen, interface class, overlay, settings tab or fixture added later and not in the list fails.

What is kept here (21 MB, 107 files): the whole matrix as 18 contact sheets, one per size and language; every cell
full size at 1280 x 800 in English and Turkish with the keyboard and mouse and in English with the pad; the
heads-up display at its fullest at the five other sizes. The rest (the pseudo-locale and the other sizes full size,
189 MB) is made again by the spec.

## Contact sheets (`sheets/`)

| File | What | Looked for / saw |
| --- | --- | --- |
| `sheets/<W>x<H>-en.jpg` (6) | Every English cell at that size, labelled, the pad's beside the keyboard's | Each screen whole, nothing over the HUD that should not be; the title "49 pictures, every one checked clean" |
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
| `placing` | Placing a free inlet seven metres out, looking down the slope | The ghost funnel on the glaze, the ring, and the prompt "Tube inlet: LMB to set it down · E to put it away" (pad: A / B) |
| `catalog` | The Supply Locker | The rows, the stars, the price buttons; the Turkish "SON SEVİYE" in two lines inside its button |
| `map` | The map | The placemat, the busbot list, the key (scrolls); the long footer on one line |
| `tickets` | The order tickets | The rail's ticket with Swap, the spindle (scrolls) |
| `lostfound` | Lost & Found | The bonuses' chips wrap in two lines; the cards in two columns |
| `plaques` | The commendations | Nine plaques, earned and not yet |
| `perks` | The house rules | Six cards with Put back; the Turkish "Geri ver" |
| `clock` | The Time Clock | The four boxes; the Turkish "Robot komiler" and "Vakum direkleri" wrap in their column |
| `handbook` | The Employee Handbook | The thirteen pages in the column, the page beside it |
| `away` | The away receipt, twenty minutes of the crew's work | The receipt whole over the Pass, Back to work ringed; the world drawn again in each language (the signs follow) |
| `hud`, `hud-banner` | The display at its fullest, four hours in (`tests/e2e/layoutkit.ts` fullHud), with a milestone's banner | Every piece apart: the three tickets, the counter, the hint, the wages with the next decoration, the plaque card, the find, the sales slip, the tool card, the shift clock |
| `fx-5min` ... `fx-last` | The seven fixtures as they leave the display and the world | The HUD of each stage (pouch, hopper, crew rows, the flies' row) whole; the counter's leading zeros at the end |
| `ending`, `ending-credits` | The ending's receipt after the bell, and rolled to its foot | SPRINKLES HELD stamped, the sprinkle lines adding to 31,415,926; the credits and the two buttons |

## The heads-up display at every size (`hud/`)

| File | Moment | Looked for / saw |
| --- | --- | --- |
| `hud/<W>x<H>-hud.jpg` (5) | The display at its fullest at 1280 x 720, 1366 x 768, 1920 x 1080, 2560 x 1440, 3440 x 1440 | The same pieces apart at each size; at 1280 x 720 the purchase's stat ("Hand-Picked Premium: 13.6 cm") still up over the tool card (the pictures are taken a few seconds apart) |
| `hud/<W>x<H>-hud-banner.jpg` (5) | The same with the milestone's banner | The banner under the counter, the hint under the banner, never over it (after a resize too: the fix below) |

## What the matrix found, and what was fixed

- The hint line met a milestone's banner after the window changed size while the banner hung (1920 x 1080 and
  2560 x 1440): the banner's height was measured once. Fixed in `src/ui/hud.ts` (measured again as it changes).
- The money that pops (the drip) sat over the stars' plate when the display is narrow (150% text at 1280 x 720):
  fixed in `src/ui/hud.css` (it hangs from the purse, under the stars, then).
- With the pad, A on a control scrolled out of view (the tickets read to their end) pressed it unseen: fixed in
  `src/ui/focusnav.ts` (the first A, or a move toward it, brings it into view; the next press presses it).

## Seen in the pictures and not caught by a check (left as they are)

- For its two seconds the drip's pop (`+$9,999.00 the drip`) covers the first word of the card under the wages (a
  plaque's "COMMENDATION" here): a notice that passes over the column is allowed by the HUD check (D-record in the
  job report); the plaque's card stays up eight seconds after it.
- The HUD cells' hint is the longest hint the table holds with placeholder keys (`LMB` written out, not a key cap):
  that is the staging, not the game.
- The counter shows leading zeros at the end (`00,000,001`), as an odometer does; it rolls between frames in some
  pictures (`hud-banner`).
