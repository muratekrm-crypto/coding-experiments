/** What the maps make of real play: every event of this version has a sound or a reason, and the sounds fit what was done. */
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/app';
import { doors } from '../../src/audio/map/doors';
import { maps } from '../../src/audio/maps';
import { createPlayer } from '../../src/audio/player';
import type { AnyRule, Hit } from '../../src/audio/rules';
import { soundIds, sounds, type SoundId } from '../../src/audio/table';
import { slotPacking } from '../../src/data/fitting';
import { POURS, tippedAt } from '../../src/render/goods/pace';
import type { Command, Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';

/** Gives a command and returns what is heard of its events. */
function listen(sim: Sim, command: Command): Hit[] {
  sim.drain();
  const result = sim.do(command);
  expect(result, JSON.stringify(result)).toMatchObject({ ok: true });
  return hear(sim, sim.drain());
}

function hear(sim: Sim, events: readonly SimEvent[]): Hit[] {
  const player = createPlayer(1);
  return events.flatMap((event) =>
    maps.flatMap((map) => {
      const hits = (map.events?.[event.type] as AnyRule | undefined)?.(event, { sim } as Ctx, player) ?? [];
      return Array.isArray(hits) ? hits : [hits as Hit];
    }),
  );
}

const names = (hits: readonly Hit[]) => hits.map(({ sound }) => sound);

describe('the maps', () => {
  it('know each event as heard or as silent, never both', () => {
    const heard = new Set(maps.flatMap((map) => Object.keys(map.events ?? {})));
    const silent = maps.flatMap((map) => Object.keys(map.silent ?? {}));
    expect(silent.filter((name) => heard.has(name))).toEqual([]);
    for (const map of maps) for (const reason of Object.values(map.silent ?? {})) expect(reason.length).toBeGreaterThan(8);
  });

  it('take a carton from the pavement to the shelf', () => {
    const sim = startPreset('day1');
    const { shop } = sim.state;
    const [slot] = Object.values(shop.furniture).flatMap((piece) => (piece.kind === 'wall_shelf' ? piece.slots.flatMap((row, level) => row.map((_, i) => `${piece.id}:${level}:${i}`)) : []));
    const top = Object.values(shop.cartons).find((carton) => carton.product === 'vob_chopped_tomatoes' && carton.at.where === 'pavement');
    if (!top || !slot) throw new Error('The first day has changed');
    const place = (x: number, z: number) => sim.do({ type: 'player.pose', x, z, heading: Math.PI, pitch: 0, crouched: false });

    place(5.2, 1.8);
    expect(names(listen(sim, { type: 'carton.take', carton: top.id }))).toEqual(['carton_take', 'take_tin']);
    expect(names(listen(sim, { type: 'carton.open', carton: top.id }))).toEqual(['carton_open', 'carton_flap', 'carton_flap']);
  });

  it('pour a stream of tuned ticks, one for each unit', () => {
    const sim = startPreset('slice');
    const { shop } = sim.state;
    const piece = Object.values(shop.furniture).find((each) => each.slots.some((row) => row.some((slot) => slot.product === 'vob_garden_peas')));
    const event = { type: 'slot.poured', tick: 0, slot: `${piece?.id ?? 3}:0:0`, product: 'vob_garden_peas', count: 9, places: [], from: [], carton: 1, total: 9, by: 0 } as unknown as SimEvent;
    const ticks = hear(sim, [event]).filter(({ sound }) => sound === 'pour_tin');
    expect(ticks).toHaveLength(9);
    const [notes, delays] = [ticks.map(({ note }) => note ?? 0), ticks.map(({ delay }) => delay ?? 0)];
    // However long it is, it ends climbing.
    expect(notes.slice(-6)).toEqual(notes.slice(-6).toSorted((a, b) => a - b));
    // The first one is heard when the first tin has reached the board.
    expect(delays[0]).toBeCloseTo(POURS);
    expect(delays.at(-1)).toBeCloseTo(POURS + tippedAt(8));
  });

  it('say in words that a place is full to whoever has not filled it', () => {
    const sim = startPreset('slice');
    const found = Object.values(sim.state.shop.furniture).flatMap(({ id, slots }) => slots.flatMap((row, level) => row.map((slot, i) => ({ slot, name: `${id}:${level}:${i}` })))).find(({ slot }) => slot.product === 'vob_garden_peas')!;
    const kind = sim.state.shop.furniture[Number(found.name.split(':')[0])]!.kind;
    const total = slotPacking(kind, Number(found.name.split(':')[1]), 'vob_garden_peas')!.capacity;
    const wordsOf = (by: number) =>
      hear(sim, [{ type: 'slot.poured', tick: 0, slot: found.name, product: 'vob_garden_peas', count: 1, places: [total - 1], from: [0], carton: 1, total, by } as unknown as SimEvent]).flatMap(({ caption }) => caption ?? []);
    expect(wordsOf(0)).toEqual([]);
    expect(wordsOf(1)).toEqual(['The place is full']);
  });

  it('click up for dearer and down for cheaper', () => {
    const sim = startPreset('slice');
    const change = (from: number, to: number) => ({ type: 'price.changed', tick: 0, product: 'vob_garden_peas', from, to, cause: 'hand', slot: '3:0:0', by: 0 }) as unknown as SimEvent;
    expect(new Set(names(hear(sim, [change(100, 110)])))).toEqual(new Set(['tag_up']));
    expect(names(hear(sim, [change(100, 95)]))).toEqual(['tag_down']);
  });
});

it('one press lights all lamps of a room, one after the other; a tube has a cord of its own', () => {
  const sim = startPreset('slice');
  const lamps = Object.values(sim.state.shop.furniture).filter(({ kind }) => kind === 'pendant_lamp');
  expect(lamps.length).toBeGreaterThan(2);
  for (const lamp of lamps) lamp.on = false;
  sim.drain();
  for (const { id } of lamps) sim.do({ type: 'furniture.switch', piece: id, on: true });
  const warm = hear(sim, sim.drain()).filter(({ sound }) => sound === 'lamp_warm');
  expect(warm).toHaveLength(lamps.length);
  for (const [i, { delay = 0, db = 0 }] of warm.entries()) if (i > 0) expect([delay > (warm[i - 1]!.delay ?? 0), db <= (warm[i - 1]!.db ?? 0)]).toEqual([true, true]);

  const [tube] = lamps;
  Object.assign(tube!, { kind: 'tube_lamp', on: false });
  expect(names(listen(sim, { type: 'furniture.switch', piece: tube!.id, on: true }))).toEqual(['cord_pull', 'tube_start']);
  expect(names(listen(sim, { type: 'furniture.switch', piece: tube!.id, on: false }))).toEqual(['cord_pull']);
});

it('sounds heard more than ten times a day have at least four takes', () => {
  const often = /^(pour|take|sweep|step|tag|ui_press|ui_flip|ui_step|ui_type|ui_pick|ui_open|ui_close|carton_put|carton_open|carton_flap|carton_take|coin|into_bag|note|broom|cloth|bell|door|drawer|imprint|slip_torn)/;
  for (const id of soundIds.filter((name) => often.test(name))) {
    const { at, pitch } = sounds[id as SoundId];
    expect(at.length, id).toBeGreaterThanOrEqual(4);
    if (pitch) expect(at.length, id).toBeGreaterThanOrEqual(12);
  }
});

it('the bell greets whoever comes in, and the door falls shut behind them', () => {
  const sim = startPreset('slice');
  const [passed, shut]: string[][] = [[], []];
  const id = sim.do({ type: 'body.place', body: { role: 'shopper', x: 6.4, z: 2.6 } });
  if (!id.ok) throw new Error('Nobody came');
  const player = createPlayer(1);
  sim.do({ type: 'body.walk', id: (id as unknown as { id: number }).id, goal: { to: 'point', x: 6.4, z: -1.8 } });
  for (let i = 0; i < 90; i++) {
    sim.tick();
    passed?.push(...names(hear(sim, sim.drain())));
    shut?.push(...names([...(doors.tick?.({ sim } as Ctx, player) ?? [])]));
  }
  expect(passed).toContain('door_open');
  expect(passed?.filter((sound) => sound.startsWith('bell'))).toEqual(['bell_glad']);
  expect(shut).toEqual(['door_close']);
});
