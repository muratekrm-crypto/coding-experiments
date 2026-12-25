/**
 * Every word of the interface: what is printed on forms, chalked on the shutter and written in
 * margins. What people say, and what the player says to them, is in `words/`.
 *
 * Whatever can be chosen says plainly what it does. The charm stands beside it: in what somebody
 * chalked behind a word, in small print and in what a thing looks like.
 *
 * For a translation: nothing is glued together from pieces outside this file. Whatever depends on a
 * number or a name is a function here. Papers grow with their text, about half as long again fits.
 */

const two = (value: number) => String(Math.floor(value)).padStart(2, '0');

/** `1250` → `1,250`. */
export const number = (value: number): string => String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, ',');
export const lira = (value: number): string => `${number(value)}\u00a0lira`;
/** Minutes since midnight. */
export const hour = (minute: number): string => `${Math.floor(minute / 60)}:${two(minute % 60)}`;
/** A number and its word never part at the end of a line, here as with money. */
export const day = (value: number): string => `Day\u00a0${value}`;
export const moment = ({ day: on, minute }: { day: number; minute: number }): string => `${day(on)}, ${hour(minute)}`;

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

// ---------------------------------------------------------------------------------------------
// Papers in the game
// ---------------------------------------------------------------------------------------------

/** The job card. The owner of the shop had a thousand of them printed, long ago. */
export const CARD = {
  shop: 'Sabri Usta',
  trade: 'Repair of motor cars',
  street: '7th Street, No. 14, Demirkuyu',
  title: 'Job card',
  number: 'No.',
  day: 'Day', owner: 'Owner', plate: 'Plate', car: 'Car',
  fault: 'The trouble is',
  point: 'point at the part',
  work: 'What it needs',
  price: 'Price',
  dearer: 'Ask for more', cheaper: 'Ask for less',
  give: 'Tear it off and hand it over',
  copy: 'Customer’s copy',
  /** The small print at the foot of every form: who printed it, when and how many. */
  printer: 'Mürekkep Balığı Printing House, Demirkuyu · 20 × 50 · with one copy',
  stamp: ['Sabri Usta', '7th Street No. 14', 'Demirkuyu'],
} as const;

/** In pencil, behind a line on the job card. Never on the half that the customer gets. */
export const BILL = {
  original: 'new', copy: 'copied', used: 'used',
  /** Setting right, cleaning, mending: nobody sells you that. */
  nothing: 'nothing to buy',
  leaves: (sum: string): string => `${sum} for you`,
  loses: (sum: string): string => `${sum} out of your pocket`,
  together: 'together',
  /** What you said you'd do, short enough for one line. */
  short: { replace: 'a new one', adjust: 'set right', clean: 'cleaned', mend: 'mended for now', nothing: 'nothing wrong', later: 'I’ll look again' },
} as const;

/** What you can say when a car is given back and in every other talk about one. The other sentences are in `words/you.ts`, where these two will be one day. */
export const SAYING = {
  tomorrow: 'Can you leave it till tomorrow?',
  /** In place of “No charge.”, for whoever has said that they don’t know yet. */
  notFound: 'I couldn’t find it.',
  /** Once you have pointed at the part. */
  say: 'Say it',
  never: 'Never mind',
} as const;

/** What lies in front of you while somebody holds out a hand for the old part. */
export const OLD = {
  cloth: 'off this car',
  bare: 'Nothing on the cloth.',
  box: 'Broken parts',
  boxed: (part: string): string => `${part}, from another car`,
  gone: 'I’ve thrown it away.',
  give: (part: string): string => `Give them this: ${part}`,
} as const;

/** On your own scrap of paper, beside a notebook that belongs to somebody else. */
export const THEIRS = {
  light: 'Turn it to the light',
  shade: 'Turn it away',
  give: 'Give it back',
} as const;

/** Without a word, for whatever somebody has told you. The other answer is in `words/you.ts`. */
export const NOD = 'Nod';

export const ASKING = {
  /** Written small under the questions, for whoever doesn't want to ask any more. */
  enough: 'That’s all.',
} as const;

