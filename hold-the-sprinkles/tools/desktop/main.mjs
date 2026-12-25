// Hold the Sprinkles in a window of its own: Electron, which brings its own Chromium, showing the release build (dist/)
// and nothing else (docs/SPEC.md, "Stretch goals": "a desktop wrapper smoke test (prefer a shell that bundles its own
// Chromium"; job S-2). Plain JavaScript, because Electron's types are not among the game's packages. README.md, "Install,
// run, build, verify", says how to run it; smoke.ts beside it tries it.
//
// It decides nothing about the game, and the game does not know of it: what the page gets here is what a browser gives
// it, with two differences, both about keeping a shift. An export asks where to put the file, and closing the window
// waits for the save.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { BrowserWindow, Menu, app, dialog, protocol, session } from 'electron';

const DIST = join(import.meta.dirname, '../../dist');

// The saves hang on these two names, the page's address and the folder of the profile. Change either, and every
// player's shifts are gone: never do.
const PAGE = 'hts://game/';
const PROFILE = 'hold-the-sprinkles';

/** The kinds of file a build holds. One that is not here is not served. */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
/** What the page may load, said to the page as well: its own files, and the pictures it makes itself (blob:). */
const POLICY = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
/** What the game asks for: the pointer, the whole screen, and that the browser never clears its storage (the shifts are there). */
const ALLOWED = new Set(['pointerLock', 'fullscreen', 'persistent-storage']);
/**
 * Run in the page once its window has gone from the screen: over three seconds after the page has heard of it. By the page's
 * own clock, because a busy machine can be a second and a half in telling it. A page that stays in view (something is
 * watching it, as the smoke test does) hears nothing: it is given up on after three seconds more.
 */
const SAVING = `new Promise((over) => {
  const look = (more) => (document.visibilityState === 'hidden' || !more ? setTimeout(over, 3000) : setTimeout(look, 50, more - 1));
  look(60);
})`;
/** The longest that is waited for, in milliseconds: a page that hangs never answers. */
const AT_MOST = 15_000;
/** Asked when a shift that could not be saved would be lost, as a browser asks it, in its own words. By the page's title. */
const ASK = {
  'Hold the Sprinkles': { message: 'The last of this shift is not saved. Close anyway?', buttons: ['Stay', 'Close'] },
  'Sade Olsun': { message: 'Bu vardiyanın son kısmı kaydedilmedi. Yine de kapatılsın mı?', buttons: ['Kal', 'Kapat'] },
};

/** Every file of the build by its address, read from the folder once: an address that is not in the list has no answer. */
function filesOfTheBuild() {
  const files = new Map();
  for (const f of readdirSync(DIST, { recursive: true, withFileTypes: true })) {
    const path = join(f.parentPath, f.name);
    if (f.isFile() && extname(f.name) in TYPES) files.set(PAGE + relative(DIST, path).split(sep).join('/'), path);
  }
  files.set(PAGE, files.get(`${PAGE}index.html`));
  return files;
}

/** @type {BrowserWindow} */
let win;
/** Set while the window is gone from the screen: the page is saving, and then it is over. @type {{ over: boolean } | null} */
let closing = null;

function open() {
  const files = filesOfTheBuild();
  const { defaultSession } = session;
  // The spelling checker fetches its dictionary from a server of Google's as soon as there is a session, and neither
  // `spellcheck: false` nor `setSpellCheckerEnabled(false)` keeps it from that: only having no language does.
  defaultSession.setSpellCheckerLanguages([]);
  defaultSession.protocol.handle('hts', ({ url }) => {
    const path = files.get(url);
    if (!path) return new Response(null, { status: 404 });
    return new Response(readFileSync(path), { headers: { 'content-type': TYPES[extname(path)], 'content-security-policy': POLICY } });
  });
  defaultSession.webRequest.onBeforeRequest(({ url }, answer) => answer({ cancel: !url.startsWith(PAGE) && !url.startsWith(`blob:${PAGE}`) }));
  defaultSession.setPermissionRequestHandler((_page, what, answer) => answer(ALLOWED.has(what)));
  defaultSession.setPermissionCheckHandler((_page, what) => ALLOWED.has(what));
  // An exported shift: the player says where it goes. There is no list of downloads here to find it in afterwards.
  defaultSession.on('will-download', (_event, item) => item.setSaveDialogOptions({ defaultPath: join(app.getPath('downloads'), item.getFilename()) }));

  // no menu: its keys (reload, close, zoom) are in the way of a game's. On a Mac the application's own has to be there.
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }]) : null);
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    useContentSize: true,
    backgroundColor: '#ead4b2',
    icon: join(DIST, 'apple-touch-icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => {
    if (event.url !== PAGE) event.preventDefault(); // (the game reloads itself after "Save and reload")
  });

  // A save takes a moment, and a page that is closed has none: what was done since the last one would be lost. So the
  // window goes from the screen first, which the game answers with a save as it does in a hidden tab, and closes after it.
  win.on('close', (event) => {
    if (closing?.over) return;
    event.preventDefault();
    if (closing) return;
    const mine = { over: false };
    closing = mine;
    win.hide();
    const saved = win.webContents.executeJavaScript(SAVING).catch(() => undefined);
    void Promise.race([saved, new Promise((r) => setTimeout(r, AT_MOST))]).then(() => {
      if (closing !== mine) return; // (opened again in the meantime)
      mine.over = true;
      win.close();
    });
  });
  const stay = () => {
    closing = null;
    win.show();
  };
  // the page holds on to a shift that cannot be saved
  win.webContents.on('will-prevent-unload', (event) => {
    win.show();
    const { message, buttons } = ASK[win.getTitle()] ?? ASK['Hold the Sprinkles'];
    if (dialog.showMessageBoxSync(win, { type: 'warning', message, buttons, defaultId: 0, cancelId: 0, noLink: true }) === 1) event.preventDefault();
    else stay();
  });
  // a page that hangs does not close, and nobody would see it
  win.on('unresponsive', () => {
    if (closing?.over) win.destroy();
  });
  // opened a second time, the game is the window that is there, also when it was just closed
  app.on('second-instance', () => {
    if (win.isDestroyed()) return;
    if (closing) stay();
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  void win.loadURL(PAGE);
}

if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', join(app.getPath('appData'), PROFILE));
protocol.registerSchemesAsPrivileged([{ scheme: 'hts', privileges: { standard: true, secure: true } }]);
app.on('window-all-closed', () => app.quit());
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('There is no build to show: run "npm run build" in hold-the-sprinkles/ first.');
  app.exit(1);
}
// one game at a time: two would write the same saves
if (app.requestSingleInstanceLock()) void app.whenReady().then(open);
else app.quit();
