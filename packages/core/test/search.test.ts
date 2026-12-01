import { describe, expect, it } from 'vitest';
// The names the app displays, read from the app itself: what the screen calls
// a kind of shop has to be typable, and this is the only way to hold search to
// that when a label is added or reworded.
import { CATEGORY_LABEL, FACILITY_LABEL, GROUP_LABEL, categoryLabel } from '../../../apps/web/lib/labels';
import { PlaceSearch, editDistance, isTypoOf } from '../src/search/index';
import { trLower, trUpper } from '../src/text/turkish';
import { fakePlace, loadDemoPack } from './helpers';

const pack = loadDemoPack();
const search = new PlaceSearch(pack.places, pack.levels);
/** The index as the app builds it: with its label tables and the entries that have no position. */
const appSearch = new PlaceSearch(pack.places, pack.levels, {
  categoryLabels: CATEGORY_LABEL,
  facilityLabels: FACILITY_LABEL,
  groupLabels: GROUP_LABEL,
  unplaced: pack.directory_unmatched,
});
const names = (query: string, limit = 8) => search.search(query, { limit }).map((r) => r.place.name?.tr);
const allNames = (query: string) => search.search(query).map((r) => r.place.name?.tr);
const facilities = (query: string) => new Set(search.search(query).map((r) => r.place.facility));

describe('store search', () => {
  it('is case- and accent-insensitive with correct Turkish casing (the brief\'s example)', () => {
    const s = new PlaceSearch([fakePlace('Kahve Dünyası', { category: 'coffee' }), fakePlace('Dünya Kitap')]);
    for (const q of ['kahve dunyasi', 'KAHVE DÜNYASI', 'Kahve Dünyası', 'KAHVE DUNYASI', 'kahve dünyasi']) {
      expect(s.search(q)[0]?.place.name?.tr).toBe('Kahve Dünyası');
    }
  });

  it.each([
    ['kahve limani', 'Kahve Limanı'],
    ['KAHVE LİMANI', 'Kahve Limanı'],
    ['isilti', 'Işıltı Kozmetik'],
    ['IŞILTI', 'Işıltı Kozmetik'],
    ['ipek', 'İpek Ev Tekstili'],
    ['İPEK', 'İpek Ev Tekstili'],
    ['seker cocuk', 'Şeker Çocuk'],
    ['cinaralti', 'Çınaraltı Kitabevi'],
    ['gokkusagi', 'Gökkuşağı Oyuncak'],
    ['unlu ayakkabi', 'Ünlü Ayakkabı'],
    ['ozturk', 'Öztürk Erkek Giyim'],
  ])('%s finds %s', (query, expected) => expect(names(query)[0]).toBe(expected));

  it('treats "&" and "ve" as the same word', () => {
    expect(names('tuz ve biber')[0]).toBe('Tuz & Biber Lokantası');
    expect(names('tuz & biber')[0]).toBe('Tuz & Biber Lokantası');
    expect(names('gozleme ve ayran')[0]).toBe('Gözleme & Ayran');
  });

  it('tolerates typos', () => {
    expect(names('kahve limnai')[0]).toBe('Kahve Limanı'); // swapped letters
    expect(names('cinaralti kitabvi')[0]).toBe('Çınaraltı Kitabevi'); // missing letter
    expect(names('gokusagi')[0]).toBe('Gökkuşağı Oyuncak'); // missing letter
    expect(names('yakamos')[0]).toBe('Yakamoz Kuyumculuk'); // wrong letter
  });

  it('does not match on a typo in a very short word', () => {
    expect(editDistance('ada', 'oda', 0)).toBeGreaterThan(0);
    expect(names('oda')).not.toContain('Ada Optik');
  });

  it('matches while the user is still typing', () => {
    expect(names('kah')).toContain('Kahve Limanı');
    expect(names('eczan')).toContain('Demo Eczanesi');
  });

  it('finds a shop by its unit number', () => {
    expect(names('Z-10')[0]).toBe('Kahve Limanı');
    expect(names('z10')[0]).toBe('Kahve Limanı');
    expect(names('FC-3')[0]).toBe('Pizza Fırını Demo');
  });

  it('finds shops by what they sell, in Turkish and English', () => {
    expect(names('kitap')).toContain('Çınaraltı Kitabevi');
    expect(names('books')).toContain('Çınaraltı Kitabevi');
    expect(names('ayakkabı')).toContain('Ünlü Ayakkabı');
    expect(names('shoes')).toContain('Ünlü Ayakkabı');
    expect(names('sinema')).toContain('Sinema Demo');
    expect(names('eczane')).toContain('Demo Eczanesi');
    expect(names('pharmacy')).toContain('Demo Eczanesi');
  });

  it('returns nothing for nonsense rather than a guess', () => {
    expect(names('qqqqzzzz')).toEqual([]);
    expect(names('')).toEqual([]);
  });
});

