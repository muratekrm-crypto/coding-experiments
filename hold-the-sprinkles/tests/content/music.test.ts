// The jukebox's moods (src/content/music.ts): the brief's three (Morning Shift,
// Lunch Rush, Closing Time), each a band the rules can play, at the brief's
// tempo, named in both languages; the jukebox and the settings offer Off and
// the three, and a stored choice with no row (a save from a later version)
// plays (and shows) the first mood.

import { describe, expect, it } from 'vitest';
import { MOODS, choiceNameKey, moodFor, musicChoices, nextChoice, shownChoice, type LayerId } from '../../src/content/music.ts';
import { ZONES } from '../../src/content/zones.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import type { MusicMood } from '../../src/platform/settings.ts';
import { SETTING_SECTIONS } from '../../src/ui/settings.ts';

const en = EN as Record<string, string>;
const tr = TR as Record<string, string>;
/** Every value the settings may hold for the music (src/platform/settings.ts). */
const STORED: readonly MusicMood[] = ['off', 'morning', 'lunch', 'closing'];
const PARTS: readonly LayerId[] = ['keys', 'bass', 'brushes', 'walk', 'vibes', 'kit'];

describe('music moods', () => {
  it('the three moods of the brief ship, in its order, each a value the settings can hold, and every value the settings hold has a row', () => {
    expect(MOODS.map((m) => m.id)).toEqual(['morning', 'lunch', 'closing']);
    for (const m of MOODS) expect(STORED).toContain(m.id);
    for (const v of STORED) if (v !== 'off') expect(MOODS.find((m) => m.id === v), v).toBeDefined();
  });

  it('each mood has a key, a tempo and a register of its own', () => {
    expect(new Set(MOODS.map((m) => `${m.tonic % 12} ${m.scale.join(',')}`)).size).toBe(MOODS.length);
    expect(new Set(MOODS.map((m) => m.bpm)).size).toBe(MOODS.length);
    expect(new Set(MOODS.map((m) => m.feel.keysTop)).size).toBe(MOODS.length);
  });

  for (const m of MOODS) {
    describe(m.id, () => {
      it('plays at 70 to 84 beats a minute, swung no further than triplets, in a key in the piano octave', () => {
        expect(m.bpm).toBeGreaterThanOrEqual(70);
        expect(m.bpm).toBeLessThanOrEqual(84);
        expect(m.swing).toBeGreaterThanOrEqual(0.5);
        expect(m.swing).toBeLessThanOrEqual(2 / 3);
        expect(m.tonic).toBeGreaterThanOrEqual(48);
        expect(m.tonic).toBeLessThan(60);
      });

      it('has a scale of seven notes from its tonic, a register in the piano, and a touch given as chances', () => {
        expect(m.scale.length).toBe(7);
        expect(m.scale[0]).toBe(0);
        for (let i = 1; i < 7; i++) {
          expect(m.scale[i] - m.scale[i - 1]).toBeGreaterThanOrEqual(1);
          expect(m.scale[i] - m.scale[i - 1]).toBeLessThanOrEqual(2);
        }
        expect(m.scale[6]).toBeLessThan(12);
        // the top voice in the middle of the piano's range (D3 to G5): voicings fit above and below it
        expect(m.feel.keysTop).toBeGreaterThanOrEqual(64);
        expect(m.feel.keysTop).toBeLessThanOrEqual(76);
        for (const k of ['pickup', 'approach', 'skip', 'ghost', 'ghostOne', 'fill'] as const) {
          expect(m.feel[k], k).toBeGreaterThanOrEqual(0);
          expect(m.feel[k], k).toBeLessThan(1);
        }
        expect(m.vibes.triplets).toBeGreaterThan(0);
        expect(Math.abs(m.vibes.busy)).toBeLessThanOrEqual(2);
      });

      it('is named in English and Turkish', () => {
        expect(en[m.name]).toBeTruthy();
        expect(tr[m.name]).toBeTruthy();
        expect(tr[m.name]).not.toBe(en[m.name]);
      });

      it('has a chord cycle the rules can always continue: every chord named is known, every chord can be followed', () => {
        const known = new Set(Object.keys(m.chords));
        const named = [...Object.keys(m.openers), ...Object.keys(m.moves), ...Object.values(m.moves).flatMap((x) => Object.keys(x)), ...m.turnarounds.flatMap((t) => t.chords)];
        for (const c of named) expect(known, c).toContain(c);
        for (const c of known) {
          const next = m.moves[c];
          expect(next, `what follows ${c}`).toBeDefined();
          expect(Object.values(next!).some((w) => w > 0)).toBe(true);
        }
        for (const t of m.turnarounds) expect(t.chords.length).toBe(2);
        expect(m.cycleBars % m.barsPerChord).toBe(0);
        expect(m.cycleBars / m.barsPerChord).toBeGreaterThanOrEqual(4);
        expect(m.plays).toBeGreaterThanOrEqual(1);
      });

      it('brings each part in once, the piano and the bass from the start, the rest as zones are certified', () => {
        expect(m.layers.map((l) => l.id).sort()).toEqual([...PARTS].sort());
        for (const l of m.layers) {
          expect(Number.isInteger(l.zones)).toBe(true);
          expect(l.zones).toBeGreaterThanOrEqual(0);
          expect(l.zones).toBeLessThanOrEqual(ZONES.length);
        }
        for (const id of ['keys', 'bass'] as const) expect(m.layers.find((l) => l.id === id)!.zones).toBeLessThanOrEqual(1);
        // the walking bass comes after the brushes, the kick and ride last
        const at = (id: LayerId): number => m.layers.find((l) => l.id === id)!.zones;
        expect(at('walk')).toBeGreaterThanOrEqual(at('brushes'));
        expect(at('kit')).toBe(Math.max(...m.layers.map((l) => l.zones)));
      });

      it('has comping rhythms inside the bar, an occasional vibraphone, a bridge for the new records, and levels that leave room', () => {
        for (const set of [m.comp.calm, m.comp.lively]) {
          expect(set.length).toBeGreaterThan(0);
          for (const { p, w } of set) {
            expect(w).toBeGreaterThan(0);
            for (const [at, len] of p) {
              expect(at).toBeGreaterThanOrEqual(0);
              expect(at).toBeLessThan(8);
              expect(len).toBeGreaterThan(0);
            }
          }
        }
        expect(m.vibes.chance).toBeGreaterThan(0);
        expect(m.vibes.chance).toBeLessThan(0.5);
        expect(m.vibes.recordsChance).toBeGreaterThan(m.vibes.chance);
        expect(m.records.bridgeShift % 12).not.toBe(0);
        expect(m.records.bridgeEvery).toBeGreaterThanOrEqual(1);
        expect(m.colour.tremoloDepth).toBeGreaterThan(0);
        expect(m.colour.tremoloDepth).toBeLessThan(0.5);
        const sum = Object.values(m.colour.levels).reduce((a, b) => a + b, 0);
        expect(sum).toBeLessThan(1);
      });
    });
  }
});

