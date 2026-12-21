// The comfort controls' pure parts (docs/SPEC.md, "Comfort and accessibility" and "Controls"; M6-23): the
// default bindings against the brief's table in the standard gamepad mapping, rebinding's rules (conflicts,
// swap, keep both, reset, what is never allowed, what the settings keep), Steady Hands' edge and slow pan,
// the aim smoothing filter, the speed limiter, the one place every shake of the view is scaled, and the
// field of view's shape on wide and narrow windows. The browser half is tests/e2e/comfort.spec.ts.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GLIDE_MAX, PAN_MAX, PAN_SHARE, SMOOTH_TAU, STEADY_EDGE, glideStep, limitMove, smoothPay, steadyLimits, steadyStep } from '../../src/app/look.ts';
import { ACTIONS, DEFAULT_BINDINGS, REQUIRED_ACTIONS, capLabel, type Action } from '../../src/platform/input.ts';
import { FIXED, SLOTS, clearSlot, conflictsOf, fixedSlot, overridesOf, place, resetAction, sanitizeBindings, slotsOf, tableOf, validCode, type Table } from '../../src/platform/rebind.ts';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../../src/platform/settings.ts';
import { verticalFov } from '../../src/render/renderer.ts';
import { ViewShake, shakeAngle } from '../../src/render/shake.ts';

/** The standard gamepad mapping's buttons, by the names the brief uses. */
const PAD = {
  south: 'pad:b0',
  east: 'pad:b1',
  west: 'pad:b2',
  north: 'pad:b3',
  leftBumper: 'pad:b4',
  rightBumper: 'pad:b5',
  leftTrigger: 'pad:b6',
  rightTrigger: 'pad:b7',
  view: 'pad:b8',
  menu: 'pad:b9',
  leftStickClick: 'pad:b10',
  dpadUp: 'pad:b12',
  dpadDown: 'pad:b13',
} as const;

const DEG = Math.PI / 180;

describe('the default bindings', () => {
  it("are the brief's table, on the keyboard and mouse and on a standard gamepad (CMF-040 to CMF-042)", () => {
    // docs/SPEC.md, "Controls (defaults; all rebindable)", row by row
    const brief: [string, Action[], string[], string[]][] = [
      ['Move', ['moveF', 'moveL', 'moveB', 'moveR'], ['key:KeyW', 'key:KeyA', 'key:KeyS', 'key:KeyD'], ['pad:a1-', 'pad:a0-', 'pad:a1+', 'pad:a0+']],
      // look: the mouse on the keyboard side (no key), the right stick on the pad
      ['Look', ['lookL', 'lookR', 'lookU', 'lookD'], [], ['pad:a2-', 'pad:a2+', 'pad:a3-', 'pad:a3+']],
      ['Use tool', ['use'], ['mouse:0'], [PAD.rightTrigger]],
      ['Steady Hands', ['steady'], ['mouse:2'], [PAD.leftTrigger]],
      ['Interact, pour, pick up', ['interact'], ['key:KeyE'], [PAD.south]],
      ['Hop', ['hop'], ['key:Space'], [PAD.east]],
      ['Sprint', ['sprint'], ['key:ShiftLeft'], [PAD.leftStickClick]],
      ['Choose tool', ['tool1', 'tool2', 'tool3', 'tool4', 'tool5', 'tool6'], ['key:Digit1', 'key:Digit2', 'key:Digit3', 'key:Digit4', 'key:Digit5', 'key:Digit6'], []],
      ['Choose tool (cycle)', ['toolNext', 'toolPrev'], ['wheel:down', 'wheel:up'], [PAD.rightBumper, PAD.leftBumper]],
      ['Dowsing fork', ['fork'], ['key:KeyF'], [PAD.dpadUp]],
      ['Lane lock', ['laneLock'], ['key:KeyC'], [PAD.west]],
      ['Auto-walk', ['autoWalk'], ['key:KeyZ'], [PAD.dpadDown]],
      ['Catalog', ['catalog'], ['key:Tab'], [PAD.north]],
      ['Map', ['map'], ['key:KeyM'], [PAD.view]],
      ['Pause', ['pause'], ['key:Escape'], [PAD.menu]],
    ];
    for (const [row, actions, kbm, pad] of brief) {
      actions.forEach((a, i) => {
        const list = DEFAULT_BINDINGS[a];
        if (kbm.length) expect(slotsOf(list, 'kbm')[0], `${row}: ${a} on the keyboard`).toBe(kbm[i]);
        else expect(slotsOf(list, 'kbm'), `${row}: ${a} is the mouse's`).toEqual([null, null]);
        if (pad.length) expect(list, `${row}: ${a} on the pad`).toContain(pad[i]);
      });
    }
    // the bumpers choose the tool: next on the right, previous on the left
    expect(DEFAULT_BINDINGS.toolNext).toContain(PAD.rightBumper);
    expect(DEFAULT_BINDINGS.toolPrev).toContain(PAD.leftBumper);
  });

  it('fit the controls page: every code is valid, no action has more than its slots, and none is held twice on the pad', () => {
    for (const a of ACTIONS) {
      for (const c of DEFAULT_BINDINGS[a]) expect(validCode(c), `${a} ${c}`).toBe(true);
      expect(DEFAULT_BINDINGS[a].filter((c) => !c.startsWith('pad:')).length, a).toBeLessThanOrEqual(SLOTS);
      expect(DEFAULT_BINDINGS[a].filter((c) => c.startsWith('pad:')).length, a).toBeLessThanOrEqual(SLOTS);
    }
    const table = tableOf({});
    for (const a of ACTIONS) for (const c of table[a]) expect(conflictsOf(table, a, c), `${a} ${c}`).toEqual([]);
    for (const a of REQUIRED_ACTIONS) expect(table[a].length, a).toBeGreaterThan(0);
    // nothing stored means the defaults
    expect(overridesOf(table)).toEqual({});
  });
});