describe('facility synonyms', () => {
  it.each([
    ['WC', 'wc_male'], ['wc', 'wc_female'], ['tuvalet', 'wc_male'], ['Tuvalet', 'wc_accessible'], ['lavabo', 'wc_female'],
    ['toilet', 'wc_male'], ['restroom', 'wc_female'],
    ['asansör', 'elevator'], ['asansor', 'elevator'], ['lift', 'elevator'], ['elevator', 'elevator'],
    ['yürüyen merdiven', 'escalator'], ['yuruyen merdiven', 'escalator'], ['escalator', 'escalator'],
    ['çıkış', 'entrance'], ['cikis', 'entrance'], ['kapı', 'entrance'], ['exit', 'entrance'],
    ['mescit', 'prayer'], ['prayer room', 'prayer'], ['otopark', 'parking'], ['parking', 'parking'],
    ['atm', 'atm'], ['bankamatik', 'atm'], ['danışma', 'info'], ['information', 'info'],
    ['ilk yardım', 'first_aid'], ['first aid', 'first_aid'], ['bebek bakım', 'baby_care'], ['baby care', 'baby_care'],
    ['taksi', 'taxi'], ['metro', 'metro'], ['şarj', 'ev_charging'], ['çocuk oyun alanı', 'play_area'],
    ['yürüyen bant', 'travelator'], ['rampa', 'ramp'], ['merdiven', 'stairs'],
  ])('"%s" finds %s', (query, facility) => expect(facilities(query)).toContain(facility));

  it('"yürüyen merdiven" means escalators, not stairs', () => {
    const found = facilities('yürüyen merdiven');
    expect(found).toContain('escalator');
    expect(found).not.toContain('stairs');
  });

  it('"engelli wc" narrows to accessible toilets', () => {
    const found = search.search('engelli wc');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((r) => r.place.facility === 'wc_accessible')).toBe(true);
  });

  it('quick chips list every matching facility, nearest floor first', () => {
    const wc = search.byConcept('wc', { level: 1 });
    expect(wc.length).toBe(25); // 8 men, 8 women, 8 accessible, and the family restroom on the ground floor
    expect(wc[0]!.place.level).toBe(1);
    const food = search.byConcept('food');
    expect(food.length).toBeGreaterThanOrEqual(15);
    expect(search.byConcept('entrance').map((r) => r.place.gate_label)).toEqual(
      expect.arrayContaining(['Kapı 1', 'Kapı 2', 'Kapı 3', 'Kapı 4', 'Metro Bağlantısı']),
    );
  });

  it('a facility word inside a shop name still finds the shop', () => {
    expect(names('kafe')).toContain('Kule Kitap Kafe');
    expect(names('spor')).toEqual(expect.arrayContaining(['Poyraz Spor', 'Demo Spor Salonu']));
  });
});

