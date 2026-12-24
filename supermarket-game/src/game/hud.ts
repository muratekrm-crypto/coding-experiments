/** What the interface always shows of the player: the cash and what is in the hands. */
import { products } from '../data/index';
import { roomIn } from '../sim/state/shop';
import { operatedBy } from '../sim/state/tills';
import { carriedBy } from '../sim/systems/cartons';
import type { WorldState } from '../sim/types';
import type { Ui } from '../ui/ui';

export function showHands({ hud }: Ui, state: WorldState): void {
  hud.money.value = state.money.cash;
  // Behind the counter the slip would lie over the goods on the belt.
  const left = operatedBy(state, 0) ? null : state.player.hands.left;
  const carton = carriedBy(state, 0);
  const carried = carton
    ? { name: products.get(carton.product).name, detail: carton.count === 0 ? 'empty' : `${carton.count} of ${roomIn(carton)}`, icon: 'carton' as const }
    : left?.kind === 'cards' ? { name: 'Flat cardboard', detail: `${left.count} · for the cage, or the kerb`, icon: 'carton' as const } : null;
  const known = hud.carried.peek();
  if (known?.name !== carried?.name || known?.detail !== carried?.detail) hud.carried.value = carried;
}