describe('rebinding', () => {
  const ok = (r: ReturnType<typeof place>): Table => {
    if (!r.ok) throw new Error('refused: ' + JSON.stringify(r.refusal));
    return r.table;
  };

  it('puts a free key in the slot chosen, and stores only what differs from the defaults', () => {
    const t = ok(place(tableOf({}), 'interact', 0, 'key:KeyQ', 'both'));
    expect(t.interact).toEqual(['key:KeyQ', 'pad:b0']);
    expect(overridesOf(t)).toEqual({ interact: ['key:KeyQ', 'pad:b0'] });
    // the second slot, and a pad button in the pad's first
    const t2 = ok(place(t, 'interact', 1, 'key:KeyR', 'both'));
    expect(t2.interact).toEqual(['key:KeyQ', 'key:KeyR', 'pad:b0']);
    const t3 = ok(place(t2, 'interact', 0, 'pad:b3', 'both'));
    // b3 was the catalog's: with 'both' it keeps it too
    expect(t3.interact).toEqual(['key:KeyQ', 'key:KeyR', 'pad:b3']);
    expect(t3.catalog).toEqual(['key:Tab', 'pad:b3']);
    // a mouse button and a wheel turn are keyboard-and-mouse slots
    const t4 = ok(place(t3, 'hop', 1, 'mouse:3', 'both'));
    expect(slotsOf(t4.hop, 'kbm')).toEqual(['key:Space', 'mouse:3']);
  });

  it('names every other action that holds a press, and the player chooses: keep both, or swap', () => {
    const t = tableOf({});
    // E is Interact's: given to Hop it conflicts with Interact alone
    expect(conflictsOf(t, 'hop', 'key:KeyE')).toEqual(['interact']);
    // keep both: E does both
    const both = ok(place(t, 'hop', 0, 'key:KeyE', 'both'));
    expect(both.hop).toEqual(['key:KeyE', 'pad:b1']);
    expect(both.interact).toEqual(['key:KeyE', 'pad:b0']);
    // swap: Interact takes Hop's old key (Space) where E was
    const swap = ok(place(t, 'hop', 0, 'key:KeyE', 'swap'));
    expect(swap.hop).toEqual(['key:KeyE', 'pad:b1']);
    expect(swap.interact).toEqual(['key:Space', 'pad:b0']);
    // swap into an empty slot: the other action simply loses it
    const fromEmpty = ok(place(t, 'hop', 1, 'key:KeyG', 'swap'));
    expect(fromEmpty.hop).toEqual(['key:Space', 'key:KeyG', 'pad:b1']);
    expect(fromEmpty.gust).toEqual([]);
    // several holders at once are all named
    const twice = ok(place(t, 'map', 1, 'key:KeyE', 'both'));
    expect(conflictsOf(twice, 'hop', 'key:KeyE')).toEqual(['interact', 'map']);
  });

  it('never leaves a required action with nothing bound, and never moves Escape off Take a break', () => {
    // Use has the left button and RT; swap the left button onto Steady after emptying Use's pad slot: refused
    const noPad = ok(clearSlot(tableOf({}), 'use', 'pad', 0));
    expect(noPad.use).toEqual(['mouse:0']);
    const r = place(noPad, 'steady', 1, 'mouse:0', 'swap');
    // Steady's second slot is empty, so Use would be left with nothing
    expect(r).toEqual({ ok: false, refusal: { why: 'required', action: 'use' } });
    // emptying a required action's last slot is refused too
    expect(clearSlot(noPad, 'use', 'kbm', 0)).toEqual({ ok: false, refusal: { why: 'required', action: 'use' } });
    // a required action's other slots may be emptied
    expect(clearSlot(tableOf({}), 'moveF', 'kbm', 1).ok).toBe(true);
    // Escape: fixed in Pause's first keyboard slot, and no slot ever takes it
    expect(FIXED.pause).toBe('key:Escape');
    expect(fixedSlot(tableOf({}), 'pause', 'kbm', 0)).toBe(true);
    expect(fixedSlot(tableOf({}), 'pause', 'pad', 0)).toBe(false);
    expect(place(tableOf({}), 'pause', 0, 'key:KeyP', 'both')).toEqual({ ok: false, refusal: { why: 'fixed' } });
    expect(clearSlot(tableOf({}), 'pause', 'kbm', 0)).toEqual({ ok: false, refusal: { why: 'fixed' } });
    expect(place(tableOf({}), 'hop', 0, 'key:Escape', 'both')).toEqual({ ok: false, refusal: { why: 'escape' } });
    // a second key beside it is fine, and so is the pad's Menu button moved
    expect(ok(place(tableOf({}), 'pause', 1, 'key:KeyP', 'both')).pause).toEqual(['key:Escape', 'key:KeyP', 'pad:b9']);
    expect(ok(place(tableOf({}), 'pause', 0, 'pad:b8', 'swap')).map).toEqual(['key:KeyM', 'pad:b9']);
  });

  it("moves a key within one action's slots by swapping them", () => {
    const t = ok(place(tableOf({}), 'moveF', 0, 'key:ArrowUp', 'both'));
    expect(t.moveF).toEqual(['key:ArrowUp', 'key:KeyW', 'pad:a1-']);
  });

  it('resets one action, or all of them', () => {
    const t = ok(place(ok(place(tableOf({}), 'interact', 0, 'key:KeyQ', 'both')), 'hop', 0, 'key:KeyJ', 'both'));
    const stored = overridesOf(t);
    expect(Object.keys(stored).sort()).toEqual(['hop', 'interact']);
    const one = resetAction(stored, 'interact');
    expect(one).toEqual({ hop: ['key:KeyJ', 'pad:b1'] });
    expect(tableOf(one).interact).toEqual(DEFAULT_BINDINGS.interact);
    // all: nothing stored
    expect(tableOf({})).toEqual(tableOf(resetAction(one, 'hop')));
  });

  it('keeps only sound bindings from storage, whatever was there', () => {
    expect(sanitizeBindings(null)).toEqual({});
    expect(sanitizeBindings([1, 2])).toEqual({});
    expect(sanitizeBindings({ nope: ['key:KeyQ'], hop: 'key:KeyJ' })).toEqual({});
    // bad codes and repeats out; at most two a device; the defaults are not stored again
    expect(sanitizeBindings({ hop: ['key:KeyJ', 'bogus', 'key:KeyJ', 'key:KeyK', 'key:KeyL', 'pad:b1', 7] })).toEqual({ hop: ['key:KeyJ', 'key:KeyK', 'pad:b1'] });
    expect(sanitizeBindings({ hop: ['key:Space', 'pad:b1'] })).toEqual({});
    // Escape nowhere but in Pause's first slot, and always there
    expect(sanitizeBindings({ hop: ['key:Escape', 'pad:b1'] })).toEqual({ hop: ['pad:b1'] });
    expect(sanitizeBindings({ pause: ['key:KeyP', 'pad:b9'] })).toEqual({ pause: ['key:Escape', 'key:KeyP', 'pad:b9'] });
    // a required action left empty keeps its defaults
    expect(sanitizeBindings({ use: [], hop: [] })).toEqual({ hop: [] });
    // through the settings store too: settings stay apart from saves, and garbage there costs nothing
    const s = sanitizeSettings({ bindings: { interact: ['key:KeyQ', 'pad:b0'], use: ['not a code'] } });
    expect(s.bindings).toEqual({ interact: ['key:KeyQ', 'pad:b0'] });
    expect(DEFAULT_SETTINGS.bindings).toEqual({});
  });

  it('names keys in capitals as the layout writes them, the Turkish way on a Turkish layout', () => {
    expect(capLabel('q', false)).toBe('Q');
    expect(capLabel('i', true)).toBe('İ');
    expect(capLabel('ı', true)).toBe('I');
    expect(capLabel('i', false)).toBe('I');
    // a key that writes more than one letter keeps its own spelling
    expect(capLabel('ab', false)).toBe('ab');
  });
});