describe('every store name, however it is typed', () => {
  const tenants = pack.places.filter((p) => p.kind === 'tenant');
  const ascii = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/İ/g, 'I');

  it('finds each of the 73 stores first, in upper and lower case, without accents and decomposed', () => {
    expect(tenants.length).toBe(73);
    for (const place of tenants) {
      const name = place.name!.tr!;
      const spellings = [name, trUpper(name), trLower(name), name.toUpperCase(), name.toLowerCase(), ascii(name), ascii(name).toUpperCase(), name.normalize('NFD')];
      for (const typed of spellings) {
        expect(search.search(typed)[0]?.place.name?.tr, `"${typed}"`).toBe(name);
      }
    }
  });
});

describe('category names as the app displays them', () => {
  it('finds every place by the category name shown for it, in Turkish and in English', () => {
    let checked = 0;
    for (const place of pack.places) {
      const label = categoryLabel(place);
      for (const lang of ['tr', 'en'] as const) {
        const typed = label[lang]!;
        const found = appSearch.search(typed).some((r) => r.place.id === place.id);
        expect(found, `"${typed}" should find ${place.name?.tr} (${place.facility ?? place.category})`).toBe(true);
        checked++;
      }
    }
    expect(checked).toBe(pack.places.length * 2);
  });

  it('the labels the audit could not find now find their shops', () => {
    const found = (typed: string) => appSearch.search(typed).map((r) => r.place.name?.tr);
    expect(found('Bookshop')).toContain('Çınaraltı Kitabevi');
    expect(found("Women's clothing")).toEqual(['Çağla Kadın Giyim']);
    expect(found("Men's clothing")).toEqual(['Öztürk Erkek Giyim']);
    expect(found("Children's clothing")).toEqual(['Şeker Çocuk']);
    expect(found('Mobile phones')).toContain('Deniz Telefon');
    expect(found('Tea house')).toContain('Nar Çay Evi');
    expect(found('Fishmonger')).toContain('Balıkçı Barınağı');
    expect(found('Pet shop')).toContain('Pati Dünyası');
    expect(found('Seyahat acentesi')).toContain('Gezgin Seyahat');
    expect(found('Müzik aletleri')).toContain('Müzik Kutusu');
    expect(found('Balık restoranı')).toContain('Ege Sofrası Balık');
    expect(found('Eğlence merkezi')).toContain('Eğlence Dünyası Demo');
    expect(found('Telefon aksesuarı')).toContain('Kılıf Köşesi');
    expect(found('Güzellik salonu').length).toBe(2);
    expect(found('Toplu taşıma bağlantısı')).toContain('Metro Bağlantısı');
    expect(found('Food & drink').length).toBeGreaterThanOrEqual(17);
  });

  it.each([
    ['with the app\'s label table', { categoryLabels: CATEGORY_LABEL }],
    ['with the built-in word lists alone', {}],
  ])('finds a shop of every category by both of its labels — %s', (_title, options) => {
    const categories = Object.keys(CATEGORY_LABEL);
    expect(categories.length).toBeGreaterThanOrEqual(65);
    const index = new PlaceSearch(categories.map((category) => fakePlace(`Xyzzy ${category}`, { id: category, category })), options);
    for (const category of categories) {
      for (const lang of ['tr', 'en'] as const) {
        const typed = CATEGORY_LABEL[category]![lang]!;
        expect(index.search(typed).map((r) => r.place.id), `"${typed}"`).toContain(category);
      }
    }
  });

  it('takes its options as the second or the third argument', () => {
    const place = fakePlace('Xyzzy', { category: 'zzz-unknown' });
    const labels = { 'zzz-unknown': { tr: 'Şemsiyeci', en: 'Umbrella maker' } };
    expect(new PlaceSearch([place]).search('umbrella maker')).toEqual([]);
    expect(new PlaceSearch([place], { categoryLabels: labels }).search('umbrella maker')).toHaveLength(1);
    expect(new PlaceSearch([place], [], { categoryLabels: labels }).search('şemsiyeci')).toHaveLength(1);
  });
});

