// What the Employee Handbook shows (ui/handbookdata.ts), checked against the
// rules and the tables: the pages every shift starts with, each later page
// issued when its system appears and not before, which pages count as new,
// the index with the pages not yet issued folded together, every page in both
// languages with the numbers its tables set filled in, and the controls page
// read from the bindings as they stand.

import { afterEach, describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/content/catalog.ts';
import { HANDBOOK, type PageOpens } from '../../src/content/handbook.ts';
import { MOMENTS } from '../../src/content/moments.ts';
import { setLocale, t, type Locale } from '../../src/i18n/index.ts';
import { DEFAULT_BINDINGS } from '../../src/platform/input.ts';
import { FIND_OUT, FIND_TAKEN, type Sim } from '../../src/sim/state.ts';
import { addStars } from '../../src/sim/stars.ts';
import { controlLines, fromStart, indexView, issuedHint, issuedPages, pageIssued, pageText, unreadPages, type PageKeys } from '../../src/ui/handbookdata.ts';
import { newSim, own } from './helpers.ts';

afterEach(() => setLocale('en'));

/** Key labels as fillRich() would draw them, without the marks. */
const plain = (s: string): string => s.split('\u0001').join('').split('\u0002').join('').split('\u0003').join('');
const KEYS: PageKeys = { glyph: (a) => ({ use: 'LMB', interact: 'E', fork: 'F', catalog: 'Tab', map: 'M', tickets: 'T', laneLock: 'C', pause: 'Esc' })[a] ?? '?', autoPour: true };
const LABEL = (code: string): string => {
  const id = code.split(':')[1];
  return id.startsWith('Key') ? id.slice(3) : id.startsWith('Digit') ? id.slice(5) : id;
};

const P = (id: string): number => {
  const i = HANDBOOK.findIndex((p) => p.id === id);
  if (i < 0) throw new Error('no page ' + id);
  return i;
};
const issuedIds = (sim: Sim): string[] => HANDBOOK.filter((_, i) => issuedPages(sim)[i]).map((p) => p.id);
const START = HANDBOOK.filter(fromStart).map((p) => p.id);

/** Make one of a page's conditions come true through the rules' own state, as play would. */
function bring(sim: Sim, o: PageOpens): void {
  if ('stat' in o) {
    const item = CATALOG.find((c) => c.stat === o.stat && !c.planned);
    if (!item) throw new Error('no catalog row sets ' + o.stat);
    own(sim, { [item.id]: 1 });
  } else if ('cert' in o) {
    own(sim, { 'paper.cert': o.cert - 1 });
  } else if ('star' in o) addStars(sim, 'ticket', 1);
  else if ('find' in o) sim.s.finds[3] = FIND_OUT;
  else if ('moment' in o) sim.s.momentN[MOMENTS.findIndex((m) => m.id === o.moment)]++;
}

describe('the Employee Handbook', () => {
  it('starts every shift with the controls and the job, and issues each later page when its system appears, not before', () => {
    expect(START.slice(0, 2)).toEqual(['controls', 'job']);
    // the pages issued from the start come first, so the index opens with them
    expect(HANDBOOK.slice(0, START.length).map((p) => p.id)).toEqual(START);
    expect(issuedIds(newSim())).toEqual(START);
    for (let i = 0; i < HANDBOOK.length; i++) {
      const page = HANDBOOK[i];
      if (fromStart(page)) continue;
      // each condition alone is enough, and brings no page with it that has another condition
      for (const o of page.opens) {
        const sim = newSim();
        expect(pageIssued(sim, page), page.id).toBe(false);
        bring(sim, o);
        expect(pageIssued(sim, page), `${page.id} ${JSON.stringify(o)}`).toBe(true);
        const also = issuedIds(sim).filter((id) => !START.includes(id) && id !== page.id);
        for (const id of also) expect(HANDBOOK[P(id)].opens.some((x) => JSON.stringify(x) === JSON.stringify(o)), `${page.id} brought ${id}`).toBe(true);
      }
    }
  });

  it('issues the finds page for a find uncovered by anyone or picked up, and the candy page with the candy zone certified', () => {
    const sim = newSim();
    sim.s.finds[0] = FIND_TAKEN;
    expect(pageIssued(sim, HANDBOOK[P('finds')])).toBe(true);
    const s2 = newSim();
    own(s2, { 'paper.cert': 1 });
    expect(pageIssued(s2, HANDBOOK[P('candy')])).toBe(false);
    own(s2, { 'paper.cert': 2 });
    expect(pageIssued(s2, HANDBOOK[P('candy')])).toBe(true);
  });

  it('marks as new only pages issued during the shift that have not been opened', () => {
    const sim = newSim();
    expect(unreadPages(issuedPages(sim), new Set())).toEqual([]);
    own(sim, { 'brush.unlock': 1 });
    addStars(sim, 'ticket', 1);
    expect(unreadPages(issuedPages(sim), new Set())).toEqual([P('stars'), P('brush')]);
    expect(unreadPages(issuedPages(sim), new Set(['brush']))).toEqual([P('stars')]);
    expect(unreadPages(issuedPages(sim), new Set(['brush', 'stars', 'controls']))).toEqual([]);
  });

  it('folds each run of pages not yet issued into one line of the index', () => {
    const sim = newSim();
    const n = HANDBOOK.length;
    let view = indexView(issuedPages(sim), new Set());
    expect(view.filter((e) => e.kind === 'page').map((e) => e.kind === 'page' && e.label)).toEqual(START.map((_, i) => String(i + 1)));
    expect(view.at(-1)).toEqual({ kind: 'gap', from: START.length, to: n - 1, text: `Pages ${START.length + 1} to ${n}: not yet issued` });
    own(sim, { 'brush.unlock': 1 });
    view = indexView(issuedPages(sim), new Set());
    const b = P('brush');
    expect(view.slice(START.length)).toEqual([
      { kind: 'gap', from: START.length, to: b - 1, text: `Page ${b}: not yet issued` },
      { kind: 'page', page: b, label: String(b + 1), title: 'The Pastry Brush', unread: true },
      { kind: 'gap', from: b + 1, to: n - 1, text: `Pages ${b + 2} to ${n}: not yet issued` },
    ]);
    setLocale('tr');
    expect(indexView(issuedPages(sim), new Set(['brush'])).at(-1)).toMatchObject({ text: `Sayfa ${b + 2}–${n}: henüz verilmedi` });
  });

  it('writes every page in both languages, every placeholder filled, the closing rule set apart', () => {
    const sim = newSim();
    for (const loc of ['en', 'tr'] as Locale[]) {
      setLocale(loc);
      for (let i = 0; i < HANDBOOK.length; i++) {
        const page = pageText(sim, i, KEYS);
        const all = [page.title, page.number, ...page.lines, ...(page.rule ? [page.rule] : [])];
        for (const text of all) {
          expect(text.length, `${loc} ${HANDBOOK[i].id}`).toBeGreaterThan(1);
          expect(text, `${loc} ${HANDBOOK[i].id}`).not.toMatch(/[{}]/);
        }
        expect(page.lines.length + (page.rule ? 1 : 0)).toBe(HANDBOOK[i].lines);
        // management's rules are numbered and close the page; the mechanics before them are not rules
        const word = loc === 'en' ? 'Rule ' : 'Kural ';
        if (HANDBOOK[i].rule) expect(page.rule!.startsWith(word), `${loc} ${HANDBOOK[i].id}`).toBe(true);
        for (const line of page.lines) expect(line.startsWith(word), `${loc} ${HANDBOOK[i].id}: ${line}`).toBe(false);
      }
    }
    setLocale('en');
    expect(pageText(sim, P('job'), KEYS).rule).toBe('Rule 4. Anything on the frosting is a sprinkle. Rule 5. This includes things that are not sprinkles.');
    expect(pageText(sim, P('candy'), KEYS).number).toBe(`Page ${P('candy') + 1}`);
  });

  it('takes the numbers in its lines from the tables and the shift, so retuning or a house rule changes the page', () => {
    const sim = newSim();
    const line = (id: string, l: number): string => plain(pageText(sim, P(id), KEYS).lines[l]);
    setLocale('en');
    expect(line('job', 0)).toBe('The donut has 31,415,926 sprinkles on it. All of them come off.');
    expect(line('tiles', 1)).toContain('down to 3% of its sprinkles');
    expect(line('zones', 0)).toContain('into 10 zones');
    expect(line('candy', 0)).toContain('From Confetti Row on');
    expect(line('fly', 0)).toContain('a tip worth 20 s of your income');
    expect(line('away', 1)).toContain('up to 30 min at a time');
    expect(line('tickets', 2)).toContain('(T), once a minute.');
    // the contract does its arithmetic from the first zone's rate, written out in full
    expect(line('contract', 1)).toBe('Pay: $0.01 per sprinkle removed. Management has worked it out for the whole donut: $314,159.26, before deductions.');
    expect(pageText(sim, P('contract'), KEYS).rule).toBe('Rule 1. Read your contract. Rule 2. Your contract has been read.');
    // house rules change the numbers they change, and the page follows
    sim.d.sweepShare = 0.06;
    sim.d.awayMinutes = 60;
    sim.d.ticketSwapFree = 1;
    expect(line('tiles', 1)).toContain('down to 6% of its sprinkles');
    expect(line('away', 1)).toContain('up to 60 min at a time');
    expect(line('tickets', 2)).toContain('(T), at any time.');
    setLocale('tr');
    expect(line('job', 0)).toContain('31.415.926 şeker');
    expect(line('contract', 1)).toBe('Ücret: alınan şeker başına $0,01. Yönetim bütün donutun hesabını yaptı: kesintilerden önce $314.159,26.');
    expect(line('tiles', 1)).toContain('%6 kadarı');
    expect(line('away', 1)).toContain('en çok 60 dk sayılır');
  });

  it('says how pouring works as the setting has it, and names keys as they are bound', () => {
    const sim = newSim();
    setLocale('en');
    expect(plain(pageText(sim, P('job'), KEYS).lines[2])).toBe('Walk up to the chute at the Pass and the pouch pours down it by itself. You are paid as it pours.');
    const hold = pageText(sim, P('job'), { ...KEYS, autoPour: false }).lines[2];
    expect(hold).toBe('At the chute at the Pass, hold \u0001E\u0002 to pour the pouch down it. You are paid as it pours.');
    const rebound = pageText(sim, P('job'), { glyph: (a) => (a === 'interact' ? 'Q' : '?'), autoPour: false }).lines[2];
    expect(plain(rebound)).toContain('hold Q to pour');
  });

  it('lists the controls as bound now: keys read across, a stick by name, the mouse where nothing is bound, the fork once owned', () => {
    const sim = newSim();
    setLocale('en');
    const rows = (b: Record<string, readonly string[]>): Map<string, { kbm: string; pad: string; label: string }> =>
      new Map(controlLines(sim, b, LABEL).map((r) => [r.id, { kbm: plain(r.kbm), pad: plain(r.pad), label: r.label }]));
    let r = rows(DEFAULT_BINDINGS);
    expect(r.get('walk')).toEqual({ label: 'Walk', kbm: 'W A S D / ArrowUp ArrowLeft ArrowDown ArrowRight', pad: 'Left stick' });
    expect(r.get('look')).toEqual({ label: 'Look around', kbm: 'Mouse', pad: 'Right stick' });
    expect(r.get('tools')).toEqual({ label: 'Choose a tool', kbm: '1 2 3 4 5 6', pad: '–' });
    expect(r.get('toolCycle')).toEqual({ label: 'Next or previous tool', kbm: 'down / up', pad: 'b5 / b4' });
    expect(r.get('interact')).toMatchObject({ kbm: 'E', pad: 'b0' });
    expect(r.get('handbook')).toMatchObject({ kbm: 'H', pad: '–' });
    expect(r.has('fork')).toBe(false);
    // the performance overlay's key (Backquote), on the keyboard only
    expect(r.get('perf')).toMatchObject({ kbm: 'Backquote', pad: '–' });
    own(sim, { 'fork.unlock': 1 });
    r = rows(DEFAULT_BINDINGS);
    expect(r.get('fork')).toMatchObject({ label: 'Hold the Dowsing Fork', kbm: 'F', pad: 'b12' });
    // a rebinding shows at once: interact on Q, a second key for it, and walking moved off the stick
    const b: Record<string, readonly string[]> = { ...DEFAULT_BINDINGS, interact: ['key:KeyQ', 'key:KeyR', 'pad:b0'], moveF: ['key:KeyI', 'pad:b12'] };
    r = rows(b);
    expect(r.get('interact')).toMatchObject({ kbm: 'Q R', pad: 'b0' });
    expect(r.get('walk')).toEqual({ label: 'Walk', kbm: 'I A S D', pad: 'b12 a0- a1+ a0+' });
    // a row with nothing bound on a device says so
    r = rows({ ...DEFAULT_BINDINGS, catalog: ['pad:b3'] });
    expect(r.get('catalog')).toMatchObject({ kbm: '–', pad: 'b3' });
  });

  it('names the pages just issued in one hint, one or several, and says where to read them on a gamepad', () => {
    setLocale('en');
    expect(issuedHint([P('brush')], false)).toEqual({ key: 'hint.hbPage', title: 'The Pastry Brush', n: 1 });
    expect(issuedHint([P('brush')], true)).toEqual({ key: 'hint.hbPagePad', title: 'The Pastry Brush', n: 1 });
    // the ant colonies come with the time-away page: one hint for both
    expect(issuedHint([P('ants'), P('away')], false)).toEqual({ key: 'hint.hbPages', title: 'Ant colonies, Time away', n: 2 });
    expect(issuedHint([P('ants'), P('away')], true).key).toBe('hint.hbPagesPad');
    expect(t('hint.hbPages', { title: 'Ant colonies, Time away', key: 'H' })).toBe('New pages in the Employee Handbook: Ant colonies, Time away. Press H to read them.');
    // up to three are named; more are counted, so the hint stays one short line
    expect(issuedHint([P('brush'), P('ants'), P('away')], false)).toEqual({ key: 'hint.hbPages', title: 'The Pastry Brush, Ant colonies, Time away', n: 3 });
    const four = [P('brush'), P('ants'), P('away'), P('scraper')];
    expect(issuedHint(four, false)).toEqual({ key: 'hint.hbMany', title: '', n: 4 });
    expect(issuedHint(four, true).key).toBe('hint.hbManyPad');
    expect(t('hint.hbMany', { n: 4, key: 'H' })).toBe('4 new pages in the Employee Handbook. Press H to read them.');
    setLocale('tr');
    expect(t('hint.hbMany', { n: 4, key: 'H' })).toBe("Personel El Kitabı'nda 4 yeni sayfa var. Okumak için H tuşuna basın.");
    setLocale('en');
  });
});