export const CALENDAR = {
  dealer: 'Topaç Tyres',
  motto: 'Goes round, comes round',
  address: '3rd Street, No. 7, Demirkuyu',
  tear: 'Tear off the day',
  dish: 'Dish of the day',
} as const;

/** On the lower part of a leaf. One a day, over and over. */
export const LEAVES = [
  { dish: 'Lentil soup, rice, quince in syrup', says: 'Whoever hurries drinks his tea twice: once hot, once off his shirt.' },
  { dish: 'Beans with butter, pickles', says: 'A borrowed spanner has long legs.' },
  { dish: 'Stuffed peppers, yoghurt', says: 'Ask the price before you sit down and the news after.' },
  { dish: 'Leek with carrots, bread', says: 'The road is as long as your worst tyre.' },
  { dish: 'Meatballs, potatoes', says: 'He who knows everything has never opened a gearbox.' },
  { dish: 'Whatever is left', says: 'A good neighbour knocks. A better one brings soup.' },
  { dish: 'Chicken, rice, more rice', says: 'On Sundays even a donkey walks slower.' },
  { dish: 'Chickpeas, onion salad', says: 'New day, same bolt.' },
  { dish: 'Aubergine, somehow', says: 'Tea goes cold for nobody but the one who talks.' },
] as const;

export const TIN = {
  title: 'In the tin',
  owed: 'Owed',
  shut: 'Shut the tin',
} as const;

export const BOOK = {
  next: 'Turn the page', previous: 'Turn back',
  shut: 'Shut the notebook',
  empty: 'Nothing here yet.',
} as const;

export const NOTICE = {
  read: 'Got it',
  /** In place of that, when something is offered that can also wait. */
  later: 'Not yet',
  copy: 'Copy as text',
} as const;

/** Chalked on Sabri's slate the first time somebody hesitates. The keys are drawn, the words are few. */
export const HINTS = {
  walk: 'Walk',
  look: 'Look round',
  lean: 'Lean in',
  leave: 'Step back',
  act: 'Take hold',
  pull: 'Hold and pull',
  sweep: 'Hold and wipe along',
  tool: 'Change tools',
  putdown: 'Put it down',
  book: 'Your notebook',
  dock: 'Round the car',
  card: 'Your pad',
} as const;
export type HintName = keyof typeof HINTS;

// ---------------------------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------------------------

export const TITLE = {
  name: ['Good', 'as', 'New'],
  /** Under the title, by the sign painter. */
  trade: 'Repairs · 7th Street No. 14',
  signed: 'painted by Kemal, twice',
  goOn: 'Continue',
  begin: 'New game',
  drawer: 'Saved games',
  settings: 'Settings',
  /** To the page with nothing but noises, if this build has one. */
  listen: 'Only listen',
} as const;

export const PAUSE = {
  /** On a piece of cardboard on a string, as every shop on the street has one. */
  sign: ['Gone for tea', 'back in a minute'],
  goOn: 'Continue',
  goOnAbout: 'up with the shutter',
  drawer: 'Saved games',
  settings: 'Settings',
  title: 'Close the shop',
  /** Only while it is true. */
  titleAbout: 'your game is saved',
} as const;

export const LOADING = {
  steps: ['Sweeping the floor', 'Putting the kettle on', 'Hanging up the spanners', 'Waking the street'],
  failed: 'Something didn’t load.',
  again: 'Try again',
} as const;

/** On a sheet of plain paper in front of the shutter, when there is no picture at all. */
export const NO_PICTURE = {
  /** The browser has no WebGL 2, or keeps it to itself. */
  missing: {
    title: 'Too dark to work',
    text: 'This game draws a workshop in 3D, and this browser won’t let it. (It asks for something called WebGL 2.) One of these usually helps:',
    helps: [
      'Switch on “hardware acceleration” in the settings of your browser, then start it again.',
      'Open the game in another browser. Chrome, Edge, Firefox and Safari can all do it.',
      'If the computer is an old one, an update of its graphics driver may help.',
    ],
  },
  /** It could, and then the graphics card gave up. */
  lost: {
    title: 'The lights went out',
    text: 'The graphics card has stopped drawing. Your game is safe, and goes on where it was as soon as there is a picture again.',
    helps: [
      'Most of the time it comes back by itself within a few seconds.',
      'If not, close other games and videos, and try again.',
    ],
    again: 'Try again',
  },
} as const;

