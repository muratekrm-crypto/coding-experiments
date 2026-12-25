/** Twenty people who walk and talk, in a real browser: what the page shows, not what the rules of layout.ts promise. */
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';
import { describeOnce, SIM } from '../lib/once.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}
const [WIDTH, HEIGHT] = [960, 540];
const KEYS = ['dear', 'cheap', 'not_found', 'surprise', 'found', 'waiting', 'delighted', 'thanks'];
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Drawing a crowd takes a minute or two: only when something has changed that has a say in it.
describeOnce('remarks in the browser', [...SIM, 'src/ui/remarks', 'src/ui/world', 'src/audio/voice', 'src/data/text', 'src/render/people', 'src/game/camera', 'tests/remarks/browser.test.mjs'], () => describe.skipIf(!hasBrowser())('with twenty people', () => {
  let game;
  let page;
  beforeAll(async () => {
    // Waits for its turn to draw, which can take minutes on a busy machine.
    game = await openGame({ query: { test: 1, preset: 'slice' }, width: WIDTH, height: HEIGHT });
    page = game.page;
  }, 900_000);
  afterAll(async () => {
    await game?.close();
  });

  it('three slips at most, none over another or the aim, all whole, each beside its speaker while everybody walks', async () => {
    const pictures = await page.evaluate(async (keys) => {
      const sc = window.__sc;
      sc.player.place(2.6, -0.9, Math.PI, -0.03);
      const kinds = ['commuter', 'pensioner', 'parent', 'schoolchild'];
      const ids = Array.from({ length: 20 }, (_, i) => sc.do({ type: 'body.place', body: { look: `${kinds[i % 4]}-0.${i + 10}`, x: 0.8 + (i % 5) * 1.05, z: -1.9 - Math.floor(i / 5) * 1.25, heading: i, height: i % 4 === 3 ? 1.25 : 1.6 + i / 100, eye: i % 4 === 3 ? 1.13 : 1.48 + i / 100 } }).id);
      const box = ({ x, y, width: w, height: h }) => ({ x, y, w, h });
      const list = [];
      for (let i = 0; i < 24; i++) {
        ids.forEach((id, k) => (i + k) % 6 === 0 && sc.do({ type: 'body.walk', id, goal: { to: 'point', x: 0.8 + ((k * 7 + i) % 11) * 0.45, z: -1.8 - ((k * 5 + i) % 9) * 0.5 } }));
        sc.remark(ids[(i * 7) % 20], keys[i % keys.length], { product: 'bramble_end_plum_jam', group: 'jam', price: 140 });
        // We turn our head, too.
        sc.player.place(2.6, -0.9, Math.PI + 0.5 * Math.sin(i / 4), -0.03);
        await sc.advance(0.2, { fps: 10 });
        list.push({
          said: sc.remarks(),
          papers: [...document.querySelectorAll('.said:not([hidden]):not([data-leaves])')].map((each) => ({ text: each.textContent, ...box(each.getBoundingClientRect()) })),
          plates: [...document.querySelectorAll('.hud-part, .prompt > *')].map((each) => box(each.getBoundingClientRect())).filter(({ w }) => w > 0),
        });
      }
      return list;
    }, KEYS);

    let shown = 0;
    let beside = 0;
    for (const { said, papers, plates } of pictures) {
      const hung = said.filter(({ at }) => at !== null);
      shown += hung.length;
      expect(papers.length).toBeLessThanOrEqual(3);
      expect(papers.map(({ text }) => text).toSorted()).toEqual(hung.map(({ text }) => text).toSorted());
      papers.forEach((paper, i) => {
        expect(paper.x >= 0 && paper.y >= 0 && paper.x + paper.w <= WIDTH && paper.y + paper.h <= HEIGHT, `${paper.text} is whole`).toBe(true);
        expect(overlaps(paper, { x: WIDTH / 2 - 8, y: HEIGHT / 2 - 8, w: 16, h: 16 }), `${paper.text} on the aim`).toBe(false);
        for (const plate of plates) expect(overlaps(paper, plate), `${paper.text} on a plate`).toBe(false);
        for (const other of papers.slice(i + 1)) expect(overlaps(paper, other), `${paper.text} on ${other.text}`).toBe(false);
      });
      for (const { at, mouth } of hung) {
        if (!mouth) continue;
        // From the mouth to the nearest point of the paper.
        const far = Math.hypot(Math.max(at.x - mouth.x, 0, mouth.x - at.x - at.w), Math.max(at.y - mouth.y, 0, mouth.y - at.y - at.h));
        if (far < 0.2 * WIDTH) beside++;
      }
    }
    expect(shown).toBeGreaterThan(40);
    expect(beside / pictures.flatMap(({ said }) => said.filter(({ at, mouth }) => at && mouth)).length).toBeGreaterThan(0.9);
    expect(game.problems).toEqual([]);
  }, 180_000);

  it('goes when it was read, and a new game begins without any', async () => {
    const counted = await page.evaluate(async () => {
      const sc = window.__sc;
      const slips = () => document.querySelectorAll('.said').length;
      sc.newGame({ preset: 'slice' });
      sc.player.place(2.6, -0.9, Math.PI, 0);
      const list = [slips()];
      const { id } = sc.do({ type: 'body.place', body: { look: 'commuter-0.3', x: 2.6, z: -2.8 } });
      sc.remark(id, 'waiting');
      await sc.advance(0.2, { fps: 10 });
      list.push(slips());
      await sc.advance(5, { fps: 4 });
      list.push(slips());
      sc.remark(id, 'waiting');
      await sc.advance(0.2, { fps: 10 });
      list.push(slips());
      sc.newGame({ preset: 'slice' });
      list.push(slips());
      return list;
    });
    expect(counted).toEqual([0, 1, 0, 1, 0]);
  }, 180_000);
}));