describe('Steady Hands', () => {
  // the view at the default 80 degrees across a 16:9 window
  const tanH = Math.tan(40 * DEG);
  const tanV = tanH * (9 / 16);

  it('moves the reticle to close to the edge of the view, wherever that is for this field of view and window', () => {
    const lim = steadyLimits(tanH, tanV);
    // on screen, the edge is STEADY_EDGE of the way from the middle to the side and to the top
    expect(Math.tan(lim.x) / tanH).toBeCloseTo(STEADY_EDGE, 12);
    expect(Math.tan(lim.y) / tanV).toBeCloseTo(STEADY_EDGE, 12);
    expect(lim.x / DEG).toBeGreaterThan(34);
    expect(lim.y / DEG).toBeGreaterThan(21);
    // a wider field of view or window lets it go further
    expect(steadyLimits(Math.tan(55 * DEG), tanV).x).toBeGreaterThan(lim.x);
    const ret = { x: 0, y: 0 };
    const pan = { yaw: 0, pitch: 0 };
    // within the edge, the view holds still and the reticle moves exactly as far as asked
    steadyStep(ret, 0.1, -0.05, tanH, tanV, 1 / 60, pan);
    expect(ret).toEqual({ x: 0.1, y: -0.05 });
    expect(pan).toEqual({ yaw: 0, pitch: 0 });
    // asked past the edge: the reticle stops there
    steadyStep(ret, 5, 5, tanH, tanV, 1 / 60, pan);
    expect(ret.x).toBeCloseTo(lim.x, 12);
    expect(ret.y).toBeCloseTo(lim.y, 12);
  });

  it('pans the view slowly when pushed on past the edge: a share of the push, never faster than PAN_MAX', () => {
    const lim = steadyLimits(tanH, tanV);
    const ret = { x: lim.x, y: 0 };
    const pan = { yaw: 0, pitch: 0 };
    // a small push: a share of it
    steadyStep(ret, 0.01, 0, tanH, tanV, 1 / 60, pan);
    expect(pan.yaw).toBeCloseTo(0.01 * PAN_SHARE, 12);
    expect(pan.pitch).toBe(0);
    // a hard push: held to PAN_MAX radians a second, at any frame rate
    for (const fps of [30, 60, 144]) {
      let turned = 0;
      for (let i = 0; i < fps; i++) {
        steadyStep(ret, 1, 0, tanH, tanV, 1 / fps, pan);
        turned += pan.yaw;
      }
      expect(turned).toBeCloseTo(PAN_MAX, 9);
    }
    // about 20 degrees a second at most: slow enough that the view never moves fast in the mode for fine work
    expect(PAN_MAX / DEG).toBeLessThan(21);
    // the other way and downward
    const low = { x: -lim.x, y: -lim.y };
    steadyStep(low, -0.01, -0.01, tanH, tanV, 1 / 60, pan);
    expect(pan.yaw).toBeCloseTo(-0.01 * PAN_SHARE, 12);
    expect(pan.pitch).toBeCloseTo(-0.01 * PAN_SHARE, 12);
    // pulled back from the edge, nothing pans
    steadyStep(low, 0.05, 0, tanH, tanV, 1 / 60, pan);
    expect(pan.yaw).toBe(0);
  });

  it('let go, glides home gently: never faster than GLIDE_MAX, settled within about two seconds, the view turned by exactly where the reticle was', () => {
    const lim = steadyLimits(tanH, tanV);
    for (const fps of [30, 60, 144]) {
      const ret = { x: lim.x, y: lim.y };
      const turn = { yaw: 0, pitch: 0 };
      let yaw = 0;
      let pitch = 0;
      let fastest = 0;
      let frames = 0;
      while ((ret.x !== 0 || ret.y !== 0) && frames < 10 * fps) {
        glideStep(ret, 1 / fps, turn);
        yaw += turn.yaw;
        pitch += turn.pitch;
        fastest = Math.max(fastest, Math.hypot(turn.yaw, turn.pitch) * fps);
        frames++;
      }
      // the whole way home, so the aim does not jump
      expect(yaw).toBeCloseTo(lim.x, 12);
      expect(pitch).toBeCloseTo(lim.y, 12);
      // never a swing: at most GLIDE_MAX radians a second, about 69 degrees a second
      expect(fastest).toBeLessThanOrEqual(GLIDE_MAX + 1e-9);
      expect(GLIDE_MAX / DEG).toBeLessThan(70);
      // and done in about two seconds from the corner of the range
      expect(frames / fps).toBeGreaterThan(1);
      expect(frames / fps).toBeLessThan(2.5);
    }
    // a reticle already near the middle comes home without waiting for the cap
    const near = { x: 0.01, y: 0 };
    const turn = { yaw: 0, pitch: 0 };
    glideStep(near, 1 / 60, turn);
    expect(turn.yaw).toBeGreaterThan(0);
    expect(near.x).toBeLessThan(0.01);
  });
});

