# Task 10: the haggle on stage (level 5)

Read `docs/stage.md` (your script, all of it), `docs/rules.md`, `docs/design.md` 1 to 5, 11 to 14, `docs/art.md`, `docs/architecture.md`, `docs/view-howto.md`, `docs/art-howto.md`, `docs/sound-howto.md`, `docs/content-howto.md`.

You own `src/view/director.ts`, `src/view/card.ts`, `src/view/haggle/**`, `tests/view/{director,haggle}*`. You may extend the theatre and the engine where the scene needs it; keep those changes small and list them.

## Goal

One complete haggle, from the customer's entrance to the sold receipt, that a stranger would call finished: beautiful, instantly clear, and a joy to touch. Everything the core can narrate has a picture, a movement and a sound. This is the piece on which the game stands or falls.

## What to build

1. **Director.** Takes the core's events and turns them into beats (`stage.md` 3): order, overlap, natural and minimal lengths, acceleration of chains, emphasis of the last beat, cues. A new command never waits: it hurries what is left, without skipping end states. `director.idle` for tests. The picture always ends up equal to the state; a self-check compares them when idle and heals (and reports) any difference.
2. **Cards.** Frame, slide, name, one effect line of live numbers and signs, ribbon, rarity; sharp at every size; hand with fan, hover, press, drag to play, drag to the glass to swallow, keyboard; numbers that roll when their value changes; inspect card with the full sentence and the explained words.
3. **All of `stage.md` 1 and 2:** price tag with ladder, name plate with soft spot, beads with the whole timeline, bubble, ghost and forecasts, regulars, rent on the tag, favours, the landlord's box (task 07b has built it: feed it), pile and glass, receipt.
   **The runner is half the game**, so give it the most care: the numbers stitched on the tiles (gone, there, jumping into the customer's hand, dropped again for a better one); the number they carry with *what the price would be if they came home now* beside it, always; the homecoming that slaps it onto the price; the good carpet that rolls out when all are gone. In blind tests the sentence that made everything click was "they carry ×1.7; if they came home now: 2,940". Somebody who has never seen the game must be able to say after one homecoming what the numbers are for.
4. **Handshake, last call, sale** (the pull and the trick as two visible halves, the pile laid out as odds) complete and playable in the staging of `stage.md` 4 to 6. Task 10b will refine these three moments, so build them cleanly in files of their own (`haggle/shake.ts`, `haggle/lastcall.ts`, `haggle/sale.ts`).
5. **Reactions.** Moods of customer and shopkeeper follow price level, distance and events; looks follow what matters (the price tag when it jumps, the door when tempted, the hovered card now and then).

## Check yourself

Play. Really play: at least five haggles with different customers through screenshots and real input, as a new player would, and write down every moment where you did not know something you needed, or where something important happened too quietly, too slowly or somewhere you were not looking. Fix, repeat. Strips for: play a PRICE trick, homecoming from the doorstep, a chain of ten beats, a regular stepping in, stepping onto the doorstep, a shake that holds, one that breaks, both last calls. Response to input within 50 ms measured. No beat may hide the next decision. No text overlaps at 720 × 405, 1280 × 720 and 2560 × 1440.
