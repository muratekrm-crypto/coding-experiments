/** What the prompt says of a place on a shelf and of its tag, before anything is pressed. */
import type { Ctx } from '../../app';
import { slotPacking } from '../../data/fitting';
import { products } from '../../data/index';
import { formatMoney } from '../../shared/money';
import { faceOf, priceOf } from '../../sim/state/prices';
import { roomInSlot } from '../../sim/systems/slots';
import type { Description } from '../interact/things';
import { carried, slotOf } from './hands';

/** With something in the hands it is about what will fit; with empty hands about what stands there and what it costs. */
export function aboutSlot(ctx: Ctx, id: string): Description | null {
  const found = slotOf(ctx, { slot: id });
  if (!found) return null;
  const { slot: { product, count }, piece, level } = found;
  const carton = carried(ctx);
  const room = carton && carton.count > 0 ? roomInSlot(found, carton.product) : null;
  const inHands = carton && `${carton.count} ${carton.kind === 'tray' ? 'on the tray' : 'in the carton'}`;
  if (!product) {
    return { title: 'Free place', ...(carton && typeof room === 'number' && { brief: `0 of ${room}`, detail: `room for ${room} ${products.get(carton.product).name} · ${inHands}` }) };
  }
  const { capacity } = slotPacking(piece.kind, level, product);
  const stands = `${count} of ${capacity}`;
  const title = products.get(product).name;
  const brief = stands;
  if (carton?.product !== product || carton.count === 0) return { title, brief, detail: `${stands} · ${priceIn(ctx, product)}` };
  return { title, brief, detail: typeof room === 'number' ? `${stands} · room for ${room} · ${inHands}` : `${stands} · ${inHands}` };
}

export function aboutTag(ctx: Ctx, id: string): Description | null {
  const product = slotOf(ctx, { slot: id })?.slot.product;
  if (!product) return aboutSlot(ctx, id);
  return { title: products.get(product).name, detail: priceIn(ctx, product) };
}

/** The price and what people think of it stay on one line. */
const priceIn = ({ sim: { state } }: Ctx, product: string) => `ƒ${formatMoney(priceOf(state, product))}\u00A0·\u00A0${faceOf(state, product)}`;