/** Small slips, each said once. */
export const ONCE = {
  mute: 'There is no sound on this computer right now. You can play all the same: watch the belt, the lamp and the tea.',
  /** Somebody has worked on it, has heard it run, and still stands before an open bonnet. Says what was heard, and nothing about why. */
  up: {
    well: 'Nothing left to be heard, and the bonnet is still up.',
    nearly: 'It runs, more or less, and the bonnet is still up.',
    badly: 'It still complains, and the bonnet is still up.',
  },
  down: 'Shut it',
  /** The bonnet is down. Whether that car is mended is not for a slip of paper to say. */
  give: 'The bonnet is down, and somebody is waiting for this car.',
  hand: 'Give it back',
  /** The browser draws without the graphics card. */
  card: 'This browser draws the shop without the graphics card, and that takes ages. Look for “graphics acceleration” or “hardware acceleration” in its settings, switch it on and start it again.',
  /** The game had to help a slow computer while somebody was playing. */
  simpler: 'That was a lot to draw for this computer. The picture is a little simpler now, so that everything moves. The settings can change it back.',
} as const;

/** Chalked on the inside of the shutter while a car drives off behind it. */
export const FAREWELL = {
  out: (at: string): string => `out at ${at}`,
  back: (at: string): string => `back at ${at}`,
  /** For whoever has a screen reader. Everybody else simply clicks. */
  hurry: 'Don’t wait for it',
  next: 'The next one',
  /** The same car stands in front of the door again. */
  again: 'It’s back',
  enough: 'That’s enough for today',
  /** What one hears of it, and nothing one couldn't hear. The next time it is the next line. `quiet` leaves with two short ones on the horn, and everything after `chirps` comes back. */
  heard: {
    quiet: [
      'Not a sound, and then two toots at the corner. In this street that is applause.',
      'Not a squeak. You won’t see it again before spring. That is the trouble with good work.',
      'Nobody in the street looks up when it goes by. That is how you know.',
    ],
    chirps: [
      'One chirp when it pulls away. Let’s say it was a bird.',
      'It chirps at the corner, once. Sabri heard it. Nobody else will, before winter.',
    ],
    squeals: [
      'You can hear it as far as the crossroads. You can hear it turn round there, too.',
      'It screams all the way up the hill, and the dogs join in, one after the other. Then down the hill again.',
      'Windows open. Now the whole street knows where it was mended, and here it comes again.',
    ],
    whines: [
      'It sings all the way up the street, and round the corner, and back.',
      'A thin, high song, as far as the crossroads. There it turns round.',
    ],
    belt: ['The red lamp went with it. It comes back on a rope.'],
    bolt: ['Something of it is still in your dish. It is coming back for that.'],
    still: ['It doesn’t start. Three men push it out into the street, have a think, and push it in again.'],
  },
  /** On a scrap of paper from the car, pushed under the shutter with the money. The first ones each know what was wrong with theirs. */
  thanks: {
    first: [
      'Twice round the block, to be sure. Nothing. I could hear the indicator. I never knew it made a noise.',
      'My daughter asks who turned the music off. I told her. She says thank you as well.',
      'The last man told me it was done, too. This time it is.',
      'The dog didn’t get up when I came home. He goes by the noise.',
    ],
    later: [
      'At home they put the tea on when they hear me at the bridge. There was no tea. Thank you, I suppose.',
      'My neighbour wants to know what I have done to it. I said nothing. I said who.',
      'I have been singing for a year, so as not to hear it. It turns out I can’t sing.',
      'I drove past my own house. I was listening.',
    ],
    /** It chirped, once. */
    chirps: [
      'It chirped once. I said good morning.',
      'One chirp at the corner. For that price it may.',
    ],
    /** Somebody has done up a nut until its thread gave way. */
    spoilt: 'One of the nuts goes round and round and never arrives. I know people like that. Twenty less.',
    /** It has been back in between: once, or more than once. */
    again: 'Now it’s quiet. Less ten for the petrol of coming twice.',
    often: 'I told them at home where I have been all morning. They don’t believe me either.',
  },
} as const;

