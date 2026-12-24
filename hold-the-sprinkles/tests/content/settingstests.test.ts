// Every setting and the test that shows it working (docs/SPEC.md, "Verification", layer 11: "For each comfort
// option, a test that shows it changes what it claims to change"; job M6-14). INVENTORY holds every key the
// settings store keeps and every row the settings screen shows, each with what it claims to change and the
// browser tests that show it changing that (a spec file under tests/e2e and a piece of the test's title). This
// test fails when a setting or a row has no entry, when an entry names a test that is not there (or is skipped),
// and when the settings screen's @check test no longer lists a row: a setting added later cannot go untested.
// A key with no row of its own on the settings screen may instead say why it needs no test of its own.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../src/platform/settings.ts';
import { SETTING_SECTIONS } from '../../src/ui/settings.ts';

type Key = keyof Settings | 'fullscreen' | 'measure';
/** A browser test: its spec file under tests/e2e, and a piece of its title. */
type Proof = readonly [spec: string, title: string];
type Entry = { claim: string; tests: readonly Proof[] } | { claim: string; none: string };

const C = 'comfort.spec.ts';

/** The brief's words for each, and the tests that show it. */
export const INVENTORY: Record<Key, Entry> = {
  language: {
    claim: 'The language can be changed on the title screen and in settings; everything on screen follows at once.',
    tests: [
      ['language.spec.ts', 'the language row: a card, a tag, a banner, a hint and the rail already on screen follow a change of language at once'],
      ['language.spec.ts', 'the language changed under an open screen'],
      [C, 'the settings from the title, in English and Turkish'],
    ],
  },

  // --- hands ---
  useMode: { claim: 'Hold or toggle for the tool action on foot.', tests: [[C, 'hold or toggle: using the tool on foot']] },
  throttleMode: { claim: "Hold or toggle for the ride-on's throttle, apart from the on-foot tools.", tests: [[C, "hold or toggle: the Glazier's throttle, apart from walking"]] },
  sprintMode: { claim: 'Hold or toggle for sprinting.', tests: [[C, 'hold or toggle: sprinting, apart from the other actions']] },
  steadyMode: { claim: 'Steady Hands while held (or toggled).', tests: [[C, 'Steady Hands: the view holds still']] },
  autoPour: { claim: 'Pour on arrival at an inlet, or only while Interact is held.', tests: [[C, 'pouring on arrival'], ['tickets.spec.ts', 'order tickets: the tutorial on the rail']] },
  mouseSens: { claim: 'Mouse sensitivity.', tests: [[C, 'look settings: mouse sensitivity and invert']] },
  invertYMouse: { claim: 'Invert Y for the mouse.', tests: [[C, 'look settings: mouse sensitivity and invert']] },
  stickSensX: { claim: 'Stick sensitivity, horizontal.', tests: [[C, 'look settings: mouse sensitivity and invert, stick sensitivity across']] },
  stickSensY: { claim: 'Stick sensitivity, vertical.', tests: [[C, 'look settings: mouse sensitivity and invert, stick sensitivity across and up and down']] },
  invertYPad: { claim: 'Invert Y for the gamepad.', tests: [[C, 'stick invert, dead zone and curve']] },
  deadZone: { claim: 'Stick dead zone.', tests: [[C, 'stick invert, dead zone and curve']] },
  stickCurve: { claim: 'Stick response curve.', tests: [[C, 'stick invert, dead zone and curve']] },
  steadySens: { claim: 'A separate sensitivity for Steady Hands.', tests: [[C, 'Steady Hands: the view holds still, the reticle goes to near the edge']] },
  aimSmoothing: {
    claim: 'No aim smoothing or acceleration unless the player turns it on.',
    tests: [
      [C, 'no acceleration and no smoothing unless turned on'],
      ['comfort.lock.spec.ts', 'pointer lock: a refused request for unaccelerated movement'],
    ],
  },
  bindings: {
    claim: 'Full rebinding for keyboard, mouse and gamepad, with conflict warnings and reset to defaults (the Controls tab).',
    tests: [
      [C, 'rebinding: bind a key, a warning that names the other action'],
      [C, 'rebinding on the gamepad'],
      [C, 'keys are where they are on the keyboard'],
    ],
  },

  // --- stomach ---
  fov: { claim: 'Field of view 60 to 110 degrees (default 80), correct on ultrawide.', tests: [[C, 'the field of view: 60 to 110 degrees across']] },
  centreDot: { claim: 'A persistent centre dot option.', tests: [[C, 'the centre dot: in the middle of the view while it is on']] },
  speedLimit: { claim: 'A movement-speed limiter, so that speed upgrades can be turned back down.', tests: [[C, 'the speed limiter: lower is really slower']] },
  shake: { claim: 'Screen shake 0 to 100%.', tests: [[C, 'screen shake: every shake of the view at its setting, and at 0 nothing shakes']] },
  reducedMotion: {
    claim: 'Reduced motion removes slow-motion, hit-pause, tilt-shift, confetti and camera moves in menus; tube travel is always a fade.',
    tests: [
      ['finds.spec.ts', 'a find: its glint within range, then picked up: the sting, the card, a slower moment'],
      ['perks.spec.ts', 'milestones and house rules: the banner, fanfare and hit-pause'],
      ['look.spec.ts', 'the tilt-shift softens the top and bottom of the frame on High'],
      [C, 'reduced motion: the confetti is already down and the mirror ball still; the title, the one menu whose camera moves, stands still'],
      [C, 'with reduced motion always a fade'],
      ['ending.spec.ts', 'the ending with reduced motion'],
    ],
  },
  rideCamera: {
    claim: "The ride-on's camera behind it, or in the seat.",
    tests: [
      [C, "the Glazier's camera rows"],
      ['ride.spec.ts', 'the Glazier: its key climbs on; the camera sits behind it'],
    ],
  },
  rideRecentre: {
    claim: 'Ride-on camera recentring is off by default.',
    tests: [
      [C, "the Glazier's camera rows: behind it by default and not turned with it"],
      ['ride.spec.ts', 'turns with it only when asked'],
    ],
  },
  tubeFade: { claim: 'Travelling by tube is a two-second ride with the option of a plain fade.', tests: [[C, 'the tube fade: off, the ride down the tube; on, a plain fade in its place']] },
  brightness: { claim: 'Brightness control.', tests: [['look.spec.ts', 'brightness lifts the picture, on High and on Low']] },
  bloom: { claim: 'Bloom control.', tests: [['look.spec.ts', 'the bloom setting turns the bloom up and down']] },

  // --- eyes ---
  reduceFlashing: {
    claim: 'Reduce flashing: nothing the game does changes brightness quickly over a large area, including popping-candy chains and the fan; at most three flashes in any second.',
    tests: [
      ['candy.spec.ts', 'with reduced flashing, a chain holds to three flashes a second'],
      ['fan.spec.ts', 'with reduced flashing, a gust holds to three flashes a second'],
    ],
  },
  colourBlind: {
    claim: 'A colour-blind option gives every topping variant a safe palette and its own pattern.',
    tests: [
      ['colourblind.spec.ts', "colour-blind mode swaps in the safe palette and puts each variant's pattern on its pieces"],
      ['colourblind.spec.ts', 'both options start off, are turned on from the settings screen'],
    ],
  },
  textScale: {
    claim: 'Text scale 80 to 150%.',
    tests: [
      [C, 'the text size: the row moves the root size at once'],
      ['hudlayout.spec.ts', 'the text size and the window scale the interface together'],
      ['hudlayout.spec.ts', 'the heads-up display at each text size'],
      ['textsize.spec.ts', 'every screen at each text size'],
    ],
  },
  highContrastReticle: {
    claim: 'A high-contrast reticle option.',
    tests: [
      ['colourblind.spec.ts', 'the high-contrast reticle is a yellow ring outlined in black'],
      ['colourblind.spec.ts', 'both options start off, are turned on from the settings screen'],
    ],
  },

  // --- attention ---
  pauseOnBlur: {
    claim: 'The game does not pause when the window loses focus (a setting can turn pausing on).',
    tests: [
      ['pause.spec.ts', 'losing the focus stops nothing, unless Pause on focus loss is on'],
      [C, 'pausing in the background'],
    ],
  },
  shiftClock: { claim: 'An optional on-screen shift clock.', tests: [[C, 'the shift clock: off by default']] },
  paybackEstimates: { claim: 'The Supply Locker shows payback estimates, and can be told not to.', tests: [[C, 'payback estimates']] },

  // --- sound ---
  volMaster: { claim: 'The master level.', tests: [['audio.spec.ts', 'each of the five sliders, moved with the mouse, moves its own bus and no other']] },
  volMusic: { claim: "The music's level.", tests: [['audio.spec.ts', 'each of the five sliders, moved with the mouse, moves its own bus and no other']] },
  volSfx: { claim: "The effects' level.", tests: [['audio.spec.ts', 'each of the five sliders, moved with the mouse, moves its own bus and no other']] },
  volAmbience: { claim: "The ambience's level.", tests: [['audio.spec.ts', 'each of the five sliders, moved with the mouse, moves its own bus and no other']] },
  volUi: { claim: "The interface's level.", tests: [['audio.spec.ts', 'each of the five sliders, moved with the mouse, moves its own bus and no other']] },
  podcast: { claim: 'The podcast preset: music off, the effects lowered, only the cues that carry information.', tests: [['audio.spec.ts', 'the podcast preset, switched with the mouse']] },
  music: { claim: 'The music: Off or a mood, the same choice as at the jukebox.', tests: [['jukebox.spec.ts', 'the settings offer Off and the three moods on one line']] },

  // --- graphics ---
  preset: { claim: 'The graphics preset (Auto, Low, Medium, High).', tests: [[C, 'the graphics rows: the preset chosen is the one the picture is drawn with']] },
  measure: { claim: 'The two-second benchmark again, and what Automatic chose.', tests: [['quality.spec.ts', 'the settings have it measured again']] },
  renderScale: {
    claim: "Render scale: automatic (the resolution scaled down if frames run long), or a fixed share of the window's resolution.",
    tests: [
      [C, 'the render scale sets the drawing size'],
      ['quality.spec.ts', 'the resolution goes down when frames run long and comes back'],
    ],
  },
  fullscreen: { claim: 'A fullscreen toggle in settings and on a key.', tests: [[C, 'full screen: its key and its settings row both work']] },
  perfOverlay: {
    claim: 'The performance overlay: every figure the brief names, on its key and on this setting.',
    tests: [
      [C, 'the performance overlay: its key turns the setting on and off'],
      ['perf.spec.ts', 'the performance overlay: its setting turns it on from the break card'],
    ],
  },
};

