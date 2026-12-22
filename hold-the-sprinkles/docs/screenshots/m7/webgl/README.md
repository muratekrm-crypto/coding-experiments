# M7 no WebGL 2, or the picture lost while playing (job M7-1)

Made by `HTS_WEBGL_SHOTS=<dir> npx playwright test tests/e2e/webgl.spec.ts` (test build, 1280 x 800 unless the name
says otherwise, software rendering), then copied here as JPEG. WebGL is taken away by making the canvas's
`getContext` answer null for WebGL, 1 or 2, before anything of the page runs; the picture is lost with the browser's
`WEBGL_lose_context` extension, as a driver reset would lose it. Each was opened and looked at on 2026-12-22 (D441 to D444).

| File | What it shows | Looked for |
| --- | --- | --- |
| `nowebgl-1280x800-en.jpg` | No WebGL 2, with a shift saved in slot 1 (test `nowebgl-saves-en`) | The title as the game shows it, the menu given over to why it cannot draw, what to try and Reload (focused); the line that the saved shifts are safe; the time card offering Export only; the language buttons |
| `nowebgl-1280x800-tr.jpg` | The same page in a browser set to Turkish, no saves | The same in Turkish, no line about saves when there are none, nothing clipped |
| `lost-at-work-1280x800-en.jpg` | The picture lost at work (test `lost-play`) | The card where the world was, in plain words; the page's colour behind it, not a blank or the browser's own lost-canvas placeholder; the counter, wages, ticket, tool and pouch still up and still moving |
| `gone-break-card-1280x800-tr.jpg` | Not back after 10 s, at work, in Turkish (test `gone-break-tr`) | The break card come up by itself, saying the picture has not come back and that a reload usually brings it back, with Save and reload beside Export; every button fits |
| `restored-beside-before.jpg` | The test's `restored-before.png` and `restored-after.png` side by side, scaled to 60% | The picture after the context came back equals the one before it (Medium preset, colour-blind ground, render scale 60%): the test measured a pixel difference of 0 and the same draw calls, triangles, instances and state hash |

Not pictured but checked by the same spec: the page at 3440 x 1440 and in the pseudo-locale, Reload and the language
kept after it, a renderer that cannot be made, the title while the picture is lost and once it is gone, Save and
reload when the save fails (it does not reload, and says so) and when it succeeds (slot 1 holds the same tick after
the reload).
