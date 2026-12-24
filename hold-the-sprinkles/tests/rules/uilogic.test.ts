// The small rules the interface and the renderer follow (they decide nothing in
// the game, but a player reads them): which catalog rows show and how, the ants'
// march, the scraper's lane guide, the interface memory kept in a save, and the
// hint line under the counter.

import { describe, expect, it } from 'vitest';
import { BRANCHES, CATALOG, CERT_ITEM, catalogIndex, groupsOf, levelCount, priceMc } from '../../src/content/catalog.ts';
import { readUi } from '../../src/app/save.ts';
import { LaneGuide, MIN_RUN, TURN } from '../../src/render/lanes.ts';
import { antMarch } from '../../src/render/placed.ts';
import { R_TUBE, ringAt } from '../../src/sim/geom.ts';
import { buy, requirementsMet } from '../../src/sim/index.ts';
import { NEAR_SHARE, branchOpen, rowState, visibleItems } from '../../src/ui/catalog.ts';
import { BACK_MIN, HintLine, enqueue, type HintKind } from '../../src/ui/hintqueue.ts';
import { standingOf } from '../../src/ui/values.ts';
import { newSim, withPlanned } from './helpers.ts';

const idx = (id: string): number => catalogIndex(id);

describe('the Supply Locker rows', () => {
  it('shows short, nearly affordable from 70% of the price, then affordable; locked and maxed as such', () => {
    expect(NEAR_SHARE).toBe(0.7);
    const sim = newSim();
    const i = idx('tweezers.speed');
    const price = priceMc(CATALOG[i], 1);
    expect(rowState(sim, i)).toBe('short');
    sim.s.money = Math.ceil(NEAR_SHARE * price) - 1;
    expect(rowState(sim, i)).toBe('short');
    sim.s.money = Math.ceil(NEAR_SHARE * price);
    expect(rowState(sim, i)).toBe('near');
    sim.s.money = price;
    expect(rowState(sim, i)).toBe('affordable');
    // a requirement not met, or a row for a system not built yet: locked, whatever the wallet says
    sim.s.money = 1e12;
    expect(rowState(sim, idx('tweezers.multi'))).toBe('locked');
    withPlanned(CATALOG[i].id, () => expect(rowState(sim, i)).toBe('locked'));
    sim.s.levels[i] = levelCount(CATALOG[i]);
    expect(rowState(sim, i)).toBe('maxed');
  });

  it('are drawn again after every level bought of any item, every house rule taken or put back and every find picked up (D546)', () => {
    const sim = newSim();
    const { levels, perks, finds } = sim.s;
    const first = standingOf(sim);
    const seen = new Set([first]);
    const changed = (): void => {
      expect(seen.has(standingOf(sim))).toBe(false);
      seen.add(standingOf(sim));
    };
    // each alone, on a shift where nothing else is had
    for (const of of [levels, perks, finds]) {
      for (let i = 0; i < of.length; i++) {
        of[i] = 1;
        changed();
        of[i] = 2;
        changed();
        of[i] = 0;
        expect(standingOf(sim)).toBe(first);
      }
    }
    // and one after another
    for (const of of [levels, perks, finds]) {
      for (let i = 0; i < of.length; i++) {
        of[i] = 2;
        // (the very first is the one above again)
        if (of !== levels || i > 0) changed();
      }
    }
  });

  it('lists every open row of a page in table order, and at most two locked ones per group', () => {
    const sim = newSim();
    for (const b of BRANCHES) {
      const rows = visibleItems(sim, b);
      // table order within the page, groups in their own order
      const groups = groupsOf(b);
      let lastGroup = -1;
      let lastIdx = -1;
      for (const r of rows) {
        const g = groups.indexOf(CATALOG[r].group);
        expect(g, CATALOG[r].id).toBeGreaterThanOrEqual(lastGroup);
        if (g === lastGroup) expect(r).toBeGreaterThan(lastIdx);
        lastGroup = g;
        lastIdx = r;
        expect(CATALOG[r].planned, CATALOG[r].id).toBeFalsy();
      }
      for (const g of groups) {
        const inGroup = Array.from(CATALOG.keys()).filter((k) => CATALOG[k].branch === b && CATALOG[k].group === g && !CATALOG[k].planned);
        const open = inGroup.filter((k) => requirementsMet(sim, CATALOG[k]));
        const shown = rows.filter((k) => CATALOG[k].group === g);
        for (const k of open) expect(shown, `${b}/${g}: ${CATALOG[k].id}`).toContain(k);
        expect(shown.length - open.filter((k) => shown.includes(k)).length).toBeLessThanOrEqual(2);
      }
    }
    // the crew page opens with the first certificate, and its first row shows
    expect(branchOpen(sim, 'hands')).toBe(true);
    expect(branchOpen(sim, 'crew')).toBe(false);
    sim.s.money = 1e12;
    expect(buy(sim, idx(CERT_ITEM))).toBe(true);
    expect(branchOpen(sim, 'crew')).toBe(true);
    expect(visibleItems(sim, 'crew')).toContain(idx('crew.ants'));
    expect(rowState(sim, idx('crew.ants'))).toBe('affordable');
  });
});

