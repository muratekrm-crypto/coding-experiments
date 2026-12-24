import type { Guide } from '../acts/inside.ts';
import type { InsideKindId, InsideMoodId } from '../index.ts';

/**
 * All the words of Act III but the names in `act3.ts`. The same limits as in `text.ts`, and nothing is said twice in the three files.
 * Whatever is said by the other level comes from far away: small, and through a wall.
 */

/** More of `WHY_TIP`. `inside`: the small bus has burst in there. `away`: nobody was at the door out here. `walls`: it was the big one that pressed. */
export const INSIDE_WHY_TIP = {
  inside: ['The small bus burst. The big one felt it.', 'A pop in the belly. That was enough.'],
  away: ['You were inside. We were full.', 'We filled up while you were in there.', 'Nobody was at the door. I waved.'],
  walls: ['The big bus pressed on the small one.', 'Too tight out there for a full load in here.'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

/** Whoever is asked how it is in there. */
export const INSIDE_BARKS: Readonly<Record<InsideKindId, readonly string[]>> = {
  parcel: ['We are fine. We can see out.', 'This side up. Which side?', 'Do not bend. Too late.', 'Is this Thursday?'],
};

/** Somebody in there would like a bus: the first time, later, and one level further down. */
export const CALLING: Readonly<Record<'first' | 'again' | 'third', readonly string[]>> = {
  first: ['Hello? Does a bus stop here?'],
  again: ['Is anybody driving in here?', 'We are still waiting!', 'Psst. Down here.', 'It is getting tight in here!', 'One small bus, please!', 'Hello up there!'],
  third: ['There is a stop here, too.'],
};

/** The small driver, who is the big one's nephew: as you come in, as he drives off, when it bursts in there, and when it is tight around him. */
export const NEPHEW: Readonly<Record<'hello' | 'away' | 'burst' | 'sky' | 'thin', readonly string[]>> = {
  hello: ['Uncle says hello.', 'Same bus. Shorter legs.', 'Mind your head. All of it.', 'You again! Good.', 'It is dry in here, at least.'],
  away: ['Once round the kidneys!', 'Next stop: also inside.', 'I know a very short cut.', 'Fold your arms, please!', 'Off to the left pocket!', 'We will be flat by noon.'],
  burst: ['Uncle heard that.', 'Do not tell my uncle.', 'It was only a small one.', 'Back into the crowd, then.'],
  sky: ['The sky is coming down!', 'Is the sky made of elbows?', 'It creaks up there.', 'Go up and look, please.'],
  thin: ['Hardly anybody about.', 'Quiet street. Later, maybe.', 'I would wait for more.'],
};

/** As a load becomes a parcel: somebody in it, and the conductor who gets the room. */
export const FOLDED: Readonly<Record<'parcel' | 'outside', readonly string[]>> = {
  parcel: ['Oof. Cosy.', 'I am a letter now.', 'Who tied my shoes to yours?', 'I can see the bow.', 'Please forward us.', 'So that is my back.', 'Fragile! I am fragile!', 'Neatly done. Ouch.', 'My corner is a corner.', 'We rustle.', 'Postcard size, finally.', 'It is quiet in paper.'],
  outside: ['Room! Where is it from?', 'Something sighed in there.', 'It goes down! Next, please!', 'Bless whoever that was.'],
};

/** Whoever drives while you are away: as he starts, as you take over, as he drives off by himself, when it goes wrong, and when he has learnt something. */
export const APPRENTICE: Readonly<Record<'hired' | 'yours' | 'away' | 'burst' | 'learnt' | 'master', readonly string[]>> = {
  hired: ['I have seen a bus before.'],
  yours: ['I warmed the seat.', 'Show me again, usta.', 'I only touched the horn.', 'I will watch your hands.'],
  away: ['Is this full? It looks full.', 'I am driving! Look!', 'Nobody fell out. Nearly.', 'Did you see that?'],
  burst: ['It was like that before.', 'I will sweep it up.', 'Was that the bus?'],
  learnt: ['Ah. When they breathe OUT.', 'So that is how.', 'Tighter. I see.', 'I wrote that down.'],
  master: ['I could do this asleep.'],
};

/** Outside, while you are in there: they come in by themselves, and then there are too many. Muffled. */
export const MUFFLED: Readonly<Record<'fills' | 'tight' | 'scream' | 'bell', readonly string[]>> = {
  fills: ['More of us, more of us!', 'Where did the hand go?', 'We manage. For now.', 'Somebody mind the door!'],
  tight: ['It is getting warm out here.', 'Anybody at the wheel?', 'The seams ask for you.', 'Come up! Or fold faster!'],
  scream: ['COME OUT!', 'FOLD! FOLD SOMETHING!', 'WE ARE GOING OFF!', 'UP HERE! QUICK!'],
  bell: ['Ding. We wait for you.', 'Ding! Tea break out here.'],
};

/** Into the speaking tube, and what comes out at the other end. */
export const TUBE_TALK: readonly string[] = ['Drive, uncle! Drive!', 'Who said that? My stomach?', 'Off we go, says my belly.'];

/** After a burst outside: parcels are whole, and carried back in. */
export const RESCUED: readonly string[] = ['The parcels are fine!', 'Pass me that one. Careful.', 'Not a crease. Back in.'];

/** What the road sign promises, and what waits at fifty thousand. */
export const INSIDE_ROAD = { mood: 'Something odd at the stop.', end: 'A ferry, at a bus stop.' } as const;

/** What is said at the new stops, as in `SAID`. */
export const INSIDE_SAID: Readonly<Record<InsideMoodId, { driver: readonly string[]; won: readonly string[]; missed: readonly string[] }>> = {
  'lost-property': { driver: ['Whose teeth are these?', 'Pick it up, it bites ankles.'], won: ['Finders, fares.'], missed: ['Half a trombone. Again.'] },
  'cats-door': { driver: ['She lies there now. So.', 'Round her. Tiptoe. Shove.'], won: ['She did not even blink.'], missed: ['Now she is offended.'] },
  blackout: { driver: ['Who sat on the switch?', 'Listen. They breathe there.'], won: ['Aha! So that is where I am.'], missed: ['Whose hand is this?'] },
};

/** What to do next, by `guide.step`, for the first time inside. */
export const INSIDE_PROMPT: Readonly<Record<Guide, string>> = {
  dive: 'Go inside.',
  shove: 'Same bus. Shove.',
  leave: 'Tight? Pull the cord.',
  watch: 'Watch the parcel.',
  surface: 'Go back up.',
};

/** Stamped: a parcel lies on the pile, the scream has stopped just in time, there is a street behind the window, and the fifty thousandth is in. */
export const INSIDE_SHOUT = { folded: 'FOLDED!', inTime: 'JUST IN TIME', window: 'SMALL WORLD!', fiftyThousand: '50,000' } as const;

/** And after that. */
export const INSIDE_AFTER = { name: 'THE BUS IS BIGGER THAN THE STREET', note: 'Somebody asks if we take ferries.', driver: 'A ferry. Let me measure.' } as const;

/** On the little boards that hang inside: the bus in the street, and the one in its belly. */
export const ABOVE: readonly string[] = ['OUT THERE', 'NEXT DOOR'];