describe('aim smoothing', () => {
  it('is lossless and frame-rate independent: every movement arrives, the same at any frame rate', () => {
    const run = (fps: number, secs: number): { total: number; at: number[] } => {
      const owed = { x: 0, y: 0 };
      const out = { x: 0, y: 0 };
      let total = 0;
      const at: number[] = [];
      for (let i = 0; i < fps * secs; i++) {
        // one movement of 0.3 rad in the first frame, nothing after
        smoothPay(owed, i === 0 ? 0.3 : 0, 0, 1 / fps, out);
        total += out.x;
        if ((i + 1) % (fps / 30) === 0) at.push(total);
      }
      return { total, at };
    };
    const a = run(30, 1);
    const b = run(60, 1);
    const c = run(120, 1);
    for (const r of [a, b, c]) expect(r.total).toBeCloseTo(0.3, 12);
    // the same curve at each frame rate, sampled at 30 Hz
    for (let i = 0; i < a.at.length; i++) {
      expect(b.at[i]).toBeCloseTo(a.at[i], 10);
      expect(c.at[i]).toBeCloseTo(a.at[i], 10);
    }
    // short: after one SMOOTH_TAU about 63% has arrived, after five all but 1%
    const owed = { x: 0, y: 0 };
    const out = { x: 0, y: 0 };
    smoothPay(owed, 1, 0, SMOOTH_TAU, out);
    expect(out.x).toBeCloseTo(1 - Math.exp(-1), 12);
    smoothPay(owed, 0, 0, 4 * SMOOTH_TAU, out);
    expect(owed.x).toBeLessThan(0.01);
    expect(SMOOTH_TAU).toBeLessThanOrEqual(0.05);
  });

  it('is off unless the player turns it on', () => {
    expect(DEFAULT_SETTINGS.aimSmoothing).toBe(false);
  });
});

