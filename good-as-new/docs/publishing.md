# Publishing

The game is one folder of plain files with relative paths. The same folder is the private page the player opens, a zip for itch.io, and what a desktop shell for Steam would wrap.

```sh
npm run build                       # dist/: index.html, scripts, assets, no bench pages
npm run preview                     # serves dist/ the way a plain web server does
node tools/release.mjs <folder>     # a build for the link: without what no page of it asks for, and what differs from the one that is live
```

## What the page is allowed to do

The private page runs in a sandboxed frame with a strict content policy. *Tried* means: done with real clicks and keys in an emulation of that viewer. On 23 December 2026 with a small probe page, on 24 December with the whole one-bolt build, this time with WebGL. *Told* means: the platform's guide says so and we have not tried it. The real page has only been seen with the listening room on it.

| | |
|---|---|
| Tried, works | its own files by relative path, `fetch` of a `.wasm` pack, `DecompressionStream`; the whole shop in WebGL 2; a worker and an audio worklet from files of its own; a second page beside `index.html`, by a link or by `location.assign`, and back again; `localStorage`; IndexedDB, kept when the page is opened again, so *Continue* is there |
| Tried, works after a click | sound, copying text, mouse lock, full screen and back; typing into a field with every Turkish letter, while the game leaves the keys alone |
| Tried, works without mouse lock | looking round by moving the mouse, leaning in, turning the key, the pause |
| Tried, not there | `crossOriginIsolated`, so no `SharedArrayBuffer`; reading the clipboard |
| Told, works | what is stored belongs to one viewer and survives a new version, but storage may be missing |
| Told, refused | any other host; `alert`, `confirm`, `prompt`, printing; downloads; frames of other sites; service workers; `window.open` for most viewers |

What such a rehearsal can't tell: how fast it is (that computer has no graphics card and needs a second or more for a picture), how it sounds, and what a graphics driver on somebody's Windows thinks of our shaders. In a rehearsal press only what `elementFromPoint` finds under the pointer: at a picture a second the shutter takes half a minute to settle, and nothing on it can be chosen before.

A real browser may still refuse mouse lock, full screen or copying. So: every dialog is drawn by the game, a save is exported by copying text (shown selected when copying is refused), nothing depends on mouse lock, and nothing is loaded from outside.

Served file types that we use: html, js, css, json, svg, png, jpg, webp, woff2, wasm, mp3, wav. At most 256 files and 64 MB in one go, 32 MB for one file.

`window.claude.hot` exists there. A new version reloads the page of everybody who has it open. The autosave runs when a page is hidden or closed, so nothing is lost; no need for more.

## Before a build goes out

1. `npm run check`, then the plays of the milestone against the folder of `tools/release.mjs`: `--blind` from the first pull at the chain to the last page, then once more with pictures, and look at every one.
2. The folder in the emulated viewer (the lead has a tool for it): the mark `ready` is there and no error; a new game starts, one car can be started and leant into, saving and *Continue* work, and so does the way to the listening room and back. A plain page also gets the mark `fallback-reveal`; that alone is no fault, a missing `ready` is.
3. Total size and size of the first load, against design section 15.
4. Read its `index.html`: title, `claude:search` description, no names of real people or firms.
5. Send the files that `<folder>.json` names and remove the ones it names, against the `base_version` in it. Same link every time (it is in `plan.md`).
6. `node tools/release.mjs <folder> --live <new version>`, and commit [`live.json`](live.json): the next release is compared with it.

The listening room by itself is `listen.html` as `index.html` with its own scripts, style sheet and the four fonts it names: thirteen files, 0.9 MB. Its notes lie in `localStorage`, so they are still there when the game moves in.
