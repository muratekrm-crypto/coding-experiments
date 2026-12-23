# Engine — how the parts fit together

For builders. No spoilers. Each part has its own file with details, written by the task that owns it: `docs/engine/{render,story,paper,audio,tools,desk}.md`.
If this file and the code disagree, tell the lead.

## 1. The picture in one minute

```
strings/en/*.json ──► story ──► desk (what the player touches) ──► render (three.js, lamp-cut shader) ──► one canvas
   cases/*/case.ts ──►  │             │      ▲                              ▲
                        │             │      └── paper (documents)          │
                        └─ events ────┴── audio                    plates drawn by code in workers (kit.ts)
```

- **story** is pure logic. It knows nothing about pictures. `story.do(action)` changes the state and returns a list of events, in order.
- **desk** plays the events and turns mouse and keys into actions.
- **render** draws. It knows things, parts, plates, the lamp and the pointer. It knows nothing about cases.
- **paper** turns a document description and the strings into a plate with a region for every run of text.
- **audio** plays ids. Nobody else touches Web Audio.
- **All pictures are drawn at run time by `src/render/kit.ts`**, in workers, at the size and pixel density that is needed. There are no image files.

## 2. Folders and owners

| Folder | What | Owner task |
|---|---|---|
| `src/core` | clock, input, springs, strings, saves, settings | 0.1 clock, input, spring · 0.2 strings, saves |
| `src/render` | kit, shader, geometry, stage, things, picking, snapshots | 0.1 |
| `src/story` | engine, types, lint of cases | 0.2 |
| `src/paper` | document layout, stocks, hands, stamps, fonts | 0.3 |
| `src/audio` | engine, ids, buses, music | 0.4 |
| `tools`, `tests/play` | build, serve, play from the command line, sheets, bundle | 0.5 |
| `src/desk`, `src/ui` | everything between the player and the parts above | 0.10, 1.7 |
| `src/people`, `src/rooms`, `src/things` | pictures of people, rooms and things that belong to no single case | art tasks |
| `src/cases/cNN` | `case.ts` logic · `things.ts` parts · `plates.ts` drawings · `papers.ts` documents | case tasks |
| `src/finds`, `src/days` | the river finds; day scripts | case tasks |
| `strings/en` | every word the player reads, one file per case, day, or part of the interface | whoever writes the scene |

One task never edits files of another. If you need a change there, say so in your report.

## 3. Conventions

- **Stage:** 1920×1080 px, origin top left, y down, always shown whole. Backgrounds are drawn wider and higher than the stage (at least 2560×1240) so that other window shapes show more room, never a bar.
  Everything (layout, plates, lamp, springs) is given in stage px. Real pixels come only from the renderer.
- **Layout** (constants in `src/desk/layout.ts`): the hall above, the desk below, the edge of the counter at y = 500. Claimant centred on x = 905. Claim slip left (30, 505, 430×560), mat in the middle, notebook right
  (1360, 505, 540×565). A held thing is centred on (905, 650) and at most 840×720, so the face above it stays visible.
- **Plates** are drawn with `Kit`. 1 plate px = 1 stage px at the size where it is normally seen. Angles in degrees, heights in px.
- **Lines** of the engraving are about 4.5 px apart on the stage at 1080p, for everything, at any size. The shader takes care of it. Do not draw engraving lines by hand.
- **Ids** are lower case, dots between levels: `c01.teeth`, `c02.letter`, `find.tram`, `room.calendar`, `sidney`. **An address** points at one spot: `c01.teeth#gold`, `sidney#mouth`, `slip:c01.sidney#marks`, `line:c01.sidney.ask.article.0`.
- **Regions have neutral ids** and are never highlighted as important. A region is anything one can point at. Every spot of every thing belongs to some region.
- **Red** (hue within 15° of 0, saturated) is forbidden in every plate, paper and interface part, except where the case text of the bible asks for it. The lint checks it.
- **No words in code.** Text comes from `strings/en` by key: `t('ui.settings.sound')`.
- **Nothing blocks.** Plates that are not ready yet are waited for behind a door, a page or a dark lamp, never behind a spinner.
- **Time** comes from `src/core/clock.ts`, never from `Date.now`, `setTimeout` or `requestAnimationFrame`, so that tests can step it.
- **Draw only when something changed:** `stage.invalidate()`. An idle game costs nothing.
- **Chance** comes from a seed. Two runs with the same input give the same picture.
- **Errors** are thrown in development and reported once on the console in the build. A missing sound or string never stops the game.

## 4. Test hooks

With `#test` in the address (or `window.__huc` always present in dev builds):

| Call | Does |
|---|---|
| `__huc.ready()` | resolves when everything visible has been drawn |
| `__huc.step(ms)` | moves the clock by hand; without it, time runs normally |
| `__huc.idle()` | true when nothing is moving and no event is waiting |
| `__huc.jump('d03')`, `__huc.jump('c08')` | starts at a day or case with the state of a tidy player before it |
| `__huc.state()` | the save as JSON |
| `__huc.load(json)` | loads one |
| `__huc.text()` | everything readable on the screen, as the transcript key shows it |
| `__huc.errors` | list, must be empty |

## 5. Budget

First picture under 2 s on a normal laptop. A day's plates are drawn ahead while the player reads. Memory for plates under 250 MB at pixel ratio 1.5, oldest unused ones are dropped. Download under 25 MB.
