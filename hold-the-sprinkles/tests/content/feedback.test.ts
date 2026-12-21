// The feedback table (src/content/feedback.ts; JUICE-001): one row for every event of the rules, and the
// proportions it claims ("Feedback is proportional to how much the event matters").

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAll } from '../../src/audio/synth.ts';
import { FEEDBACK, FEEDBACK_CAPS, FEEDBACK_TIMES, shakingRows, type NoticeRow } from '../../src/content/feedback.ts';

const NOTICES: ReadonlySet<string> = new Set<NoticeRow>(['areaTools', 'pouchNear']);

/** The event types of the rules, read from the union itself (src/sim/state.ts), so that a new one without a row fails here. */
function eventTypes(): string[] {
  const src = readFileSync(new URL('../../src/sim/state.ts', import.meta.url), 'utf8');
  const from = src.indexOf('export type SimEvent =');
  const to = src.indexOf('export type SimEventType');
  expect(from).toBeGreaterThan(0);
  expect(to).toBeGreaterThan(from);
  const types = [...src.slice(from, to).matchAll(/\bt: '([A-Za-z]+)'/g)].map((m) => m[1]);
  return [...new Set(types)];
}

describe('the feedback table', () => {
  it('has a row for every event of the rules and nothing else, besides the things noticed that are not events', () => {
    const events = eventTypes();
    expect(events.length).toBeGreaterThan(50);
    const rows = Object.keys(FEEDBACK);
    for (const t of events) expect(rows, `the event ${t} has no row`).toContain(t);
    for (const r of rows) if (!NOTICES.has(r)) expect(events, `the row ${r} is no event of the rules`).toContain(r);
  });

  it('names only sounds of the bank, and says why when a row has no sight or no sound of its own', () => {
    const bank = buildAll();
    for (const [id, row] of Object.entries(FEEDBACK)) {
      for (const s of row.sound) expect(bank.has(s as never), `${id}: ${s}`).toBe(true);
      if (row.sound.length === 0 || row.sight === '') expect(row.none, `${id} has nothing of its own: why?`).toBeTruthy();
      if (row.secs > 0) expect(row.size, `${id}: a sight that lasts has a size`).toBeGreaterThan(0);
      if (row.cap) {
        expect(row.cap.limit.length, id).toBeGreaterThan(0);
        expect(row.cap.merge.length, `${id}: what a merged effect stands for`).toBeGreaterThan(0);
      }
    }
  });

  it('names a sight for every row that has a sound: nothing is said by sound alone (CMF-038)', () => {
    // docs/SPEC.md, "Attention": "No information is carried by sound alone or by voice." A row's sights are the
    // names the presentation records them under (tests/e2e/feedback.spec.ts checks that each one fires).
    const heardOnly = Object.entries(FEEDBACK).filter(([, row]) => row.sound.length > 0 && (row.seen.length === 0 || row.sight === ''));
    expect(heardOnly.map(([id, row]) => `${id} (${row.sound.join(', ')})`), 'rows heard with nothing seen').toEqual([]);
  });

  it('weighs a zone finished over a tile finished, and a tile over a pluck: in weight, in time, in size and in sound', () => {
    const bank = buildAll();
    const len = (id: keyof typeof FEEDBACK): number => bank.get(FEEDBACK[id].sound[0] as never)!.length;
    const order = ['zoneDone', 'tileDone', 'pluck'] as const;
    for (let i = 0; i + 1 < order.length; i++) {
      const a = FEEDBACK[order[i]];
      const b = FEEDBACK[order[i + 1]];
      expect(a.weight, `${order[i]} over ${order[i + 1]}: weight`).toBeGreaterThan(b.weight);
      expect(a.secs, `${order[i]} over ${order[i + 1]}: how long`).toBeGreaterThan(b.secs);
      expect(a.size, `${order[i]} over ${order[i + 1]}: how large`).toBeGreaterThan(b.size);
      expect(len(order[i]), `${order[i]} over ${order[i + 1]}: its sound`).toBeGreaterThan(len(order[i + 1]));
    }
    // a certificate is progress: more than a tile, less than a zone finished
    expect(FEEDBACK.cert.weight).toBeGreaterThan(FEEDBACK.tileDone.weight);
    expect(FEEDBACK.cert.weight).toBeLessThan(FEEDBACK.zoneDone.weight);
  });

  it('shakes the view rarely: only rows that matter most, in the brief\'s tiers, the largest for a zone finished', () => {
    const rows = shakingRows();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(5);
    for (const r of rows) {
      expect([2, 4, 8]).toContain(FEEDBACK[r].shake);
      expect(FEEDBACK[r].weight, `${r} shakes: it must matter`).toBeGreaterThanOrEqual(4);
    }
    const top = Math.max(...rows.map((r) => FEEDBACK[r].shake));
    expect(top).toBe(8);
    expect(FEEDBACK.zoneDone.shake).toBe(8);
    // the verb and anything that comes many times a second never shakes
    for (const r of ['pluck', 'areaTools', 'tileDone', 'pop', 'gust', 'pourEnd', 'buy'] as const) expect(FEEDBACK[r].shake, r).toBe(0);
  });

  it('keeps the brief\'s timings', () => {
    expect(FEEDBACK_TIMES.tileWipe).toBe(0.3);
    expect(FEEDBACK_TIMES.statFlash).toBe(2);
    // the leap and the wipe are the tile's; the zone's wipe, wave and confetti last longer
    expect(FEEDBACK_TIMES.zoneWipe).toBeGreaterThan(FEEDBACK_TIMES.leap);
    expect(FEEDBACK_TIMES.confetti).toBeGreaterThanOrEqual(FEEDBACK_TIMES.zoneWipe);
    expect(FEEDBACK.zoneDone.secs).toBe(FEEDBACK_TIMES.confetti);
    expect(FEEDBACK.tileDone.secs).toBe(Math.max(FEEDBACK_TIMES.tileWipe, FEEDBACK_TIMES.leap));
    expect(FEEDBACK.cert.secs).toBe(FEEDBACK_TIMES.wave);
    for (const v of Object.values(FEEDBACK_CAPS)) expect(v).toBeGreaterThan(0);
  });
});
