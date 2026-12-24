/** The two from the street who have a word to say in the slice. Sabri's own scenes are in `scenes.ts`. */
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
      "They know what you said to {whom}. All of them.",
      "'It wasn't me.' They were doing your voice last night.",
      "Nobody asked me last night. They looked at me, though.",
      "{from} told it standing up. I've never seen that before.",
      "I said nothing. I only put the glasses down.",
    ] },
    { if: { story: 'denied', part: 'known' }, mood: 'quiet', say: ["They even know which part. {part.the}, and what you said about {part.it}."] },
    { if: { story: 'lie' }, mood: 'quiet', say: [
      "They were talking about you last night. It went quiet when I came.",
      "{whom} has looked, or somebody has. I'd drink this first.",
      "{from} told a story last night. You're in it.",
      "Drink it while it's hot. They're talking about {whom}'s car.",
      "There were eleven of them at one table. That's never dominoes.",
      "{from} asked me whether I'd noticed anything. I carry tea, I said.",
    ] },
    { if: { story: ['lie', 'danger'], what: 'patch', material: 'known' }, mood: 'quiet', say: ["They had it on the table last night. {material}."] },
    { if: { story: 'lie', what: 'needless' }, mood: 'quiet', say: ["The old {part} was still good. That's what they were saying."] },
    { if: { story: 'lie', what: 'unchanged' }, mood: 'quiet', say: ["It's still the old {part}, in {whom}'s car. They all know."] },
    { if: { story: ['lie', 'danger', 'denied'], thanked: true }, mood: 'quiet', say: ["{whom} had thanked you. That's the part they keep telling."] },
    { if: { story: 'danger' }, mood: 'quiet', say: [
      "They're saying you saw it. I didn't stay to hear the rest.",
      "Nobody wanted sugar last night. They were talking about you.",
      "{from} says you knew. I'd go and talk to {whom}.",
      "It's about somebody's life, they say. Drink your tea.",
    ] },
    { if: { story: 'dear' }, mood: 'sly', say: [
      "{price}, they said last night. Somebody whistled.",
      "They think you're dear. They think I'm dear, too.",
      "{from} was adding up last night. It was your bill.",
      "Somebody has asked around about a price of yours.",
    ] },
    { if: { story: 'insult' }, mood: 'sly', say: [
      "{price}, you asked {whom}? They made me say it twice.",
      "They laughed for a quarter of an hour. It was your price.",
      "Somebody walked out of here yesterday. The street counted the steps.",
      "{from} does your voice when you say a number. It's not bad.",
    ] },
    { if: { story: 'failed' }, mood: 'quiet', say: [
      "One of yours is back. I heard it before I saw it.",
      "It didn't last, they were saying. Two sugars today.",
      "{whom} isn't cross, only tired. That's what I heard.",
      "They were asking how long yours last. I looked at the ceiling.",
    ] },
    { if: { story: ['held', 'praise'] }, mood: 'warm', say: [
      "{whom} said something about you last night. It was good.",
      "They were talking about you. You can drink this in peace.",
      "{from} says you know what you're doing. I'm only carrying it.",
      "Your name came up. Nobody pulled a face.",
      "{whom} drove round the square twice, just to be heard not making noise.",
      "I heard the word 'proper' last night. It was about you.",
      "Somebody asked where to go with a car. Three of them said fourteen.",
    ] },
    { if: { story: 'free' }, mood: 'warm', say: [
      "You took nothing from {whom}? They don't know what to do with that.",
      "They're wondering what's wrong with you. You took no money.",
      "{from} told it twice. Nobody believed it the first time.",
      "You'll never be rich. It was said kindly.",
    ] },
    { if: { story: 'amends' }, mood: 'warm', say: [
      "You put it right, they say. They sounded nearly disappointed.",
      "{whom} says it's settled. So it's settled.",
      "They've stopped telling the one about {whom}. It's got an ending now.",
      "Somebody said: at least they put it right. Nobody said no.",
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
  ],
};
