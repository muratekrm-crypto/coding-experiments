// The second order's words (src/content/strings/en-bagel.ts, tr-bagel.ts; src/i18n/index.ts, setPlate). The joke is
// that it is the same job, so most lines are the same lines; the ones that name the donut, its frosting, its glaze or
// a topping it does not have are not. What t() answers with a bagel on screen is read here line by line, and what still
// names the donut has to be on a short list, with the reason.

import { afterEach, describe, expect, it } from 'vitest';
import { PLATES, PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import { EN_BAGEL } from '../../src/content/strings/en-bagel.ts';
import { EN, type StrKey } from '../../src/content/strings/en.ts';
import { TR_BAGEL } from '../../src/content/strings/tr-bagel.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { getLocale, getPlate, onLocaleChange, pieceNameKey, plateKeys, plateNameKey, plateWordKey, pseudo, setLocale, setPlate, t, tIn, ticketOrderKey, toppingNameKey, variantNameKey, wordsTurn, zoneNameKey } from '../../src/i18n/index.ts';
import { WORDS } from './tables.ts';

const KEYS = Object.keys(EN) as StrKey[];
const TABLES = [
  { loc: 'en', first: EN as Record<string, string>, second: EN_BAGEL as Record<string, string> },
  { loc: 'tr', first: TR as Record<string, string>, second: TR_BAGEL as Record<string, string> },
] as const;
const placeholders = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Keys only the other plate's tables ask for: with this one on screen nothing looks them up (but its names, on a slot's card and in the question). */
const othersOf = (on: number): Set<StrKey> => {
  const own = new Set([...plateKeys(on), ...PLATES.flatMap((_, p) => [plateNameKey(p), plateWordKey(p)])]);
  return new Set(PLATES.flatMap((_, p) => plateKeys(p)).filter((k) => !own.has(k)));
};

/**
 * What names the donut: itself, its ground (frosting), what is under it (glaze), and the kinds of topping only it has.
 * The Glazier is the machine's name on both plates. Turkish words by their stems, with whatever ending follows; "sır"
 * and "krem" are whole words in others ("sırt", "krem peynir"), "şeker" is what both call a sprinkle.
 */
const DONUT_WORDS = {
  en: /donut|doughnut|frost|\bglaz(?!iers?\b)|\bicing\b|\bjimm|chocolate|confetti|nonpareil|hundreds & thousands|\bpearls?\b|sugar pearl|coconut|rock candy|cereal/i,
  tr: /donut|frosting|krema|glazür|\bsır(?:ı|ın|lı|a|da|dan)?(?!\p{L})|çikolata|konfeti|\binci|hindistan|nöbet şeker|gevre/iu,
} as const;
/** What names the bagel: it has no business on the donut. */
const BAGEL_WORDS = {
  en: /bagel|cream cheese|schmear|\bcrust|sesame|poppy|\bonion|\bgarlic|peppercorn|chilli|caraway/i,
  tr: /bagel|simit|krem peynir|kabuğ|\bkabuk(?!suz)|susam|haşhaş|soğan|sarımsak|karabiber|kimyon/iu,
} as const;

/** Lines that name the donut with a bagel on screen, and why that is right. */
const STILL_DONUT: Readonly<Partial<Record<string, string>>> = {
  'plate.donut.name': 'the name of the other order: the question before a Second Helping offers both',
  'plate.donut.word': 'the same, on a slot\'s card',
  'dlg.secondsPlate': 'that question itself: it names both',
  'title.preparing': 'the title, before any shift is on screen: its words are the donut\'s',
  'ticket.last.line': 'the bagel\'s own ending: Table 7 thinks it ordered the donut',
  'party.banner.line': 'the kitchen\'s own icing, on a banner over the Pass, not off the plate',
  'party.confetti.name': 'paper confetti, for the party',
  'find.pearlEarring.name': 'an earring; its line is the bagel\'s',
  'ach.firstInlet.how': 'a plaque: the wall is one wall, kept from shift to shift, and its plaques are the donut\'s',
  'ach.firstZone.line': 'a plaque',
  'ach.allZones.line': 'a plaque',
  'ach.firstFind.how': 'a plaque',
  'ach.halfway.name': 'a plaque',
  'ach.lastCall.how': 'a plaque',
  'ach.bell.how': 'a plaque',
  'ach.secondHelping.line': 'a plaque',
};
/** And the other way round: lines that name the bagel, or a thing it has, with a donut on screen. */
const STILL_BAGEL: Readonly<Partial<Record<string, string>>> = {
  'plate.bagel.name': 'the name of the other order: the question before a Second Helping offers both',
  'plate.bagel.word': 'the same, on a slot\'s card',
  'dlg.secondsPlate': 'that question itself: it names both',
  'find.seashell.name': 'a seashell, in Turkish the "crust" of the sea',
};

afterEach(() => {
  setLocale('en');
  setPlate(PLATE_DONUT);
});

