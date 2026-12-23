# Task 07: the theatre (level 4)

Read `docs/art.md`, `docs/stage.md` (all of it), `docs/design.md` 9, 12, 14, `docs/art-howto.md`, `docs/view-howto.md`, `docs/architecture.md` 5, 6, 9. Look at `docs/ref/north.png`.

You own `src/view/theatre/**`, `src/view/puppet.ts`, `src/art/sets/shop.ts` (and shared set pieces you need), `tests/view/theatre*`.

## Goal

The place where the whole game happens: a lit cloth, coloured hide in front of it, a runner, a door, a counter, an audience. It has to look like nothing else in a store, at every moment, and it has to run smoothly.

## What to build

1. **Cloth.** A shader or mesh: white-hot heart that belongs to a lamp behind the cloth, fall-off through the colours of the day to the rim, a fine weave, slow flicker, a breath of movement when something big happens (a ring that runs through it), lamp position and strength as parameters. Palettes for Monday to Friday and the night from `art.md`; changing from one to another as if someone moved the lamp. Special states: lights down for the handshake, the lamp sinking at the last call until only the door is lit, a flare.
2. **Layers of hide.** Far set pieces (arches, passers-by, slightly blurred), hanging lamps that swing, counter with room for goods and glasses, door with the street behind it, puppets, runner, front edge of the stage with its row of small lights. What is in front hides what is behind; the group is multiplied onto the cloth. Holes shine: let light bleed through them a little.
3. **Runner.** Six (or seven, eight) woven tiles with numbers, readable at a glance in a 720 pixel pane. Rules do a lot with it, so give it one clear API: light tiles up one by one under somebody's feet; mark the **best number they have passed** (their slipper lies on it, and the number glows); a number that is **brought home** flies off, and may leave a bare, dark patch until it comes back; numbers change, shuffle, shift by one; the runner gets longer; a whole new, finer runner is **rolled out** over the old one (a small event: it unrolls from the counter to the door under everybody's feet).
4. **Puppets.** `Puppet` puts a figure of the art kit on the stage through its rig: moods, looks, kicks, hopping walk from tile to tile with weight, standing still without being dead, sitting (for regulars), holding things, turning round. `presence` for the focus pull: big, blurred, grey shadow to sharp and coloured, both ways, cheap enough for five puppets at once. Rods may be hinted at.
5. **Audience.** Dark heads and hats along the lower edge, each with a small life of its own: they lean, whisper, one sleeps, some stand up, hats fly; `audience.react(level)` from a murmur to an uproar, `gasp`, `hush`.
6. **Frame** around the stage for every window shape, and the curtain: opening and closing as a scene change of its own.
7. **A theatre API** for scenes: `theatre.day('mon')`, `lights('shake' | 'lastcall' | 'full' …)`, `flare(size)`, `place(figure, tile)`, `goods(id)`, `glasses(full, empty)`, `onlookers(n)` (heads at the window or in the arches), `extras(list)`, `seats([...])`.

## Check yourself

Stills of a full haggle picture (shopkeeper, customer on tile 3, three regulars, goods, glasses, onlookers) in all five day lights, in handshake light and last-call light, at 1280 × 720 and 720 × 405; strips of an entrance, a walk over three tiles, a flare, the last call. Put your best still next to `ref/north.png`: yours has to win clearly, or you are not done. Measure the script time of a frame with five puppets on stage (budget in `architecture.md` 9) and texture creation at the start of a haggle.
