# Task 03: the art kit (level 4)

Read `docs/art.md`, `docs/cast.md`, `docs/design.md` sections 8, 9 and 12, `docs/architecture.md` sections 5, 6, 9. Look at `docs/ref/north.png` and read `docs/ref/north.html`, our early probe: it has the light and the line we want, in quick and dirty code. You may take from it whatever is good.

You own `src/art/{types,hide,palette,figure,rig,slide,frame,props,index}.ts` (split differently if it reads better), `src/art/figures/{rifat,ref}.ts`, `src/art/goods/mon.ts` (only the brass lamp, the rest belongs to task 15), `src/art/slides/base.ts` (only three slides, the rest belongs to task 14), `tools/sheet.mjs`, `sheet.html`, `tests/art/**`, and `docs/art-howto.md`.

## Goal

The whole game is judged by this look. Build the tools with which eight other people will draw 47 figures, 116 card slides, 29 goods and all the scenery, so that everything comes out as one hand: dyed, translucent, pierced hide with ink outlines in front of a lamp. And prove the tools with reference pieces that are as good as anything that follows.

## What to build

1. **Parts.** Outline as path data, top and bottom dye, inner fills, ink lines of varying weight, rows of holes along paths (round, drop, diamond, slit; graded sizes), single holes, cut-outs with their own ink edge. Skin of the material: mottling, veins, darker edges, a slightly uneven knife line. Colours stay clean and luminous. Drawing happens on a 2D canvas (`OffscreenCanvas` where there is one), at any device scale.
2. **Figures.** A figure is a tree of parts with pivots, visible joints, drawing order and overlaps that never open when parts swing. Six moods (*curious, tempted, offended, shocked, leaving, delighted*), made of: brow angle and height, eyelid, pupil size and direction, mouth pieces, jaw, head tilt, body lean, arm poses. Support for second figures and animals (parrot, dog, interpreter, pram, twins with two heads), for a prop that is swapped, and for the Buyer (no light at all, later full colour).
3. **Rig.** A pure function of time without any drawing library: `createRig(def)`, `setMood`, `look`, `kick('hop' | 'gasp' | 'shrug' | 'lean' | 'sip' | 'shout' | 'nod' | 'stagger' | 'faint' | 'wave' | …)`, `step(dt)`, and a list of transforms per part. Springs, not key frames: hips and head late, hands later, hats last. The stage (task 07) will put the same transforms on Pixi sprites; the sheets put them on a 2D canvas. Walking is hopping, as puppets do.
4. **Slides.** Small lit scenes for cards (arched window, own little lamp light, cloth texture), with a `slide()` description that places parts, hands, props and busts of the figures. **Hands are the actors of the cards**: give the prop library at least ten good hands (open palm, pointing, pouring, rubbing fingers, waving away, holding a glass, covering a mouth, writing, handshake, clutching the heart) and about fifteen things (glass, teapot, tray, coin, lamp, stool, slipper, door, paper, telephone, scarf …).
5. **Card frames.** One piece of dyed leather with the edge of its type: PRICE toothed, CHARM scalloped, SCHEME zigzag; room for a name, an effect line, a ribbon; rarity shown by the pierced border (common plain, uncommon double, rare with drops, signature with its own lace); junk looks like torn paper; and a card back. `drawCard(ctx, { type, rarity, slide, … })` without text: text is set by the view.
6. **Sheets.** `npm run sheet -- figures ref`, `-- slides base`, `-- goods mon`, `-- frames`, `-- strip looker hop`: renders contact sheets through a headless browser into `shots/`, on the lit cloth of a chosen day, with options for solid black silhouettes and 25 % size. Fast to run, because eight people will run it hundreds of times.

## Reference pieces (final quality, not samples)

- **Rıfat**, **Miss Just-Looking**, **the Napper** from `cast.md`, each in all six moods, each with at least hop, gasp and lean looking right in a strip.
- **The brass lamp.** Slides for **Special Price**, **Pour Tea** and **Fine. Go.** The three frames, junk and back.

Work in rounds: draw, render, look at the picture at full size, write down what is lazy, redraw. Hands like mittens, sausage arms, empty faces, symmetrical poses, repeated shapes and muddy colours are what we are trying to avoid. The Buyer aside, everyone should make you smile before they do anything. Do at least five rounds on the figures; it is the part of this task that matters most.

## Handover

`docs/art-howto.md`: how to draw a figure, a slide, a thing, a set piece, with one worked example each and the mistakes you made on the way. Types and registry stay simple enough that a stub file per group (they exist already) is all a later builder has to touch.
