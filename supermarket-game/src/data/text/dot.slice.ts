/**
 * Dot writes: twelve words at most, on whatever paper is near. Her remarks on the evening, and her notes of the first
 * days. Nothing here is said on a day on which it is not true: remarksOn() in ui/screens/daysheet.remark.ts and
 * whatIsNext() in game/day/guide.ts see to that, and tests/day/evenings.test.ts has read all of it.
 */
import type { Miss } from '../../sim/state/looks';

/** What an evening is remembered for. Several of a kind take turns from day to day. */
export const remarks = {
  /** Something stands beside its partner now, and people took both. */
  paired: ['{goods} by the {partner}. Took me nine years.', 'Put two friends together and both of them sell.'],

  /* It was changed, and it is seen or sold more. */
  up: ['Nobody bends for {goods}. I said so for forty-one years.', 'Same {goods}, same price. People only had to look.'],
  moved: ['See? One thing moved, and the whole town notices.', 'Forty-one years, and that spot was always free for {goods}.'],
  lighter: ['Light on the {goods}. Suddenly everybody can read.'],
  wider: ['More {goods} side by side. A crowd draws a crowd.'],
  narrower: ['Less room, and still they find the {goods}. Clever.'],
  dearer: ['They paid it. Do not grin, dear, they can see you.'],
  cheaper: ['Cheaper {goods}, and they noticed. They always count, dear.'],

  /* It is seen or sold less. */
  harm: ['Put the {goods} back. Nobody will tell.', 'I tried that in the year of the flood. Same result.'],
  crowdedOut: ['More room for the {goods}, dear. That board looks lonely.'],
  tooDear: ['They saw the price first and the {goods} second.'],

  /* Both days were the same. */
  nothing: ['Moved it, nothing happened. Good. Now you know one thing.', 'No difference. Try the other end of the shop.'],
  noMatter: ['No difference to the {goods}. Now you know one thing.'],
  /** Something was changed, and nobody can say yet what it did. */
  early: ['Too early to tell. Leave it alone for one more day.', 'One day says little. Give it another, dear.'],

  /** All but one or two went home with everything they came for. */
  allFound: ['Hardly anybody went without. I had to sit down.', 'Nearly all of them found everything. Write down the date, dear.'],
  dark: ['I kept a torch by the {goods}. Buy a lamp.'],
  ignored: ['Many eyes on the {goods}, no hands. Why?'],
  waited: ['They queue politely until they do not. Stay near the till.'],

  /** Nobody came in at all; nobody bought anything. */
  shut: ['The bell did not ring once. Were you shut, dear?'],
  empty: ['Not one sale. My first Tuesday was the same.'],
  /** The first evening, after a whole day and after a short one; and later days that were short. */
  first: ['A whole day. I counted every bell from up here.'],
  firstShort: ['An early evening. My own first day ended before lunch, dear.'],
  short: ['An early evening. The kettle up here was glad of company.', 'A short day. The shop does not mind, nor do I.'],
  /** The first rent was paid, or was more than there was. */
  rent: ['First rent, and still standing. I danced after mine, dear.'],
  rentShort: ['The rent was larger than the till. Eat something first, dear.'],

  busy: ['All those feet. I could not hear my own radio. Lovely.'],
  usual: ['No surprises tonight. Move one thing. Any thing.', 'Quiet hands today. What would you try, if nobody looked?'],
} as const satisfies Record<string, readonly string[]>;

export type Remark = keyof typeof remarks;

const walkedPast = 'They walked right past the {goods}. I was like that.';
const pricey = ['They saw the price first and the {goods} second.', 'They counted twice and left the {goods}. Not everybody is rich.'];
const noWay = ['There was no getting through to the {goods}. Make room, dear.'];

/**
 * About the first line of what people went without: so that she never speaks of something that does not stand on the
 * sheet. {goods} is a group as in `inShort`, one or many: no word may depend on it. About what is not stocked and about the
 * closing hour the sheet itself says all there is.
 */
export const onMisses: Partial<Record<Miss, readonly string[]>> = {
  too_low: ['The {goods}? Too far down. Nobody bends, dear.', 'I kept the {goods} down there, too. Nine years.'],
  too_high: ['Nobody brings a ladder for the {goods}.', 'Up there I forgot about the {goods} myself.'],
  dark: ['I kept a torch by the {goods}. Buy a lamp.', 'The {goods}? In the dark I sold mostly the wrong things.'],
  untidy: ['What is left of the {goods} hides at the back.', 'Face up the {goods}. It is like combing hair.'],
  few: ['A board with hardly any {goods} looks closed.', 'Nobody trusts the last of the {goods}. Fill up.'],
  misplaced: [walkedPast, 'The {goods} would like company of the same kind.'],
  overlooked: [walkedPast],
  not_passed: ['Nobody gets as far as the {goods}. I rarely did.', 'The {goods}? People turn round before they get there.'],
  /** Whether there is more of it in cartons or not. */
  sold_out: ['The shelf ran out of {goods}. Mine did every Friday.'],
  dear: pricey,
  purse: pricey,
  crowded: noWay,
  narrow: noWay,
  waited: remarks.waited,
};

/** What people call these goods; all others by their name. */
export const called: Record<string, string> = {
  vob_garden_peas: 'peas', vob_chopped_tomatoes: 'tomatoes', vob_butter_beans: 'beans', fennimore_breakfast_tea: 'tea', dunkerby_butter_biscuits: 'biscuits',
  bramble_end_plum_jam: 'jam',
};

/** Stuck on what they are about, one at a time, and gone when it is done. */
export const notes = {
  cartons: 'These are yours now. Mind your back.',
  shelf: 'Pour. Tins do not mind where. People do.',
  sign: 'The sign in the door: turn it when you are ready.',
  serve: 'Stand behind it, dear. They are too polite to ask.',
  glasses: 'My opera glasses show where people look. Better than asking, dear.',
  /** After the first look through them. True, or it is not said. */
  unseen: 'Nobody has looked at the {goods} today. Not once.',
  /** The first thing that is gone from shelf and cartons, with the key of the clipboard beside it. */
  gone: 'No {goods} left, front or back. Write it down, dear.',
  last: 'Cat on the sill means nobody else today. Shut when you like.',
  till: 'It prints by itself. Tear it off before it tells everybody.',
  order: 'Clipboard, dear. What is not ordered does not come.',
  bed: 'Up the stairs. The light goes out by itself. Almost.',
  /** On the second morning. */
  rent: 'Rent is {rent}, every Sunday. Nobody else here is that punctual.',
  /** Once, on the morning after the first evening with less in the till than on the first day, though there was a profit. */
  shelves: 'Less in the till than at first? It stands on the shelves.',
} as const;
