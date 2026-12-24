/** Which button does what behind a counter. */
import type { Ctx } from '../../app';
import { tillRules } from '../../data/tills';
import { standAt, tillSpecOf, type Visit } from '../../sim/state/tills';
import { areHandsFree } from '../../sim/systems/cartons';
import type { ActionId } from '../input/actions';
import type { Target } from '../interact/things';
import type { Grip, Verb, Verbs } from '../interact/verbs';
import { partly } from '../player';
import type { Practice } from './practice';
import { hasInHand, type Serving } from './serving';

const MONEY_KEYS = ['money_1', 'money_2', 'money_3', 'money_4', 'money_5', 'money_6', 'money_7', 'money_8', 'money_9', 'money_10'] as const satisfies readonly ActionId[];

/** Held on a compartment: seconds until the next coin follows, and from then on between two. */
const REPEATS = { first: 0.36, next: 0.14 };

interface Parts {
  serving: Serving;
  practice: Practice;
}

export function addTillVerbs(verbs: Verbs, { serving, practice }: Parts): void {
  const isServing = () => serving.till !== null;
  /** Whoever looks around through the opera glasses while nobody is there does not mean the counter. */
  const isWorking = (ctx: Ctx) => isServing() && (serving.visit !== null || !partly(ctx).glasses?.isUp);
  const stage = () => serving.visit?.stage;
  const isPaying = () => stage() === 'cash';
  const isGiving = () => isPaying() && hasInHand(serving.visit as Visit);

  const enter: Verb<'furniture'> = {
    id: 'till.enter', on: 'furniture', by: 'use', says: 'Serve here',
    when({ sim: { state }, player: { pose } }, target) {
      const piece = state.shop.furniture[target.piece];
      if (!piece || !tillSpecOf(piece) || serving.till?.id === target.piece) return false;
      const post = standAt(piece, 'operator');
      if (Math.hypot(post.x - pose.x, post.z - pose.z) > tillRules.reach.stepsIn) return 'From behind the counter';
      return areHandsFree(state.player.hands) || 'hands_full';
    },
    press: (ctx, { piece }) => void ctx.player.act({ type: 'till.enter', till: piece }),
  };

  /** Whoever steps behind the counter looks at who is waiting there, and not at the wood. */
  const enterFor: Verb<'person'> = {
    id: 'till.enter_for', on: 'person', by: 'use', says: 'Serve here',
    when(ctx, { body }) {
      const till = Object.values(ctx.sim.state.tills).find(({ operator, visits }) => operator === null && visits.some(({ customer }) => customer === body));
      const isHere = till !== undefined && enter.when(ctx, { kind: 'furniture', piece: till.id });
      // From before the counter one can only greet them.
      return isHere === true;
    },
    press({ sim: { state }, player }, { body }) {
      const till = Object.values(state.tills).find(({ visits }) => visits.some(({ customer }) => customer === body));
      if (till) player.act({ type: 'till.enter', till: till.id });
    },
  };

  const leave: Verb<'anywhere'> = {
    // Said in the corner, with the other keys: lines.ts.
    id: 'till.leave', on: 'anywhere', by: 'use', says: 'Step away', shown: 'never',
    when: isServing,
    press: (ctx) => void ctx.player.act({ type: 'till.leave' }),
  };

  const sweep = (_: Ctx, target: Target | null, grip: Grip) => serving.sweep(target, grip);

  const scan: Verb<'ware'> = {
    id: 'till.scan', on: 'ware', by: 'take', chain: 'serve',
    says: (ctx, { unit }) => (serving.till?.belt.find(({ id }) => id === unit)?.unwanted ? 'Put aside' : 'Scan'),
    get shown() { return practice.has('till.scan') ? 'never' : undefined; },
    when: () => true, press: sweep, hold: sweep,
  };

  const picture: Verb<'picture'> = {
    id: 'till.picture', on: 'picture', by: 'take', says: 'Press',
    get shown() { return practice.has('till.weigh') ? 'never' : undefined; },
    when: () => serving.weighing.product !== null,
    press: (_, { place }) => serving.weighing.press(place),
  };

  /** Wherever one points: nobody has to aim to serve. */
  const goOn = (by: 'take' | 'hand_over'): Verb<'anywhere'> => ({
    id: `till.next.${by}`, on: 'anywhere', by, says: 'Next', shown: 'never', chain: 'serve',
    when: isWorking,
    press(ctx, target, grip) {
      if (stage() === 'goods' || grip.seconds > 0) sweep(ctx, by === 'take' ? target : null, grip);
      else if (by === 'hand_over') serving.handOver();
      else serving.next();
    },
    hold: (ctx, target, grip) => sweep(ctx, by === 'take' ? target : null, grip),
  });

  /** Again and again while it is held, after a moment. */
  const again = (act: () => void) => ({
    press: (_: Ctx, __: Target | null, grip: Grip) => {
      grip.wait = REPEATS.first;
      act();
    },
    hold: (_: Ctx, __: Target | null, grip: Grip) => {
      grip.wait = REPEATS.next;
      act();
    },
  });

  const give: Verb<'money'> = {
    id: 'till.give', on: 'money', by: 'take', says: 'Give',
    get shown() { return practice.has('till.give') ? 'never' : undefined; },
    when: isPaying,
    press: (_, { piece }, grip) => again(() => serving.give(piece)).press(_, null, grip),
    hold: (_, { piece }, grip) => again(() => serving.give(piece)).hold(_, null, grip),
  };
  const takeBack: Verb<'money'> = {
    id: 'till.take_back', on: 'money', by: 'take_back', says: 'Take back',
    get shown() { return practice.has('till.take_back') ? 'never' : undefined; },
    when: (_, { piece }) => serving.visit?.given.includes(piece) ?? false,
    press: (_, { piece }, grip) => again(() => serving.takeBack(piece)).press(_, null, grip),
    hold: (_, { piece }, grip) => again(() => serving.takeBack(piece)).hold(_, null, grip),
  };
  const takeLast: Verb<'anywhere'> = {
    id: 'till.take_last', on: 'anywhere', by: 'take_back', says: 'Take back', shown: 'never',
    when: () => serving.typing.unit !== null || isPaying(),
    press: () => serving.takeBack(null),
  };

  const over: Verb<'deal'> = {
    id: 'till.hand_over', on: 'deal', by: 'take', says: 'Hand over',
    get shown() { return practice.has('till.hand_over') ? 'never' : undefined; },
    when: (_, { part }) => isGiving() && part !== 'returns',
    press: () => serving.handOver(),
  };
  const overToThem: Verb<'person'> = {
    id: 'till.hand_over_to', on: 'person', by: 'take', says: 'Hand over',
    get shown() { return practice.has('till.hand_over') ? 'never' : undefined; },
    when: (_, { body }) => isGiving() && serving.visit?.customer === body,
    press: () => serving.handOver(),
  };
  const card: Verb<'deal'> = {
    id: 'till.card', on: 'deal', by: 'take', says: 'Take the card',
    get shown() { return practice.has('till.card') ? 'never' : undefined; },
    when: (_, { part }) => part !== 'returns' && (stage() === 'card' || stage() === 'laid'),
    press: () => serving.next(),
  };

  const keys = MONEY_KEYS.map((by, place): Verb<'anywhere'> => ({
    id: `till.${by}`, on: 'anywhere', by, says: 'Give', shown: 'never',
    when: isWorking,
    ...again(() => serving.key(place)),
  }));

  const noGlasses: Verb<'anywhere'> = {
    id: 'till.no_glasses', on: 'anywhere', by: 'glasses', says: 'Opera glasses', shown: 'never',
    when: () => serving.areHandsFull,
    press: ({ player }) => player.refuse('The glasses need both hands'),
  };

  const collect: Verb<'deal'> = {
    id: 'till.collect', on: 'deal', by: 'take', says: 'Take the basket',
    when({ sim: { state } }, { part }) {
      const { left, right } = state.player.hands;
      if (part !== 'returns') return false;
      return (left === null && right?.kind !== 'carton') || 'hands_full';
    },
    press: (ctx, { till }) => void ctx.player.act({ type: 'till.collect', till }),
  };
  const deposit: Verb<'furniture'> = {
    id: 'till.deposit', on: 'furniture', by: 'take_back', says: 'Leave the basket',
    when: ({ sim: { state } }, { piece }) => state.tills[piece] !== undefined && state.player.hands.left?.kind === 'basket',
    press: (ctx, { piece }) => void ctx.player.act({ type: 'till.deposit', till: piece }),
  };

  verbs.add(noGlasses, true);
  verbs.add(enter);
  verbs.add(enterFor, true);
  verbs.add(leave);
  verbs.add(scan);
  verbs.add(picture);
  for (const verb of [over, card, collect]) verbs.add(verb);
  verbs.add(overToThem);
  for (const verb of [give, takeBack]) verbs.add(verb);
  for (const verb of [goOn('take'), goOn('hand_over'), takeLast, ...keys]) verbs.add(verb);
  verbs.add(deposit);
}
