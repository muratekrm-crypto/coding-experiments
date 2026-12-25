// What a player does by hand, and the browser test that does it by hand (docs/SPEC.md, "Known failures", "A feature
// that passes when called directly but fails with a real click or key press"; VER-066, job M7-13). Many browser tests
// reach a moment through the test hooks (window.__hts: a command, a setting, a tool). That is only sound while some test
// does the same thing the way a player does. So: every command the rules take, and every action of the bindings (on the
// keyboard or the mouse, and on the pad where it has a button), names the test that does it with a real key, click, wheel
// or pad button; so does every button of the interface. The test must be there, not skipped, and its text must hold that
// key or button. A command, an action or a button added later fails here until it has one. The settings have theirs in
// settingstests.test.ts; every row changed by hand is byhand.spec.ts's first test.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTIONS, DEFAULT_BINDINGS, type Action } from '../../src/platform/input.ts';

/** A browser test: its spec file under tests/e2e, a piece of its title, and what in its text is the hand's own. */
type Proof = readonly [spec: string, title: string, hand: string];

const HAND = 'byhand.spec.ts';
const MAP = ['map.spec.ts', 'the map: real keys and clicks set a waypoint, move an inlet'] as const;
const PUT = [HAND, 'everything that is put down, by hand'] as const;
const PAD_WORK = [HAND, "the pad's buttons at work"] as const;
const PAD_SCREENS = ['gamepad.spec.ts', 'every screen at the Pass on the pad'] as const;
const WALK = [HAND, 'walking with the keys'] as const;
const WHEEL = [HAND, 'the wheel goes round the tools owned'] as const;

/** Every command of the rules (src/sim/step.ts, Command). */
const COMMANDS: Record<string, readonly Proof[]> = {
  tool: [[...WHEEL, 'mouse.wheel']],
  buy: [
    ['toy.lock.spec.ts', 'the first minutes through real input', '.click('],
    ['locker.spec.ts', 'held to buy again: a mouse button or Enter', 'keyboard.down('],
    ['gamepad.spec.ts', 'the Supply Locker on the pad', 'PAD.A'],
  ],
  place: [
    [...PUT, 'click(page)'],
    ['gamepad.spec.ts', 'placement on the pad', 'PAD.A'],
  ],
  pickup: [
    [...PUT, "press(page, 'KeyE')"],
    ['gamepad.spec.ts', 'placement on the pad', 'PAD.A'],
  ],
  move: [
    [...MAP, 'mouse.click('],
    ['gamepad.spec.ts', 'the map on the pad', 'PAD.X'],
  ],
  assign: [[...MAP, 'mouse.click(']],
  tube: [[...MAP, 'mouse.click(']],
  zip: [[HAND, 'the zipline, and the ride home', "press(page, 'KeyE')"]],
  perk: [['perks.spec.ts', 'milestones and house rules', '.click(']],
  takeFind: [['finds.spec.ts', 'a find: its glint within range, then picked up', "'KeyE'"]],
  swapTicket: [['tickets.spec.ts', 'order tickets: the tutorial on the rail', '.click(']],
  away: [
    ['away.spec.ts', 'a page hidden for ten minutes', 'hide(page)'],
    ['away.spec.ts', 'a shift continued twenty minutes after its last save', '.title-btn.continue'],
  ],
  home: [[HAND, 'the zipline, and the ride home', "press(page, 'KeyE')"]],
  bell: [['ending.spec.ts', 'the ending: the bell rung', "'KeyE'"]],
};

