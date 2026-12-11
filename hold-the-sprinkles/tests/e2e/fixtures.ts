// Shared Playwright fixtures. Every browser test fails on any console error,
// warning or unhandled rejection (verification layer 9), apart from the short
// allowlist of messages the headless browser itself produces. In the headless
// shell the browser refuses pointer lock, so the game looks around by dragging
// (D120); the lock itself is tested in full Chromium (*.lock.spec.ts).

import { test as base, expect, type Page } from '@playwright/test';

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
}

/**
 * Every request for the pointer is refused, as in a browser without pointer
 * lock: the promise is rejected and pointerlockerror fires. Runs in the page.
 */
function refusePointerLock(): void {
  Element.prototype.requestPointerLock = function (): Promise<void> {
    queueMicrotask(() => document.dispatchEvent(new Event('pointerlockerror')));
    return Promise.reject(new DOMException('pointer lock is off in the headless shell', 'NotSupportedError'));
  } as typeof Element.prototype.requestPointerLock;
}

export const test = base.extend<{ watch: ConsoleWatch; lockOff: void } & Options>({
  shellLock: [false, { option: true }],
  lockOff: [
    async ({ context, shellLock }, use, testInfo) => {
      // every page of the test, a second tab included
      if (testInfo.project.name === 'shell' && !shellLock) await context.addInitScript(refusePointerLock);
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

export const PROD_URL = 'http://127.0.0.1:4318/';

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

/** Layout problems in the interface: text that overflows its box, or anything visible off-screen. */
export async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const root = document.getElementById('ui');
    if (!root) return ['no #ui root'];
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      if (el.closest('.hidden, .sr-only')) continue;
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
      // What of it can be seen: its box cut by every ancestor that clips (a
      // scrolling list, a card). Rows scrolled out of a list are not off-screen.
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
      const seen = rr > l && b > t;
      if (seen && (l < -1 || t < -1 || rr > vw + 1 || b > vh + 1)) out.push(`off-screen: ${label}`);
      if (!decorative && cs.display !== 'inline' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) {
        out.push(`overflows its box (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}): ${label}`);
      }
      const size = parseFloat(cs.fontSize);
      if (size < 12) out.push(`text smaller than 12 px (${size}): ${label}`);
    }
    return out;
  });
}
