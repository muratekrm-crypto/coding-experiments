# M7 the performance overlay (job M7-7)

Made by `HTS_PERF_SHOTS=1 npx playwright test tests/e2e/perf.spec.ts -g "performance overlay"` (test build, house
donut, a fresh shift at the Pass, 1280 x 800, the `test` preset, software rendering), copied from `artifacts/perf/`.
The game ran on its own frame clock for several seconds before each picture, so every figure is a real reading of
this machine. Each was opened and looked at on 2026-12-21.

| File | What it shows | Looked for |
| --- | --- | --- |
| `overlay-1280x800-en.jpg` | The overlay on (the backquote key), in English | Eight lines in the right-hand column under the wages: frame time median and fps, the 95th percentile, long frames (over 50 ms) in the window and since it was turned on, the rules' tick time and its share of the frame, the frame's script time and the renderer's part, draw calls and triangles, live instances, the canvas and the preset. Nothing over the counter or the wages |
| `overlay-1280x800-tr.jpg` | The same in Turkish (a browser set to Turkish) | The same eight lines in Turkish with Turkish number formats (`1.205,3`, `%0,0`) |

The frame times in both pictures are about a second, and nearly every frame is "long": headless Chromium draws WebGL
in software here, and a machine shared with other test runs gives it about one frame a second (the brief's field
notes: "Frame rate in a headless browser means nothing"). On real hardware the first line reads about 16.7 ms and
60 fps. The first two Turkish lines wrap only because those numbers have four digits.

The rest is measured, not pictured: `tests/e2e/perf.spec.ts` reads every figure as a number from the box's data
attributes (the median never above the 95th percentile, a frame held up on purpose counted as long, the key and the
setting both turning it on, the production build having it), and checks the run log's exported file;
`tests/rules/runlog.test.ts` checks the log's lines against an hour of the reference player.
