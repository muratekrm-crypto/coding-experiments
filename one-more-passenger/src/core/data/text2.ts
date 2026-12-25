import type { DoughKindId, DoughMoodId } from '../index.ts';

/**
 * All the words of Act II but the names in `act2.ts`. The same limits as in `text.ts`, and nothing is said in both: `text.test.ts` counts.
 */

/** More of `WHY_TIP`. For too much air there is `WHY.air`. */
export const DOUGH_WHY_TIP = {
  knead: ['Pressed them while they breathed out.', 'Knead on the way in, not on the way out.'],
  wasp: ['The wasp sat down. Nobody else did.', 'One sting, two thousand elbows.'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

/** In the queue, by kind. One speaks for all of them. */
export const DOUGH_BARKS: Readonly<Record<DoughKindId, readonly string[]>> = {
  family: ['We are only four. Today.', 'Two of them want windows.', 'The basket gets a seat.', 'Are we there yet?', 'Count the children again.'],
  team: ['We lost. Eleven to nothing.', 'All together, or nobody!', 'Is there a bench for us?', 'The goalkeeper goes last.'],
  party: ['The cake travels standing.', 'We dance on the way.', 'My shoes were white.', 'Whose cousin are you?'],
  brass: ['The tuba needs an aisle.', 'Forty of us. Some thin.', 'We rehearse in here.', 'Who sat on the trumpet?'],
};

/** Chalked under them the first time. */
export const DOUGH_DEBUT: Readonly<Record<DoughKindId, string>> = {
  family: 'Four. The children play in the air.',
  team: 'Eleven. They push the air towards a way out.',
  party: 'Twenty-five, dancing. Everybody pays more.',
  brass: 'Forty. Every pfffft pays double.',
};

/** What the road sign promises, and what waits at two thousand. */
export const DOUGH_ROAD: { readonly kind: Readonly<Record<DoughKindId, string>>; readonly end: string } = {
  kind: { family: 'A family, with a picnic.', team: 'Eleven men, one ball.', party: 'A wedding, without a car.', brass: 'Is that a tuba?' },
  end: 'A bus stop. Inside.',
};

/** What is said at the new stops, as in `SAID`. */
export const DOUGH_SAID: Readonly<Record<DoughMoodId, { driver: readonly string[]; won: readonly string[]; missed: readonly string[] }>> = {
  wasp: { driver: ['Who brought jam?', 'There! No, there! Press!'], won: ['It got off. It paid.'], missed: ['It stays. It likes us.'] },
  bridge: { driver: ['We are taller than that.', 'Flat! Make them flat!'], won: ['Not even a scratch. Two.'], missed: ['That was our aerial.'] },
  tunnel: { driver: ['Hello? Hello? Hello?', 'It shoves back. Listen.'], won: ['The tunnel shoves well.'], missed: ['Lights on. Nobody saw.'] },
};

/** The conductors: as one shoves, all together on the whistle, with nothing to do, as they pull their own cord, and with a sack for whoever was away. */
export const CREW: Readonly<Record<'shoves' | 'together' | 'rests' | 'alone' | 'sack', readonly string[]>> = {
  shoves: [
    'Move along inside!', 'One behind the other!', 'There is space. I made it.', 'Do as he does!', 'Tickets later. Legs first.', 'Knees in, please!', 'Next! And his brother!',
    'I was a passenger once.', 'Breathe at home!', 'To the back! Which back?', 'Your bag has a seat.', 'It gives. It always gives.',
  ],
  together: ['And… hop!', 'All of us! Now!', 'Heave, gentlemen!'],
  rests: ['The rest is yours.', 'I only do the easy ones.', 'My tea break.'],
  alone: ['Nobody there? We go.', 'Our cord. Our timetable.', 'Two tickets each. New rule.'],
  sack: ['You were gone. We were not.', 'From the night shift.', 'Count it. We did, twice.'],
};

/** Somebody in the belly, after a pfffft: a little one, a big one, one that went by itself. */
export const PFFT: Readonly<Record<'small' | 'big' | 'alone', readonly string[]>> = {
  small: ['That was the bus.', 'Not me.', 'Pardon.', 'It was the vent.'],
  big: ['BRAVO!', 'Once more, please!', 'Now that was air.', 'My ears! Lovely.', 'It played a tune.', 'I feel lighter. Do you?'],
  alone: ['Did you hear that?', 'Something left.', 'Nobody look at me.'],
};

/** The driver, when there is much air aboard, and as a hand presses while they breathe out. */
export const AIR_TALK: Readonly<Record<'much' | 'still' | 'wrongWay' | 'yoga', readonly string[]>> = {
  much: ['We carry wind today.', 'Half of that is air.', 'Push the air to the door!', 'It rises like dough.', 'Push that bulge to the door.'],
  /** A hand lies still on the air: a little comes out, and that was the right place already. */
  still: ['Now push it to the door!', 'It leaks! Push all of it.', 'Do not stay there. Push!'],
  wrongWay: ['Not now! They breathe out!', 'It only wobbles that way.', 'Wait for the breath in.'],
  // The teacher, after a pfffft.
  yoga: ['And out.', 'And out. All of you.', 'Let it go. Good. Again.', 'Breathe with the bus.', 'Where is your elbow now?'],
};

/** The first of Act II: the mechanic clears the old wall, and the hundredth passenger does not get off. */
export const GIFTS = { mechanic: 'All of it. On the house.', conductor: 'I like it here. I can shove.' } as const;

/** Each one when it is first of use: with the first big pocket (to whatever way out is nearer), and when the first vent hangs. */
export const DOUGH_PROMPT = { knead: 'Push the air to the door.', vent: 'Push the air to the vent.', place: 'Drag the vent.' } as const;

/** Stamped as the seams of the tin give way, and as the two thousandth is in. */
export const DOUGH_SHOUT = { gives: 'IT GIVES!', twoThousand: 'TWO THOUSAND' } as const;

/** And after that. */
export const DOUGH_AFTER = { name: 'THERE IS A STREET IN HERE', note: 'Somebody is calling from inside.', driver: 'Who put a stop in my belly?' } as const;