/** Every action of the bindings: with its key or mouse button, and with its pad button or stick. */
const BY_HAND: Record<Action, { keys?: Proof; pad?: Proof }> = {
  moveF: { keys: [...WALK, 'KeyW'], pad: [...PAD_WORK, "padStick(page, 'L'"] },
  moveB: { keys: [...WALK, 'KeyS'], pad: [...PAD_WORK, "padStick(page, 'L'"] },
  moveL: { keys: [...WALK, 'KeyA'], pad: [...PAD_WORK, "padStick(page, 'L'"] },
  moveR: { keys: [...WALK, 'KeyD'], pad: [...PAD_WORK, "padStick(page, 'L'"] },
  lookL: { pad: ['comfort.spec.ts', 'look settings: mouse sensitivity and invert, stick sensitivity', 'stick(2'] },
  lookR: { pad: ['comfort.spec.ts', 'look settings: mouse sensitivity and invert, stick sensitivity', 'stick(2'] },
  lookU: { pad: ['comfort.spec.ts', 'look settings: mouse sensitivity and invert, stick sensitivity', 'stick(3'] },
  lookD: { pad: ['comfort.spec.ts', 'look settings: mouse sensitivity and invert, stick sensitivity', 'stick(3'] },
  use: { keys: [...WHEEL, 'mouse.down()'], pad: [...PAD_WORK, "padTrigger(page, 'RT'"] },
  steady: { keys: ['comfort.spec.ts', 'Steady Hands: the view holds still', "button: 'right'"], pad: [...PAD_WORK, "padTrigger(page, 'LT'"] },
  interact: { keys: [...PUT, 'KeyE'], pad: ['gamepad.spec.ts', 'placement on the pad', 'PAD.A'] },
  hop: { keys: [...WHEEL, 'Space'], pad: [...PAD_WORK, 'PAD.B'] },
  sprint: { keys: ['comfort.spec.ts', 'hold or toggle: sprinting', 'ShiftLeft'], pad: [...PAD_WORK, 'PAD.LS'] },
  tool1: { keys: [...WHEEL, 'Digit1'] },
  tool2: { keys: [...WHEEL, 'Digit2'] },
  tool3: { keys: [...WHEEL, 'Digit3'] },
  tool4: { keys: [...WHEEL, 'Digit4'] },
  tool5: { keys: [...WHEEL, 'Digit5'] },
  tool6: { keys: [...WHEEL, 'Digit6'] },
  toolNext: { keys: [...WHEEL, 'mouse.wheel'], pad: [...PAD_WORK, 'PAD.RB'] },
  toolPrev: { keys: [...WHEEL, 'mouse.wheel'], pad: [...PAD_WORK, 'PAD.LB'] },
  fork: { keys: ['finds.spec.ts', 'the dowsing fork: held on F', 'KeyF'], pad: [...PAD_WORK, 'PAD.UP'] },
  gust: { keys: ['fan.spec.ts', 'the Fan Remote: bought, it says how; G calls a gust', 'KeyG'] },
  laneLock: { keys: ['comfort.spec.ts', 'lane lock: the walk keeps its heading', 'KeyC'], pad: [...PAD_WORK, 'PAD.X'] },
  autoWalk: { keys: ['comfort.spec.ts', 'auto-walk: one press walks on', 'KeyZ'], pad: [...PAD_WORK, 'PAD.DOWN'] },
  catalog: { keys: ['toy.lock.spec.ts', 'the first minutes through real input', 'Tab'], pad: [...PAD_SCREENS, 'PAD.Y'] },
  map: { keys: [...MAP, 'KeyM'], pad: ['gamepad.spec.ts', 'the map on the pad', 'PAD.VIEW'] },
  tickets: { keys: ['tickets.spec.ts', 'order tickets: the tutorial on the rail', 'KeyT'], pad: [...PAD_SCREENS, 'PAD.RS'] },
  handbook: { keys: ['handbook.spec.ts', 'its key opens the Employee Handbook', 'KeyH'] },
  photo: { keys: ['photo.spec.ts', 'its key opens photo mode at work', 'KeyP'] },
  pause: { keys: ['pause.spec.ts', 'Escape takes a break and the world stands still', 'Escape'], pad: ['gamepad.spec.ts', 'the break card and what opens over it, on the pad', 'PAD.MENU'] },
  fullscreen: { keys: ['comfort.spec.ts', 'full screen: its key and its settings row both work', 'KeyV'] },
  perf: { keys: ['comfort.spec.ts', 'the performance overlay: its key turns the setting on and off', 'Backquote'] },
};

