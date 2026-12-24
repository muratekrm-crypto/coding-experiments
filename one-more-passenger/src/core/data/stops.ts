import type { KindDef, MoodDef } from '../content.ts';

/**
 * Stops with a mood: something is going on there, and for one trip something else is smart. They come in this order, one at a time, and
 * after that in any. `about` hangs under the name: what to do, at a glance. Whoever takes no notice has a trip like any other; `share` is what there is to win, in full loads of plain fares.
 */
export const MOODS = [
  {
    // The street behind the bus wants to get through. Goodwill melts with every honk.
    id: 'traffic', name: 'HONK! HONK!', about: 'Leave soon for a big tip', until: { act: 'city' },
    effects: [{ type: 'hurry', share: 3.4, keep: 0.6, every: 2, beat: 3, shock: 0.03 }],
  },
  {
    // Whoever is pressed longer than a tap opens the umbrella.
    id: 'rain', name: 'RAIN!', about: 'Only quick taps', until: { act: 'inside' },
    effects: [{ type: 'umbrella', after: 0.55, slip: 0.35, share: 0.07, most: 1.3 }],
  },
  {
    // Exactly so many are to be in the picture.
    id: 'photo', name: 'SAY CHEESE!', about: 'Leave with exactly that many', until: { act: 'city' },
    effects: [{ type: 'exactly', from: 0.45, to: 0.92, share: 1.9 }],
  },
  {
    // A sack of coins has split, and there are takers.
    id: 'pigeons', name: 'THIEVES!', about: 'Shoo them off your coins', until: { act: 'inside' },
    effects: [{ type: 'thieves', share: 1.3, bites: 12, beat: 4, rest: 2 }],
  },
  {
    // Another dolmuş fills up, faster and faster. Its people come over if yours is fuller: now, by a nose, or later, if you keep ahead?
    id: 'rival', name: 'THE COMPETITION', about: 'Leave first, and fuller', until: { act: 'city' },
    effects: [{ type: 'rival', from: 0, to: 0.8, bars: 9, pace: 1.8, fares: 1.6 }],
  },
  {
    // They hold hands: the longer the press, the more of them hang on.
    id: 'school', name: "SCHOOL'S OUT!", about: 'Hold longer: more hang on', meet: { best: 16 }, until: { act: 'inside' },
    effects: [{ type: 'chain', kind: 'pupil', teacher: 'musician', first: 0.5, each: 0.32, most: 4, shock: 0.03, share: 0.12 }, { type: 'mod', stat: 'reach', add: 3 }],
  },
  {
    // Double or nothing, again and again.
    id: 'uncle', name: 'WANNA BET?', about: 'Fuller doubles it. No scream!', until: { act: 'city' },
    effects: [{ type: 'double', marks: [0.72, 0.84, 0.94, 1.03], share: 2.3 }],
  },
  {
    // Shoving is not allowed while they look. In most breaths they look at one of its two beats, and shoving goes on the other.
    id: 'officer', name: 'THE LAW', about: 'Shove while nobody looks', until: { act: 'inside' },
    effects: [{ type: 'watch', turns: [4, 7], off: 0.25, share: 0.17, fine: 0.2, most: 2.4 }],
  },
  {
    // The guests pin gold on her as long as she waits. She takes a lot of room. The band plays, and everybody sings.
    id: 'wedding', name: 'THE WEDDING', about: 'Save the bride for last', until: { act: 'city' },
    effects: [{ type: 'bride', kind: 'bride', guests: 12, share: 1.5 }, { type: 'mod', stat: 'tempo', times: 1.06 }, { type: 'mod', stat: 'exhale', times: 1.15 }],
  },
  {
    // No sign, no name: only a small voice from the back. The whole game ends on these words, so nobody hears them often.
    id: 'wrong-bus', name: '', about: '', after: 24, most: 2, until: { act: 'inside' },
    effects: [{ type: 'getOff', after: 0.6, bars: 5, share: 1.2 }],
  },
] as const satisfies readonly MoodDef[];

/** Who is only ever here for one of them. Nobody of them comes by chance. */
export const GUESTS = [
  { id: 'bride', name: 'Bride', about: 'The dress alone takes a seat and a half.', weight: 0, room: 2.4, fare: 3, shock: 1.3, whole: true },
  { id: 'pupil', name: 'Pupil', about: 'Small, but there are always more of them.', weight: 0, room: 0.92, fare: 1.3, shock: 0.68 },
] as const satisfies readonly KindDef[];

/** The words at the end of the game. Here they are heard for the first time, and very small. */
export const MY_STOP = 'İnecek var!';

/** What is said there. A bubble holds 28 characters, as everywhere. `driver`: as the door opens, or as soon as somebody asks. `won` and `missed`: as the bus leaves. */
export const SAID: Readonly<Record<(typeof MOODS)[number]['id'], { driver: readonly string[]; won: readonly string[]; missed: readonly string[] }>> = {
  traffic: { driver: ['We are in the way. Again.', 'Yes, yes! I heard you!'], won: ['They paid us to leave.'], missed: ['They have stopped honking.'] },
  rain: { driver: ['Quick, before it opens!', 'No umbrellas in my bus!'], won: ['Wet, but rich.'], missed: ['I was hit by four umbrellas.'] },
  photo: { driver: ['Everybody smile. How many?', 'Count, please. No more!'], won: ['Framed! All of us!'], missed: ['Nobody smiled anyway.'] },
  pigeons: { driver: ['The pigeons! My coins!', 'Shoo them! With the hand!'], won: ['They left us some.'], missed: ['That pigeon has a new hat.'] },
  rival: { driver: ['Him again. With tassels.', 'Fill up! He is filling up!'], won: ['They all came with us!'], missed: ['His tassels are plastic.'] },
  school: { driver: ['Children. All of them.', 'They come in chains. Hold!'], won: ['Who has my glasses?'], missed: ['So quiet, suddenly.'] },
  uncle: { driver: ['Do not look at the tooth.', 'He never loses. Nearly.'], won: ['He is counting his teeth.'], missed: ['I told you. The tooth.'] },
  officer: { driver: ['Wait until they look away.', 'Not now. Not now. NOW.'], won: ['A law-abiding bus.'], missed: ['It was a small fine.'] },
  wedding: { driver: ['The bride comes last. Rich.', 'Somebody will cry. Me.'], won: ['Gold! And cake, I hope!'], missed: ['She said she would walk.'] },
  'wrong-bus': { driver: ['One wants out. Hands off!', 'Easy! Somebody gets off.'], won: ['Wrong bus. It happens.'], missed: [] },
};

/** In the queue, by kind. */
export const GUEST_BARKS: Readonly<Record<(typeof GUESTS)[number]['id'], readonly string[]>> = {
  bride: ['After you. I am waiting.', 'Somebody hold the dress.', 'Has the groom got on?', 'More gold. Left side.'],
  pupil: ['She pushed me first!', 'I have a frog.', 'Teacher said run!', 'Hold my hand. And his.', 'No homework! No homework!'],
};
/** The motorists, those who watch and those who give up. */
export const AROUND = { stays: 'Neyse…', sorry: 'Pardon! Wrong bus!', innocent: 'Nobody shoved. Nobody.' } as const;