export const DRAWER = {
  title: 'Saved games',
  shut: 'Shut the drawer',
  names: { auto: 'Autosave', 1: 'Folder 1', 2: 'Folder 2', 3: 'Folder 3' },
  money: 'In the tin',
  empty: 'Empty',
  damaged: 'Damaged. Tea got into it.',
  damagedSpare: (when: string): string => `The save before it is fine: ${when}.`,
  damagedNone: 'There is no earlier save.',
  newer: 'Saved by a newer version of the game.',
  newerSafe: 'It is safe. Only that version can open it.',
  unknown: 'Can’t be read right now.',
  unknownSafe: 'The folder is in there, it just won’t come out. Nothing is lost.',
  noPicture: 'no picture',
  open: 'Load',
  before: (when: string): string => `Load the save before: ${when}`,
  keep: 'Save here',
  copy: 'Copy as text',
  paste: 'Paste a copied game',
  away: 'Delete',
  again: 'Try again',
  copyNow: 'Copy this game as text',
  copied: 'Copied. Paste it somewhere safe.',
  copyRefused: 'Your browser won’t let the game copy. The text is selected: press Ctrl+C, or Cmd+C on a Mac.',
  copyShut: 'Done',
  pasteTitle: (folder: string): string => `Paste the text for ${folder} here`,
  pasteHint: 'The whole text, from the first letter to the last.',
  pasteDo: 'Save it here',
  leaveIt: 'Cancel',
  pasted: 'Saved in this folder.',
  kept: 'Saved.',
  thrown: 'Deleted.',
  wait: 'A moment.',
} as const;

/** A question on paper: a sentence or two, and the answers written under it. */
export const QUESTIONS = {
  /** A new game while the autosave holds one. */
  begin: {
    text: (when: string): string => `You have a game already: ${when}. A new one takes its place.`,
    keep: (folder: string): string => `Save the old one in ${folder} first`,
    keepOver: (folder: string, when: string): string => `Save the old one in ${folder}, over ${when}`,
    lose: 'Delete it and begin',
    cancel: 'Leave everything as it is',
  },
  /** The same, but the storage doesn't say what there is. */
  beginBlind: {
    text: 'Saved games can’t be read right now, so nobody can see whether you have one already. If you do, a new one takes its place.',
    lose: 'Begin anyway',
    again: 'Try again',
    cancel: 'Leave everything as it is',
  },
  /** The same, but what is there can't be opened by this version. */
  beginDamaged: {
    text: 'There is an autosave that can’t be opened now. A new game takes its place.',
    lose: 'Delete it and begin',
    cancel: 'Leave everything as it is',
  },
  over: {
    text: (folder: string, when: string): string => `${folder} already holds a game: ${when}. The new one takes its place.`,
    yes: 'Replace it',
    cancel: 'Keep the old one',
  },
  open: {
    text: 'You are in the middle of a game, and only the autosave has it. The game you load takes its place.',
    keep: (folder: string): string => `Save this one in ${folder} first`,
    keepOver: (folder: string, when: string): string => `Save this one in ${folder}, over ${when}`,
    yes: 'Delete it and load the other',
    cancel: 'Stay in this game',
  },
  away: {
    /** `when` is null if nobody can read what is in there. */
    text: (folder: string, when: string | null): string => `Delete ${folder}${when === null ? '' : `, with ${when} in it`}? This can’t be undone.`,
    yes: 'Delete it',
    cancel: 'Keep it',
  },
  leave: {
    text: 'This game isn’t saved. It is gone when you close the page.',
    copy: 'Copy as text',
    yes: 'Close the shop anyway',
    cancel: 'Stay in this game',
  },
} as const;

/** The game open twice: both write into the same folder. */
export const TWICE = {
  text: 'The game is open in another tab too. Both save in the same place, and the last one wins. Close one of them.',
} as const;

