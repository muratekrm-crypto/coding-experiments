// Shared Playwright fixtures. Every browser test fails on any console error,
// warning or unhandled rejection (verification layer 9), apart from the short
// allowlist of messages the headless browser itself produces. In the headless
// shell the browser refuses pointer lock, so the game looks around by dragging
// (D120); the lock itself is tested in full Chromium (*.lock.spec.ts).

import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { paintWhenLookedAt } from './paint.ts';
import { handOver } from './played.ts';

/** Messages produced by headless Chromium itself, not by the game. Keep this short and specific. */
export const CONSOLE_ALLOWLIST: RegExp[] = [
  // SwiftShader announces itself when WebGL falls back to software rendering.
  /Automatic fallback to software WebGL has been deprecated/i,
  /GPU stall due to ReadPixels/i,
];

export interface ConsoleWatch {
  problems: string[];
}

export interface Options {
  /**
   * Leave the pointer to the headless shell's own pointer lock. Off by default:
   * while it holds the pointer the shell floods the page with input messages
   * (about 50,000 a second), and under CPU load the page cannot keep up and
   * grows by gigabytes until the system kills it (D120). Only a test that needs
   * the browser's own grant turns it on, and gives the pointer back at once.
   */
  shellLock: boolean;
  /**
   * 'always': the page paints every frame it draws. 'looked at': only for the test's screenshots (paint.ts, and why such a
   * picture is the same one). For a spec that reads the page and the game and looks at few pictures or none.
   * With HTS_PAINT=always in the environment every page paints everything, whatever its spec says.
   */
  paint: 'always' | 'looked at';
}

/**
 * Every request for the pointer is refused, as in a browser without pointer
 * lock: the promise is rejected and pointerlockerror fires. Runs in the page.
 */
export function refusePointerLock(): void {
  Element.prototype.requestPointerLock = function (): Promise<void> {
    queueMicrotask(() => document.dispatchEvent(new Event('pointerlockerror')));
    return Promise.reject(new DOMException('pointer lock is off in the headless shell', 'NotSupportedError'));
  } as typeof Element.prototype.requestPointerLock;
}

/** From now on every write to the saves' storage is refused, as a full disk refuses it (`true`), or none is. */
export function fullDisk(page: Page, full: boolean): Promise<void> {
  return page.evaluate((full) => {
    const w = window as unknown as { __put?: typeof IDBObjectStore.prototype.put };
    w.__put ??= IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = full
      ? () => {
          throw new DOMException('no room', 'QuotaExceededError');
        }
      : w.__put;
  }, full);
}

/** From now on the browser will not hand over the saves whose keys begin so, as when a value's file is lost (null: it hands over all). */
export function unreadable(page: Page, begin: string | null): Promise<void> {
  return page.evaluate((begin) => {
    const w = window as unknown as { __get?: typeof IDBObjectStore.prototype.get };
    w.__get ??= IDBObjectStore.prototype.get;
    const get = w.__get;
    IDBObjectStore.prototype.get =
      begin === null
        ? get
        : function (this: IDBObjectStore, key) {
            if (String(key).startsWith(begin)) throw new DOMException('the data is lost', 'NotReadableError');
            return get.call(this, key);
          };
  }, begin);
}

export const test = base.extend<{ watch: ConsoleWatch; lockOff: void; painter: void } & Options>({
  shellLock: [false, { option: true }],
  paint: ['always', { option: true }],
  painter: [
    async ({ page, paint }, use) => {
      if (paint === 'looked at' && process.env.HTS_PAINT !== 'always') await paintWhenLookedAt(page);
      await use();
    },
    { auto: true },
  ],
  lockOff: [
    async ({ context, shellLock }, use, testInfo) => {
      // every page of the test, a second tab included
      if (testInfo.project.name === 'shell' && !shellLock) await context.addInitScript(refusePointerLock);
      await handOver(context);
      await use();
    },
    { auto: true },
  ],
  watch: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (msg) => {
        const type = msg.type();
        if (type !== 'error' && type !== 'warning') return;
        const text = msg.text();
        if (CONSOLE_ALLOWLIST.some((re) => re.test(text))) return;
        problems.push(`[console.${type}] ${text}`);
      });
      page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
      await use({ problems });
      expect(problems, 'console errors, warnings or unhandled rejections during the test').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * The production build's preview server (playwright.config.ts, port 4318). HTS_PROD_URL moves it, for a run on
 * other ports beside a run of the whole suite.
 */
export const PROD_URL = process.env.HTS_PROD_URL ?? 'http://127.0.0.1:4318/';

/** Decode a PNG screenshot in the page and return the RGBA of one pixel. */
export async function pixelAt(page: Page, x: number, y: number): Promise<number[]> {
  const buf = await page.screenshot();
  return page.evaluate(
    async ([b64, px, py]) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      return Array.from(g.getImageData(px as number, py as number, 1, 1).data);
    },
    [buf.toString('base64'), x, y] as const,
  );
}

