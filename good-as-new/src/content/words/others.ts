/**
 * What the other customers have in words of their own so far: how they hear "That was me", and what they
 * say when they come over to thank you. For the rest they still borrow from the street, line by line.
 *
 * Nobody hears a confession the way the next one does. Most of them say something small. Perihan lets you
 * wait, and Salih hasn't a word for it at all.
 *
 * And whoever says thank you knows only what you told them. They say where they have been with the car,
 * who was in it, what they were in time for. It is the same sentence for good work and for tape.
 */
import type { PersonId } from '../../sim/people/types.ts';
import { TOLD } from './types.ts';
import type { Stock } from './types.ts';

/** Something that wasn't what you had said it was. */
const LIE = ['patch', 'unchanged', 'used', 'needless', 'invented', 'dear'] as const;

export const others: Readonly<Record<PersonId, Stock>> = {
  // The loudest of them, and it takes his voice away. Then he looks for somebody else it could have been.
  bayram: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ["What about it? It's FINE! Is it fine?", 'You did? WHAT did you do?', "Don't frighten a man who has melons on the road!"] },
      { if: { what: TOLD }, mood: 'quiet', say: [
        '(He says nothing. You can hear the clock on the wall.)',
        'How long have you known?',
        "You. And I've been shouting at the ROAD.",
        "Say it was the melons. If anybody asks, it was the melons. #joke",
      ] },
      { if: { what: LIE }, mood: 'quiet', say: ['How much is that in tomatoes?'] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        "I was at the market before the FISH! Do you know what that means?",
        "UP the hill, with the potatoes! The boys I'd brought to push FELL ASLEEP!",
        "I've sold everything, down to the last lemon! I've been standing about since TEN!",
      ] },
      { if: { gone: 'noise' }, mood: 'warm', say: ['They heard me coming, they said. ME! Not the car!'] },
      { if: { why: ['nothing', 'free'] }, mood: 'warm', say: ["Everybody who buys onions from me has to hear it!"] },
    ],
  },

  // She has waited for it, and gives nothing away. That she takes off the second glove means that she is staying.
  perihan: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ['Did you? I know nothing about cars, of course.', 'How interesting. And what is it that you did?', '(She waits, with one glove off.)'] },
      { if: { what: TOLD }, say: [
        '(She takes off the second glove as well, and lays it on the first.)',
        'How interesting. And when did you notice?',
        'Yes.',
        '(She looks at you for some time, and then nods, once.)',
      ] },
    ],
    'amends.keeps': [
      { say: ['Oh, that. Buy yourself a better lamp.', 'I had already forgotten it. Good day.', '(She puts her gloves back on, finger by finger.)'] },
    ],
  },

  // There is a form for everything but this.
  rustu: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ['I can find no defect there. Should I look again?', "I've looked there. What ought I to have seen?", 'Then that would be: no remarks.'] },
      { if: { what: TOLD }, mood: 'quiet', say: [
        "There's no box for that.",
        '(He takes out a form, looks for a line, and puts it away again.)',
        'Would you say that once more? I was going to write it down.',
      ] },
      { if: { mended: false }, say: ["Then I'll put 'pending'."] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        "The form has a box for 'no remarks'. I'd never used it.",
        "I drove past my own turning this morning.",
        'Complaints since: none.',
        "At the yard they asked what I'd done to it.",
      ] },
    ],
  },

  // She has seen it in your face already, and what is wrong with the car doesn't interest her.
  gulizar: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ["That's not what's bothering you.", 'All right. And what is it really?', '(She lays the back of her hand on your forehead.)'] },
      { if: { what: TOLD }, mood: 'warm', say: [
        'Have you eaten today?',
        "I saw that when I came in. I didn't know what it was about.",
        'Sit down. Nobody has died.',
      ] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        'Twins, in the upper village. I was there before they were.',
        'A girl, at four in the morning, and I got there by myself.',
        "You look tired. The car isn't.",
        "I haven't thought about the car once since.",
      ] },
      { if: { gone: 'noise' }, mood: 'warm', say: ["I've heard a song right to the end, on that road."] },
    ],
    'amends.keeps': [
      { mood: 'warm', say: ['Keep it. Buy something to eat.', "I've got a birth in the upper village, so not now.", "No. You'll need it before I do."] },
    ],
  },

  // She hears the voice first, and what it says only afterwards.
  anahit: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ['I heard no wrong note. Did you?', 'What did you do? It sounds as it did before.', "You'll have to tell me more than that."] },
      { if: { what: TOLD }, mood: 'quiet', say: [
        '(She lifts one finger, until it has died away.)',
        "That's a different voice from the one you had before.",
        'Once more, please. Slower.',
      ] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        'I gave two lessons across the river, and was on time for both.',
        'I drove to the cemetery by myself this year.',
        'I took my sister to the station, and we were far too early.',
        'I came home the long way, by the sea.',
      ] },
      { if: { gone: 'noise' }, mood: 'warm', say: ['There was no second voice, all the way home.'] },
    ],
    'amends.keeps': [
      { mood: 'quiet', say: ["Put it away, please. I'd only have to count it.", "No money, please, I have a pupil at a quarter past.", 'No. Let it be right next time.'] },
    ],
  },

  // That one is allowed to say that is new to him.
  onur: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ["You did? What? I was watching the whole time.", "My cousin would've noticed that.", "I can't see it. Show me."] },
      { if: { what: TOLD }, mood: 'quiet', say: [
        'You can do that? Just say it?',
        'My cousin never says that.',
        '(He looks at his own hands.)',
      ] },
      { if: { mended: false }, say: ['Can I hold the lamp, when you do it again?'] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        'I drove her home, right up to the door.',
        'I was on time for the exam. I failed it, but on time. #joke',
        "My cousin wants to know who taught you.",
        'Four of us, up to the lake, and back before dark.',
      ] },
      { if: { why: ['nothing', 'free'] }, mood: 'warm', say: ["I'd sold two books for it, and I've bought them back."] },
    ],
    'amends.keeps': [
      { mood: 'quiet', say: ['Keep it. Show me how it goes, one day.', "It's all right. My cousin lent it to me anyway.", "It doesn't matter, really."] },
    ],
  },

  // Whoever has a boss knows how that is.
  adem: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ["Did you? The boss says that's fine.", 'What did you do? Do I have to write that down?', 'Are you talking to me?'] },
      { if: { what: TOLD }, mood: 'quiet', say: [
        '(He looks round, to see whether anybody else has heard it.)',
        "That happens to me, too. I never know how to say it.",
        'Do we have to tell the boss?',
      ] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        'I was home while they were still at the table.',
        "The boss hasn't rung all day.",
        'Nobody had to get out on the hill.',
        "I had the old people's choir in the back, all the verses.",
      ] },
    ],
    'amends.keeps': [
      { mood: 'quiet', say: ["It's the boss's money. It's only my evening.", 'No, leave it. I have to be at the first stop.', "Keep it, I'd have to explain it to somebody."] },
    ],
  },

  // He would like not to have been here.
  nevzat: {
    'own.hears': [
      { mood: 'cross', say: ["I didn't ask.", '(He picks his telephone up from the bench.)', 'Does anybody else know?', 'Is that all?'] },
      { if: { what: LIE }, mood: 'cross', say: ['And how much of that do I get back?'] },
    ],
    'thanks.says': [
      { say: [
        "Quiet. Good. I've got five more of those.",
        "Nobody has rung me about it.",
        "My daughter rides to school in that one.",
      ] },
    ],
  },

  // Ten words a visit, and none of them for this. The rest is ice, and what time it is.
  salih: {
    'own.hears': [
      { mood: 'quiet', say: [
        '(He nods. After a while he nods again.)',
        '(He looks up, as if there were weather in here.)',
        '(He sits down on the step, and leaves room for you.)',
      ] },
    ],
    'thanks.says': [
      { mood: 'warm', say: ["The ice didn't melt.", 'Out at four. Back at nine.', 'Cold. Dark. Started.'] },
      { if: { gone: 'noise' }, mood: 'warm', say: ['I heard the gulls.'] },
    ],
    'amends.keeps': [
      { mood: 'quiet', say: ['Ice is waiting.', 'The boat goes at four.', '(He is already outside.)'] },
    ],
  },

  // He has a big answer ready for everything. This once it stays where it is.
  zeki: {
    'own.hears': [
      { if: { what: 'nothing' }, say: ['You? My dear, what did you do to {part.it}?', "What was that? I was humming.", "My dear, I have no idea what you mean."] },
      { if: { what: TOLD }, mood: 'quiet', say: [
        'I would have made three verses of that.',
        '(He turns one of his rings, round and round.)',
        'And you tell me that in the wedding season.',
      ] },
    ],
    'thanks.says': [
      { mood: 'warm', say: [
        "We arrived before the band had tuned up. I had to TALK to people.",
        "The bride's mother wants the same car for the other daughter.",
        'I waved out of the window, and people waved back.',
      ] },
      { if: { gone: 'noise' }, mood: 'warm', say: ['I sang the whole way there, and nothing sang along. #joke'] },
    ],
    'amends.keeps': [
      { mood: 'quiet', say: ['Keep it, my dear. Applaud on Saturday.', "Put that away, people are looking.", "Never mind, I've spent more on a hat."] },
    ],
  },
};
