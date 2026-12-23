# B14, B15, B16: three looks for one shop

Three of you get the same finished rooms, goods, furniture and people, and each takes them into another world. One of the three becomes the look of the whole game. Your prompt says which one is yours. Fight for it: a careful middle way loses against both others.

**Read:** `agents.md`; `style.md` 1 and 5 completely; `design.md` 0, 1, 10; `architecture.md` 7.1 to 7.11 (7.10 is the look socket, 7.11 the costs), 7.13 and 7.14; `src/render/look/**`, `src/render/material/shaders/*`, `src/render/review/lines.ts` (a small look that uses every part of the socket); the pictures of the other finished tasks.

**You own:** `src/render/look/<yours>/**`, `art/textures/<yours>/**`, `public/tex/<yours>/**`. You may change everything a look may change: shading function, finishing pass, silhouettes, hour curves, material table values, the grain set, the default light of the environment, hints for animation (for example poses on twos). You may not change models, labels or rules. If a model stands in the way of your look, describe it in your report.

## What you find

`base` is no blank sheet. Light from the windows and lamps is computed into a volume (7.5), goods know how deep they stand in the shelf (`shelf.ts`), print keeps its colours because gloss on it is weak (`sheen` in the material table), wear, dust and wallpaper marks are in the rooms. Pictures of it already look finished, and **your look has to beat them**, not a grey box: if a stranger prefers `base`, you have lost. So begin by saying in one sentence what `base` does badly or not at all.

**The socket** is `Look` in `src/render/look/look.ts`: `shade`, `shadeGlass`, `sky`, `finish`, `shape` as GLSL; `uniforms`, `start()`, `stop()`; `hours`; `material(spec)`, `shades` (the partner of every ink in the shade), `grain`; `silhouettes`, `softened`; `steps`. If it lacks something, add it in a way that leaves `base` untouched to the last pixel, and say so in the report.

**Limits:** 8 texture fetches per pixel at the high level, 6 at the low one, for every variant (`node tests/render/browser.mjs` counts them); the budgets of 7.11 with everything of yours included; one page at a time in the render slots. Measure milliseconds only against `base` in the same run, for the machine has no graphics card.

## A: Enamel (B14)

*A product photograph from 1974 that one can walk into.* Satin enamel, waxed wood, terrazzo with depth, tin that catches the window. Light does the work: a low sun with a soft edge, warm bounce under every board, cool shade that still has colour, lamps as warm islands. Film rather than computer: a gentle shoulder, colours that hold in the highlights, the finest grain, a trace of halation around the lamp glass only. Skin that light enters a little. The danger is the toy advert: everything equally shiny, equally clean, equally saturated. Answer it with roughness that varies, with worn places, with quiet areas.

## B: Print (B15)

*The shop as a silkscreen poster that moves.* Light in three or four flat steps whose borders are drawn, not computed: slightly uneven, always clean on faces and labels. Shade is a second ink, not a darker colour: every colour of the palette has its shade partner, chosen by hand. Halftone or grain only in the transition and only where it stays still on the surface. An ink line on silhouettes and on a few important inner edges, thick near, thin far, gone in the distance, never on every package. A trace of misregistration. Paper white is part of the picture. The danger is noise with thousands of goods, and the cheap cartoon filter. Answer it with fewer steps, fewer lines and bolder shadow shapes than you first think.

## C: Model town (B16)

*Somebody built this town on a table, and it is alive.* Painted wood with visible brush marks, felt and wool with fuzz at the rim, card with its cut edge, paper labels with a slightly lifted corner, foil instead of chrome, glass from thin acetate. Wrapped, soft, close light like a lamp over a workbench. Things are a little too thick and a little too big in their texture, so that one feels the scale. People like carved and sewn figures whose poses change on twos while the camera stays smooth. The danger is dirt, and texture that swims or repeats. Answer it with texture that follows each part and with calm colours.

## The same pictures for all three

At 1600 × 900, preset `slice`, seed 1, made by `tools/milestone` with `?look=<yours>` in exactly these views (small while you work: 960 × 540, several views from one page):

1. from the door into the shop, 9:00;
2. along the aisle at eye height with three shoppers, 10:30;
3. shelf at 1 m: tins, tea, jam;
4. Greet Halloran at the counter, face at 1.5 m;
5. behind the till with goods on the belt and a customer;
6. through the window to the street at dusk, lamps on, 18:30;
7. low morning sun on the floor of the empty shop, camera at 0.8 m, 7:30;
8. from the pavement back into the lit shop at night.

Strips of twelve pictures, ten a second: a shopper walks, notices, reaches, takes; a carton is poured into a shelf from the player's eye; three goods are scanned.

## Direction for all

The same shelf stands ten times in a row and the same tin forty times. Every look needs a cheap way to break that up in the shader, by position in the world: brush marks, tone, gloss that never repeat from piece to piece.

Labels must read at 2 and 4 m as well as in `base`. Colours come from the 34 inks. Faces are what people look at first. Try at least three clearly different versions of your idea on pictures 1, 3 and 4 before you refine one; put them side by side and say which one you chose and why. After that at least five rounds of refinement on all eight.

## Check

- The eight pictures and three strips, plus one sheet with your picture 1 at 7, 9, 13, 17 and 21 o'clock.
- Cost: passes, texture fetches per pixel by variant, frame time here compared with `base` at the same size, what the low quality level leaves out and how that looks.
- `npm run check`, `npm run build`, `node tests/render/browser.mjs`, no console message; switching from and to your look at run time leaves nothing behind.
- In your report: what the look needs from 180 products, 64 pieces of furniture and 48 people to work everywhere, and what you would steal from the other two.

The lead puts the three next to each other and decides by the criteria in `style.md` 1.7.