describe('typing errors', () => {
  it.each([
    ['tuvalte', 'tuvalet'], // two letters swapped
    ['tuvlet', 'tuvalet'], // a letter missing
    ['lavobo', 'lavabo'], // a wrong letter
    ['elevater', 'elevator'],
    ['eczne', 'eczane'],
    ['kuymcu', 'kuyumcu'],
    ['resturan', 'restoran'],
    ['asansr', 'asansör'],
    ['eskalator', 'escalator'],
    ['yürüyen merdivn', 'yürüyen merdiven'],
  ])('"%s" finds what "%s" finds', (typed, meant) => {
    const ids = (query: string) => search.search(query).map((r) => r.place.id).sort();
    expect(ids(meant).length).toBeGreaterThan(0);
    expect(ids(typed)).toEqual(ids(meant));
  });

  it('still forgives a slip in a store name (the cases the audit confirmed)', () => {
    expect(allNames('KAHVE LİMNAI')).toEqual(['Kahve Limanı']);
    expect(allNames('khve limani')).toEqual(['Kahve Limanı']);
    expect(allNames('sinma')).toEqual(['Sinema Demo']);
  });

  it('forgives more in a long word than in a short one, and nothing in a very short one', () => {
    // 4 letters: a letter missing, one too many, or two swapped — never a wrong letter
    expect(isTypoOf('khve', 'kahve')).toBe(true);
    expect(isTypoOf('kahe', 'kahve')).toBe(true);
    expect(isTypoOf('kpai', 'kapi')).toBe(true);
    expect(isTypoOf('kapi', 'kati')).toBe(false);
    expect(isTypoOf('cafe', 'care')).toBe(false);
    expect(isTypoOf('park', 'sark')).toBe(false);
    expect(isTypoOf('taxi', 'tami')).toBe(false);
    // up to 3 letters: nothing
    expect(isTypoOf('oda', 'ada')).toBe(false);
    expect(isTypoOf('wc', 'wcc')).toBe(false);
    // 5 to 8 letters: one slip of any kind, 9 or more: two
    expect(isTypoOf('lavobo', 'lavabo')).toBe(true);
    expect(isTypoOf('lovobo', 'lavabo')).toBe(false);
    expect(isTypoOf('kuyumculk', 'kuyumculuk')).toBe(true); // 9 letters, one slip
    expect(isTypoOf('kuymculukk', 'kuyumculuk')).toBe(true); // 10 letters, two slips
    expect(isTypoOf('kuymculk', 'kuyumculuk')).toBe(false); // 8 letters, two slips
    // the first letter has to be right
    expect(isTypoOf('yapim', 'kapim')).toBe(false);
    // the word itself is not a typing error of itself
    expect(isTypoOf('kahve', 'kahve')).toBe(false);
  });

  it('does not take a real word for a mistyped one', () => {
    // "takı" is jewellery; it is one letter short of "taksi".
    expect(allNames('takı')).toEqual(['Yakamoz Kuyumculuk']);
    expect(allNames('taksi')).toEqual(['Taksi Durağı']);
  });
});

