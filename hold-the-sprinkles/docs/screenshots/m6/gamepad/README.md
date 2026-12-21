# M6 complete gamepad play (job M6-24)

Made by `HTS_PAD_SHOTS=1 npx playwright test tests/e2e/gamepad.spec.ts` (test build, `test` preset, 1280 x 800,
software rendering, the stub pad of `tests/e2e/pad.ts`), copied from `artifacts/gamepad/`; the whole-window ones
saved as JPEG (quality 85), the crops as PNG. Each was opened and looked at on 2026-12-21. Every picture comes from
a test that passed, and the test checks in words what the picture shows (the caps by their labels, the focus and
its ring, the text).

What the job changed, in one line: every prompt, footer and hint that names a control names the pad's button while
the pad is the device used last (the face buttons drawn as a round cap beside the four-dot diamond with the one meant
filled, the d-pad as a cross with the arm meant filled, the sticks as round caps, the bumpers and triggers as
shoulder caps), and goes back to the key at the next key press or click; every menu is worked from the pad with its
focus ringed.

| File | Moment | Looked for |
| --- | --- | --- |
| `prompt-kbm.png` | A fresh shift at the Pass, the keyboard and mouse in use | The Pass's reminder of the Supply Locker with the E key cap |
| `prompt-pad.png` | The same frame after a press of the pad's left stick | The same words with the pad's A: the diamond's south dot filled beside a round A cap |
| `tutorial-pluck-kbm-1280x800.jpg` | The first tutorial ticket (Pluck 10 sprinkles), clocked in with a click | The prompt "Aim at the sprinkles and hold LMB to pluck"; the hint above says to drag to look (the pointer refused) |
| `tutorial-pluck-pad-1280x800.jpg` | The same after a nudge of the right stick | "hold RT to pluck", and the hint above now "Look around with the right stick. Hold RT to pluck." |
| `tutorial-buy-pad-1280x800.jpg` | The third tutorial ticket (Buy anything at the Supply Locker), the pad in use | "At the Pass, press Y to open the Supply Locker", the Y as a face cap |
| `tutorial-buy-kbm-1280x800.jpg` | The same after a key no action has | "press Tab", the key cap back |
| `hint-look-kbm.png` | The look hint, mouse and keyboard (the pointer refused) | "Hold the mouse button and drag to look around" |
| `hint-look-pad.png` | The pad's right stick pushed out past the mark (a drifting stick and resting triggers did not count) | "Look around with the right stick. Hold RT to pluck." |
| `hint-key-kbm.png` | A handbook page issued (the brush bought) | "Press H to read it", the H key cap |
| `hint-key-pad.png` | The same hint after a nudge of the pad | "It is on the break card (Menu)": the handbook opens from the break card on the pad |
| `break-card-pad.png` | The break card, opened with the pad's Menu | "PRESS B TO GET BACK TO WORK" with the East dot filled, the focus ring on that button |
| `break-card-focus-settings.png` | The d-pad's down pressed until Settings (two presses) | The ring moved along the buttons to Settings, nothing else changed |
| `title-focus-new.png` | The title, the clock frozen, before any press | The focus starts on New shift, ringed |
| `title-focus-settings.png` | After one press of the d-pad's down | The ring on Settings: the focus moves in reading order |
| `title-pad-1280x800.jpg` | The same moment, the whole title | The note under the language buttons: "No sound yet: the browser starts it at the first key press or click." (a pad press is no user activation, D318) |
| `title-import-pad.png` | A on Import on a time card | The dialog saying the browser opens its file window only for a click or a key; Close ringed |
| `settings-pad-1280x800.jpg` | Settings over the title, a slider reached with the d-pad and stepped left and right | The ring round the mouse sensitivity slider; the footer "D↑ D↓ choose · D← D→ change · LB RB page · B back" with the d-pad crosses |
| `settings-pad-tr-1280x800.jpg` | The same settings over the break card, in Turkish | "seç · değiştir · sayfa · geri", the ring on a choice |
| `catalog-pad.png` | The Supply Locker's footer, the pad in use | "A: buy, held to buy again · X: place · LB RB: page · B: close" |
| `catalog-kbm.png` | The same after a key | "Click or Enter: buy, held to buy again · Tab: close" |
| `catalog-focus-pad-1280x800.jpg` | Y at the Pass on a fresh shift, the d-pad on Quicker Fingers | The ring on the row's price button and the row's dark edge; the footer with the pad's buttons |
| `catalog-refused-pad.png` | A on Quicker Fingers with too little left after two levels | "Not enough wages yet." beside the wages |
| `catalog-pad-tr-1280x800.jpg` | The Supply Locker in Turkish, the pad in use | "satın al, basılı tutunca yine al · yerleştir · sayfa · kapat", the same caps |
| `break-card-pad-tr-1280x800.jpg` | The break card in Turkish from the pad | "İŞE DÖNMEK İÇİN B BASIN", ringed |
| `tickets-pad-1280x800.jpg` | The order tickets (the right stick's click), read to the end of the spindle with the d-pad | The list scrolled to its last line; the footer "choose · A swap · B close". The focus stays on the last swap button above, out of view while the spindle is read (the spindle has nothing to press) |
| `handbook-controls.png` | The handbook's controls page with the pad in use | The keyboard column in key caps, the gamepad column in the pad's caps (RT, LT, A, B, LS, RB / LB, X, the d-pad's down for auto-walk) |
| `map-pad-1280x800.jpg` | The map from View, the cursor moved with the left stick onto an inlet | The footer "A: do it · X: move, clear, cancel · RT LT: zoom · LB RB: next thing · R↑ R↓: read on · B: close"; the panel's "A Ride the tube here · X Move it"; no button of the panel ringed (the cursor is the pad's focus on the map) |
| `placing-pad-1280x800.jpg` | An inlet taken out with A seven metres from the Pass | The ghost on the frosting and "Tube inlet: A to set it down · B to put it away" |
| `placing-refused-pad-1280x800.jpg` | The right stick pushed up while placing | "Too far away. Look at the frosting nearby."; A did nothing there |
