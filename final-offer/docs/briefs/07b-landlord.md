# Task 07b: the landlord's box (level 3)

Read `docs/rules.md` section 11, `docs/stage.md` (sections 1, 4, 5, 6 and "Short of the rent"), `docs/cast.md` (the landlord), `docs/art.md`, `docs/art-howto.md`, `docs/view-howto.md`. Look at Rıfat and the hands with `npm run sheet`.

You own `src/art/figures/landlord.ts` (close-up and full figure), `src/art/sets/box.ts`, `src/view/haggle/landlord.ts`, `tests/view/landlord*`.

## Goal

The meter of our game is a person. In the lower left corner of the stage (about 216 × 216, x 16, y 492) is a theatre box with its own small lit cloth, and in it sits the landlord, in close-up, for the whole run. He shows three things without a panel: what he wants (a slip of paper with the number), whether he has got it, and how many biscuits are left. He is the funniest face in the game and says nothing at all.

## What to build

1. **The figure in close-up:** head, belly, two good hands, keys as big as his head, reading glasses on the forehead, newspaper, slippers on the ledge. Same hide, same line, same light as everybody else. And the full figure for the day he comes in as a customer (six moods, as any other).
2. **The box:** carved frame, ledge, plate with room for four biscuits, crumbs that stay, the slip with the rent in Rakkas, readable at a glance in a 720 pixel pane.
3. **States** through the rig, springs, no key frames: *waiting* (hand out, fingers rub now and then, eyes on you), *nearly* (the price is at half the rent or more: he leans forward, stops chewing), *paid* (hand back, newspaper up; one eye comes over the edge when the price jumps to four times the rent and beyond), *threat* (you are hovering a choice that costs a biscuit: the hand travels to the plate and waits there), *takes money* (hand sinks under the coins, counts, slipper), *half* (at least half the rent: breaks a biscuit in two, compares the halves, eats the bigger one, lays the other back), *short* (less than half: looks at the hand, at the plate, at you; takes one; bites), *last biscuit* (bites, shakes the plate, looks round the shop, nods), *night* (gets up, takes the chair, goes), *Friday* (no newspaper, no hand; watches; later gets up and offers the plate).
4. **API** for the haggle scene: `landlord.rent(n)`, `biscuits(n)` (halves exist: 2.5), `price(p)` (he decides himself between waiting, nearly, paid), `threaten(cost)` (0, 0.5 or 1), `collect(p)`, `bite()` (half), `crunch()` (whole), `leave()`, `offer()`. Sound cues by name: `crunch`, `plate`, `paper`, `keys`, `mm` (add them to the list for the sound people if they do not exist).

## Check

Stills of all states at 720 × 405 and 1280 × 720 full-stage size, in all day lights. Strip of *short*: a stranger must be able to say what happened and what it cost. Strip of *last biscuit*. Then look at *waiting* for the length of a haggle: alive, never annoying, no loop that you notice.
