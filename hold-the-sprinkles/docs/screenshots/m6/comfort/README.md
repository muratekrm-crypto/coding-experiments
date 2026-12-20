# M6 the comfort controls (job M6-23)

Made by `HTS_COMFORT_SHOTS=1 npx playwright test tests/e2e/comfort.spec.ts` (test build, house donut, `test`
preset, software rendering, JPEG at quality 88), copied from `artifacts/comfort/`. Each was opened and looked at
on 2026-12-20. The settings and controls pages also passed the screens' layout check (`layoutProblems`: nothing
cut off, nothing overlapping) in the same tests, in both languages. Every picture is new with this job.

What the job changed, in one line each: the settings are grouped as the brief groups them (hands, stomach, eyes,
attention, then sound and graphics) on an Options tab, with new rows for aim smoothing, screen shake, reduce
flashing, the shift clock, full screen and the performance overlay; a Controls tab rebinds every action, two
keyboard-and-mouse slots and two gamepad slots each, and names a conflict with Swap, Keep both and Cancel; Steady
Hands lets the reticle travel to 85% of the way to the screen's edge before the view pans slowly after it; the
optional shift clock sits at the bottom of the screen; the field of view keeps its height and widens at 21:9.

| File | Moment | Looked for |
| --- | --- | --- |
| `settings-hands-1280x800-en.jpg` | Settings from the title, Options tab, at the Hands group | Hold and Toggle for the tool, the Glazier's throttle, sprint and Steady aim; the mouse and stick rows; aim smoothing last and Off. The defaults as the brief's table gives them |
| `settings-hands-1280x800-tr.jpg` | The same in Turkish | ELLER; "Basılı tut" and "Aç-kapa" fit their buttons; `%15` and `1,6` written the Turkish way |
| `settings-stomach-1280x800-en.jpg` | ... at the Stomach group | Field of view 80°, centre dot Off, top walking speed 100%, screen shake 100%, reduce motion, the Glazier camera rows, the tube fade, brightness and glow |
| `settings-stomach-1280x800-tr.jpg` | The same in Turkish | MİDE with a dotted capital İ; long labels on one line |
| `settings-eyes-attention-1280x800-en.jpg` | ... at the Eyes and Attention groups | Reduce flashing, colour-blind, text size, high-contrast reticle; pause in the background, the shift clock Off (it is optional), payback estimates On |
| `settings-eyes-attention-1280x800-tr.jpg` | The same in Turkish | GÖZLER and DİKKAT; "Mesai saati ekranda" |
| `controls-1280x800-en.jpg` | Settings from the title, Controls tab | The column heads, the Walking and looking group, the two slots per device, empty slots drawn dashed with a dash in them, Default on each row, the help line at the foot with keycaps |
| `controls-1280x800-tr.jpg` | The same in Turkish | "Boşluk" for Space; "Varsayılan" fits; the help line on one line |
| `conflict-1280x800-en.jpg` | On a break in play, M pressed for a slot of the tool action | The notice pinned at the top of the page: "M already does Map.", the note that Swap gives Map Space, and the three buttons, Swap focused |
| `steady-edge-1280x800.jpg` | Steady aim held, the mouse dragged far to the right | The reticle near the right edge (85% of the half-width out), the view not turned, the centre dot at the middle of the screen |
| `shift-clock-1280x800-en.jpg` | The shift clock turned on, 65 s into the shift | "Shift 1:05" at the bottom centre, clear of the prompt line, the tool card and the pouch |
| `shift-clock-1280x800-tr.jpg` | The same in Turkish, after a break of 5 s (which did not count) and 2 s more of work | "Mesai 1:07"; the prompt names the left mouse button "Sol tık" |
| `fov80-1280x720-16x9.jpg` | Field of view 80 at 1280 x 720 | The reference picture for the next one |
| `fov80-1680x720-21x9.jpg` | The same at 1680 x 720 | The same height of view above and below (the nearest lamp at the same height, moved 200 px over by the 400 px of extra width), more of the diner at both sides; 95.5 degrees across |
