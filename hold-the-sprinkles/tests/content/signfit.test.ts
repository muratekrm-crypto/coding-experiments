// "If a string does not fit, shorten the string rather than shrinking the font" (docs/SPEC.md, "Writing and
// localisation"; LOC-011). The interface's text is set in CSS at sizes that never change with the string
// (src/ui/scale.ts scales the whole page with the window, never one string). The lettering drawn on canvases
// in the world (the plates, the checks on the rail, the order and its stamp in the cold open, the chalkboard,
// the flag by the last sprinkle, the party's banner) is set at one size for each place (src/render/signs.ts),
// and this test measures every string that can be written in each place, in both languages and on both plates,
// with the bundled font files (tests/content/fontmeasure.ts), at the size and in the room the game gives it. It
// also reads the source: nothing measures a string inside a loop that makes a size smaller.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { measureText } from './fontmeasure.ts';
import { WORDS } from './tables.ts';
import { PERKS } from '../../src/content/perks.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { getLocale, getPlate, perkKey, setLocale, setPlate, t } from '../../src/i18n/index.ts';
import { COLD_CHECK_PX } from '../../src/render/coldopen.ts';
import { BANNER_PX, bannerRoom, bannerType } from '../../src/render/party.ts';
import { BOARD_PX, CHECK_PX, LAST_FLAG_PX, PLATES } from '../../src/render/pass.ts';
import { BOARD_TYPE, CHECK_TYPE, checkRoom, letter, noteType, plateType, quoteLettering, railLettering, signLettering, stampRoom, type Lettering } from '../../src/render/signs.ts';

const before = [getLocale(), getPlate()] as const;
afterAll(() => {
  setLocale(before[0]);
  setPlate(before[1]);
});

/** Every lettering that does not fit, named, so a failure says what to shorten. */
function misfits(all: [string, Lettering][]): string[] {
  return all.filter(([, l]) => !l.fits).map(([what, l]) => `${what}: ${JSON.stringify(l.lines)} at ${l.font.replace(/ ".*$/, '')}`);
}

/** Counts a ticket can ask for: its full count and the largest of each shorter length (fewer digits, a shorter line). */
function counts(full: number): number[] {
  const out = [full];
  for (let n = 9; n < full; n = n * 10 + 9) out.push(n);
  return out;
}

/** Tips to try, thousandths of a cent: the widest of each length, from cents to the compact millions and past. */
const TIPS = [0, ...Array.from({ length: 13 }, (_, i) => (10 ** (i + 1) - 1) * 1000), 7_777_777_000, 888_888_888_000];

