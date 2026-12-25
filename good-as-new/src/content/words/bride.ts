/**
 * Nilgün. She sells tickets at the bus station, to people who shout at her through a hole in a pane, so she says
 * everything twice, and the second time slower. Now and then the second time is truer. She isn't stupid, she's
 * busy: whatever she tells you about the noise is so, and is a help, and she hears nothing in it. Money she
 * thinks of in fares, and what she comes back to isn't the wedding but a bus: it goes to Uzunova every evening at a
 * quarter past nine, with its lights on, and nobody has ever got in.
 *
 * What is marked `feast` she says in the dress. After that she has a jumper on.
 */
import { TOLD } from './types.ts';
import type { Stock } from './types.ts';

const TODAY = { feast: true } as const;

export const bride: Stock = {
  // To be gone by four.
  'arrive.first': [
    { if: TODAY, say: [
      "It's the car, and I've got till four. | The car. Four.",
      "At five I'm getting married, so at four I'm gone. | At. Four.",
      "Kolay gelsin. It's only the car. The rest is fine. | Till four.",
    ] },
  ],
  'arrive.watches': [{ if: TODAY, say: ["I'll stay here. I can't go anywhere like this. | Any. Where.", "I'll stand next to it. It's the only clean thing in here."] }],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: ["It's me. Without the dress. | With. Out.", "You don't recognise me. I had more on. #joke", "Good morning. It's the car again. | The car. The rest is fine."] },
    { if: { well: false }, mood: 'quiet', say: ["It's me. I was the one in white.", "I nearly went across the street. | Nearly.", "I've come once more. | Once."] },
  ],

  // She does it very well.
  'telling.noise': [
    { if: { ...TODAY, when: 'rolling' }, mood: 'loud', say: [
      '(She lets go of the dress. It takes both arms.) {noise} | {noise.slow}',
      "{noise} | At the crossing a man took his hat off.",
      "(She does it with both arms, and a shoe.) {noise} | And when I stop, it stops.",
    ] },
    '{noise} | {when}. {noise.slow}',
    '{when}. {noise} | Did you get that? {noise.slow}',
    '(With both arms.) {noise} | {when}.',
  ],
  'answer.now': [{ if: { ...TODAY, what: 'noise' }, say: ['(Both arms again.) {noise} | {noise.slow}', '{noise} | People turn round for it. They wave.'] }],
  'answer.when': [
    { if: { ...TODAY, when: 'rolling' }, say: [
      'When I drive. As soon as I stop, it stops. | It does that on purpose.',
      'Only when it rolls. I brake to listen, and there is nothing. | No. Thing.',
      'Now, for instance, it isn\'t doing it. | It knows I\'m telling you.',
    ] },
  ],
  'answer.since': [
    { if: { ...TODAY, what: 'sudden' }, say: [
      "Since the hairdresser's. Ten past eleven. | Ten. Past. Eleven.",
      "When I went in to the hairdresser it was quiet. | When I came out it wasn't.",
    ] },
  ],
  'answer.no': [
    { if: { ...TODAY, ask: 'who' }, say: [
      'My cousins washed it. All five. | They were so sweet about it.',
      "Nobody. My cousins washed it while I was under the dryer. | So. Sweet.",
    ] },
    { if: { ...TODAY, ask: 'did' }, say: [
      "I've been under a dryer since nine. | Under. A. Dryer.",
      "Me? I haven't been allowed to touch anything since yesterday.",
    ] },
  ],
  // Which is a pity, because there is one.
  'answer.unnoticed': [
    { if: { ...TODAY, ask: 'smell' }, say: [
      'Everything smells of hairspray today. Even the rain. | Hair. Spray.',
      "I've got four aunts' perfume on. | Four.",
    ] },
  ],
  'answer.needs': [
    { if: { ...TODAY, what: 'wedding' }, say: [
      '(She looks down at herself, and then at you.) A wedding.',
      '(She holds up a bit more of the dress, so that you can see it better.)',
      "(She waits until you've seen it by yourself.)",
    ] },
  ],
  'answer.mine': [
    { if: { ...TODAY, thing: 'tins', was: true }, mood: 'warm', say: [
      "(She counts them with one finger.) Five. | I've got five cousins.",
      '(She looks at them for as long as it takes.) I drove past the police like that. | I WAVED.',
      "(She turns one of them round, and reads it.) That's our tomato paste.",
    ] },
  ],

  // For it to have an end.
  'claim.believes': [
    { if: TODAY, say: ['Good. How long? | How. Long?', "Then do that. I'm not looking. I can't bend down, either."] },
    { if: { ...TODAY, action: 'replace' }, say: ["{part.the}. Good. | Then I'll tell them all it was {part.the}."] },
    { if: { ...TODAY, action: ['replace', 'mend'], part: 'hose' }, say: ["{part.a}? | No. Don't show me. I'm in white."] },
  ],
  'claim.doubts': [
    { if: { ...TODAY, action: 'nothing' }, mood: 'cross', say: [
      'Nothing? | They heard me coming in the next VILLAGE.',
      'Nothing. | And the man with the hat?',
    ] },
    { if: { ...TODAY, part: 'known' }, say: ['Say that again. | Slower.', "{part.the}? And that makes everybody turn round? | {part.the}?"] },
  ],
  'claim.relieved': [
    // She has nothing but your word for it, and that is enough for her.
    { if: { ...TODAY, shown: false }, mood: 'warm', say: [
      "Nothing. | Then that's what it sounds like when one gets married.",
      'Nothing? | Good. Then let them turn round.',
      "(She thinks about it.) Nothing. | Then I'll drive slowly, and wave.",
    ] },
    { if: { ...TODAY, shown: true }, mood: 'warm', say: [
      '(She laughs until the veil comes off, and then she laughs at the veil.) Nothing! | No. THING!',
      "(She wipes her eyes with the glove, and looks at the glove.) I told the whole salon it was the engine.",
      "(It takes her a moment. Then she has to hold on to the roof.) They were so SWEET about it.",
    ] },
  ],
  'claim.old_part': [{ if: TODAY, say: ['And I want the old one. | My cousins will want to see that.', "Keep the old one for me. I'll put it with the presents."] }],
  'claim.waits': [{ if: { ...TODAY, stays: false }, say: ['Later? | There is no later. There\'s four.', "I'll wait. I can't sit down anyway. | Can't. Sit."] }],
  'claim.overnight': [
    { if: { ...TODAY, stays: false }, say: ['(She looks down at herself, and lets you look, too.) No.', 'Till tomorrow? | I\'m IN it at six.'] },
    { if: { ...TODAY, stays: true }, say: ['Then it stays here. | How far is it to the town hall in these shoes?', 'All right. My father can carry the flowers. | I can walk. I can. Walk.'] },
  ],
  'deal.done_already': [{ if: TODAY, say: ["It's done? Then why are we talking? | Name something small.", 'Done already? | Then that was a short one. I pay for short ones, too.'] }],
  'also.declines': [{ if: TODAY, say: ['Tell me after five. | After.', "No. I'm running out of pins."] }],
  'proof.convinces': [{ if: TODAY, say: ['Ah. | Ah.', "I see it. Take it away, please, it's dripping."] }],
  'proof.shrugs': [{ if: TODAY, say: ['Is that good or bad? | Good? Or bad?', "I can tell you when the bus to Samsun goes. This I can't."] }],

  // What a journey costs she knows by heart.
  'shake.offers': [
    { if: { ...TODAY, moved: false }, say: ['(She looks at the clock over the door, and back at you.)', 'Well? | I. Have. To. Go.'] },
    { if: { ...TODAY, theirs: { max: 60 } }, say: ["{theirs}. That gets you as far as the river."] },
    { if: { ...TODAY, theirs: { min: 45, max: 130 } }, say: ["{theirs}. For that I'd put you on the bus to Samsun."] },
    { if: { ...TODAY, theirs: { min: 95 } }, say: ["{theirs}. That's Ankara and back. | And. Back."] },
    { if: TODAY, say: ['{theirs}. | {theirs}, and it is late.', "{theirs}. | I've got till four."] },
    { if: { ...TODAY, event: true }, say: ["(She holds your hand, and looks past you at the clock.) {theirs}.", '(She lets go, blows the veil out of her mouth, and takes your hand again.) {theirs}.'] },
  ],
  'shake.insulted': [{ if: TODAY, mood: 'cross', say: ["{price}? | For that I'd sell you the bus.", "{price}. | Through the pane I'd have thought I'd heard that wrong."] }],
  'shake.not_yet': [{ if: TODAY, say: ['Not {yours}. | Not. {yours}.', "No. That's with a window seat."] }],
  'shake.back': [{ if: TODAY, seen: 'You have let go. A white glove comes after you.', say: ["I haven't punched that yet. | {theirs}.", "{theirs}. | Don't. Let. Go."] }],
  'shake.deal': [
    { if: TODAY, say: ['Done. Single or re– | Done.', 'Agreed. | A. Greed.'] },
    { if: { ...TODAY, done: false }, say: ['Good. And go! | GO!'] },
  ],
  'shake.leaves': [{ if: TODAY, mood: 'cross', say: ["No. Then I'll drive like that. | They've all heard it by now.", 'Then not. | It\'s ten minutes to the town hall, and everybody will look round.'] }],

  'leave.whole': [{ if: TODAY, say: ["And {part.the}? | I can't get married in half a car.", '{part.the} first. | First.'] }],
  'hand.still': [{ if: TODAY, say: ["Push it a metre, please. | There. That.", "I'd only have to let go of the brake. | It's still there."] }],
  'hand.new': [{ if: TODAY, say: ["That's new. | That. Is. New.", "It didn't do that at ten past eleven."] }],
  'hand.takes': [
    { if: { ...TODAY, say: 'new' }, mood: 'warm', say: ['Good as new. | That makes two of us.', 'Good. Then open the gate. | Open. The. Gate.'] },
    { if: { ...TODAY, say: 'holds' }, say: ['Not forever? | Tonight is enough.', 'Till when? | No. Tonight is enough.'] },
    { if: { ...TODAY, say: 'more' }, say: ["Is that before five, or after? | Write it down. I'll read it on the bus.", 'Something else? | Tell me tomorrow. To. Morrow.'] },
    { if: { ...TODAY, say: 'free', found: true }, mood: 'warm', say: [
      "No charge? | I'm hung with money like a lemon tree, and YOU say no charge.",
      "Nothing? Then come to the town hall. There's cake. | Five o'clock. Cake.",
    ] },
    { if: { ...TODAY, found: false }, say: ["You don't know. | Then I'll turn the radio up, and hoot.", 'Well. | Then they\'ll all know that I\'m coming.'] },
  ],
  // From the aunts, for luck. It is pinned to the front of the dress.
  'hand.pays': [
    { if: { ...TODAY, price: { min: 1 } }, say: [
      '(She unpins it herself, note after note, with the pins between her teeth.) {price}. | {price}.',
      '(She unpins the notes one by one, and lays them face up, like every day.) {price}. | Count it. Slower.',
    ] },
    { if: { ...TODAY, less: true }, say: ["{price}, then. | For tonight that's enough.", "Not forever, so not {agreed}. | {price}."] },
    // One pins it to whoever is getting married.
    { if: { ...TODAY, price: 0 }, mood: 'warm', say: [
      "(She unpins one note, and pins it on you.) That's not for the car. | That's for luck.",
      '(She looks for the smallest one, unpins it, and pins it to your pocket.) Stand still.',
    ] },
  ],
  'tea.takes': [{ if: TODAY, say: ['(She looks at the tea, and at the dress, and at the tea.) No.', 'Would you hold it for me? | Further away. Fur. Ther.'] }],
  'watch.stays': [{ if: TODAY, say: ["I can't sit down. | I can't. Sit. Down. It's the dress.", 'Where should I go? | Look at me.'] }],

  'own.hears': [
    { if: { ...TODAY, what: TOLD }, mood: 'quiet', say: [
      '(She puts up the veil, to see you better.)',
      'That was very fast. | Once more. Slower.',
      'And you tell me that now? | What time is it?',
    ] },
    { if: { what: 'nothing' }, say: ["{part.the}? I wouldn't know if you'd painted {part.it}.", 'I didn\'t get that. | Slower.', 'Is that something I have to sign?'] },
    { if: { what: TOLD }, mood: 'quiet', say: ['Say that again. | Slowly.', '(She looks at you as one looks at a clock.)', "Most people shout when they say something like that. | You didn't."] },
  ],

  // In the jumper.
  'comeback.part_not_needed': [
    { if: { lastFeast: true }, mood: 'quiet', say: [
      'My cousins asked me where their tins were. | I said: what tins?',
      "I'd told the whole table about {part.the}. | They let me finish.",
      "Five tins. | You could have told me. I'd have laughed.",
    ] },
  ],
  'comeback.part_not_changed': [
    { if: { lastFeast: true }, mood: 'quiet', say: [
      "My cousins lay down under it. That's the old {part}. | They looked for their tins.",
      "I'd told them it was {part.the}. So they had a look at it. | The old. One.",
      "It's the old {part}. | I've still got the pins.",
    ] },
  ],
  'comeback.wants': [
    { if: { want: 'heart', lastFeast: true }, mood: 'sad', say: [
      "I don't want anything. I've washed the dress. | The holes stay.",
      'Nothing. I only want you to know that I know. | That. I know.',
      "I count other people's change all day. I don't want any.",
    ] },
  ],
  'amends.keeps': [{ mood: 'quiet', say: ["Keep it. I count other people's money all day.", 'Put it away. | Put it. Away.', 'Buy a ticket with it. | Anywhere.'] }],
  'thanks.says': [
    { mood: 'warm', say: [
      "We took the bus to Uzunova. There's a bench there. | One. Bench.",
      "I've sold nine tickets to Uzunova since. | Nine.",
      'It goes, and nobody turns round. | I nearly miss it.',
    ] },
    { if: { need: 'wedding' }, mood: 'warm', say: ['We were there at six minutes to five. | Six. Minutes.'] },
  ],
};
