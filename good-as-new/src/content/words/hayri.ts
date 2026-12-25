/**
 * Hayri Bey. Geography, thirty-eight years. Exact and polite, always in whole sentences. He isn't dry:
 * what is sad about him comes out by accident, in the middle of a sentence about something else.
 *
 * Above every line stands what he wants just then, and what he'd rather not say. If a new one doesn't
 * want that too, it is a joke of yours and not a sentence of his.
 */
import { TOLD } from './types.ts';
import type { Phrases, Stock } from './types.ts';

/** Whenever it does it, except now and then. */
const KNOWN_WHEN = [
  'cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain', 'bends', 'bumps', 'stopping', 'speed', 'lifting', 'rolling',
] as const;
/** "Always all the time" is no answer. */
const NOT_ALWAYS = KNOWN_WHEN.filter((when) => when !== 'always');

/** He measures in streets, crossings and minutes. */
export const hayriSays: Phrases = {
  when: {
    always: ['the whole way here', 'in every single street'],
    start: ['in the first few seconds', 'as soon as it starts'],
    cold: ['for the first three streets', 'until the second crossing'],
    warm: ['after ten minutes or so', 'from the second crossing on'],
    lights: ['with the headlamps on', 'after dark'],
    revs: ['when I press the pedal', 'whenever I hurry'],
    hill: ['on the way uphill', 'on every hill'],
    road: ['out beyond the last houses', 'on the long straight'],
    standing: ['while I wait at crossings', 'at the red light'],
    rain: ['on wet days', 'when the streets are wet'],
    sometimes: ['on some days', 'every so often'],
    bends: ['wherever the road turns', 'in the bends'],
    bumps: ['on the cobbles', 'wherever the road is bad'],
    stopping: ['at crossings, coming and going', 'whenever I stop or go'],
    speed: ['at one particular speed', 'at one speed only'],
    lifting: ['when I lift my foot', 'when I let it roll'],
    rolling: ['as long as it rolls along', 'only while I am moving'],
  },
  where: {
    always: ['on the way home', 'by the river'],
    start: ['before I had left my street', 'as I turned the key'],
    cold: ['two streets from my door', 'at the first crossing'],
    warm: ['after a quarter of an hour', 'on the way back from the market'],
    lights: ['after dark, by the station', 'as I put the lights on'],
    revs: ['as I pulled out to pass the bus', 'on the avenue, when I hurried'],
    hill: ['on the hill by the school', 'halfway up the hill'],
    road: ['beyond the last houses', 'on the long straight'],
    standing: ['at the second crossing', 'while I waited at the crossing'],
    rain: ['in the rain, by the station', 'in all that rain'],
    sometimes: ['somewhere near the station', 'on the way to the post office'],
    bends: ['on the roundabout', 'in the bend by the river'],
    bumps: ['on the cobbles', 'where the road is worst'],
    stopping: ['as I braked for the crossing', 'just as I set off again'],
    speed: ['on the avenue', 'in the middle of the avenue'],
    lifting: ['as I let it roll downhill', 'when I lifted my foot'],
    rolling: ['between two crossings', 'somewhere along the river'],
  },
  place: {
    until: ['as far as …', 'between home and …'],
    from: ['beyond …', 'only after …'],
    before: ['just before …', 'a little way before …'],
    past: ['just past …', 'a little way beyond …'],
  },
};

