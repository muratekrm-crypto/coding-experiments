/** Dot writes: twelve words at most, on whatever paper is near. Her remarks on the evening, and her notes of the first morning. */

/** What an evening is remembered for, the first that is true. Several of a kind take turns from day to day. */
export const remarks = {
  /** Something stands beside its partner now, and people took both. */
  paired: ['{goods} by the {partner}. Took me nine years.', 'Put two friends together and both of them sell.'],
  up: ['Nobody bends for {goods}. I said so for forty-one years.', 'Same {goods}, same price. People only had to look.'],
  worked: ['See? One thing moved, and the whole town notices.', 'Forty-one years, and that spot was always free for {goods}.'],
  dearer: ['They paid it. Do not grin, dear, they can see you.'],
  tooDear: ['They saw the price first and the {goods} second.'],
  harm: ['Put the {goods} back. Nobody will tell.', 'I tried that in the year of the flood. Same result.'],
  nothing: ['Moved it, nothing happened. Good. Now you know one thing.', 'No difference. Try the other end of the shop.'],
  dark: ['I kept a torch by the {goods}. Buy a lamp.'],
  ignored: ['Everybody looks at the {goods}. Nobody takes any. Why?'],
  waited: ['They queue politely until they do not. Stay near the till.'],
  soldOut: ['No {goods} left? Then you ordered like I did.'],
  /** Nobody came in at all. */
  shut: ['The bell did not ring once. Were you shut, dear?'],
  empty: ['Not one sale. My first Tuesday was the same.'],
  first: ['A whole day. I counted every bell from up here.'],
  busy: ['All those feet. I could not hear my own radio. Lovely.'],
  usual: ['Same shop as yesterday. Move one thing. Any thing.', 'Quiet hands today. What would you try, if nobody looked?'],
} as const satisfies Record<string, readonly string[]>;

export type Remark = keyof typeof remarks;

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
  last: 'Cat on the sill means nobody else today. Shut when you like.',
  till: 'It prints by itself. Let it finish its sentence.',
  order: 'Clipboard, dear. What is not ordered does not come.',
  bed: 'Up the stairs. The light goes out by itself. Almost.',
} as const;
