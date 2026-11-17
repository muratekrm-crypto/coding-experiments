import { describe, expect, it } from 'vitest';
import { compactKey, coreKey, fold, trAblative, trCollator, trDative, trLower, trUpper } from '../src/text/turkish';
import { loadVectors } from './helpers';

const vectors = loadVectors();

describe('Turkish casing and folding (shared vectors with the Python pipeline)', () => {
  it.each(vectors.lower!)('trLower(%s) = %s', (raw, expected) => expect(trLower(raw)).toBe(expected));
  it.each(vectors.upper!)('trUpper(%s) = %s', (raw, expected) => expect(trUpper(raw)).toBe(expected));
  it.each(vectors.fold!)('fold(%j) = %j', (raw, expected) => expect(fold(raw)).toBe(expected));
  it.each(vectors.core_key!)('coreKey(%s) = %s', (raw, expected) => expect(coreKey(raw)).toBe(expected));
  it.each(vectors.compact_key!)('compactKey(%s) = %s', (raw, expected) => expect(compactKey(raw)).toBe(expected));

  it('documents why plain toLowerCase is wrong for Turkish', () => {
    expect('ISPARTA'.toLowerCase()).toBe('isparta');
    expect(trLower('ISPARTA')).toBe('ısparta');
    expect('İ'.toLowerCase()).not.toBe('i');
    expect(trLower('İ')).toBe('i');
  });

  it('never alters the stored name', () => {
    const name = 'Kahve Dünyası';
    fold(name);
    expect(name).toBe('Kahve Dünyası');
  });
});

describe('suffixes on floor names', () => {
  it.each([
    ['2. Kat', "2. Kat'a"],
    ['Zemin Kat', "Zemin Kat'a"],
    ['Alt Zemin', "Alt Zemin'e"],
    ['-2 Otopark', "-2 Otopark'a"],
    ['Mezanin', "Mezanin'e"],
    ['Teras', "Teras'a"],
    ['Üst Zemin', "Üst Zemin'e"],
    ['Bodrum', "Bodrum'a"],
    ['Galeri', "Galeri'ye"],
    ['P2', 'P2'],
  ])('dative of %s is %s', (name, expected) => expect(trDative(name)).toBe(expected));

  it.each([
    ['Zemin Kat', "Zemin Kat'tan"],
    ['Alt Zemin', "Alt Zemin'den"],
    ['Teras', "Teras'tan"],
  ])('ablative of %s is %s', (name, expected) => expect(trAblative(name)).toBe(expected));
});

describe('Turkish alphabetical order', () => {
  it('sorts ç after c, ı before i, ş after s', () => {
    const words = ['şeker', 'saat', 'ısı', 'iz', 'çay', 'cam', 'zil', 'öz', 'oda'];
    expect([...words].sort(trCollator.compare)).toEqual(['cam', 'çay', 'ısı', 'iz', 'oda', 'öz', 'saat', 'şeker', 'zil']);
  });
});
