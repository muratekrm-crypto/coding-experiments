// The screenshot matrix (docs/SPEC.md, verification layer 7: "Screenshots at 1280 x 720, 1280 x 800, 1366 x 768,
// 1920 x 1080, 2560 x 1440 and 3440 x 1440, in English, Turkish and a pseudo-locale 40% longer, of every screen and
// of the fixture moments. Automated checks: no text overflows its box, no two interactive elements overlap, nothing
// sits off-screen, minimum text sizes hold"; job M6-15; VER-037, VER-038).
//
// Every cell of tests/e2e/matrixcells.ts is taken at the six sizes of the matrix in English, Turkish and the
// pseudo-locale, and again with the gamepad in use where the cell says so (its prompts, footers and focus ring are
// drawn for the device used last, D375). In each: the layout check (fixtures.ts layoutProblems: text past its box,
// text off-screen, text under 12 px, two controls that meet), the text sizes (body text 16 px, D347), the display's
// own check where it is up at its fullest (hudLook: pieces that meet, past the edge, over the middle), and with the
// pad the focus in view. Every cell must come out clean. Each picture is written to artifacts/matrix/<size>/<lang>-
// <device>/<cell>.jpg, and what each test took and found to artifacts/matrix/report/ (tools/matrix-sheets.ts makes
// the contact sheets of docs/screenshots/m6/matrix/ from them).
//
// The world is drawn once for each picture that needs it (a new size, language or staging): the screens are cards
// over it, and the frames between are run without drawing. The lettering drawn in the world (signs, checks, the
// stamp, the chalkboard, the flag, the banner) is judged in English and Turkish by tests/content/signfit.test.ts, not
// here (D335; the pseudo-locale judges the page).

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { PLATE_BAGEL } from '../../src/content/plates.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, fullDisk, layoutProblems, test, windowAt } from './fixtures.ts';
import { ALWAYS_UP, AT_THE_PASS, FULLEST, LATE, MATRIX, SCREENS, focusInView, fullHud, hudLook, hudWords, smallText, staged } from './layoutkit.ts';
import { CELLS, FIXTURE_CELLS, MATRIX_LANGS, type Cell, type MatrixLang } from './matrixcells.ts';
import { AXIS, PAD, plugInPad } from './pad.ts';
import { LAST_ONE, PLUCK } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): each cell is looked at once.
test.use({ paint: 'looked at' });

const OUT = 'artifacts/matrix';
type Device = 'kbm' | 'pad';

/** What one test took: every cell's problems (none, when clean) and where its picture is. */
interface Taken {
  test: string;
  cells: { cell: string; size: string; lang: MatrixLang; device: Device; file: string; problems: string[]; ms: number; split: number[] }[];
}

const cell = (name: string): Cell => {
  const c = CELLS.find((x) => x.name === name);
  if (!c) throw new Error(`no cell ${name} in matrixcells.ts`);
  return c;
};

/** Frames of the game's own loop with the clock frozen, none of them drawn. */
const frames = (page: Page, secs = 0.5, fps = 4): Promise<void> => page.evaluate(({ s, f }) => window.__hts!.advance(s, f, { noDraw: true }), { s: secs, f: fps });

/** The world drawn once, as it stands. */
const draw = (page: Page): Promise<void> => page.evaluate(() => window.__hts!.draw());

/** Transitions shown where they were going (a player sees them a moment later). */
const finish = (page: Page): Promise<void> =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
  });

async function setLang(page: Page, lang: MatrixLang): Promise<void> {
  await page.evaluate((l) => window.__hts!.locale(l), lang);
}

/** The pad becomes the device in use: a nudge of the right stick, out and back, read over two frames. */
async function padNow(page: Page): Promise<void> {
  for (const x of [0.6, 0]) {
    await page.evaluate(({ x, ax }) => (window as Window & { __padSet?: (s: object) => void }).__padSet!({ axes: { [ax]: x } }), { x, ax: AXIS.RX });
    await frames(page, 2 / 60, 60);
  }
  expect(await page.evaluate(() => (window.__hts!.state() as unknown as { device: string }).device)).toBe('pad');
}

