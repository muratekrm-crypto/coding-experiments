# Walking, looking, leaning in, and the hand

Code: `src/input/` (keys, pointer, gestures) and `src/world/camera/` (body, camera, docks). Try it: `npm run dev`, then `/bench/move.html`. Settings go in the address: `?cuts=true&fov=95&headBob=1`.

## Default keys

| | Walking | Leaning in |
|---|---|---|
| Mouse | look (locked) or drag to look | moves the hand |
| Left button | act; on the car: lean in | act, work |
| Right button, F | lean in at what you look at | leave; during a gesture the right button takes that back first |
| W A S D | walk | A, D next dock · S leave |
| Arrows | look | ← → next dock · ↓ leave |
| Edge of the window | turns slowly, only without pointer lock | push or rest there: next dock |
| Wheel, 1-9 · Q · Tab · Esc | tools · put down · notebook · pause | the same |
| C | the job card, off its nail and back | the same |

**Pointer lock** is asked for at the first click. If it's refused, missing or throws, everything works by dragging, and it isn't asked for again until `input.lock.forgive()`. While leaning in the lock is kept and the game moves its own cursor, so **the game always has to draw the cursor** (`player.pointer.at`, CSS pixels). When the browser takes the lock back or the window loses the keyboard, all keys are let go, the gesture is cancelled, and a lost lock also counts as `pause`.

## Putting it together

```ts
const input = new Input({ canvas, window, document }, new Bindings(store));   // store: BindingStore
const player = new Player({ input, settings: readSettings(saved), camera,
  world: { floor, docks, blocks, start },
  aim: (ray) => hit && { point: hit.point, lean: hit.isCar },   // or lean: 'cabin' for one certain dock
  onAct: (ray, mode) => {} });                                  // a press nobody else wanted
loop.on('input', (dt) => player.frame(dt));                     // sets the camera, tells the gestures
if (input.pressed('book')) …                                    // any later phase of the same frame
input.suspend(true);                                            // while a menu made of DOM is open
player.change({ floor, docks, blocks });                        // a car came in, the bonnet was opened
```

Settings (`src/input/settings.ts`) may be changed while running. Anything that shakes the camera goes through `rig.shake` or `rig.jolt()`, which the player's setting limits. `rig.lens` below 1 makes the picture narrower for as long as one looks at something small.

## An action

One line in the table in `src/input/actions.ts`; `when: 'walk' | 'lean'` lets two actions share a key. Its name for the menu belongs in `src/content/`. For the menu: `bindings.replace()` returns conflicts, `input.nextKey()` waits for a key, `input.names.label()` gives the letter on the player's own keyboard (null for mouse, wheel and space: draw those).

## A dock

A node `dock:<id>` in a model (`docksOf(model)`; eye at the node, looking along −z or at its property `target`), or data:

```ts
{ id: 'bay_front', at: [0, 1.44, -2.18], to: [0, 0.75, -1.4], fov: 46, left: 'bay_right',
  limits: { yaw: 6, pitch: 4.5 }, reach: 2.3, settle: 0.35 }   // from `fov` on, all optional
```

- `left` and `right` are as *seen from there*: at the front of the car, left is the car's own right side.
- Keep the eye 25 cm from everything. The middle third of the picture stays still when the cursor moves, so frame the work there.
- Leaning in takes 0.45 s, up to 0.95 s for long ways and big turns. The way there is searched around `floor.solids` and `blocks` (rough turned boxes: a bonnet, its rod). No way, no lean.
- **Floors** are circles, boxes and walls with a height `from`-`to`, plus `ground` areas (`level`, `stairs`). Drops of more than 24 cm stop people by themselves.

## A gesture

```ts
const off = player.gestures.on('pull', {
  grab: ({ ray, mode }) => (onBolt(ray) ? { at: bolt.point } : null),   // asked at each press; null: not for me
  begin: (press) => {},                          // it is this gesture
  move: ({ offset, speed, moved }) => {},        // every frame, also when the hand is still, and right before `end`
  end: (report) => {}, cancel: (report) => {},   // always one of them
});
```

| Kind | You give | You get |
|---|---|---|
| `click` | `slop`, `within` | place and ray |
| `hold` | `seconds` (1 at most) | `progress`; ends by itself |
| `pull` | `at`, `plane` or `axis` | `offset`, `distance`, `angle`, `velocity` (a flick), `moved` and `along` in metres |
| `turn` | `centre`, `axis` | `angle` (goes on past a full turn), `delta`, `rate`, `radius` in metres |
| `sweep` | `pick(ray)` | `entered` (new), `over` (all, in order), `current` |
| `rub` | `radius` | `strokes`, `travel`, `delta`, `area`, `path` for painting |
| `wrap` | `rounds` | `rounds`, `delta`, `rate`, `radius` in pixels; needs no centre |

- Wanted by one handler only, a press becomes its gesture with the first pixel, **in the same frame**. If several want it, the first that can only be itself wins and is told everything since the press. `pull` and `rub` on the same thing don't mix well: any long pull looks like the beginning of a rub.
- Angles are positive anticlockwise, seen with the axis pointing at you.
- While a hand is busy the view stands still, leaning in and walking.
- For `sweep` say what you collect: `gestures.on<'sweep', BoltId>(…)`.
- **A new kind:** its spec and report in `gestures/types.ts`, a recogniser (`add`, `begun`, `sure`, `complete`, `over`, `report`), one entry in `MAKE`, a test with a drawn path. Use the `t` of the samples, never a clock.

## Testing

`forScripts(input, pointer, hit)` around the `hit` of a page makes `click('bolt')` find the bolt with the pointer locked as well. `node tools/play.mjs bench/move.play.mjs [--lock grant] [--query lose=1]` does everything on this page once; `bench/move-path.play.mjs` measures the camera. `tests/input/host.ts` is a browser for Node.
