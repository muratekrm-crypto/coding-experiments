# M6 the heads-up display's layout, window scale and text scale (job M6-9)

Made by `HTS_LAYOUT_SHOTS=1 npx playwright test tests/e2e/hudlayout.spec.ts tests/e2e/textsize.spec.ts`
(test build, house donut, `high` preset for the heads-up display, software rendering), copied from
`artifacts/layout/` (the 3440 wide one re-saved at JPEG quality 78 to keep it small). All were taken anew from the
finished game (job M7-6), and each was opened and looked at, on 2026-12-24. Every one passed the checks of the test
that made it: no two pieces of the display
meet, nothing past the window's edge, nothing over the middle of the view but the reticle and its name, the
counter the largest thing on the display, no text overflowing its box, body text at 16 px and nothing under
12 px (both times the text size).

The display is staged at its fullest, four hours into a shift: three tickets on the rail, a plaque's card and a
find's card up at once, nine stars, a debt on the shift, the shift clock and the performance lines on, the rate
panel open, the dowsing fork's gauge out, a purchase's stat, the prompt line and the hint line with the longest
words each can show (in English the longest hint is the notice that an order went back in the deck), and in the
`-banner` pictures a milestone's banner too.

What the job changed, in one line each: the display keeps to a grid (left column the rail, then the tool card at
the bottom; right column the wages and the stars, what is owed, the rate panel, the performance lines and the
cards, then the pouch at the bottom; the centre the counter, the compass or hint, the prompt and the clock), in
rem, so the window's scale and the text size move it together; at an ultrawide window the corners keep to a
centred 16:9 area; a short display (in rem: a small window or a large text size) lets the pieces that can wait
give way, in a fixed order; body text on every screen is 1 rem (16 px at 100%); the screens reflow by rem, not by
window pixels, so a large text size gets the narrow layouts.

The six window sizes at 100% belong to the screenshot matrix since D461 (`tests/e2e/matrix.spec.ts`, cells `hud` and
`hud-banner`): their rows name its pictures, which lie beside this folder.

| File | Moment | Looked for |
| --- | --- | --- |
| `../matrix/1280x800/en-kbm/hud.jpg` | The design size, 100% | The grid: rail top left, tool card and stat bottom left, wages and stars top right, the two cards under them (the debt, rate panel and performance lines give way while both cards are up), the pouch bottom right, the counter top centre with the compass and the hint under it, the fork's gauge, the prompt and the clock bottom centre. Nothing meets; the reticle and its name are clear |
| `../matrix/hud/1280x720-hud.jpg` | 1280 x 720, 100% | The same grid 80 px shorter: the bottom row moves up, nothing else changes |
| `../matrix/hud/1366x768-hud.jpg` | 1366 x 768, 100% | The same grid, wider: the hint line fits on one line |
| `../matrix/hud/1920x1080-hud.jpg` | 1920 x 1080 (scale 1.35) | Everything 1.35 times larger, laid out the same; the root is 21.6 px |
| `../matrix/hud/2560x1440-hud.jpg` | 2560 x 1440 (scale 1.8) | The same at 1.8 times |
| `../matrix/hud/3440x1440-hud.jpg` | 3440 x 1440 ultrawide (scale 1.8) | The corners keep to a centred 16:9 area 2560 px wide; the 3D view fills the whole window to the edges |
| `ultrawide-3440x1440.jpg` | 3440 x 1440, a new shift at the Pass | The view runs to both edges of the window (the canvas is the window); rail, tool card, wages and pouch at the corners of the centred 16:9 area |
| `../matrix/1280x800/tr-kbm/hud.jpg` | 1280 x 800, Turkish | Same sizes as the English; the longest Turkish hint (the fan's) on two lines, the longer prompt with its key cap, the wrapped ticket orders: nothing meets |
| `hud-1280x800-80.jpg` | 80% text | Everything smaller, with room for all of it: the debt slip, the rate panel and the performance lines show under the wages with both cards below them |
| `hud-1280x800-150.jpg` | 150% text | A short display in rem (53 x 33 rem): the stars go under the wages, the hint line hangs where the compass was, the tickets after the first fold to their heads, the fork's gauge stands over the tool card, the rate panel, debt and performance lines give way to the card |
| `hud-1280x720-150-tr.jpg` | 150% text, 1280 x 720, Turkish | The tightest case: the same yields, the Turkish fan hint on four lines, the three-line prompt: nothing meets, nothing over the middle |
| `../matrix/1280x800/en-kbm/hud-banner.jpg` | A milestone's banner, 1280 x 800 | The banner hangs under the counter in the hint's place; the hint line waits below it |
| `hud-1280x720-150-banner.jpg` | A milestone's banner, 150% text, 1280 x 720 | In a short display the banner prints in the rail's place, over the tickets, for its moment; the hint line keeps its place under the counter, and the middle of the view stays clear |
| `hud-1024x600.jpg` | 1024 x 600, smaller than the design | Nothing shrinks (the root stays 16 px): the short layout, as at 150% |
| `catalog-80-1280x800.jpg` | The Supply Locker at 80% | The wide rows: picture, name, description, flavour, level and price in one row |
| `catalog-150-1280x800.jpg` | The Supply Locker at 150% | The narrow rows (the layout a narrow window gets): level and stat under the text, the flavour line at 24 px, the list scrolls, the head and the foot stay |
| `catalog-150-1280x720.jpg` | The same, 1280 x 720 | Less of the list shows; it scrolls; nothing is cut |
| `title-150-1280x720.jpg` | The title at 150%, 1280 x 720 | One column: the name, the menu and the time cards below it (the page scrolls to them). Before: the name ran out of its column |
| `settings-2-150-1280x720.jpg` | Settings, Controls tab, 150%, 1280 x 720 | The table of keys whole across, the list scrolls under the head and over the help line |
| `scrolled-catalog-100-1024x600.jpg` | The Supply Locker at 1024 x 600, scrolled to its end by the wheel | The last rows (the fork's) in view, the foot with the wages and Close in place |
| `scrolled-handbook-150-1280x720.jpg` | The handbook's controls page at 150%, 1280 x 720, scrolled to its end | The last rows of the controls table in view, the index beside it, the help line below |

Measured without pictures: `tests/e2e/textsize.spec.ts` opens the title, the settings on both tabs, the
heads-up display, the Supply Locker, the map, the order tickets, the Lost & Found, the commendations, the house
rules, the Time Clock, the handbook, the ending's receipt, the away receipt and the break card at the six window
sizes of the matrix (body text 16 px, nothing under 12 px), and again at 80%, 100% and 150% in 1280 x 800 and
1280 x 720 (nothing overflows, nothing off the window, every list that scrolls shows its last line, body text
16 px times the text size); at 1024 x 600 and at 150% in 1280 x 720 five screens are scrolled to their ends by
the wheel and by the down key.