describe('words that used to find the wrong thing', () => {
  it('"kapı" finds the gates, and nothing that merely looks like the word', () => {
    const found = search.search('kapı');
    // the four gates first, then the transit link, then the one place named after a gate
    expect(found.map((r) => r.place.name?.tr)).toEqual(['Kapı 1', 'Kapı 2', 'Kapı 3', 'Kapı 4', 'Metro Bağlantısı', 'Rampa (Kapı 4)']);
    expect(found.slice(0, 5).every((r) => r.place.kind === 'entrance')).toBe(true);
    for (const wrong of ['WC (Kadın)', 'Mescit (Kadın)', 'Kayıp Eşya', 'Yemek Katı', 'Usta Yapı Market']) {
      expect(allNames('kapı')).not.toContain(wrong);
      expect(appSearch.search('kapı').map((r) => r.place.name?.tr)).not.toContain(wrong);
    }
  });

  it('"park" finds the parking zones first, and no delicatessen', () => {
    const found = allNames('park');
    expect(found.slice(0, 2)).toEqual(['P2 – A', 'P2 – B']);
    expect(found).not.toContain('Zeytin Dalı Şarküteri');
    expect(search.search('park').every((r) => r.matched.includes('parking'))).toBe(true);
    // the same for the full word, although a pay station is called "Otopark …"
    expect(allNames('otopark').slice(0, 2)).toEqual(['P2 – A', 'P2 – B']);
    expect(search.byConcept('parking').slice(0, 2).map((r) => r.place.name?.tr)).toEqual(['P2 – A', 'P2 – B']);
  });

  it('"cafe" finds cafés and other places to eat, not the baby care room', () => {
    const found = search.search('cafe');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((r) => r.place.group === 'food' || r.place.facility === 'food_court')).toBe(true);
    expect(found[0]!.place.category).toMatch(/^(cafe|coffee)$/);
    expect(allNames('cafe')).not.toContain('Bebek Bakım Odası');
    expect(search.search('Café').map((r) => r.place.id)).toEqual(found.map((r) => r.place.id));
  });

  it('"taxi" finds the taxi stand and nothing else', () => {
    expect(allNames('taxi')).toEqual(['Taksi Durağı']);
  });

  it('"men" does not find the women\'s toilets', () => {
    const found = search.search('men');
    expect(found.some((r) => r.place.facility === 'wc_male')).toBe(true);
    expect(found.some((r) => r.place.facility === 'wc_female')).toBe(false);
  });

  it.each([
    ['WC', 'tuvalet'], ['tuvalet', 'lavabo'], ['asansör', 'lift'], ['lift', 'elevator'],
    ['yürüyen merdiven', 'escalator'], ['çıkış', 'exit'], ['mescit', 'prayer room'], ['otopark', 'parking'],
  ])('the brief\'s synonyms "%s" and "%s" find the same facilities', (a, b) => {
    const ids = (query: string) => search.search(query).filter((r) => r.matched.length > 0).map((r) => r.place.id).sort();
    expect(ids(a).length).toBeGreaterThan(0);
    expect(ids(a)).toEqual(ids(b));
  });

  it('"kapı" belongs with "çıkış" and "exit": the gates and the transit link', () => {
    for (const typed of ['çıkış', 'kapı', 'exit']) {
      const gates = search.search(typed).filter((r) => r.matched.includes('entrance')).map((r) => r.place.gate_label);
      expect(gates.sort()).toEqual(['Kapı 1', 'Kapı 2', 'Kapı 3', 'Kapı 4', 'Metro Bağlantısı']);
    }
  });
});

describe('stores on a floor without a plan', () => {
  it('are not in the ordinary results: they have no position', () => {
    expect(appSearch.search('Teras Kafe Demo').map((r) => r.place.name?.tr)).not.toContain('Teras Kafe Demo');
    expect(appSearch.search('T-01')).toEqual([]);
  });

  it('are found by name, unit number and kind, flagged as unplaced', () => {
    const byName = appSearch.searchUnplaced('teras kafe demo');
    expect(byName).toHaveLength(1);
    expect(byName[0]).toMatchObject({ unplaced: true, entry: { name: 'Teras Kafe Demo', unit_number: 'T-01', level_label: 'Teras', level_ordinal: 3 } });
    expect(byName[0]!.entry.reason).toMatch(/Kat planı/);
    expect(appSearch.searchUnplaced('T-01').map((r) => r.entry.name)).toEqual(['Teras Kafe Demo']);
    expect(appSearch.searchUnplaced('t01').map((r) => r.entry.name)).toEqual(['Teras Kafe Demo']);
    expect(appSearch.searchUnplaced('GÜN BATIMI')[0]!.entry.name).toBe('Gün Batımı Restoran');
    expect(appSearch.searchUnplaced('gun batmi')[0]!.entry.name).toBe('Gün Batımı Restoran'); // a letter missing
    expect(appSearch.searchUnplaced('sinema').map((r) => r.entry.name)).toEqual(['Açık Hava Sineması']);
    expect(appSearch.searchUnplaced('Cinema').map((r) => r.entry.name)).toEqual(['Açık Hava Sineması']);
    expect(appSearch.searchUnplaced('qqqqzzzz')).toEqual([]);
  });

  it('answer to the food chip when shops of their kind are places to eat in this mall', () => {
    expect(appSearch.unplacedByConcept('food').map((r) => r.entry.name).sort()).toEqual(['Gün Batımı Restoran', 'Teras Kafe Demo']);
    expect(appSearch.searchUnplaced('yemek').map((r) => r.entry.name).sort()).toEqual(['Gün Batımı Restoran', 'Teras Kafe Demo']);
    expect(appSearch.unplacedByConcept('wc')).toEqual([]);
  });

  it('an index built without them simply has none', () => {
    expect(search.searchUnplaced('teras')).toEqual([]);
    expect(search.unplacedByConcept('food')).toEqual([]);
  });
});

