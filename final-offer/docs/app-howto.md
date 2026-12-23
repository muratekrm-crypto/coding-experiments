# How to use the shell: scenes and tools

## A scene that shows the table

The game holds the run. A scene draws it, sends actions and is told what happened. It imports the types from `src/view/game.ts`, never from `src/app`. A worked example with everything in it is `src/app/screens/plain.ts`, the table without its theatre.

```ts
export const haggleScene = (game: Game): SceneMaker => ({ root, input, motion }) => {
  const price = new Counter()
  let detach = () => {}

  const hud: Hud = {
    show(run) { motion.hurry(); price.value = run.haggle ? priceOf(run.haggle) : 0 },   // so it is, without a story
    play({ events, after }) {                                                            // so it became
      motion.script(async (m) => {
        for (const event of events) if (event.e === 'price') await price.roll(m, event.to)
        price.value = priceOf(after.haggle!)
      })
    },
    hurry: () => motion.hurry(),
    get idle() { return !motion.busy },
    shown: () => ({ price: readOff(price), tile: tileUnder(puppet), hand: uidsOfCards() }),
  }
  return {
    enter() { root.addChild(price); detach = game.attach(hud) },                         // calls show() at once
    leave: () => detach(),
    command: (command) => command === 'hand' && game.dispatch({ a: 'hand' }),
  }
}
```

- **Never wait.** `play` returns at once. The next action may come before the story is over; then the game calls `hurry` first and `play` after it. `hurry` leaves nothing out, so the picture is the state when it returns.
- In `play` draw from `turn.after` and the events, not from `game.run`: that may already be one action farther. What can be clicked should be the new state from the first frame.
- `dispatch` returns false if the action is not legal. Nothing has happened then, and nothing needs undoing.
- `shown()` reads from what is drawn. If it read the state, `npm run play` could not find your mistakes.
- `game.told()` holds everything since the run began, also after a reload: the receipt is written from it. It is empty if the rules have changed since.
- Plug it in where `app.ts` says `scenes.add('haggle', plainScene(game))`. Voice, teaching and profile use `game.listen((turn) => …)` there; they hear a turn before the scenes do.

### Names on screen

The tools play by these names, so keep them when you replace the scene.

| Action | Mouse | Key |
|---|---|---|
| `go` · `wait` · `thank` | `go` · `wait` · `thank` | Space |
| `play` | `card:<uid>`; if it asks: `pick:<option>` or other cards, then `done` if there could be more | 1 to 5; options also by number, `done` with Space |
| `swallow` | drag `card:<uid>` onto `glass` | Shift + 1 to 5 |
| `take` | `card:<uid>` | |
| `hand` · `shake` · `sold` · `again` | the same names | H · Space · Enter · F |
| `call` | `half`, `full` | |
| `letgo` | `letgo` | |
| `use`, `seat` | `stool:<i>` | |
| settings, a new run at the end | `menu`, `newrun` | M |

A trick with only one possible choice is played at once.

## Tools

They build the page if it is out of date, and close what they open.

```sh
npm run play  -- --seed abc --runs 2 --speed 8       # whole runs by mouse and keys; ends with 1 if core and picture disagree
npm run shots -- --seed abc --at 5,30 --scale 2      # the table after action 5 and 30
npm run shots -- --seed abc --at 5 --scene settings  # a scene on top of it
npm run strip -- --seed abc --action 7 --frames 16 --every 50   # action 7 as pictures 50 ms apart, on one sheet
npm run e2e                                          # reloads, damaged saves, no storage, republish, settings
```

`play` and the pictures use the same player (`tools/plan.mjs`): one seed is always the same list of actions. If `play` fails at action 41, `strip --action 41` shows it. Pictures go to `shots/`, or to `--out`.

In the console of any build `__fo` does the same by hand: `__fo.legal()`, `__fo.act({ a: 'go' })`, `__fo.events(3)`.

## Eyes and hands

For people who play through pictures. They need no other file, and they see nothing that a player would not see.

```sh
node tools/hands.mjs start --seed abc    # add --as lena to every call if several people play at once
node tools/hands.mjs shot                # prints where the picture is
node tools/hands.mjs click 300 600       # pixels of the picture
node tools/hands.mjs strip 12 60         # what moved after the click: 12 pictures, 60 ms apart
node tools/hands.mjs shot                # what it looks like when things have settled
node tools/hands.mjs stop
```

Also `move`, `rightclick`, `drag x y x y`, `key Shift+1`, `wait 800`, `reload`, `errors`. Time stands still between two calls. The player gets a copy of the page, so it may be rebuilt meanwhile; `--page some.html` plays another build. After half an hour without a call it closes.

## A document that changes

Raise `version` of its kind (`savedrun.ts`, `profile.ts`, `settings.ts`) and add the step from the old version:

```ts
version: 2,
steps: { 1: (old) => ({ ...(old as OldRun), themes: [] }) },
```

For a run this is needed as soon as `RunState` gets or loses a field after a release. `accept` throws if the data cannot be used; for a run it asks the core for the next moves, so a trick that no longer exists is noticed there and not in the middle of a haggle.