describe('the speed limiter', () => {
  const out = { mf: 0, ms: 0 };

  it('limits a walk the same straight and diagonal, as a share of what the upgrades allow', () => {
    limitMove(1, 0, 0.5, false, out);
    expect(out).toEqual({ mf: 0.5, ms: 0 });
    // a diagonal (W and D) is held to one full push first, as the rules hold it, then limited
    limitMove(1, 1, 0.5, false, out);
    expect(Math.hypot(out.mf, out.ms)).toBeCloseTo(0.5, 12);
    // at 100% nothing changes, the diagonal included (the rules normalise it themselves)
    limitMove(1, 1, 1, false, out);
    expect(out).toEqual({ mf: 1, ms: 1 });
    // a gentle stick push is limited by the same share
    limitMove(0.4, 0.3, 0.5, false, out);
    expect(out.mf).toBeCloseTo(0.2, 12);
    expect(out.ms).toBeCloseTo(0.15, 12);
  });

  it("limits the Glazier's speed and leaves its steering alone", () => {
    limitMove(1, -1, 0.4, true, out);
    expect(out).toEqual({ mf: 0.4, ms: -1 });
  });

  it('starts at 100% and goes down to 30%', () => {
    expect(DEFAULT_SETTINGS.speedLimit).toBe(100);
    expect(sanitizeSettings({ speedLimit: 5 }).speedLimit).toBe(30);
  });
});