/** Every test title in a spec file (the first argument of test() and test.describe(), as written), with skipped ones apart. */
function titles(spec: string): { live: string[]; skipped: string[] } {
  const src = readFileSync(new URL(`../e2e/${spec}`, import.meta.url), 'utf8');
  const live: string[] = [];
  const skipped: string[] = [];
  const re = /\btest(\.describe)?(\.(?:skip|fixme|only))?\(\s*(['"`])((?:\\.|(?!\3)[\s\S])*)\3/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const title = m[4].replace(/\\(.)/g, '$1');
    (m[2] ? skipped : live).push(title);
  }
  return { live, skipped };
}

/** The keys of the rows the settings screen shows. */
const ROWS: Key[] = SETTING_SECTIONS.flatMap((s) => s.rows.map((r) => r.key as Key));
const STORED = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];

describe('every setting has a test that shows it changing what it claims (layer 11; M6-14)', () => {
  it('has an entry for every stored setting and every row of the settings screen, and none for anything else', () => {
    const keys = new Set<Key>([...STORED, ...ROWS]);
    expect(Object.keys(INVENTORY).sort()).toEqual([...keys].sort());
  });

  it('names, for every row of the settings screen, at least one test; only a key with no row may say why it needs none', () => {
    for (const [key, entry] of Object.entries(INVENTORY) as [Key, Entry][]) {
      if ('none' in entry) {
        expect(ROWS, `${key} is a row on the settings screen: it needs a test`).not.toContain(key);
        expect(entry.none.length, `${key}: why no test`).toBeGreaterThan(20);
      } else expect(entry.tests.length, key).toBeGreaterThan(0);
      expect(entry.claim.length, `${key}: what it claims`).toBeGreaterThan(5);
    }
  });

  it('names only tests that are there and not skipped', () => {
    const cache = new Map<string, ReturnType<typeof titles>>();
    const seen = (spec: string): ReturnType<typeof titles> => {
      let t = cache.get(spec);
      if (!t) cache.set(spec, (t = titles(spec)));
      return t;
    };
    for (const [key, entry] of Object.entries(INVENTORY) as [Key, Entry][]) {
      if (!('tests' in entry)) continue;
      for (const [spec, title] of entry.tests) {
        const t = seen(spec);
        expect(t.live.length, `${key}: ${spec} has tests`).toBeGreaterThan(0);
        expect(
          t.live.some((x) => x.includes(title)),
          `${key}: no test in ${spec} has "${title}" in its title${t.skipped.some((x) => x.includes(title)) ? ' (it is skipped)' : ''}`,
        ).toBe(true);
      }
    }
  });

  it("finds every row in the settings screen's @check test, in its group", () => {
    const src = readFileSync(new URL('../e2e/comfort.spec.ts', import.meta.url), 'utf8');
    const at = src.indexOf('@check');
    expect(at).toBeGreaterThan(0);
    const body = src.slice(at, src.indexOf('\ntest(', at));
    const listed = new Map<string, string>();
    for (const m of body.matchAll(/\['(\w+)', \[([^\]]*)\]\]/g)) for (const k of m[2].matchAll(/'(\w+)'/g)) listed.set(k[1], m[1]);
    for (const sec of SETTING_SECTIONS)
      for (const row of sec.rows) {
        expect(listed.has(row.key), `${row.key} is not in the @check test's list`).toBe(true);
        expect(`set.sec.${listed.get(row.key)!.toLowerCase()}`, row.key).toBe(sec.title);
      }
  });

  it('the inventory reads its spec files the way they are written: a title with an apostrophe and one in double quotes', () => {
    expect(titles('colourblind.spec.ts').live.some((x) => x.includes("each variant's pattern"))).toBe(true);
    expect(titles('comfort.spec.ts').live.some((x) => x.startsWith("hold or toggle: the Glazier's throttle"))).toBe(true);
    // a made-up title is not found
    expect(titles('comfort.spec.ts').live.some((x) => x.includes('a test that is not there'))).toBe(false);
  });
});