export const SETTINGS = {
  title: 'Settings',
  /** The chart they are printed on came with a crate of grease. */
  brand: 'Kirpi Grease',
  chart: 'Table No. 7: settings for all models and all moods',
  back: 'Hang it back up',
  printer: 'Mürekkep Balığı Printing House, Demirkuyu · 500 sheets, two colours',
  usual: 'Reset to defaults',
  on: 'yes', off: 'no',
  forgotten: 'Your browser won’t keep these. They last until you close the page.',
  tabs: { picture: 'Picture', sound: 'Sound', mouse: 'Mouse', keys: 'Keys', comfort: 'Comfort', reading: 'Reading' },
  rows: {
    quality: ['Quality', 'How much the picture asks of your computer'],
    sharpness: ['Sharpness', 'Lower is faster'],
    fullscreen: ['Full screen', ''],
    brightness: ['Brightness', 'For dark rooms and bright ones'],
    master: ['Everything', ''],
    engine: ['Engines', ''],
    hands: ['Hands and tools', ''],
    street: ['The street', ''],
    voices: ['People', ''],
    music: ['Music and radio', ''],
    interface: ['Paper and menus', ''],
    sensitivity: ['Look speed', 'How fast the view turns with the mouse'],
    cursorSpeed: ['Hand speed', 'How fast the hand moves while you lean in'],
    invertY: ['Invert up and down', 'Mouse up looks down'],
    lockPointer: ['Capture the mouse', 'If not, drag to look round'],
    edgeTurn: ['Turn at the edge', 'Only while the mouse isn’t captured'],
    fov: ['Field of view', 'Wider helps against feeling sick'],
    headBob: ['Head bob', 'While you walk'],
    shake: ['Shaking', 'Upper limit for all shaking'],
    cuts: ['Lean in without moving the view', 'It is there at once'],
    follow: ['View follows the hand', 'While you lean in'],
    calm: ['Still paper', 'Papers don’t slide or turn'],
    smooth: ['Smooth puppets', 'People move on every frame, not twelve times a second'],
    subtitles: ['Subtitles', ''],
    subtitleSize: ['Size of the subtitles', ''],
    paperSize: ['Size of the papers', 'Questions, cards, tags'],
    names: ['Names of parts', 'A tag on what you point at'],
    soundMarks: ['Captions for sounds', 'A rap on metal, a car outside'],
    soundPaper: ['Sounds as paper', 'They fly up where a car makes them'],
    soundPaperLarge: ['Larger paper sounds', 'Easier to see'],
    hints: ['Hints', 'A key in chalk when you hesitate'],
  },
  qualities: { auto: 'automatic', low: 'low', medium: 'medium', high: 'high' },
  soundPapers: { off: 'never', near: 'close by', always: 'always' },
  sizes: ['small', 'medium', 'large', 'very large'],
  example: 'It goes pat, pat, nothing, pat.',
  exampleWho: 'Fikret',
  degrees: (value: number): string => `${Math.round(value)}°`,
  times: (value: number): string => `× ${value.toFixed(value < 1 ? 2 : 1)}`,
  percent: (value: number): string => `${Math.round(value * 100)}`,
  keys: {
    first: 'Key', second: 'Or',
    press: 'Press a key',
    none: 'none',
    /** Shows only where one points and no label is. */
    add: 'add',
    esc: 'Esc cancels',
    clash: (key: string, others: readonly string[]): string => `${key} is also on ${others.map((name) => `“${name}”`).join(' and ')}. One of them needs another key.`,
    reserved: 'Esc belongs to the browser and always means pause.',
    last: 'The game can’t be played without this one. Give it another key first.',
    unknown: 'The browser doesn’t know this key.',
    how: 'Choose a label, or the empty place beside it, and press a key. Backspace takes a label off.',
    walking: 'Walking', leaning: 'Leaning in', always: 'Everywhere', tools: 'Tools',
  },
} as const;

