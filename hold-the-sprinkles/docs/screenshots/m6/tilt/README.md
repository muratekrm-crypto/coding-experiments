# M6 tilt-shift (job M6-4)

The same frame twice, with the tilt-shift (`-on`) and without it (`-off`), on the `high` preset at
1280 x 800 (test build, house donut, software rendering). Each stage was staged with the display clock
frozen, the frame drawn and shot, then drawn again after `h.tiltShift(false)`, the test hook that holds the
tilt-shift off and changes nothing else. The stages: `art-glaze` and `art-zones` of
`tests/e2e/screens.spec.ts`, and `OVER_THE_STARS` of `tests/e2e/look.spec.ts` (the view its test measures).
Every picture was opened and looked at on 2026-12-20, the pairs side by side and in crops at full size.

What the tilt-shift does (`src/render/post.ts`, `TILT`): the middle two fifths of the frame are left exactly
as they were; above and below, the picture is mixed toward the scene taken down to half and quarter size,
more with the square of the distance into the margin, so the top and bottom tenths are plainly soft and
the band next to the middle barely. The tool in the hand is drawn over the finished frame and is never
softened; the heads-up display is page markup over the canvas and is not touched.

| File | Moment | Looked for |
| --- | --- | --- |
| `tilt-glaze-on-1280x800.jpg`, `tilt-glaze-off-1280x800.jpg` | Near the glaze: on the Pass's pad at the start of a shift, looking down at the cleaned pink glaze and the sprinkled edge | The far field at the top (zone 2's chocolate jimmies and the edge of zone 1's) goes soft, as in a photograph of a model: without it the far pieces fizz in a fine grain. The pieces round the sign, the reticle and the glaze's edge in the middle are the same in both. The tweezers are sharp in both. Reads as a toy on a table, not as a blurred screen |
| `tilt-zones-on-1280x800.jpg`, `tilt-zones-off-1280x800.jpg` | Across the donut: two hours in, looking back over the cleaned zones to the Pass on the far curve | A light touch where the surfaces are smooth: the far rim of the donut and the tiny figures on it soften, and so do the reflections in the chocolate glaze at the bottom; the zones' colours, the inlet, the Pass and the lamps in the middle are unchanged. The tool card, the hint, the counter and the rates panel are as sharp as before |
| `tilt-stars-on-1280x800.jpg`, `tilt-stars-off-1280x800.jpg` | Out on zone 5's stars, looking down across them (the measured view) | Stars from top to bottom: soft at the top and bottom, crisp through the middle where the reticle is. The strongest case for the look; the test's figures for this view: local contrast in the top eighth 9.89 against 26.99 without, in the bottom eighth 6.61 against 9.93 (the tweezers, sharp in both, are part of that band), the middle two fifths the same to the last level |
