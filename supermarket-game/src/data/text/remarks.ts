/**
 * What people say in the shop, 40 characters at most. Every line tells the player something true: about a shelf, a price,
 * a queue. src/ui/remarks/words.ts chooses one and fills in what stands in braces:
 *
 *   {thing}  the goods it is about, as one says them: "plum jam"   {price}  the price, spoken: "One forty"
 *   {is} {was} {has} {it}  go with {thing}, one or many, and so do {they}, "it is", and {is that}, "are those"
 *
 * What is to blame is called as on the day sheet and by the opera glasses: reasons.ts.
 *
 * A line with something in braces that is not known at this moment is left out, and so is one that gets too long.
 */
import type { Miss } from '../../sim/state/looks';
import type { KindId } from '../kinds';
import type { RemarkKey } from './remarks.keys';

/**
 * How it is said, for the voice.
 *
 * says plainly, asks: up at the end, glad: higher and in jumps, cross: firm, down at the end, tired: low, all the way
 * down, murmurs: to nobody in particular
 */
export type Feeling = 'says' | 'asks' | 'glad' | 'cross' | 'tired' | 'murmurs';

export interface Line {
  says: string;
  feeling?: Feeling;
  /** Only these say it: kinds of people, or a regular by name. */
  by?: readonly (KindId | (string & {}))[];
  /** Only if this was to blame. */
  after?: readonly Miss[];
  /** Only here: at a place in the shop, or in front of its window. */
  at?: 'inside' | 'outside';
  /** Only from this hour on and before that one. */
  hours?: readonly [number, number];
}

/** What is not a remark of the rules: greetings, and words at the till. */
export type ReplyKey =
  | 'greets' | 'steps_up' | 'goodbye' | 'excuse' | 'points' | 'shows' | 'unsure'
  | 'short' | 'too_much' | 'neat' | 'misread' | 'price_high' | 'price_low' | 'leaves_out' | 'gives_up';
export type TextKey = RemarkKey | ReplyKey;

const line = (says: string, rest: Omit<Line, 'says'> = {}): Line => ({ says, ...rest });
const after = (reason: Miss | readonly Miss[], ...says: string[]): Line[] => says.map((each) => line(each, { after: [reason].flat() }));
const by = (who: string | readonly string[], ...says: string[]): Line[] => says.map((each) => line(each, { by: [who].flat() }));
const any = (...says: string[]): Line[] => says.map((each) => line(each));

/** How each of them is said, if the line does not say otherwise. A line with a question mark at its end asks. */
export const feelings: Readonly<Record<TextKey, Feeling>> = {
  not_found: 'murmurs', moved: 'cross', empty: 'tired', dear: 'cross', cheap: 'glad', surprise: 'glad', found: 'glad',
  crowded: 'murmurs', narrow: 'cross', dark: 'murmurs', dirty: 'cross', waiting: 'tired', delighted: 'glad', asks: 'asks', thanks: 'glad',
  greets: 'glad', steps_up: 'says', goodbye: 'says', excuse: 'says', points: 'glad', shows: 'says', unsure: 'says',
  short: 'says', too_much: 'says', neat: 'glad', misread: 'says', price_high: 'cross', price_low: 'says', leaves_out: 'tired', gives_up: 'cross',
};