/**
 * The window at another size, and the page told of it. The page hears of its size in a frame of its own (the resize
 * event), a moment after `setViewportSize` is over; only then do the game's words and its camera take the new size,
 * and its canvas, which that empties. What is measured or drawn sooner is the old window's, and with the clock frozen
 * no other frame follows. For a page that is loaded; before the first `goto` a bare `setViewportSize` will do.
 */
export async function windowAt(page: Page, width: number, height: number): Promise<void> {
  const is = page.viewportSize();
  if (is?.width === width && is.height === height) return;
  await page.evaluate(() => {
    const w = window as Window & { __heard?: boolean };
    w.__heard = false;
    window.addEventListener('resize', () => (w.__heard = true), { once: true });
  });
  await page.setViewportSize({ width, height });
  await page.waitForFunction(() => (window as Window & { __heard?: boolean }).__heard === true);
}

/**
 * Turns the wheel over the middle of a list and waits until the list has come to rest somewhere else. The browser glides
 * there in its own time, which is long on a busy machine; a list that cannot move that way never answers.
 */
export async function turnWheel(page: Page, list: Locator, dy: number): Promise<void> {
  const b = (await list.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await list.evaluate((e) => {
    const from = e.scrollTop;
    (window as { __atRest?: Promise<void> }).__atRest = new Promise((done) => {
      const ended = (): void => {
        if (e.scrollTop === from) return; // the end of a scroll from before
        e.removeEventListener('scrollend', ended);
        done();
      };
      e.addEventListener('scrollend', ended);
    });
  });
  await page.mouse.wheel(0, dy);
  await page.evaluate(() => (window as { __atRest?: Promise<void> }).__atRest);
}

/**
 * Layout problems in the interface: text that overflows its box, text smaller than 12 px (at a text size under
 * 100%, 12 px times the text size), anything visible off-screen, or two controls that meet (job M6-15: the
 * definition is with the check below).
 *
 * Visible means it can be seen: nothing that is under display none, visibility hidden or opacity 0, its
 * own or an ancestor's. A card at the start or the end of its slide is still in the page, at opacity 0
 * and past the edge, and is not seen there.
 *
 * Where a thing is on screen is judged where it rests, not in the middle of a movement. Text that is off
 * the edge while a running animation moves it or an ancestor (a card sliding or fading in or out) is looked
 * at again, a tenth of a second at a time, by the animations' own clock: it counts once it has stopped
 * moving off the edge (the clock moved on and it did not), or if it is still off the edge after two
 * seconds; it does not count if it comes on screen or goes out of sight. A card that rests off the edge is
 * still found; one on its way in or out is not taken for one.
 */
export async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const out: string[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const root = document.getElementById('ui');
    if (!root) return ['no #ui root'];
    // The floor is 12 px at 100% text size (docs/SPEC.md, "Eyes"); a player who sets the text smaller has it
    // smaller in the same proportion, so the floor follows the text size below 100% (D349). The text size is
    // the root size over what the window alone gives it (ui/scale.ts).
    const fit = Math.max(1, Math.min(vw / 1280, vh / 800));
    const textScale = parseFloat(getComputedStyle(document.documentElement).fontSize) / (16 * fit);
    const floor = Math.round(1200 * Math.min(1, Math.round(textScale * 100) / 100)) / 100;
    const seen = (el: HTMLElement): boolean => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('.hidden, .sr-only');
    // What of it can be seen: its box cut by every ancestor that clips (a
    // scrolling list, a card). Rows scrolled out of a list are not off-screen.
    const seenBox = (el: HTMLElement): number[] => {
      const r = el.getBoundingClientRect();
      let l = r.left;
      let t = r.top;
      let rr = r.right;
      let b = r.bottom;
      for (let a = el.parentElement; a && a !== root; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === 'visible' && acs.overflowY === 'visible') continue;
        const ar = a.getBoundingClientRect();
        l = Math.max(l, ar.left);
        t = Math.max(t, ar.top);
        rr = Math.min(rr, ar.right);
        b = Math.min(b, ar.bottom);
      }
      return [l, t, rr, b];
    };
    const offScreen = ([l, t, rr, b]: number[]): boolean => rr > l && b > t && (l < -1 || t < -1 || rr > vw + 1 || b > vh + 1);
    const moving = (el: HTMLElement): boolean => {
      for (let a: HTMLElement | null = el; a && a !== root; a = a.parentElement) if (a.getAnimations().some((x) => x.playState === 'running')) return true;
      return false;
    };
    const clock = (): number => Number(document.timeline.currentTime ?? 0);
    const later: { el: HTMLElement; label: string; box: number[]; at: number }[] = [];
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (!seen(el)) continue;
      const cs = getComputedStyle(el);
      // Hidden from screen readers is not hidden from eyes: the rail, the compass, the fork's gauge and the
      // counter are aria-hidden (their words are given another way), and their text must still be on screen
      // and large enough. Only the overflow test passes them over: the counter's digit strips and the
      // compass strip run past their boxes by design, clipped.
      const decorative = el.closest('[aria-hidden="true"]') !== null;
      const hasText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
      if (!hasText) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const label = `${el.className || el.tagName} "${(el.textContent ?? '').trim().slice(0, 30)}"`;
      const box = seenBox(el);
      if (offScreen(box)) {
        if (moving(el)) later.push({ el, label, box, at: clock() });
        else out.push(`off-screen: ${label}`);
      }
      if (!decorative && cs.display !== 'inline' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) {
        out.push(`overflows its box (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}): ${label}`);
      }
      const size = parseFloat(cs.fontSize);
      if (size < floor - 0.01) out.push(`text smaller than ${floor} px (${size}): ${label}`);
    }
    // No two controls meet (docs/SPEC.md, layer 7: "no two interactive elements overlap"; job M6-15). A control is
    // what a player can press, type into or move to: a button, a link, a form field, an element with a control's
    // role or one in the tab order; it counts when it is seen (as above), can be used (not disabled, not inert), and
    // stands still (a card on its way in is judged where it rests, below). Two controls meet when the parts of them
    // that can be seen (their boxes cut by what clips them and by the window) share more than 1.5 px both ways. A
    // control and what is inside it (a tab's badge, a choice in a group) are one control, as are a label and the
    // field it names.
    const CONTROL = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="slider"], [role="menuitem"], [role="option"], [tabindex]:not([tabindex="-1"])';
    const controls: { el: HTMLElement; box: number[]; label: string }[] = [];
    for (const el of root.querySelectorAll<HTMLElement>(CONTROL)) {
      if (!seen(el) || (el as HTMLButtonElement).disabled || el.closest('[inert]') || moving(el)) continue;
      const [l, t, rr, b] = seenBox(el);
      const box = [Math.max(l, 0), Math.max(t, 0), Math.min(rr, vw), Math.min(b, vh)];
      if (box[2] - box[0] < 1 || box[3] - box[1] < 1) continue;
      controls.push({ el, box, label: `${el.className || el.tagName} "${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 24)}"` });
    }
    const named = (a: HTMLElement, b: HTMLElement): boolean => a instanceof HTMLLabelElement && (a.control === b || a.contains(b));
    for (let i = 0; i < controls.length; i++)
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i];
        const b = controls[j];
        if (a.el.contains(b.el) || b.el.contains(a.el) || named(a.el, b.el) || named(b.el, a.el)) continue;
        const w = Math.min(a.box[2], b.box[2]) - Math.max(a.box[0], b.box[0]);
        const h = Math.min(a.box[3], b.box[3]) - Math.max(a.box[1], b.box[1]);
        if (w > 1.5 && h > 1.5) out.push(`controls meet (${Math.round(w)}x${Math.round(h)} px): ${a.label} and ${b.label}`);
      }
    // off the edge in the middle of a movement: looked at again until it rests, is seen on screen or not at all
    const until = performance.now() + 2000;
    while (later.length > 0) {
      await new Promise((go) => setTimeout(go, 100));
      const last = performance.now() >= until;
      for (let i = later.length - 1; i >= 0; i--) {
        const w = later[i];
        const box = w.el.isConnected && seen(w.el) ? seenBox(w.el) : null;
        if (box === null || !offScreen(box)) {
          later.splice(i, 1);
          continue;
        }
        const now = clock();
        const still = box.every((x, k) => Math.abs(x - w.box[k]) < 0.5);
        if (last || (still && now - w.at >= 80)) {
          out.push(`off-screen: ${w.label}`);
          later.splice(i, 1);
        } else if (!still) {
          w.box = box;
          w.at = now;
        }
      }
    }
    return out;
  });
}
