import type { Refusal } from '../commands.ts';
import type { KindId } from '../index.ts';
import type { SaveError } from '../save/save.ts';
import type { Reason } from '../state.ts';

/**
 * All the words of Act I but the names of kinds, parts and milestones, which are in `act1.ts`. Data only: the view picks the line and
 * the moment, with dice of its own. A speech bubble holds 28 characters, a button 14, a one-line note 60; `text.test.ts` counts.
 */

// Why it burst, and why not

/** Why it burst, in the driver's words. The first line says it plainly; the others are for the times after that, and name the cause, too. */
export const WHY: Readonly<Record<Reason, readonly string[]>> = {
  full: ['One too many. It happens.', 'No room left. Not even for air.', 'Full is full. The roof told me.', 'We were over by one elbow.'],
  inhale: ['They breathed in, and you shoved.', 'First they breathe out. Then you shove.', 'Shoved while they were full of air.'],
  hurry: ['Too soon. The last one was still wobbling.', 'Too fast. Let them settle first.', 'One after the other. Not one into the other.'],
  lean: ['Pressed too long. The door gave in.', 'You leaned on it until it popped.'],
  jolt: ['Something shook the bus.', 'One jolt, and off went the lid.'],
  air: ['Too much air. Push it to the door.', 'It was half air. Expensive air.', 'They would have fitted without the air.'],
};

/** Where `cause.tip` knows more than the reason: `WHY_TIP[cause.tip] ?? WHY[cause.reason]`. */
export const WHY_TIP: Readonly<Partial<Record<string, readonly string[]>>> = {
  breath: ['Too full, and then everybody breathed in.', 'This tight, one deep breath is enough.'],
  hiccupper: ['The hiccupper hiccupped. That did it.', 'Hic. And that was the bus.'],
  traffic: ['They honked us apart.', 'One honk, and everybody jumped.'],
};

/** Beside the door, to whoever has just missed the moment. The first one of each says what to do; the colour is that of the door while one should wait. */
export const BEAT = { early: ['Too early! Pink: wait.', 'Too early!'], late: ['Too late! Let go sooner.', 'Too late!'] } as const;
/** The oil, the shoehorn, the wrestler: what makes the next shoves slide in says so, and the shove that has had it. */
export const SLICK = { next: 'Shoehorn: next one is easy!', now: 'Easy!' } as const;
/** Under the number, as somebody gets in who needs the room of so many. */
export const FILLS = (places: number): string => `takes ${places} places`;

/** It burst with fewer people than before: some of them take the room of two. */
export const WIDE: readonly string[] = ['Big people! They fill two places.', 'Fewer people, but wider ones.'];

/** After a burst somebody in the street says where the coins in the purse come from. */
export const FOUND: readonly string[] = ['We found some of the coins!', 'Here. This fell on the road.', 'The rest rolled away. Sorry.'];

/** The driver, when the bus has just become larger: the same people pay less now, until it is full again. */
export const ROOMY: readonly string[] = ['Room for more. Fill it!', 'Bigger bus. Needs more people.', 'More room. Tight pays more!'];

/** What the driver says when a command cannot be done. Empty = says nothing. */
export const NO: Readonly<Record<Refusal, string>> = {
  'not-now': '',
  'hand-full': '',
  'hand-empty': '',
  nobody: '',
  'out-of-reach': 'Wait your turn!',
  'no-such-opening': '',
  'too-empty': "Empty? We don't drive empty.",
  'not-on-sale': '',
  'too-dear': "That's more than we have.",
  'nothing-to-use': '',
  'used-up': 'Only once a trip.',
  'no-such-command': '',
};

// Speech bubbles

