# Look study

A still picture, painted once by code in a 2D canvas, to find out whether the art direction in `docs/design.md` section 9 can be reached
without any asset. It can. This is **not** game code; it is the target the real renderer has to meet and then beat.

- `ink.js` pen strokes with swelling width, hatching, watercolour washes; `pict.js` trees, hills, cottage, letterbox, sheep; `letters.js` engraver's capitals.
- `frame.html` paints `docs/art/target-frame.jpg`; `lt.html` paints the lettering study, title secret included.

What the picture already proves: one glance explains the game; paper and land share marks, colours and shapes; red finds the postie and the letterbox.
What the game must do better: water with light in it, banks and height, richer ground, a giant pen that hides less of the land.

## Live study (`live/`)

The same look, drawn live with three.js, to choose the technique. Findings:

- The land does not need modelled terrain. A **painted ground plane** plus **ribbons** (rivers, banks) plus **standing sprites** drawn by the pen code
  already looks like the target, and costs almost nothing on a graphics card (0.3 s a frame here is software rendering).
- What makes the water beautiful is one small texture per sheet, 24 texels to a cell, holding **signed distances** to the shore before and after a change
  and the **arrival time** of the wave. Every engraved wave line, the wash, the foam and the damp ground ahead of the flood come from those three numbers.
  The paper can read the very same texture, so both sides always agree.
- The wave travels by true distance *through the place*, starting at the gap, so water really pours round corners.
- Pen drawings are painted once into a sheet of sprites, three times each with a different tremble; cycling them slowly makes everything feel drawn by hand.

To run it: `npm i three esbuild`, `npx esbuild main.js --bundle --outfile=out.js`, open `index.html`. The picture `docs/art/live-study-flood-and-drain.jpg` is its output.

`live/paper.js` is the left half: the same texture read by the paper. Colour bleeds through the gap with feathered edges at the very moment the lake bursts through
in the land; the fresh river line is thick and glossy while it runs and turns pale and hollow as it dries. Picture: `docs/art/live-study-both-halves.jpg`.
This is the moment the whole game is built round. The real thing must be at least this good everywhere.
