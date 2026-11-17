import { describe, expect, it } from 'vitest';
import { PlaceSearch, editDistance } from '../src/search/index';
import { fakePlace, loadDemoPack } from './helpers';

const pack = loadDemoPack();
const search = new PlaceSearch(pack.places, pack.levels);
const names = (query: string, limit = 8) => search.search(query, { limit }).map((r) => r.place.name?.tr);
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
    expect(wc.length).toBe(24);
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
