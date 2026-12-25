/** What the quiet line says, from what the rules say: the sum, what is due, what is in the hand, and what went wrong. */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { worthOf } from '../../shared/coins';
import { changeDue, totalOf } from '../../sim/state/tills';
import type { SimEvent } from '../../sim/types';
import { tillKeys, tillLine, tillWords, type TillLine } from '../../ui/till/till';
import type { ActionId } from '../input/actions';
import type { Practice, Skill } from './practice';
import type { Serving } from './serving';

export interface Lines {
  tell(event: SimEvent): void;
  /** What stands there may be wrong now. */
  changed(): void;
  frame(): void;
  forget(): void;
}

const nameOf = (product: ProductId): string => products.get(product).name;
const inWords = (cents: number): string => (cents < 100 ? `${cents} cents` : `ƒ${(cents / 100).toFixed(2)}`);

interface Named {
  by: readonly ActionId[];
  does: string;
  skill: Skill;
}

/** Keys as they are named, until one knows them. */
const KEYS = {
  leave: { by: ['use'], does: 'Step away', skill: 'till.leave' },
  scan: { by: ['take'], does: 'Scan, or hold and sweep', skill: 'till.scan' },
  sweep: { by: ['take'], does: 'Hold and sweep', skill: 'till.sweep' },
  picture: { by: ['money_1', 'money_6'], does: 'Which picture is it?', skill: 'till.weigh' },
  type: { by: ['money_1', 'money_10'], does: 'Type', skill: 'till.type' },
  ringUp: { by: ['hand_over'], does: 'Ring it up, or ask', skill: 'till.type' },
  give: { by: ['money_1', 'money_10'], does: 'Give', skill: 'till.give' },
  takeBack: { by: ['take_back'], does: 'Take back', skill: 'till.take_back' },
  handOver: { by: ['hand_over'], does: 'Hand over', skill: 'till.hand_over' },
  card: { by: ['hand_over'], does: 'Take the card', skill: 'till.card' },
} as const satisfies Record<string, Named>;

export function createLines(serving: Serving, practice: Practice, codeOf: (action: ActionId) => string): Lines {
  let isStale = true;
  let last: { what: string; price: number } | null = null;
  let said = 0;
  /** The words are about something that has still to be put right. */
  let isOpen = false;

  function say(text: string, isWrong = false, puts: 'open' | 'over' = 'over'): void {
    tillWords.value = { text, isWrong, key: ++said };
    isOpen = puts === 'open';
  }

  /** It is right now, and nobody wants to be told any longer. */
  function settle(): void {
    if (isOpen) tillWords.value = null;
    isOpen = false;
  }

  function lineNow(): TillLine | null {
    const { visit, till, typing, weighing } = serving;
    if (!visit || !till) return null;
    if (typing.unit !== null) {
      const thing = till.belt.find(({ id }) => id === typing.unit);
      return { about: 'typing', what: thing ? nameOf(thing.unit.product) : '', cents: typing.cents, said: typing.said };
    }
    if (weighing.product !== null) return { about: 'weighing', what: nameOf(weighing.product), grams: weighing.grams };
    const total = totalOf(visit);
    if (visit.stage === 'goods') {
      const rung = visit.rung.at(-1);
      return rung ? { about: 'goods', what: last?.what ?? nameOf(rung.unit.product), price: last?.price ?? rung.price, total, count: visit.rung.length } : null;
    }
    if (visit.stage === 'cash') return { about: 'change', total, due: changeDue(visit), inHand: worthOf(visit.given) };
    return { about: 'total', total, way: visit.payer.way === 'card' ? 'card' : 'cash' };
  }

  /** What one could want to do now. */
  function wanted(line: TillLine | null): readonly Named[] {
    const { till, visit, isAwaited } = serving;
    // One can always go. It is only not said while somebody waits, or says goodbye.
    if (!visit) return till && till.visits.length === 0 ? [KEYS.leave] : [];
    switch (line?.about) {
      case 'total': return visit.stage === 'card' ? [KEYS.card] : [];
      case 'weighing': return [KEYS.picture];
      case 'typing': return [KEYS.type, KEYS.ringUp];
      case 'change':
        if (line.inHand === line.due) return [KEYS.handOver];
        if (line.inHand > line.due) return [KEYS.takeBack, KEYS.handOver];
        return line.inHand > 0 && !practice.has('till.hand_over') ? [KEYS.give, KEYS.takeBack] : [KEYS.give];
      default: return isAwaited ? [practice.has('till.scan') ? KEYS.sweep : KEYS.scan] : [];
    }
  }

  const keysFor = (line: TillLine | null): typeof tillKeys.value =>
    wanted(line).filter(({ skill }) => !practice.has(skill)).map(({ by, does }) => ({ keys: by.map(codeOf), does }));

  return {
    changed: () => void (isStale = true),
    tell(event) {
      if (!('till' in event) || event.till !== serving.till?.id) {
        // Whoever goes away takes the line along.
        if (event.type === 'till.left') isStale = true;
        return;
      }
      isStale = true;
      switch (event.type) {
        case 'till.rung':
          settle();
          last = { what: event.units.length > 1 ? `${event.units.length} ${nameOf(event.product)}` : nameOf(event.product), price: event.price };
          return;
        case 'till.mistaken':
          if (event.mistake === 'short') say(`${inWords(event.cents)} short`, true, 'open');
          else if (event.mistake === 'over') say(`${inWords(event.cents)} too much. They give it back.`, true);
          else if (event.mistake === 'price_high') say('It costs less than that', true, 'open');
          else if (event.mistake === 'price_low') say('It costs more than that', true, 'open');
          else if (event.mistake === 'wrong_key') say('Another picture', true, 'open');
          return;
        case 'till.declined':
          say(event.why === 'too_dear' ? `Not enough money for the ${nameOf(event.product)}` : `Not the ${nameOf(event.product)} after all`);
          return;
        case 'till.paid':
          settle();
          last = null;
          return;
        case 'till.tipped':
          say(`${inWords(event.cents)} for you`);
          return;
        case 'till.abandoned':
          last = null;
          say('They have had enough, and leave', true);
          return;
        default:
      }
    },
    frame() {
      if (!isStale) return;
      isStale = false;
      const line = lineNow();
      tillLine.value = line;
      tillKeys.value = keysFor(line);
    },
    forget() {
      last = null;
      isStale = true;
      tillWords.value = null;
    },
  };
}
