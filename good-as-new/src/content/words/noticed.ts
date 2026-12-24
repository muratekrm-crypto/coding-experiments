/**
 * What you notice yourself. A machine says it before it breaks (docs/sim.md, section 5), and it says it
 * to a nose, a palm and the soles of two feet. What it means comes a moment later. So nobody in here
 * says what is wrong, or that you ought to do something: only what it smells of, what the hand feels,
 * and what has stopped being there.
 */
import type { Stop } from '../../sim/car/observe/stops.ts';
import type { Fluid } from '../../sim/car/types.ts';
import { hash } from './hash.ts';
import type { About, Told } from './types.ts';

export type Noticed =
  /** Why you didn't go on standing there (`stopped.by`, `car.stopped`). `wait`: you did, and there was no reason not to. */
  | `stopped.${Stop}` | 'wait'
  | 'engine.baked' | 'engine.laboured' | 'cylinder.back'
  /** `fluid.runs`, and what ran `over` when you poured. */
  | `runs.${Fluid}` | 'poured.over'
  /** What a bolt `feels` like at the end of the spanner. */
  | 'bolt.creaks' | 'bolt.gives'
  /** Why a belt `hangs`: nobody holds what it runs round, or there is too much of it. */
  | 'belt.free' | 'belt.long'
  /** Something else is in front of it (`hiddenBy`). */
  | 'hidden'
  /** What there is to find behind something else that has gone wrong. */
  | 'air.paint' | 'heater.cold' | 'hose.bulged' | 'knock.deep' | 'plug.greasy' | 'smoke.blue' | 'cable.rusty';

/** `{it}` is what is in the way. */
export const NOTICED: Readonly<Record<Noticed, readonly string[]>> = {
  'stopped.charge': ['A red light. It stays.', 'Something red, at the edge of your eye.', 'You look to see who has switched that on.'],
  'stopped.needle': ['The needle has run out of dial.', "The needle lies against its pin. It has nowhere left to go.", 'You look at the needle, and look again.'],
  'stopped.steam': ["White, in front of your face. You've stepped back already.", 'It hisses, and your sleeve is wet and warm.', "You can't see the wall any more."],
  'stopped.oil': ['The small lamp. The one you never look at.', "The little lamp is on, and you've stopped breathing.", 'A light, and everything sounds drier at once.'],
  'stopped.iron': ['Tick. Tick. And it is still running.', 'The air over it trembles.', "It is hot where you were standing."],
  'stopped.knock': ['A knock. You have it in the soles of your feet.', 'Knocking. Like somebody in the cellar.', 'The spanners on the wall are ringing with it.'],
  'stopped.labours': ["It's getting slower, and nobody has touched it.", 'Every beat comes a little later than you expect it.', 'You catch yourself pushing, with your shoulder, at nothing.'],
  'stopped.thump': ['A thump. You had it in your stomach first.', "You've ducked. It is over already.", 'One dull blow. It runs on, and it runs differently.'],
  'stopped.died': ["And then there's only the street.", 'Quiet. You still have it in your hands.', 'One more turn, half of one, and you can hear the clock.'],
  wait: ["You stand there with your hands in your pockets, and it runs.", 'It runs. Somebody has a radio on, across the street.', "Nothing. You've read the calendar twice."],

  'engine.baked': ["Something ticks as if it were cooling. It isn't.", 'Tick. Your face is warm on that side.', 'You hold your hand over it, and take it away again.'],
  'engine.laboured': ['It goes heavy under your foot.', 'You give it more, and it does less.', 'It sounds like a hill. The road is flat.'],
  'cylinder.back': ["There it is again. You'd been counting to three all this time.", 'It runs round. Your shoulders come down.', 'The mirror has stopped trembling.'],

  'runs.coolant': ["It's warm, and sweet, and it's running into your sleeve.", "There's a puddle round your left shoe.", "Something is dripping, and it's warm."],
  'runs.oil': ['Your shoe slides a little.', "It's black, and slow, and it has got to your cuff.", 'A thread of it, quite even, all the way to the floor.'],
  'runs.fuel': ['Cold on your fingers, and gone again.', 'It bites in your nose.', 'A dark patch on the floor, already drying at the edges.'],
  'runs.brake': ["It's as clear as water, and your fingers slide on it.", 'Clear drops, one after the other, at the edge of the tyre.', "Your fingertips are slippery, and they aren't black."],
  'poured.over': ['It runs over, and down your wrist.', 'You hear it on the floor.', 'It was full already. The rest is in your shoe.'],

  'bolt.creaks': ['It creaks. You have it up to the elbow.', 'The spanner groans a little.', "It doesn't want to any more."],
  'bolt.gives': ['It goes soft, like a loose tooth.', "It turns again. You'd rather it hadn't.", "It's easy, all of a sudden."],
  'belt.free': ['You press, and everything comes along.', "It hangs like a washing line. There's nothing at the other end.", 'There is nothing behind it that holds.'],
  'belt.long': ['Your thumb goes in, and in.', 'Everything is tight, and it hangs all the same.', "However far you lever, it hangs."],
  hidden: ['Your knuckles get as far as {it}.', 'You feel {it}, and nothing behind it.', 'Two fingers fit in beside {it}. Then no more.'],

  'air.paint': ['Hot paint. It sits at the back of your throat.', 'It smells like the first cold day, when the stove is lit.', "Somebody has been painting, you'd think."],
  'heater.cold': ['The needle is up, and your knees are cold.', 'It blows on your hand, and it blows cold.', 'Your fingers stay cold.'],
  'hose.bulged': ["The rubber has a bulge in it, and the bulge is soft.", "It's fatter here. And softer.", 'Your thumb leaves a dent, and the dent takes its time.'],
  'knock.deep': ['A dull knock, a long way down.', 'You take your ear away, and still have it in your teeth.', "It's more a push than a sound."],
  'plug.greasy': ['It slips out of your fingers. They stay black.', 'It shines.', "Black, and wet. The rag only spreads it."],
  'smoke.blue': ['Blue, against the light. It takes its time to go.', 'It scratches, and it tastes of frying pan.', 'Your jacket will smell of it tonight.'],
  'cable.rusty': ['It comes in little jerks. Your palm is brown.', 'You pull, and it thinks about it.', 'It grates, all the way along.'],
};

/**
 * One of them, and the next time another one. Writes into `told`, like `words()`. `it`: what is in the
 * way, as you'd say it in the middle of a sentence ("the air filter").
 */
export function noticed(what: Noticed, { seed }: Pick<About, 'seed'>, told: Told, it = 'something else'): string {
  const all = NOTICED[what];
  const key = `you~${what}`;
  const before = told[key] ?? [];
  const next = all.map((_, id) => id).reduce((a, b) => {
    const longer = before.indexOf(a) - before.indexOf(b) || hash(`${seed} ${what} ${a}`) - hash(`${seed} ${what} ${b}`);
    return longer <= 0 ? a : b;
  });
  told[key] = [...before.filter((id) => id !== next), next];
  return all[next]!.replace('{it}', it);
}
