/** Solid things: how their parts move, and what is listed for a picture. */
import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { inkNumber } from '../../src/render/material/inks';
import { createWorkshop, pointAt, type ThingSpec } from './workshop';

const cabinet: ThingSpec = {
  box: [[-0.5, 0, -0.25], [0.5, 2, 0.25]],
  pane: true,
  moving: {
    // Named so that the flap comes first: parents have to be found all the same.
    a_flap: { kind: 'turn', pivot: [0, 1, 0.27], axis: [1, 0, 0], limits: [0, 2], parent: 'door', box: [[-0.1, -0.05, 0], [0.1, 0, 0.01]] },
    door: { kind: 'turn', pivot: [-0.5, 0, 0.25], axis: [0, 1, 0], limits: [-2, 0], box: [[0, 0, 0], [1, 2, 0.02]] },
    drawer: { kind: 'slide', pivot: [0, 0.2, 0], axis: [0, 0, 1], limits: [0, 0.4], box: [[-0.4, 0, -0.2], [0.4, 0.2, 0.2]] },
  },
  sockets: { handle: { at: [0.4, 1, 0.3], heading: Math.PI / 2 }, drawer: { at: [0, 0.3, 0.2] }, door: { at: [0, 1, 0.3] } },
};
const crate: ThingSpec = { box: [[-0.2, 0, -0.2], [0.2, 0.4, 0.2]] };
const QUARTER = Math.PI / 2;

describe('moving parts', () => {
  const partOf = (workshop: ReturnType<typeof createWorkshop>, name: string) => workshop.look([0, 1, 6], [0, 1, 0]).find(({ shape }) => shape === `cabinet.${name}`)!.place;

  it('turn around their hinge, wherever the thing stands', () => {
    const workshop = createWorkshop({ cabinet });
    const solid = workshop.solids.add('cabinet', { x: 0, z: 0 });
    expect(pointAt(partOf(workshop, 'door'), 1, 1, 0)).toEqual([0.5, 1, 0.25]);
    solid.move('door', -QUARTER);
    expect(pointAt(partOf(workshop, 'door'), 1, 1, 0)).toEqual([-0.5, 1, 1.25]);
    solid.moveTo({ x: 1, z: -2, heading: QUARTER });
    // The front looks to +x now, so the door stands out to there.
    expect(pointAt(partOf(workshop, 'door'), 1, 1, 0)).toEqual([2.25, 1, -1.5]);
  });

  it('take along what is fixed to them', () => {
    const workshop = createWorkshop({ cabinet });
    const solid = workshop.solids.add('cabinet', { x: 0, z: 0 });
    expect(pointAt(partOf(workshop, 'a_flap'), 0, 0, 0)).toEqual([0, 1, 0.27]);
    solid.move('door', -QUARTER);
    expect(pointAt(partOf(workshop, 'a_flap'), 0, 0, 0)).toEqual([-0.52, 1, 0.75]);
    // On the open door the flap turns around an axis that points into the room.
    solid.move('a_flap', QUARTER);
    expect(pointAt(partOf(workshop, 'a_flap'), 0, -1, 0)).toEqual([0.48, 1, 0.75]);
  });

  it('stop at their limits, and say so if they do not exist', () => {
    const workshop = createWorkshop({ cabinet });
    const solid = workshop.solids.add('cabinet', { x: 0, z: 0 });
    solid.move('drawer', 3);
    expect(pointAt(partOf(workshop, 'drawer'), 0, 0, 0)).toEqual([0, 0.2, 0.4]);
    solid.move('drawer', -1);
    expect(pointAt(partOf(workshop, 'drawer'), 0, 0, 0)).toEqual([0, 0.2, 0]);
    expect(() => solid.move('lid', 1)).toThrow('"cabinet" has no moving part "lid"');
  });

  it('show the same colours as their thing', () => {
    const workshop = createWorkshop({ cabinet });
    const solid = workshop.solids.add('cabinet', { x: 0, z: 0 }, { inks: ['mint', null] });
    solid.wrap('cloth_check');
    const seen = workshop.look([0, 1, 6], [0, 1, 0]);
    expect(seen).toHaveLength(4);
    for (const { inks } of seen) expect(inks.slice(0, 3)).toEqual([inkNumber('mint'), -1, -1]);
    expect(new Set(seen.map(({ inks }) => inks[3])).size).toBe(1);
  });
});