export const hayri: Stock = {
  // Not to be in the way. He has been standing outside for hours.
  'arrive.first': [
    "Is this still Sabri Usta's? It says so outside.",
    "Please finish what you're doing first. I can wait outside.",
    'Good day. May I leave the car there, or is it in the way?',
    'Is Sabri Usta asleep? Then I\'ll speak quietly. #joke',
    'Good day. Where does one stand, in here?',
    "I've driven past twice. Then I thought I'd better stop.",
    'The baker said there was somebody here again. #baker',
    'Do I need an appointment?',
    "Good day. I'm not sure I've come to the right person.",
    "Good day. I won't take up much of your time.",
  ],
  // To be glad to be here without it showing that he was looking for a reason.
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: [
      'I was just passing, and I saw that your shutter was up. #drove',
      'It was quiet for {days}, and I thought that was that.',
      'Good day. It runs very well. This is about something else.',
      "How is Sabri Usta's knee?",
      "The cat was waiting outside. I've let it in.",
      "Good day. I'm afraid I have another one for you.",
      'Have you moved something in here? It looks bigger.',
      'I should have come to say thank you. Instead I have a question.',
    ] },
    { if: { visits: { min: 3 }, well: true }, mood: 'warm', say: [
      'The baker asked me whether I work here now. #joke #baker #best',
      "It's only a small thing. At least, I hope so. #drove",
      'I came by the other road today. It takes longer.',
    ] },
    { if: { well: false, lastSettled: true }, mood: 'warm', say: [
      'It has nothing to do with last time. I wanted to say that.',
      'I told the baker that it was all settled. This is something else. #baker',
      "Good day. You needn't look so worried. It's something small.",
      'What was between us is settled. This is only the car.',
    ] },
    // To be polite about last time.
    { if: { well: false }, say: [
      "Good day. It's about the car again, I'm afraid.",
      "I thought I'd ask you first, all the same.",
      'I did think about going across the street. They were very busy. #undercut',
      'I went round the block first, and then I came in. #drove',
      "Good day. I didn't know whether to come here.",
      "I'm here about something else today. Only about that.",
    ] },
  ],
  // To see it with his own eyes, and not to have to say why.
  'arrive.across': [
    { say: [
      "It stopped. Over there they wrote down {part.the}.",
      "It stood still, and somebody else had it. {part.the}, the paper says.",
      "{part.the}, said the printout. I had only asked why it stopped.",
    ] },
    { if: { part: null }, say: [
      "It stopped, and over there they wrote down two hours. Nothing else.",
      "The gentleman across the street got it going. He didn't say how.",
      "It stood still, and then it went again. There is a paper about it.",
    ] },
  ],
  'arrive.watches': [
    { mood: 'quiet', say: [
      "I'd like to stay with it this time, if I'm not in the way.",
      "I'll stand here today, if I may.",
      'My wife always said one should stay and watch. May I? #wife',
      '(He carries the chair over to the car, and sits down.)',
      'May I see it this time, while you do it?',
      "I won't say anything. I'd only like to be there.",
      "I've brought my other glasses, so that I can see.",
    ] },
  ],

  // To do it well. He has practised, and it is the best moment of his week.
  'telling.noise': [
    // And then not to have to do it a second time.
    { if: { back: true, when: KNOWN_WHEN }, mood: 'quiet', say: [
      '{noise} | It does that {when}, the same as before.',
      "{noise} | I hadn't thought I would have to do it again.",
      "I'm sorry, it's this one again. | {noise}",
      'You know this one. | {noise}',
      "{noise} | I was hoping I'd only imagined it.",
    ] },
    { if: { back: true, when: 'sometimes' }, mood: 'quiet', say: [
      '{noise} | Not all the time. One begins to hope, in between.',
      "{noise} | Not every time. I couldn't tell you when.",
      "It isn't doing it just now. | {noise}",
      "{noise} | It came back so quietly that I wasn't sure.",
    ] },
    { if: { first: false, when: KNOWN_WHEN }, say: [
      'And then there is the noise. | {noise}',
      'The noise goes like this, {when}: | {noise}',
      'The other thing is this. | {noise}',
    ] },
    { if: { when: 'cold', place: 'known' }, say: [
      '{noise} | It does that as far as {place}, and then it stops.',
      '{noise} | Every morning, from my door to {place}.',
      "{noise} | By {place} it's gone, as if I'd made it up.",
    ] },
    { if: { when: 'cold', place: null }, say: [
      "Only while it's cold. Later on it goes away. | {noise}",
      '{noise} | Only for the first few streets.',
    ] },
    { if: { when: 'warm', place: 'known' }, say: [
      "{noise} | From {place} on. I've tried it in both directions.",
      "Until {place} you'd think nothing was wrong with it. | {noise}",
      '{noise} | It begins at {place}, and then it stays.',
    ] },
    { if: { when: 'warm', place: null }, say: [
      "{noise} | Once it's warm. I let it cool down and tried again.",
      '{noise} | Not at first. One has to drive it a little.',
    ] },
    { if: { when: 'start' }, say: [
      '{noise} | The moment it starts. The dog next door answers it. #joke',
      "{noise} | For the first few seconds, and then it's gone again.",
      '{noise} | Just as it starts. After that it behaves.',
    ] },
    { if: { when: 'lights' }, say: [
      '{noise} | With the lights on. I tried them in daylight as well, and people waved. #joke',
      'It does that after dark, so I try to be home before supper. | {noise}',
    ] },
    { if: { when: 'revs' }, say: [
      'I pressed the pedal all the way, once. I apologised to the street. | {noise} #joke',
      '{noise} | When I accelerate. I went up and down the avenue to be sure.',
    ] },
    { if: { when: 'always' }, say: [
      '{noise} | All the time, from my door to yours.',
      "{noise} | All the time. I've left the radio off so as to hear it.",
      "{noise} | It never stops. I've begun to hum along. #joke",
    ] },
    { if: { when: 'standing' }, say: [
      "{noise} | At the crossing, when I'm waiting. The children turn round.",
      '{noise} | At every red light. Green is fine.',
    ] },
    { if: { when: 'rain' }, say: ["{noise} | On wet days. On dry ones I have nothing to show you."] },
    { if: { when: 'bends' }, say: [
      '{noise} | In every bend. I went round the roundabout four times, to be certain. #joke',
      "{noise} | Wherever the road turns. I've drawn you the bend by the river. #maps",
    ] },
    { if: { when: 'bumps' }, say: [
      "{noise} | Over every bump. I've marked them on a map. #joke #maps",
      "{noise} | Where the road is bad. Ours is bad from the baker's to the school. #baker",
    ] },
    { if: { when: 'stopping' }, say: [
      '{noise} | When I stop. The bread slides forward, and then it does that.',
      '{noise} | At the crossing, when I brake, and again when I set off.',
    ] },
    { if: { when: 'speed' }, say: [
      '{noise} | At one speed only. A little slower or a little faster, and it stops.',
      '{noise} | At one speed. I drove the whole avenue at it, to be sure.',
    ] },
    { if: { when: 'rolling' }, say: [
      '{noise} | As long as the wheels go round. At the crossing it waits with me.',
      '{noise} | While I am moving. I pushed it by hand, and it did it softly. #joke',
    ] },
    { if: { when: 'lifting' }, say: [
      "It's quiet while I press the pedal. When I let it roll, it begins. | {noise}",
      '{noise} | When I lift my foot. I thought it was glad to have a rest. #joke #car',
    ] },
    { if: { when: 'hill' }, say: ["{noise} | On the hill by the school. I've started going round by the river."] },
    { if: { when: 'sometimes' }, mood: 'quiet', say: [
      "{noise} | Perhaps it only does it when I'm alone. #joke",
      '{noise} | Very softly. I had to switch the radio off to hear it.',
      "It won't do it now, of course. This morning it did. | {noise}",
      '{noise} | It does that twice, and then it says nothing for a day.',
      "It's a small one. You'd have to stand quite close. | {noise}",
      "{noise} | I'm not even sure that it's mine.",
      '{noise} | Did it do that when I drove in? You would have heard. #drove',
    ] },
    { if: { loud: { min: 0.7 }, when: KNOWN_WHEN }, say: [
      "{noise} | It does that {when}. I'm sorry. It's loud. #joke",
      '{noise} | Everybody in our street knows it by now.',
    ] },
    // Some of these don't say when. Then you have to ask, which is what he'd like.
    { if: { when: KNOWN_WHEN }, say: [
      "I was looking forward to this, and now I've lost it. | {noise} #joke #best",
      "{noise} | It does that {when}, and I've checked.",
      "{noise} | Is that any use to you? I can do it again.",
      "May I? I've practised. {when}: | {noise} #joke",
      '{noise} | I hear it {when}. Do you know it?',
      '{noise} | The beginning was wrong, but the rest is right.',
      '{noise} | {when}. My neighbour took it for a bird. #joke',
    ] },
  ],
  // To get to the bread before it is sold out.
  'telling.start': [
    { if: { back: true }, mood: 'quiet', say: [
      "I turn the key and {key}. | I'd got used to it starting.",
      'I turned the key and {key}. | I waited, and tried again.',
      'I turn the key and {key}, as before.',
      'It did start yesterday. | Today I turn the key and {key}.',
    ] },
    { if: { key: 'long' }, say: [
      'I can recite eleven rivers before it starts. It used to be two. #joke #maps #best',
      'It starts in the end. The last time it took a whole minute.',
      'I have to hold the key for a very long time.',
      "One has to be patient with it. I am, but my street isn't. #joke",
      "It wants to, I think. It just can't find the beginning.",
    ] },
    { if: { key: 'slow' }, say: [
      "It turns more slowly every morning. I've written down the seconds. #notebook",
      'It turned over twice, very slowly, and then it caught.',
      'It turns so slowly that I can count along.',
      "It sounds tired. I don't know how else to put it.",
    ] },
    { if: { key: 'clicks' }, say: [
      'It says click. I said good morning, and it said click. #joke #car',
      'I turn the key, and it clicks, and nothing more happens.',
      'There is one click and then nothing. I tried it {times}.',
      'It clicks. My neighbour tried it as well, and it clicked for him too.',
    ] },
    { if: { key: 'nothing' }, say: [
      'Nothing happens. I turned the key {times}, to be sure.',
      "It didn't start this morning, so I went for the bread on foot. #baker",
      'Nothing. I sat there a little while with the key in my hand.',
      'It was quite silent. I looked to see if I had the right key.',
    ] },
  ],
  // Not to have made a fuss in the middle of the road.
  'telling.steam': [
    { if: { back: true }, mood: 'quiet', say: [
      'There was steam again, {where}. | I stayed in my seat for a moment.',
      'It boiled, {where}. | I knew what it was, this time.',
      "There was steam, {where}. | I didn't write it down. #notebook",
      'It boiled, {where}. | People looked, and then they looked away.',
    ] },
    'A cloud came out, {where}. | Cumulus, to begin with. #joke #maps #undercut',
    'It boiled, {where}. | Somebody brought a chair out for me.',
    'There was steam, {where}. | I switched it off and waited until it had stopped.',
    "It boiled, {where}. | I'd never stood on that corner for so long. It has a nice view.",
  ],
  'telling.thirst': [
    "I fill it up on Mondays, and by the next Monday it's low again.",
    'It drinks more than my geraniums, and I have a lot of geraniums. #joke',
    "The water keeps going down. I've filled it up {times} now.",
    "I carry a bottle with me now. It's for the car.",
    "I give it water in the morning, and in the evening it wants more.",
    "It uses water, and I don't know where the water goes.",
  ],
  // That it isn't him.
  'telling.smell': [
    { if: { smell: 'sweet' }, say: ['It smells sweet, {when}. | Like a kitchen in October, when the quinces are on.'] },
    "It smells of {smell}, {when}. | At least, I think so. Please tell me.",
    "There's a smell of {smell}, {when}. | I've driven with all four windows open.",
    '{smell}, {when}. | I first suspected the neighbours. I owe them an apology. #joke',
    'It smells, {when}. | {smell}, if I had to choose.',
  ],
  'telling.limp': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no strength, {when}. | We came slowly.',
      'It shakes, {when}. | I held the wheel with both hands.',
      'It runs unevenly, {when}. | I took the flat streets.',
      'It trembles, {when}. | I came by the back streets.',
    ] },
    'It shakes, {when}. | My hat walked the whole length of the back seat. #joke',
    'It shakes, {when}. | I thought it was the road, but I tried another road.',
    "It runs unevenly, {when}. | I've started leaving ten minutes earlier.",
    'It has no strength, {when}. | A bicycle overtook me, and waved. #joke',
    'It stumbles, {when}. | And then it goes on as if nothing had happened.',
  ],
  // To be told that it isn't his driving.
  'telling.flat': [
    { if: { back: true }, mood: 'quiet', say: [
      "It's tired again, {when}. | Everybody overtook me on the way here. #drove",
      'It has no strength, {when}. | It runs quite evenly, all the same.',
      "It doesn't pull, {when}. | I let the others go first.",
    ] },
    'It has no strength, {when}. | It runs quite evenly, like somebody who has given up. #joke',
    "It's tired, {when}. | I have timed it, from the baker's to the school. #baker",
    "It doesn't pull, {when}. | There's always a bus in front of me now. It used to be behind.",
    "It's slow, {when}. I drive as I always have.",
    "It has lost some of its strength, {when}. | I take the hill by the school one gear lower now.",
  ],
  // For it not to be the kind that means something.
  'telling.lamp': [
    'A red lamp comes on, {when}. | The handbook says to ask somebody. #joke',
    "There's a red lamp, {when}. | Is it a bad one?",
    "A red lamp, {when}. | I looked to see whether I'd pressed anything.",
    'A red lamp comes on. | {when}. Is that normal?',
    'It makes no noise at all. | But a red lamp comes on, {when}.',
    'The small red lamp, {when}. | I put my hand over it, but then I knew it was there.',
  ],
  'telling.died': [
    { if: { back: true }, mood: 'quiet', say: [
      "It stopped, {where}. | I didn't like to leave it there.",
      'It stopped, {where}. | I waited until somebody came.',
      "It stopped, {where}. | I put my hat on the roof, so they'd see me.",
      "It stopped, {where}. | I had the bread with me, so I wasn't hungry.",
    ] },
    'It stopped, {where}. | I was in the middle of telling it something. #joke #car #best',
    'It stopped, {where}. | I waited, and somebody helped me.',
    "It stopped, {where}. | I don't think I did anything wrong.",
    'It stopped, {where}. | A former pupil pushed me. I once gave him a two. #joke #school',
    'It stopped, {where}. | A lady let me sit in her shop. She sells buttons.',
    { if: { kerb: true }, say: [
      'It goes out when I stand still. | I start it again, and that takes a while.',
      "It runs, and then it goes out, before I've even set off.",
      "It won't wait for me any more. If I stand still, it goes out.",
    ] },
    { if: { back: true, kerb: true }, mood: 'quiet', say: [
      'It goes out when I stand still. | I thought perhaps it was me.',
      'It starts, and then it goes out again. | I tried it four times.',
      "It doesn't stay on. | I didn't like to come back so soon.",
    ] },
  ],
  // Not to be a bother twice over.
  'telling.also': [
    { if: { back: true }, mood: 'quiet', say: [
      "And there's {what}, I'm afraid.", "There's {what}, too. I'm sorry.", "And {what}. I wasn't going to mention it.",
      "There's also {what}. I'd better say so.", "And {what}. That's everything, I think.",
    ] },
    // Some days it is the lamp that has kept him awake.
    { if: { first: true, what: 'lamp' }, say: [
      "Is a red lamp normal? There's a small one, on the left.",
      'First of all, there is a small red lamp.',
      "There's a red lamp on. I'd rather say that first.",
      'What does the red lamp mean? The other thing can wait a moment.',
      "Before I forget: there's a red lamp.",
    ] },
    // And some days it only comes to him when he has finished.
    { if: { lamp: 'last' }, say: [
      '(He has the car door open already.) Oh, and is a red lamp normal?',
      "(He turns round once more.) There's a red lamp as well. I don't know if that counts.",
      '(One hand on the car door.) The red lamp, is that something to do with the radio? #joke',
      "(He points through the car window.) There's a red one there that comes on. Should it?",
    ] },
    { if: { what: 'noise' }, say: [
      "It makes a noise as well. I can't do that one yet. #joke",
      "There's a noise, too. You'd have to sit inside to hear it.",
    ] },
    { if: { what: 'start' }, say: [
      "It's also slow to get going in the morning.",
      "It doesn't always start at the first try, either.",
      'And in the morning it has to think about it first.',
    ] },
    { if: { what: 'steam' }, say: [
      'There was some steam as well, but it went away again.',
      'And once there was steam. I got out, and then I got back in.',
    ] },
    { if: { what: 'thirst' }, say: [
      'It also uses water. I top it up on Mondays.',
      'It drinks water as well. Is that a lot, a litre?',
    ] },
    { if: { what: 'smell' }, say: [
      "And there's a smell. I had no column for smells. #joke #notebook",
      "There's a smell, too. I don't know what to compare it with.",
      'It smells a little as well. So does my coat, now.',
    ] },
    { if: { what: 'limp' }, say: [
      'It also shakes a little. You feel it in the seat.',
      'It trembles a bit, too. I thought that was my hands. #joke',
    ] },
    { if: { what: 'flat' }, say: [
      "And it isn't as strong as it was. On level ground you hardly notice.",
      'It has also become slow. I thought that was the petrol.',
    ] },
    { if: { what: 'lamp' }, say: [
      "And there's a red lamp, which I nearly forgot.",
      'And a red lamp. My neighbour has one too, so perhaps it means nothing.',
      'Does the red lamp mean something? It comes on as well.',
      "There's a red lamp, too. I've grown used to it, I'm afraid.",
    ] },
    { if: { what: 'died' }, say: [
      "It has also stopped once. I didn't want to begin with that.",
      'And once it stopped altogether, but only once.',
    ] },
    'And {what}, but that may be nothing.',
    "And there's {what} as well. I think that's everything.",
    'And {what}, if you have time for that too.',
  ],
  // For somebody to look at what he has written. But he'd settle for being asked.
  'telling.notes': [
    { if: { back: true }, mood: 'quiet', say: [
      "I didn't bring the notebook. I know it by heart. #notebook",
      'The rest is as I told you last time.',
      '(He feels for the notebook, and leaves it in his pocket.)',
    ] },
    { if: { rain: true }, say: [
      "It always rained when it did it. | I don't know if that matters.",
      'It was raining each time, now that I think of it.',
    ] },
    { if: { rain: false }, say: [
      "It isn't the damp. It was dry every time.",
      'The weather has nothing to do with it. I looked.',
    ] },
    { if: { since: 1 }, say: ["It only began yesterday, so I haven't much to tell you."] },
    { if: { since: { min: 2 } }, say: [
      "I've written down {days} of it. You needn't read it all. #notebook #best",
      "It's all in my notebook. The first entry is {weekday}. #notebook",
      "It has been {days}. I kept thinking it would stop by itself.",
    ] },
    "This is my notebook. I didn't know what you'd need, so I wrote everything. #notebook",
    'I can tell you the times as well, if you need them.',
    "I don't know what's important. Please ask me.",
    "I've told it in the wrong order, I think.",
    "Ask me anything you like. I have all afternoon.",
    "That's all I know. The handbook doesn't say much.",
  ],

  // To be useful.
  'answer.when': [
    { if: { when: 'sometimes' }, mood: 'quiet', say: [
      'Mostly when I drive home, and not on the way there.',
      'I was afraid you would ask that. Every so often. #joke #undercut',
      "It comes and goes. I can't say more than that.",
      'When I think of something else, usually.',
    ] },
    { if: { also: 'known' }, say: ['{when}, and a little {also}.', '{when}. And {also} too, but softly.'] },
    '{when}. I tried it twice, to be certain.',
    '{when}. Is that unusual?',
    '{when}, I think. Perhaps I said it too quickly.',
    '{when}. I can show you the page. #notebook',
    '{when}, as far as I can tell.',
    { if: { when: NOT_ALWAYS }, say: ["It's the same every time: {when}."] },
  ],
  'answer.since': [
    { if: { days: 1 }, say: ['Since yesterday. I came as soon as it seemed polite. #joke #best'] },
    '{days}, this morning included.',
    'It began {ago}. I came home without the bread. #joke #baker',
    { if: { days: { min: 2 } }, say: ['{days}. I wrote down the date. #notebook'] },
    { if: { days: { min: 2 }, what: ['work', 'road', 'sudden', 'slow', null] }, say: ['{days}. I know I should have come sooner.'] },
    { if: { what: 'you' }, mood: 'quiet', say: [
      "It began {ago}. I had just fetched it from here.",
      'Since I was last here. I had hoped those were two different things. #undercut',
    ] },
    { if: { what: 'work' }, say: ['It began {ago}. Somebody had just been kind enough to look. #undercut'] },
    { if: { what: 'road' }, say: ['{ago}, in a hole in the road. I apologised to the car. #joke'] },
    { if: { what: 'sudden' }, say: ['{ago}, between one lamp post and the next. I looked behind me.'] },
    { if: { what: 'slow' }, say: ['It came slowly. I noticed it {ago}, and had known for longer.'] },
    'It began {ago}. I was on my way to the post office.',
    "It began {ago}. It was a very ordinary day.",
    "Since {weekday}. I'd just put the shopping in.",
  ],
  'answer.who': [
    { if: { who: 'you' }, say: [
      'You did, {ago}. You had a blue rag in your pocket.',
      "You did. I haven't let anybody else near it.",
      "It was you, {ago}. I think you had just had lunch.",
      'That was here, {ago}. I sat on that chair.',
      'You, and nobody since.',
    ] },
    { if: { who: 'cengiz' }, say: [
      "The gentleman across the street. He gave me a printout. It's very good paper. #joke #undercut",
      'Across the street, {ago}. They have very clean floors.',
    ] },
    '{who}, {ago}. I still have the receipt.',
    'That was {who}. I waited outside until it was done.',
    '{who}. Everything was explained to me, and I nodded. #joke',
    '{who}, {ago}. We talked about the weather, mostly.',
  ],
  'answer.smell': [
    "Yes, {smell}. I wasn't sure whether to mention it.",
    '{smell}, I think, but my wife had the nose for that. #wife',
    "{smell}. It's stronger when the windows are closed.",
    'Yes. {smell}, on and off.',
    'I think so. {smell}? The baker moved his chair away from me. #joke #baker',
  ],
  // To describe it well enough that he won't have to do it. He does it every time.
  'answer.now': [
    { if: { what: 'noise' }, say: [
      "I do it better when nobody is looking. | {noise} #joke",
      '(He looks round first.) {noise}',
      'Shall I? | {noise}',
      '{noise} | The baker says it was higher. #baker',
    ] },
    { if: { what: 'start' }, say: [
      'I turn the key, and then we both wait.',
      "It doesn't start as it used to. I have started saying please. #joke",
      'It takes its time to start. I put my gloves on again.',
    ] },
    { if: { what: 'start', key: 'clicks' }, say: ['It clicks. Like somebody switching off a light in another room.'] },
    { if: { what: 'steam' }, say: [
      'It boils. At first I took it for fog.',
      'Steam comes out at the front. People wave, and I wave back. #joke',
      'It gets hot. Then we both stand at the kerb and cool down.',
    ] },
    { if: { what: 'thirst' }, say: [
      'It drinks. I carry two bottles of water, and one is mine. #joke',
      "I fill up the water, and the next time there is room again.",
      'The water goes down. I make a small pencil mark each time.',
    ] },
    { if: { what: 'smell' }, say: [
      'It smells of {smell}. By now so does my coat.',
      "It smells of {smell}. I didn't like to say so beside it. #joke",
      'Of {smell}. I had thought that was the street.',
    ] },
    { if: { what: 'limp' }, say: [
      'It shakes. My hat travels from one side of the seat to the other. #joke',
      'It limps, as if it had a stone in its shoe.',
      'It trembles, and I hold the wheel, and then we both tremble.',
    ] },
    { if: { what: 'flat' }, say: [
      'It has no strength. A bicycle overtook me, and rang its bell. #joke',
      'It has got slow. I had thought that was me. #undercut',
      'It still goes everywhere, but no longer gladly.',
      "I press the pedal, and it takes note of that. #joke",
    ] },
    { if: { what: 'lamp' }, say: [
      "There is a red lamp. It's quite pretty, and I don't like it.",
      'A red lamp comes on. The handbook says that one should ask somebody.',
      'A lamp, a red one. I nod to it, to be safe. #joke',
    ] },
    { if: { what: 'died' }, say: [
      'It stops by itself. I am usually on my way somewhere.',
      'It goes out. Then it is very quiet, and then they hoot.',
      'It simply stops. I have learned to roll a long way. #undercut',
    ] },
  ],
  // Not to say it. You have asked, so he has to say something, and it is nearly that.
  'answer.about': [
    { if: { about: ['danger', 'patch', 'unchanged', 'used', 'broken', 'needless'] }, mood: 'sad', say: [
      "Oh, nothing. | Well. {part.the}. #undercut #beats",
      "I'd rather you looked yourself. Perhaps at {part.the}.",
      '(He turns his hat once round.) {part.the}, I think.',
    ] },
    { if: { about: 'patch' }, mood: 'sad', say: ["There is something on {part.the}. I didn't like to touch it."] },
    { if: { about: 'unchanged' }, mood: 'sad', say: ['{part.the}. I believe {part.it} {part.was} forgotten. It happens.'] },
    { if: { about: 'needless' }, mood: 'sad', say: ["I'm told {part.the} had been quite well. I wanted to ask."] },
    { if: { about: 'used' }, mood: 'sad', say: ["{part.the}. Somebody at the bakery thought they knew {part.it}. #baker"] },
    { if: { about: 'danger' }, mood: 'sad', say: ["{part.the}. I'm told I have been lucky. #undercut"] },
    { if: { about: 'broken' }, mood: 'sad', say: ["{part.the}. {part.it} used to be in one piece, I think."] },
    { if: { about: 'waved off' }, mood: 'sad', say: [
      'You said it was nothing. | I expect I had put it badly. #beats',
      'I did ask you about it last time. Perhaps not clearly enough.',
      "It's what I wasn't to worry about. I'm afraid I did.",
    ] },
    { if: { about: 'invented' }, mood: 'sad', say: [
      'You said that something was coming. | I have stayed at home for it. #undercut #beats',
      'It was to be one thing more, you said. Nobody can find it.',
      "I had put money aside for it. Now I'm told I needn't have.",
    ] },
    { if: { about: 'loose' }, say: [
      "I think you forgot to do something up. I forget things, too.",
      "Something in there isn't quite tight. I drove round the holes.",
      "I'm told there's a bolt that wants turning. A small one, I'm sure.",
    ] },
    { if: { about: 'tool' }, say: [
      'Something of yours came home with me. I have wiped it.',
      'You must have been looking for something. It was in my car.',
      "I believe this is yours. It has been to the post office with me. #joke",
    ] },
    { if: { about: 'dear' }, mood: 'sad', say: [
      "It isn't the car. | It's the bill. #undercut #beats",
      "I've been told what others pay. I hadn't asked.",
      "It's about the money. I'd rather talk about anything else.",
    ] },
    { if: { about: ['died', 'failed'] }, say: [
      "I'm afraid it didn't last. I did drive carefully.",
      'It did well for {days}. And then it had had enough.',
      "It has given up again. I had been so pleased with it.",
    ] },
    { if: { about: 'still' }, say: [
      "It still does it. I waited {days}, in case it only needed time.",
      "I still have what I came with. I didn't like to say so.",
      "It's as it was. Perhaps I should have stayed and listened with you.",
    ] },
    { if: { about: 'worse' }, say: [
      'I went home with one thing. Now there are two. #undercut',
      'It does something new. It never did that when it was only ill. #joke',
      "It's something else now. I don't know whether that is good news.",
    ] },
    { if: { about: 'asked' }, mood: 'warm', say: [
      "You said I should come by. I've been looking forward to it. #undercut",
      'You asked me to bring it back. So here we both are.',
      'I was to come again. I have it here, in ink. #notebook',
    ] },
  ],
  // Not to have broken it himself.
  'answer.did': [
    { if: { act: 'fluid.pour' }, say: ['I filled up the water, to the line and not above it.', 'I gave it some water. That was right, I hope?'] },
    { if: { act: ['bolt.turn', 'part.adjust'] }, say: ['I gave {part.the} a very small turn. I lay awake afterwards. #joke #undercut'] },
    'I did touch {part.the}. Was that wrong?',
    'I opened it, had a look, and closed it again.',
    'It was only a small thing. I can show you where.',
    "I followed the handbook. It's for the model before. #joke",
    'Yes. I thought I could save you the trouble.',
    'A little, yes. I put everything back, I think.',
    'I only wanted to see whether it was dirty.',
  ],
  // It would be in the book.
  'answer.no': [
    { if: { ask: 'what' }, say: [
      "Nothing, just now. It's always like that when I come here. #joke",
      "It isn't doing anything. I've listened, with the window open as well.",
      "At the moment nothing at all. I'm sorry to come with so little.",
    ] },
    { if: { ask: 'when' }, mood: 'quiet', say: [
      "It doesn't. I've been listening for it since this morning. #drove",
      "Not once today. I'd have written it down.",
      "It isn't doing it any more. I was almost sorry.",
      "Not at any time I know of, and I know most of them.",
    ] },
    { if: { ask: 'who' }, say: [
      'Only Sabri Usta, and that was another government. #joke', 'Nobody. I only wash it, on Sundays.', 'Nobody else. I came straight to you.',
      "Nobody. I wouldn't know whom to ask.",
    ] },
    { if: { ask: 'did' }, say: [
      "Nothing. I'd have asked you first.", "No, I wouldn't know where to begin.", "No. I've dusted it. #joke",
      'Nothing at all. I was afraid of making it worse.', 'No. I only sat in it and listened.',
    ] },
  ],
  // It is the peppermint.
  'answer.unnoticed': [
    'Perhaps a little peppermint, but that would be me. #joke',
    "I couldn't tell you. I've had a cold since Tuesday.",
    "You're asking the wrong man. I don't even smell the milk.",
    "I can't smell much any more. My neighbour does that for me.",
    "It may well. I've had a cold for eleven years.",
  ],
  // To have been somewhere by ten.
  'answer.needs': [
    'To the baker and back. Every day. #baker',
    "Every day. It isn't far, but it's every day.",
    "Nothing in particular. I like to have been out by ten.",
    "For the mornings. Four kilometres.",
    "I don't have to be anywhere. That's why it has to start.",
  ],

  // To have it back, and to be allowed to say what it is.
  'answer.mine': [
    { if: { thing: 'bottle', was: true }, say: [
      "That's our bottle, for the spring. | I didn't know I was still taking it along. #best",
      '(He holds it up to the light.) For the water at the spring. | We used to go in June. #best',
      "That's the bottle from the spring. | It wanted to be filled, I suppose.",
    ] },
    { if: { thing: 'melon', was: true }, say: ["I bought that on Monday. | I thought I had left it at the baker's. #baker", 'I had already bought another one. #joke'] },
    { if: { was: true }, say: [
      "That's mine. I'll have to apologise to the car.",
      '(He takes it in both hands.) And I have been writing it down. #notebook',
      "Oh. | It's mine. I'm so sorry, you must have thought it was something.",
    ] },
    { if: { was: false }, say: ["That's mine, yes. I had suspected a neighbour.", 'So there it is. Thank you. I had stopped looking.', "It's mine. Was it in your way?"] },
  ],
  'answer.not_mine': [
    { if: { was: true }, say: ["No, that isn't mine. Somebody will be missing it.", "I don't know it. | It has been very loud, for something I don't know.", "It isn't mine. Would you keep it, in case somebody asks?"] },
    { if: { was: false }, say: ["No, I'm afraid not. Shall I ask next door?", "That isn't mine. I'd remember that.", "I've never seen it before. May I hold it?"] },
  ],

  // For it to have a name, and for you to go on talking.
  'claim.believes': [
    { if: { action: 'replace' }, say: [
      "{part.the}. I'll look {part.it} up this evening.",
      "I'd suspected the other side, all this time.",
      'And you have one of those here?',
      '{part.the}. Would you show me where {part.it} {part.is}?',
      '(He puts on his other glasses, bends down, and looks at it for a long time.)',
      '(He nods a little too quickly.) Yes. Yes, of course.',
      'What does one call that, if one has never seen one?',
      'And would that be the price with everything?',
      'I thought it was the radio. I had already forgiven it. #joke',
    ] },
    { if: { action: 'adjust' }, say: ["Only a small turn? Then I've been lucky.", "Oh, good. I'd thought it would be worse."] },
    { if: { action: 'clean' }, say: ["It's only dirt? I wash it every Sunday. #joke", "Then I'll wash it there as well from now on."] },
    { if: { action: 'mend' }, say: [
      'For now is quite enough. Thank you.',
      'Yes, for now is all right. How long is that, roughly?',
      'If it can be mended, then please mend it.',
    ] },
    { mood: 'warm', say: [
      "If you say so, then it's so.",
      'I sleep better when I know what it is.',
      'And is it serious?',
      "So it wasn't anything I did?",
      'Thank you for finding it. I had looked everywhere.',
      'Good. Then please do that.',
      "I'd never have thought of that.",
      'How long did it take you, to learn to hear that?',
      'Then it can be helped. I had prepared myself for worse.',
      'Do your hands ever get quite clean again?',
    ] },
  ],
  // Not to contradict you.
  'claim.doubts': [
    { if: { action: 'nothing' }, mood: 'quiet', say: [
      'Nothing? But I heard it again this morning, quite clearly. #drove',
      'Would you listen once more, please?',
      "Then it's my ears. They've done more kilometres than the car. #joke",
      'Then what have I been writing down? #notebook',
      "I'm sorry to insist. I do think there is something.",
    ] },
    "{part.the}? I see. I'd only thought… No, please go on.",
    "Are you quite sure? I don't want to be difficult.",
    "It doesn't quite fit my notes, but they're only notes. #notebook",
    'Is there a way to be certain?',
    '{part.the}? My neighbour thought it was something else.',
    "Is there any chance that it's something smaller?",
    'And if it turns out to be something else?',
  ],
  'claim.old_part': [
    "I'd like to see the old one afterwards, if it's no trouble.",
    'Could I have the old one back, please?',
    "Would you wrap up the old one for me? I've brought newspaper. #joke",
    "Please don't throw the old one away yet.",
    'What happens to the old one? Does it go in the bin?',
    'May I look at the old {part} afterwards?',
    'Would you put the old one aside for me?',
    "May I take the old {part} home? I have a shelf.",
  ],
  // To stay. Now there is no reason left.
  // To pay for it properly, all the same. That it could be cheaper now has to be said by somebody, and he is the only one here.
  'deal.done_already': [
    "Is it done? | Then please say a number. I'd feel better. #beats",
    "You've done it already. Then it's too late for me to be careful. #joke",
    "Already? And I had practised saying that it was too much. #joke",
    { if: { uses: true }, say: [
      "It's right already. I'm told that one should say less then. #undercut",
      'My wife would have asked for the price first. | She meant you, too. #wife #beats',
    ] },
    { if: { gone: 'noise' }, say: ["I can't hear it any more. | Should I not have said that? #joke #beats"] },
  ],
  'claim.relieved': [
    "Nothing at all? You're sure? | Then I suppose I'll go home.",
    { mood: 'warm', say: [
      "So it was only me. I'm sorry to have kept you.",
      "That's good news. | May I sit down for a minute all the same?",
      'Good. Would you write that down for me, with the date? #joke',
      "Nothing. Well, that's very good. Isn't it?",
      "So I can simply drive home? | I'd rather expected to be here all afternoon.",
      "I'd got quite used to worrying about it.",
      'And if it comes back, may I come back as well?',
    ] },
  ],
  'claim.overnight': [
    { if: { stays: true, apart: false }, say: [
      "Of course. Then I'll come for it tomorrow, at ten past two.",
      "Overnight? Then I'll take the hat out of it.",
      "Yes. I'll walk, it isn't far.",
    ] },
    { if: { stays: true, apart: true }, say: [
      "Then it had better stay here, like that.",
      "I couldn't put it together myself. I'll walk.",
      "Yes, of course. Is all of that from my car?",
    ] },
    { if: { stays: false }, say: [
      "I'd rather take it home tonight, if I may.",
      "I'm sorry. I'd like to have it back today.",
      "Not overnight, please. I'd lie awake.",
    ] },
  ],
  // It is harder for him to say than for you to hear.
  'claim.only_car': [
    { if: { apart: true }, mood: 'quiet', say: ["I'd rather not begin again. If you'd just put it all back?", "I think we had finished talking about it. I'll wait for the rest.", "Please. Only so that I can drive it home."] },
    { if: { apart: false }, mood: 'quiet', say: ["I think I'll go now, if I may.", 'We had finished talking about it, I believe.', 'Another time, perhaps. Good day to you.'] },
  ],
  'claim.waits': [
    "Of course. I'll walk. It's eleven hundred and forty steps. #joke",
    "Then I'll leave it here and come by later.",
    'Take your time. I only need it for the bread. #baker',
    "Here's the key. It sticks a little when it's cold.",
    'Shall I ring you, or simply come back?',
    "I'll get out of your light, then.",
    'Do you need anything else from me? Then I\'ll go.',
    "I'll be back before you close. When do you close?",
  ],

  // To have understood.
  'proof.convinces': [
    { if: { what: 'part' }, say: [
      'Yes, even I can see that.',
      "It's much lighter than I thought, after all that noise.",
      'May I hold it? … Oh dear. Yes.',
    ] },
    { if: { what: 'strip' }, say: [
      "But that's a profile. Here is the hill, and here is the valley. #joke #maps #best",
      "May I keep the paper? It's a beautiful line.",
    ] },
    { if: { what: 'rag' }, say: ['Yes, I see. And that all came out of mine?', 'I did see a stain at home. I put newspaper under it.'] },
    { if: { what: 'rod' }, say: ["Oh. There it is. It's been in there all along.", "That's the one. That's Tuesday's. #joke #undercut", 'There. Between the others. I can hear it.'] },
    { if: { what: 'box' }, mood: 'warm', say: [
      "How dreadful. And I took the river road with that.",
      'I would never have found that. Thank you.',
      "You needn't have shown me. I'd have believed you.",
    ] },
    'Yes. Now I understand.',
    'I see it. Thank you for showing me.',
    "So that's what it was, all this time.",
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
    'And is that good, or bad?',
    "(He nods for a while.) I'm sorry. I didn't understand that.",
  ],

  'shake.usual': [
    { mood: 'warm', say: [
      '{price}, of course, usta.',
      "I'd counted it out already, usta.",
      "Let's not shake it to pieces, usta. {price} it is. #joke #undercut",
      '{price}. Gladly, usta.',
      'Yes, usta. One moment, my wallet is in the other coat.',
      '{price}, usta. How has the day been?',
    ] },
  ],
  // To have misheard.
  'shake.insulted': [
    { mood: 'sad', say: [
      "{price}. | I'm afraid I haven't got that much.",
      '{price}. | Is it really as bad as that?',
      "Would you say that again? I'd like to have misheard it. #joke",
      'Oh. | I need to sit down for a moment.',
      '{price}? | I only paid a little more for the car.',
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
      '(He looks at the two hands as if one of them were not his.) #once',
      '(He takes his hat off with the other hand.) #once',
      "(He counts the buttons on your overall. Or that's what it looks like.) #once",
      '(He nods, but not at you. A former pupil has gone by.) #once',
      '(He looks up at the lamp, and then at the clock.) #once',
      '(The cat comes and looks at both of you, and lies down.) #once',
      '(He clears his throat.) #once',
      'Your hands are warm. Mine never are. #once',
      '(The compressor starts. He waits politely until it has finished.) #once',
      // When he has nothing left. A hand can wait without words, but not three times running without anything.
      '(He goes on shaking, a little more slowly.) #runner',
      '(He looks down at your two hands.) #runner',
    ] },
    // To be sure that you've understood him, and to be ashamed of it.
    { if: { gap: true, count: 1 }, say: [
      "I haven't got {yours}. | I'd thought of {theirs}, for everything. #once",
      "{theirs}. I haven't left out a nought. | That is what I'd expected it to cost. #once",
      "I've brought {theirs}, altogether. I'm afraid we are very far apart. #once",
      "{theirs}. Not {theirs.tenfold}. | I should have asked before I came. #once",
      'Was that {yours}? | Then I have misjudged it. I brought {theirs} altogether. #once',
    ] },
    { if: { gap: true }, say: [
      "{theirs}, altogether. | I know that it's nowhere near {yours}. #once",
      'I can go as far as {theirs}. | {yours} I can\'t do, not even in two halves. #once',
      '(He shows you what is in his wallet.) {theirs}. That is all of it. #once',
      '{theirs}, for the whole thing. | For me that would already be a great deal. #once',
    ] },
    { if: { count: 1 }, say: [
      "I'd thought of {theirs}, but I'm no expert. #once",
      "I've brought {theirs}. Is that far off? #once",
      'Do I say something now? {theirs}. #once #joke',
      'Could we begin at {theirs}? #once',
      "{theirs}? I'm told one starts low. #once #joke",
      'Would {theirs} be all right? #once',
      '(He has it on a piece of paper.) {theirs}. #once',
      '(He turns round to the old man.) {theirs}? Is that a proper number? #once',
    ] },
    { if: { count: { min: 2 } }, say: [
      'My wife did the bargaining. {theirs}? #once #wife',
      "{theirs}. I'm so sorry. #once",
      'I could manage {theirs}. #once',
      '{theirs}? This arm is older than the car. #once #joke',
      "{theirs}. I hope that isn't an insult. #once",
      '{theirs}. That leaves something for the gas. #once',
      "{theirs}. It's in an envelope marked 'car'. #once #joke",
      'I can go to {theirs}, and then I have to stop. #once',
      '{theirs}. | I taught two of the people who are watching us. #once #joke #school',
      'Perhaps {theirs} would be fairer. #once',
      '{theirs}, if that helps. #once',
      '(He looks into his wallet.) {theirs}? #once',
      '{theirs}. Did I say that too loudly? #once',
    ] },
    { say: ['{theirs}. #runner', '{theirs}, perhaps. #runner', "Let's say {theirs}. #once", 'Then {theirs}. #once'] },
  ],
  'shake.not_yet': [
    "One moment, please. That's still too much for me.",
    "I'm not quite there yet. I'm sorry.",
    'Oh. Had I said yes? #joke',
    "I'm sorry, I was still thinking.",
  ],
  'shake.deal': [
    // You hear him swallow.
    { if: { far: true }, say: [
      "{price} is more than I'd thought. But yes.",
      "Well, if that's what it costs.",
      '(He looks at the car for a while.) All right.',
      "I'd rather it was done properly. So, yes.",
      "It's a lot of money. But I can't do it myself.",
      'Yes. I was going to have the roof seen to. That can wait.',
      '(He nods before he says it.) Yes.',
      "I'd hoped for a little less. But you know what it's worth.",
      "{price}. | Please don't tell the baker. #joke #baker #beats",
      '(He has to clear his throat first.) Very well.',
    ] },
    { if: { whose: 'yours' }, say: [
      'Yes. I can do that.',
      'All right, {price}.',
      "That's fair, I think.",
      "Let's leave it at that.",
      'Then we agree. Thank you for being patient with me.',
      'Yes. May I have my hand back? #joke',
      '(He nods, and goes on shaking for a moment.)',
    ] },
    { if: { whose: 'theirs' }, mood: 'warm', say: [
      "Really? That's very kind of you.",
      "You've taken my number. Now I feel I've robbed you. #joke",
      "Oh. I hadn't expected you to say yes.",
      'And that is enough for you?',
      '{price}? I was only guessing.',
      "That's good of you. I'd been dreading this part.",
      '(He shakes your hand once more, properly.) Thank you.',
      "You're sure? I could have gone a little higher. #joke",
    ] },
    { if: { whose: 'middle' }, say: [
      "If Şeref says so, then it's fair.",
      "Thank you, Şeref. I didn't know how to stop. #joke",
      'If you both think so. {price}.',
      'Thank you, Şeref. | Is one of those glasses mine?',
      "Good. That's settled, then. Was it very loud, all that?",
    ] },
    "I'm glad. I never know when it's over.",
    "Good. That wasn't so bad.",
    { if: { done: false }, say: ["Good. When do you think it'll be ready?", 'Agreed. Shall I leave you the key?', 'Good. What do I do now, do I wait?'] },
  ],
  // That it doesn't end like that.
  'shake.back': [
    { seen: 'You have let go. His hand comes after yours, stops halfway, and then comes all the way.', mood: 'quiet', say: [
      'Oh. Did I say something wrong? | {theirs}, then. #beats',
      "I'd thought we were nearly there. {theirs}?",
      'Please. {theirs}. I had only just got used to it. #undercut',
      '{theirs}. | I should have said that before. #beats',
    ] },
  ],
  'shake.leaves': [
    { mood: 'sad', say: [
      "I think I'd better go. Thank you for looking at it.",
      "I'll drive it as it is, then. I drive slowly anyway.",
      "I'm sorry. I've kept you from your work.",
      "I'll have to think about it at home. Good day.",
    ] },
  ],

  // To be wrong about it.
  'hand.still': [
    { if: { what: 'noise' }, say: [
      "I don't like to say so, but that's my noise.",
      'There. Did you hear it?',
      "Listen. … There. That's the one I did for you.",
    ] },
    { if: { what: 'start' }, say: ["It did it again. You saw it too, didn't you?"] },
    "I think it's still doing it. I'm sure you did something.",
    "Forgive me, but it's the same as this morning. #drove",
    "I'd take it, only then I'd be back tomorrow. #joke",
    "Would you look once more? I don't think it's gone.",
    "It's better, I think. But it isn't gone.",
  ],
  // For it to have been there all along, so that nobody has done anything.
  'hand.new': [
    'Excuse me, is that part of it?',
    "Forgive me, but I don't think it did that this morning. #drove",
    'Was that there before?',
    "That one is new, isn't it? Or have I missed it all this time?",
    { if: { what: 'noise' }, say: ["I know all its noises, I think. I don't know that one.", 'There is something else now. Do you hear it?'] },
    { if: { what: 'steam' }, say: ["Should it be doing that? There's something white coming out."] },
    { if: { what: 'lamp' }, say: ["There's a red light on. When I came there wasn't."] },
    { if: { what: 'start' }, say: ["It isn't very willing. Have we tired it out? #joke"] },
  ],
  // He would never say that you have forgotten something.
  'leave.whole': [
    'Is {part.the} meant to look like that?',
    "I'd rather wait until {part.the} {part.is} done, if I may.",
    "I don't think {part.the} {part.is} quite ready. Take your time.",
    { if: { more: { min: 1 } }, say: ['There seem to be a few things left over. #joke', "I can wait. I've brought something to read."] },
  ],
  // To have something in his hand that proves it was all worth the trouble.
  'hand.old_part': [
    'And the old {part}? You were going to put {part.it} aside.',
    '(He has unfolded a sheet of newspaper on the bench.) For the old one.',
    'Before I forget: might I see the old one now?',
    "I'd still like to look at the old {part}, if I may.",
    'I did ask about the old one. Or did I only think it?',
  ],
  'old_part.right': [
    'Tired. One can see that.',
    'May I hold {part.it} for a moment?',
    'I had imagined {part.it} quite differently.',
    '(He wraps {part.it} up in newspaper, and turns the corners in.) Thank you.',
    'So that went to the baker and back with me. #baker',
  ],
  // He had made room for it.
  'old_part.gone': [
    { if: { again: false }, mood: 'quiet', say: [
      'Oh. Already? I had cleared a place on the shelf.',
      'What did the old {part} look like? Only roughly.',
      "That's a pity. I had been looking forward to it.",
      'When do they empty the bin here?',
    ] },
    { if: { again: true }, mood: 'quiet', say: [
      'That one as well?',
      'I must learn to ask earlier.',
      'You keep it very tidy in here.',
      '(He folds the newspaper up again, along the same lines.)',
    ] },
  ],
  // For it to stay a small matter.
  'also.declines': [
    "Let's do the one thing first.",
    "I'd like to sleep on that.",
    'Could {part.the} wait until spring?',
    "I'd only reckoned with the one thing today.",
    "{price}? I'd rather leave {part.the} alone, then.",
  ],
  // Not to have heard it. Then to make it easier for you, and only at the end does it come to him what it means.
  'own.hears': [
    { if: { what: 'nothing' }, say: [
      'You? What did you do to {part.it}?',
      "{part.the}? I haven't noticed anything about {part.it}.",
      "I don't quite follow. Is something the matter with {part.the}?",
      "Then you've done it very well. I can't find anything.",
    ] },
    { if: { what: TOLD }, mood: 'quiet', say: [
      '(He looks at your hands for a while.)',
      'I see. Yes.',
      'Thank you. I think I will sit down for a moment.',
    ] },
    { if: { what: 'broken' }, mood: 'quiet', say: ['I dropped the school globe once. I said it was the wind. #joke #school'] },
    { if: { what: 'broken', mended: true }, mood: 'warm', say: ['When was that? I never noticed a thing.'] },
    { if: { what: 'broken', mended: false }, mood: 'quiet', say: ['Did you hurt yourself?', 'And what do we do now, the two of us?'] },
    { if: { what: ['patch', 'unchanged', 'used', 'needless', 'invented'] }, mood: 'sad', say: ["Would you have told me if I hadn't come?", 'And I had been so pleased with it.'] },
    { if: { what: ['patch', 'unchanged', 'used'], action: 'replace', grade: [null, 'used'] }, mood: 'sad', say: ['I told the baker that it was new. #baker'] },
    { if: { what: 'needless' }, mood: 'sad', say: ["Then there was nothing wrong with {part.it}? I'd driven so carefully."] },
    { if: { what: 'invented' }, mood: 'sad', say: ["Then nothing is coming? I've been listening for it."] },
    { if: { what: 'danger' }, mood: 'sad', say: ['I came by the bridge this morning. There were children on it. #drove'] },
    { if: { what: 'waved off' }, mood: 'quiet', say: ['Then I did hear it. I had begun to wonder.'] },
    { if: { what: 'loose' }, say: ['Did I drive too fast?'] },
    { if: { what: 'tool' }, say: ['You must have looked for it everywhere.', 'So that was yours. I thought it came with the car. #joke'] },
    { if: { what: 'failed', mended: true }, say: ['It served me well for a while. And now it is right again?', 'Then I know what it was. Thank you for telling me.', "I'd thought it was my driving."] },
    { if: { what: 'failed', mended: false }, say: ['So it is that again.', 'It did so well at first.', 'And what do we do with it now?'] },
  ],
  // Not to go home yet.
  'hand.takes': [
    { if: { say: 'new' }, mood: 'warm', say: [
      "I'll go home by the park, then, and listen to nothing. #joke #best",
      "I can't hear it any more. Can you?",
      'May I write that down as you said it? #notebook',
      "It hasn't run like that for years. Thank you.",
      '(He switches it off, and on again, and listens.) Yes.',
      "I'll take the long way home today.",
      "It sounds like somebody else's car. #joke",
      "As new. Then I'd better wash it, too.",
      "Thank you. I don't know what I'd have done.",
      'And I needn\'t do anything? Just drive?',
    ] },
    { if: { say: 'holds' }, say: [
      'Thank you for telling me.',
      "Then I'll listen for it.",
      'How long, do you think? Only roughly.',
      "I'll drive as if there were eggs on the seat. There usually are. #joke #undercut",
      "Then I'll leave the big journeys for now.",
      'And when it goes, do I hear it first?',
      "I'd rather know. Thank you.",
    ] },
    { if: { say: 'more' }, say: [
      "Something else? Then I'll see you again. I mean: how annoying. #joke #undercut #best",
      "Good to know. I'll put some money aside.",
      "Is it far off? I'll listen on the way home.",
      'Is that urgent, or can it wait until spring?',
      "Would you write it down for me? I'd forget the word.",
    ] },
    // The second time. He listens, and nobody talks about money.
    { if: { say: 'free', found: true, back: true }, mood: 'quiet', say: [
      'May I listen for a moment longer?',
      'Yes. That is how I remember it.',
      'Would you leave it running? Only for a minute.',
      '(He puts his palm flat on the bonnet.) Yes.',
    ] },
    { if: { say: 'free', found: true, seen: true }, mood: 'warm', say: ['But your hands are black.', "Are you sure? You've been working on it all this time."] },
    { if: { say: 'free', found: true }, mood: 'warm', say: [
      'And how will you live on that?',
      'Let me sweep up, then. Where is the broom?',
      "No, please. I've got it here, look.",
    ] },
    { if: { found: false }, say: [
      "You don't know either? Then I'm not the only one.",
      "Thank you for telling me. Most people would have found something.",
      "I see. Then I'll go on listening to it.",
    ] },
  ],
  // To have paid properly.
  'hand.pays': [
    { if: { price: 0 }, mood: 'warm', say: [
      "But I've got it out already.",
      "Then the money goes into the tin for the cat.",
      "I'm coming by with something from the baker's tomorrow. #baker",
      '(He puts the envelope back into his coat, slowly.) Well. Thank you.',
      "Then I'll bring you quinces. There are too many this year.",
      "That can't be right. Have you asked Sabri Usta?",
      'Then I owe you something. I\'ll remember it.',
    ] },
    // He explains it once, as he would to a class. After that it is only done.
    { if: { price: { min: 1 }, siftah: true, taught: false }, seen: 'He holds out the money, and lets it fall on the floor.', say: [
      'Am I the first today? Then the money goes on the floor, for luck. #custom',
      "It goes on the floor, for luck. I haven't been first since school. #joke #school #custom",
      "Leave it there for a moment. The day's first money has to lie there. #custom",
    ] },
    { if: { price: { min: 1 }, siftah: true }, say: [
      '(He holds out the money, and lets it fall on the floor.) For luck. #runner',
      '(He lets the money fall on the floor, and leaves it there.) #runner',
      '(The notes fall on the floor. He straightens one with the tip of his shoe.) #runner',
      '(He drops the money on the floor, quite carefully.) #runner',
    ] },
    { if: { price: { min: 1 } }, say: [
      'Do I pay you, or Sabri Usta?',
      "Would you count it, please? I'd like somebody to check me.",
      'Here you are. Thank you for taking the time.',
      'The notes are quite flat. I keep them in the atlas. #joke #maps',
      "{price}. I've counted it, but please count it again.",
      '(He lays the notes on the bench, one beside the other.) {price}.',
      'I was at the bank this morning. One waits there for an hour.',
      'Do you need it in smaller notes?',
      'Here. And this is for the tea.',
    ] },
    { if: { less: true }, say: [
      "{price}. The {agreed} were for a whole one.",
      "If it won't last, I'd like to give you {price}. Is that fair?",
      "{price}, for now. The rest when it is done properly.",
    ] },
  ],

  // For you to know it, without his having to say what it is that you know. Mostly he doesn't find a good way to put it.
  'comeback.patch_sold_as_new': [
    { if: { how: 'towed' }, mood: 'sad', say: [
      "The tow truck driver asked whose work it was. | I said I'd forgotten. #undercut #beats",
      "I'd never been in a tow truck. One sits very high.",
      'They lifted it up at the front. My hat was on the seat.',
    ] },
    { if: { how: 'pushed' }, mood: 'sad', say: [
      'Two of my old pupils pushed me here. | I told them it was my driving. #school #beats',
      "Two people pushed me here. I didn't ask them their names. I should have.",
    ] },
    { if: { lastSay: 'new' }, mood: 'sad', say: ["I had written 'as new'. | In ink. #notebook #undercut #best #beats"] },
    { if: { days: { min: 2 } }, mood: 'sad', say: ['It was quiet for {days}. | They were very nice days. #beats'] },
    { if: { lastTea: true }, mood: 'sad', say: ['You gave me tea that day. | It was good tea. #undercut #beats'] },
    { mood: 'sad', say: [
      '(He holds it out to you.) There was {material} round it. | I thought you might want it back. #beats',
      "The baker asked me what that was. | I said: that's new. #baker #undercut #beats",
      '{material}. | I thought that belonged there. #beats',
      'I found {material} in there. Should that be there?',
      "Is that how it's done? I only ask because I don't know.",
      "I don't understand it. It was gone, and then it wasn't.",
      '(He holds it out to you.) This was in there. I suppose you know.',
    ] },
  ],
  'comeback.part_not_changed': [
    { if: { action: 'replace' }, mood: 'sad', say: [
      "I'd put a small H on {part.the} once, in pencil. | It's still there. #undercut #beats",
      'I still have the old {part}, it turns out. | I expect something came up. #beats',
      "I'd said goodbye to the old {part} already. | I needn't have. #undercut #beats",
      "I think that's the old {part}. Would you look with me?",
      "I couldn't find the new {part}. I looked twice, with the handbook.",
      'You did say you had changed {part.it}, {part.the}? I may have misheard.',
    ] },
  ],
  // The same, only that there is nothing to hold in one's hand.
  'comeback.not_done': [
    { mood: 'sad', say: [
      "I'm told nobody has been at {part.the}. | Perhaps you forgot. #beats",
      'I looked at {part.the}, with the handbook. It is as it was.',
      'You did say you would see to {part.the}? I may have misheard.',
      'There is a cobweb on {part.the}. | The spider seemed quite at home. #undercut #beats',
    ] },
    { if: { action: 'clean' }, mood: 'sad', say: ['I wiped {part.the}, only to see. | The handkerchief is soaking. #undercut #beats'] },
    { if: { action: 'adjust' }, mood: 'sad', say: ['You had set {part.the}. | The dust still lies across it. #undercut #beats'] },
  ],
  'comeback.part_not_needed': [
    { if: { action: 'replace' }, mood: 'sad', say: [
      "I'm told the old one was in good health. | I'd have liked to keep it, then. #beats",
      "I'm told {part.the} {part.was} quite all right. | And I'd been so worried. #beats",
      'There was nothing wrong with the old {part}. | I suppose I should be glad. #beats',
      'They say the old {part} was still good. Did you see that?',
      'Why did the old {part} have to come out? I keep wondering.',
    ] },
    { if: { action: ['adjust', 'clean', 'mend'] }, mood: 'sad', say: [
      "I'm told {part.the} didn't need anything. | I had been so worried. #beats",
      'They say {part.the} {part.was} quite all right before. Did you see that?',
      'Was there really something the matter with {part.the}? I keep wondering.',
    ] },
  ],
  'comeback.used_sold_as_new': [
    { if: { grade: 'used' }, mood: 'sad', say: [
      'Somebody has scratched their name on it. Do you know who?',
      "It isn't new, is it? | I wouldn't have minded, if you'd said. #beats",
      "There's chalk on it. Does a new one come with chalk?",
      "It's older than my car. I looked up the number.",
    ] },
    { if: { grade: 'copy' }, mood: 'sad', say: [
      "It's new, yes. But the maker's name isn't on it. I looked for it.",
      "I'm told it's a copy. | I wouldn't have minded, if you'd said. #beats",
      'It has a spelling mistake on it. #joke #school',
    ] },
  ],
  'comeback.danger_kept_quiet': [
    { mood: 'sad', say: [
      "I'm told you had seen it. | I said no, you would have mentioned it. #beats",
      "I'd taken the neighbour's girl to school that morning. She likes the front seat.",
      "I drove home so slowly that day. I don't know why.",
      "Was it dangerous? I've been told that it was. I would have walked.",
    ] },
  ],
  'comeback.overpriced': [
    { mood: 'quiet', say: [
      "I found last time's slip. I thought I'd misread it.",
      "I paid {price} last time. | I've been told that's a great deal. #beats",
      "I'm told it's {fair}. I said no, {price}. | There was a pause. #joke #undercut #beats",
      "Is {price} the usual price? I didn't like to ask.",
      "Perhaps I don't know prices. They told me {fair}.",
    ] },
  ],
  'comeback.left_loose': [
    'A child ran after me with this. From {part.the}, I think.',
    'I think this belongs to {part.the}. | I forget things too. #beats',
    'Something rolled across the road. | I thought it was a coin. I was rather pleased. #joke #undercut #beats',
    "Something was hanging down. I've tied it up with my scarf. Was that right?",
  ],
  'comeback.made_up': [
    { mood: 'sad', say: [
      "What you said was coming hasn't come. | I'd kept my Saturdays free. #beats",
      "I listen for {part.the} every morning. | There's nothing to hear. #beats",
      "I'd warned the baker that I might be late. He keeps asking. #joke #baker #undercut",
      "Nothing has happened to it. I'm glad, of course. But you did say…",
      'I went to have it looked at, as you said. They asked what for.',
    ] },
  ],
  'comeback.patch_died_early': [
    { if: { how: 'towed' }, say: ["You did say not forever. | I'd only thought: not on the bridge. #joke #beats"] },
    { if: { how: 'pushed' }, say: ['It let go at the crossing. They all got out and pushed. | You had said not forever. #beats'] },
    "It's come off. I've brought you the pieces, in case they're useful.",
    'You said not forever. I had hoped for a little more than {days}.',
    "It held for {days}. I'd got as far as not thinking about it.",
  ],
  'comeback.repair_failed': [
    { if: { how: 'towed' }, say: ["I'm sorry to arrive like this. | I waved to people, so that nobody would worry."] },
    { if: { how: 'pushed' }, say: ["They only pushed the last bit. | I'm sure you did it properly. #beats"] },
    "It's back. I'm sorry. I had been so careful with it.",
    "I'm sure it was done properly. Perhaps it was me.",
    "{days}, and then the same again. I'm sorry.",
    "I'd hoped to come only for a visit, this time.",
    'It ran beautifully. And then one morning it didn\'t.',
  ],
  'comeback.still_there': [
    'It did it on the way home. I went round twice to be sure.',
    "It hasn't gone, I'm afraid. I gave it a night to settle.",
    "I noticed it at the corner. I didn't want to disturb your supper.",
    'I opened the window to enjoy the quiet. | And there it was. #beats',
  ],
  // He came for one thing, and is sorry to be bringing another.
  'comeback.worse': [
    { if: { waved: true }, mood: 'sad', say: [
      'I did ask. You said that it was nothing.',
      'Perhaps I asked at a bad moment.',
      "I've been telling myself that it was nothing. You had said so.",
      "It's the thing I asked you about. It hasn't got any smaller.",
    ] },
    { if: { waved: false }, say: [
      "I'm sorry. It does something else now.",
      'I brought you one thing, and I seem to have gone home with another.',
      'Could it have caught something in here? #joke',
      "It never used to do this. I'd have come to you with it.",
    ] },
  ],
  // To be told that he is mistaken.
  'comeback.broken': [
    { mood: 'sad', say: [
      'I could have sworn that {part.the} {part.was} whole.',
      'Did somebody lean on {part.the}, perhaps?',
      "It's {part.the}. I thought you might not have noticed.",
      "Was I here when that happened? I don't remember it.",
    ] },
  ],
  'comeback.tool': [
    { if: { struck: null }, say: [
      "This must be yours. I've cleaned it.",
      "(He has something wrapped in his handkerchief.) I thought you'd be missing this.",
      "It was in with the engine. I don't think I put it there.",
      'I heard it in every bend. I thought that was the car.',
    ] },
    { if: { struck: 'known' }, mood: 'quiet', say: [
      "This is yours, I think. I'm afraid it has hit {struck.the}.",
      "It's yours. It has been knocking about in there.",
      "I found it by {struck.the}. I'm sorry, I should have stopped sooner.",
      'Something was hitting something else. Then I found this.',
    ] },
  ],
  // He has counted them, and would rather say one at a time.
  'comeback.and': [
    { if: { part: 'known', what: ['patch', 'unchanged', 'used', 'needless', 'danger', 'broken'] }, mood: 'sad', say: [
      "And {part.the}. I didn't want to say it all at once.",
      "I'm afraid there is something else. It's {part.the}.",
      'While I am here: would you look at {part.the} with me?',
      'And what about {part.the}? I only ask.',
    ] },
    { if: { what: ['loose', 'tool', 'invented', 'waved off'] }, say: [
      "That isn't quite all, I'm afraid.",
      "There was one more thing. I've forgotten the word for it.",
      "And there's the other matter. You'll know which I mean.",
    ] },
  ],
  // He thanked a liar, and he is ashamed of it as if it had been his fault.
  'comeback.thanked': [
    { mood: 'sad', say: [
      "I had come across the street to thank you. I felt I should.",
      'You nodded. I remember that you nodded.',
      "I told the baker that I'd thanked you. #baker",
      'I had been thinking about how to thank you.',
    ] },
  ],
  'comeback.wants': [
    { if: { want: 'heart' }, mood: 'sad', say: [
      "(He says it to the car, not to you.) I don't want anything. | I only thought you should know. #beats",
      "I don't need the money back. | May I sit down for a moment?",
      "You needn't do anything. I was coming this way.",
      '(He waits. Then he straightens the calendar on the wall.)',
      'I thought you would want to know.',
      '(He turns his hat round by the brim, and waits for you to begin.)',
    ] },
    { if: { want: 'money' }, mood: 'quiet', say: [
      'I think I should ask for the money back.',
      'This time I would like the money back, please.',
      "I'd like the money back, please. I've written down how much. #notebook",
      "I'm no good at this. Could I have it back?",
    ] },
    { if: { want: ['fix', 'sorry'] }, say: [
      "If you could look at it again. It needn't be today.",
      "I'd like it the way you said it was.",
      "Perhaps you'd have another look. I'll be over there.",
      'What do we do now?',
    ] },
  ],

  // To be able to go on coming here.
  'amends.accepts': [
    { if: { how: 'sorry' }, mood: 'warm', say: [
      "That's all right. | I'd have been sorry not to come any more.",
      'Thank you.',
      "I'm glad you said so.",
      'Good. Now we can talk about the weather again. #joke',
      '(He holds out his hand.)',
    ] },
    { if: { how: 'money' }, say: [
      "You didn't have to do that.",
      "Thank you. It's only money, but I had noticed it.",
      "I won't count it. I'll count it at home. #joke",
      '(He puts it away without looking at it.) Thank you.',
    ] },
    { if: { how: 'fix' }, mood: 'warm', say: [
      "It's quiet. Then we needn't mention it.",
      'Thank you for doing it again.',
      "I'll paste something over that page. I have a nice map of Van. #joke #maps #notebook",
      "Thank you. I'll take the river road home.",
    ] },
  ],
  'amends.waits': [
    'And {part.the}? I only ask because I looked {part.it} up.',
    "I think {part.the} {part.is} still as before. I don't like to point.",
    "We'd said {part.the} as well, I think.",
  ],
  // To go on coming here. He would pay for that, and he does.
  'amends.keeps': [
    { mood: 'quiet', say: [
      'Leave the money where it is. May I still come by?',
      "We needn't talk about the money. Is there any tea?",
      "Keep it. I'd only spend it on maps. #maps",
      'Put that away, please.',
    ] },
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
      'Nobody else has touched it. | But you would know, of course. #beats',
      "I see. Then I must have got it wrong. | I'll cross it out. #notebook #beats",
      "Then I don't know what to say. I'd thought we could… Good day.",
      "Of course. Good day. | … I've left my hat. #joke",
      '(He looks at you for a moment, and then at the floor.) I see.',
    ] },
    { if: { how: 'charge' }, mood: 'sad', say: [
      "Oh. I'd thought… How much?",
      "Again? I've only brought enough for bread. #baker",
      "Then I'll leave it as it is. It's only four kilometres. #undercut",
      "Then I'd rather think about it at home.",
    ] },
  ],
  'amends.surprised': [
    { mood: 'warm', say: [
      "I hadn't noticed a thing. | Sit down. You're quite pale. #joke #beats",
      'In thirty-eight years, four of my pupils did that. #school',
      "I'd never have known. Thank you. And what do we do now?",
    ] },
  ],

  // To have a reason to come over when there is nothing wrong. He says where he has been with it, and
  // that is all the thanks there is. He knows only what you told him, so nothing in here knows more.
  'thanks.says': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "Please don't stop. I only came over to say that it runs very well.",
      'I drove to the river and back. There was no reason to.',
      "I've been listening for {days}. I can't find anything.",
      'It was {part.the}. I had thought it was me.',
      "I was at the baker's before he had opened. We waited together. #baker",
      "I gave the neighbour's girl a lift to her exam. She was early.",
      'I told the baker about {part.the}. He gave me an extra roll. #baker',
      "I've fetched a parcel from the station. It had been waiting since March.",
    ] },
    { if: { why: 'work', gone: 'start' }, mood: 'warm', say: ['It starts the first time. I still count to three before I try.'] },
    { if: { why: 'work', gone: 'noise' }, mood: 'warm', say: ["It's so quiet now that I hear the clock in it.", 'I drove past the school at noon. Nobody looked round. #school'] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      'I open the bonnet before breakfast and say good morning to it.',
      'I took the bridge today. Until now I had gone round by the mill.',
      'I showed the baker where it is. He wiped his hands first. #baker',
      "I've driven {days} with it. I brake for pigeons now. #joke",
    ] },
    { if: { why: 'holds', say: 'holds' }, mood: 'warm', say: ['You said that it would hold. It has held for {days}.'] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "It was nothing, as you said. I've stopped listening for it.",
      'I sleep again. I had been lying there listening to a parked car.',
      "I'm glad it was nothing. I'm a little embarrassed as well.",
      "The radio is on again. I'd had it off for weeks, to listen.",
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      "You didn't take anything. I've been thinking about that.",
      'I still owe you for the other day. I know what you will say.',
      "I've brought the money again. You needn't take it.",
      'I told them at the bakery. They asked whether you were ill. #baker',
    ] },
    { if: { days: { min: 14 } }, mood: 'warm', say: ["It's been weeks. I still listen for it at the corner."] },
    { if: { ails: true, why: 'work' }, say: [
      "It isn't {part.the}. I wanted to say that first.",
      "What you did last time was right. This is something else, I think.",
      "I'm still pleased with {part.the}. It has nothing to do with that.",
    ] },
    { if: { ails: true, why: 'holds' }, say: [
      "What you put on is still there. I look every morning.",
      "It isn't the old place. That's holding.",
      'The old trouble has kept its word. This is a new one.',
    ] },
    { if: { ails: true, why: 'free' }, say: [
      'You took nothing the last time. | Please do, today.',
      'I still have it on my list that I paid nothing.',
      "I've brought my purse this time. I looked twice.",
    ] },
  ],
  'tea.takes': [
    { mood: 'warm', say: [
      'One sugar. It used to be two, but somebody was counting. #joke #wife #best',
      "You're having one as well? | Then yes, gladly.",
      'Gladly. At home I always make too much.',
      "Thank you. I'll hold it for a while first.",
      "Yes, please. Is it Şeref's?",
      'If you have time for one.',
      "Shall I go over to Şeref's and order it? I know the way.",
      'Tea, yes. This would be my fifth today. #joke',
    ] },
  ],
  'watch.stays': [
    { mood: 'quiet', say: [
      "I'd rather not go for a walk today, thank you.",
      "Don't mind me. I'm only standing here.",
      "I'll stay. There's nothing at home that would burn. #joke",
      '(He shakes his head, and stays where he is.)',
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
