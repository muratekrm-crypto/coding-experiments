# Task 10a: cards and the hand (level 4)

Read `docs/stage.md` (all of it; sections 1 to 3, 7 and 8 are yours), `docs/art.md` 4 to 6, `docs/art-howto.md` (cards), `docs/view-howto.md`, `docs/design.md` 14, `docs/content.md` section 1 (what is written on cards).

You own `src/view/card.ts`, `src/view/haggle/{hand,inspect,pile}.ts`, `tests/view/{card,hand}*`, your demo page `tools/hand-demo.html` with its scenes in `tests/view/demo/`.

## Goal

The player touches a card about sixty times in every haggle. Picking one up, throwing it, watching the next one arrive has to be the most pleasant thing in the game, for hours: heavy enough to feel like leather, quick enough never to be waited for.

## How it fits

Other people build the theatre, the core, and the scene that puts everything together (task 10). Your parts are told what to show and say what the player did; they know nothing of rules. Same shape as the parts of the theatre: a factory that takes what it needs from the scene context (`motion`, `input`, `ui`, `random` …) and returns `view`, methods without animation for "it is so now", and methods that return a `Motion` for "it becomes so". Never keep the player waiting for a motion; everything can be hurried.

```ts
interface CardFace { uid: number; id: string; name: string; type: 'PRICE' | 'CHARM' | 'SCHEME'; types?: …; rarity: 'C' | 'U' | 'R' | 'S'; junk?: boolean
  line: string            // '+60  [back] 2': numbers and signs, one line, two if it must
  sentence: string        // the full, literally true sentence
  words: { sign?: string; title: string; text: string }[]   // what the sentence uses: Bead, Quick, Doubt …
  ribbon?: string; badge?: string      // 'Once', a growing number, "copy"
}
```

Improve this if you find something better, and write it down in `docs/architecture.md` 5.

## What to build

1. **Card.** `drawCard` gives you frame and slide; you add name, effect line, ribbon, badges. Sharp at hand size (132 × 184), raised (× 1.25) and close up (× 2.2) on screens of density 1 and 2; textures cached, painted before they are needed, never during a haggle (budget in `architecture.md` 9). Numbers in the line are live: when they change they roll, and when they got bigger the line flares in saffron, all cards together: that is the second half of every homecoming, make it a treat. States: raised, pressed, dragged, **home** (this trick would bring them home right now: lit from behind, a small saffron flag with the price they would pay, "[home] 2,940"; the number rolls when it changes), **out** (it would lose them: a small dark door at its corner), **rescue** (this trick would call them back from the doorstep: it glows and tugs at its string), **asleep** (would do nothing now), struck out.
2. **Hand.** One to ten cards in a slight fan on x 236 to 1010, y 500 to 690 (the landlord's box is on the left, pile and tags on the right). Every card has its place: what is played leaves a gap and the next card flies into **that** gap; with more than five they overlap, and the hovered one is always fully readable. Hover, keyboard focus and touch look the same. The raised card never covers the customer. No flicker at borders, no jumping neighbours, correct when the hand changes under a resting mouse.
3. **Playing.** Click, key, or drag: a dragged card trails the pointer on a spring and tilts; above the edge of the stage it shows that letting go would play it; over the water glass it shows that letting go would swallow it; anywhere else it swings back. The press is answered in the same frame (card jumps, sound `pick`), before anybody has decided anything. The next card may be played while the last one is still in the air.
4. **Journeys**, each with weight and its own character: dealt from the pile one by one; played (flies onto the cloth, its slide grows large like a lantern picture and dissolves there; the stage tells you where); swallowed (shrinks along an arc into the shopkeeper's mouth); thrown away; back into the hand; copied (one card becomes two); pocketed by Auntie (slips down and away while nobody looks); taken by a draught (flutters, turns over twice and is gone through the door); torn up; a ribbon being tied on; two cards changing places.
5. **Close up.** Right click, long touch or I: the card large, beside it a paper slip with the whole sentence and the words it uses, each with its sign and one line. Works for a card anywhere (offers, market, pile, album), so make it a function others can call.
6. **The pile, looked through.** D or a click on the pile: all tricks that are still in it, in order of kind and name (never the real order), on a cloth over the stage; 12 to 60 cards, keyboard and wheel; Esc closes.

## Check yourself

A demo page with the real names, slides and lines of the base set, Doorstep, signatures and junk. Play with it for a while with mouse only, keyboard only, and drag only. Strips (step the clock by hand): hover along the hand, play, swallow, five cards dealt, all numbers growing, draught, ten cards. Pictures at 720 × 405, 1280 × 720, 2560 × 1440. Name the three weakest things, fix them, at least three rounds. Unit tests for places, gaps, overlaps, hurry and cancel; the end state after a hurry is the same as after waiting. Measure one frame with ten cards moving.

Work in small steps and commit after each: card, hand, playing, journeys, close up, pile.
