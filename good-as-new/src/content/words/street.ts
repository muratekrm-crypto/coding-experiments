/** The two from the street who have a word to say in the slice. Sabri's own scenes are in `scenes.ts`. */
import { TOLD } from './types.ts';
import type { Stock } from './types.ts';

/** He has seen it all before, and he has nine more glasses to bring round. */
export const seref: Stock = {
  'shake.middle': [
    { seen: 'Şeref has come in with the tea. He puts his own hand on top of both of yours.', say: [
      'Say {price}, the pair of you, and drink your tea.',
      "{price}. I've got nine more glasses to bring round.",
      "{price}. | You'd have got there in an hour, the two of you. #joke",
      "That's enough shaking. {price}, and your tea's getting cold.",
      '{price}. Who takes sugar?',
      '{price}. | I have to be at the bank in five minutes.',
    ] },
  ],
  // He puts the glass down. He could go now, and he doesn't.
  'street.seref': [
    { if: { story: 'denied' }, mood: 'quiet', say: [
      "They all know what you said to {whom}.",
      "'It wasn't me.' They were doing your voice last night.",
      "Nobody asked me last night, but they looked at me.",
      "{from} told it standing up. I've never seen that before.",
      "I said nothing. I only put the glasses down.",
    ] },
    { if: { story: 'denied', part: 'known' }, mood: 'quiet', say: ["They even know which part. {part.the}, and what you said about {part.it}."] },
    { if: { story: 'lie' }, mood: 'quiet', say: [
      "They were talking about you last night. It went quiet when I came.",
      "{whom} has looked, or somebody has. I'd drink this first.",
      "You're in the story {from} told last night.",
      "They're talking about {whom}'s car, so drink it while it's hot.",
      "There were eleven of them at one table. That's never dominoes.",
      "{from} asked me whether I'd noticed anything. I carry tea, I said.",
    ] },
    { if: { story: ['lie', 'danger'], what: 'patch', material: 'known' }, mood: 'quiet', say: ["Last night they had {material} on the table."] },
    { if: { story: 'lie', what: 'needless', action: 'replace' }, mood: 'quiet', say: ["They're saying there was nothing wrong with the old {part}."] },
    { if: { story: 'lie', what: 'unchanged', action: 'replace' }, mood: 'quiet', say: ["They all know it's still the old {part} in {whom}'s car."] },
    { if: { story: ['lie', 'danger', 'denied'], thanked: true }, mood: 'quiet', say: ["{whom} had thanked you. That's the part they keep telling."] },
    { if: { story: 'danger' }, mood: 'quiet', say: [
      "They're saying you saw it. I didn't stay to hear the rest.",
      "They were talking about you, and nobody wanted sugar.",
      "{from} says you knew. I'd go and talk to {whom}.",
      "It's about somebody's life, they say. Drink your tea.",
    ] },
    { if: { story: 'dear' }, mood: 'sly', say: [
      "{price}, they said last night. Somebody whistled.",
      "They think you're dear. They think I'm dear, too.",
      "{from} was adding up your bill last night, out loud.",
      "Somebody has asked around about a price of yours.",
    ] },
    { if: { story: 'insult' }, mood: 'sly', say: [
      "{price}, you asked {whom}? They made me say it twice.",
      "They laughed about your price for a quarter of an hour.",
      "Somebody walked out of here yesterday. The street counted the steps.",
      "{from} can do your voice now, when you say a number.",
    ] },
    { if: { story: 'failed' }, mood: 'quiet', say: [
      "One of yours is back. I heard it before I saw it.",
      "It didn't last, they were saying. Two sugars today.",
      "I heard {whom} isn't cross, only tired.",
      "They were asking how long yours last. I looked at the ceiling.",
    ] },
    { if: { story: ['held', 'praise'] }, mood: 'warm', say: [
      "{whom} said something good about you last night.",
      "They were talking about you. You can drink this in peace.",
      "{from} says you know what you're doing. I'm only carrying it.",
      "Your name came up, and nobody pulled a face.",
      "{whom} drove round the square twice, just to be heard not making noise.",
      "Somebody said 'proper' last night, and meant you.",
      "Somebody asked where to go with a car. Three of them said fourteen.",
    ] },
    { if: { story: 'free' }, mood: 'warm', say: [
      "You took nothing from {whom}? They don't know what to do with that.",
      "You took no money, and now they wonder what's wrong with you.",
      "{from} told it twice. Nobody believed it the first time.",
      "You'll never be rich. It was said kindly.",
    ] },
    { if: { story: 'amends' }, mood: 'warm', say: [
      "They sounded nearly disappointed that you put it right.",
      "{whom} says it's settled, so it's settled.",
      "They've stopped telling the one about {whom}. It's got an ending now.",
      "Somebody said you put it right, and nobody said no.",
    ] },
    // The third mouth has had it. Nobody knows any more whose car it was or what it cost, so there is something else in it now.
    { if: { story: 'lie', whom: null }, mood: 'quiet', say: ["When I came in it was one car. When I left it was three.", "Now they say you never even opened the bonnet."] },
    { if: { story: 'danger', whom: null }, mood: 'quiet', say: ["By ten there was a cliff in it. We haven't got a cliff."] },
    { if: { story: 'denied', whom: null }, mood: 'quiet', say: ["The way they tell it now, you said it was me."] },
    { if: { story: 'dear', whom: null }, mood: 'sly', say: ["Your price has gone up twice since it left your shop. #joke"] },
    { if: { story: 'insult', whom: null }, mood: 'sly', say: ["There's a chair in it now that somebody fell off. #joke"] },
    { if: { story: 'failed', whom: null }, mood: 'quiet', say: ["They have it being pushed uphill now, and I had heard downhill."] },
    { if: { story: ['held', 'praise'], whom: null }, mood: 'warm', say: ["They say you do it in the dark. I've seen you with two lamps. #joke"] },
    { if: { story: 'free', whom: null }, mood: 'warm', say: ["By last night you had paid THEM. #joke"] },
    { if: { story: 'amends', whom: null }, mood: 'warm', say: ["Now you went to their house with it, on foot, and knocked."] },
    { if: { story: 'lie', what: 'needless', action: ['adjust', 'clean', 'mend'] }, mood: 'quiet', say: ["They're saying there was nothing wrong with {part.the}."] },
    { if: { story: 'lie', what: 'unchanged', action: ['adjust', 'clean', 'mend'] }, mood: 'quiet', say: ["They all know nobody has touched {part.the} in {whom}'s car."] },
    { if: { story: 'lie', what: 'used', grade: 'copy' }, mood: 'quiet', say: ["They're saying {whom}'s new {part} is only a copy."] },
    { if: { story: 'unfound' }, say: [
      "You couldn't find it, and you said so. They're still talking about that.",
      "They say you gave one back and said you don't know.",
      "{from} asked what it was, then. Nobody knew.",
      "'I don't know,' you said. In this street that is news.",
    ] },
  ],
  'tea.takes': [
    'I bring it all day. Nobody ever asked me to drink one.',
    "For me? Put it down there, I'll come back for it.",
    "From my own pot. I'll be polite about it. #joke",
  ],
  'gossip.tells': [
    { mood: 'sly', say: [
      "I haven't told anybody yet. Only the left side of the street. #joke #best",
      'I only carry the glasses, but people talk over them.',
      "You'll have heard about the garage at number fourteen.",
    ] },
    { if: { story: 'denied', own: false }, mood: 'quiet', say: ["To {whom}'s face, they said it. I had the tray in my hand."] },
    { if: { story: ['lie', 'danger', 'dear', 'insult'], own: false }, mood: 'quiet', say: ["{whom} had two teas at Sabri's and left the second."] },
    { if: { story: ['held', 'free', 'amends', 'praise'], own: false }, mood: 'warm', say: ["{whom} came out of Sabri's humming."] },
    { if: { story: 'failed' }, mood: 'quiet', say: ['The same car, the same noise. I brought two teas.'] },
  ],
};