/** The crowd, by what is happening to whoever speaks. */
export const BARKS: Readonly<Record<'waiting' | 'shoved' | 'squeezed' | 'crushed' | 'popped' | 'burst' | 'paying' | 'exhale', readonly string[]>> = {
  waiting: [
    'Is this the whole bus?', "I'm small if I try.", 'I can stand. Somewhere.', 'Only two stops. Honest.', "There's room. I can see it.",
    "I'll wait. I've had tea.", 'Looks cosy in there.', 'My whole family is in there.', 'I have until Thursday.',
    "No rush. I'm very late.", 'Is that window taken?', "I've been in tighter.", 'I hardly take any room.', 'Kaptan, just one more.', "I'm mostly coat.",
  ],
  shoved: [
    'Oh. Hello.', 'Yavaş! Yavaş!', "I'm going, I'm going.", 'Head first, then.', 'Mind the hat.', 'Where does this arm go?', 'Sorry, everyone. Sorry.',
    'Excuse all of me.', 'This side up, please.', 'Not that elbow.', 'This shirt was ironed.', 'Somebody take my bag.', 'Wish me luck.',
    'Good morning to your back.',
  ],
  squeezed: [
    'Very cosy.', 'Is that your elbow?', "That's my knee. Keep it.", "We're practically family.", 'There was a sandwich here.', "I'm standing on someone.",
    'My nose is in a hat.', "I'll just lean. On everyone.", 'Your scarf is in my mouth.', 'Nobody sneeze.', 'Is it my turn to breathe?',
    'We could be closer. Barely.', "Not a seat. That's me.", "I can't find my other hand.",
  ],
  /** Very squeezed: flat on the glass. */
  crushed: [
    'Eyvah!', 'Aman, aman, aman.', "I'm the shape of a door.", 'My moustache is bending.', 'I can see my own back.', 'Tell my family I fit.',
    'We are one person now.', 'Who has my feet?', 'Not my good glasses.', 'Kaptan! Kaptan!', 'Comfortable. Relatively.', "I'm mostly cheek now.",
    'The window likes me.', 'Mmmf.',
  ],
  /** Just popped in. */
  popped: [
    'Made it.', "Oh, it's lovely in here.", "I'm in! Nobody breathe.", 'There was room. See?', 'Hello, everyone.', 'My usual spot.', 'Warm in here.',
    'Is this a window seat?', 'Thank you for having me.', 'Which way is up?', 'Pop.', 'That was quick.', 'Maşallah, what a crowd.', "I'm getting off in June.",
  ],
  /** Sitting up in the street. */
  burst: [
    'Same time tomorrow?', "I've landed.", "Where's my other shoe?", 'That was my stop anyway.', 'My tomatoes!', 'Not my finest arrival.',
    'The sky. So roomy.', 'Again? Already?', 'I had a very good corner.', 'Eyvah, my simit!', 'Kaptan, my hat.', 'Count your noses.', "I'd like to go again.",
    "There's the sandwich.",
  ],
  paying: [
    'Buyurun.', 'Pass it forward.', "One fare. It's warm.", 'Exact change. Nearly.', 'From the lady at the back.', 'One for me, one for my bag.',
    'This is a button. Sorry.', 'I had it a minute ago.', "No change? I'll take tea.", 'Keep it. No, give it back.', "It's been through six hands.",
    "Somebody's coin. Take it.", 'Counting it again.',
  ],
  /** Breathing out: there is room. */
  exhale: [
    'Ahh.', 'Oh be!', 'Phew.', 'Room! Quick!', "Now, while we're thin.", 'Much better.', 'Free elbows!', "There's my other lung.", 'Briefly slim.',
    "Enjoy it. It won't last.", 'Out it goes.', 'I can feel my toes.', 'So this is space.', 'Come in while it lasts.',
  ],
};