describe('screen shake', () => {
  it('scales every shake of the view in one place, and at 0 nothing shakes', () => {
    const s = new ViewShake();
    const at = { up: 0, right: 0 };
    const peak = (percent: number): number => {
      s.setPercent(percent);
      s.kick(4, 0.5, 9);
      let m = 0;
      for (let i = 0; i < 60; i++) {
        s.update(1 / 60, at);
        m = Math.max(m, Math.hypot(at.up, at.right));
      }
      return m;
    };
    const full = peak(100);
    expect(full).toBeCloseTo(4, 9);
    expect(peak(50)).toBeCloseTo(full / 2, 9);
    expect(peak(0)).toBe(0);
    expect(s.active).toBe(0);
    // shakes made elsewhere (the cold open's jolt, the Glazier's rumble) go through the same factor
    s.setPercent(0);
    expect(s.scale(0.03)).toBe(0);
    expect(s.factor).toBe(0);
    s.setPercent(40);
    expect(s.scale(0.03)).toBeCloseTo(0.012, 12);
    // a kick dies away within its time
    s.setPercent(100);
    s.kick(2, 0.25, 9);
    s.update(0.3, at);
    s.update(0.01, at);
    expect(s.active).toBe(0);
    expect(at).toEqual({ up: 0, right: 0 });
  });

  it('shakes in the brief\'s tiers: the picture moves by the tier at the first frame and never past it, kicks at once included', () => {
    const s = new ViewShake();
    const at = { up: 0, right: 0 };
    for (const tier of [2, 4, 8] as const) {
      for (const percent of [100, 50, 0]) {
        s.setPercent(percent);
        s.tier(tier);
        let first = -1;
        let most = 0;
        for (let i = 0; i < 40; i++) {
          s.update(1 / 60, at);
          const r = Math.hypot(at.up, at.right);
          if (first < 0) first = r;
          most = Math.max(most, r);
        }
        expect(first, `${tier} px at ${percent}%`).toBeCloseTo((tier * percent) / 100, 9);
        expect(most).toBeLessThanOrEqual((tier * percent) / 100 + 1e-9);
        expect(s.active).toBe(0);
      }
    }
    // two at once: never more than the larger
    s.setPercent(100);
    s.tier(8);
    s.tier(4);
    let most = 0;
    for (let i = 0; i < 40; i++) {
      s.update(1 / 60, at);
      most = Math.max(most, Math.hypot(at.up, at.right));
    }
    expect(most).toBeLessThanOrEqual(8 + 1e-9);
    // with reduce flashing a tier is as large, but one jolt: out at once, then home without swinging past
    const jolt = (calm: boolean): { first: number; away: number; past: number } => {
      s.calm = calm;
      s.tier(8);
      let first = 0;
      let size = 0;
      let last = 0;
      let away = 0;
      let past = 0;
      for (let i = 0; i < 40; i++) {
        s.update(1 / 60, at);
        const r = Math.abs(at.up) > Math.abs(at.right) ? at.up : at.right;
        if (i === 0) {
          first = r;
          size = Math.hypot(at.up, at.right);
        } else {
          if (Math.abs(r) > Math.abs(last) + 1e-12) away++;
          if (r * first < -1e-12) past++;
        }
        last = r;
      }
      return { first: size, away, past };
    };
    const calm = jolt(true);
    expect(calm.first).toBeCloseTo(8, 9);
    expect(calm.away).toBe(0);
    expect(calm.past).toBe(0);
    const rattle = jolt(false);
    expect(rattle.first).toBeCloseTo(8, 9);
    expect(rattle.past).toBeGreaterThan(0);
    s.calm = false;
    // a tier is pixels of a view 800 lines tall: half the view's height is half the field of view
    expect(shakeAngle(400, 60)).toBeCloseTo((30 * Math.PI) / 180, 12);
    expect(shakeAngle(8, 60)).toBeCloseTo(Math.atan((16 / 800) * Math.tan(Math.PI / 6)), 12);
  });
});