/** Every line t() can answer with this plate on screen that `words` finds something in, by key. */
function naming(on: number, words: typeof DONUT_WORDS | typeof BAGEL_WORDS): { loc: 'en' | 'tr'; key: string; text: string }[] {
  const others = othersOf(on);
  const out: { loc: 'en' | 'tr'; key: string; text: string }[] = [];
  setPlate(on);
  for (const loc of ['en', 'tr'] as const) {
    setLocale(loc);
    for (const key of KEYS) if (!others.has(key) && words[loc].test(t(key).toLocaleLowerCase(loc))) out.push({ loc, key, text: t(key) });
  }
  return out;
}

describe('the words of the second order', () => {
  it('name the donut, its frosting or its glaze nowhere while a bagel is on screen, but for a few lines that are right', () => {
    const found = naming(PLATE_BAGEL, DONUT_WORDS);
    expect(found.filter((f) => !(f.key in STILL_DONUT)).map((f) => `${f.loc} ${f.key}: ${f.text}`)).toEqual([]);
    // and no exception outlives its line
    const keys = new Set(found.map((f) => f.key));
    expect(Object.keys(STILL_DONUT).filter((k) => !keys.has(k))).toEqual([]);
  });

  it('and the donut\'s words name the bagel nowhere, but in the question that offers it', () => {
    const found = naming(PLATE_DONUT, BAGEL_WORDS);
    expect(found.filter((f) => !(f.key in STILL_BAGEL)).map((f) => `${f.loc} ${f.key}: ${f.text}`)).toEqual([]);
    const keys = new Set(found.map((f) => f.key));
    expect(Object.keys(STILL_BAGEL).filter((k) => !keys.has(k))).toEqual([]);
  });

  it('would have found them: without the second wordings the same reading finds the lines they replace', () => {
    for (const { loc, first, second } of TABLES) {
      const missed = Object.keys(second).filter((k) => !DONUT_WORDS[loc].test(first[k].toLocaleLowerCase(loc)));
      // what is replaced for another reason than a word of the donut's: the order's own lines and stamps, the memo, and
      // jokes and colours that belong to a topping
      const reasons = /^(ticket\.(order\.(note|stamp)|last\.line|tut\.pluck\.note|\w+\.(order|note))|receipt\.(stamp|review\.\d)|milestone\.line\.|cat\.scraper\.unlock\.flavour|cat\.crew\.postCount\.flavour)/;
      expect(missed.filter((k) => !reasons.test(k)).map((k) => `${loc} ${k}: ${first[k]}`)).toEqual([]);
    }
  });

  it('change only lines the first table has, each to something else, with the same placeholders and nothing empty', () => {
    for (const { loc, first, second } of TABLES)
      for (const [key, text] of Object.entries(second)) {
        expect(first[key], `${loc} ${key} is a line of the first table`).toBeDefined();
        expect(text, `${loc} ${key} says something else`).not.toBe(first[key]);
        expect(text.trim(), `${loc} ${key}`).toBe(text);
        expect(text.length, `${loc} ${key}`).toBeGreaterThan(0);
        expect(placeholders(text), `${loc} ${key}`).toEqual(placeholders(first[key]));
        // (a table's own name for a thing is a key of its own, not a second wording)
        expect(PLATES.some((_, p) => plateKeys(p).includes(key as StrKey)), `${loc} ${key}`).toBe(false);
      }
  });

  it('call it a bagel in Turkish too, and never a simit', () => {
    setPlate(PLATE_BAGEL);
    setLocale('tr');
    expect(KEYS.filter((k) => /simit/i.test(t(k)))).toEqual([]);
    expect(t(plateNameKey(PLATE_BAGEL))).toBe('Her şeyli bagel');
  });

  it('print the order as the brief has it, one everything bagel, hold everything, and end it with a line of its own', () => {
    // docs/SPEC.md, "Stretch goals": 'a second order ("one everything bagel, hold everything")'
    const pair = (loc: 'en' | 'tr'): string[] => (['ticket.order.table', 'ticket.order.item', 'ticket.order.note', 'ticket.order.stamp', 'ticket.last.line'] as const).map((k) => tIn(loc, k, undefined, PLATE_BAGEL));
    expect(pair('en')).toEqual(['TABLE 7', '1 EVERYTHING BAGEL', 'HOLD EVERYTHING', 'NOTHING HELD', '"Actually... I think I ordered the donut."']);
    expect(pair('tr')).toEqual(['MASA 7', '1 HER ŞEYLİ BAGEL', 'HİÇBİR ŞEYSİZ', 'HER ŞEYİ VAR', '"Aslında... ben donut istemiştim."']);
  });

  it('go on calling a seed a sprinkle, and one memo says so, once', () => {
    for (const { name, loc, plate, table } of WORDS) {
      if (plate !== PLATE_BAGEL) continue;
      // the counter, the receipt and the shop's lines are the donut's own
      const same: StrKey[] = ['hud.remaining', 'receipt.removed', 'receipt.flavour'];
      for (const k of same) expect(table[k], `${name} ${k}`).toBe((loc === 'en' ? EN : TR)[k]);
      // the memo: the first order's note, which sends to the Handbook's rule 4
      expect(table['ticket.tut.pluck.note'], name).toMatch(loc === 'en' ? /seeds are sprinkles.*rule 4/i : /susam.*şeker.*kural 4/i);
      const said = Object.entries(table).filter(([k, v]) => /^(ticket|hud|hint|cat|receipt)\./.test(k) && (loc === 'en' ? /(seeds?|sesame)\b.*\b(are|count as|is a) .*sprinkle/i : /(susam|tohum).*şeker(den|dir)/i).test(v));
      expect(said.map(([k]) => k), name).toEqual(['ticket.tut.pluck.note']);
    }
  });

  it('ask in each colour order for the piece the zone has: what a row asks of the donut, the bagel asks of its own', () => {
    // (a row names its zone and colour as the donut has them; the same number of the same zone is another piece here)
    for (let i = 0; i < TICKETS.length; i++) {
      const def = TICKETS[i];
      if (def.kind !== 'colour') continue;
      const topping = ZONES[def.zone! - 1].topping;
      const variant = TOPPINGS[topping].variants.findIndex((v) => v.key === def.variant);
      for (const loc of ['en', 'tr'] as const) {
        const order = tIn(loc, ticketOrderKey(i), undefined, PLATE_BAGEL).toLocaleLowerCase(loc);
        const piece = tIn(loc, pieceNameKey(topping, variant, PLATE_BAGEL)).toLocaleLowerCase(loc);
        expect(order.startsWith(`{n} ${piece}`), `${loc} ${def.id}: "${order}" asks for "${piece}"`).toBe(true);
      }
    }
  });
});