describe('ranking', () => {
  it('prefers the current floor among equal matches', () => {
    const onTwo = search.search('asansör', { level: 2 });
    expect(onTwo[0]!.place.level).toBe(2);
    const onParking = search.search('asansör', { level: -2 });
    expect(onParking[0]!.place.level).toBe(-2);
  });

  it('puts an exact name before a partial one', () => {
    const s = new PlaceSearch([fakePlace('Demo Market Plus'), fakePlace('Demo')]);
    expect(s.search('demo')[0]!.place.name?.tr).toBe('Demo');
  });
});

describe('emergency exits the mall publishes', () => {
  const exits = pack.places.filter((p) => p.facility === 'emergency_exit');

  it('are in the sample pack, shown but not routable', () => {
    expect(exits.map((p) => p.level).sort()).toEqual([1, 2]);
    for (const place of exits) {
      expect(place.nodes).toEqual([]);
      expect(place.routable).toBe(false);
      expect(place.published_in).toBeTruthy();
    }
  });

  it('are found by their own words, in both languages', () => {
    for (const query of ['acil çıkış', 'ACİL ÇIKIŞ', 'acil cikis', 'yangın çıkışı', 'emergency exit', 'fire exit']) {
      const found = search.search(query).map((r) => r.place.facility);
      expect(found.slice(0, 2), query).toEqual(['emergency_exit', 'emergency_exit']);
    }
  });

  it('never answer to the Exits chip, and come after every real gate for "çıkış"', () => {
    expect(search.byConcept('entrance').some((r) => r.place.facility === 'emergency_exit')).toBe(false);
    for (const query of ['çıkış', 'exit', 'kapı']) {
      const kinds = search.search(query, { limit: 50 }).map((r) => r.place.facility);
      const firstExit = kinds.indexOf('emergency_exit');
      const lastGate = Math.max(kinds.lastIndexOf('entrance'), kinds.lastIndexOf('transit_link'));
      expect(lastGate, query).toBeGreaterThanOrEqual(0);
      if (firstExit !== -1) expect(firstExit, query).toBeGreaterThan(lastGate);
    }
  });
});

describe('family restroom', () => {
  it('is on the sample venue, and answers to the toilet and the baby-care words', () => {
    const family = pack.places.filter((p) => p.facility === 'wc_family');
    expect(family.map((p) => [p.name?.tr, p.level])).toEqual([['Aile WC', 0]]);
    expect(family[0]!.nodes.length).toBeGreaterThan(0);
    for (const query of ['aile wc', 'Aile tuvaleti', 'family toilet']) {
      expect(search.search(query, { limit: 5 }).map((r) => r.place.facility), query).toContain('wc_family');
    }
    expect(search.byConcept('wc').some((r) => r.place.facility === 'wc_family')).toBe(true);
    expect(search.byConcept('baby_care').some((r) => r.place.facility === 'wc_family')).toBe(true);
  });
});