describe('lettering in the world (LOC-011)', () => {
  it('sets every plate, the flag by the last sprinkle and the chalkboard at their one size, in both languages', () => {
    const all: [string, Lettering][] = [];
    for (const { name: lang, loc, plate } of WORDS) {
      setLocale(loc);
      setPlate(plate);
      for (const [name, p] of Object.entries(PLATES)) all.push([`${lang} plate ${name}`, signLettering(measureText, t(p.key), p.w, p.h, plateType(p.h, p.size))]);
      const f = LAST_FLAG_PX;
      all.push([`${lang} last flag`, signLettering(measureText, t('sign.last'), f.w, f.h, noteType(f.h))]);
      const b = BOARD_PX;
      all.push([`${lang} board title`, signLettering(measureText, t('sign.perks'), b.w, BOARD_TYPE.band(b.h), BOARD_TYPE.title(b.h))]);
      for (let i = 0; i < PERKS.length; i++) all.push([`${lang} board ${PERKS[i].id}`, letter(measureText, { ...BOARD_TYPE.name(b.h), text: t(perkKey(i, 'name')), room: BOARD_TYPE.nameRoom(b.w) })]);
      const w = BANNER_PX;
      all.push([`${lang} party banner`, letter(measureText, { ...bannerType(w.h), text: t('party.bannerText'), room: bannerRoom(w.w) })]);
    }
    expect(all.length).toBeGreaterThan(4 * (Object.keys(PLATES).length + PERKS.length));
    expect(misfits(all)).toEqual([]);
  });

  it('types the order, its stamp and the last ticket whole, on the rail and in the cold open, in both languages', () => {
    const all: [string, Lettering][] = [];
    for (const { name: lang, loc, plate } of WORDS) {
      setLocale(loc);
      setPlate(plate);
      for (const [where, { w, h }] of [['rail', CHECK_PX], ['cold open', COLD_CHECK_PX]] as const) {
        all.push([`${lang} ${where} order table`, letter(measureText, { ...CHECK_TYPE.head(h), text: t('ticket.order.table'), room: checkRoom(w) })]);
        for (const k of ['ticket.order.item', 'ticket.order.note'] as const) all.push([`${lang} ${where} ${k}`, letter(measureText, { ...CHECK_TYPE.line(h), text: t(k), room: checkRoom(w) })]);
        all.push([`${lang} ${where} stamp`, letter(measureText, { ...CHECK_TYPE.stamp(h), text: t('ticket.order.stamp'), room: stampRoom(w) })]);
        all.push([`${lang} ${where} last ticket`, quoteLettering(measureText, t('ticket.last.line'), w, h)]);
      }
    }
    expect(misfits(all)).toEqual([]);
  });

  it('prints every ticket the rail can hold whole: its table, its ask in three lines, its zone and its tip, in both languages', () => {
    const all: [string, Lettering][] = [];
    const { w, h } = CHECK_PX;
    for (const { name: lang, loc, plate } of WORDS) {
      setLocale(loc);
      setPlate(plate);
      for (let k = 0; k < TICKETS.length; k++) {
        const def = TICKETS[k];
        // a colour ticket in its own zone and colour, or in any other the rail can deal it in; the others name no zone
        const places: { zone: number; variant: number }[] = def.kind === 'colour' ? [] : [{ zone: 0, variant: 0 }];
        if (def.kind === 'colour') for (let z = 1; z <= ZONES.length; z++) TOPPINGS[ZONES[z - 1].topping].variants.forEach((_, variant) => places.push({ zone: z, variant }));
        for (const count of counts(def.count))
          for (const p of places) {
            const l = railLettering(measureText, { k, tip: 0, count, ...p }, w, h);
            all.push([`${lang} ticket ${def.id} x${count} zone ${p.zone}/${p.variant} table`, l.head], [`${lang} ticket ${def.id} x${count} zone ${p.zone}/${p.variant} ask`, l.ask]);
            if (l.zone) all.push([`${lang} ticket ${def.id} zone ${p.zone}`, l.zone]);
          }
        // under a cent there is nothing to print but "no tip"
        expect(railLettering(measureText, { k, tip: 999, count: def.count, ...places[0] }, w, h).tip).toEqual(railLettering(measureText, { k, tip: 0, count: def.count, ...places[0] }, w, h).tip);
        for (const tip of TIPS) all.push([`${lang} ticket ${def.id} tip ${tip}`, railLettering(measureText, { k, tip, count: def.count, ...places[0] }, w, h).tip]);
      }
    }
    expect(all.length).toBeGreaterThan(1000);
    expect(misfits(all)).toEqual([]);
  });

  it('has no code that makes a size smaller until a string fits', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? files(p) : /\.(ts|css)$/.test(p) ? [p] : [];
      });
    const found: string[] = [];
    for (const file of files('src')) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        // a canvas measuring a string within a few lines of a size counted down (the old fitting loops)
        if (/measureText\(/.test(line) && lines.slice(Math.max(0, i - 4), i + 1).some((l) => /\b\w+\s*(--|-=\s*\d)/.test(l))) found.push(`${file}:${i + 1}`);
        // the page measuring an element's overflow to change its type
        if (/scrollWidth|scrollHeight/.test(line) && /font/i.test(lines.slice(Math.max(0, i - 4), i + 5).join('\n'))) found.push(`${file}:${i + 1}`);
      });
    }
    expect(found).toEqual([]);
  });
});