describe('the ants on their trail', () => {
  it('come home at exactly the colony rate, walking at ant speed until they would bunch up', () => {
    expect(antMarch(0).speed).toBe(0);
    for (const rate of [0.05, 0.5, 1, 3, 4.8, 5, 12, 40, 55]) {
      const m = antMarch(rate);
      expect(m.speed / m.gap, `rate ${rate}`).toBeCloseTo(rate, 9);
      expect(m.gap).toBeGreaterThanOrEqual(0.045);
    }
    // slow colonies walk at a steady ant pace, spaced out
    expect(antMarch(0.5).speed).toBeCloseTo(antMarch(2).speed, 12);
    expect(antMarch(0.5).gap).toBeGreaterThan(antMarch(2).gap);
    // past what a trail can show, the line is packed and fast but no faster than 2.5 m/s
    const fast = antMarch(1000);
    expect(fast.speed).toBe(2.5);
    expect(fast.gap).toBe(0.045);
  });
});

describe('the scraper lane guide', () => {
  const V0 = 0.11;
  const ring = ringAt(V0);
  /** Walk along +u (or another heading) for `metres`, one frame per 5 cm. */
  function walk(g: LaneGuide, from: { u: number; v: number }, metres: number, dir = 0, working = true): { u: number; v: number } {
    let { u, v } = from;
    for (let d = 0; d <= metres + 1e-9; d += 0.05) {
      g.update(u, v, dir, working, 0.45);
      u += (0.05 * Math.cos(dir)) / ring;
      v += (0.05 * Math.sin(dir)) / R_TUBE;
    }
    return { u, v };
  }

  it('remembers a straight run of three metres or more, and only while the blade works', () => {
    expect(MIN_RUN).toBe(3);
    const g = new LaneGuide();
    let at = walk(g, { u: 0.2, v: V0 }, 4, 0, false);
    expect(g.prev).toBeNull();
    at = walk(g, at, 2);
    g.update(at.u, at.v, 0, false, 0.45);
    expect(g.prev).toBeNull(); // two metres is a nudge, not a lane
    at = walk(g, at, 4);
    g.update(at.u, at.v, 0, false, 0.45);
    expect(g.prev).not.toBeNull();
    expect(g.prev!.len).toBeGreaterThan(3.9);
    expect(g.prev!.dir).toBeCloseTo(0, 6);
    // a short run afterwards leaves the last real lane in place
    const kept = g.prev;
    at = walk(g, at, 1.5, Math.PI / 2);
    g.update(at.u, at.v, 0, false, 0.45);
    expect(g.prev).toBe(kept);
    g.reset();
    expect(g.prev).toBeNull();
  });

  it('ends a run at a turn sharper than half a radian and starts a new one', () => {
    expect(TURN).toBe(0.5);
    const g = new LaneGuide();
    let at = walk(g, { u: 0.2, v: V0 }, 3.5);
    at = walk(g, at, 3.5, Math.PI / 2); // a right angle: the first lane is done
    expect(g.prev).not.toBeNull();
    expect(g.prev!.dir).toBeCloseTo(0, 6);
    g.update(at.u, at.v, Math.PI / 2, false, 0.45);
    expect(g.prev!.dir).toBeCloseTo(Math.PI / 2, 6);
  });

  it('points at the edge of the last lane on the side the player stands', () => {
    const g = new LaneGuide();
    const end = walk(g, { u: 0.2, v: V0 }, 5);
    g.update(end.u, end.v, 0, false, 0.45);
    const left = g.guide(end.u, V0 + 1 / R_TUBE)!;
    expect(left.cos).toBeCloseTo(1, 9);
    expect(left.sin).toBeCloseTo(0, 9);
    expect((left.v - V0) * R_TUBE).toBeCloseTo(0.45, 6);
    const right = g.guide(end.u, V0 - 1 / R_TUBE)!;
    expect((right.v - V0) * R_TUBE).toBeCloseTo(-0.45, 6);
  });
});

