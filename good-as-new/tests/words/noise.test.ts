import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noise } from '../../src/content/words/index.ts';
import type { Impression } from '../../src/sim/index.ts';
import { people } from './cases.ts';

const KINDS = ['tick', 'knock', 'squeal', 'growl', 'hiss', 'hum', 'whine', 'clunk', 'rattle', 'scrape', 'pop', 'miss'] as const;
const RHYTHMS = ['even', 'drifts', 'steady', 'gap', 'once', 'ragged'] as const;
const like = (more: Partial<Impression>): Impression => ({ kind: 'squeal', rhythm: 'even', rate: 4, loud: 0.5, sure: 0.9, ...more });
const different = (all: readonly string[]) => assert.equal(new Set(all).size, all.length, all.join('  '));

test('Hayri Bey tells every kind, rhythm, speed and loudness apart', () => {
  different(KINDS.map((kind) => noise(like({ kind, rhythm: kind === 'miss' ? 'gap' : 'even' }), 'hayri')));
  different(KINDS.slice(0, 11).map((kind) => noise(like({ kind, rhythm: 'steady', rate: 0 }), 'hayri')));
  for (const kind of KINDS) {
    different(RHYTHMS.map((rhythm) => noise(like({ kind, rhythm }), 'hayri')));
    different([1.5, 4, 9].map((rate) => noise(like({ kind, rate }), 'hayri')));
    different([0.2, 0.5, 1].map((loud) => noise(like({ kind, loud }), 'hayri')));
  }
});

test('loud is written large, and only Sabri has it the wrong way round', () => {
  const upper = (text: string) => text === text.toUpperCase();
  assert.ok(upper(noise(like({ loud: 1 }), 'hayri')) && !upper(noise(like({ loud: 0.2 }), 'hayri')));
  assert.ok(!upper(noise(like({ loud: 1 }), 'sabri')) && upper(noise(like({ loud: 0.1 }), 'sabri')));
});

test('a missing beat is a hole in the row', () => {
  assert.match(noise(like({ kind: 'miss', rhythm: 'gap', rate: 9 }), 'hayri'), /^Pat-pat … pat-pat … pat\.$/);
});

test('nobody does it like anybody else, and nobody talks for long', () => {
  for (const kind of KINDS) for (const rhythm of RHYTHMS) for (const rate of [0, 1, 4, 12]) for (const loud of [0.1, 0.5, 1]) {
    for (const who of Object.keys(people)) {
      const text = noise({ kind, rhythm, rate, loud, sure: 0.2 }, who);
      assert.ok(text.split(/\s+/).length <= 14, `${who}: ${text}`);
    }
  }
  const all = Object.keys(people).map((who) => noise(like({ rhythm: 'drifts', loud: 1 }), who));
  assert.ok(new Set(all).size >= 17, all.join('  '));
});

/** Every way somebody may do one noise. */
const takes = (more: Partial<Impression>, who = 'hayri'): Set<string> => new Set(Array.from({ length: 40 }, (_, vary) => noise(like(more), who, vary)));

test('nobody does it the same way every time, and with the same number always the same', () => {
  for (const who of ['hayri', 'fikret']) for (const kind of KINDS) {
    const rhythm = kind === 'miss' ? 'gap' : 'even';
    assert.ok(takes({ kind, rhythm }, who).size >= 5, `${who} ${kind}`);
    assert.equal(noise(like({ kind }), who, 7), noise(like({ kind }), who, 7));
  }
});

test('however it comes out, it stays a clue: no way of doing one noise is a way of doing another', () => {
  const apart = (all: readonly Set<string>[]) => all.forEach((one, i) => all.slice(i + 1).forEach((other) => assert.deepEqual([...one].filter((say) => other.has(say)), [])));
  apart(KINDS.map((kind) => takes({ kind, rhythm: kind === 'miss' ? 'gap' : 'even' })));
  for (const kind of KINDS) {
    apart(RHYTHMS.map((rhythm) => takes({ kind, rhythm })));
    apart([1.5, 4, 9].map((rate) => takes({ kind, rate })));
    apart([0.2, 0.5, 1].map((loud) => takes({ kind, loud })));
  }
});

test('nobody talks for longer than anybody can read', () => {
  for (const who of Object.keys(people)) for (const kind of KINDS) for (const rhythm of RHYTHMS) for (const rate of [0, 4, 12]) for (const say of takes({ kind, rhythm, rate, loud: 1 }, who)) {
    assert.ok(say.split(/\s+/).length <= 14, `${who}: ${say}`);
  }
});