describe('the music choice', () => {
  it('offers Off and the moods that have a row, nothing else', () => {
    expect(musicChoices()).toEqual(['off', ...MOODS.map((m) => m.id)]);
    const row = SETTING_SECTIONS.flatMap((s) => s.rows).find((r) => r.kind === 'choice' && r.key === 'music');
    expect(row?.kind === 'choice' ? row.options.map((o) => o.value) : null).toEqual(musicChoices());
  });

  it('plays nothing for Off, the row for a mood, and the first mood for a stored value with no row (and shows that one)', () => {
    expect(moodFor('off')).toBeNull();
    expect(shownChoice('off')).toBe('off');
    for (const v of [...STORED, 'brunch']) {
      if (v === 'off') continue;
      const row = MOODS.find((m) => m.id === v);
      expect(moodFor(v)).toBe(row ?? MOODS[0]);
      expect(shownChoice(v)).toBe((row ?? MOODS[0]).id);
      expect(choiceNameKey(v)).toBe((row ?? MOODS[0]).name);
    }
    expect(choiceNameKey('off')).toBe('music.off');
    expect(en['music.off']).toBeTruthy();
    expect(tr['music.off']).toBeTruthy();
  });

  it('goes round at the jukebox: Off, each mood in turn, Off again; from a value with no row, on from the mood it plays', () => {
    const seen: string[] = [];
    let c: string = 'off';
    for (let i = 0; i < musicChoices().length; i++) {
      c = nextChoice(c);
      seen.push(c);
    }
    expect(seen).toEqual([...MOODS.map((m) => m.id), 'off']);
    for (const v of [...STORED, 'brunch']) expect(nextChoice(v)).toBe(nextChoice(shownChoice(v)));
    expect(nextChoice('brunch')).toBe(MOODS[1].id);
  });
});
