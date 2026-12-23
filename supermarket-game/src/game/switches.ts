/** The switches beside the doors: one press for all lamps that hang in the room. A single lamp can still be switched at the lamp. */
import type { Ctx, Module } from '../app';
import { rooms } from '../data/index';
import type { RoomId } from '../data/types';
import { lampsIn, switchOf } from '../render/building/fittings';
import type { Piece } from '../sim/state/shop';
import type { Thing } from './interact/things';
import type { Verb } from './interact/verbs';
import { partly } from './player';
import { outlineOf } from './things/outline';

declare module './interact/things' {
  interface Targets {
    /** The switch for the lamps of a room. */
    switch: { room: RoomId };
  }
}

/** Half of its width, and half of how far it can be felt in front of the wall. */
const HALF = 0.039;
const DEEP = 0.02;

const piecesOf = ({ sim }: Ctx): Piece[] => Object.values(sim.state.shop.furniture);
const lampsOf = (ctx: Ctx, room: RoomId): Piece[] => lampsIn(rooms.get(room), piecesOf(ctx));
/** While one of them burns, the switch puts all of them out. */
const isLit = (lamps: readonly Piece[]): boolean => lamps.some(({ on }) => on);

const switches: Thing<'switch'> = {
  kind: 'switch',
  asked: 'layout',
  *boxes(ctx) {
    const pieces = piecesOf(ctx);
    for (const room of Object.keys(ctx.sim.state.shop.rooms) as RoomId[]) {
      const spec = rooms.get(room);
      const place = spec.use === 'outside' ? null : switchOf(spec, pieces);
      if (!place) continue;
      const { side: { axis, sign, at }, along, y } = place;
      const size = { y: y + HALF, halfW: HALF, halfH: HALF, halfD: DEEP, margin: 0.05, isThin: true };
      yield axis === 2
        ? { target: { kind: 'switch', room }, x: along, z: at, heading: sign === 1 ? 0 : Math.PI, ...size }
        : { target: { kind: 'switch', room }, x: at, z: along, heading: (sign * Math.PI) / 2, ...size };
    }
  },
  describe(ctx, { room }) {
    const lamps = lampsOf(ctx, room);
    const count = lamps.length === 1 ? '1 lamp' : `${lamps.length} lamps`;
    return { title: 'Light switch', detail: `${rooms.get(room).name} · ${count}` };
  },
  mark: outlineOf<'switch'>((ctx, { room }) => partly(ctx).view?.fittings.switchIn(room)),
};

const flip: Verb<'switch'> = {
  id: 'switch.flip', on: 'switch', by: 'use',
  says: (ctx, { room }) => (isLit(lampsOf(ctx, room)) ? 'Switch off' : 'Switch on'),
  when: (ctx, { room }) => lampsOf(ctx, room).length > 0 || 'No lamp hangs here',
  press(ctx, { room }) {
    const lamps = lampsOf(ctx, room);
    const wasLit = isLit(lamps);
    for (const { id, on } of lamps) if (on === wasLit) ctx.player.act({ type: 'furniture.switch', piece: id, on: !wasLit });
  },
};

export const createSwitches = (): Module => ({
  id: 'switches',
  init({ player }) {
    player.things.add(switches);
    player.verbs.add(flip);
  },
});