describe('the plate on screen', () => {
  it('names zones, kinds, colours and pieces, by the same numbers', () => {
    const names = (): string[] => [zoneNameKey(1), toppingNameKey(0), variantNameKey(0, 1), pieceNameKey(0, 1)];
    expect(names()).toEqual(['zone.classic.name', 'topping.jimmies.name', 'variant.jimmies.orange', 'piece.jimmies.orange']);
    setPlate(PLATE_BAGEL);
    expect(names()).toEqual(['zone.plain.name', 'topping.sesame.name', 'variant.sesame.toasted', 'piece.sesame.toasted']);
    // every name a plate's tables ask for is there, in both languages, and no two zones of a plate share one
    for (let p = 0; p < PLATES.length; p++)
      for (const loc of ['en', 'tr'] as const) {
        for (const k of plateKeys(p)) expect(tIn(loc, k), `${loc} ${k}`).not.toBe(k);
        const zones = ZONES.map((z) => tIn(loc, zoneNameKey(z.id, p)));
        expect(new Set(zones).size).toBe(ZONES.length);
      }
  });

  it('changes the words as a change of language does, in the pseudo-locale too, and tells whoever shows text once', () => {
    let told = 0;
    const off = onLocaleChange(() => told++);
    const turn = wordsTurn();
    expect(t('receipt.left')).toBe(EN['receipt.left']);
    setPlate(PLATE_BAGEL);
    expect([told, wordsTurn() - turn, getPlate()]).toEqual([1, 1, PLATE_BAGEL]);
    expect(t('receipt.left')).toBe(EN_BAGEL['receipt.left']);
    setPlate(PLATE_BAGEL);
    expect(told).toBe(1);
    setLocale('tr');
    expect(t('receipt.left')).toBe(TR_BAGEL['receipt.left']);
    setLocale('pseudo');
    expect(t('receipt.left')).toBe(pseudo(EN_BAGEL['receipt.left']!));
    expect(t('ui.cancel')).toBe(pseudo(EN['ui.cancel']));
    // another language's line leaves the one on screen as it is
    expect(tIn('tr', 'receipt.left')).toBe(TR_BAGEL['receipt.left']);
    expect(tIn('tr', 'receipt.left', undefined, PLATE_DONUT)).toBe(TR['receipt.left']);
    expect([getLocale(), t('receipt.left')]).toEqual(['pseudo', pseudo(EN_BAGEL['receipt.left']!)]);
    setPlate(PLATE_DONUT);
    expect(t('receipt.left')).toBe(pseudo(EN['receipt.left']));
    setLocale('en');
    expect(t('receipt.left')).toBe(EN['receipt.left']);
    expect([told, wordsTurn() - turn]).toEqual([5, 5]);
    off();
  });

  it('is the donut for a card that names no order, and for a number no plate has', () => {
    expect([plateNameKey(), plateNameKey(PLATE_BAGEL), plateNameKey(9)]).toEqual(['plate.donut.name', 'plate.bagel.name', 'plate.donut.name']);
  });
});