/** He tells his wife at noon and Vahit over the dice. He thinks he is whispering. Five words, unless he shouts, and as often as not they are about supper. */
export const sabri: Stock = {
  // One morning it is his own car, and then he hears with his palm.
  'hand.new': [
    '(His palm is on the wing again.) There.',
    "That wasn't there.",
    '(Two raps on metal. He points.)',
  ],
  'leave.whole': ['(He points at {part.the} with his tea glass.)', 'Not yet.', 'And {part.the}?'],
  'hand.takes': [
    '(He lays his palm on the wing, and nods.)',
    'Open the gate.',
    'Good.',
  ],
  'own.hears': [
    { if: { what: 'nothing' }, say: ['(He lays his palm on {part.it}, and shakes his head.)', 'That one is fine.', 'Where? I feel nothing.'] },
    { if: { what: TOLD }, mood: 'quiet', say: [
      "(He has put his glasses on, and watches your mouth until you've finished.)",
      'I felt it.',
      '(He puts his own glass of tea into your hands.)',
    ] },
  ],
  'amends.keeps': [{ mood: 'quiet', say: ['(He closes your fingers over it.)', 'Put it in the tin.', 'Buy us tea.'] }],
  // He can't hear whether it is quiet.
  'thanks.says': [{ mood: 'warm', say: [
    'Melek talked the whole way.',
    'The quince tree and back.',
    'I felt the road. | Only the road. #beats',
  ] }],
  'gossip.tells': [
    { if: { story: ['lie', 'dear', 'insult'] }, mood: 'quiet', say: ['They lied. Under my sign.', 'I was there. | I said nothing. #beats', "It's my name on that.", 'Is there any soup?'] },
    { if: { story: 'danger' }, mood: 'quiet', say: ['They saw it. | They said nothing. #beats', 'My hand was on it. | I took it away. #beats', 'Give me the bread.', "I'm not hungry.", 'Not now.'] },
    { if: { story: 'denied' }, mood: 'quiet', say: ["'Wasn't me,' they said.", 'Somebody else, they said. Who?', "There's nobody else in there."] },
    { if: { story: 'failed' }, mood: 'loud', say: [
      'THE WORK WAS CLEAN. IT CAME BACK ANYWAY.',
      "IT CAME BACK. EVERYTHING COMES BACK. DON'T LOOK SO SAD. #joke",
      "MINE CAME BACK TOO. ASK VAHIT. DON'T ASK VAHIT. #joke",
    ] },
    { if: { story: ['held', 'free', 'amends', 'praise'] }, mood: 'loud', say: [
      'THIS ONE WIPES THE SPANNERS. I SAW IT.',
      'I THINK THIS ONE HAS EARS.',
      "THAT WAS GOOD. DON'T TELL THEM I SAID SO. #joke",
    ] },
    { if: { story: 'unfound' }, mood: 'quiet', say: ["They said they don't know.", "I knew. | Nobody asked me. #beats", 'It still makes that noise.'] },
  ],
};
