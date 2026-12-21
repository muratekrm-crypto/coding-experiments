import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CREDITS, CREDIT_GROUPS } from '../../src/content/credits.ts';
import { STAT_DEFAULTS, STAT_KEYS, STAT_UNITS } from '../../src/content/stats.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { PATTERNS } from '../../src/render/pattern.ts';
import { ZONES } from '../../src/content/zones.ts';

describe('content tables', () => {
  it('has ten zones whose shares sum to one and whose values rise', () => {
    expect(ZONES.length).toBe(10);
    expect(ZONES.reduce((a, z) => a + z.share, 0)).toBeCloseTo(1, 12);
    for (let i = 1; i < ZONES.length; i++) expect(ZONES[i].valueMc).toBeGreaterThan(ZONES[i - 1].valueMc);
    ZONES.forEach((z, i) => expect(z.id).toBe(i + 1));
  });

  it('gives every topping three to six variants with distinct colour-blind patterns', () => {
    for (const z of ZONES) {
      const t = TOPPINGS[z.topping];
      expect(t).toBeDefined();
      expect(t.variants.length).toBeGreaterThanOrEqual(3);
      expect(t.variants.length).toBeLessThanOrEqual(6);
      expect(new Set(t.variants.map((v) => v.pattern)).size).toBe(t.variants.length);
      expect(new Set(t.variants.map((v) => v.key)).size).toBe(t.variants.length);
      for (const v of t.variants) {
        // a pattern of the table (src/render/pattern.ts); the one along the length only on long pieces, since
        // on a round or flat one it reads as a half (M6-13)
        expect(PATTERNS[v.pattern], `${t.id} ${v.key}`).toBeDefined();
        if (!PATTERNS[v.pattern].round) expect(t.shape, `${t.id} ${v.key}`).toBe('jimmy');
        expect(v.safeColor, `${t.id} ${v.key}`).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });

  it('fits every topping and popping candy into the four bits the field keys its draws with', () => {
    // src/render/field.ts keys a draw (lod << 4) | model, and popping candy's model follows the toppings'
    expect(TOPPINGS.length + 1).toBeLessThanOrEqual(16);
  });

  it('gives every stat a unit', () => {
    for (const k of STAT_KEYS) {
      expect(STAT_UNITS[k]).toBeDefined();
      expect(Number.isFinite(STAT_DEFAULTS[k])).toBe(true);
    }
  });

  it('credits every package the game is built with, with the licence the package declares', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const used = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
    const credited = new Set(CREDITS.flatMap((c) => c.packages));
    for (const name of used) expect(credited.has(name), name).toBe(true);
    for (const c of CREDITS) {
      expect(CREDIT_GROUPS).toContain(c.group);
      // the line's own package (its first) says which licence it is under
      const own = JSON.parse(readFileSync(`node_modules/${c.packages[0]}/package.json`, 'utf8')) as { license?: string };
      expect(own.license, c.name).toBe(c.licence);
      for (const p of c.packages) expect(used, `${c.name}: ${p}`).toContain(p);
    }
  });

  it('lists every package in docs/CREDITS.md, at the exact version it is pinned to, with the licence the package declares (DEL-009, TECH-003)', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const pinned: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };
    const doc = readFileSync('docs/CREDITS.md', 'utf8');
    // the packages' tables: | `name` | version | licence | used for |
    const rows = new Map([...doc.matchAll(/^\| `([^`]+)` \| ([^|]+?) \| ([^|]+?) \| [^|]+ \|$/gm)].map((m) => [m[1], { version: m[2], licence: m[3] }]));
    expect([...rows.keys()].sort()).toEqual(Object.keys(pinned).sort());
    for (const [name, version] of Object.entries(pinned)) {
      // pinned exactly, and installed at that version
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
      const own = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8')) as { version: string; license?: string };
      expect(own.version, name).toBe(version);
      expect(rows.get(name), name).toEqual({ version, licence: own.license });
    }
    // each typeface's copyright line, as the first line of its package's licence file gives it (once for each font file)
    for (const name of Object.keys(pinned).filter((n) => n.startsWith('@fontsource/'))) {
      const first = readFileSync(`node_modules/${name}/LICENSE`, 'utf8').split('\n')[0];
      for (const notice of new Set(first.split(/\s+\S+\.ttf:\s+/).map((s) => s.trim()))) expect(doc, name).toContain(notice);
    }
  });
});
