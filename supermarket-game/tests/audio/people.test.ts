/** Others, the room and the street: who is heard and how much, whatever the crowd does. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/app';
import { createChances } from '../../src/audio/chances';
import { feetOf, regularsWithFeet, stepLength, type Walker } from '../../src/audio/feet';
import { CLEAR, people, stirring } from '../../src/audio/map/people';
import { room } from '../../src/audio/map/room';
import { hourOutside, street } from '../../src/audio/map/street';
import { BOARD } from '../../src/audio/board';
import { maps } from '../../src/audio/maps';
import { createPlayer } from '../../src/audio/player';
import type { Hit } from '../../src/audio/rules';
import { isInside } from '../../src/audio/places';
import { sounds, type SoundId } from '../../src/audio/table';
import { HOURS, schoolRings, townAt, windAt } from '../../src/audio/town';
import type { Unit } from '../../src/sim/state/goods';
import type { Body } from '../../src/sim/state/people';
import { frontOf } from '../../src/sim/state/shop';
import type { Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { must } from '../sim/shop-helpers';
import { createEars, playScene, type Heard } from './lab';

const names = (heard: readonly Heard[]) => heard.map(({ sound }) => sound);
const steps = (heard: readonly Heard[]) => heard.filter(({ sound }) => sound.startsWith('tread_'));

/** The slice with the player in the aisle and nobody else. */
function shop(): Sim {
  const sim = startPreset('slice', { bot: false, visitors: 0 });
  must(sim, { type: 'shop.open' });
  must(sim, { type: 'player.pose', x: 3.2, z: -3, heading: 0, pitch: 0, crouched: false });
  sim.drain();
  return sim;
}
const place = (sim: Sim, body: Partial<Body>): number => must(sim, { type: 'body.place', body }).id;
const walk = (sim: Sim, id: number, x: number, z: number) => must(sim, { type: 'body.walk', id, goal: { to: 'point', x, z } });
const listen = (sim: Sim, ticks: number) => {
  const ears = createEars(sim);
  for (let i = 0; i < ticks; i++) ears.tick();
  return ears.heard;
};
const somebody: Walker = { id: 1, person: null, look: 'somebody', height: 1.7, radius: 0.28 };

beforeEach(() => {
  for (const map of maps) map.reset?.({} as Ctx);
});

describe('feet', () => {
  it('every regular has shoes of their own, and all of them are in the pack', () => {
    expect(regularsWithFeet).toHaveLength(48);
    for (const person of regularsWithFeet) {
      const { shoe, along } = feetOf({ ...somebody, person });
      for (const ground of ['wood', 'terrazzo', 'pavement']) expect(sounds).toHaveProperty(`tread_${shoe}_${ground}`);
      if (along) expect(sounds).toHaveProperty(along.sound);
    }
    expect(feetOf({ ...somebody, person: 'pryce' }).along?.sound).toBe('keys');
    expect(feetOf({ ...somebody, person: 'lysak' }).tread).toBeLessThan(-6);
    expect(feetOf({ ...somebody, person: 'adeyemi', radius: 0.5 }).wheels).toBe('wheelchair');
  });

  it('strangers keep theirs, children wear small ones, and prams roll', () => {
    expect(feetOf({ ...somebody, id: 23 })).toEqual(feetOf({ ...somebody, id: 23 }));
    expect(new Set(Array.from({ length: 30 }, (_, id) => feetOf({ ...somebody, id }).shoe)).size).toBe(6);
    expect(feetOf({ ...somebody, height: 1.2 }).weight).toBeLessThan(0.7);
    expect(feetOf({ ...somebody, radius: 0.5 }).wheels).toBe('pram');
    expect(stepLength({ stride: 1 }, 1.2, 1.2)).toBeLessThan(stepLength({ stride: 1 }, 1.8, 1.2));
  });

  it('steps come evenly, and with the pace', () => {
    const sim = shop();
    const id = place(sim, { x: 4.4, z: -0.8, person: 'faro', pace: 1.2 });
    walk(sim, id, 4.4, -5);
    const times = steps(listen(sim, 34)).map(({ time, delay = 0 }) => time + delay);
    expect(times.length).toBeGreaterThan(4);
    const gaps = times.slice(2, -1).map((time, i) => time - (times[i + 1] as number));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.09);
  });
});

