/**
 * Hayri Bey. Geography, thirty-eight years. Exact about everything except what hurts, and always in
 * whole sentences. He'd rather believe you, and he'd rather you didn't go to any trouble. He is the
 * only one who takes a word back, and the only one to whom a car is somebody.
 */
import type { Stock } from './types.ts';

export const hayri: Stock = {
  'arrive.first': [
    "Is this still Sabri Usta's? I've brought my own notes. #notebook",
    "Please finish what you're doing. I have until the five o'clock news.",
    "I hope I'm not too early. I've been across the road since seven. #joke",
  ],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: [
      'I was passing. | Well. I was passing on purpose. #joke',
      'It was quiet for {days}. I have that in writing. #joke #notebook',
      'Good day. It runs very well. This is about something else.',
    ] },
    { if: { visits: { min: 3 }, well: true }, mood: 'warm', say: [
      'The baker asked me whether I work here now. #joke #baker',
      "It's only a small thing. I could also come tomorrow.",
    ] },
    { if: { well: false }, say: [
      'I nearly went across the street. He has a very clean floor. #joke',
      "I've started a new page. #notebook",
      "I thought I'd ask you first, all the same.",
    ] },
  ],
  'arrive.watches': [
    { mood: 'quiet', say: [
      'My wife always said I should stay and look. So I am looking. #wife',
      "I'd like to stay with it this time, if I'm not in the way.",
      "I'll stand here today, if I may.",
    ] },
  ],

  'telling.noise': [
    { if: { back: true, when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] }, mood: 'quiet', say: [
      '{when}. You know it. | {noise}',
      "{noise} | {when}. I hadn't thought I'd need it again.",
      "{noise} | {when}. It's still the same page. #notebook",
    ] },
    { if: { back: true, when: 'sometimes' }, mood: 'quiet', say: [
      '{noise} | Now and then. One begins to hope, in between.',
      '{noise} | Not always, but often enough.',
      "It isn't doing it just now. | {noise}",
    ] },
    { if: { when: 'cold', place: 'known' }, say: [
      '{noise} | As far as {place}. After that, not a sound.',
      '{noise} | Every morning, from my door to {place}.',
      "{noise} | It stops at {place}. I stop there too, so I've noticed. #joke",
    ] },
    { if: { when: 'cold', place: null }, say: ["Only while it's cold. After a while it has gone. | {noise}"] },
    { if: { when: 'warm', place: 'known' }, say: [
      "{noise} | From {place} on. I've tried it in both directions.",
      'Until {place} it is a perfectly quiet car. And then: | {noise} #joke',
      '{noise} | It begins at {place}, and then it stays.',
    ] },
    { if: { when: 'warm', place: null }, say: ["{noise} | Once it's warm. I let it cool and tried again. The same."] },
    { if: { when: 'start' }, say: [
      '{noise} | The moment it starts. The dog at number nine answers it. #joke',
      "{noise} | When I turn the key. Then it's as if nothing had happened.",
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
      "It doesn't stop. I've checked it against the kitchen clock. | {noise} #joke",
      "{noise} | All the time. I've left the radio off so as to hear it.",
    ] },
    { if: { when: 'standing' }, say: ['{noise} | At the crossing, when everybody is standing still and listening. #joke'] },
    { if: { when: 'rain' }, say: ['{noise} | When it rains. In dry weather I have nothing to show you.'] },
    { if: { when: 'sometimes' }, mood: 'quiet', say: [
      "{noise} | Perhaps it only does it when I'm alone. #joke",
      '{noise} | Very softly. I had to switch the radio off to hear it.',
      "It won't do it now. It did it this morning, between two lamp posts. | {noise} #joke",
    ] },
    { if: { loud: { min: 0.7 }, when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] }, say: [
      "{noise} | {when}. I'm sorry. That is how loud it is. #joke",
    ] },
    { if: { when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] }, say: [
      "May I? I've practised. {when}: | {noise} #joke",
      '{noise} | {when}. The baker recognised it at once. #joke #baker',
      '{noise} | {when}, every time.',
    ] },
  ],
  'telling.start': [
    { if: { back: true }, mood: 'quiet', say: [
      "I turn the key and {key}. | I'd got used to it starting. #joke",
      'I turned the key and {key}. | I waited, and tried again.',
      'I turn the key and {key}, as before.',
    ] },
    { if: { key: 'long' }, say: [
      'I can recite eleven rivers before it starts. It used to be two. #joke #maps',
      'It starts in the end. This morning it took a whole minute.',
      "By the time it starts I've forgotten what I wanted from the baker's. #joke #baker",
    ] },
    { if: { key: 'slow' }, say: [
      "It turns more slowly every morning. I've written down the seconds. #notebook",
      'Rrr. … Rrr. … And then it thinks about it. #joke #car',
      'It turned over twice, very slowly, and then it caught.',
    ] },
    { if: { key: 'clicks' }, say: [
      'It says click. I said good morning, and it said click. #joke #car',
      'One click, and then nothing. I thought it was my watch. #joke',
      'It clicks when I turn the key. Nothing more happens.',
    ] },
    { if: { key: 'nothing' }, say: [
      'Nothing happens. I turned the key {times}, to be sure.',
      "It didn't start, so I went on foot. It isn't far, on foot. #joke",
      'Nothing. I sat there a little while with the key in my hand.',
    ] },
  ],
  'telling.steam': [
    { if: { back: true }, mood: 'quiet', say: [
      'Steam, {where}. | I stayed in my seat for a moment.',
      'It boiled, {where}. | I knew what it was, this time.',
      "There was steam, {where}. | I didn't write it down. #notebook",
    ] },
    'A cloud came out, {where}. | Cumulus, to begin with. #joke #maps',
    'It boiled, {where}. | Somebody brought a chair out for me.',
    'There was steam, {where}. | I switched it off and waited until it had stopped.',
  ],
  'telling.thirst': [
    "I fill it up on Mondays, and by the next Monday it's low again.",
    'It drinks more than my geraniums, and I have a lot of geraniums. #joke',
    "The water goes down. {times} I've filled it up, to the line.",
  ],
  'telling.smell': [
    { if: { smell: 'sweet' }, say: ['It smells sweet, {when}. | Like a kitchen in October, when the quinces are on.'] },
    'It smells of {smell}, {when}. | My wife would have said it was me. #joke #wife',
    "There's a smell of {smell}, {when}. | I've opened all four windows.",
    '{smell}, {when}. | I first suspected the neighbours. I owe them an apology. #joke',
  ],
  'telling.limp': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no strength, {when}. | We came slowly.',
      'It shakes, {when}. | I held the wheel with both hands.',
      'It runs unevenly, {when}. | I took the flat streets.',
    ] },
    'It shakes, {when}. | My hat walked the whole length of the back seat. #joke',
    'It has no strength, {when}. | A boy on a bicycle overtook me. He waved. #joke',
    "It runs unevenly, {when}. | I've started leaving ten minutes earlier.",
  ],
  'telling.lamp': [
    "There's a red lamp, {when}. | It's very small, but it looks at me. #joke #car",
    'A red lamp comes on, {when}. | The handbook says to ask somebody. #joke',
    "A red lamp, {when}. | I looked to see whether I'd pressed anything.",
  ],
  'telling.died': [
    { if: { back: true }, mood: 'quiet', say: [
      'It stopped, {where}. | I waited a while, in case it was only thinking. #joke #car',
      'It stopped, {where}. | I waited until somebody came.',
      "It stopped, {where}. | I put my hat on the roof, so they'd see me.",
    ] },
    'It stopped, {where}. | I was in the middle of telling it something. #joke #car',
    'It stopped, {where}. | I waited, and somebody helped me.',
    'It stopped, {where}. | A former pupil pushed me. I once gave him a two. #joke #school',
  ],
  'telling.also': [
    { if: { back: true }, mood: 'quiet', say: ["And there's {what}, I'm afraid.", "There's {what}, too. I'm sorry.", "And {what}. I wasn't going to mention it."] },
    { if: { what: 'noise' }, say: ["It makes a noise as well. I can't do that one yet. #joke"] },
    { if: { what: 'start' }, say: ["It's also slow to get going in the morning."] },
    { if: { what: 'steam' }, say: ["And there was steam. I wrote 'steam' and then a question mark. #joke #notebook"] },
    { if: { what: 'thirst' }, say: ["It also uses water. I've written down how much. #notebook"] },
    { if: { what: 'smell' }, say: ["And there's a smell. I had no column for smells. #joke #notebook"] },
    { if: { what: 'limp' }, say: ['It also shakes a little. That is on page two. #joke #notebook'] },
    { if: { what: 'lamp' }, say: ["There's also a red lamp. I nearly forgot it."] },
    { if: { what: 'died' }, say: ["It has also stopped once. I didn't want to begin with that."] },
    "I've also noted {what}. I don't know whether that counts. #notebook",
    'And {what}, but that may be nothing.',
    "And {what}. That's all, I think.",
  ],
  'telling.notes': [
    { if: { back: true }, mood: 'quiet', say: [
      "I didn't bring the notebook. I know it by heart. #notebook",
      "I've brought the page from last time. It still fits. #notebook",
      'I have only one new line for you. #notebook',
    ] },
    { if: { rain: true }, say: ["It's all in my notebook. It always rained, so I've underlined 'rained'. #joke #notebook"] },
    { if: { rain: false }, say: ['These are my notes: place, time and wind. It was always dry. #notebook'] },
    { if: { since: 1 }, say: ["I've written it all down for you. It's only since yesterday. #notebook"] },
    { if: { since: { min: 2 } }, say: ['Here are my notes, {days} of them. #notebook', "It's all in my notebook. The first entry is {weekday}. #notebook"] },
    "I've copied my notes out for you. The loud ones are underlined. #joke #notebook",
    "This is my notebook. I didn't know what you'd need, so I wrote everything. #notebook",
  ],

  'answer.when': [
    { if: { when: 'sometimes' }, mood: 'quiet', say: [
      'I was afraid you would ask that. Now and then. #joke',
      'Mostly when I drive home, and not on the way there.',
    ] },
    { if: { also: 'known' }, say: ['{when}, and a little {also}.'] },
    '{when}. I can show you the page. #notebook',
    '{when}. I tried it twice, to be certain.',
    '{when}. Is that unusual?',
  ],
  'answer.since': [
    { if: { days: 1 }, say: ['Since yesterday. I came as soon as it seemed polite. #joke'] },
    '{days}, this morning included.',
    'It began {ago}. I came home without the bread. #joke #baker',
    { if: { days: { min: 2 } }, say: ['{days}. I wrote down the date. #notebook'] },
    'I first heard it {ago}. I looked round for the bicycle. #joke',
  ],
  'answer.who': [
    { if: { who: 'you' }, say: [
      'You did. {ago}. You had a blue rag in your pocket.',
      "You. I haven't let anybody else.",
      'That was you, {ago}. I have you under Y. #joke #notebook',
    ] },
    { if: { who: 'cengiz' }, say: ["The gentleman across the street. He gave me a printout. It's very good paper. #joke"] },
    '{who}, {ago}. I still have the receipt.',
    'That was {who}. I waited outside.',
    '{who}. Everything was explained to me, and I nodded. #joke',
  ],
  'answer.smell': [
    "Yes. {smell}. I'd thought it was the neighbours. #joke",
    '{smell}, I think, but my wife had the nose. #wife',
    "{smell}. It's stronger when the windows are closed.",
  ],
  'answer.did': [
    { if: { act: 'fluid.pour' }, say: ['I filled up the water, to the line and not above it.'] },
    { if: { act: ['bolt.turn', 'part.adjust'] }, say: ['I gave {part.the} a very small turn. I lay awake afterwards. #joke'] },
    'I did touch {part.the}, once. I wiped {part.it} afterwards. #joke',
    "I followed the handbook. It's for the model before. #joke",
    'I opened it, had a look, and closed it again.',
    'It was only a small thing. I can show you where.',
  ],
  'answer.nothing': [
    { if: { ask: 'when' }, mood: 'quiet', say: [
      "I couldn't say. It doesn't come when it's called. #joke #car",
      "I can't tell you. I've looked for a pattern.",
      "I don't know. I used to give a zero for that answer. #joke #school",
    ] },
    { if: { ask: 'who' }, say: ['Only Sabri Usta, and that was another government. #joke', 'Nobody. I only wash it, on Sundays.', 'Nobody else. I came straight to you.'] },
    { if: { ask: 'smell' }, say: ['Perhaps a little peppermint. That would be me. #joke', 'Nothing. I had the neighbour smell it as well.', 'No, not as far as I know.'] },
    { if: { ask: 'did' }, say: ["No. I've dusted it. #joke", "Nothing. I'd have asked you first.", "No. I'd have written it down. #notebook"] },
  ],

  'claim.believes': [
    { if: { action: 'replace' }, say: ["{part.the}. I'll look {part.it} up this evening."] },
    { if: { action: 'adjust' }, say: ["Only a small turn? Then I've been lucky.", "It only needs setting right. I'm glad."] },
    { if: { action: 'clean' }, say: ["It's only dirt? I wash it every Sunday. #joke", "Then I'll wash it there as well from now on."] },
    { if: { action: 'mend' }, mood: 'warm', say: ['For now is quite enough. Thank you.', "For now. Then we'll see each other again."] },
    { mood: 'warm', say: [
      "If you say so, then it's so.",
      "I'm glad it has a name. I'd been calling it 'the thing'. #joke",
      'I sleep better when I know what it is.',
    ] },
  ],
  'claim.doubts': [
    { if: { action: 'nothing' }, mood: 'quiet', say: [
      'Nothing? But I heard it. I was there.',
      "Then it's my ears. They've done more kilometres than the car. #joke",
      'Then what have I been writing down? #notebook',
    ] },
    "{part.the}? I see. I'd only thought… Please go on.",
    "Are you quite sure? I ask because I'm not. #joke",
    "It doesn't quite fit my notes, but they're only notes. #notebook",
    'Is there a way to be certain?',
  ],
  'claim.old_part': [
    "Might I have the old one? I'd put it on the shelf.",
    "Would you wrap up the old one for me? I've brought newspaper. #joke",
    "I'd like to see the old one afterwards, if it's no trouble.",
  ],
  'claim.relieved': [
    "Nothing at all? You're sure? | Then I suppose I'll go home.",
    { mood: 'warm', say: [
      'Good. Would you write that down for me, with the date? #joke',
      "So it was only me. I'm much cheaper. #joke",
    ] },
    'Then I can close the notebook. | I had a new pencil. #joke #notebook',
  ],
  'claim.waits': [
    "Of course. I'll walk. It's eleven hundred and forty steps. #joke",
    "Then I'll leave it here and come by later.",
    'Take your time. I only need it for the bread. #baker',
    "Then I'll go home and wait there. I'm good at that. #joke",
  ],

  'proof.convinces': [
    { if: { what: 'part' }, say: [
      'Even I can see that. #joke',
      "It's much lighter than I thought, after all that noise.",
      'And it never said a word. | Well. It did say. #joke #car',
    ] },
    { if: { what: 'strip' }, say: [
      "But that's a profile! Here is the hill, and here is the valley. #joke #maps",
      "May I keep the paper? It's a beautiful line.",
    ] },
    { if: { what: 'rag' }, say: ['Yes. I see. And that all came out of mine?', 'Oh. That was a good handkerchief. #joke'] },
    { if: { what: 'rod' }, say: ["Oh. There it is. It's been in there all along.", "That's the one. That's Tuesday's. #joke"] },
    { if: { what: 'box' }, mood: 'warm', say: [
      "How dreadful. And I drove a neighbour's child about in that.",
      'I would never have found that. Thank you.',
      "You needn't have shown me. I'd have believed you.",
    ] },
    'I see. Yes, I see it now.',
  ],
  'proof.shrugs': [
    { if: { what: 'strip' }, say: ['Is it the right way up? #joke'] },
    { if: { what: 'rod' }, say: ['I can hear the sea. #joke'] },
    { if: { what: 'rag' }, say: ['Forgive me, what do I look at?'] },
    { if: { what: 'part' }, say: ['It looks quite healthy to me.'] },
    "I'm looking. Tell me what I'm looking at.",
    "I'm sure it's very clear to you.",
    "I don't see it, but I'll take your word.",
  ],

  'shake.usual': [
    { mood: 'warm', say: [
      "Let's not shake it to pieces, usta. {price} it is. #joke",
      '{price}, of course, usta.',
      "I'd counted it out already, usta.",
    ] },
  ],
  'shake.insulted': [
    { mood: 'sad', say: [
      "Would you say that again? I'd like to have misheard it. #joke",
      "{price}. | I'm afraid I haven't got that much.",
      '{price}. | My first car cost less. It had a better view, too. #joke',
    ] },
  ],
  'shake.offers': [
    { if: { moved: false }, say: [
      "I don't mind waiting. #once",
      'Is something supposed to happen now? #once #joke',
      'You have a very firm hand. #once',
      "I'm thinking it over. #once",
    ] },
    { if: { count: 1 }, say: [
      "I'd thought of {theirs}, but I'm no expert. #once",
      'Would {theirs} be very rude? #once #joke',
      "{theirs}? I'm told one starts low. #once #joke",
      'Could we begin at {theirs}? #once',
      "I've brought {theirs}. Is that far off? #once",
      'Do I say something now? {theirs}. #once #joke',
    ] },
    { if: { count: { min: 2 } }, say: [
      'My wife always bought the tomatoes. {theirs}? #once #joke #wife',
      "{theirs}. I'm so sorry. #once",
      '{theirs}, and shall we sit down? #once #joke',
      "{theirs}. It's in an envelope marked 'car'. #once #joke",
      '{theirs}. We could also talk about something else. #once #joke',
      '{theirs}. | I taught two of the people who are watching us. #once #joke #school',
      '{theirs}? This arm is seventy-two years old. #once #joke',
      'I could manage {theirs}. #once',
      '{theirs}, if that helps. #once',
      'Perhaps {theirs} would be fairer. #once',
      "{theirs}, and now it's your turn, I think. #once",
      "{theirs}. I hope that isn't an insult. #once",
      "{theirs}. You're very patient with me. #once",
      '{theirs}. That leaves something for the gas. #once',
    ] },
    { say: ['{theirs}.', '{theirs}, then.', '{theirs}, perhaps.', "Let's say {theirs}."] },
  ],
  'shake.not_yet': [
    'Oh. Had I said yes? #joke',
    'That is my hand, yes, but not my answer. #joke',
    "I'm not quite there yet. I'm sorry.",
  ],
  'shake.deal': [
    { if: { whose: 'yours' }, say: ['Agreed. I was about to say yes some time ago. #joke', "Agreed. That wasn't so bad."] },
    { if: { whose: 'theirs' }, mood: 'warm', say: [
      "You've taken my number. Now I feel I've robbed you. #joke",
      'Really? My wife would have been proud of me. #joke #wife',
    ] },
    { if: { whose: 'middle' }, say: ['Thank you, Şeref. I was getting tired of myself. #joke', "If Şeref says so, then it's fair."] },
    "Then we agree. I'm glad.",
    'Good. May I have my hand back? #joke',
  ],
  'shake.leaves': [
    { mood: 'sad', say: [
      "I think I'd better go. It isn't you, it's the number. #joke",
      "I'll drive it as it is, then. I drive slowly anyway.",
      "I'm sorry. I've kept you from your work.",
    ] },
  ],

  'hand.still': [
    { if: { what: 'noise' }, say: ["I don't like to say so, but that's my noise.", 'There. … There. Or is that another car? #joke'] },
    { if: { what: 'start' }, say: ["It did it again. You saw it too, didn't you?"] },
    "I think it's still doing it. I'm sure you did something.",
    "I'd take it, only then I'd be back tomorrow. #joke",
    "Forgive me. It's the same as this morning.",
  ],
  'hand.takes': [
    { if: { say: 'new' }, mood: 'warm', say: [
      "I'll go home by the park, then, and listen to nothing.",
      'May I write that down as you said it? #notebook',
      'Good as new. That makes one of us. #joke',
      "Listen to that. | No, there's nothing. I meant, listen to it. #joke",
    ] },
    { if: { say: 'holds' }, say: [
      'Thank you for telling me.',
      "How long, roughly? I'd put it in the calendar in pencil.",
      "I'll drive as if there were eggs on the seat. There usually are. #joke",
      "Then I'll listen for it.",
    ] },
    { if: { say: 'more' }, say: [
      "Something else? Then I'll see you again. I mean: how annoying. #joke",
      "Good to know. I'll put some money aside.",
      "Is it far off? I'll listen on the way home.",
    ] },
    { if: { say: 'free' }, mood: 'warm', say: [
      'But your hands are black.',
      "Then I'll bring you something from the baker's. You can't stop me. #baker",
      "I don't know which column that goes in. #joke #notebook",
    ] },
  ],
  'hand.pays': [
    { if: { price: 0 }, mood: 'warm', say: [
      "But I've got it out already.",
      'Then it goes in the tin for the cat.',
      'And how will you live? No. Forgive me. Thank you. #joke',
    ] },
    { if: { price: { min: 1 }, siftah: true }, say: [
      "The first today? Then it goes on the floor. | Forgive me. I'm bad at dropping money. #joke",
      "I'm the first? I haven't been the first at anything since school. #joke #school",
    ] },
    { if: { price: { min: 1 } }, say: [
      "They're quite flat. I keep them in the atlas. #joke #maps",
      "Would you count it, please? I'd like somebody to check me.",
      "The envelope says 'gas', but it isn't for the gas. #joke",
      'Here you are. Thank you for taking the time.',
      "{price}. I've counted it twice.",
    ] },
  ],

  'comeback.patch_sold_as_new': [
    { if: { how: 'towed' }, mood: 'sad', say: [
      "The tow truck driver asked whose work it was. | I said I'd forgotten.",
      "I'd never been in a tow truck. One sits very high. | You can see the river from there.",
    ] },
    { if: { how: 'pushed' }, mood: 'sad', say: ['Two of my old pupils pushed me here. | I told them it was my driving. #school'] },
    { if: { lastSay: 'new' }, mood: 'sad', say: ["I had written 'as new'. | In ink. #notebook"] },
    { if: { days: { min: 2 } }, mood: 'sad', say: ['It was quiet for {days}. | They were very nice days.'] },
    { if: { lastTea: true }, mood: 'sad', say: ['You gave me tea that day. | It was good tea.'] },
    { mood: 'sad', say: [
      'This was round it. | I thought you might want it back.',
      "The baker asked me what that was. | I said: that's new. #baker",
      '{material}. | I thought that belonged there.',
    ] },
  ],
  'comeback.part_not_changed': [
    { mood: 'sad', say: [
      "There's a small H on it, in pencil. I put it there years ago. | It's still there.",
      "It's still the old one. I expect something came between.",
      "I'd said goodbye to it. {part.the}. | It's still there. #car",
    ] },
  ],
  'comeback.part_not_needed': [
    { mood: 'sad', say: [
      "I'm told the old one was in good health. | I'd have liked to keep it, then.",
      "I'm told {part.the} {part.was} quite all right. | I'd been so worried.",
      '{price}. And it was well all along. I should be glad.',
    ] },
  ],
  'comeback.used_sold_as_new': [
    { mood: 'sad', say: [
      "Somebody has scratched their name on it. | I've been wondering who that was.",
      "It isn't new. I don't mind that it isn't new.",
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
      "I'm told it's {fair}. I said no, {price}. | There was a pause.",
      'Last time was {price}. | I worked it out in loaves. It was a wet afternoon. #joke #baker',
      "I found last time's slip. I thought I'd misread it.",
    ] },
  ],
  'comeback.left_loose': [
    'Something rolled across the road. | I thought it was a coin. I was rather pleased. #joke',
    'A child ran after me with this. From {part.the}, I think.',
    'I believe you forgot one. I forget things too.',
  ],
  'comeback.made_up': [
    { mood: 'sad', say: [
      "What you said was coming hasn't come. | I'd kept my Saturdays free.",
      'I listen for {part.the} every morning. {part.it} {part.is} very well.',
      "I'd warned the baker that I might be late. He keeps asking. #joke #baker",
    ] },
  ],
  'comeback.patch_died_early': [
    { if: { how: 'towed' }, say: ["You did say not forever. | I'd only thought: not on the bridge. #joke"] },
    { if: { how: 'pushed' }, say: ['It let go at the crossing. They all got out and pushed. | You had said not forever.'] },
    'You said not forever. I had hoped for a little more than {days}.',
    "It held for {days}. I'd got as far as not thinking about it.",
    "It's come off. I've brought you the pieces, in case they're useful.",
  ],
  'comeback.repair_failed': [
    { if: { how: 'towed' }, say: ["I'm sorry to arrive like this. | I waved to people, so that nobody would worry."] },
    { if: { how: 'pushed' }, say: ["They only pushed the last bit. | I'm sure you did it properly."] },
    "It's back. I'm sorry. I had been so careful with it.",
    "I'm sure it was done properly. Perhaps it was me.",
    '{days}, and then the same again. I changed streets, but it came along. #joke',
  ],
  'comeback.still_there': [
    'It did it on the way home. I went round twice to be sure.',
    "It's still there. I gave it a night to settle.",
    "I noticed it at the corner. I didn't want to disturb your supper.",
  ],
  'comeback.wants': [
    { if: { want: 'heart' }, mood: 'sad', say: [
      "I don't want anything. | I only thought you should know.",
      "I don't need the money back. | May I sit down for a moment?",
      "You needn't do anything. I was coming this way.",
    ] },
    { if: { want: 'money' }, mood: 'quiet', say: [
      "I'd like the money back, please. I've written down how much. #notebook",
      "I'm told one asks for it back. So I'm asking.",
      'This time I would like the money back, please.',
    ] },
    { if: { want: ['fix', 'sorry'] }, say: [
      "If you could look at it again. It needn't be today.",
      "I'd like it the way you said it was.",
      "Perhaps you'd have another look. I'll be over there.",
    ] },
  ],

  'amends.accepts': [
    { if: { how: 'sorry' }, mood: 'warm', say: [
      "That's all right. | I'd have been sorry not to come any more.",
      'Thank you.',
      'Good. Now we can talk about the weather again. #joke',
    ] },
    { if: { how: 'money' }, say: [
      "You didn't have to do that.",
      "I won't count it. I'll count it at home. #joke",
      "Thank you. It's only money, but I had noticed it.",
    ] },
    { if: { how: 'fix' }, mood: 'warm', say: [
      "There. I'll paste something over that page. I have a nice map of Van. #joke #maps",
      "It's quiet. Then we needn't mention it.",
      "Thank you. I'd have come tomorrow in any case. #joke",
    ] },
  ],
  'amends.waits': [
    'And {part.the}? I only ask because I looked {part.it} up.',
    "I think {part.the} {part.is} still as before. I don't like to point.",
    "We'd said {part.the}. It's on my list.",
  ],
  'amends.not_enough': [
    { mood: 'quiet', say: [
      "Thank you. | I have that one already. It's on the page before. #joke #notebook",
      "I know you are. I've brought the receipt, all the same.",
      "That's kind. And the money?",
    ] },
  ],
  'amends.refuses': [
    { if: { how: 'deny' }, mood: 'sad', say: [
      "I see. Then I must have got it wrong. | I'll cross it out. #notebook",
      "Of course. Good day. | … I've left my hat.",
      'You would know, of course.',
    ] },
    { if: { how: 'charge' }, mood: 'sad', say: [
      "Again? I've only brought enough for bread. #baker",
      "Then I'll leave it as it is. It's only four kilometres.",
      "Oh. I'd thought… How much?",
    ] },
  ],
  'amends.surprised': [
    { mood: 'warm', say: [
      "I hadn't noticed a thing. | Sit down. You're quite pale.",
      'Thirty-eight years I had pupils. Four of them ever did that. #school',
      "I'd never have known. | Thank you.",
    ] },
  ],

  'tea.takes': [
    { mood: 'warm', say: [
      'One sugar. It used to be two, but somebody was counting. #joke #wife',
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
    { mood: 'warm', say: [
      "This barometer has been stuck on 'fair' for years. | I thought it was right for here.",
      "It's a barometer. You have to tap it before you look.",
      "The barometer hung in our hall. I don't need the weather so exactly.",
    ] },
  ],
};