export const remarks: Readonly<Record<TextKey, readonly Line[]>> = {
  not_found: [
    ...any(
      "Couldn't see any {thing}.",
      'Without {thing}, then.',
      '{thing}? Not that I could see.',
      'That leaves the {thing}.',
      'I looked for {thing}. Twice.',
      'Now what do I do without {thing}?',
      "I'll borrow {thing} next door.",
      '{thing}, I wrote down. Well.',
    ),
    ...by('commuter', 'No time to hunt for {thing}.', "I'll get {thing} on the way home."),
    ...by('pensioner', 'Home without {thing}. Dear me.', '{thing}? My glasses say no.'),
    ...by('parent', "We'll go without {thing}, love.", "Can you see {thing}? No. Me neither."),
    ...by('schoolchild', 'I was sent for {thing}. Oh well.', "They'll say I didn't look."),
    ...by('halloran', 'Twelve for supper and no {thing}.'),
    ...by('fenwick', '{thing}: none seen. I made a note.'),
    ...after('too_low',
      '{thing}? Too low for my back.',
      "I'd have to kneel to see down there.",
      "My knees don't read labels.",
      '{is that} {thing}, down by my ankles?',
      'Bottom shelves are for cats.',
      'Whatever is down there, I missed it.',
      'Who keeps things by the floor?',
      'I looked. I did not bend.',
    ),
    ...after('too_high',
      '{thing}? Too high for me.',
      "I can't see what's up there.",
      "You'd want a ladder for that shelf.",
      'The top shelf is for giraffes.',
      '{is} there {thing} up there? No idea.',
    ),
    ...after('dark',
      'Too dark to find {thing}.',
      "Can't read a label in that corner.",
      '{is that} {thing}? I need a match.',
      'One shops by touch back there.',
    ),
    ...after('untidy',
      '{thing} could be anywhere in that.',
      'That shelf is not faced up.',
      "I can't tell what is what there.",
      'It looks as if it had been searched.',
    ),
    ...after('few',
      'I took that shelf for empty.',
      'Too few left. I walked past.',
      'That shelf looks nearly finished.',
    ),
    ...after('misplaced',
      '{thing}, among all those other goods?',
      'Funny neighbours on that shelf.',
      'I looked where {thing} ought to be.',
      'Nothing there looked like {thing}.',
    ),
    ...after('overlooked', 'I must have overlooked the {thing}.', "It'll have been right in front of me."),
    ...after('not_passed', 'The {thing}? Not on my path.', 'I never got as far as the {thing}.', 'Where do they hide the {thing}?', "There's a corner I didn't try."),
    ...after('not_carried',
      '{thing}? Not stocked, it seems.',
      'No {thing} in the whole shop.',
      "Don't they keep {thing}?",
      "I'd buy {thing} here if I could.",
      'Perhaps they will get {thing} in.',
      "Everything but {thing}.",
    ),
    ...after('closed', 'And the {thing}? Too late now.', 'Closing time. And no {thing}.'),
    ...after('crowded', 'Too crowded by the {thing} for me.', 'All those backs. No {thing} for me.'),
    ...after('narrow', 'Aisle too narrow. No {thing} for me.', "The {thing}? I'd have got stuck."),
  ],

  moved: any(
    'The {thing} used to be here.',
    'There {was} {thing} here yesterday.',
    'Who has moved the {thing}?',
    'This is where the {thing} lived.',
    'I could find this shelf blind. Could.',
    'Somebody has been rearranging.',
    'My feet knew the way. Wrong now.',
    'So where {is} the {thing} now?',
    'New place, is it? For {thing}?',
    'Everything moves. Even {thing}.',
    "I'd only just learnt this shelf.",
  ),

  empty: [
    ...any(
      'Where {has} the {thing} gone?',
      'No {thing} left?',
      'Somebody beat me to the {thing}.',
      'A tag, and nothing behind it.',
      'Sold out of {thing}. Already.',
      'I came for {thing}. So did others.',
      'That gap was {thing} once.',
      'And when {is} the {thing} back?',
      'I can hardly buy the tag.',
    ),
    ...by('halloran', 'No {thing}? I promised people.'),
    ...by('pensioner', "One should come before nine."),
  ],

  dear: [
    ...any(
      '{price} for {thing}?',
      "{price}. I'll think about it.",
      '{price}? It was only a thought.',
      "That's too dear for {thing}.",
      'I can wait for cheaper {thing}.',
      'I like {thing}. Not that much.',
      'Back you go.',
      'Nice {thing}. Silly price.',
      '{thing} at {price}. Goodness.',
    ),
    ...by('commuter', "I'll look at that again on payday."),
    ...by('pensioner', 'I remember {thing} for ten cents.', '{price}! For {thing}.'),
    ...by('parent', 'Put {it} back, love. Too dear.'),
    ...by('schoolchild', "That's all my pocket money."),
    ...by('fenwick', '{price}. The books will not like that.'),
    ...after('purse',
      'My purse says no.',
      "I haven't got enough for {thing}.",
      "I'm a few coins short for {thing}.",
      'I counted twice. Not enough.',
      'That would be all I have.',
    ),
  ],

  cheap: [
    ...any(
      '{price} for {thing}. Good.',
      'Only {price}. I call that fair.',
      '{price}? In the basket.',
      'At that price, two would be sensible.',
      "I'll remember that price.",
      'A good price. It still happens.',
      '{thing} for {price}. Well, well.',
      'Somebody here can count.',
    ),
    ...by('pensioner', "That's what {thing} should cost."),
    ...by('schoolchild', "Then there's change left for me."),
    ...by('parent', 'That helps, with four at the table.'),
    ...by('fenwick', '{price}. I shall underline that.'),
  ],

  surprise: [
    ...any(
      'Oh. {thing}.',
      "I'd forgotten about {thing}.",
      'Not on my list. In my basket.',
      'Go on, then.',
      "One won't hurt.",
      "Didn't know they had {thing}.",
      'That caught my eye.',
      'Well, hello.',
      'I always liked {thing}.',
      "That's tonight settled.",
      'I only looked. Now I have {it}.',
      'That goes at the bottom of the bag.',
      'A little something for later.',
      '{thing}. Why not.',
      "I didn't come for {thing}. But.",
      "{thing}. It's been years.",
      'Now that looks good there.',
      'Nobody at home needs to know.',
    ),
    ...by('commuter', 'Something for the bus.', "I've earned {thing} today."),
    ...by('pensioner', 'At my age one may.', "{thing}. Like at my aunt's."),
    ...by('parent', 'All right. But we share.', "That'll keep somebody quiet."),
    ...by('schoolchild', '{thing}. Yes.', 'That one looked at me.', "I'm having that."),
    ...by('halloran', 'My guests will never know why.'),
    ...by('fenwick', 'An exception. I shall enter it.'),
  ],

  found: any(
    '{thing}, at last.',
    "There {they}. Took some looking.",
    'I was just about to ask.',
    "So that's where they keep {it}.",
    'Three shelves later: {thing}.',
    'Found {it}. Good hiding place.',
    '{thing}. I had nearly given up.',
    'So this is the corner for {thing}.',
    'There {they}. Right behind me.',
  ),

  crowded: [
    ...['Everybody wants the same shelf.', "I'll come back to that shelf.", 'After you. And you. And you.', 'I can read it from here. Nearly.', 'Is there a queue for looking?', 'Popular corner, this.'].map((says) => line(says, { at: 'inside' })),
    line('All I can see is coats.', { at: 'inside', by: ['schoolchild'] }),
    ...['Too full in there for me.', "I'll come back when it's quieter.", 'Half the town is in there.', 'Not today. Look at that.'].map((says) => line(says, { at: 'outside' })),
  ],

  narrow: [
    ...by('parent', "The pram won't go through there.", 'Too narrow for the two of us.', "We'd have to leave the wheels here.", 'We take the long way, little one.', 'Prams were not thought of here.'),
    ...any(
      'One has to breathe in here.',
      'Room for one thin person.',
      "I can't get through to the {thing}.",
      "I'm not climbing over that.",
      'Can anybody get past here?',
      "I'd need to be a cat.",
    ),
  ],

  dark: [
    ...any(
      'Bit dark back there.',
      'You could develop films in here.',
      'That corner could do with a lamp.',
      'Evening comes early in this corner.',
      'Is there a shelf there? Oh. Yes.',
      "I'd want a torch for this.",
      "I can't see what I'm buying here.",
    ),
    ...by('schoolchild', "It's spooky back there. Good."),
    ...by('pensioner', "It's not my eyes. It's the light."),
  ],

  dirty: [
    ...any(
      'That floor has had a long day.',
      "I'd rather not look down.",
      'Somebody should sweep here.',
      "A mop wouldn't hurt.",
      'My shoes will remember this.',
      'The floor wants doing.',
      'I can see who was here before me.',
    ),
    ...by('parent', "Don't touch the floor, love."),
    ...by('halloran', "I'd lend them my mop."),
  ],

  waiting: [
    ...any(
      'Is anybody serving?',
      'I have been here a while now.',
      'This queue has taken root.',
      'I had plans for today.',
      'Still here.',
      'My shopping is getting old.',
      'I know this ceiling quite well now.',
      "I've read every label from here.",
    ),
    ...by('commuter', "My bus won't wait.", 'I had five minutes. Had.'),
    ...by('pensioner', "I've got time. Not this much."),
    ...by('parent', 'Not long now, love. I hope.'),
    ...by('schoolchild', 'My feet are bored.'),
    ...by('fenwick', 'I have been counting. Never mind.'),
    ...any('Long queue, this. Too long.'),
  ],

  delighted: [
    ...any(
      'Got everything. And quickly.',
      'That was easy.',
      'All of it, in one go.',
      "That's my list done.",
      'In and out, and nothing missing.',
      "I'll be back.",
      'Nice little shop, this.',
      'That was a pleasure.',
      'Good shop. I might not tell anyone.',
      'Somebody has this well in hand.',
      'Everything where I looked for it.',
    ),
    ...by('commuter', "And I'll still catch my bus."),
    ...by('pensioner', 'Not one step too many.', 'Dot chose well.'),
    ...by('parent', 'With a pram, and nobody cried.'),
    ...by('schoolchild', 'Got it all. Can I go now?'),
    ...by('halloran', "I'll send the whole guest house."),
    ...by('fenwick', 'Everything in order. Remarkable.'),
  ],

  asks: any(
    'Where do I find {thing}?',
    'Have you got {thing}?',
    'Excuse me. The {thing}?',
    'Which way to the {thing}?',
    'Could you point me to the {thing}?',
    "I can't find the {thing}. Can you?",
    'Sorry. Do you know where {thing} {is}?',
    'Am I near the {thing}?',
    "I've been round twice. {thing}?",
    'You look as if you know. {thing}?',
    '{is} there {thing} somewhere?',
  ),

  thanks: [
    ...any(
      'Ah, there. Thank you.',
      "Thanks. I'd not have looked there.",
      'Of course. Thank you.',
      'Much obliged.',
      'You know your shelves.',
      "That's kind of you.",
      'Now I know for next time.',
      'Good to have somebody to ask.',
    ),
    ...by('schoolchild', 'Oh! Thanks.'),
  ],

  greets: [
    ...['Good morning.', 'Morning.', 'Morning. Fresh out.'].map((says) => line(says, { hours: [5, 12] })),
    ...['Good afternoon.', 'Afternoon.'].map((says) => line(says, { hours: [12, 17] })),
    ...['Good evening.', 'Evening. Nearly done?'].map((says) => line(says, { hours: [17, 24] })),
    ...any('Hello.', 'Hello there.', 'Good day to you.', "Hello. I'm only looking.", 'Ah, hello.'),
    ...by('pensioner', 'How nice. Hello.'),
    ...by('commuter', 'Hello. In a hurry.'),
    ...by('schoolchild', 'Hiya.', "Hello. I'm not touching anything."),
    ...by('parent', 'Hello. Say hello, little one.'),
    ...by('halloran', 'There you are! Everything well?', 'Hello, love. Eaten yet?'),
    ...by('fenwick', 'Good day. No receipt needed.', 'Good day. To the minute.'),
  ],

  /** Their goods are on the counter, and it is their turn. */
  steps_up: [
    ...any("That's the lot.", 'Only these, please.', "There. That's everything.", 'I came in for one thing.', 'Just these today.', 'Here we are, then.', 'I think that is all of it.', 'Right. What does it come to?'),
    ...by('pensioner', 'Take your time. I brought mine.', 'No need to hurry on my account.'),
    ...by('commuter', 'Quick as you can, please.', 'These, and then the bus.'),
    ...by('schoolchild', "I've counted. It should be enough.", 'All of this. Please.'),
    ...by('parent', "That's all today, love.", 'These. The small one is mine already.'),
    ...by('halloran', "Here I am again, love. That's me."),
    ...by('fenwick', 'These. In this order, please.', 'Everything is accounted for.'),
  ],

  goodbye: any('Thank you. Goodbye.', 'Until next time.', 'Thanks. See you.', 'Much obliged. Bye.', 'Thank you. Mind the shop.', 'Bye, then.', 'Have a good day.', 'Right. Home.', "That's me done. Goodbye.", 'Goodbye. And thank you.', 'See you when the bread runs out.'),

  excuse: any('Excuse me.', 'May I just get past?', 'Sorry. May I?', 'Just squeezing by.', 'Pardon me.', 'Mind your back.', 'Could I come through?', "Don't move. I'll go round."),

  points: any('Look. {thing}.', 'Can we have {thing}?', "What's that? That. There.", '{thing}! There!', 'I found {thing}.'),

  shows: any('That way. You see it?', 'Over there. Just ask again.', "It's over there."),
  unsure: any("Sorry. I couldn't say.", "I'd have to ask, too.", "That I don't know. Sorry."),

  short: any("There's a coin missing.", "That's not quite all of it.", 'And the rest?', 'Count again with me?'),
  too_much: any("That's too much. Here.", 'One coin too many. There you are.', 'You would have missed that tonight.'),
  neat: any('Not a coin too many. Nice.', "You've done that before.", 'My purse thanks you.'),
  misread: any("That's not what it is.", 'I would call that {thing}.', 'Not that. {thing}.'),
  price_high: any('It said less on the shelf.', "That's more than the tag says."),
  price_low: any("That's too little, surely.", 'It was more than that. Honestly.'),
  leaves_out: [
    ...any('Actually, not the {thing}.', "I'll leave the {thing} here. Sorry.", "I'll do without the {thing}."),
    ...after('purse', "That's more than I've got with me.", 'Then the {thing} must stay here.'),
  ],
  gives_up: any('No. Another time.', "I'll leave it there. Sorry.", "That's enough waiting for one day."),
};

