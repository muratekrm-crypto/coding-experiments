/** Furniture as a whole, what stands on it for good, and lamps, signs and clocks that hang. */
import { CEILING, furniture as specs } from '../../data/index';
import { stations } from '../../data/songs';
import { headingOfTurn } from '../../shared/heading';
import { toWorld } from '../../shared/grid';
import type { AimBox, Thing } from '../interact/things';
import { partly } from '../player';
import { outlineOf } from './outline';

export const furniture: Thing<'furniture'> = {
  kind: 'furniture',
  asked: 'layout',
  *boxes({ sim: { state } }) {
    for (const piece of Object.values(state.shop.furniture)) {
      const { stands, w, d, h, sight, bottom = 0, till } = specs.get(piece.kind);
      const target = { kind: 'furniture', piece: piece.id } as const;
      const from = stands === 'ceiling' ? CEILING - h : bottom;
      // One looks over a counter, whatever stands on it.
      const high = stands === 'ceiling' || stands === 'hung' ? h : sight;
      const box: AimBox = {
        target, piece: piece.id, x: piece.x, y: from + high / 2, z: piece.z, heading: headingOfTurn(piece.rot), halfW: w / 2, halfH: high / 2, halfD: d / 2,
        ...(stands === 'hung' && { isThin: true }),
      };
      yield box;
      if (!till) continue;
      const { x, z } = toWorld({ x: TILL.x, z: TILL.z }, piece);
      yield { ...box, x, y: (sight + h) / 2, z, halfW: TILL.halfW, halfH: (h - sight) / 2, halfD: TILL.halfD };
    }
  },
  describe: ({ sim: { state } }, { piece }) => {
    const kind = state.shop.furniture[piece]?.kind;
    return kind ? { title: specs.get(kind).name } : null;
  },
  mark: outlineOf<'furniture'>((ctx, { piece }) => partly(ctx).view?.furniture.get(piece)),
};

/** The till on the counter: from its keys to its display. */
const TILL = { x: 0.96, z: 0.18, halfW: 0.24, halfD: 0.2 };

export const radio: Thing<'radio'> = {
  kind: 'radio',
  asked: 'layout',
  *boxes({ sim: { state } }) {
    for (const piece of Object.values(state.shop.furniture)) {
      const at = specs.get(piece.kind).radio;
      if (!at) continue;
      // The spec names the loudspeaker; the box is around the whole of it. It looks back at whoever serves.
      const { x, z } = toWorld({ x: at.x - 0.03, z: at.z + 0.07 }, piece);
      yield {
        target: { kind: 'radio', piece: piece.id }, piece: piece.id, x, y: at.y, z, heading: headingOfTurn(piece.rot) + Math.PI + 0.4,
        halfW: 0.15, halfH: 0.11, halfD: 0.07, margin: 0.03,
      };
    }
  },
  describe: ({ sim: { state } }) => {
    const { on, volume, station } = state.radio;
    return { title: 'Radio', detail: on ? `${stations.find(({ id }) => id === station)?.name ?? 'on'} · ${Math.round(volume * 20)} of 20` : 'off' };
  },
  mark: outlineOf<'radio'>((ctx) => partly(ctx).view?.furniture.radio),
};
