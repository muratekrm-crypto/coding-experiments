# Final Offer: how to use the theatre

The theatre is the picture in which the game happens: cloth, light, puppets, runner, audience. Import from `src/view/theatre/index.ts`. It speaks of days, places and people, never of rules; the director translates events into calls.

See it: `npx vite`, then `/tools/theatre-demo.html` (a button for every act; in the console `house.theatre`). Options: `?day=thu`, `?empty`, `?bare`. Pictures: `node tools/theatre-shots.mjs shots/theatre days homecoming …`; the first lines of the tool list all parts.

## In a scene

```ts
export const haggle: SceneMaker = (context) => {
  const theatre = createTheatre(context, { day: 'mon', tiles: [null, 1.2, 1.4, 1.7, 2, 2.5] })
  return {
    enter() {
      context.root.addChild(theatre.view)          // tags, bubbles and cards go on top
      theatre.place('rifat', 'counter')
      theatre.seats(['napper', null, 'looker'])    // null is an empty stool, five at most
      theatre.glasses(2, 3)
      void theatre.goods('lamp')
      void theatre.enter(theatre.place('looker', 'door'), 3)
    },
    update: (ms) => theatre.update(ms),            // once a frame, or nothing lives
  }
}
```

Everything that takes time returns a `Motion`: await it in a script, or let it run. `motion.hurry()` ends all of it correctly.

## Where things are

`place` has the numbers. The ground is at y 409, the runner from x 262 to 1126, the door at x 1208. The audience only peeks up at the lower edge: y 478 to 720 is free for the hand of cards, x 16 to 232 and y 492 to 708 for the landlord's box. A `Spot` is a tile, `'counter'` or `'door'`.

## People

| Call | What happens |
|---|---|
| `prepare(figure)` | paints somebody who comes next, one piece a frame. Call it while the player thinks; a whole figure at once takes 60 ms |
| `place(figure, spot, { mood })` | there at once; returns the `Puppet` |
| `enter(puppet, spot)` | from a blur in the street to the cloth, then hopping to the spot |
| `walk(puppet, spot, { ms, keepLit, on })` | `ms` for each tile; `on(tile)` as they get there |
| `leave(puppet)`, `remove(puppet)` | through the door; without a word |
| `ghost(figure, spot)` | outline for previews; `remove` it afterwards |
| `act(seat)`, `seat(i)` | a regular comes into focus and hops; their puppet |
| `watch(point)` | everybody looks there; `null` lets them look at each other again |

A `Puppet` has `setMood`, `kick(act)`, `talk(ms)`, `turn`, `hold(art)`, `focus(presence)`, and `at('head')` for bubbles, `at('handA')` for things in a hand. Moods and acts are those of the art kit.

## Numbers on the runner

`values` has one entry a tile, `null` for none. Tile 0 never has one.

```ts
await theatre.walk(guest, 4, { on: (tile) => { if (better(tile)) void theatre.take(tile, guest) } })
await theatre.walk(guest, 0)
await theatre.runner.bring({ x: 700, y: 66 }, () => theatre.flare(0.5))   // slap; the tile stays bare
await theatre.roll([null, 2.2, 2.4, 2.7, 3, 3.5])                         // a finer carpet under everybody's feet
```

- `take` sends the number that was in the hand back to its tile; `runner.drop()` does so without a new one; `runner.carried` is the tile it came from.
- `runner.beside` is the right end of a line of 90 × 26 next to the carried number, on the side of the counter and below the face. Ask every frame, it swings.
- `runner.change(values)` changes numbers where they lie, brings them back, takes them away, makes the runner longer. `runner.shuffle(values)` is the same numbers in another order.
- Carpets 0 to 4 are ever finer weaves: stripes, the good one, the one from the window, grandmother's, the one the museum takes for a copy. After that it stays the finest. `roll` takes the next one unless told otherwise.

## Light and house

- `day(lamp)` moves the lamp to another day. `lights(mood)`: `full`, `shake` (the dark closes in on the two of them), `lastcall` (only the door is left), `gone`, `half`, `dark`.
- `flare(size, at)` is the answer of the whole house to a jump of the price: lamp, a wave through the cloth, lanterns, heads. 1 makes hats fly. It obeys `noFlash` and `calm`.
- `audience.react`, `gasp`, `hush`, `watch` for the hall alone.
- `counter.spot(i | 'goods' | 'extras')` is where a glass, the goods or the heap stands, for things that fly there.

## Changes of scene, and the focus pull

`createHouse(engine.stage)`, once per game, paints what surrounds the stage and gives `scenes.transition`. The next change is a swing of the lamp; set `house.next = 'curtain'` (or `'focus'`) before `go` for another. What opens on top of a scene always comes into focus.

`focusPull(motion, thing, { view: stage.view })` brings any container to the cloth: large and blurred, then small and sharp. `from: 1, to: 0` takes it away. Its 0,0 should be its middle.

## Pictures of your own

`theatre.hides.sprite(art)` turns art of the kit into a sprite whose 0,0 is the pivot; it is painted once, and again when the window grows. Do not make textures during a haggle without `prepare`.

New set pieces go to `src/art/sets/` (`shop.ts`, `people.ts`, `house.ts`); `npm run sheet -- sets shop` shows them.