describe('a solid', () => {
  it('knows its named points, and what looks along them', () => {
    const { solids } = createWorkshop({ cabinet });
    const solid = solids.add('cabinet', { x: 2, z: 0, heading: Math.PI });
    const place = new Matrix4();
    expect(solid.socket('handle', place)).toBe(true);
    expect(pointAt(place, 0, 0, 0)).toEqual([1.6, 1, -0.3]);
    expect(pointAt(place, 0, 0, 1)).toEqual([0.6, 1, -0.3]);
    expect(solid.socket('hook', place)).toBe(false);
  });

  it('goes with the part that slides and has its name, and stays where one turns', () => {
    const { solids } = createWorkshop({ cabinet });
    const solid = solids.add('cabinet', { x: 2, z: 0, heading: Math.PI });
    const place = new Matrix4();
    solid.move('drawer', 0.3);
    solid.move('door', -1);
    solid.socket('drawer', place);
    expect(pointAt(place, 0, 0, 0)).toEqual([2, 0.3, -0.5]);
    solid.socket('door', place);
    expect(pointAt(place, 0, 0, 0)).toEqual([2, 1, -0.3]);
  });

  it('tells when something that stops the sun has moved, and only then', () => {
    const { solids } = createWorkshop({ cabinet, crate });
    const told: number[] = [];
    solids.onMove = (z) => told.push(z);
    const big = solids.add('cabinet', { x: 0, z: -3 });
    const small = solids.add('crate', { x: 0, z: -1 }, { shadow: false });
    small.moveTo({ x: 1, z: -1 });
    big.highlight(true);
    big.move('door', -1);
    big.move('door', -1);
    big.show(false);
    big.moveTo({ x: 0, z: -4 });
    big.remove();
    expect(told).toEqual([-3, -3, -3]);
  });

  it('leaves nothing behind, however often it comes and goes', () => {
    const workshop = createWorkshop({ cabinet, crate });
    const stays = workshop.solids.add('crate', { x: 0, z: 0 });
    let rows = 0;
    for (let round = 0; round < 300; round++) {
      const guests = Array.from({ length: 5 }, (_, i) => workshop.solids.add(i % 2 ? 'cabinet' : 'crate', { x: i, z: round % 7 }));
      if (round === 0) rows = workshop.world.children.length;
      for (const guest of guests) guest.remove();
      guests[0]!.remove();
    }
    expect([workshop.solids.count, workshop.world.children.length]).toEqual([1, rows]);
    expect(workshop.look([0, 1, 6], [0, 1, 0]).map(({ shape }) => shape)).toEqual(['crate']);
    stays.remove();
    expect([workshop.solids.count, workshop.look([0, 1, 6], [0, 1, 0]).length]).toEqual([0, 0]);
  });

  it('keeps its place while the lists grow', () => {
    const workshop = createWorkshop({ crate });
    for (let i = 0; i < 900; i++) workshop.solids.add('crate', { x: (i % 30) * 0.5, z: -Math.floor(i / 30) * 0.5 });
    const places = workshop.look([7, 25, -7], [7, 0, -7.5]).map(({ place }) => pointAt(place, 0, 0, 0).join());
    expect(new Set(places).size).toBe(900);
  });
});

