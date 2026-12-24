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
    { if: { story: ['lie', 'danger', 'dear', 'insult'], own: false }, mood: 'quiet', say: ["{whom} had two teas at Sabri's and left the second."] },
    { if: { story: ['held', 'free', 'amends'], own: false }, mood: 'warm', say: ["{whom} came out of Sabri's humming."] },
    { if: { story: 'failed' }, mood: 'quiet', say: ['The same car, the same noise. I brought two teas.'] },
  ],
};

/** He tells his wife at noon and Vahit over the dice. He thinks he is whispering. Five words, unless he shouts, and as often as not they are about supper. */
export const sabri: Stock = {
  'gossip.tells': [
    { if: { story: ['lie', 'dear', 'insult'] }, mood: 'quiet', say: ['They lied. Under my sign.', 'I was there. | I said nothing. #beats', "It's my name on that.", 'Is there any soup?'] },
    { if: { story: 'danger' }, mood: 'quiet', say: ['They saw it. | They said nothing. #beats', 'My hand was on it. | I took it away. #beats', 'Give me the bread.', "I'm not hungry.", 'Not now.'] },
    { if: { story: 'failed' }, mood: 'loud', say: [
      'THE WORK WAS CLEAN. IT CAME BACK ANYWAY.',
      "IT CAME BACK. EVERYTHING COMES BACK. DON'T LOOK SO SAD. #joke",
      "MINE CAME BACK TOO. ASK VAHIT. DON'T ASK VAHIT. #joke",
    ] },
    { if: { story: ['held', 'free', 'amends'] }, mood: 'loud', say: [
      'THIS ONE WIPES THE SPANNERS. I SAW IT.',
      'I THINK THIS ONE HAS EARS.',
      "THAT WAS GOOD. DON'T TELL THEM I SAID SO. #joke",
    ] },
  ],
};