describe('the field of view', () => {
  const across = (hfov: number, aspect: number): number => (2 * Math.atan(Math.tan((verticalFov(hfov, aspect) * DEG) / 2) * aspect)) / DEG;

  it('is the horizontal angle at 16:9; wider windows see more at the sides, not less above and below', () => {
    for (const h of [60, 80, 110]) expect(across(h, 16 / 9)).toBeCloseTo(h, 9);
    // 21:9: the same height of view as 16:9, wider across
    expect(verticalFov(80, 21 / 9)).toBeCloseTo(verticalFov(80, 16 / 9), 12);
    expect(across(80, 21 / 9)).toBeGreaterThan(95);
    // narrower than 4:3 keeps the 4:3 view across
    expect(across(80, 1)).toBeCloseTo(across(80, 4 / 3), 9);
    expect(across(80, 0.6)).toBeCloseTo(across(80, 4 / 3), 9);
    expect(DEFAULT_SETTINGS.fov).toBe(80);
    expect(sanitizeSettings({ fov: 200 }).fov).toBe(110);
    expect(sanitizeSettings({ fov: 10 }).fov).toBe(60);
  });
});

describe('text entry', () => {
  it('is nowhere: no text field, no text area, nothing editable; rebinding listens for a press (CMF-009)', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') || p.endsWith('.html') ? [p] : [];
      });
    const inputs: string[] = [];
    for (const f of [...files('src'), 'index.html']) {
      const text = readFileSync(f, 'utf8');
      expect(/<textarea[\s/>]|createElement\(['"]textarea|contenteditable|<input[\s/>]/i.test(text), f).toBe(false);
      // every input element made, and the type it is given just after
      for (const m of text.matchAll(/(?:el\(|createElement\()'input'/g)) inputs.push(/\.type = '([a-z]+)'/.exec(text.slice(m.index, m.index + 300))?.[1] ?? 'text');
    }
    // the settings' sliders and the hidden file picker of the import, nothing else
    expect(inputs.sort()).toEqual(['file', 'range']);
  });
});