describe('a floor named in the query', () => {
  const levelOf = (ordinal: number) => pack.levels.find((l) => l.ordinal === ordinal)!.label.tr;

  it('"acil çıkış 1. kat" finds the exit on that floor, and only that one', () => {
    const found = appSearch.search('acil çıkış 1. kat');
    expect(found).toHaveLength(1);
    expect(found[0]!.place.facility).toBe('emergency_exit');
    expect(found[0]!.place.level).toBe(1);
    expect(appSearch.search('emergency exit 2. Kat').map((r) => r.place.level)).toEqual([2]);
  });

  it('a facility word and a floor: only that floor is listed', () => {
    for (const ordinal of [-1, 0, 1, 2]) {
      const found = appSearch.search(`wc ${levelOf(ordinal)}`);
      expect(found.length, levelOf(ordinal)).toBeGreaterThan(0);
      expect([...new Set(found.map((r) => r.place.level))], levelOf(ordinal)).toEqual([ordinal]);
      // the same toilets as the chip lists for that floor
      const onFloor = appSearch.byConcept('wc').filter((r) => r.place.level === ordinal);
      expect(found.map((r) => r.place.id).sort()).toEqual(onFloor.map((r) => r.place.id).sort());
    }
  });

  it('the floor may come first, in any case, with or without the dot', () => {
    const expected = appSearch.search('asansör 2. kat').map((r) => r.place.id).sort();
    expect(expected.length).toBeGreaterThan(0);
    for (const query of ['2. Kat asansör', '2 KAT ASANSÖR', 'asansor 2 kat', 'lift 2. kat']) {
      expect(appSearch.search(query).map((r) => r.place.id).sort(), query).toEqual(expected);
    }
  });

  it('a store is found on its floor and not on another', () => {
    expect(appSearch.search('sinema 2. kat').map((r) => r.place.name?.tr)).toEqual(['Sinema Demo']);
    expect(appSearch.search('sinema 1. kat')).toEqual([]);
    expect(appSearch.search('eczane alt zemin').every((r) => r.place.level === -1)).toBe(true);
  });

  it('an escalator is found from either of its floors', () => {
    const up = pack.places.find((p) => p.facility === 'escalator' && p.from_level === -1 && p.to_level === 0)!;
    expect(appSearch.search('yürüyen merdiven alt zemin').map((r) => r.place.id)).toContain(up.id);
    expect(appSearch.search('yürüyen merdiven zemin kat').map((r) => r.place.id)).toContain(up.id);
    expect(appSearch.search('yürüyen merdiven 2. kat').map((r) => r.place.id)).not.toContain(up.id);
  });

  it('changes nothing for a query that was found as written', () => {
    // A shop whose name contains the words of a floor is still found by them.
    const places = [fakePlace('Zemin Kat Kitabevi', { id: 'a', level: 2 }), fakePlace('Kitap Köşesi', { id: 'b', level: 0, category: 'books' })];
    const index = new PlaceSearch(places, pack.levels);
    expect(index.search('zemin kat kitabevi').map((r) => r.place.id)).toEqual(['a']);
    // The name of a floor alone, a single-word floor name and a short label are not filters.
    expect(appSearch.search('2. kat')).toEqual(search.search('2. kat'));
    expect(appSearch.search('teras kafe').length).toBe(appSearch.search('kafe teras').length);
    for (const store of pack.places.filter((p) => p.kind === 'tenant').slice(0, 25)) {
      const name = store.name!.tr ?? '';
      expect(appSearch.search(name)[0]!.place.id, name).toBe(store.id);
    }
  });

  it('a store on a floor without a plan is found with that floor too', () => {
    const terrace = pack.directory_unmatched[0]!;
    const index = new PlaceSearch(pack.places, [...pack.levels, { ordinal: 9, label: { tr: 'Çatı Katı', en: 'Çatı Katı' }, short: 'Ç', plan_status: 'in_progress', id: null }], {
      unplaced: [{ ...terrace, level_ordinal: 9 }],
    });
    expect(index.searchUnplaced(`${terrace.name} çatı katı`).map((r) => r.entry.name)).toEqual([terrace.name]);
    expect(index.searchUnplaced(`${terrace.name} 2. kat`)).toEqual([]);
  });
});