describe('what a picture shows', () => {
  it('comes from near to far, and glass the other way round', () => {
    const workshop = createWorkshop({ cabinet: { ...cabinet, moving: {} } });
    for (const z of [-4, 0, -2]) workshop.solids.add('cabinet', { x: 0, z });
    const depths = (list: { place: Matrix4 }[]) => list.map(({ place }) => pointAt(place, 0, 0, 0)[2]);
    expect(depths(workshop.look([0, 1, 4], [0, 1, 0]))).toEqual([0, -2, -4]);
    expect(depths(workshop.read('glass'))).toEqual([-4, -2, 0]);
    expect(depths(workshop.look([0, 1, -8], [0, 1, 0]))).toEqual([-4, -2, 0]);
  });

  it('is only what can be seen', () => {
    const workshop = createWorkshop({ crate });
    const [ahead] = [{ x: 0, z: 0 }, { x: 0, z: 9 }, { x: 40, z: 0 }].map((place) => workshop.solids.add('crate', place));
    expect(workshop.look([0, 1, 4], [0, 0, 0])).toHaveLength(1);
    ahead!.show(false);
    expect(workshop.look([0, 1, 4], [0, 0, 0])).toHaveLength(0);
    ahead!.show(true);
    expect(workshop.look([0, 1, 4], [0, 0, 0])).toHaveLength(1);
  });

  it('changes to the light version far away, later on better levels, and does not flicker between the two', () => {
    const workshop = createWorkshop({ crate });
    workshop.solids.add('crate', { x: 0, z: 0 });
    const versionAt = (distance: number, detail = 1) => workshop.look([0, 0.2, distance], [0, 0.2, 0], 'eye', detail)[0]!.version;
    expect([versionAt(1), versionAt(12), versionAt(1)]).toEqual([0, 1, 0]);
    const switches = (detail: number) => {
      versionAt(0.5, detail);
      const out = Array.from({ length: 400 }, (_, i) => 1 + i * 0.02).find((distance) => versionAt(distance, detail) === 1)!;
      const back = Array.from({ length: 400 }, (_, i) => out - i * 0.02).find((distance) => versionAt(distance, detail) === 0)!;
      return { out, back };
    };
    const { out, back } = switches(1);
    expect(out - back).toBeGreaterThan(0.1);
    expect(switches(1.25).out).toBeGreaterThan(out * 1.2);
    // Mirrors and shadows never need more than the light version.
    expect(workshop.look([0, 0.2, 1], [0, 0.2, 0], 'mirror')[0]!.version).toBe(1);
  });

  it('marks what is highlighted, with its glass, and nobody else', () => {
    const workshop = createWorkshop({ cabinet: { ...cabinet, moving: {} }, crate });
    const solid = workshop.solids.add('cabinet', { x: 0, z: 0 });
    workshop.solids.add('crate', { x: 1, z: 0 });
    workshop.look([0, 1, 4], [0, 1, 0]);
    expect([workshop.marks.size, workshop.read('mark').length]).toEqual([0, 0]);
    solid.highlight(true);
    expect(workshop.look([0, 1, 4], [0, 1, 0]).map(({ shape, look }) => `${shape} ${look[0]}`).toSorted()).toEqual(['cabinet 1', 'crate 0']);
    expect([workshop.marks.size, workshop.read('mark').length]).toEqual([1, 1]);
    solid.remove();
    expect(workshop.marks.size).toBe(0);
  });

  it('lets what the player holds cover the outline of what is behind it, until it is put down', () => {
    const workshop = createWorkshop({ crate });
    const solid = workshop.solids.add('crate', { x: 0, z: 0 });
    const mark = () => workshop.look([0, 1, 4], [0, 0, 0])[0]!.look[0]!;
    solid.hold(true);
    expect(mark()).toBeLessThan(-100);
    expect(workshop.marks.size).toBe(0);
    solid.hold(false);
    expect(mark()).toBe(0);
  });

  it('throws shadows into the room or the street, or none if nobody would miss it', () => {
    const workshop = createWorkshop({ crate });
    workshop.solids.add('crate', { x: 0, z: -2 });
    workshop.solids.add('crate', { x: 0, z: 2 });
    workshop.solids.add('crate', { x: 0, z: -1 }, { shadow: false });
    const thrown = (pass: 'inside' | 'outside') => {
      workshop.look([0, 9, 0.1], [0, 0, 0], pass);
      return workshop.read('shadow').map(({ place }) => pointAt(place, 0, 0, 0)[2]);
    };
    expect([thrown('inside'), thrown('outside')]).toEqual([[-2], [2]]);
  });
});
