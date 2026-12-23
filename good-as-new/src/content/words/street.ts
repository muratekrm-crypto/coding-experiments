/** The two from the street who have a word to say in the slice. Sabri's own scenes are in `scenes.ts`. */
import type { Stock } from './types.ts';

export const seref: Stock = {
  'shake.middle': [
    "{price}. | You've both been there for a while. You just haven't noticed. #joke",
    'Say {price}, the pair of you, and drink your tea.',
    "{price}. I've got nine more glasses to bring round.",
    'Three hands, two teas, both getting cold. {price}.',
  ],
  'tea.takes': [
    'I bring it all day. Nobody ever asked me to drink one.',
    "For me? Put it down there, I'll come back for it.",
    "From my own pot. I'll be polite about it. #joke",
  ],
  'gossip.tells': [
    { mood: 'sly', say: [
      'I never repeat gossip. So listen properly the first time. #joke',
      'I only carry the glasses, but people talk over them.',
      "You'll have heard about the garage at number fourteen.",
    ] },
    { if: { story: ['lie', 'danger', 'dear', 'insult'], own: false }, mood: 'quiet', say: ["{whom} had two teas at Sabri's and left the second."] },
    { if: { story: ['held', 'free', 'amends'], own: false }, mood: 'warm', say: ["{whom} came out of Sabri's humming."] },
    { if: { story: 'failed' }, mood: 'quiet', say: ['The same car, the same noise. I brought two teas.'] },
  ],
};

/** He tells his wife at noon and Vahit over the dice. He thinks he is whispering. Five words, unless he shouts. */
export const sabri: Stock = {
  'gossip.tells': [
    { if: { story: ['lie', 'dear', 'insult'] }, mood: 'quiet', say: ['They lied. Under my sign.', 'I was there. | I said nothing.', "It's my name on that."] },
    { if: { story: 'danger' }, mood: 'quiet', say: ['They saw it. | They said nothing.', 'My hand was on it. | I took it away.', 'Give me the bread.'] },
    { if: { story: 'failed' }, mood: 'loud', say: [
      "IT CAME BACK. EVERYTHING COMES BACK. DON'T LOOK SO SAD. #joke",
      'THE WORK WAS CLEAN. IT CAME BACK ANYWAY.',
      "MINE CAME BACK TOO. ASK VAHIT. DON'T ASK VAHIT. #joke",
    ] },
    { if: { story: ['held', 'free', 'amends'] }, mood: 'loud', say: [
      'THIS ONE WIPES THE SPANNERS. I SAW IT.',
      "THAT WAS GOOD. DON'T TELL THEM I SAID SO. #joke",
      'I THINK THIS ONE HAS EARS.',
    ] },
  ],
};