const MENUS = [HAND, "the menus' buttons that have a quicker way too"] as const;
const OUT = ['waysout.spec.ts', 'every screen opened at work is left'] as const;
const TITLE_OUT = ['waysout.spec.ts', 'on the title: the settings, the credits'] as const;
const CARD_OUT = ['waysout.spec.ts', 'the break card and every screen over it'] as const;
const REBIND = ['comfort.spec.ts', 'rebinding: bind a key'] as const;
const ROWS = [HAND, 'every row of the settings, changed with the mouse'] as const;
const CLOSED: Proof = [...OUT, '.menu-close'];

/** Every click the interface listens for, by its file and the line that listens (without its options). */
const CLICKS: Record<string, readonly [listens: string, proof: Proof][]> = {
  'away.ts': [['this.closeBtn', CLOSED]],
  'bindings.ts': [
    ['b.', [...REBIND, "name: 'Swap' }).click()"]],
    ['b.', [...REBIND, "slot(page, 'interact', 'kbm', 0).click()"]],
    ['r.', [...REBIND, ".bind-reset').click()"]],
    ['this.resetAll', [...REBIND, ".bind-reset-all').click()"]],
  ],
  'catalog.ts': [
    ['tab.', [...MENUS, '.menu-tab[data-branch="legs"]']],
    ['close.', CLOSED],
    ['place.', [...MENUS, '.cat-place']],
  ],
  'credits.ts': [['this.closeBtn', [...TITLE_OUT, '.menu-close']]],
  'dialog.ts': [['btn.', [...TITLE_OUT, '.dialog-btn[data-answer="cancel"]']]],
  'ending.ts': [
    ['this.closeBtn', CLOSED],
    ['this.secondsBtn', ['wholegame.spec.ts', 'the whole game: a full shift played', ".ending-seconds').click("]],
  ],
  'handbook.ts': [
    ['close.', CLOSED],
    ['b.', [...MENUS, 'tabs.nth(1).click()']],
  ],
  'hud.ts': [['b.', [...CARD_OUT, '.overlay-action[data-pause=']]],
  'lostfound.ts': [['close.', CLOSED]],
  'map.ts': [
    ['this.cancelBtn', [...MENUS, `[data-key="map.cancel"]').click()`]],
    ['this.clearBtn', [...MENUS, `[data-key="map.clearWaypoint"]').click()`]],
    ['close.', CLOSED],
    ['this.canvas', [...MAP, 'mouse.click(']],
    ['btn.', [...MENUS, "'.map-left-row').nth(1).click()"]],
    ['btn.', [...MENUS, "'.map-bot-btn').first().click()"]],
  ],
  'photomode.ts': [['b.', ['photo.spec.ts', 'the four buttons of its bar', `'.pm-btn[data-pm="take"]'`]]],
  'perks.ts': [
    ['close.', CLOSED],
    ['b.', ['perks.spec.ts', 'milestones and house rules', "'.perk-btn').click()"]],
  ],
  'plaques.ts': [['close.', CLOSED]],
  'settings.ts': [
    ['tab.', [...CARD_OUT, '.settings .menu-tab[data-tab="controls"]']],
    ['this.closeBtn', [...CARD_OUT, '.menu-close']],
    ['btn.', ['comfort.spec.ts', 'full screen: its key and its settings row both work', 'row.click()']],
    ['btn.', ['quality.spec.ts', 'a software renderer is Low by its name', "'#set-measure'"]],
    ['btn.', [...ROWS, 'at.click()']],
    ['b.', [...ROWS, '.click()']],
  ],
  'tickets.ts': [
    ['close.', CLOSED],
    ['swap.', ['tickets.spec.ts', 'order tickets: the tutorial on the rail', 'swap.click()']],
  ],
  'timeclock.ts': [
    ['this.reprint', ['wholegame.spec.ts', 'the whole game: a full shift played', `[data-key="clock.reprint"]').click(`]],
    ['log.', ['saves.spec.ts', 'the run log comes out of the Time Clock', '[data-key="clock.exportLog"]']],
    ['close.', CLOSED],
  ],
  'title.ts': [
    ['b.', [...TITLE_OUT, '`.title-btn.${name}`']],
    ['this.btnReload', ['webgl.spec.ts', 'the page fits, in English and the pseudo-locale', "'.title-btn.reload'"]],
    ['b.', ['saves.spec.ts', 'the first visit starts in Turkish', '.title-lang-btn[data-locale=']],
    ['b.', [...TITLE_OUT, '[data-key="1:clear"]']],
  ],
  'trial.ts': [
    ['this.exportBtn', ['trial.spec.ts', 'a shift from the full game already past zone 3', "page.click('.trial-export')"]],
    ['this.backBtn', ['trial.spec.ts', 'a shift from the full game already past zone 3', "page.click('.trial-back')"]],
  ],
};

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

