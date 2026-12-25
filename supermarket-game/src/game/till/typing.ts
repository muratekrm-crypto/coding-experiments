/**
 * A torn label: the price is typed like on any old till, figure by figure from the right. Whoever does not remember it asks
 * the customer, by going on without a price; honest people know what stood on the shelf.
 */
import type { Ctx } from '../../app';
import { economy } from '../../data/economy';
import { servedAt, type OnBelt, type TillState } from '../../sim/state/tills';
import type { Counter } from './counter';
import { keyOf, type TypeKey } from './keys';

export interface Typing {
  /** The thing whose price is wanted; null while nothing is typed. */
  readonly unit: number | null;
  readonly cents: number;
  /** Cents that the customer says it costs, or null. */
  readonly said: number | null;
  /** The glass cannot read this one. */
  begin(unit: number): boolean;
  figure(digit: number): void;
  /** The last figure away. */
  back(): void;
  /** Rings it up. Without a price the customer is asked first. */
  confirm(): boolean;
  /** One of the keys of the till was clicked. */
  press(key: TypeKey): void;
  /** Ends it if the thing is gone. */
  frame(): void;
  forget(): void;
}

const STEP = 5;

export interface TypesAt {
  /** The till behind which the player stands, and how it looks. */
  readonly till: TillState | null;
  readonly counter: Counter | null;
}

/** `changed` is told whenever another price stands there, `turns` when there is one to be typed and when that is over. */
export function createTyping(ctx: Ctx, at: TypesAt, changed: () => void, turns: (isTyping: boolean) => void): Typing {
  let unit: number | null = null;
  let cents = 0;
  let said: number | null = null;
  /** Where it began: its wheels go back to the sum also if nobody stands behind it any more. */
  let counter: Counter | null = null;

  function find(): OnBelt | null {
    const { till } = at;
    const thing = till?.belt.find(({ id }) => id === unit);
    return till && thing && servedAt(till)?.customer === thing.customer && !thing.unwanted ? thing : null;
  }

  function show(next: number): void {
    cents = next;
    counter?.typed(cents);
    changed();
  }

  function ask(): boolean {
    if (unit === null) return false;
    const answer = ctx.player.act({ type: 'till.ask', unit });
    if (!answer.ok) return false;
    said = answer.price;
    show(said);
    return true;
  }

  function add(figures: `${number}`): void {
    const next = Number(`${said === null ? cents : 0}${figures}`);
    counter?.pressKey(figures);
    if (next > economy.prices.highestTagCents) {
      ctx.player.refuse('Nothing here costs that much');
      return;
    }
    said = null;
    show(next);
  }

  /** `by`: the key that says so. Usually it is the one for this kind of goods. */
  function ringUp(by?: TypeKey): boolean {
    if (unit === null) return false;
    if (cents === 0) return ask();
    if (cents % STEP !== 0) {
      ctx.player.refuse('Prices end in 0 or 5');
      return true;
    }
    const thing = find();
    if (thing) counter?.pressKey(by ?? keyOf(thing.unit.product));
    const result = ctx.player.act({ type: 'till.type', unit, price: cents });
    // The customer has said what was wrong with it.
    if (result.ok && !result.accepted) ask();
    else typing.forget();
    return true;
  }

  const typing: Typing = {
    get unit() { return unit; },
    get cents() { return cents; },
    get said() { return said; },
    begin(next) {
      if (unit === next) return typing.confirm();
      unit = next;
      said = null;
      counter = at.counter;
      counter?.misread(next);
      show(0);
      turns(true);
      return true;
    },
    figure: (digit) => add(`${digit}`),
    back() {
      counter?.pressKey('back');
      said = null;
      show(Math.floor(cents / 10));
    },
    confirm: () => ringUp(),
    press(key) {
      if (key === 'back') typing.back();
      else if (key === 'total') ringUp(key);
      else add(key);
    },
    frame() {
      if (unit !== null && !find()) typing.forget();
    },
    forget() {
      if (unit === null) return;
      [unit, cents, said] = [null, 0, null];
      counter?.typed(null);
      changed();
      turns(false);
    },
  };
  return typing;
}