/** In the queue, by kind: mix them with `BARKS.waiting`. The cat only stares, there and whatever else happens to it. */
export const KIND_BARKS: Readonly<Record<KindId, readonly string[]>> = {
  regular: ['Just going home.', 'Off to see my mother.', 'I travel light.', 'Same bus, same me.'],
  student: ['Exam at ten. It is eleven.', "I'll fit in the gap.", 'Is there a student fare?', "I've read about this."],
  auntie: ['Have you all eaten?', 'Elbows in, my children.', 'Move up. You heard me.', "Careful, there's soup.", 'I pay for the bags, too.'],
  sleeper: ['Zzz.', 'Five more stops…', 'Wake me at the end.', "I'm awake. I'm not.", 'Mmh. Pillow.'],
  baker: ['Still warm. No leaning.', 'Mind the loaves.', 'Smell first. Then move.', 'One tray, many elbows.'],
  wrestler: ["Gently. I'm shy.", "Sorry, I'm a bit slippery.", "I'll try to be small.", 'Nice bus. Small bus.'],
  musician: ['One tune for the road.', 'Mind my strings.', 'Requests? Short ones.', 'Faster! Sorry, habit.', 'Tips go in the hat.'],
  hiccupper: ['Hic!', 'Sorry. Hic.', "It'll pass. Hic.", 'I tried water. Hic!', 'Nearly gone. Hic!'],
  balloons: ['Mind the red one.', "I'm not letting go.", 'Hold my feet, please.', "We're all lighter now.", 'Squeak.'],
  cat: ['…', '.', '?', '!'],
};

/** Chalked on the road under somebody who is here for the first time: what they do to a bus. */
export const DEBUT: Readonly<Record<KindId, string>> = {
  regular: 'Going somewhere.',
  student: 'Thin. Pays half.',
  auntie: 'Two places, three fares. Calms everybody down.',
  sleeper: 'Goes in like a cushion. Slows the breath.',
  baker: 'Fresh bread! The next breath out is long.',
  wrestler: 'Enormous. The next three slide in on the oil.',
  musician: 'Faster breath, better fares.',
  hiccupper: 'Pays four fares. Shakes the bus. Hic!',
  balloons: 'Lifts the bus: more room, more wobble.',
  cat: 'Everybody makes room for the cat.',
};

/** The driver: by strain (easy below 0.6, tight to 0.85, alarm to 1, then the scream), as the bus pulls away, and after it burst. */
export const DRIVER: Readonly<Record<'easy' | 'tight' | 'alarm' | 'scream' | 'away' | 'burst', readonly string[]>> = {
  easy: [
    'Buyurun, buyurun!', 'Plenty of room.', 'Move to the back, please.', 'Come in, come in.', "Don't be shy.", "We go when we're full.",
    'Haydi, try the window!', 'Tea after this one.', 'Bring your cousins.', "Mind the step. Or don't.", 'Nice and easy.', "Go on, you'll fit.",
    'I have a good feeling.',
  ],
  tight: [
    'Still fine. Probably.', 'Did a seam just speak?', 'The springs have opinions.', 'Maşallah. Slowly now.', 'One more. Maybe two.',
    "That's a lot of shoes.", 'Everybody think thin.', "Yavaş. It's an old bus.", "It's holding. I think.", 'Careful with my bus.', 'Lovely. Shall we go? No?',
    'Breathe one at a time.', "I can't see my mirror.",
  ],
  alarm: [
    'Yavaş! The seams!', 'Please. My bus.', 'I can hear the stitches.', 'That noise is new.', 'Nobody cough.', 'We are full. We are FULL.', 'Aman, the roof!',
    'That whistling is us.', "I'd like to leave now.", 'Any second now.', 'Not the good rivets.', 'My mirror just left.', 'Hold it. All of it.',
  ],
  /** There is just time to pull away: every one of these says so. */
  scream: [
    'Go!', 'Now!', 'Pull it!', 'The cord!', 'Let me go!', 'Go, go, go!', 'Haydi, haydi!', 'Pull! PULL!', 'Now or never!', 'Leave! Leave!',
    'Cord, cord, cord!', 'Yes, NOW!',
  ],
  away: [
    'Haydi!', 'Hold on to each other.', 'Off we go, all of us.', 'Doors shut. Somehow.', 'First gear. Only gear.', 'Nobody touch anything.',
    'Fares forward, please.', 'Slowly over the bumps.', 'Maşallah, what a load.', 'Look at that. It moves.', 'Smooth. Nobody noticed.',
    'Lean left. All of you.', 'Off. Gently, gently.',
  ],
  burst: [
    'Well. Eyvah.', "We don't speak of this.", 'Everyone all right? Good.', 'That went well.', "I'll get the tape.", 'Has anyone seen my roof?',
    'Nobody saw that.', 'Back in, everyone.', 'Only a small leak.', 'It was a good roof.', 'I still have the wheel.', 'Tea. Then we try again.',
    'My springs need a moment.',
  ],
};