/** The keyboard becomes the device in use: a key no action has. */
async function kbmNow(page: Page): Promise<void> {
  await page.keyboard.press('KeyO');
  expect(await page.evaluate(() => (window.__hts!.state() as unknown as { device: string }).device)).toBe('kbm');
}

/** Press a pad button, read over two frames (the clock frozen). */
async function padTap(page: Page, button: number): Promise<void> {
  for (const v of [1, 0]) {
    await page.evaluate(({ b, v }) => (window as Window & { __padSet?: (s: object) => void }).__padSet!({ buttons: { [b]: v } }), { b: button, v });
    await frames(page, 2 / 60, 60);
  }
}

/** Cells with fewer than four texts of their own. */
const FEW_WORDS: ReadonlySet<string> = new Set(['clockin', 'prompt', 'title-dialog', 'bagel-crew']);

class Matrix {
  readonly taken: Taken;
  readonly page: Page;
  constructor(page: Page, name: string) {
    this.page = page;
    this.taken = { test: name, cells: [] };
  }

  /** The cell as it stands now: checked, and pictured. */
  async take(name: string, lang: MatrixLang, device: Device): Promise<void> {
    const c = cell(name);
    if (device === 'pad' && !c.pad) throw new Error(`${name} is not taken with the pad`);
    const t0 = Date.now();
    const page = this.page;
    await finish(page);
    const v = page.viewportSize()!;
    const size = `${v.width}x${v.height}`;
    const small = await smallText(page, c.root, 100, lang === 'pseudo');
    const t1 = Date.now();
    const problems = [...(await layoutProblems(page)), ...small.problems];
    const t2 = Date.now();
    // hardly anything seen: the cell is not up (the click-to-resume prompt is one button, a dialog a line and two)
    const least = FEW_WORDS.has(name) ? 1 : 4;
    if (small.seen < least) problems.push(`only ${small.seen} texts seen in ${c.root}: the cell is not up`);
    if (c.group === 'hud') {
      const look = await hudLook(page);
      problems.push(...look.problems);
      const pieces = Object.keys(look.boxes).length;
      if (pieces < FULLEST) problems.push(`only ${pieces} pieces of the display seen: it is not at its fullest`);
      // (a count lets one that should be there go missing behind two that need not)
      const missing = ALWAYS_UP.filter((p) => !(p in look.boxes));
      if (missing.length > 0) problems.push(`not up: ${missing.join(', ')}`);
    }
    if (device === 'pad') problems.push(...(await focusInView(page)));
    const dir = `${OUT}/${size}/${lang}-${device}`;
    mkdirSync(dir, { recursive: true });
    const file = `${dir}/${name}.jpg`;
    // (a photograph in a menu is a picture the page reads in its own time)
    await page.evaluate(() => Promise.all([...document.images].filter((i) => i.offsetParent !== null).map((i) => i.decode())));
    const t3 = Date.now();
    await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
    this.taken.cells.push({ cell: name, size, lang, device, file, problems, ms: Date.now() - t0, split: [t1 - t0, t2 - t1, t3 - t2, Date.now() - t3] });
  }

  /** Every problem found, by cell; written out with the pictures' list. */
  done(expected: number): void {
    mkdirSync(`${OUT}/report`, { recursive: true });
    writeFileSync(`${OUT}/report/${this.taken.test.replace(/[^a-z0-9]+/gi, '-')}.json`, JSON.stringify(this.taken, null, 1));
    const found: Record<string, string[]> = {};
    for (const x of this.taken.cells) if (x.problems.length > 0) found[`${x.cell} ${x.size} ${x.lang} ${x.device}`] = x.problems;
    expect(found).toEqual({});
    expect(this.taken.cells.length, 'cells taken').toBe(expected);
  }
}

const devices = (c: Cell): Device[] => (c.pad ? ['kbm', 'pad'] : ['kbm']);
const inGroup = (g: Cell['group']): Cell[] => CELLS.filter((c) => c.group === g);
/** Cells a test of `group` takes at one size: each cell, in each language, with each of its devices. */
const perSize = (g: Cell['group']): number => inGroup(g).reduce((n, c) => n + devices(c).length * MATRIX_LANGS.length, 0);

// --- the title and what opens from it ---------------------------------------------------------------------------