describe('many people', () => {
  it('the board creaks in one place only, and only on wood', () => {
    const sim = shop();
    const id = place(sim, { x: BOARD.x, z: -0.5, person: 'pell' });
    walk(sim, id, BOARD.x, -2.8);
    const creaks = listen(sim, 60).filter(({ sound }) => sound === 'board_creak');
    expect(creaks.length).toBeGreaterThan(0);
    for (const { at } of creaks) expect(at).toMatchObject({ x: BOARD.x, z: BOARD.z });

    sim.state.shop.rooms.shop!.floor = 'terrazzo_grey';
    walk(sim, id, BOARD.x, -0.6);
    const again = names(listen(sim, 60));
    expect(again).not.toContain('board_creak');
    expect(again.some((sound) => sound.endsWith('_terrazzo'))).toBe(true);
  });

  it('forty are a busy shop and not rain: no more single sounds than with fourteen, and quick to work out', () => {
    const few = playScene({ shoppers: 14, passers: 3, place: 'aisle', seconds: 20, before: 40 }).ears;
    const { ears } = playScene({ shoppers: 40, passers: 3, place: 'aisle', seconds: 20, before: 40, preset: 'full_shop' }, () => performance.now());
    const rate = (heard: readonly Heard[]) => heard.length / 20;
    expect(rate(ears.heard)).toBeLessThan(Math.max(17, rate(few.heard) * 1.3));
    expect(ears.loops.map(({ sound }) => sound)).toContain('bustle');
    // Never more walkers at a time than one can tell apart.
    const lines = new Map<number, Set<string>>();
    for (const { time, line } of steps(ears.heard)) lines.set(Math.floor(time), (lines.get(Math.floor(time)) ?? new Set()).add(line ?? ''));
    const usual = [...lines.values()].map((set) => set.size).toSorted((a, b) => a - b)[Math.floor(lines.size / 2)] ?? 0;
    expect(usual).toBeLessThanOrEqual(CLEAR + 2);
    // The middle one, because other programs take their share now and then.
    expect(ears.cost.usual()).toBeLessThan(0.3);
  }, 30_000);

  it('what others do stays below what we do ourselves', () => {
    const { heard } = playScene({ shoppers: 14, passers: 3, place: 'counter', seconds: 20, before: 40 }).ears;
    const own = sounds.step_wood.lufs;
    for (const { sound, at, db = 0 } of steps(heard)) {
      // Those in the street are lifted, but the pane takes more than that.
      if (at && isInside(at.x, at.z)) expect(sounds[sound].lufs + db, sound).toBeLessThan(own + 4);
    }
    const levels = heard.filter(({ sound }) => sounds[sound].kind === 'people').map(({ sound, db = 0 }) => sounds[sound].lufs + db);
    expect(Math.max(...levels)).toBeLessThan(-22);
  });

  it('no take is heard twice in a row', () => {
    const { heard } = playScene({ shoppers: 14, passers: 3, place: 'aisle', seconds: 20, before: 40 }).ears;
    const player = createPlayer(1, Infinity);
    for (const { sound, time, why, ...options } of heard) {
      player.frame(time, 0, { x: 3.2, y: 1.6, z: -3, heading: 0 });
      player.play(sound, options, why);
    }
    const last = new Map<SoundId, number>();
    // In the order in which they are heard: with a delay that is not the one in which they were asked for.
    for (const { id: named, take, not } of player.diary.read().toSorted((a, b) => Math.round(1000 * (a.time + a.delay)) - Math.round(1000 * (b.time + b.delay)))) {
      // 'blocked': there is no loudspeaker here, but it would be heard.
      if (not !== 'blocked') continue;
      // The maps never speak: only voices have names of their own.
      const id = named as SoundId;
      if (sounds[id].at.length > 1 && !sounds[id].pitch) expect(take, id).not.toBe(last.get(id));
      last.set(id, take);
    }
  });
});

