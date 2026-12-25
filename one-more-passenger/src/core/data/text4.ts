import type { Gesture, RuleId } from '../acts/cityrules.ts';
import type { Stage } from '../acts/city.ts';
import type { CityKindId, DistrictId } from '../index.ts';
import type { ACT4 } from './act4.ts';

/**
 * All the words of Act IV but the names in `act4.ts`. The same limits as in `text.ts`, and nothing is said twice in the four files.
 * Giants speak slowly, and as one.
 */

/** More of `WHY_TIP`. `city`: the wave under the hand has gone round too often. `springs`: a tower was folded once too often. */
export const CITY_WHY_TIP = {
  city: ['The wave went round once too often.', 'Forty thousand arms, all up. No room.'],
  springs: ['One floor too many. All of them came back.', 'The tower remembered how tall it was.'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

/** What is at the door, asked how it is. */
export const CITY_BARKS: Readonly<Record<CityKindId, readonly string[]>> = {
  ferry: ['We are used to standing.', 'Is this the other side?', 'Tea? It is a bit slanted.', 'The gulls come, too.'],
  market: ['For you: half a shove.', 'Mind the lamps. All of them.', 'We have it in blue, too.', 'Only looking? Everybody is.'],
  'wedding-hall': ['Are you with the bride?', 'The cake is upright. Still.', 'We have been here since May.', 'Dance! It makes us thinner.'],
  campus: ['Zzz. Is this the exam?', 'Five more minutes.', 'Zzz. Page two. Zzz.', 'I have read the summary.'],
  hamam: ['Do not hold me there.', 'Has anybody seen the soap?', 'It is a dry heat. No, wet.', 'My towel is still outside.'],
  stadium: ['We are away fans. Far away.', 'What is the score in here?', 'We sing until we are in.', 'Our seats? These are knees.'],
  factory: ['Is it six yet?', 'We only do this in one go.', 'Nobody touch the lever.', 'I have brought my own stool.'],
  ministry: ['Which counter is the door?', 'We are closed. Shove softly.', 'Is that a copy of a bus?', 'Come back on Tuesday.'],
  airliner: ['Good morning. Good night?', 'My ears! And my elbows!', 'Cabin crew, take your knees.', 'Is there a meal on this bus?'],
  tower: ['We are the fourth floor.', 'Somebody hold the lift!', 'Now we have no view.', 'The bath is still running.'],
  driver: ['Good evening.', 'One, please.', 'Is there room for me?'],
};

/** The driver, as the bus comes into a district for the first time, and as it leaves with everybody. */
export const DISTRICT_TALK: Readonly<Record<DistrictId, { hello: readonly string[]; empty: readonly string[] }>> = {
  pier: { hello: ['They all came by ship.', 'It rocks. Wait for it.'], empty: ['The gulls look lost.'] },
  bazaar: { hello: ['Nine halls. I only drive.', 'Mind the carpets.'], empty: ['I have bought a lamp.'] },
  'wedding-street': { hello: ['Three weddings. One band.', 'They play fast here.'], empty: ['Rice in the gearbox.'] },
  campus: { hello: ['Shh. They are studying.', 'Quiet, please. Tiptoe.'], empty: ['Nobody has noticed.'] },
  bathhouse: { hello: ['Slippery. Do not let go.', 'Hold them. Hold them!'], empty: ['I have never been so clean.'] },
  stadium: { hello: ['That is one passenger?', 'Hold on. Here it comes.'], empty: ['We won. I think. We all won.'] },
  factory: { hello: ['Wait for the whistle.', 'They do nothing before six.'], empty: ['Somebody left the light on.'] },
  ministry: { hello: ['Where is the stamp?', 'Nobody boards without one.'], empty: ['Approved. All of it.'] },
  airport: { hello: ['What time is it for them?', 'They breathe tomorrow.'], empty: ['The tower waves. Alone.'] },
  'high-rise': { hello: ['Fold it. Floor by floor.', 'That one will not fit. Hm.'], empty: ['And who is left now?'] },
};

/** What is called out when a giant, a district or a part does something. Not every time. */
export const GESTURES = {
  sways: ['Whoops!', 'And to the door!'],
  rolls: ['Everybody to port!', 'My tea!', 'Wrong way! Wrong way!'],
  glides: ['Wheee!', 'By carpet, please.'],
  rug: ['Who took the rug?', 'I was standing on that!'],
  crest: ['Oleee!', 'All of them at once!'],
  breaks: ['You sat down too early!', 'And now nobody waves.'],
  wakes: ['Is it the exam? IS IT?', 'I was not asleep!', 'Who coughed?'],
  dozes: ['Zzz. Where was I? Zzz.', 'It was only the bus. Zzz.'],
  faster: ['Faster!', 'The drummer has had coffee.'],
  stumbles: ['Who stepped on the drum?', 'From the top, please.'],
  held: ['Now he is wedged. Good.', 'Do not breathe out. Ever.'],
  slipped: ['Swoosh. Out again.', 'He went by like a fish.', 'Hold him by the towel!'],
  crowded: ['The doorway is full of us.', 'Behind you! Also full!'],
  whistle: ["SIX O'CLOCK!", 'Everybody! Now!'],
  unstamped: ['Stamp first.', 'And where is the stamp?', 'I only see two copies.'],
  clerk: ['I will do one. One.', 'There. That was my morning.'],
  nearer: ['Ah. So it is evening.', 'My stomach says lunch.'],
  later: ['Now it is yesterday.', 'Which breakfast is this?'],
  puffs: ['That floor was not empty!', 'It has opened again.'],
  springs: ['BOING.', 'There goes the ninth floor!'],
  opens: ['A window is open again.', 'Somebody wants fresh air.'],
  lifts: ['Up you go.', 'Mind the hook!', 'Lift with the knees.', 'By crane! Like a piano.'],
  knocks: ['Thud. Sorry. Thud.', 'It has a cushion on it!', 'Come in! It is open now.', 'Was that the doorbell?'],
  winds: ['Once round, and in.', 'It is winding us up.', 'Round again? I feel ill.', 'Like spaghetti. In we go.'],
  slides: ['And the rest. Swish.', 'Who put soap here?', 'Whoops. Good evening.'],
  tows: ['It shook me in!', 'One pothole, and I am in.'],
  pops: ['Better one third than all.'],
} as const satisfies Partial<Record<Gesture, readonly string[]>>;

/** What to do, for whoever has tried for a while and still has not found out. */
export const RULE_PROMPT: Readonly<Record<RuleId, string>> = {
  slosh: 'Shove with the sway.',
  carpet: 'One firm. Quick: another!',
  wave: 'Hold on: three rounds.',
  asleep: 'Tap softly. Shh.',
  band: 'Drum beats: let go.',
  soap: 'Hold. Bubble full? Go.',
  whistle: 'Stack. Then the whistle.',
  stamps: 'Three stamps. Then shove.',
  jetlag: 'Their breath, not ours.',
  floors: 'Fold it. Then shove.',
};
/** The same for whoever plays by key, where it takes another one. */
export const RULE_KEYS: Readonly<Partial<Record<RuleId, string>>> = {
  stamps: 'F stamps. Space shoves.',
  floors: 'F folds. Space shoves.',
};

/** On the card after a burst: how many it has thrown out, how many of them walk back in, and how many have to be shoved in once more. */
export const SLIP_OUT = { out: 'THROWN OUT', back: 'BACK IN', gone: 'ONCE MORE' } as const;

/** A shove where nobody is left: they all are aboard, and there is only the cord. */
export const NOBODY: readonly string[] = ['Nobody left here. Pull!', 'That was a lamp post. Pull!', 'You are shoving air. Pull!', 'Even the cat is in. Pull!'];

/** The apprentices down there: something has jammed, you are on your way, it goes on again; the small bus has burst, and that was good enough; and nobody has come. */
export const JAMMED: Readonly<Record<'calls' | 'crooked' | 'done' | 'bang' | 'left', readonly string[]>> = {
  calls: ['Usta! It has jammed!', 'Usta! Can you come down?', 'It does not fold! Come!', 'We have folded a finger!'],
  crooked: ['That one went in crooked!', 'It is upside down! Come!'],
  done: ['Ah! With the knee!', 'It runs again! Go up!', 'So that is the trick.'],
  bang: ['BOOM. It runs again!', 'That is also a way.'],
  left: ['The road has fixed it.', 'We sat on it. It works.'],
};

/** Whoever folds, when all of a giant is in. */
export const PACKED: readonly string[] = ['One ferry, folded. Next!', 'Along the dotted line.', 'It goes on the shelf there.', 'Label it. Which way is up?', 'And that was a building.', 'Flat as a stamp.'];

/** A burst: this district is out again, and most of it comes back by itself. */
export const SPAT: Readonly<Record<'out' | 'back', readonly string[]>> = {
  out: ['Only this lot! Only these!', 'The others have not noticed.'],
  back: ['We know the way now.', 'Here we are again!', 'I had kept my place.'],
};

/** The road sign, by milestone. */
export const CITY_ROAD: Readonly<Record<(typeof ACT4.milestones)[number]['id'], string>> = {
  gangway: 'Something with a cushion.',
  'six-figures': 'Return tickets. In case.',
  'north-side': 'Wind. And a mill.',
  'both-shores': 'A rope. A long one.',
  quarter: 'A quarter, and olive oil.',
  third: 'A steamroller. Indoors.',
  'four-hundred': 'The first dark windows.',
  half: 'More in here than out there.',
  most: 'A free table in every cafe.',
  'three-quarters': 'One hears the traffic light.',
  'nine-hundred': 'One window is still lit.',
  'all-but-one': 'Everybody. Nearly.',
  million: 'One more?',
};

/** On the map. */
export const MAP = { title: 'WHO IS STILL OUT THERE?', here: 'WE ARE HERE', next: 'NEXT STOP', empty: 'EMPTY', locked: 'LATER', outside: 'still outside' } as const;

/** Stamped: the bus is out of the old town; all of a giant is in; a district is empty; the apprentices are stuck; and the last one. */
export const CITY_SHOUT = { city: 'BIG CITY!', swallowed: 'ALL IN!', emptied: 'NOBODY LEFT', jam: 'JAMMED!', million: '1,000,000', laps: ['OLEY!', 'OLEY, OLEY!', 'OLEEEEEY!', 'OLEEEEEEEY!'] } as const;

/** The end is quiet. What little is said, by stage. The words of the small voice are `MY_STOP`, in `stops.ts`. */
export const LAST_WORDS: Readonly<Record<Exclude<Stage, 'work'>, readonly string[]>> = {
  empty: ['Next, please.', 'Next?'],
  walk: ['Hm.'],
  queue: ['Is this the end of the line?'],
  over: ['It is quite roomy, actually.'],
};

/** What is said on the way to the last shove and after it, besides `LAST_WORDS`. Not in the core's log: whoever draws the ending asks for it. */
export const END_TALK = {
  half: 'I drove this?', mind: 'After you.', polite: ['Mind my knee, please.', 'So this is outside.', 'Mrau.'], flood: 'Oh no.',
  /** Under the words that end the game (`MY_STOP`): what they mean. */
  voice: 'Somebody wants to get off!',
  wrong: 'Oh. The next one.', home: 'all home', town: 'The whole town',
} as const;

/**
 * Under the million who pour out: a card about every four seconds, small words above and large ones below. For the numbers of the player's own
 * journey (`carried`, `pffts`, `folds`, `bursts`, `time`, `streak`) the second line stands under the number. No names: nobody has asked for one.
 */
export const CREDITS = {
  made: ['MADE WITH', 'TypeScript and PixiJS'],
  drawn: ['DRAWN IN CODE', 'every line, sound and letter'],
  carried: ['PEOPLE MOVED', 'most of them twice'],
  hiccups: ['HICCUPS', 'the one at the back'],
  catering: ['CATERING', 'one tray, never tipped'],
  air: ['SEA AIR', 'the third pocket from the left'],
  pffts: ['PFFFTS LET OUT', 'nobody has owned up'],
  steam: ['STEAM', 'the whole bathhouse'],
  springs: ['SPRINGS', 'tired, but proud'],
  folding: ['FOLDING', 'three apprentices, one knee'],
  folds: ['FLOORS FOLDED', 'along the dotted line'],
  bride: ['THE BRIDE', 'last in, first out'],
  music: ['WEDDING MUSIC', 'the brass band, seat four'],
  bursts: ['BURSTS', 'all of them on purpose'],
  approved: ['APPROVED BY', 'counter nine (closed)'],
  stunts: ['STUNTS', 'whoever sat by the door'],
  cat: ['CAT, AS ITSELF', 'paid in fish'],
  time: ['TIME ON THE ROAD', 'the last stop is the longest'],
  landings: ['SOFT LANDINGS', 'forty thousand supporters'],
  elbows: ['ELBOWS', "everybody's"],
  streak: ['GOOD SHOVES IN A ROW', 'we felt every one'],
  stop: ['GOT OFF AT THIS STOP', 'a million people'],
  asked: ['HAD ASKED TO GET OFF', 'one of them'],
  hand: ['AND THE HAND', 'you. Thank you.'],
} as const satisfies Readonly<Record<string, readonly [string, string]>>;
/** The second line of a card if the number is 0. */
export const CREDITS_NONE = { bursts: 'nobody will believe it' } as const satisfies Partial<Record<keyof typeof CREDITS, string>>;
/** On the card of the pfffts, under their number, once there has been one: how long the longest took. */
export const END_LONGEST = ['one of them took', 'seconds'] as const;
/** Beside the ring that fills while one holds. What the sign at the end asks is `CITY_ROAD.million`. */
export const END_SKIP = 'Keep holding to skip';