/** The title with a shift in slot 1: thirty minutes into the reference shift, saved, and the shift left from the break card. */
async function titleWithShift(page: Page, trial = false): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=test${trial ? '&trial=1' : ''}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(async () => {
    const h = window.__hts!;
    // the clock frozen from the start: frames run only when asked, none of them drawn but the pictures' own
    h.freeze(true);
    h.fixture('30min');
    if (!(await h.save())) throw new Error('not saved');
    h.overlay('resume');
  });
  await page.evaluate(() => document.querySelector<HTMLElement>('.overlay-action[data-pause="leave"]')!.click());
  await page.waitForFunction(() => window.__hts!.mode() === 'title' && window.__hts!.cards()[0]?.state === 'ok');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await frames(page, 0.5);
}

/**
 * An inlet to put down, for the placement's cell: the one placed last is taken up again. Whether the two-hour shift
 * has a permit to spare hangs on how its player fared, and any change to the rules or the prices can turn it.
 */
async function sparePermit(page: Page): Promise<void> {
  await page.evaluate(() => {
    const h = window.__hts!;
    const index = h.inletsAt().map(([, , kind]) => kind).lastIndexOf(1);
    if (!h.command({ t: 'pickup', kind: 'inlet', index })) throw new Error('no placed inlet to take up');
  });
}

/** Frames enough for what was just done on the title (a dialog's promise, a screen's opening) to show. */
async function titleFrames(page: Page): Promise<void> {
  await page.waitForTimeout(50);
  await frames(page, 0.25);
}

const click = (page: Page, sel: string): Promise<void> =>
  page.evaluate((s) => {
    const e = document.querySelector<HTMLElement>(s);
    if (!e) throw new Error('no ' + s);
    // a click on the element alone: no pointer or key, so the device used last stays as it is
    e.click();
  }, sel);

async function titleCells(m: Matrix, lang: MatrixLang, device: Device): Promise<void> {
  const page = m.page;
  await setLang(page, lang);
  await titleFrames(page);
  await draw(page);
  await m.take('title', lang, device);
  // a dialog over it: Clear asks first; on the pad, Import says why it cannot open the file window
  if (device === 'kbm') await click(page, '[data-key="1:clear"]');
  else {
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-key="1:import"]')!.focus());
    await padTap(page, PAD.A);
  }
  await titleFrames(page);
  await page.waitForSelector('.title-screen .dialog:not(.hidden)');
  await titleFrames(page);
  await m.take('title-dialog', lang, device);
  await click(page, `.title-screen .dialog-btn[data-answer="${device === 'kbm' ? 'cancel' : 'close'}"]`);
  await titleFrames(page);
  await page.waitForSelector('.title-screen .dialog', { state: 'hidden' });
  // settings over the title, both tabs; the credits
  await page.evaluate(() => window.__hts!.screen('settings'));
  await titleFrames(page);
  await m.take('settings-1', lang, device);
  await click(page, '.screen.settings .menu-tab:nth-child(2)');
  await titleFrames(page);
  await m.take('settings-2', lang, device);
  await click(page, '.screen.settings .menu-tab:nth-child(1)');
  await page.evaluate(() => window.__hts!.screen(null));
  await page.evaluate(() => window.__hts!.screen('credits'));
  await titleFrames(page);
  await m.take('credits', lang, device);
  await page.evaluate(() => window.__hts!.screen(null));
  await titleFrames(page);
}

// --- in play, two hours in at the Pass ------------------------------------------------------------------------------

/**
 * The break card while the shift is not being saved (the disk full), and the question before it is left, with the
 * shift exported from it: its longest form. Then the disk has room again, the shift is saved and still open, and the
 * line that says so has had its time.
 */
async function unsavedCells(m: Matrix, lang: MatrixLang, device: Device): Promise<void> {
  const page = m.page;
  await fullDisk(page, true);
  await page.evaluate(async () => {
    const h = window.__hts!;
    h.stepTicks(60);
    if (await h.save()) throw new Error('the save worked');
    h.overlay('resume');
  });
  await frames(page, 0.25);
  await m.take('break-unsaved', lang, device);
  await click(page, '.overlay-action[data-pause="leave"]');
  const question = '#ui > .dialog';
  await page.waitForSelector(`${question}:not(.hidden)`);
  await Promise.all([page.waitForEvent('download'), click(page, `${question} .dialog-btn[data-answer="export"]`)]);
  await page.waitForSelector(`${question} .said`);
  await frames(page, 0.25);
  await m.take('leave-unsaved', lang, device);
  await click(page, `${question} .dialog-btn[data-answer="cancel"]`);
  await page.waitForSelector(question, { state: 'hidden' });
  await fullDisk(page, false);
  await page.evaluate(async () => {
    if (!(await window.__hts!.save())) throw new Error('the save failed');
    window.__hts!.overlay('none');
  });
  await frames(page, 6.5, 2);
}

