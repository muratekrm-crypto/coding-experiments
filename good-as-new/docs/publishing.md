# Publishing

The game is one folder of plain files with relative paths. The same folder is the private page the player opens, a zip for itch.io, and what a desktop shell for Steam would wrap.

```sh
npm run build                       # dist/: index.html, scripts, assets, no bench pages
npm run preview                     # serves dist/ the way a plain web server does
```

## What the page is allowed to do

The private page runs in a sandboxed frame with a strict content policy. Tried on 23 December 2026 in an emulation of that viewer (not yet on the real page):

| Works | Refused |
|---|---|
| its own files by relative path, `fetch` of `.wasm` packs, `DecompressionStream` | any other host |
| WebGL 2, workers and audio worklets from files of its own | `alert`, `confirm`, `prompt`, printing |
| IndexedDB and `localStorage` (per viewer, survive a new version, may be missing) | downloads, reading the clipboard |
| sound, mouse lock, full screen, copying text, all only after a click | iframes of others, service workers, `window.open` for most viewers |

So: every dialog is drawn by the game, a save is exported by copying text, nothing depends on mouse lock, and nothing is loaded from outside. `crossOriginIsolated` is false: no `SharedArrayBuffer`.

Served file types that we use: html, js, css, json, svg, png, jpg, webp, woff2, wasm, mp3, wav. At most 256 files and 64 MB in one go, 32 MB for one file.

`window.claude.hot` exists there. A new version reloads the page of everybody who has it open. The autosave runs when a page is hidden or closed, so nothing is lost; no need for more.

## Before a build goes out

1. `npm run check`, then the plays of the milestone against `dist/` from a sub-folder.
2. `dist/` in the emulated viewer (the lead has a tool for it): it starts, no error, first click gives sound.
3. Total size and size of the first load, against design section 15.
4. Read `dist/index.html`: title, `claude:search` description, no names of real people or firms.
5. Publish all files of `dist/`; when replacing, remove files that no longer exist. Same link every time (it is in `plan.md`).
