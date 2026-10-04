import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { catalogs, flattenKeys } from '@nexus/shared/i18n';
import { describe, expect, it } from 'vitest';

/*
 * Every literal translation key used by the web app must exist in the English
 * catalog (the Turkish catalog's completeness is checked in @nexus/shared), so a typo
 * or a forgotten key fails CI instead of showing a raw key to users.
 */

const SRC = join(__dirname, '../src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const re = /\bt\(\s*'([a-zA-Z][\w]*(?:\.[\w]+)+)'/g;
  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(re)) keys.set(m[1] as string, file);
  }
  return keys;
}

describe('web translations', () => {
  it('every literal key used in the UI exists in the catalogs', () => {
    const known = new Set(flattenKeys(catalogs.en));
    const missing = [...usedKeys()]
      .filter(([key]) => !known.has(key))
      .map(([key, file]) => `${key} (${file.slice(SRC.length + 1)})`);
    expect(missing).toEqual([]);
  });

  it('the Turkish catalog has every English key', () => {
    const tr = new Set(flattenKeys(catalogs.tr));
    expect(flattenKeys(catalogs.en).filter((k) => !tr.has(k))).toEqual([]);
  });
});
