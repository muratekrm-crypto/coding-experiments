/** Who looks like whom: the right kind, always the same, and nobody again before everybody else of their kind was here. */
import { describe, expect, it } from 'vitest';
import type { Ink } from '../../src/data/types';
import type { Person } from '../../src/render/people/cast';
import { createLooks, dress, outfits } from '../../src/render/people/looks';
import { APART, meet, type FacesState } from '../../src/sim/state/faces';

const colours: Person['vary'] = [[[], [[0, ['navy']]], [[0, ['moss']]]], [[], [[2, null]]]];
const people: Record<string, Pick<Person, 'kind' | 'vary'>> = {
  fenwick: {}, halloran: {},
  case: { kind: 'commuter', vary: colours }, bag: { kind: 'commuter', vary: colours }, cape: { kind: 'commuter', vary: colours },
  stick: { kind: 'pensioner' }, purse: { kind: 'pensioner' },
  plaits: { kind: 'schoolchild' }, satchel: { kind: 'schoolchild' },
};
const stranger = (id: number, kind = 'commuter') => ({ id, person: null, look: `${kind}-${id * 7919}` });

describe('the memory for faces', () => {
  const among = ['a', 'b', 'c', 'd', 'e', 'f'];
  const start = (): FacesState => ({ of: {}, seen: [] });

  it('brings everybody once before anybody comes again, and never one of the last four', () => {
    const state = start();
    const came = Array.from({ length: 60 }, (_, id) => {
      delete state.of[id - 3];
      return meet(state, id, among, () => 0.5).who;
    });
    expect(new Set(came.slice(0, 6)).size).toBe(6);
    came.forEach((who, k) => expect(came.slice(Math.max(0, k - APART), k), `number ${k}`).not.toContain(who));
  });

  it('counts how often somebody has been here, and does not mix the kinds', () => {
    const state = start();
    const came = Array.from({ length: 24 }, (_, id) => meet(state, id, id % 2 === 0 ? among : ['x', 'y', 'z', 'v', 'w'], () => 0));
    expect(came.filter(({ who }) => who === 'a').map(({ nth }) => nth)).toEqual([0, 1]);
    expect(state.seen).toHaveLength(11);
  });

  it('prefers whoever is not in the shop', () => {
    const state = start();
    for (let id = 0; id < 6; id++) meet(state, id, among, () => 0);
    for (const id of [1, 2, 3, 4, 5]) delete state.of[id];
    expect(meet(state, 6, among, () => 0).who).toBe('b');
  });
});

describe('the look of a body', () => {
  it('is that of the regular, whatever else is written there', () => {
    const looks = createLooks(people);
    expect(looks.of({ id: 1, person: 'fenwick', look: 'commuter-5' }, { who: 'case', nth: 2 }).who).toBe('fenwick');
    expect(looks.of({ id: 2, person: null, look: 'halloran' }).who).toBe('halloran');
    expect(looks.of({ id: 3, person: null, look: 'cape#2,1' })).toEqual({ who: 'cape', choice: [2, 1] });
  });

  it('follows from the face the simulation gave them, today and after loading', () => {
    const face = { who: 'bag', nth: 4 };
    const look = createLooks(people).of(stranger(4), face);
    expect(look.who).toBe('bag');
    expect(createLooks(people).of(stranger(4), face)).toEqual(look);
  });

  it.each(['commuter', 'pensioner', 'schoolchild'])('is one of the own kind without that, and never a regular: %s', (kind) => {
    const looks = createLooks(people);
    for (let id = 1; id < 60; id++) expect(people[looks.of(stranger(id, kind)).who]?.kind).toBe(kind);
  });

  it('is somebody for every text, and stays the same all day', () => {
    const looks = createLooks(people);
    const all = ['somebody', '', '-', 'parent-3'].map((look, id) => ({ id, person: null, look }));
    const first = all.map((body) => looks.of(body));
    for (const { who } of first) expect(people).toHaveProperty(who);
    for (let id = 5; id < 200; id++) looks.of(stranger(id));
    expect(all.map((body) => looks.of(body))).toEqual(first);
    expect(createLooks({ fenwick: {} }).of(stranger(1)).who).toBe('fenwick');
  });

  it('is nobody else\'s before all of the kind have been here, and never the same twice from head to foot', () => {
    const looks = createLooks(people);
    const all = Array.from({ length: 18 }, (_, id) => looks.of(stranger(id)));
    for (let k = 0; k < 18; k += 3) expect(new Set(all.slice(k, k + 3).map(({ who }) => who)).size).toBe(3);
    expect(new Set(all.map((look) => JSON.stringify(look))).size).toBe(18);
  });
});

describe('what differs between two who have the same recipe', () => {
  const part = (name: string, inks: Ink[], more = {}) => ({ part: name, shape: name, inks, ...more });
  const parts = [part('coat', ['oat']), part('hair', ['ink']), part('spectacles', ['brass']), part('scarf', ['tomato', 'milk'], { off: true, pattern: 'cloth_stripe' })];
  const plain = (inks: Ink[]) => ({ inks, pattern: null });

  it('is what the choices say: other inks, another cloth, left at home, put on', () => {
    const { vary } = people.case as Pick<Person, 'vary'>;
    expect(dress({ parts, vary }, [0, 0])).toEqual([plain(['oat']), plain(['ink']), plain(['brass']), null]);
    expect(dress({ parts, vary }, [2, 1])).toEqual([plain(['moss']), plain(['ink']), null, null]);
    const scarf: Person['vary'] = [[[], [[3, ['sea', 'milk'], 'cloth_check'], [0, ['navy', 'sky'], 'cloth_tartan']]], [[], [[3, true]]]];
    expect(dress({ parts, vary: scarf }, [1, 0])[3]).toBeNull();
    expect(dress({ parts, vary: scarf }, [1, 1])).toEqual([{ inks: ['navy', 'sky'], pattern: 'cloth_tartan' }, plain(['ink']), plain(['brass']), { inks: ['sea', 'milk'], pattern: 'cloth_check' }]);
    expect(dress({ parts, vary: scarf }, [0, 1])[3]).toEqual({ inks: ['tomato', 'milk'], pattern: 'cloth_stripe' });
  });

  it('is nothing for a regular', () => {
    expect(dress({ parts: parts.slice(0, 3) }, [])).toEqual(parts.slice(0, 3).map(({ inks }) => plain(inks)));
  });

  it('goes through every way to dress before one comes again, the recipe itself first, and changes much each time', () => {
    const rows = [[[], [], []], [[], []], [[], [], []], [[], []]] as unknown as NonNullable<Person['vary']>;
    const all = outfits(rows);
    expect(all).toHaveLength(36);
    expect(new Set(all.map(String)).size).toBe(36);
    expect(all[0]).toEqual([0, 0, 0, 0]);
    for (let k = 1; k < 30; k++) expect(all[k]?.[0], `number ${k}`).not.toBe(all[k - 1]?.[0]);
    all.slice(1, 9).forEach((choice, k) => expect(choice.filter((option, row) => option !== all[k]?.[row]).length, `${k}`).toBeGreaterThan(1));
    expect(outfits()).toEqual([[]]);
  });
});