/** How a word is said, and whether it is one or many: "the tea has", "the biscuits have". */
export interface Spoken {
  one?: string;
  many?: string;
}

/** What somebody means when they want something from a group. */
export const spokenGroups: Readonly<Record<string, Spoken>> = {
  tinned_vegetables: { many: 'tinned vegetables' },
  tinned_fish: { one: 'tinned fish' },
  soups: { one: 'soup' },
  pasta: { one: 'pasta' },
  rice_and_grains: { one: 'rice' },
  sauces: { one: 'sauce' },
  baking: { one: 'flour' },
  sugar: { one: 'sugar' },
  oil_and_vinegar: { one: 'oil' },
  salt_and_spices: { one: 'salt' },
  tea: { one: 'tea' },
  coffee_and_cocoa: { one: 'coffee' },
  spreads: { one: 'jam' },
  cereal: { one: 'cereal' },
  biscuits: { many: 'biscuits' },
  milk: { one: 'milk' },
  butter_and_cream: { one: 'butter' },
  cheese: { one: 'cheese' },
  yoghurt_and_puddings: { one: 'yoghurt' },
  eggs: { many: 'eggs' },
  chocolate: { one: 'chocolate' },
  sweets: { many: 'sweets' },
  crisps_and_nuts: { many: 'crisps' },
  fruit: { one: 'fruit' },
  salad: { one: 'salad' },
  cooking_vegetables: { many: 'vegetables' },
  soda: { one: 'soda' },
  juice: { one: 'juice' },
  water: { one: 'water' },
  frozen_vegetables: { many: 'frozen vegetables' },
  frozen_meals: { many: 'frozen dinners' },
  ice_cream: { one: 'ice cream' },
  papers: { many: 'papers' },
  cards_and_stamps: { many: 'stamps' },
  bread: { one: 'bread' },
  pastries: { many: 'pastries' },
  cleaning: { one: 'soap powder' },
  paper_goods: { one: 'kitchen paper' },
  candles_and_matches: { many: 'candles' },
  batteries_and_bulbs: { many: 'batteries' },
  pets: { one: 'cat food' },
  cold_cuts: { one: 'ham' },
  counter_cheese_and_salads: { one: 'cheese' },
  fresh_fish: { one: 'fresh fish' },
  soap_and_hair: { one: 'soap' },
  teeth: { one: 'toothpaste' },
  first_aid: { many: 'plasters' },
  flowers: { many: 'flowers' },
  season_goods: { many: 'decorations' },
  delicacies: { one: 'something special' },
};

/** Goods whose name on the packet is not what one says. All others are said as they are called. */
export const spokenProducts: Readonly<Record<string, Spoken>> = {
  tidewell_mackerel_in_tomato: { one: 'mackerel' },
  tidewell_sardines_in_oil: { many: 'sardines' },
  tidewell_tuna_chunks: { one: 'tuna' },
  dunkerby_shortbread_tin: { one: 'shortbread' },
  perlman_jelly_fish: { many: 'jelly fish' },
  brasko_drinking_cocoa: { one: 'cocoa' },
  perlman_nut_bar: { many: 'nut bars' },
  perlman_wafer_bar: { many: 'wafer bars' },
  millrace_long_grain_rice: { one: 'rice' },
};