// Words stamped on the picture

/** By `receipt.grade`. */
export const CRAM: Readonly<Record<1 | 2 | 3, readonly string[]>> = {
  1: ['TIGHT!', 'SNUG!'],
  2: ['SARDINES!', 'NO GAPS!'],
  3: ['ONE PERSON!', 'MAŞALLAH!'],
};

/** Perfect shoves in a row: the first word is for two of them, the last stays for as long as it goes on. */
export const STREAK: readonly string[] = ['NEAT!', 'SMOOTH!', 'SHOW-OFF!', 'AFERİN!', 'OH, STOP IT!'];

/** What else is stamped: the charm has held the bus, a hundred are in, and a shove was on the beat (the same word as on the cards of the shop). */
export const SHOUT = { saved: 'NOT TODAY!', hundred: 'ONE HUNDRED!', perfect: 'PERFECT!' } as const;

/**
 * What each part does, in two or three plain words. They stand on the board over the part, for whoever does not read the card, and on the bus when the
 * part has been bolted on. Easy English, and the same words for the same thing: nobody should have to guess twice.
 */
export const DOES: Readonly<Record<string, string>> = {
  benches: '+3 places', shoehorn: '5th is easy', sill: 'First 4 easy', 'roof-rack': '+2 on roof', 'front-door': '+2 at door', 'evil-eye': 'Saves the bus', 'change-tray': 'More tips',
  'open-window': '+2 at window', 'mint-gum': 'Longer breath', 'second-hand': 'Two at a time', 'running-board': '+4 outside', megaphone: 'Breathe out!', goat: 'Calm crowd', hatch: 'New door',
  'tip-jar': 'More tips', bathtub: '+4 in the tub', cologne: 'Longer breath', 'wide-door': 'Faster door', whistle: 'Easy timing', accordion: 'Longer bus', horn: 'More money', tea: 'Calm crowd',
  wardrobe: '+4 at the back', plunger: '+1 each shove', 'disco-ball': 'More tips', suspenders: 'Steady bus', funnel: 'Better hatch', dish: 'More tips', chandelier: 'Calm crowd', piano: 'More money',
  weld: '+3 places',
  crew: 'Auto shoves', vent: 'Lets air out', panels: 'Bigger belly', snorkels: 'Less air', revolving: 'More at once', cord: 'Drives for you', pin: 'Wider push', yoga: 'Longer breath',
  pea: 'Crew on beat', corset: 'Steady bus', 'group-ticket': 'More money', foot: '+1 each shove', 'second-belly': 'New door', bellows: 'Lets air out', 'safety-pin': 'Saves the bus',
  cork: 'More money', organ: 'Air pays', net: 'Lose fewer', hose: 'Easy start', skirt: 'Easy shoves', foghorn: 'All shove', piston: 'Moves the air', glove: 'Push any time', siphon: 'Air pays',
  ballroom: 'Calm crowd', strip: 'Bigger again',
  string: 'Flat parcels', slide: 'Faster way in', postage: 'More money', doorbell: 'Rings for you', coach: 'More at once', 'small-tickets': 'More money', 'luggage-horn': 'Flat parcels',
  periscope: 'More warning', 'second-small': 'Faster bus', 'parcel-press': 'Flat parcels', apprentice: 'Drives for you', mattress: 'Softer bursts', stools: 'Room inside', tube: 'Go from inside',
  'false-floor': 'Hides a parcel', wax: 'Safe parcels', origami: 'Flat parcels', conveyor: 'Loads for you', cousin: 'Drives for you', seam: 'More room',
  hangar: 'Bigger bites', crane: 'Lifts for you', 'wrecking-ball': 'Shoves for you', 'red-carpet': 'Easy start', confetti: 'Longer breath', 'return-tickets': 'Lose fewer', 'coffee-urn': 'Better folding',
  windmill: 'Air pulls in', 'soap-bucket': 'Slides in', 'tow-rope': 'Pulls more in', 'oil-can': 'Fewer jams', turnstile: 'More money', hooter: 'Breathe out!', steamroller: 'More room',
  triplicate: 'More money', 'air-bag': 'Saves the bus', lane: 'More room',
};

