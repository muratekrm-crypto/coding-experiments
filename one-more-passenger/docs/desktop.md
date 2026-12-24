# Packaging for Steam later

Written and checked on 2026-12-24. An Electron shell was tried on Linux with no Steam client, in a temporary folder; none of it is in the repository. **Nothing here has met a real Steam client.** What was not tried says so.

## Which shell

The game is one HTML file that needs WebGL and WebAudio. A desktop app is that file in a window, plus files for saves and a link to Steam.

| Shell | What draws the game | Steam overlay | Steam Deck and Linux | Size | Verdict |
|---|---|---|---|---|---|
| [Electron](https://releases.electronjs.org/) 45.8.2 | its own Chromium 156, on every system | through two Chromium switches (reports are mostly from Windows), with a [ghost window bug](https://github.com/ceifa/steamworks.js/issues/95); [unreliable on macOS](https://github.com/alexanderthurn/steam-electron-build) | native Linux build | large: the bare Windows x64 shell is about 150 MB to download, 375 MB unpacked | **use this** |
| [Tauri](https://v2.tauri.app/release/tauri/) 2.13.1 | the system's web view: WebView2 (Windows), WKWebView (macOS), WebKitGTK (Linux) | [not drawn over WebView2](https://www.construct.net/en/blogs/ashleys-blog-2/trying-show-steam-overlay-1861) ([not a Tauri bug](https://github.com/tauri-apps/tauri/issues/6196)); a [Windows-only workaround](https://github.com/PSG-Team/tauri-steam-overlay-surface) has limits | WebKitGTK [can draw slowly without an error](https://v2.tauri.app/develop/debug/linux-graphics/); a WebView2 app [did not run on the Deck under Windows emulation](https://construct.net/en/blogs/construct-official-blog-1/publish-steam-deck-constructs-1889) (2024) | small, it carries no browser | no |
| NW.js 0.123.0 | its own Chromium | not looked into | not looked into | like Electron | nothing in its favour here |
| Neutralino 11.8.0 | the system's web view | not looked into | not looked into | small | the same worries as Tauri |
| Own shell on CEF | Chromium | the route [Valve's overlay page](https://partner.steamgames.com/doc/features/overlay) describes for embedded browsers | your work | like Electron | C++; only if Electron fails |

## Recommendation

**Electron, with [steamworks.js](https://github.com/ceifa/steamworks.js) for Steam.**

- It is the engine family the game is developed and tested in, the same on Windows, macOS and Linux: one WebGL and one WebAudio to test.
- The overlay has a known route on Windows, and the Steam Deck gets a native Linux build.
- steamworks.js has what the game needs: achievements, controller input, the on-screen keyboard, Cloud.
- The price is about 150 MB of download for a 2.3 MB game.

Two risks. The overlay switch `disable-direct-composition` can leave ghost windows after Alt+Tab on Windows 11; one report says that asking for fullscreen from the page, which this game's menu does, avoided it. And steamworks.js had its last release in August 2024 (0.4.0). If it falls behind Electron, [steamworks-ffi-node](https://github.com/ArtyProf/steamworks-ffi-node/blob/main/docs/STEAM_OVERLAY_INTEGRATION.md) (0.13.0, December 2026) is maintained and has its own overlay route; it was not tried.

## Steps

You need Node.js 22 or later, a Steamworks account with an app ID ([100 USD per app, returned after 1,000 USD of sales](https://partner.steamgames.com/doc/gettingstarted/appfee)) and the Steamworks SDK for the upload.

### 1. Let the game save to files

In `src/main.ts`, replace `const store = openStore();` with:

```ts
const desk = (window as unknown as { ompDesktop?: { storage: Storage } }).ompDesktop;
const store = openStore(desk ? () => desk.storage : undefined);
```

In a browser nothing changes. `openStore` already takes any `Storage`, so this is all the saves need. Tried: type check, and in the shell below a trip was played, the save landed in a file, and it came back after a restart.

### 2. Build the game

```
npm run build
```

### 3. Make the shell

A new folder `desktop/` next to `src/` (add `desktop/game/` and `desktop/out/` to `.gitignore`), with three files.

`desktop/package.json`:

```json
{ "name": "omp-desktop", "version": "1.0.0", "private": true, "main": "main.cjs" }
```

`desktop/main.cjs`:

```js
// Desktop shell for One More Passenger. Main process.
const { app, BrowserWindow, ipcMain, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Steam first: the overlay needs its switches before the app is ready. Without Steam the game runs as it is.
let steam = null;
try {
  const steamworks = require('steamworks.js');
  steamworks.electronEnableSteamOverlay();
  steam = steamworks.init(); // App ID from Steam, or from steam_appid.txt while developing.
} catch (e) {
  console.warn('Steam is not there:', e.message);
}

// One folder of small files. On Linux it is in the data folder, where Steam Auto-Cloud can reach it.
const data = process.platform === 'linux' ? process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share') : app.getPath('appData');
const dir = path.join(data, 'OneMorePassenger', 'saves');
const FILES = { 'omp.save': 'save.sav', 'omp.save.before': 'before.sav', 'omp.save.good': 'good.sav', 'omp.left': 'left.txt', 'omp.settings': 'settings.json' };
const fileOf = (key) => path.join(dir, FILES[key] ?? `${String(key).replace(/[^\w.-]/g, '_')}.txt`);

// Synchronous, because the game's Store is: a save must be on the disk when the window closes.
ipcMain.on('omp:get', (e, key) => {
  try {
    e.returnValue = fs.readFileSync(fileOf(key), 'utf8');
  } catch {
    e.returnValue = null;
  }
});
ipcMain.on('omp:set', (e, key, text) => {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${fileOf(key)}.tmp`, text);
    fs.renameSync(`${fileOf(key)}.tmp`, fileOf(key));
    e.returnValue = true;
  } catch {
    e.returnValue = false;
  }
});
ipcMain.on('omp:remove', (e, key) => {
  try {
    fs.rmSync(fileOf(key), { force: true });
  } catch {
    // Then it stays.
  }
  e.returnValue = true;
});

ipcMain.on('omp:quit', () => app.quit());

// Stamp ids ('two-thousand') to achievement API names ('STAMP_TWO_THOUSAND').
const apiName = (id) => `STAMP_${id.toUpperCase().replace(/-/g, '_')}`;
ipcMain.on('omp:stamp', (_e, id) => {
  if (steam && !steam.achievement.isActivated(apiName(id))) steam.achievement.activate(apiName(id));
});

app.whenReady().then(() => {
  // Without this Chromium fetches a spelling dictionary from Google at the first start.
  session.defaultSession.setSpellCheckerLanguages([]);
  const win = new BrowserWindow({
    width: 1280, height: 800, useContentSize: true, backgroundColor: '#FFF3DC', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), spellcheck: false },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'game', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
```

`desktop/preload.cjs`:

```js
// What the page may ask of the shell. Nothing else of Node or Electron reaches it.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ompDesktop', {
  storage: {
    getItem: (key) => ipcRenderer.sendSync('omp:get', key),
    setItem: (key, text) => {
      // A thrown error is how the game learns that the drawer has refused.
      if (!ipcRenderer.sendSync('omp:set', key, text)) throw new Error('not written');
    },
    removeItem: (key) => void ipcRenderer.sendSync('omp:remove', key),
  },
  quit: () => ipcRenderer.send('omp:quit'),
  stamp: (id) => ipcRenderer.send('omp:stamp', id),
});
```

`quit` and `stamp` are ready but nothing in the game calls them yet (see below).

### 4. Install and run

In `desktop/`:

```
npm install --save-exact steamworks.js@0.4.0
npm install --save-dev --save-exact electron@45.8.2 @electron/packager@20.3.1
npx install-electron
mkdir -p game && cp ../dist/index.html game/index.html
npx electron .
```

(`install-electron` fetches the Electron program; version 45 does not do it while installing.) Without Steam it prints "Steam is not there" and runs.

Optional: put the policy that `npm run verify` uses into the copy, as the first thing inside `<head>` of `game/index.html`. Tried in the shell: no errors.

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; worker-src blob:">
```

### 5. Package

```
npx electron-packager . OneMorePassenger --platform=win32 --arch=x64 --out=out --asar.unpackDir=node_modules/steamworks.js/dist
npx electron-packager . OneMorePassenger --platform=linux --arch=x64 --out=out --asar.unpackDir=node_modules/steamworks.js/dist
```

Keep `--asar.unpackDir`: without it the packaged app cannot open Steam's library, which stays locked inside the archive. Both packages were made on Linux; only the Linux one was run. macOS (`--platform=darwin`) has to be signed and notarised with a paid Apple developer account: not tried. There is no app icon yet; make one and add `--icon` (not tried).

For the Steam Deck, [one published Electron setup](https://github.com/alexanderthurn/steam-electron-build) starts with `--no-sandbox` among other switches. Whether this game needs that is open: the trial ran as root, with `--no-sandbox`.

For the release build, add this before `steamworks.init()`, so that a copy started outside Steam restarts through it ([Valve's advice](https://partner.steamgames.com/doc/sdk/api)); not tried. Never ship `steam_appid.txt`.

```js
if (steamworks.restartAppIfNecessary(APP_ID)) app.exit(0);
```

### 6. Upload (not tried)

Following [Valve's upload page](https://partner.steamgames.com/doc/sdk/uploading?language=english):

1. In Steamworks, add one depot for Windows and one for Linux, add them to your package, set a launch option for each (`OneMorePassenger.exe`, `OneMorePassenger`), and publish.
2. Put the two folders from `desktop/out/` under `tools/ContentBuilder/content/` in the SDK.
3. In `tools/ContentBuilder/scripts/`, write the app build script and one depot script per system, as on Valve's page.
4. Run, with a build account: `steamcmd +login <account> +run_app_build ..\scripts\app_build_<appid>.vdf +quit`
5. On the Builds page, put the build on a beta branch, test it, then on the default branch.

## What to adapt in the game

| Item | Today | To do |
|---|---|---|
| Saves | `localStorage` | step 1 (tried) |
| Steam Cloud | none | settings in Steamworks, below |
| Achievements | the stamp album: 54 stamps, 7 of them secret | code and settings, below |
| Fullscreen | a lever in the menu; off again at each start | below |
| Quit | no button; closing the window saves | add one |
| Controller | none | below |
| Overlay | the game cannot tell that it opened | below |
| `window.claude.hot` in `src/main.ts` | hand-over for republished web pages | nothing; it is simply absent |

### Steam Cloud

No code: use [Auto-Cloud](https://partner.steamgames.com/doc/features/cloud). The shell writes to `OneMorePassenger/saves` under `%APPDATA%` (Windows), `~/Library/Application Support` (macOS) or `~/.local/share` (Linux). The saved games in the repository are under 30 KB each; a quota of 1 MB and 10 files leaves plenty of room.

- Root `WinAppDataRoaming`, subdirectory `OneMorePassenger/saves`, all operating systems; patterns `*.sav` and `left.txt`.
- Root overrides: macOS to `MacAppSupport`, Linux to `LinuxXdgDataHome`.
- `left.txt` goes along because the game reads it at start to work out how long you were away. `settings.json` stays on the machine.

Not tried.

### Achievements

The rules already send `{ type: 'stamp', id }` when a stamp is won, and the save lists all that were won (`state.album.won`). In `src/game/index.ts` (not tried):

```ts
const desk = (window as unknown as { ompDesktop?: { stamp(id: string): void } }).ompDesktop;

// in begin(game): whatever this save has already won
for (const id of Object.keys(game.state.album.won)) desk?.stamp(id);

// in note(e)
if (e.type === 'stamp') desk?.stamp(e.id);
```

The first loop also means that an imported save unlocks its stamps. In Steamworks, create [54 achievements](https://partner.steamgames.com/doc/features/achievements/ach_guide?language=english): API name `STAMP_` + the id in capitals with `_` for `-`; name and `hint` from `src/core/data/stamps.ts`; the secret ones hidden. 54 is inside the [100 that a new app may have](https://partner.steamgames.com/doc/features/achievements). Each needs a colour and a grey icon, 256×256; none exist yet. They could be rendered from the album's own drawing code (`src/ui/album/`).

### Fullscreen and quit

The menu's lever uses the browser's fullscreen, which works in Electron as it is. To remember it between starts on desktop, stop `src/game/settings.ts` from forcing `fullscreen = false` when the shell is there, and let the shell ask for it:

```js
// main.cjs, after win.loadFile(...)
win.webContents.once('did-finish-load', () => {
  let wanted = false;
  try { wanted = JSON.parse(fs.readFileSync(fileOf('omp.settings'), 'utf8')).fullscreen === true; } catch { /* first start */ }
  if (wanted) win.webContents.executeJavaScript('document.documentElement.requestFullscreen()', true);
});
```

The `executeJavaScript` call was tried (the window and the page both went fullscreen); the rest was not. Check what Esc does in fullscreen, since it also opens the pause menu.

For quit, add a button to the pause menu (`src/ui/menu/`), shown only when `window.ompDesktop` exists, that calls `ompDesktop.quit()`. The page saves as it goes away.

Also worth adding (not tried): `app.requestSingleInstanceLock()`, so that two copies cannot write over one another's save.

### Controller and Steam Deck

The game has no gamepad code. Two ways:

1. **No code.** Steam can [bind any controller input to mouse and keys](https://partner.steamgames.com/doc/features/steam_controller/legacy_mode?language=english); pick a preset for the app [on the partner site](https://partner.steamgames.com/doc/features/steam_controller/getting_started_for_devs). A sketch: right stick = mouse, A = left button (hold to shove), X = Enter, D-pad = arrows, shoulder buttons = Tab and Shift+Tab, Y = M, Menu = Esc.
2. **In the game.** Read the Gamepad API in `src/engine/input.ts` and send the same key codes and pointer events the game already handles; draw the pad's button pictures.

For [Deck Verified](https://partner.steamgames.com/doc/steamhardware/compat), way 1 is not enough, because:

- the screen shows keyboard names (`Enter` on the cord, `Space` and `Enter` in chalk, `Esc`, `1` to `4`, and the line in the menu); they must match the controller;
- Import save has a text box; it needs the on-screen keyboard (`utils.showGamepadTextInput` in steamworks.js);
- at 1280×800 the layout fits (screenshot of the game and the pause menu), but the smallest letter height (at least 9 px) and 30 frames a second were not measured.

### Overlay

steamworks.js reports no event when the overlay opens, so the game cannot pause itself; in Act III the strain rises on its own. Test this early. Also test that a held button is let go when the overlay takes over.

## Licences that must ship

| What | Licence | How |
|---|---|---|
| PixiJS and the five libraries it brings into the build | MIT and ISC, see [credits.md](credits.md#libraries-in-the-built-game) | the [notice in the built file](credits.md#the-notice-in-the-built-file), or a `THIRD-PARTY-NOTICES.txt` beside the program |
| Electron | MIT | keep the `LICENSE` file that the packager puts in the folder |
| Chromium, Node.js, FFmpeg (LGPL) and the rest inside Electron | many | keep `LICENSES.chromium.html`, also put there by the packager |
| steamworks.js | MIT, Copyright (c) 2022 Gabriel Francisco Dos Santos | add its `LICENSE` to the notices |
| Steam's library (`steam_api64.dll`, `libsteam_api.so`, `.dylib`) | Valve's Steamworks SDK agreement, which you accept as a partner | ships with the game; not an open-source notice |
| Tabela font | CC0 1.0 | nothing required |

The game itself has no licence file: that is the owner's decision. A Tauri build would instead need the notices of every Rust crate it links.

## Not tried

- Anything with a Steam client: start, overlay, achievements, Cloud, controller presets, Steam Deck.
- Running on Windows or macOS; signing and notarising; an icon; an installer.
- Linux with Chromium's sandbox on (the trial ran as root).
- Upload with SteamPipe.
- The quit button, the achievement calls, remembered fullscreen.
- Speed on real graphics hardware. The trial ran on software drawing under a virtual display and used the game's test clock.
- Tauri, NW.js, Neutralino, CEF: read about or listed, not built.

## Sources

Versions are from the npm registry on 2026-12-24. Also read: [Electron support dates](https://endoflife.date/electron), [web preferences](https://www.electronjs.org/docs/latest/api/structures/web-preferences), [Electron 45 notes](https://www.electronjs.org/blog/electron-45-0), [WebView2 distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution), [Tauri plugins and Steam](https://github.com/liminal-hq/tauri-plugins-workspace/issues/66). The others are linked where they are used.