describe('the interface memory in a save', () => {
  it('reads what it can and ignores the rest', () => {
    expect(readUi(undefined)).toBeUndefined();
    expect(readUi(null)).toBeUndefined();
    expect(readUi(7)).toBeUndefined();
    expect(readUi({})).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ seenLocker: true, visited: ['hands', 3, 'crew', null] })).toEqual({ seenLocker: true, visited: ['hands', 'crew'] });
    expect(readUi({ seenLocker: 'yes', visited: 'hands' })).toEqual({ seenLocker: false, visited: [] });
    // the map's waypoint comes back only when it is a real spot on the frosting
    expect(readUi({ visited: [], waypoint: [1.5, -0.4] })).toEqual({ seenLocker: false, visited: [], waypoint: [1.5, -0.4] });
    expect(readUi({ visited: [], waypoint: [1.5, 9] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], waypoint: [NaN, 0] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], waypoint: ['1', 0] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], waypoint: [1, 0, 2] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: Array.from({ length: 40 }, (_, k) => `p${k}`) })!.visited).toHaveLength(16);
    // the Employee Handbook pages opened: strings only, and a save from before the handbook has none
    expect(readUi({ visited: [], read: ['brush', 4, 'ants', null] })).toEqual({ seenLocker: false, visited: [], read: ['brush', 'ants'] });
    expect(readUi({ visited: [], read: 'brush' })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], read: ['x'.repeat(33), 'fork'] })!.read).toEqual(['fork']);
    expect(readUi({ visited: [], read: Array.from({ length: 90 }, (_, k) => `p${k}`) })!.read).toHaveLength(64);
  });
});

describe('the hints waiting under the counter', () => {
  const ids = (q: { id: string }[]): string[] => q.map((w) => w.id);

  it('show in the order they came, a notice that can wait behind every hint queued before or after it, nothing twice', () => {
    const q: { id: string; low: boolean }[] = [];
    expect(enqueue(q, { id: 'hint.firstStar', low: false })).toBe(true);
    expect(enqueue(q, { id: 'handbook', low: true })).toBe(true);
    // the first find's hint, queued after the notice, still goes before it
    expect(enqueue(q, { id: 'hint.firstFind', low: false })).toBe(true);
    expect(enqueue(q, { id: 'hint.fork', low: false })).toBe(true);
    expect(ids(q)).toEqual(['hint.firstStar', 'hint.firstFind', 'hint.fork', 'handbook']);
    // one already waiting is not queued again: the notice waiting covers the pages issued meanwhile
    expect(enqueue(q, { id: 'handbook', low: true })).toBe(false);
    expect(enqueue(q, { id: 'hint.fork', low: false })).toBe(false);
    expect(ids(q)).toEqual(['hint.firstStar', 'hint.firstFind', 'hint.fork', 'handbook']);
    // two notices keep their own order, behind the hints
    expect(enqueue(q, { id: 'other', low: true })).toBe(true);
    expect(enqueue(q, { id: 'hint.colonyMoved', low: false })).toBe(true);
    expect(ids(q)).toEqual(['hint.firstStar', 'hint.firstFind', 'hint.fork', 'hint.colonyMoved', 'handbook', 'other']);
  });
});