/**
 * The same as a whole sentence, on the card: for the parts whose own words are more of a joke than a description. All others say it themselves, and there the two
 * or three words are enough.
 */
export const EFFECT: Readonly<Partial<Record<string, string>>> = {
  benches: 'Room for three more people.', shoehorn: 'Every fifth shove makes the next one easy.', 'roof-rack': 'Room for two more, up on the roof.', 'front-door': 'Room for two more, behind the door.', 'open-window': 'Room for two more, half outside.',
  'mint-gum': 'More time to shove: they breathe out longer.', 'second-hand': 'Each shove pushes in two people.', 'running-board': 'Room for four more, outside.', hatch: 'A second door. Drag people up there.', bathtub: 'Room for four more, on the roof.',
  accordion: 'A longer bus: room for more people.', wardrobe: 'Room for four more, at the back.', weld: 'Room for three more, every time.', goat: 'Every seventh shove calms everybody down.', funnel: 'Shoves through the hatch are easier.', whistle: 'It is easier to hit the good moment.',
  'wide-door': 'You can shove faster, one after the other.', 'tip-jar': 'Three perfect shoves in a row bring money.', 'change-tray': 'Two perfect shoves in a row bring money.', 'disco-ball': 'Long rows of perfect shoves bring more money.',
  panels: 'A bigger belly: room for more people.', strip: 'Again a bigger belly. As often as you like.', 'second-belly': 'One more door, at the front.', corset: 'The bus is calmer when they breathe.', ballroom: 'Pushing air out calms everybody down.', organ: 'Pushing air out brings money.',
};

/** The garage, for somebody who has never bought anything there. In bubbles the mechanic speaks. */
export const SHOP = {
  /** Over the last hook, and stuck on what hangs there for the first time. (On the red patch of a tag is `BUTTON.buy`.) */
  next: 'Next',
  fresh: 'NEW',
  hello: 'New parts for your bus!',
  now: ['You can buy this one!', 'Click it. I bolt it on.', 'Your money is enough!'],
  /** The prices are down, on a board over the rail: until when. And on the card: why. */
  sale: 'SALE until you buy',
  why: 'You did not buy, so: cheaper!',
  /** On the card. */
  click: 'Click to buy',
  /** Somebody wants what they cannot pay for: so much is missing, and what to do about it. */
  need: (missing: string): string => `${missing} more. Fill the bus!`,
  /** Over the last hook: so many people at once make it come; or nobody knows. */
  at: (people: string): string => `Get ${people} people on board!`,
  later: 'It comes later.',
} as const;

/**
 * What the money is about: under the purse; under the cloud, what it is and, while the bus is half empty, what makes it grow; on its star; and after a burst what
 * would have been paid, and what the neighbours have picked up. `row`: before what a row of perfect shoves has just added to the star.
 */
export const MONEY = { purse: 'MONEY', go: 'if you GO now', fuller: 'Full pays more', tight: 'TIGHT', row: 'In a row:', lost: 'LOST', found: 'FOUND' } as const;

/** Under the number of people: how full the bus is. */
export const HEADS = { aboard: 'ON BOARD', full: 'FULL!', record: 'NEW RECORD!', inside: 'IN HERE' } as const;

/** On the road sign: how many are missing, and what has come because they are not missing any more. */
export const GOAL = { more: 'more', got: 'NEW!', shop: 'in the shop', at: 'Shop:' } as const;