async function playCells(m: Matrix, lang: MatrixLang, device: Device): Promise<void> {
  const page = m.page;
  await setLang(page, lang);
  await frames(page, 0.25);
  await draw(page);
  for (const [name, mode] of [
    ['clockin', 'start'],
    ['prompt', 'prompt'],
    ['break', 'resume'],
  ] as const) {
    await page.evaluate((o) => window.__hts!.overlay(o), mode);
    await frames(page, 0.25);
    await m.take(name, lang, device);
  }
  // settings over the break card, then back to it, and back to work
  await page.evaluate(() => window.__hts!.screen('settings'));
  await frames(page, 0.25);
  await m.take('break-settings', lang, device);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen(null);
    h.overlay('none');
  });
  await unsavedCells(m, lang, device);
  for (const [name] of SCREENS) {
    await page.evaluate((n) => {
      const h = window.__hts!;
      h.screen(null);
      h.screen(n as Parameters<typeof h.screen>[0]);
      if (h.openScreen() !== n) throw new Error(`${n} did not open: ${h.openScreen()}`);
    }, name);
    await frames(page, 0.5);
    await m.take(name, lang, device);
  }
  // placing a free inlet seven metres out from the Pass, looking down the slope: the ghost on the glaze (drawn) and
  // the prompt; then put away (a screen opened ends it) and back to the Pass as the player stood
  // closed by its own button, a screen asks for the pointer back (with the mouse); the headless shell refuses it a
  // moment later and the click-to-resume prompt goes up (its own cell): that is waited for, then back at work here
  await page.evaluate(() => window.__hts!.screen(null));
  if (device === 'kbm') await page.waitForFunction(() => (window.__hts!.state() as unknown as { overlay: string }).overlay === 'prompt');
  await page.evaluate(
    ({ R, r }) => {
      const h = window.__hts!;
      h.overlay('none');
      const s = h.state() as unknown as { player: { u: number; v: number }; camera: { yaw: number; pitch: number } };
      (window as Window & { __back?: number[] }).__back = [s.player.u, s.player.v, s.camera.yaw, s.camera.pitch];
      h.teleport(s.player.u + 7 / R, s.player.v + 1.5 / r);
      h.look(0, -0.55);
      h.startPlacing('inlet');
    },
    { R: R_MAJOR, r: R_TUBE },
  );
  await frames(page, 0.3, 6);
  if (!(await page.evaluate(() => window.__hts!.placed().ghost))) throw new Error('no placement ghost');
  await draw(page);
  await m.take('placing', lang, device);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen('catalog');
    h.screen(null);
    const [u, v, yaw, pitch] = (window as Window & { __back?: number[] }).__back!;
    h.teleport(u, v);
    h.look(yaw, pitch);
  });
}

/**
 * The away receipt last: twenty hours of the crew's work change the shift, so it is opened once and taken in each
 * language and with each device as it stands open (the receipt says itself again in a new language, D353).
 */
async function awayCells(m: Matrix): Promise<void> {
  const page = m.page;
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen(null);
    h.overlay('none');
    h.command({ t: 'away', ticks: 20 * 3600 });
  });
  await frames(page, 0.5);
  expect(await page.evaluate(() => window.__hts!.openScreen())).toBe('away');
  for (const device of ['pad', 'kbm'] as const) {
    if (device === 'kbm') await kbmNow(page);
    for (const lang of MATRIX_LANGS) {
      await setLang(page, lang);
      await frames(page, 0.25);
      // the world's lettering (the signs behind the receipt) follows the language: drawn again in it
      await draw(page);
      await m.take('away', lang, device);
    }
  }
}

