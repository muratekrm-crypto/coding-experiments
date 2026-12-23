/**
 * Hayri Bey. Geography, thirty-eight years. Exact and polite, always in whole sentences. He isn't dry:
 * what is sad about him comes out by accident, in the middle of a sentence about something else.
 *
 * Above every line stands what he wants just then, and what he'd rather not say. If a new one doesn't
 * want that too, it is a joke of yours and not a sentence of his.
 */
import type { Stock } from './types.ts';

/** Whenever it does it, except now and then. */
const KNOWN_WHEN = ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] as const;

export const hayri: Stock = {
  // Not to be in the way. He has been standing outside for hours.
  'arrive.first': [
    "Is this still Sabri Usta's? My car makes a noise.",
    "Please finish what you're doing first. I can wait outside.",
    'Good day. May I leave the car there, or is it in the way?',
  ],
  // To be glad to be here without it showing that he was looking for a reason.
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: [
      'I was just passing, and I saw that your shutter was up.',
      'It was quiet for {days}, and I thought that was that.',
      'Good day. It runs very well. This is about something else.',
    ] },
    { if: { visits: { min: 3 }, well: true }, mood: 'warm', say: [
      'The baker asked me whether I work here now. #joke #baker #best',
      "It's only a small thing. At least, I hope so.",
    ] },
    { if: { well: false, lastSettled: true }, mood: 'warm', say: [
      'It has nothing to do with last time. I wanted to say that.',
      'I told the baker that it was all settled. This is something else. #baker',
    ] },
    // To be polite about last time.
    { if: { well: false }, say: [
      "Good day. It's about the car again, I'm afraid.",
      "I thought I'd ask you first, all the same.",
      'I did think about going across the street. They were very busy. #undercut',
    ] },
  ],
  // To see it with his own eyes, and not to have to say why.
  'arrive.watches': [
    { mood: 'quiet', say: [
      "I'd like to stay with it this time, if I'm not in the way.",
      "I'll stand here today, if I may.",
      'My wife always said one should stay and watch. May I? #wife',
    ] },
  ],

  // To do it well. He has practised, and it is the best moment of his week.
  'telling.noise': [
    // And then not to have to do it a second time.
    { if: { back: true, when: KNOWN_WHEN }, mood: 'quiet', say: [
      '{noise} | {when}, the same as before.',
      "{noise} | {when}. I hadn't thought I'd need it again.",
      "I'm sorry, it's this one again. | {noise}",
    ] },
    { if: { back: true, when: 'sometimes' }, mood: 'quiet', say: [
      '{noise} | Now and then. One begins to hope, in between.',
      "{noise} | Not every time. I couldn't tell you when.",
      "It isn't doing it just now. | {noise}",
    ] },
    { if: { first: false, when: KNOWN_WHEN }, say: [
      'And then there is the noise. | {noise}',
      'The noise goes like this, {when}: | {noise}',
    ] },
    { if: { when: 'cold', place: 'known' }, say: [
      '{noise} | It does that as far as {place}, and then it stops.',
      '{noise} | Every morning, from my door to {place}.',
    ] },
    { if: { when: 'cold', place: null }, say: ["Only while it's cold. Later on it goes away. | {noise}"] },
    { if: { when: 'warm', place: 'known' }, say: [
      "{noise} | From {place} on. I've tried it in both directions.",
      "Until {place} you'd think nothing was wrong with it. | {noise}",
      '{noise} | It begins at {place}, and then it stays.',
    ] },
    { if: { when: 'warm', place: null }, say: ["{noise} | Once it's warm. I let it cool down and tried again."] },
    { if: { when: 'start' }, say: [
      '{noise} | The moment it starts. The dog at number nine answers it. #joke',
      "{noise} | When I turn the key, and then it's gone again.",
    ] },
    { if: { when: 'lights' }, say: [
      '{noise} | With the lights on. I tried them in daylight as well, and people waved. #joke',
      'When I put the lights on, so I try to be home before dark. | {noise}',
    ] },
    { if: { when: 'revs' }, say: [
      'I pressed the pedal all the way, once. I apologised to the street. | {noise} #joke',
      '{noise} | When I accelerate. I went up and down the avenue to be sure.',
    ] },
    { if: { when: 'always' }, say: [
      '{noise} | All the time, from my door to yours.',
      "{noise} | All the time. I've left the radio off so as to hear it.",
    ] },
    { if: { when: 'standing' }, say: ["{noise} | At the crossing, when I'm waiting. The children turn round."] },
    { if: { when: 'rain' }, say: ["{noise} | When it rains. When it's dry I have nothing to show you."] },
    { if: { when: 'sometimes' }, mood: 'quiet', say: [
      "{noise} | Perhaps it only does it when I'm alone. #joke",
      '{noise} | Very softly. I had to switch the radio off to hear it.',
      "It won't do it now, of course. This morning it did. | {noise}",
    ] },
    { if: { loud: { min: 0.7 }, when: KNOWN_WHEN }, say: [
      "{noise} | It does that {when}. I'm sorry. It's loud. #joke",
    ] },
    // Two of these don't say when. Then you have to ask, which is what he'd like.
    { if: { when: KNOWN_WHEN }, say: [
      "I was looking forward to this, and now I've lost it. | {noise} #joke #best",
      "{noise} | It does that {when}, and I've checked.",
      "{noise} | Is that any use to you? I can do it again.",
      "May I? I've practised. {when}: | {noise} #joke",
    ] },
  ],
  // To get to the bread before it is sold out.
  'telling.start': [
    { if: { back: true }, mood: 'quiet', say: [
      "I turn the key and {key}. | I'd got used to it starting.",
      'I turned the key and {key}. | I waited, and tried again.',
      'I turn the key and {key}, as before.',
    ] },
    { if: { key: 'long' }, say: [
      'I can recite eleven rivers before it starts. It used to be two. #joke #maps #best',
      'It starts in the end. This morning it took a whole minute.',
      'I have to hold the key for a very long time.',
    ] },
    { if: { key: 'slow' }, say: [
      "It turns more slowly every morning. I've written down the seconds. #notebook",
      'It turned over twice, very slowly, and then it caught.',
      'It turns so slowly that I can count along.',
    ] },
    { if: { key: 'clicks' }, say: [
      'It says click. I said good morning, and it said click. #joke #car',
      'I turn the key, and it clicks, and nothing more happens.',
      'There is one click and then nothing. I tried it {times}.',
    ] },
    { if: { key: 'nothing' }, say: [
      'Nothing happens. I turned the key {times}, to be sure.',
      "It didn't start this morning, so I went for the bread on foot. #baker",
      'Nothing. I sat there a little while with the key in my hand.',
    ] },
  ],
  // Not to have made a fuss in the middle of the road.
  'telling.steam': [
    { if: { back: true }, mood: 'quiet', say: [
      'There was steam again, {where}. | I stayed in my seat for a moment.',
      'It boiled, {where}. | I knew what it was, this time.',
      "There was steam, {where}. | I didn't write it down. #notebook",
    ] },
    'A cloud came out, {where}. | Cumulus, to begin with. #joke #maps #undercut',
    'It boiled, {where}. | Somebody brought a chair out for me.',
    'There was steam, {where}. | I switched it off and waited until it had stopped.',
  ],
  'telling.thirst': [
    "I fill it up on Mondays, and by the next Monday it's low again.",
    'It drinks more than my geraniums, and I have a lot of geraniums. #joke',
    "The water keeps going down. I've filled it up {times} now.",
  ],
  // That it isn't him.
  'telling.smell': [
    { if: { smell: 'sweet' }, say: ['It smells sweet, {when}. | Like a kitchen in October, when the quinces are on.'] },
    "It smells of {smell}, {when}. | At least, I think so. Please tell me.",
    "There's a smell of {smell}, {when}. | I've driven with all four windows open.",
    '{smell}, {when}. | I first suspected the neighbours. I owe them an apology. #joke',
  ],
  'telling.limp': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no strength, {when}. | We came slowly.',
      'It shakes, {when}. | I held the wheel with both hands.',
      'It runs unevenly, {when}. | I took the flat streets.',
    ] },
    'It shakes, {when}. | My hat walked the whole length of the back seat. #joke',
    'It shakes, {when}. | I thought it was the road, but I tried another road.',
    "It runs unevenly, {when}. | I've started leaving ten minutes earlier.",
  ],
  // For it not to be the kind that means something.
  'telling.lamp': [
    'A red lamp comes on, {when}. | The handbook says to ask somebody. #joke',
    "There's a red lamp, {when}. | Is it a bad one?",
    "A red lamp, {when}. | I looked to see whether I'd pressed anything.",
  ],
  'telling.died': [
    { if: { back: true }, mood: 'quiet', say: [
      "It stopped, {where}. | I didn't like to leave it there.",
      'It stopped, {where}. | I waited until somebody came.',
      "It stopped, {where}. | I put my hat on the roof, so they'd see me.",
    ] },
    'It stopped, {where}. | I was in the middle of telling it something. #joke #car #best',
    'It stopped, {where}. | I waited, and somebody helped me.',
    "It stopped, {where}. | I don't think I did anything wrong.",
    'It stopped, {where}. | A former pupil pushed me. I once gave him a two. #joke #school',
  ],
  // Not to be a bother twice over.
  'telling.also': [
    { if: { back: true }, mood: 'quiet', say: ["And there's {what}, I'm afraid.", "There's {what}, too. I'm sorry.", "And {what}. I wasn't going to mention it."] },
    // Some days it is the lamp that has kept him awake.
    { if: { first: true, what: 'lamp' }, say: [
      "There's a red lamp on. I'll come to the noise in a moment.",
      'First of all, there is a small red lamp.',
      "There's a red lamp. Is that bad? The other thing is a noise.",
    ] },
    { if: { what: 'noise' }, say: ["It makes a noise as well. I can't do that one yet. #joke"] },
    { if: { what: 'start' }, say: ["It's also slow to get going in the morning."] },
    { if: { what: 'steam' }, say: ['There was some steam as well, but it went away again.'] },
    { if: { what: 'thirst' }, say: ['It also uses water. I top it up on Mondays.'] },
    { if: { what: 'smell' }, say: ["And there's a smell. I had no column for smells. #joke #notebook"] },
    { if: { what: 'limp' }, say: ['It also shakes a little. You feel it in the seat.'] },
    { if: { what: 'lamp' }, say: ["And there's a red lamp, which I nearly forgot."] },
    { if: { what: 'died' }, say: ["It has also stopped once. I didn't want to begin with that."] },
    'And {what}, but that may be nothing.',
    "And there's {what} as well. I think that's everything.",
    'And {what}, if you have time for that too.',
  ],
  // For somebody to look at what he has written. But he'd settle for being asked.
  'telling.notes': [
    { if: { back: true }, mood: 'quiet', say: [
      "I didn't bring the notebook. I know it by heart. #notebook",
      "There's nothing new to tell you. It's all as it was.",
      'The rest is as I told you last time.',
    ] },
    { if: { rain: true }, say: ["It always rained when it did it. | I don't know if that matters."] },
    { if: { rain: false }, say: ["It isn't the damp. It was dry every time."] },
    { if: { since: 1 }, say: ["It only began yesterday, so I haven't much to tell you."] },
    { if: { since: { min: 2 } }, say: [
      "I've written down {days} of it. You needn't read it all. #notebook #best",
      "It's all in my notebook. The first entry is {weekday}. #notebook",
    ] },
    "This is my notebook. I didn't know what you'd need, so I wrote everything. #notebook",
    'I can tell you the times as well, if you need them.',
    "I don't know what's important. Please ask me.",
  ],

  // To be useful.
  'answer.when': [
    { if: { when: 'sometimes' }, mood: 'quiet', say: [
      'Mostly when I drive home, and not on the way there.',
      'I was afraid you would ask that. Now and then. #joke #undercut',
      "It comes and goes. I can't say more than that.",
    ] },
    { if: { also: 'known' }, say: ['{when}, and a little {also}.'] },
    '{when}. I tried it twice, to be certain.',
    '{when}. Is that unusual?',
    '{when}, I think. Perhaps I said it too quickly.',
    '{when}. I can show you the page. #notebook',
  ],
  'answer.since': [
    { if: { days: 1 }, say: ['Since yesterday. I came as soon as it seemed polite. #joke #best'] },
    '{days}, this morning included.',
    'It began {ago}. I came home without the bread. #joke #baker',
    { if: { days: { min: 2 } }, say: ['{days}. I wrote down the date. #notebook'] },
    'It began {ago}. I waited to see whether it would stop.',
  ],
  'answer.who': [
    { if: { who: 'you' }, say: [
      'You did, {ago}. You had a blue rag in your pocket.',
      "You did. I haven't let anybody else near it.",
      "It was you, {ago}. I think you had just had lunch.",
    ] },
    { if: { who: 'cengiz' }, say: ["The gentleman across the street. He gave me a printout. It's very good paper. #joke #undercut"] },
    '{who}, {ago}. I still have the receipt.',
    'That was {who}. I waited outside until it was done.',
    '{who}. Everything was explained to me, and I nodded. #joke',
  ],
  'answer.smell': [
    "Yes, {smell}. I wasn't sure whether to mention it.",
    '{smell}, I think, but my wife had the nose for that. #wife',
    "{smell}. It's stronger when the windows are closed.",
  ],
  // Not to have broken it himself.
  'answer.did': [
    { if: { act: 'fluid.pour' }, say: ['I filled up the water, to the line and not above it.'] },
    { if: { act: ['bolt.turn', 'part.adjust'] }, say: ['I gave {part.the} a very small turn. I lay awake afterwards. #joke #undercut'] },
    'I did touch {part.the}. Was that wrong?',
    'I opened it, had a look, and closed it again.',
    'It was only a small thing. I can show you where.',
    "I followed the handbook. It's for the model before. #joke",
  ],
  'answer.nothing': [
    { if: { ask: 'when' }, mood: 'quiet', say: [
      "I don't know. I used to give a zero for that answer. #joke #school #best",
      "I can't tell you. I've tried to find a pattern.",
      "I don't know. It wasn't doing it when I came in.",
    ] },
    { if: { ask: 'who' }, say: ['Only Sabri Usta, and that was another government. #joke', 'Nobody. I only wash it, on Sundays.', 'Nobody else. I came straight to you.'] },
    { if: { ask: 'smell' }, say: [
      'Perhaps a little peppermint, but that would be me. #joke',
      "No, I don't think so. I asked my neighbour as well.",
      'No, not as far as I know.',
    ] },
    { if: { ask: 'did' }, say: ["Nothing. I'd have asked you first.", "No, I wouldn't know where to begin.", "No. I've dusted it. #joke"] },
  ],

  // For it to have a name, and for you to go on talking.
  'claim.believes': [
    { if: { action: 'replace' }, say: ["{part.the}. I'll look {part.it} up this evening.", '{part.the}, I see. Is that a big job?'] },
    { if: { action: 'adjust' }, say: ["Only a small turn? Then I've been lucky.", "Oh, good. I'd thought it would be worse."] },
    { if: { action: 'clean' }, say: ["It's only dirt? I wash it every Sunday. #joke", "Then I'll wash it there as well from now on."] },
    { if: { action: 'mend' }, say: ['For now is quite enough. Thank you.', 'Yes, for now is all right. How long is that, roughly?'] },
    { mood: 'warm', say: [
      "If you say so, then it's so.",
      'I sleep better when I know what it is.',
      'And is it serious?',
    ] },
  ],
  // Not to contradict you.
  'claim.doubts': [
    { if: { action: 'nothing' }, mood: 'quiet', say: [
      'Nothing? But I heard it again this morning, quite clearly.',
      'Would you listen once more, please?',
      "Then it's my ears. They've done more kilometres than the car. #joke",
      'Then what have I been writing down? #notebook',
    ] },
    "{part.the}? I see. I'd only thought… No, please go on.",
    "Are you quite sure? I don't want to be difficult.",
    "It doesn't quite fit my notes, but they're only notes. #notebook",
    'Is there a way to be certain?',
  ],
  'claim.old_part': [
    "I'd like to see the old one afterwards, if it's no trouble.",
    'Could I have the old one back, please?',
    "Would you wrap up the old one for me? I've brought newspaper. #joke",
  ],
  // To stay. Now there is no reason left.
  'claim.relieved': [
    "Nothing at all? You're sure? | Then I suppose I'll go home.",
    { mood: 'warm', say: [
      "So it was only me. I'm sorry to have kept you.",
      "That's good news. | May I sit down for a minute all the same?",
      'Good. Would you write that down for me, with the date? #joke',
    ] },
  ],
  'claim.waits': [
    "Of course. I'll walk. It's eleven hundred and forty steps. #joke",
    "Then I'll leave it here and come by later.",
    'Take your time. I only need it for the bread. #baker',
    "Here's the key. It sticks a little when it's cold.",
  ],

  // To have understood.
  'proof.convinces': [
    { if: { what: 'part' }, say: [
      'Yes, even I can see that.',
      "It's much lighter than I thought, after all that noise.",
    ] },
    { if: { what: 'strip' }, say: [
      "But that's a profile. Here is the hill, and here is the valley. #joke #maps #best",
      "May I keep the paper? It's a beautiful line.",
    ] },
    { if: { what: 'rag' }, say: ['Yes, I see. And that all came out of mine?', 'I did see a stain at home. I put newspaper under it.'] },
    { if: { what: 'rod' }, say: ["Oh. There it is. It's been in there all along.", "That's the one. That's Tuesday's. #joke #undercut"] },
    { if: { what: 'box' }, mood: 'warm', say: [
      "How dreadful. And I took the river road with that.",
      'I would never have found that. Thank you.',
      "You needn't have shown me. I'd have believed you.",
    ] },
    'Yes. Now I understand.',
  ],
  // Not to seem stupid, or to make you feel you had explained it badly.
  'proof.shrugs': [
    { if: { what: 'strip' }, say: ['Is it the right way up? #joke'] },
    { if: { what: 'rod' }, say: ['I can hear the sea. #joke #best', "I hear something, but I couldn't tell you what."] },
    { if: { what: 'rag' }, say: ['Forgive me, what should I be feeling?'] },
    { if: { what: 'part' }, say: ['It looks quite healthy to me.'] },
    { if: { what: ['part', 'strip', 'box'] }, say: [
      "I'm looking, but you'll have to tell me what at.",
      "I don't see it, but I'll take your word.",
    ] },
    "I'm sure it's very clear to you.",
    "You'll have to explain it to me, I'm afraid.",
  ],

  'shake.usual': [
    { mood: 'warm', say: [
      '{price}, of course, usta.',
      "I'd counted it out already, usta.",
      "Let's not shake it to pieces, usta. {price} it is. #joke #undercut",
    ] },
  ],
  // To have misheard.
  'shake.insulted': [
    { mood: 'sad', say: [
      "{price}. | I'm afraid I haven't got that much.",
      '{price}. | Is it really as bad as that?',
      "Would you say that again? I'd like to have misheard it. #joke",
    ] },
  ],
  // For it to be over. His wife did this. He has two numbers in him, and after that he only holds on.
  'shake.offers': [
    { if: { moved: false }, say: [
      "I'm not very good at this. #once",
      "I'm thinking it over. #once",
      "It's a good deal of money, for me. #once",
      'My arm is getting a little tired. Is yours? #once',
      'Is something supposed to happen now? #once #joke',
      "That's really all I have with me. #once",
    ] },
    { if: { count: 1 }, say: [
      "I'd thought of {theirs}, but I'm no expert. #once",
      "I've brought {theirs}. Is that far off? #once",
      'Do I say something now? {theirs}. #once #joke',
      'Could we begin at {theirs}? #once',
      "{theirs}? I'm told one starts low. #once #joke",
      'Would {theirs} be all right? #once',
    ] },
    { if: { count: { min: 2 } }, say: [
      'My wife did the bargaining. {theirs}? #once #wife',
      "{theirs}. I'm so sorry. #once",
      'I could manage {theirs}. #once',
      '{theirs}? This arm is seventy-two years old. #once #joke',
      "{theirs}. I hope that isn't an insult. #once",
      '{theirs}. That leaves something for the gas. #once',
      "{theirs}. It's in an envelope marked 'car'. #once #joke",
      'I can go to {theirs}, and then I have to stop. #once',
      '{theirs}. | I taught two of the people who are watching us. #once #joke #school',
      'Perhaps {theirs} would be fairer. #once',
      '{theirs}, if that helps. #once',
    ] },
    { say: ['{theirs}.', '{theirs}, then.', '{theirs}, perhaps.', "Let's say {theirs}."] },
  ],
  'shake.not_yet': [
    "One moment, please. That's still too much for me.",
    "I'm not quite there yet. I'm sorry.",
    'Oh. Had I said yes? #joke',
  ],
  'shake.deal': [
    // You hear him swallow.
    { if: { far: true }, say: [
      "{price} is more than I'd thought. But yes.",
      "Well, if that's what it costs. {price}, then.",
      'All right. {price}. The car has to run.',
    ] },
    { if: { whose: 'yours' }, say: ['Yes. {price}. I can do that.', 'All right, {price}.'] },
    { if: { whose: 'theirs' }, mood: 'warm', say: [
      "Really? That's very kind of you.",
      "You've taken my number. Now I feel I've robbed you. #joke",
    ] },
    { if: { whose: 'middle' }, say: ["If Şeref says so, then it's fair.", "Thank you, Şeref. I didn't know how to stop. #joke"] },
    "Then we agree. I'm glad.",
    "Good. When do you think it'll be ready?",
  ],
  'shake.leaves': [
    { mood: 'sad', say: [
      "I think I'd better go. Thank you for looking at it.",
      "I'll drive it as it is, then. I drive slowly anyway.",
      "I'm sorry. I've kept you from your work.",
    ] },
  ],

  // To be wrong about it.
  'hand.still': [
    { if: { what: 'noise' }, say: ["I don't like to say so, but that's my noise.", "There. Did you hear it? It's still there."] },
    { if: { what: 'start' }, say: ["It did it again. You saw it too, didn't you?"] },
    "I think it's still doing it. I'm sure you did something.",
    "Forgive me, but it's the same as this morning.",
    "I'd take it, only then I'd be back tomorrow. #joke",
  ],
  // Not to go home yet.
  'hand.takes': [
    { if: { say: 'new' }, mood: 'warm', say: [
      "I'll go home by the park, then, and listen to nothing. #joke #best",
      "I can't hear it any more. Can you?",
      'May I write that down as you said it? #notebook',
      "It hasn't run like that for years. Thank you.",
    ] },
    { if: { say: 'holds' }, say: [
      'Thank you for telling me.',
      "Then I'll listen for it.",
      'How long, do you think? Only roughly.',
      "I'll drive as if there were eggs on the seat. There usually are. #joke #undercut",
    ] },
    { if: { say: 'more' }, say: [
      "Something else? Then I'll see you again. I mean: how annoying. #joke #undercut #best",
      "Good to know. I'll put some money aside.",
      "Is it far off? I'll listen on the way home.",
    ] },
    // The second time. He listens, and nobody talks about money.
    { if: { say: 'free', back: true }, mood: 'quiet', say: [
      'May I listen for a moment longer?',
      'Yes. That is how I remember it.',
      'Would you leave it running? Only for a minute.',
    ] },
    { if: { say: 'free' }, mood: 'warm', say: [
      'But your hands are black.',
      "Are you sure? You've been working on it all this time.",
      'And how will you live on that?',
    ] },
  ],
  // To have paid properly.
  'hand.pays': [
    { if: { price: 0 }, mood: 'warm', say: [
      "But I've got it out already.",
      "Then I'll put it in the tin for the cat.",
      "Then I'll bring you something from the baker's tomorrow. #baker",
    ] },
    { if: { price: { min: 1 }, siftah: true }, seen: 'He holds out the money, and lets it fall on the floor.', say: [
      'Am I the first today? Then the money goes on the floor, for luck.',
      "Then it goes on the floor, for luck. I haven't been first since school. #joke #school",
    ] },
    { if: { price: { min: 1 } }, say: [
      'Do I pay you, or Sabri Usta?',
      "Would you count it, please? I'd like somebody to check me.",
      'Here you are. Thank you for taking the time.',
      'The notes are quite flat. I keep them in the atlas. #joke #maps',
      "{price}. I've counted it, but please count it again.",
    ] },
  ],

  // For you to know it, without his having to say what it is that you know.
  'comeback.patch_sold_as_new': [
    { if: { how: 'towed' }, mood: 'sad', say: [
      "The tow truck driver asked whose work it was. | I said I'd forgotten. #undercut",
      "I'd never been in a tow truck. One sits very high. | You can see the river from there.",
    ] },
    { if: { how: 'pushed' }, mood: 'sad', say: ['Two of my old pupils pushed me here. | I told them it was my driving. #school'] },
    { if: { lastSay: 'new' }, mood: 'sad', say: ["I had written 'as new'. | In ink. #notebook #undercut #best"] },
    { if: { days: { min: 2 } }, mood: 'sad', say: ['It was quiet for {days}. | They were very nice days.'] },
    { if: { lastTea: true }, mood: 'sad', say: ['You gave me tea that day. | It was good tea. #undercut'] },
    { mood: 'sad', say: [
      'There was {material} round it. | I thought you might want it back.',
      "The baker asked me what that was. | I said: that's new. #baker #undercut",
      '{material}. | I thought that belonged there.',
    ] },
  ],
  'comeback.part_not_changed': [
    { mood: 'sad', say: [
      "I'd put a small H on {part.the} once, in pencil. | It's still there. #undercut",
      'I still have the old {part}, it turns out. | I expect something came up.',
      "I'd said goodbye to the old {part} already. | I needn't have. #undercut",
    ] },
  ],
  'comeback.part_not_needed': [
    { mood: 'sad', say: [
      "I'm told the old one was in good health. | I'd have liked to keep it, then.",
      "I'm told {part.the} {part.was} quite all right. | And I'd been so worried.",
      'There was nothing wrong with the old {part}. | I suppose I should be glad.',
    ] },
  ],
  'comeback.used_sold_as_new': [
    { mood: 'sad', say: [
      "Somebody has scratched their name on it. | I've been wondering who that was.",
      "It isn't new, is it? | I wouldn't have minded, if you'd said.",
      "It's older than my car. I looked up the number.",
    ] },
  ],
  'comeback.danger_kept_quiet': [
    { mood: 'sad', say: [
      "I'm told you had seen it. | I said no, you would have mentioned it.",
      "I'd taken the neighbour's girl to school that morning. She likes the front seat.",
      "I drove home so slowly that day. | I don't know why. I didn't know anything.",
    ] },
  ],
  'comeback.overpriced': [
    { mood: 'quiet', say: [
      "I found last time's slip. I thought I'd misread it.",
      "I paid {price} last time. | I've been told that's a great deal.",
      "I'm told it's {fair}. I said no, {price}. | There was a pause. #joke #undercut",
    ] },
  ],
  'comeback.left_loose': [
    'A child ran after me with this. From {part.the}, I think.',
    'I think this belongs to {part.the}. | I forget things too.',
    'Something rolled across the road. | I thought it was a coin. I was rather pleased. #joke #undercut',
  ],
  'comeback.made_up': [
    { mood: 'sad', say: [
      "What you said was coming hasn't come. | I'd kept my Saturdays free.",
      "I listen for {part.the} every morning. | There's nothing to hear.",
      "I'd warned the baker that I might be late. He keeps asking. #joke #baker #undercut",
    ] },
  ],
  'comeback.patch_died_early': [
    { if: { how: 'towed' }, say: ["You did say not forever. | I'd only thought: not on the bridge. #joke"] },
    { if: { how: 'pushed' }, say: ['It let go at the crossing. They all got out and pushed. | You had said not forever.'] },
    "It's come off. I've brought you the pieces, in case they're useful.",
    'You said not forever. I had hoped for a little more than {days}.',
    "It held for {days}. I'd got as far as not thinking about it.",
  ],
  'comeback.repair_failed': [
    { if: { how: 'towed' }, say: ["I'm sorry to arrive like this. | I waved to people, so that nobody would worry."] },
    { if: { how: 'pushed' }, say: ["They only pushed the last bit. | I'm sure you did it properly."] },
    "It's back. I'm sorry. I had been so careful with it.",
    "I'm sure it was done properly. Perhaps it was me.",
    "{days}, and then the same again. I'm sorry.",
  ],
  'comeback.still_there': [
    'It did it on the way home. I went round twice to be sure.',
    "It's still there. Well, I gave it a night to settle.",
    "I noticed it at the corner. I didn't want to disturb your supper.",
  ],
  'comeback.wants': [
    { if: { want: 'heart' }, mood: 'sad', say: [
      "I don't want anything. | I only thought you should know.",
      "I don't need the money back. | May I sit down for a moment?",
      "You needn't do anything. I was coming this way.",
    ] },
    { if: { want: 'money' }, mood: 'quiet', say: [
      'I think I should ask for the money back.',
      'This time I would like the money back, please.',
      "I'd like the money back, please. I've written down how much. #notebook",
    ] },
    { if: { want: ['fix', 'sorry'] }, say: [
      "If you could look at it again. It needn't be today.",
      "I'd like it the way you said it was.",
      "Perhaps you'd have another look. I'll be over there.",
    ] },
  ],

  // To be able to go on coming here.
  'amends.accepts': [
    { if: { how: 'sorry' }, mood: 'warm', say: [
      "That's all right. | I'd have been sorry not to come any more.",
      'Thank you.',
      "I'm glad you said so.",
      'Good. Now we can talk about the weather again. #joke',
    ] },
    { if: { how: 'money' }, say: [
      "You didn't have to do that.",
      "Thank you. It's only money, but I had noticed it.",
      "I won't count it. I'll count it at home. #joke",
    ] },
    { if: { how: 'fix' }, mood: 'warm', say: [
      "It's quiet. Then we needn't mention it.",
      'Thank you for doing it again.',
      "I'll paste something over that page. I have a nice map of Van. #joke #maps #notebook",
    ] },
  ],
  'amends.waits': [
    'And {part.the}? I only ask because I looked {part.it} up.',
    "I think {part.the} {part.is} still as before. I don't like to point.",
    "We'd said {part.the} as well, I think.",
  ],
  'amends.not_enough': [
    { mood: 'quiet', say: [
      "I know you are. I've brought the receipt, all the same.",
      "That's kind. And the money?",
      'Thank you. But I did pay for it.',
    ] },
  ],
  // Not to stand opposite somebody who is lying to him.
  'amends.refuses': [
    { if: { how: 'deny' }, mood: 'sad', say: [
      'Nobody else has touched it. | But you would know, of course.',
      "I see. Then I must have got it wrong. | I'll cross it out. #notebook",
      "Of course. Good day. | … I've left my hat. #joke",
    ] },
    { if: { how: 'charge' }, mood: 'sad', say: [
      "Oh. I'd thought… How much?",
      "Again? I've only brought enough for bread. #baker",
      "Then I'll leave it as it is. It's only four kilometres. #undercut",
    ] },
  ],
  'amends.surprised': [
    { mood: 'warm', say: [
      "I hadn't noticed a thing. | Sit down. You're quite pale. #joke",
      'In thirty-eight years, four of my pupils did that. #school',
      "I'd never have known. | Thank you.",
    ] },
  ],

  // Company.
  'tea.takes': [
    { mood: 'warm', say: [
      'One sugar. It used to be two, but somebody was counting. #joke #wife #best',
      "You're having one as well? | Then yes, gladly.",
      'Gladly. At home I always make too much.',
      "Thank you. I'll hold it for a while first.",
    ] },
  ],
  'watch.stays': [
    { mood: 'quiet', say: [
      "I'd rather not go for a walk today, thank you.",
      "Don't mind me. I'm only standing here.",
      "I'll stay. There's nothing at home that would burn. #joke",
    ] },
  ],
  'street.gift': [
    { mood: 'warm', seen: 'A barometer in brown paper.', say: [
      "It's a barometer. You have to tap it before you look.",
      "The barometer hung in our hall. I don't need the weather so exactly.",
      "This barometer has been stuck on 'fair' for years. | I thought it was right for here. #joke",
    ] },
  ],
};