/** The tests of a spec file: title, whether it is skipped, and its text (up to the next test at the same depth or shallower). */
function testsOf(spec: string): { title: string; skipped: boolean; text: string }[] {
  const src = read(`../e2e/${spec}`);
  const heads = [...src.matchAll(/^( *)test(\.skip|\.fixme)?\(\s*(['"`])((?:\\.|(?!\3)[^\\])*)\3/gm)];
  return heads.map((m, i) => ({ title: m[4].replace(/\\(.)/g, '$1'), skipped: m[2] !== undefined, text: src.slice(m.index, heads[i + 1]?.index ?? src.length) }));
}

const cache = new Map<string, ReturnType<typeof testsOf>>();
function check(what: string, [spec, title, hand]: Proof): void {
  let tests = cache.get(spec);
  if (!tests) cache.set(spec, (tests = testsOf(spec)));
  const found = tests.filter((x) => !x.skipped && x.title.includes(title));
  expect(found.length, `${what}: one test in ${spec} with "${title}" in its title`).toBe(1);
  expect(found[0].text.includes(hand), `${what}: "${title}" in ${spec} holds ${hand}`).toBe(true);
}

describe('what a player does by hand is tested by hand (VER-066)', () => {
  it('every command the rules take has a test that gives it with a key, a click or the pad', () => {
    const src = read('../../src/sim/step.ts');
    const type = src.slice(src.indexOf('export type Command ='), src.indexOf(';\n\n', src.indexOf('export type Command =')));
    const kinds = [...type.matchAll(/\{ t: '(\w+)'/g)].map((m) => m[1]);
    expect(kinds.length).toBeGreaterThan(10);
    expect(Object.keys(COMMANDS).sort()).toEqual([...kinds].sort());
    for (const [t, proofs] of Object.entries(COMMANDS)) for (const p of proofs) check(t, p);
  });

  it('every action of the bindings has a test that presses its key or mouse button, and one that presses its pad button', () => {
    expect(Object.keys(BY_HAND).sort()).toEqual([...ACTIONS].sort());
    for (const a of ACTIONS) {
      const by = BY_HAND[a];
      const codes = DEFAULT_BINDINGS[a];
      expect(by.keys !== undefined, `${a} on the keyboard or the mouse`).toBe(codes.some((c) => !c.startsWith('pad:')));
      expect(by.pad !== undefined, `${a} on the pad`).toBe(codes.some((c) => c.startsWith('pad:')));
      if (by.keys) check(a, by.keys);
      if (by.pad) check(`${a} (pad)`, by.pad);
      // the key named is the action's own (bindings change: so must the test)
      const key = codes.find((c) => c.startsWith('key:'))?.slice(4);
      if (key !== undefined) expect(by.keys![2], a).toBe(key);
    }
  });

  it('every button the interface listens to has a test that clicks it', () => {
    const files = readdirSync(new URL('../../src/ui/', import.meta.url)).filter((f) => f.endsWith('.ts'));
    const found: Record<string, string[]> = {};
    for (const f of files) {
      const at = [...read(`../../src/ui/${f}`).matchAll(/([\w.]+?)\.addEventListener\('click'/g)].map((m) => m[1]);
      if (at.length > 0) found[f] = at;
    }
    expect(Object.keys(CLICKS).sort()).toEqual(Object.keys(found).sort());
    for (const [f, at] of Object.entries(found)) {
      // in the order the file has them: a button added or gone changes this list
      expect(CLICKS[f].map(([who]) => who.replace(/\.$/, '')), f).toEqual(at);
      for (const [who, proof] of CLICKS[f]) check(`${f}: ${who}`, proof);
    }
  });
});