// --- the trial shift's end (src/app/trial.ts) -------------------------------------------------------------------------

/** From a trial page's title into the shift half an hour in, and on until zone 4's certificate has had its ceremony and the card is up. */
async function trialOver(page: Page): Promise<void> {
  await click(page, '.title-btn.continue');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.overlay('none');
    h.teleport(0, 0.6 / 57);
    h.look(0, -1.2);
    h.grant(1e9);
    for (let l = 2; l <= 3; l++) if (!h.command({ t: 'buy', item: 'paper.cert' })) throw new Error('the certificate was refused');
    h.advance(12, 10, { noDraw: true });
  });
  await page.waitForFunction(() => window.__hts!.openScreen() === 'trial');
  await frames(page, 0.25);
}

/** The card in each language and with each device, at the window as it is. */
async function trialCells(m: Matrix, name: 'trial-over' | 'trial-over-unsaved'): Promise<void> {
  const page = m.page;
  for (const device of ['kbm', 'pad'] as const) {
    if (device === 'pad') await padNow(page);
    else await kbmNow(page);
    for (const lang of MATRIX_LANGS) {
      await setLang(page, lang);
      await frames(page, 0.25);
      // (the signs behind the card follow the language)
      await draw(page);
      await m.take(name, lang, device);
    }
  }
}

// --- the second order (src/content/plates.ts) ----------------------------------------------------------------------------

/** The title after a finished donut (slot 1) and a bagel, begun from the donut's card with No Crew and left (slot 2). */
async function titleWithBagel(page: Page): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const leave = async (slot: number): Promise<void> => {
    await page.evaluate(async () => {
      if (!(await window.__hts!.save())) throw new Error('not saved');
      window.__hts!.overlay('resume');
    });
    await click(page, '.overlay-action[data-pause="leave"]');
    await page.waitForFunction((n) => window.__hts!.mode() === 'title' && window.__hts!.cards()[n - 1]?.state === 'ok', slot);
  };
  await page.evaluate(
    (code) => {
      window.__hts!.freeze(true);
      new Function('h', code)(window.__hts!);
    },
    `${LAST_ONE} h.overlay('none'); ${PLUCK} if (!h.command({ t: 'bell' })) throw new Error('the bell was refused');`,
  );
  await leave(1);
  await click(page, '[data-key="1:seconds"]');
  for (const answer of ['bagel', 'noCrew']) {
    await page.waitForSelector(`.title-screen .dialog:not(.hidden) .dialog-btn[data-answer="${answer}"]`);
    await click(page, `.title-screen .dialog-btn[data-answer="${answer}"]`);
  }
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => window.__hts!.stepTicks(90 * 60 * 60));
  await leave(2);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await frames(page, 0.5);
}

async function bagelTitleCells(m: Matrix, lang: MatrixLang, device: Device): Promise<void> {
  const page = m.page;
  await setLang(page, lang);
  await titleFrames(page);
  await draw(page);
  await m.take('bagel-title', lang, device);
  // (with the pad the card's button is pressed with it, so that the question comes up as it does for its player)
  if (device === 'kbm') await click(page, '[data-key="1:seconds"]');
  else {
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-key="1:seconds"]')!.focus());
    await padTap(page, PAD.A);
  }
  await page.waitForSelector('.title-screen .dialog:not(.hidden) .dialog-btn[data-answer="bagel"]');
  await titleFrames(page);
  await m.take('bagel-order', lang, device);
  await click(page, '.title-screen .dialog-btn[data-answer="bagel"]');
  await page.waitForSelector('.title-screen .dialog:not(.hidden) .dialog-btn[data-answer="noCrew"]');
  await titleFrames(page);
  await m.take('bagel-crew', lang, device);
  await click(page, '.title-screen .dialog-btn[data-answer="cancel"]');
  await titleFrames(page);
  await page.waitForSelector('.title-screen .dialog', { state: 'hidden' });
}

