# M6 a settings test for every comfort option (job M6-14)

Made by `HTS_SETTINGS_SHOTS=1 npx playwright test tests/e2e/comfort.spec.ts -g "the tube fade"` (test build, house
donut, 1280 x 800, software rendering), copied from `artifacts/settings/`. Each was opened and looked at on
2026-12-21. The test itself checks what the pictures show (the travel overlay's class, the tunnel drawn or not,
the animations running, the overlay's opacity); the pictures are here so a reader can see the two without running
it.

| File | Moment | Looked for |
| --- | --- | --- |
| `tube-ride-1280x800.jpg` | Half a second into a ride down the tube from inlet A to inlet B, Tube fade off (the default) | The tunnel: teal rings running toward a dark centre, "DOWN THE TUBE..." under them, the counter and a commendation still on top. (Since D492 the ride is a clear pipe through the donut: `docs/screenshots/m7/ride/`) |
| `tube-fade-1280x800.jpg` | The same moment with Tube fade on | No tunnel and nothing moving: a plain cream fade with the same words, the counter on top. With reduced motion on, the tube and the zipline are always this fade |

The rest of the job's evidence is measured, not pictured: the gust's flashes on captured frames
(`tests/e2e/fan.spec.ts`), the confetti and the mirror ball under reduced motion, the text size, pausing in the
background, payback estimates and the graphics rows (`tests/e2e/comfort.spec.ts`), and the language change on
screen (`tests/e2e/language.spec.ts`). `tests/content/settingstests.test.ts` names, for every setting, the tests
that show it working.