/** What the keys do, by the names in `src/input/actions.ts`. */
export const ACTIONS = {
  'act': 'Take hold, use',
  'lean': 'Lean in, step back',
  'walk.forward': 'Forward',
  'walk.back': 'Back',
  'walk.left': 'Left',
  'walk.right': 'Right',
  'look.left': 'Look left',
  'look.right': 'Look right',
  'look.up': 'Look up',
  'look.down': 'Look down',
  'dock.left': 'Round the car, left',
  'dock.right': 'Round the car, right',
  'dock.leave': 'Step back',
  'tool.next': 'Next tool',
  'tool.previous': 'Previous tool',
  'tool.1': 'Tool 1', 'tool.2': 'Tool 2', 'tool.3': 'Tool 3',
  'tool.4': 'Tool 4', 'tool.5': 'Tool 5', 'tool.6': 'Tool 6',
  'tool.7': 'Tool 7', 'tool.8': 'Tool 8', 'tool.9': 'Tool 9',
  'putdown': 'Put it down',
  'card': 'Job card',
  'book': 'Notebook',
  'pause': 'Pause',
} as const;

/** Keys without a letter on them. */
export const KEYS: Readonly<Record<string, string>> = {
  Mouse0: 'left button', Mouse1: 'wheel button', Mouse2: 'right button', Mouse3: 'thumb back', Mouse4: 'thumb front',
  WheelUp: 'wheel up', WheelDown: 'wheel down', Space: 'space',
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Backspace: 'back space',
};

// ---------------------------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------------------------

const KEEP = 'You can go on playing, but this game is gone when you close the page. To keep it, copy it as text.';

/** What `src/app/save.ts` has to say. `warn`: the player can lose something and may want to act. */
export const SAVING = {
  blocked: { level: 'warn', text: `Your browser doesn’t let the game save anything. ${KEEP}` },
  full: { level: 'warn', text: `Your browser has no room left for saved games. ${KEEP} As soon as there is room, it is saved by itself.` },
  slow: { level: 'warn', text: `Your browser’s storage doesn’t answer, so the game can’t be saved. ${KEEP}` },
  safe: { level: 'aside', text: 'Saving works again. Nothing was lost.' },
  second: { level: 'aside', text: 'The usual place for saves doesn’t work right now, so this one went into another. It is safe.' },
  unsaved: { level: 'warn', text: 'The game could not be saved. The last save is still there.' },
  nogame: { level: 'aside', text: 'There is no game to save yet.' },
  empty: { level: 'aside', text: 'Nothing is saved here.' },
  spare: { level: 'warn', text: 'A save here was damaged. This is the last good one:' },
  nospare: { level: 'aside', text: 'There is no earlier save here.' },
  older: { level: 'warn', text: 'Not all saved games can be read right now. There may be a later one than this.' },
  damaged: { level: 'warn', text: 'This save is damaged and can’t be opened, and there is none before it.' },
  newer: { level: 'warn', text: 'This save comes from a newer version of the game. It is safe, but only that version can open it.' },
  unfit: { level: 'warn', text: 'This save can’t be opened. Nothing in it was changed.' },
  unreachable: { level: 'warn', text: 'The browser’s storage doesn’t answer, so saved games can’t be shown. They are not lost. Try again in a moment.' },
  stuck: { level: 'warn', text: 'This save could not be deleted. Try again in a moment.' },
  nosave: { level: 'warn', text: 'This is not a complete saved game. Copy the whole text, from the first letter to the last.' },
} as const satisfies Record<string, { level: 'aside' | 'warn'; text: string }>;

/** Behind a notice that speaks of one certain save. */
export const when = (glance: { day: number; minute: number }): string => `${moment(glance)}.`;

// ---------------------------------------------------------------------------------------------
// The complaints box
// ---------------------------------------------------------------------------------------------

const jerks = (times: number): string => (times === 1 ? '1 jerk' : `${number(times)} jerks`);

