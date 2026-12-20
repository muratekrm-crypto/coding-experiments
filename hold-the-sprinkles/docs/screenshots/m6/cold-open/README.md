# M6 the cold open on a new shift (job M6-8)

Made by `HTS_COLDOPEN_SHOTS=1 npx playwright test tests/e2e/coldopen.spec.ts -g pictures` (test build, house
donut, `high` preset, 1280 x 800, software rendering, default field of view), copied from
`artifacts/cold-open/`. New Shift is clicked on the title with the display clock frozen; the test then runs
the game's own frames to each moment. Each picture was opened and looked at on 2026-12-20.

What the job added, in one line: New Shift (and a Second Helping) opens with a wordless cold open of 11
seconds (9.4 with reduced motion) made of the game's own things and sounds: the order ticket prints on the
rail, the red stamp lands, the camera lifts to show the donut while the counter rolls up to 31,415,926,
comes down to the player's eyes at the Pass, and the tweezers come to hand. Any key, click or button skips
it at once; Continue never plays it; the world does not tick until control begins.

| File | Moment | Looked for |
| --- | --- | --- |
| `1-ticket-prints-1280x800.jpg` | 1.4 s: the ticket half printed | Close on the rail at the Pass: TABLE 7 and 1 DONUT, GLAZED on the paper, the rest still to come; the Supply Locker's edge and the glaze beyond. The HUD is hidden (the counter waits for the lift) |
| `2-stamp-lands-1280x800.jpg` | 3.2 s: the stamp landed | HOLD THE SPRINKLES printed, SPRINKLES NOT HELD stamped across it in red, the whole ticket clear of the rail's uprights |
| `3-lift-counter-1280x800.jpg` | 5.6 s: on the way up | The camera above the Pass looking across the hole at the far side; the counter alone at the top, rolling (22,500,15x) |
| `4-whole-donut-1280x800.jpg` | 8.5 s: the top of the lift | The Pass small in the middle of the first zone's rings, the hole and the far side beyond; the counter at 31,415,926 |
| `5-tweezers-1280x800.jpg` | 10.5 s: nearly down | The player's own view at the Pass (Supply Locker, the rail with the stamped order on it, the bell, the jukebox, the chute), the tweezers rising into the hand; the skip key cap (LMB and the skip mark) at the bottom right |
| `6-control-1280x800.jpg` | The first frame of control (tick 0) | The same view with the whole HUD back and the tweezers in hand: the Supply Locker on the left and the chute on the right in view, the nearest sprinkles one step behind (ONB-002, measured in `tests/rules/coldopen.test.ts`) |

Measured without pictures (`tests/rules/coldopen.test.ts`): from the spawn the nearest sprinkle is 0.710 m
away (the pad's edge 0.718 m), between the player's radius and one step (0.8 m); at 1280 x 800 and the default
field of view the chute is 32.5 degrees across and 2.1 degrees up (46 of 48 points of its outline in view) and
the Supply Locker 24.9 degrees across the other way (48 of 48).