/** On the slip on which a new stamp of the album lands. */
export const SLIP = 'New stamp:';

/** Behind the pause: four pictures, and under each of them a few words; and a second page as soon as there is more to know. */
export const HOW = {
  title: 'How it works',
  steps: ['Shove people in while they breathe out.', 'Tight pays more: ×2, ×3! Too tight, and it bursts.', 'Pull GO! Now everybody pays into your purse.', 'Buy the yellow parts. They make the bus better.'],
  /** The second page: one picture more for each act that has been reached, from the second on. */
  acts: ['Air takes up room. Push it to the door or a vent.', 'Click the small bus inside. Fill it, pull GO: one parcel!', 'Now whole buildings get in. Each street has its own rule.'],
  more: 'New rules',
  first: 'The basics',
} as const;

/** After a burst, when the prices stay as they are: whoever can pay for something gets no sale. */
export const NO_SALE: readonly string[] = ['No sale. You have money!', 'You can buy this. No sale!'];
/** What the mechanic says when the prices come down. */
export const HAGGLE: readonly string[] = ['You buy nothing? Cheaper!', 'Still nothing? Even cheaper!', 'Please buy. Cheaper again!', 'Cheaper! I have children.', 'My last price! Buy, please.'];
/** And when it is sold at such a price: from now on the next one costs what it says. */
export const SOLD = 'Sold! The sale is over.';

/** The driver, about somebody who was let go over the cab, the side of the bus, or the sky. */
export const NOPE = {
  cab: ['Nope.', 'This seat is taken.', 'Not on my lap!', 'I drive. They sit. Back!'],
  wall: ['That is a wall.', 'The door. Try the door.', 'My paint!', 'It does not open there.'],
  sky: ['There is no upstairs.', 'They do not fly. Yet.', 'And now down again.', 'Up is full.'],
} as const;
/** Somebody who is being pressed and pressed and pressed: at first, after a while, and when they go in by themselves. */
export const TIRED = [
  ['Take your time.', 'Any moment now?', 'I felt that. Go on.'],
  ['Your arm is shaking.', 'Shall I do it myself?', 'My tea is getting cold.'],
  ['Fine. I walked.', 'There. Was that so hard?', 'I let myself in.'],
] as const;

/** After the hundredth: painted over the street, where the next act will begin. */
export const AFTER = { name: 'THE ROAD GOES ON', note: 'Nobody has said stop.', cloth: 'MAŞALLAH', driver: 'A hundred. In MY bus.' } as const;

// The interface

export const TITLE = 'One More Passenger';

export const BUTTON = {
  pullAway: 'Pull away',
  buy: 'Buy',
  pause: 'Pause',
  resume: 'Resume',
  settings: 'Settings',
  back: 'Back',
  exportSave: 'Export save',
  importSave: 'Import save',
  copy: 'Copy',
  load: 'Load',
  cancel: 'Cancel',
  startOver: 'Start over',
  erase: 'Yes, erase it',
  keep: 'Keep my bus',
} as const;

export const SETTING = {
  music: 'Music',
  effects: 'Sound effects',
  shake: 'Screen shake',
  flashes: 'Flashes',
  window: 'Easier timing',
  fullscreen: 'Fullscreen',
  on: 'On',
  off: 'Off',
} as const;

/** Headings and notes of the pause menu, the save dialogs and the reset. */
export const MENU = {
  paused: 'Paused',
  pausedNote: 'Everybody is holding their breath.',
  keys: 'Space shoves. Enter pulls away. Esc pauses.',
  windowNote: 'A longer moment to land each shove.',
  autosave: 'Saves by itself after trips and purchases.',
  exportTitle: 'Your save',
  exportNote: 'Copy this and keep it somewhere dry.',
  importTitle: 'Load a save',
  importNote: 'Paste a saved game here, then load it.',
  copied: 'Copied.',
  loaded: 'Loaded. Everyone is where you left them.',
  resetTitle: 'Start over?',
  resetNote: 'Everybody gets off. So do money and parts.',
} as const;

