# Task 10c: the things on the table (level 4)

Read `docs/stage.md` (all of it, the table in section 1 is your list), `docs/art.md` 4 to 6, `docs/art-howto.md`, `docs/view-howto.md`, `docs/design.md` 3, 13, 14, `docs/rules.md` 5, 7, 11, `docs/writing.md`.

You own `src/view/money.ts`, `src/view/haggle/{tag,beads,plate,bubble,speech,receipt,shelf}.ts` (and `src/art/sets/table.ts` for their pictures), `tests/view/{money,table}*`, your demo page `tools/table-demo.html` with its scenes in `tests/view/demo/`.

## Goal

Everything around the two people that tells the player where they stand: what is the price, is the rent paid, what happens next, how much time is left, why did the number change. A stranger should be able to answer these five questions from one still picture. Nothing may look like a user interface: these are things made of leather, paper, wood, cord and glass, hanging, swinging and standing in a theatre.

## How it fits

Other people build the theatre, the cards (10a), the core, and the scene that puts everything together (task 10). Your parts are told what to show and say what the player did; they know nothing of rules. Same shape as the parts of the theatre: a factory that takes what it needs from the scene context (`motion`, `input`, `ui`, `feel`, `random` …) and returns `view`, methods without animation for "it is so now", and methods that return a `Motion` for "it becomes so". Everything can be hurried. The places in `stage.md` are given from outside.

## What to build

1. **Money** (`money.ts`): `money(1376)` → "1,376"; from a million on *sacks*, then *carts* (a thousand sacks), *ships, palaces, bazaars, moons*, at last "everything" (`design.md` 3.5): short, never more than seven characters and a small picture of the unit; a plain word version for sentences. `Counter` rolls it without the width dancing.
2. **Price tag** (`tag.ts`), the hero of the screen. A heavy leather tag on a cord at the top in the middle. The price rolls up or down; the tag swings by the size of the jump **relative to the price**; coins fly from the biggest ones; it answers the same way whether the price is 90 or 90 million. Beside the price, on demand, the **forecast**: the exact price after the trick under the mouse, up in saffron, down in grey. Small: "12 times its worth". On the cord below it **the ladder**, a rung for every doubling: first *half the rent* with a broken biscuit, then the **rent notch** with the landlord's sign (open, about to be reached by the forecast, snapped shut), then a hook for every doubling; each hook reached hangs a blue bead, and the next one waits with its amount. The ladder never runs out and is never crowded.
3. **Beads** (`beads.ts`): the whole haggle as one line on the front edge. Strings divided by tassels; every tassel carries the sign of the move that happens there; the current string is awake; fallen beads are dark; the ones the trick under the mouse would take tremble; silent beads look different; beads and whole strings can be added; the last tassel carries two hands. From 4 to 40 beads.
4. **Name plate** (`plate.ts`): sign on two hooks: name, habit in at most eight words, heart with the soft spot and its progress (0 of 2 …, touched). When a habit strikes, the plate jumps and the words light up. Note on hover with the full sentences.
5. **Bubble** (`bubble.ts`): what the customer will do next, in their own words with a sign ("“Come home!” [back] 3"), several possibilities with their odds, or a question mark; on the doorstep a second, itchy one with a door: "one trick". Follows a moving head, never covers a face, pops when it comes true, crumples when it is skipped.
6. **Speech** (`speech.ts`): paper strips by somebody's head, at most two lines, a pointer to the speaker, reading time by length, one per person, never over the bubble, tag or ghost.
7. **Receipt** (`receipt.ts`): a paper strip out of a slot at the right: one line for every change of the price (sign of who did it, what, new sum), newest at the bottom, old ones wander up and out of sight, hover to wind it back; the final line, SOLD stamped across it, torn off along the holes. It must also exist as a finished thing for the wall: `receiptPicture(lines, stamp)`.
8. **The shelf at the right** (`shelf.ts`): the pile (how many, and how many of each colour), the water glass (full: a free swallow is left; empty), the string of blue beads with the number of favours and what a new hand would cost now, and the big two-handed tag **Take the hand** that is only there when it may be taken.
9. **Home now** (in `tag.ts` or a file of its own): the small label that hangs beside the number the customer carries: "home 2,940". It is the sentence that makes beginners understand the game, so it must be read without being looked for, and must not be in the way.

## Check yourself

A demo page with everything in its place over a still of the theatre (or a cloth in the light of the day), driven by a small script of a haggle: twenty changes of price from +12 to ×40, a rent that is reached, three doublings in one jump, a skipped move, a string of nine beads, a lost customer, a sale. Pictures at 720 × 405, 1280 × 720, 2560 × 1440; in all five lights. Strips of: price up a little, price up ×3, rent reached, bead and move, receipt printed and torn. Ask of each picture the five questions from above and note what you could not answer. At least three rounds. Unit tests for `money`, the ladder, bead layouts, hurry and cancel.

Work in small steps and commit after each part.