/** Every office and many a shop has a small box for these. Sabri's has been empty since he put it up. */
export const COMPLAINTS = {
  /** On the shutter while the game is paused, and in small chalk behind it. */
  menu: 'Wishes and complaints',
  menuAbout: 'none so far',
  title: 'Wishes and complaints',
  turkish: 'Dilek ve şikâyet',
  use: 'Form 7, for shops and ferries',
  /** Nobody has ever filled one in. */
  number: 'No. 000001',
  please: 'What was wrong, or what do you wish for? In any language, as long as you like.',
  /** Sabri has written this beside it. */
  sabri: 'Write it down, please. I don’t hear so well.',
  honest: 'Nothing is sent. It goes only where you paste it.',
  along: 'What goes along with it is on the back.',
  copy: 'Copy it',
  turn: 'Turn it over',
  turnBack: 'Turn it back',
  shut: 'Put it away',
  copied: 'Copied. Now paste it where the maker can read it.',
  printer: 'Mürekkep Balığı Printing House, Demirkuyu · 500 sheets, sent instead of 500 job cards',

  back: 'What goes along',
  backAbout: 'Typed by the shop itself. This and what you wrote, and nothing else.',

  /** The text that is copied: what somebody wrote, then the back. */
  blank: '(Nothing was written on the front.)',
  divider: '--- On the back, typed by the shop itself ---',

  game: (build: string | null, played: string): string => `Good as New, ${build === null ? 'straight from the workbench' : `build ${build}`}. Time in the shop: ${played} min.`,
  /** Metres and degrees, so that somebody else can go and stand there. */
  stood: (place: string, when: string, x: string, z: string, yaw: string): string => `Where: ${place}, ${when} (x ${x}, z ${z}, turned ${yaw}°).`,
  nowhere: 'Where: not in the shop yet.',
  smooth: (rate: string, twentieth: string, hundredth: string, worst: string): string =>
    `How smooth: ${rate} pictures a second. One in 20 took ${twentieth} ms, one in 100 took ${hundredth}, the worst ${worst}.`,
  unseen: 'How smooth: nobody has looked long enough to say.',
  ready: (title: string, letters: string, shaders: string): string => `Ready after ${title} s: first letter ${letters} s, shaders ${shaders} s.`,
  card: (card: string, soft: boolean): string => `Graphics card: ${card}${soft ? '. NOT A REAL ONE, the processor draws' : ''}.`,

  byPlace: 'Place by place (ms: one in 20, one in 100, the worst; a jerk is more than 50 ms):',
  at: (place: string, quality: string, sharp: number, rate: string, twentieth: string, hundredth: string, worst: string, long: number, time: string): string =>
    `${place}, ${quality}${sharp < 1 ? `, sharpness ${Math.round(sharp * 100)} %` : ''}: ${rate} a second, ${twentieth} / ${hundredth} / ${worst} ms, ${jerks(long)}, ${time} min`,
  settling: (rate: string, worst: string, long: number): string => `first two seconds after a break: ${rate} a second, worst ${worst} ms, ${jerks(long)}`,
  places: { title: 'the title', standing: 'on foot' } as Readonly<Record<string, string>>,
  dock: (name: string): string => `at the ${name}`,
  elsewhere: (places: number): string => `and ${places} more, where it was shorter`,

  computer: (browser: string, system: string, cores: string, memory: string): string => `Computer: ${browser} on ${system}, ${cores} cores, ${memory} GB of memory.`,
  screen: (size: string, density: string, screen: string, rate: string): string => `Window ${size} at ${density}, screen ${screen}, ${rate} pictures a second.`,
  unknown: 'unknown',
  sound: { locked: 'No sound yet.', starting: 'No sound yet.', running: 'Sound works.', none: 'No sound.' },
  lock: { missing: 'Mouse can’t be captured.', never: 'Mouse never captured.', granted: 'Mouse captured.', refused: 'Mouse not given to the game.' },
  saves: (trouble: string | null): string => (trouble === null ? 'Saving works.' : `Saving doesn’t work (${trouble}).`),
  fullscreen: { missing: 'Full screen not allowed.', never: 'Full screen not used.', used: 'Full screen used.', refused: 'Full screen refused.' },
  lost: (times: number): string => (times === 0 ? 'Picture never lost.' : `PICTURE LOST ${times} ×.`),

  fine: 'Went wrong: nothing the shop has noticed.',
  wrong: 'Went wrong:',
  fault: (times: number, what: string, where: string): string => `${times} × ${what}${where === '' ? '' : ` (${where})`}`,
  others: (times: number): string => `and ${times} × something else`,
  idle: 'Done last: nothing worth a line.',
  done: 'Done last, by the time in the shop:',
} as const;