describe('the hint line: a hint covered by another comes back (M6-29)', () => {
  const hint = (id: string, text: string, secs: number, low = false, kind: HintKind = 'lasting') => ({ id, secs, kind, low, make: () => text });
  /**
   * Run the line on in frames of a tenth of a second for `secs`: each stretch of what it says ('' while it
   * is clear) and how many tenths it lasted.
   */
  const run = (line: HintLine, secs: number): [string, number][] => {
    const out: [string, number][] = [];
    for (let i = 0; i < Math.round(secs * 10); i++) {
      line.frame(0.1);
      const now = line.on ? line.text : '';
      const last = out[out.length - 1];
      if (last && last[0] === now) last[1]++;
      else out.push([now, 1]);
    }
    return out;
  };
  const words = (st: [string, number][]): string[] => st.map(([w]) => w);
  /** A stretch's length in tenths, to within a frame (the seconds count down in floating point). */
  const lasted = (st: [string, number][], w: string, tenths: number): void => {
    const found = st.find(([x]) => x === w);
    expect(found, w).toBeDefined();
    expect(Math.abs(found![1] - tenths), `${w}: ${found![1]} tenths, not ${tenths}`).toBeLessThanOrEqual(1);
  };

  it('puts the hint it covers back at the front of the queue with the time it had left, ahead of what waited', () => {
    const line = new HintLine();
    line.wait(hint('hint.fan', 'fan', 8));
    line.wait(hint('handbook', 'page', 6, true));
    line.frame(0.1);
    expect([line.text, line.left]).toEqual(['fan', 8]);
    run(line, 0.3);
    line.show('pointer', 6, 'hud.pointerHint');
    expect(line.text).toBe('pointer');
    expect(line.queue.map((q) => q.id)).toEqual(['hint.fan', 'handbook']);
    expect(line.queue[0].secs).toBeCloseTo(7.7, 9);
    // a hint queued meanwhile goes behind the one put back, still ahead of the notice
    line.wait(hint('hint.firstFind', 'find', 6));
    expect(line.queue.map((q) => q.id)).toEqual(['hint.fan', 'hint.firstFind', 'handbook']);
    const st = run(line, 40);
    expect(words(st)).toEqual(['pointer', 'fan', 'find', 'page', '']);
    lasted(st, 'pointer', 60);
    lasted(st, 'fan', 77);
    lasted(st, 'find', 60);
    lasted(st, 'page', 60);
  });

  it('after a purchase, the pointer hints at the first click, and a refused press: the purchase hint comes back', () => {
    // the Fan Remote bought: its hint, then the handbook page's notice behind it
    const line = new HintLine();
    line.wait(hint('hint.fan', 'G calls a gust', 8));
    line.wait(hint('handbook', 'New page: The Fan Remote', 6, true));
    run(line, 0.3);
    // the click on the clock-in card: the pointer's hint; the browser refuses the pointer, so dragging looks
    // instead and the pointer's hint no longer holds (main.ts drops it)
    line.show('Move the mouse to look', 6, 'hud.pointerHint');
    line.drop('hud.pointerHint');
    line.show('Drag to look', 6, 'hud.dragToLook');
    run(line, 2);
    // G while the fan comes round: the refusal covers the drag hint, which comes back after it
    line.show('Still coming round', 2, 'hud.fanCooling', 'passing');
    const st = run(line, 30);
    expect(words(st)).toEqual(['Still coming round', 'Drag to look', 'G calls a gust', 'New page: The Fan Remote', '']);
    lasted(st, 'Still coming round', 20);
    lasted(st, 'Drag to look', 40);
    lasted(st, 'G calls a gust', 78);
    lasted(st, 'New page: The Fan Remote', 60);
  });

  it('does not show the same words twice', () => {
    const line = new HintLine();
    line.show('drag', 6, 'hud.dragToLook');
    run(line, 2);
    // the same again: it stays on the line, for its new time, and nothing is put back
    line.show('drag', 6, 'hud.dragToLook');
    expect([line.text, line.left, line.queue.length]).toEqual(['drag', 6, 0]);
    // covered, then shown again while it waits to come back: the copy waiting goes
    line.show('news', 5, 'hud.reported');
    expect(line.queue.map((q) => q.said)).toEqual(['drag']);
    line.show('drag', 6, 'hud.dragToLook');
    expect(line.queue.map((q) => q.said)).toEqual(['news']);
    expect(words(run(line, 20))).toEqual(['drag', 'news', '']);
  });

  it('a hint whose lesson the player has shown they know keeps its time on the line, and does not come back from under another', () => {
    const line = new HintLine();
    line.show('drag', 6, 'hud.dragToLook');
    run(line, 2);
    line.spend('hud.dragToLook');
    expect([line.on, line.text]).toEqual([true, 'drag']);
    line.show('star', 4, 'hint.firstStar');
    expect(words(run(line, 12))).toEqual(['star', '']);
    // known while it waits under another: it is let go; the others waiting are not
    line.show('read', 6, 'hud.ticketGone');
    line.show('drag', 6, 'hud.dragToLook');
    line.show('star', 4, 'hint.firstStar');
    line.spend('hud.dragToLook');
    expect(words(run(line, 20))).toEqual(['star', 'read', '']);
  });

  it('does not put back a passing hint (the answer to a press), nor one with under a second left', () => {
    const line = new HintLine();
    line.show('Still coming round', 2, 'hud.fanCooling', 'passing');
    line.show('Lane lock on', 3, 'hud.laneLock.on', 'passing');
    line.show('Lane lock off', 3, 'hud.laneLock.off', 'passing');
    expect(line.queue).toEqual([]);
    expect(words(run(line, 5))).toEqual(['Lane lock off', '']);
    // a lasting one near its end has been read
    line.show('read', 4, 'hud.ticketGone');
    run(line, 4 - BACK_MIN + 0.2);
    line.show('next', 3, 'hud.lunchRush');
    expect(line.queue).toEqual([]);
    // with a second or more left it comes back, the same kind as it was
    line.show('read', 4, 'hud.ticketGone');
    run(line, 4 - BACK_MIN - 0.5);
    line.show('next', 3, 'hud.lunchRush');
    expect(line.queue.map((q) => [q.said, q.kind])).toEqual([['read', 'lasting']]);
    expect(line.queue[0].secs).toBeCloseTo(BACK_MIN + 0.5, 9);
  });

  it('brings a notice back with the words it showed, behind the hints waiting, and a new notice under its id behind it', () => {
    const line = new HintLine();
    let issued = ['Popping candy'];
    let made = 0;
    // the handbook's notice names the pages issued and not yet named when it shows (main.ts)
    const notice = () => ({
      id: 'handbook',
      secs: 6,
      kind: 'lasting' as const,
      low: true,
      make: () => {
        made++;
        const pages = issued;
        issued = [];
        return pages.length > 0 ? `New page: ${pages.join(', ')}` : null;
      },
    });
    expect(line.wait(notice())).toBe(true);
    // one waiting with its words still to make covers what is issued meanwhile
    expect(line.wait(notice())).toBe(false);
    run(line, 1);
    expect(line.text).toBe('New page: Popping candy');
    // a find picked up: its hint waits; the first star's shows at once over the notice, which goes back to
    // the front of the notices, behind the hint waiting (a notice can wait)
    line.wait(hint('hint.firstFind', 'find', 6));
    line.show('A Gold Star', 7, 'hint.firstStar');
    expect(line.queue.map((q) => q.said ?? q.id)).toEqual(['hint.firstFind', 'New page: Popping candy']);
    issued = ['The Fan Remote'];
    expect(line.wait(notice())).toBe(true);
    // a hint queued now still goes ahead of both notices
    line.wait(hint('hint.colonyMoved', 'colony', 6));
    const st = run(line, 40);
    expect(words(st)).toEqual(['A Gold Star', 'find', 'colony', 'New page: Popping candy', 'New page: The Fan Remote', '']);
    lasted(st, 'New page: Popping candy', 51);
    expect(made).toBe(2);
  });

  it('drops what no longer holds, on the line or waiting to come back; at the ending what was covered; a new shift clears it all', () => {
    const line = new HintLine();
    line.show('Ring the bell', 8, 'hud.ringBell');
    line.show('News', 5, 'hud.reported');
    expect(line.queue.map((q) => q.id)).toEqual(['hud.ringBell']);
    // the bell rung: its call goes from the queue
    line.drop('hud.ringBell');
    expect(line.queue).toEqual([]);
    expect(line.text).toBe('News');
    // and from the line
    line.wait(hint('hint.firstFind', 'find', 6));
    line.show('Ring the bell', 8, 'hud.ringBell');
    line.drop('hud.ringBell');
    expect(line.on).toBe(false);
    expect(line.queue.map((q) => q.said ?? q.id)).toEqual(['News', 'hint.firstFind']);
    expect(words(run(line, 20))).toEqual(['News', 'find', '']);
    // the bell rung (the ending): what was covered before does not come back; what waits its turn still shows
    line.show('Zone finished', 5, 'zoneDone');
    line.wait(hint('handbook', 'page', 6, true));
    line.show('Ring the bell', 8, 'hud.ringBell');
    expect(line.queue.map((q) => q.said ?? q.id)).toEqual(['Zone finished', 'handbook']);
    line.dropCovered();
    line.drop('hud.ringBell');
    expect(words(run(line, 10))).toEqual(['page', '']);
    // a new shift: nothing on the line, nothing waiting
    line.show('Ring the bell', 8, 'hud.ringBell');
    line.wait(hint('hint.firstFind', 'find', 6));
    line.clear();
    expect([line.on, line.queue.length]).toEqual([false, 0]);
  });

  it('says its words again in a new language: the hint on the line, one covered and waiting to come back, and one that gave a maker (M6-14)', () => {
    let lang = 'en';
    const say = (en: string, tr: string) => (): string => (lang === 'en' ? en : tr);
    const line = new HintLine();
    // a lasting hint made by a maker, covered by another: it waits to come back with the words it showed
    line.show(say('Drag to look', 'Sürükleyin'), 6, 'hud.dragToLook');
    run(line, 1);
    line.show(say('Lane lock on', 'Şerit kilidi açık'), 3, 'hud.laneLock.on', 'passing');
    // a notice queued with a maker of its own
    line.wait({ id: 'handbook', secs: 6, kind: 'lasting', low: true, make: () => say('New page', 'Yeni sayfa') });
    // words given as they are stay as they are
    line.wait({ id: 'plain', secs: 2, kind: 'lasting', low: true, make: () => 'as given' });
    expect(line.queue.map((q) => q.said ?? q.id)).toEqual(['Drag to look', 'handbook', 'plain']);
    lang = 'tr';
    line.relabel();
    expect(line.text).toBe('Şerit kilidi açık');
    expect(line.queue.map((q) => q.said ?? q.id)).toEqual(['Sürükleyin', 'handbook', 'plain']);
    const st = run(line, 20);
    expect(words(st)).toEqual(['Şerit kilidi açık', 'Sürükleyin', 'Yeni sayfa', 'as given', '']);
    // back to English while the notice is up: it says itself again by its own maker
    const again = new HintLine();
    again.wait({ id: 'handbook', secs: 6, kind: 'lasting', low: true, make: () => say('New page', 'Yeni sayfa') });
    again.frame(0.1);
    expect(again.text).toBe('Yeni sayfa');
    lang = 'en';
    again.relabel();
    expect(again.text).toBe('New page');
    // a plain string on the line is left alone
    again.show('plain words', 3);
    again.relabel();
    expect(again.text).toBe('plain words');
  });
});
