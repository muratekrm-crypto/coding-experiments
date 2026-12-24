/** Who looks like whom: the right kind, always the same, and nobody twice while it can be helped. */
import { describe, expect, it } from 'vitest';
import type { Ink } from '../../src/data/types';
import type { Person } from '../../src/render/people/cast';
import { createLooks, dress, type Look } from '../../src/render/people/looks';

const colours: Person['vary'] = [[[], [[0, ['navy']]], [[0, ['moss']]]], [[], [[2, null]]]];
const people: Record<string, Pick<Person, 'kind' | 'vary'>> = {
  fenwick: {}, halloran: {},
  case: { kind: 'commuter', vary: colours }, bag: { kind: 'commuter', vary: colours }, cape: { kind: 'commuter', vary: colours },
  stick: { kind: 'pensioner' }, purse: { kind: 'pensioner' },
  plaits: { kind: 'schoolchild' }, satchel: { kind: 'schoolchild' },
};
const stranger = (id: number, kind = 'commuter') => ({ id, person: null, look: `${kind}-${id * 7919}` });

describe('the look of a body', () => {
  it('is that of the regular, whatever else is written there', () => {
    const looks = createLooks(people);
    expect(looks.of({ id: 1, person: 'fenwick', look: 'commuter-5' }, [{ who: 'fenwick', choice: [] }]).who).toBe('fenwick');
    expect(looks.of({ id: 2, person: null, look: 'halloran' }, []).who).toBe('halloran');
  });

  it.each(['commuter', 'pensioner', 'schoolchild'])('is one of the own kind, and never that of a regular: %s', (kind) => {
    const looks = createLooks(people);
    for (let id = 1; id < 60; id++) expect(people[looks.of(stranger(id, kind), []).who]?.kind).toBe(kind);
  });

  it('is somebody for every text', () => {
    const looks = createLooks(people);
    for (const [id, look] of ['somebody', '', '-', 'parent-3'].entries()) expect(people).toHaveProperty(looks.of({ id, person: null, look }, []).who);
    expect(createLooks({ fenwick: {} }).of(stranger(1), []).who).toBe('fenwick');
  });

  it('stays the same all day, whoever else comes', () => {
    const looks = createLooks(people);
    const first = looks.of(stranger(4), []);
    for (let id = 5; id < 200; id++) looks.of(stranger(id), []);
    expect(looks.of(stranger(4), [first, first, first])).toEqual(first);
  });

  it('is nobody else\'s while there is another one, and never the same twice from head to foot', () => {
    for (let start = 0; start < 40; start++) {
      const looks = createLooks(people);
      const all: Look[] = [];
      for (let k = 0; k < 6; k++) all.push(looks.of(stranger(start * 6 + k), all));
      expect(new Set(all.slice(0, 3).map(({ who }) => who)).size).toBe(3);
      expect(new Set(all.slice(3).map(({ who }) => who)).size).toBe(3);
      expect(new Set(all.map((look) => JSON.stringify(look))).size).toBe(6);
    }
  });

  it('gives each of them about as many people', () => {
    const looks = createLooks(people);
    const seen: Record<string, number> = {};
    for (let id = 0; id < 300; id++) {
      const { who } = looks.of(stranger(id), []);
      seen[who] = (seen[who] ?? 0) + 1;
    }
    expect(Object.keys(seen)).toHaveLength(3);
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(70);
  });
});

describe('what differs between two who have the same recipe', () => {
  const part = (name: string, inks: Ink[]) => ({ part: name, shape: name, inks });
  const parts = [part('coat', ['oat']), part('hair', ['ink']), part('spectacles', ['brass'])];

  it('is chosen from every row', () => {
    const { vary } = people.case as Pick<Person, 'vary'>;
    expect(dress({ parts, vary }, [0, 0])).toEqual([['oat'], ['ink'], ['brass']]);
    expect(dress({ parts, vary }, [2, 1])).toEqual([['moss'], ['ink'], null]);
    const looks = createLooks(people);
    const seen = new Set<string>();
    for (let id = 0; id < 150; id++) seen.add(JSON.stringify(looks.of(stranger(id), [])));
    expect(seen.size).toBe(18);
  });

  it('is nothing for a regular', () => {
    expect(dress({ parts }, [])).toEqual(parts.map(({ inks }) => inks));
  });
});