/** Cells of the bagel in play as staged: each at every size in every language, `open` putting it up. */
async function bagelCells(m: Matrix, names: readonly [name: string, open: string][]): Promise<void> {
  const page = m.page;
  for (const [w, h] of MATRIX) {
    await windowAt(page, w, h);
    for (const lang of MATRIX_LANGS) {
      await setLang(page, lang);
      for (const [i, [name, open]] of names.entries()) {
        await page.evaluate((code) => new Function('h', code)(window.__hts!), `h.screen(null); h.overlay('none'); ${open}`);
        await frames(page, 0.5);
        // (the screens are cards over the world as it was drawn for the first of them)
        if (i === 0) await draw(page);
        await m.take(name, lang, 'kbm');
      }
    }
  }
}

// --- photo mode (src/ui/photomode.ts) ----------------------------------------------------------------------------------

/** Its bar on foot, then at the Glazier's wheel with the border on and a picture just taken, in each language. */
async function photoCells(m: Matrix, device: Device): Promise<void> {
  const page = m.page;
  for (const [name, tool] of [
    ['photo', 0],
    ['photo-glazier', 4],
  ] as const) {
    await page.evaluate((n) => {
      const h = window.__hts!;
      h.command({ t: 'tool', tool: n });
      h.advance(1, 10, { noDraw: true });
      h.screen('photo');
      if (h.openScreen() !== 'photo') throw new Error('photo mode did not open');
    }, tool);
    for (const lang of MATRIX_LANGS) {
      await setLang(page, lang);
      await frames(page, 0.25);
      if (name === 'photo-glazier') {
        if (!(await page.evaluate(() => window.__hts!.photo()!.border))) await click(page, '.pm-btn[data-pm="border"]');
        const saved = page.waitForEvent('download');
        await click(page, '.pm-btn[data-pm="take"]');
        await frames(page, 0.25);
        await saved;
        await page.waitForSelector('.pm-said.show');
      }
      await draw(page);
      await m.take(name, lang, device);
    }
    // (with the mouse it asks for the pointer back, which the headless shell refuses a moment later: the prompt goes up, as in playCells)
    await page.evaluate(() => window.__hts!.screen(null));
    if (device === 'kbm') await page.waitForFunction(() => (window.__hts!.state() as unknown as { overlay: string }).overlay === 'prompt');
    await page.evaluate(() => window.__hts!.overlay('none'));
  }
}

/**
 * Before the display is put up at its fullest again (at the next size): what fullHud put up the last time has had its
 * time (eight seconds of the game's frames, none drawn: the cards, the banner, the stat, the slip and the pop go as
 * they do in play), and the looks fullHud wrote on the pieces to hold them still are taken off again.
 */
async function afterFullHud(page: Page): Promise<void> {
  await frames(page, 8, 4);
  await page.evaluate(() => {
    for (const e of document.querySelectorAll<HTMLElement>('.plaque-card, .find-card, .hud-banner, .stat-flash, .hud-slip'))
      for (const p of ['opacity', 'transform', 'clip-path', 'box-shadow']) e.style.removeProperty(p);
    // fullHud puts the stat up by hand, without the display's own clock that takes it down: it goes here, or it would
    // not flash again
    document.querySelector('.stat-flash')!.classList.remove('show');
  });
}

// --- the tests ---------------------------------------------------------------------------------------------------