describe('hands', () => {
  const PEAS = 'vob_garden_peas';
  function atPeas(goods: string[]) {
    const sim = shop();
    const found = Object.values(sim.state.shop.furniture).flatMap((piece) => piece.slots.flatMap((row, level) => row.flatMap((slot, index) => (slot.product === PEAS ? [{ piece, level, index }] : []))))[0]!;
    const { x, y, z } = frontOf(found.piece, found.level, found.index);
    const id = place(sim, { x, z, hands: { left: { kind: 'basket', goods: goods.map((product) => ({ product }) as Unit) }, right: null } });
    const ears = createEars(sim);
    ears.tick();
    return { sim, id, ears, slot: `${found.piece.id}:${found.level}:${found.index}`, target: { x, y, z } };
  }

  it('a tin falls into an empty basket on wire, and into another one on tin', () => {
    const empty = atPeas([]);
    must(empty.sim, { type: 'slot.take', slot: empty.slot, into: 'basket', by: empty.id });
    expect(names(empty.ears.tick())).toEqual(['take_tin', 'lay_tin']);
    const full = atPeas([PEAS]);
    must(full.sim, { type: 'slot.take', slot: full.slot, into: 'basket', by: full.id });
    expect(names(full.ears.tick())).toEqual(['take_tin', 'lay_tin', 'knock_tin']);
  });

  it('who only looks at it is heard too, and who stoops', () => {
    const { sim, id, ears, target } = atPeas([]);
    sim.state.bodies[id]!.gesture = { kind: 'reach', start: sim.state.tick, duration: 16, target };
    for (let i = 0; i < 16; i++) ears.tick();
    sim.state.bodies[id]!.gesture = { kind: 'kneel', start: sim.state.tick, duration: 16, target: null };
    ears.tick();
    expect(names(ears.heard).filter((sound) => /touch|stoop/.test(sound))).toEqual(['touch_tin', 'stoop']);
  });

  it('who sees something turns to it, who finds nothing scratches the head, and who is far off does so for themselves', () => {
    const { sim, id, ears } = atPeas([PEAS]);
    const body = sim.state.bodies[id]!;
    const notice = () => {
      const map = maps.find(({ events }) => events?.['shopper.noticed'])!;
      const hits = map.events!['shopper.noticed']!({ type: 'shopper.noticed', tick: 0, id, product: PEAS, slot: '', isWanted: false, child: false, point: body } as never, { sim } as Ctx, createPlayer(1));
      return ([hits ?? []].flat() as Hit[]).map(({ sound }) => sound);
    };
    Object.assign(sim.state.player, { x: body.x + 1.5, z: body.z });
    expect(notice()).toEqual(['heed', 'basket_creak']);
    body.gesture = { kind: 'scratch', start: sim.state.tick, duration: 16, target: null };
    ears.tick();
    body.gesture = { kind: 'shrug', start: sim.state.tick, duration: 16, target: null };
    ears.tick();
    expect(names(ears.heard).filter((sound) => /scratch|shrug/.test(sound))).toEqual(['scratch', 'shrug']);
    // Out on the pavement, with the pane between.
    Object.assign(sim.state.player, { x: 9, z: 12 });
    expect(notice()).toEqual([]);
  });

  it('a basket is taken and put down', () => {
    const { sim, id, ears } = atPeas([]);
    must(sim, { type: 'body.place', body: { id, hands: { left: null, right: null } } });
    expect(names(ears.tick())).toEqual(['basket_down']);
    must(sim, { type: 'body.place', body: { id, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
    expect(names(ears.tick())).toEqual(['basket_take']);
  });
});

describe('the room and the street', () => {
  const loops = (sim: Sim) => new Map(maps.flatMap((map) => map.loops?.({ sim } as Ctx) ?? []).map((loop) => [loop.key, loop]));

  it('the clock is heard when nobody is there, and not in a crowd', () => {
    const sim = shop();
    listen(sim, 10);
    expect([...loops(sim).keys()]).toEqual(expect.arrayContaining(['room', 'clock', 'sea']));
    const { sim: busy } = playScene({ shoppers: 30, passers: 0, place: 'counter', seconds: 8, before: 65 });
    expect(stirring()).toBeGreaterThan(7);
    expect([...loops(busy).keys()]).not.toContain('clock');
  }, 20_000);

  it('the town by the hour is a table without gaps, louder at noon than at night', () => {
    expect(HOURS[0]?.[0]).toBe(0);
    expect(HOURS.at(-1)?.[0]).toBe(24);
    for (const row of HOURS) expect(row).toHaveLength(HOURS[0]!.length);
    for (let i = 1; i < HOURS.length; i++) expect(HOURS[i]![0]).toBeGreaterThan(HOURS[i - 1]![0]);
    for (let hour = 0; hour <= 24; hour += 0.25) for (const value of Object.values(townAt(hour, 3))) expect(Number.isFinite(value)).toBe(true);
    expect(townAt(12, 3).street).toBeGreaterThan(townAt(21, 3).street + 6);
    expect(townAt(6.5, 3).sparrows).toBeGreaterThan(townAt(12, 3).sparrows);
    expect(townAt(10, 7).street).toBeLessThan(townAt(10, 6).street);
    for (let day = 1; day < 60; day++) expect(windAt(12, day)).toBeGreaterThan(0);
  });

  it('before the shop opens it is still early out there, and the school bell rings once on school days', () => {
    const sim = startPreset('slice', { bot: false, visitors: 0 });
    expect(hourOutside({ sim } as Ctx)).toBeLessThan(7);
    must(sim, { type: 'shop.open' });
    const bells = (day: number) => {
      sim.state.clock.day = day;
      sim.state.clock.time = 8.1 * 3600;
      return [0, 1].map(() => (street.tick?.({ sim } as Ctx, createPlayer(1)) ?? []).length);
    };
    expect(bells(2)).toEqual([7, 0]);
    expect(schoolRings(7)).toBe(false);
    expect(bells(7)).toEqual([0, 0]);
  });

  it('the bus keeps to its timetable, and the last one comes when the shop is empty', () => {
    const sim = shop();
    const { clock } = sim.state;
    const buses = (day: number) => {
      street.reset?.({ sim } as Ctx);
      Object.assign(clock, { day, phase: 'open' });
      const times: number[] = [];
      for (let hour = 8; hour < 19; hour += 0.0025) {
        clock.time = hour * 3600;
        const hits = [street.tick?.({ sim } as Ctx, createPlayer(1)) ?? []].flat() as Hit[];
        if (hits.some(({ sound }) => sound === 'bus')) times.push(hour);
      }
      return times;
    };
    const weekday = buses(3);
    expect(weekday).toHaveLength(14);
    // Twice an hour when everybody is on the way, and never one on top of the other: an hour is forty seconds.
    for (const [i, hour] of weekday.entries()) if (i > 0) expect(hour - weekday[i - 1]!).toBeGreaterThan(0.45);
    expect(buses(7)).toHaveLength(2);
    clock.phase = 'evening';
    const last = Array.from({ length: 900 }, () => [street.tick?.({ sim } as Ctx, createPlayer(1)) ?? []].flat()).flat() as Hit[];
    expect(last.map(({ sound, caption }) => [sound, caption])).toEqual([['bus', 'The last bus, up on the hill road']]);
  });

  it('our lamp hums over the pavement in the evening, for whoever stands under it', () => {
    const sim = shop();
    const hums = (x: number, z: number, hour: number) => {
      sim.state.clock.time = hour * 3600;
      Object.assign(sim.state.player, { x, z });
      return loops(sim).has('street lamp');
    };
    expect(hums(-1, 2, 20)).toBe(true);
    expect(hums(-1, 2, 12)).toBe(false);
    expect(hums(12, 11, 20)).toBe(false);
    expect(hums(-1, -2, 20)).toBe(false);
  });

  it('nothing of chance is early, and all of it can happen', () => {
    const sim = shop();
    const ctx = { sim } as Ctx;
    sim.state.clock.day = 30;
    listen(sim, 20);
    const rules = [...(street.chances ?? []), ...(room.chances ?? [])];
    const seen = new Set<string>();
    for (const [phase, hour] of [['morning', 8], ['open', 12], ['evening', 19]] as const) {
      Object.assign(sim.state.clock, { phase, time: hour * 3600 });
      const chances = createChances(rules, 5);
      for (let i = 0; i < 1500; i++) {
        for (const { name, hits } of chances.pass(ctx, 1)) {
          seen.add(name);
          for (const { sound, at } of hits) expect([sounds[sound], at]).not.toContain(undefined);
        }
      }
    }
    expect([...seen].toSorted()).toEqual(rules.map(({ name }) => name).toSorted());
    expect(people.chances).toBeUndefined();
  });
});