/** Why an import was refused (the `why` of `Game.load`), and what else can go wrong. */
export const ERROR: Readonly<Record<SaveError | 'copy' | 'store' | 'broken' | 'graphics' | 'graphicsHelp' | 'start' | 'startHelp', string>> = {
  empty: 'Nothing was pasted.',
  'not-a-save': 'That is not one of our saves.',
  damaged: 'Part of it is missing or changed.',
  newer: 'That save is from a newer version of the game.',
  invalid: 'It opens, but it makes no sense.',
  copy: 'Copy failed. Select the text by hand.',
  store: 'This browser will not keep a save. Export one.',
  /** A bubble of the driver: what was in the drawer does not open. */
  broken: 'Save broke. See pause menu.',
  graphics: 'This browser cannot draw the bus.',
  graphicsHelp: 'Turn on WebGL, or try another browser.',
  /** Something else went wrong before the first picture. */
  start: 'A wheel came off before we left.',
  startHelp: 'Load the page again. Your save is safe.',
};

/** The first minute: each one when it is first of use. */
export const PROMPT = {
  shove: 'Hold. Let go.',
  /** The two halves of the breath, always together, and the one that is now is lit. */
  inhale: 'They breathe in: wait.',
  exhale: 'They breathe out: now!',
  pullAway: 'Pull the cord.',
  burst: 'Leave before it bursts.',
} as const;

// Painted things

/** Over shop doors and on stop boards. All invented. */
export const SIGNS: Readonly<Record<'shop' | 'stop', readonly string[]>> = {
  shop: [
    'TEA, ALWAYS', 'BREAD & GOSSIP', 'ONE CHAIR BARBER', 'ROUND FRUIT ONLY', 'BUTTONS, LOOSE', 'UMBRELLAS & ADVICE', 'SINGLE SOCKS', 'KEYS CUT, MOSTLY',
    'THE HONEST PICKLE', 'RADIOS MADE LOUDER', 'SHOES WHILE YOU HOP', 'SOUP FOR LATE PEOPLE', 'MOUSTACHE CARE', 'LOST GLASSES FOUND', 'NAPS BY THE HOUR',
    'SEAMS MENDED',
  ],
  stop: [
    'NARROW DOOR', 'SQUEEZE SQUARE', 'CAT CORNER', 'BREATHLESS HILL', 'A BIT FURTHER', 'THE LEANING TREE', 'WAIT HERE, PROBABLY', "UNCLE'S BENCH",
  ],
};

/** For the painted band along the side of the bus. The first is the one it sets out with. */
export const BAND: readonly string[] = [
  'ROOM FOR ONE MORE', 'GO SLOW, ARRIVE FULL', 'MAŞALLAH, MY SPRINGS', "DON'T ENVY, GET IN", 'BREATHE OUT, FRIEND', 'MY HEART HAS NO SEATS',
  'IT FIT YESTERDAY', 'PATIENCE, THEN ELBOWS', 'SMALL CAB, BIG BELLY', 'NOBODY IS EXTRA', 'PUSH WITH LOVE', 'SORRY ABOUT YOUR HAT',
];

/**
 * The promise on the road sign. It goes by what the goal says waits at the next milestone, not by the milestone, so that it stays
 * true when the numbers move: a kind of passenger, or else a part, or the end of the act.
 */
export const ROAD: { readonly kind: Readonly<Record<Exclude<KindId, 'regular'>, string>>; readonly part: string; readonly end: string } = {
  kind: {
    student: 'A very thin student waits.',
    auntie: 'An auntie. Sit up straight.',
    sleeper: 'Someone napping. Shh.',
    baker: 'Smell that? Fresh bread.',
    wrestler: 'A wrestler, freshly oiled.',
    musician: 'A musician, mid-song.',
    hiccupper: 'Somebody. Hic. Is waiting.',
    balloons: 'Many balloons, one seller.',
    cat: 'A cat. Make room.',
  },
  part: 'Something new at the garage.',
  end: 'The belly begins there.',
};