test.describe('the screenshot matrix: every screen and every fixture moment, at six sizes, in three languages (VER-037, VER-038)', () => {
  for (const [w, h] of MATRIX) {
    // the largest windows draw slowly in software, and two workers share the cores
    const limit = w * h > 2_500_000 ? 1_500_000 : 900_000;

    test(`the title and what opens from it at ${w} x ${h}`, async ({ page }) => {
      test.setTimeout(limit);
      await page.addInitScript(plugInPad);
      await page.setViewportSize({ width: w, height: h });
      await titleWithShift(page);
      const m = new Matrix(page, `title ${w}x${h}`);
      for (const device of ['kbm', 'pad'] as const) {
        if (device === 'pad') await padNow(page);
        for (const lang of MATRIX_LANGS) await titleCells(m, lang, device);
      }
      m.done(perSize('title'));
    });

    test(`in play at the Pass at ${w} x ${h}`, async ({ page }) => {
      test.setTimeout(limit);
      await page.addInitScript(plugInPad);
      // the menus' photographs first, in a small window (a frame of the world goes with each)
      await page.setViewportSize({ width: 480, height: 300 });
      await staged(page, AT_THE_PASS, { photos: true });
      await windowAt(page, w, h);
      await sparePermit(page);
      const m = new Matrix(page, `play ${w}x${h}`);
      for (const device of ['kbm', 'pad'] as const) {
        if (device === 'pad') {
          // woken on the break card, where the stick turns nothing
          await page.evaluate(() => window.__hts!.overlay('resume'));
          await padNow(page);
          await page.evaluate(() => window.__hts!.overlay('none'));
        }
        for (const lang of MATRIX_LANGS) await playCells(m, lang, device);
      }
      await awayCells(m);
      m.done(perSize('play'));
    });

  }

  // the display at its fullest: staged once in each language (four hours in), then put up at its fullest again at
  // each size, as layoutkit's fullHud does it (the cards measured and the column made room in three frames)
  for (const lang of MATRIX_LANGS) {
    test(`the heads-up display at its fullest at every size, in ${lang}`, async ({ page }) => {
      test.setTimeout(1_500_000);
      await staged(page, LATE, { lang });
      const words = hudWords(lang);
      const m = new Matrix(page, `hud ${lang}`);
      for (const [w, h] of MATRIX) {
        await windowAt(page, w, h);
        await afterFullHud(page);
        // the world at this size first: a frame of the game after it would put away what play does not hold up (the
        // fork's gauge, with no fork in the hand)
        await draw(page);
        await fullHud(page, words, false);
        await m.take('hud', lang, 'kbm');
        await fullHud(page, words, true);
        await m.take('hud-banner', lang, 'kbm');
      }
      m.done(inGroup('hud').length * MATRIX.length);
    });
  }

  for (const f of FIXTURE_CELLS) {
    test(`the fixture moment '${f}' at every size`, async ({ page }) => {
      test.setTimeout(1_500_000);
      // (short of Last Call the shift looks as it did at four hours: on into it, with its banner and its beacons)
      const on = `for (let i = 0; i < 300 && h.state().lastCall < 0; i++) h.advance(0.1, 10, { drawEvery: 1000 });
        if (h.state().lastCall < 0) throw new Error('Last Call did not begin in 30 seconds of play');
        h.advance(1, 10);`;
      await staged(page, `h.fixture(${JSON.stringify(f)}); h.overlay('none'); ${f === 'lastCall' ? on : ''}`);
      const m = new Matrix(page, `fixture ${f}`);
      for (const [w, h] of MATRIX) {
        await windowAt(page, w, h);
        for (const lang of MATRIX_LANGS) {
          await setLang(page, lang);
          await frames(page, 0.25);
          await draw(page);
          await m.take(`fx-${f}`, lang, 'kbm');
        }
      }
      m.done(MATRIX.length * MATRIX_LANGS.length);
    });
  }

  test("the ending's receipt and its credits at every size", async ({ page }) => {
    test.setTimeout(1_500_000);
    await staged(page, `${LAST_ONE} h.overlay('none'); ${PLUCK}
      if (!h.command({ t: 'bell' })) throw new Error('the bell was refused');`);
    await frames(page, ENDING_SHOW.receipt + 0.5, 10);
    expect(await page.evaluate(() => window.__hts!.openScreen())).toBe('ending');
    const m = new Matrix(page, 'ending');
    for (const [w, h] of MATRIX) {
      await windowAt(page, w, h);
      for (const lang of MATRIX_LANGS) {
        await setLang(page, lang);
        await page.evaluate(() => {
          document.querySelector<HTMLElement>('.ending-paper')!.scrollTop = 0;
        });
        await frames(page, 0.25);
        await draw(page);
        await m.take('ending', lang, 'kbm');
        // rolled to its foot: the credits (a scroll that is not the roll's stops the roll)
        await page.evaluate(() => {
          const p = document.querySelector<HTMLElement>('.ending-paper')!;
          p.scrollTop = p.scrollHeight;
        });
        await frames(page, 0.25);
        await m.take('ending-credits', lang, 'kbm');
      }
    }
    m.done(perSize('ending') * MATRIX.length);
  });

  for (const [w, h] of MATRIX) {
    test(`the second order on the title at ${w} x ${h}`, async ({ page }) => {
      test.setTimeout(w * h > 2_500_000 ? 1_500_000 : 900_000);
      await page.addInitScript(plugInPad);
      await page.setViewportSize({ width: w, height: h });
      await titleWithBagel(page);
      const m = new Matrix(page, `bagel title ${w}x${h}`);
      for (const device of ['kbm', 'pad'] as const) {
        if (device === 'pad') await padNow(page);
        for (const lang of MATRIX_LANGS) await bagelTitleCells(m, lang, device);
      }
      m.done(perSize('bagel-title'));
    });
  }

  test('the second order in play and its receipt at every size', async ({ page }) => {
    test.setTimeout(1_800_000);
    const serve = `h.plate(${PLATE_BAGEL}); h.overlay('none');`;
    // the menus' photographs first, in a small window, as in play
    await page.setViewportSize({ width: 480, height: 300 });
    await staged(page, `h.fixture('5min'); ${serve}`, { photos: true });
    const m = new Matrix(page, 'bagel');
    await bagelCells(m, [['bagel-early', '']]);
    // three hours in, the rail filled up with colour orders still in the deck: they name the bagel's own kinds
    await page.evaluate(
      (code) => new Function('h', code)(window.__hts!),
      `h.fixture('3h'); ${serve}
        for (const id of ['toasted80k', 'aqua70k', 'gold200k', 'pistachio50k']) {
          const n = h.state().rail.length;
          if (n >= 3) break;
          try {
            h.dealTicket(id, n);
          } catch {
            // (played already, or on the rail)
          }
        }
        if (h.state().rail.length < 3) throw new Error('the rail is not full');`,
    );
    await bagelCells(m, [
      ['bagel-late', ''],
      ['bagel-map', `h.screen('map');`],
      ['bagel-catalog', `h.screen('catalog');`],
      ['bagel-handbook', `h.screen('handbook'); if (!h.handbookTurn('job')) throw new Error('no page of the job');`],
    ]);
    await page.evaluate((code) => new Function('h', code)(window.__hts!), `h.screen(null); ${LAST_ONE} ${serve} ${PLUCK} if (!h.command({ t: 'bell' })) throw new Error('the bell was refused');`);
    await frames(page, ENDING_SHOW.receipt + 0.5, 10);
    expect(await page.evaluate(() => window.__hts!.openScreen())).toBe('ending');
    await bagelCells(m, [['bagel-ending', `h.screen('ending'); document.querySelector('.ending-paper').scrollTop = 0;`]]);
    m.done(perSize('bagel') * MATRIX.length);
  });

  for (const [w, h] of MATRIX) {
    test(`photo mode at ${w} x ${h}`, async ({ page }) => {
      test.setTimeout(w * h > 2_500_000 ? 1_500_000 : 900_000);
      await page.addInitScript(plugInPad);
      await page.setViewportSize({ width: 480, height: 300 });
      await staged(page, `h.fixture('3h'); h.overlay('none');`);
      await windowAt(page, w, h);
      const m = new Matrix(page, `photo ${w}x${h}`);
      for (const device of ['kbm', 'pad'] as const) {
        if (device === 'pad') await padNow(page);
        await photoCells(m, device);
      }
      m.done(perSize('photo'));
    });
  }

  for (const [w, h] of MATRIX) {
    test(`the trial shift's title and its card at ${w} x ${h}`, async ({ page }) => {
      test.setTimeout(w * h > 2_500_000 ? 1_500_000 : 900_000);
      await page.addInitScript(plugInPad);
      await page.setViewportSize({ width: w, height: h });
      await titleWithShift(page, true);
      const m = new Matrix(page, `trial ${w}x${h}`);
      for (const device of ['kbm', 'pad'] as const) {
        if (device === 'pad') await padNow(page);
        for (const lang of MATRIX_LANGS) {
          await setLang(page, lang);
          await titleFrames(page);
          await draw(page);
          await m.take('trial-title', lang, device);
        }
      }
      await trialOver(page);
      await trialCells(m, 'trial-over');
      // the same with the disk full, and the shift exported from the card
      await titleWithShift(page, true);
      await fullDisk(page, true);
      await trialOver(page);
      await Promise.all([page.waitForEvent('download'), click(page, '.trial-export')]);
      await page.waitForSelector('.trial-said:not(.hidden)');
      await trialCells(m, 'trial-over-unsaved');
      m.done(perSize('trial'));
    });
  }
});
