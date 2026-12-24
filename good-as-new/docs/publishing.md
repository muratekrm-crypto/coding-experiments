# Publishing

The game is one folder of plain files with relative paths. The same folder is the private page the player opens, a zip for itch.io, and what a desktop shell for Steam would wrap.

```sh
npm run build                       # dist/: index.html, scripts, assets, no bench pages
npm run preview                     # serves dist/ the way a plain web server does
```

## What the page is allowed to do

The private page runs in a sandboxed frame with a strict content policy. *Tried* means: a small probe page did it with a real click in an emulation of that viewer, on 23 December 2026. *Told* means: the platform's guide says so and we have not tried it. Neither the game itself nor the real page has been tried yet.

| | |
|---|---|
| Tried, works | its own files by relative path, `fetch` of a `.wasm` pack, `DecompressionStream`; WebGL 2 draws; a worker and an audio worklet from files of its own; a second page beside `index.html`; `localStorage`; IndexedDB, kept when the page is opened again |
| Tried, works after a click | sound, copying text, mouse lock, full screen |
| Tried, not there | `crossOriginIsolated`, so no `SharedArrayBuffer` |
| Told, works | what is stored belongs to one viewer and survives a new version, but storage may be missing |
| Told, refused | any other host; `alert`, `confirm`, `prompt`, printing; downloads; reading the clipboard; frames of other sites; service workers; `window.open` for most viewers |

A second rehearsal on the same day, with the lit corner as a whole page (13 MB, 65 files): it starts, all files are found, no other error, but the emulation ran *without WebGL*, so it can't show a 3D picture. What it proves is everything except the picture. The picture is checked in our own browser from a sub-folder, and by the owner on the real page.

A real browser may still refuse mouse lock, full screen or copying. So: every dialog is drawn by the game, a save is exported by copying text (shown selected when copying is refused), nothing depends on mouse lock, and nothing is loaded from outside.

Served file types that we use: html, js, css, json, svg, png, jpg, webp, woff2, wasm, mp3, wav. At most 256 files and 64 MB in one go, 32 MB for one file.

`window.claude.hot` exists there. A new version reloads the page of everybody who has it open. The autosave runs when a page is hidden or closed, so nothing is lost; no need for more.

## Before a build goes out

1. `npm run check`, then the plays of the milestone against `dist/` from a sub-folder.
2. `dist/` in the emulated viewer (the lead has a tool for it): the mark `ready` is there, no error except that WebGL is missing, and the game says that politely on paper instead of staying black; first click gives sound. A plain page also gets the mark `fallback-reveal`; that alone is no fault, a missing `ready` is.
3. Total size and size of the first load, against design section 15.
4. Read `dist/index.html`: title, `claude:search` description, no names of real people or firms.
5. Publish all files of `dist/`; when replacing, remove files that no longer exist. Same link every time (it is in `plan.md`).

The listening room by itself is `listen.html` as `index.html` with its own scripts, style sheet and the four fonts it names: thirteen files, 0.9 MB. Its notes lie in `localStorage`, so they are still there when the game moves in.
